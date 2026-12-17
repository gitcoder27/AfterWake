import { randomBytes, randomInt } from 'node:crypto';
import { PROTOCOL, RETURN_MS, encodeFrame, isToken } from '../src/net/protocol.js';

const secret = () => randomBytes(16).toString('base64url');
const TEN_MIN = 600_000;
const MAX_QUEUE = 64 * 1024;
const MODES = new Set(['hook', 'slice', 'vigil']);
const uint = n => Number.isSafeInteger(n) && n >= 0;
const send = (ws, msg) => {
  if (ws?.readyState === 1) ws.send(JSON.stringify(msg), { compress: false });
};
const warn = (ws, message) => send(ws, { type: 'notice', message });
const refuse = (ws, message) => {
  send(ws, { type: 'refused', message });
  ws.close(4000);
};
const active = s => !!s.ws && !s.detached;
const canStart = room => room.phase === 'lobby' && room.seats.length >= 2 &&
  room.seats.every(s => active(s) && s.ready);

function clearInput(s) {
  s.held = 0;
  s.lastTick = -Infinity;
  s.commands = [];
}

function clearStream(s) {
  clearInput(s);
  s.seq = s.ack = s.dash = 0;
  s.missed = [];
  s.stall = null;
}

// Credentials are never included in shared snapshots. There is no directory,
// client-supplied seat, room number, guest identity, or player-hosted state.
export function createReferee(sim, {
  now = Date.now, maxRooms = 8, returnMs = RETURN_MS, detachMs = 1000
} = {}) {
  const rooms = new Set(), invites = new Map(), returns = new Map();

  function broadcast(r) {
    const seats = r.seats.map(s => ({
      id: s.id, playerId: s.playerId, host: s === r.host,
      connected: active(s), ready: s.ready
    }));
    for (const s of r.seats) {
      const isHost = r.host === s;
      send(s.ws, { type: 'state', room: {
        phase: r.phase, round: r.round, seats, seatId: s.id, playerId: s.playerId,
        isHost, ready: s.ready, canStart: isHost && canStart(r), locked: r.locked,
        invite: isHost && !r.locked && r.phase === 'lobby' ? r.invite : null,
        inviteUntil: r.expires
      } });
    }
  }

  function rotate(r) {
    invites.delete(r.invite);
    r.invite = secret();
    r.expires = now() + TEN_MIN;
    invites.set(r.invite, r);
  }

  function discard(s) {
    returns.delete(s.credential);
    const ws = s.ws;
    s.ws = null;
    if (ws) ws.seat = null;
    s.room.seats.splice(s.room.seats.indexOf(s), 1);
    return ws;
  }

  function destroy(r, message) {
    rooms.delete(r);
    invites.delete(r.invite);
    for (const s of [...r.seats]) {
      const ws = discard(s);
      if (ws) refuse(ws, message);
    }
  }

  function detach(s) {
    if (s.detached) return;
    s.detached = true;
    clearInput(s);
    if (s.room.phase === 'running') sim.setPlayerConnected(s.room.run, s.playerId, false);
  }

  function leave(s, reason) {
    const r = s.room;
    detach(s);
    const ws = discard(s);
    if (ws) reason ? refuse(ws, reason) : ws.close(1000);
    if (!r.seats.length) return destroy(r);
    if (s === r.host) {
      r.host = r.seats.find(active) || null;
      rotate(r);
    }
    broadcast(r);
  }

  function frame(r, events = [], target = null) {
    const ack = r.run.players.map(p => r.seats.find(s => s.playerId === p.id)?.ack ?? 0);
    let shared;
    for (const s of target ? [target] : r.seats) {
      if (!active(s) || s.ws.readyState !== 1) continue;
      if (r.phase === 'running' && s.ws.bufferedAmount > MAX_QUEUE) {
        // Suppress obsolete poses, not the ordered reward events they carried.
        s.stall ??= now();
        s.missed.push(...events);
        if (now() - s.stall > 2000 || s.missed.length > 128) s.ws.terminate();
        continue;
      }
      const data = s.missed.length
        ? encodeFrame(r.run, s.missed.concat(events), r.round, ack)
        : (shared ??= encodeFrame(r.run, events, r.round, ack));
      s.missed.length = 0;
      s.stall = null;
      s.ws.send(data, { compress: true });
    }
  }

  function restore(s) {
    const r = s.room;
    s.hiddenAt = null;
    s.lastSeen = now();
    if (!r.host) r.host = s;
    if (!s.detached) return;
    s.detached = false;
    if (r.phase === 'running') sim.setPlayerConnected(r.run, s.playerId, true);
  }

  function attach(ws, s) {
    const r = s.room;
    returns.delete(s.credential);
    s.credential = secret();
    returns.set(s.credential, s);
    s.ws = ws;
    ws.seat = s;
    restore(s);
    clearStream(s);
    send(ws, { type: 'seat', v: PROTOCOL, resume: s.credential });
    broadcast(r);
    if (r.run) frame(r, [], s);
  }

  function hello(ws, m) {
    if (m.v !== PROTOCOL) return refuse(ws, 'Different game version. Refresh to reconnect.');
    let r;
    if (m.type === 'resume' && isToken(m.resume)) {
      const s = returns.get(m.resume);
      if (!s || now() >= s.lastSeen + returnMs)
        return refuse(ws, 'Your seat expired. Join the next lobby or try Solo.');
      if (s.ws) {
        // A dropped network can leave the previous socket half-open. Only the
        // current seat credential may supersede it and rotate that credential.
        const old = s.ws;
        old.seat = null;
        refuse(old, 'This seat reconnected.');
      }
      return attach(ws, s);
    }
    if (m.type === 'host') {
      if (rooms.size >= maxRooms) return refuse(ws, 'All rooms are busy. Try again shortly.');
      r = { seats: [], phase: 'lobby', locked: false, round: 0, touched: now() };
      rooms.add(r);
      rotate(r);
    } else if (m.type === 'join' && isToken(m.invite)) {
      r = invites.get(m.invite);
      if (!r || r.expires <= now()) return refuse(ws, 'Invite expired or invalid. Ask for a new link.');
      if (r.phase !== 'lobby') return refuse(ws, 'Run in progress. Try this link at the next lobby or play Solo.');
      if (r.locked) return refuse(ws, 'The host locked this room.');
      if (r.seats.length >= 4) return refuse(ws, 'This room has four riders already.');
    } else return refuse(ws, 'Invalid invitation or request.');
    const id = [0, 1, 2, 3].find(n => !r.seats.some(s => s.id === n));
    const s = { id, playerId: id, room: r, ready: false };
    r.seats.push(s);
    r.touched = now();
    attach(ws, s);
  }

  function start(r, mode) {
    r.run = sim.createRun({ mode, seed: randomInt(1, 0x100000000), playerCount: r.seats.length });
    r.phase = 'running';
    r.round++;
    r.events = [];
    const ordered = [...r.seats].sort((a, b) => a.id - b.id);
    ordered.forEach((s, i) => {
      s.playerId = i;
      s.ready = false;
      s.lastSeen = now();
      s.hiddenAt = null;
      clearStream(s);
    });
    broadcast(r);
    frame(r);
  }

  function queueInput(s, m) {
    if (!uint(m.seq) || !uint(m.held) || m.held > 15 || !uint(m.edge) || m.edge > m.seq || !uint(m.tick))
      return refuse(s.ws, 'Invalid controls.');
    if (s.hiddenAt != null || m.seq <= s.seq) return;
    s.seq = m.seq;
    const tick = s.room.run.tick;
    const dash = m.edge > s.dash;
    if (dash) s.dash = m.edge;
    if (m.tick < tick - 12 || m.tick > tick + 6) {
      // Acknowledging a rejected edge prevents an out-of-date dash from
      // firing later when the next held-control report repeats its counter.
      s.ack = m.seq;
      return;
    }
    if (s.detached) {
      restore(s);
      broadcast(s.room);
    }
    s.lastSeen = now();
    // Press/release can arrive in the same server tick. Consume a dash once
    // even if its release packet is the final packet in the batch.
    const at = Math.max(tick + 1, m.tick, s.commands.at(-1)?.at ?? 0);
    const previous = s.commands.at(-1);
    if (previous && previous.at === at) {
      previous.held = m.held;
      previous.dash ||= dash;
      previous.seq = m.seq;
    } else s.commands.push({ at, seq: m.seq, held: m.held, dash });
  }

  function controls(s, tick) {
    if (!active(s) || s.hiddenAt != null) return 0;
    let dash = 0;
    while (s.commands.length && s.commands[0].at <= tick) {
      const command = s.commands.shift();
      s.held = command.held;
      s.lastTick = tick;
      s.ack = Math.max(s.ack, command.seq);
      if (command.dash) dash = 16;
    }
    return (tick - s.lastTick < 6 ? s.held : 0) | dash;
  }

  function message(ws, m) {
    if (!m || typeof m.type !== 'string') return refuse(ws, 'Invalid message.');
    const s = ws.seat;
    if (!s) return hello(ws, m);
    const r = s.room;
    if (m.type === 'leave') return leave(s);
    if (m.type === 'ping' && uint(m.sent)) {
      if (r.phase !== 'running') s.lastSeen = now();
      return send(ws, { type: 'pong', sent: m.sent });
    }
    if (r.phase === 'running') {
      if (m.round !== r.round) return;
      if (m.type === 'input') return queueInput(s, m);
      if (m.type === 'focus' && typeof m.visible === 'boolean') {
        if (!m.visible) {
          clearInput(s);
          s.hiddenAt ??= now();
        } else {
          if (now() >= (s.hiddenAt ?? s.lastSeen) + returnMs)
            return leave(s, 'Your seat expired. Join the next lobby.');
          restore(s);
          broadcast(r);
          frame(r, [], s);
        }
      }
      if (m.type === 'upgrade' && !s.detached && s.hiddenAt == null) {
        const p = r.run.players[s.playerId];
        if (typeof m.id === 'string' && p.offerUntil === m.until && p.offer?.some(o => o.id === m.id)) {
          const before = r.run.events.length;
          sim.chooseUpgrade(r.run, s.playerId, m.id);
          // User choices land between ticks. Publish those events before
          // stepRun clears its per-tick event buffer.
          r.events.push(...r.run.events.slice(before));
        }
      }
      return;
    }
    // Inputs already in flight when the result arrived are not lobby actions.
    if (m.type === 'input' || m.type === 'focus' || m.type === 'upgrade') return;
    if (m.type === 'ready' && typeof m.ready === 'boolean') {
      if (r.phase === 'ended') {
        r.phase = 'lobby';
        r.run = null;
        if (!r.invite) rotate(r);
      }
      s.ready = m.ready;
    } else {
      if (s !== r.host || r.phase !== 'lobby') return warn(ws, 'Only the lobby host can do that.');
      if (m.type === 'start' && MODES.has(m.mode)) {
        if (!canStart(r)) return warn(ws, 'All riders must be ready before launch.');
        return start(r, m.mode);
      }
      if (m.type === 'lock' && typeof m.locked === 'boolean') r.locked = m.locked;
      else if (m.type === 'rotate') rotate(r);
      else if (m.type === 'kick') {
        const guest = r.seats.find(g => g.id === m.id && g !== s);
        if (!guest) return;
        rotate(r);
        return leave(guest, 'The host removed this seat.');
      } else return;
    }
    r.touched = now();
    broadcast(r);
  }

  function disconnected(ws) {
    const s = ws.seat;
    if (!s || s.ws !== ws) return;
    s.ws = null;
    s.ready = false;
    s.lastSeen = Math.min(now(), s.hiddenAt ?? now());
    clearInput(s);
    broadcast(s.room);
  }

  function cleanup() {
    const t = now();
    for (const r of rooms) {
      if (r.phase !== 'running' && t - r.touched >= TEN_MIN) {
        destroy(r, 'This lobby has closed.');
        continue;
      }
      if (r.invite && r.expires <= t) {
        invites.delete(r.invite);
        r.invite = null;
        broadcast(r);
      }
      for (const s of [...r.seats]) {
        if (s.ws && r.phase !== 'running') continue;
        const age = t - (s.hiddenAt ?? s.lastSeen);
        if (age >= returnMs) leave(s, 'Your seat expired. Join the next lobby.');
        else if (!s.detached && age >= detachMs) {
          detach(s);
          broadcast(r);
        }
      }
    }
  }

  function tick() {
    for (const r of rooms) {
      if (r.phase !== 'running' || !r.seats.some(active)) continue;
      const run = r.run;
      const inputs = run.players.map(() => 0);
      for (const s of r.seats) inputs[s.playerId] = controls(s, run.tick + 1);
      sim.stepRun(run, inputs);
      r.events.push(...run.events);
      if (run.status !== 'running') {
        r.phase = 'ended';
        r.touched = now();
        for (const s of r.seats) {
          s.ready = false;
          s.detached = false;
          s.hiddenAt = null;
        }
        frame(r, r.events);
        broadcast(r);
      } else if (run.tick % 3 === 0) {
        frame(r, r.events);
        r.events = [];
      }
    }
  }
  return { message, disconnected, cleanup, tick, get size() { return rooms.size; } };
}
