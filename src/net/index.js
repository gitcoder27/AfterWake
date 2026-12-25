import { PROTOCOL, RETURN_MS, isToken, decodeFrame } from './protocol.js';
import { renderView } from './view.js';

function allowedOrigin() {
  return location.protocol === 'https:' ||
    (location.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname));
}

function invitation(text) {
  if (typeof text !== 'string') return null;
  const raw = text.trim();
  if (isToken(raw)) return raw;
  try {
    const url = new URL(raw, location.href);
    if (url.origin === location.origin && url.hash.startsWith('#crew=')) {
      const value = url.hash.slice(6);
      return isToken(value) ? value : null;
    }
  } catch { /* invalid URL */ }
  return null;
}

// A fragment is never in the HTTP request. Also remove it from the visible
// browser entry. No private link or return credential goes into storage.
export function takeInvite() {
  if (!location.hash.startsWith('#crew=')) return null;
  const invite = invitation(location.hash);
  history.replaceState(history.state, '', location.pathname + location.search);
  return invite;
}

export function canProbeRooms() {
  return allowedOrigin() && typeof WebSocket === 'function';
}
export async function probeRooms() {
  if (!canProbeRooms()) return false;
  try {
    const res = await fetch('/healthz', {
      cache: 'no-store', redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(2500)
    });
    if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) return false;
    const health = await res.json();
    return health.afterwake === true && health.protocol === PROTOCOL;
  } catch { return false; }
}

const noop = () => {};
const unavailable = 'Private rooms need the Afterwake server. Solo is available here.';
export function createRoomClient({ onState = noop, onRun = noop, onStatus = noop, onConnection = noop } = {}) {
  let connection = 'idle';
  function setConnection(next) {
    if (next === connection) return;
    connection = next;
    onConnection(next);
  }
  function joined() {
    // A returning running seat isn't playable until an authoritative frame.
    clearTimeout(timeout);
    retryUntil = attempt = 0;
    setConnection('connected');
    onStatus('');
  }
  let socket, room, resume, timeout, pulse, retry;
  let retryUntil = 0, attempt = 0, visible = true, latency = 0;
  let seq, edge, pendingDash, bits, run, prev, arrived, nextPing, lastPacket;
  function resetRound() {
    seq = edge = pendingDash = bits = 0;
    run = prev = null;
    arrived = performance.now();
  }
  resetRound();

  function send(m) {
    if (socket?.readyState !== 1 || socket.bufferedAmount > 16_384) return false;
    socket.send(JSON.stringify(m));
    return true;
  }
  function stop(message = '') {
    clearInterval(pulse);
    clearTimeout(timeout);
    clearTimeout(retry);
    const ws = socket;
    socket = resume = null;
    retryUntil = attempt = latency = 0;
    ws?.close();
    resetRound();
    if (room) { room = null; onState(null); }
    setConnection('idle');
    onStatus(message);
  }

  function postInput() {
    if (connection !== 'connected' || !visible || !room || room.phase !== 'running' || !run || run.status !== 'running') return;
    const age = Math.max(0, performance.now() - arrived);
    const tick = run.tick + Math.round((age + latency) * .06) + 1;
    send({ type: 'input', round: room.round, tick, seq: ++seq, edge, held: bits & 15 });
  }

  function heartbeat() {
    if (!socket || !room) return;
    const now = performance.now();
    if (visible && now - lastPacket > 5000) return lost(socket);
    if (now >= nextPing) {
      send({ type: 'ping', sent: Math.round(now) });
      nextPing = now + 1500;
    }
    postInput();
  }

  function receive(m) {
    switch (m.type) {
      case 'notice': onStatus(m.message); break;
      case 'refused': stop(m.message); break;
      case 'seat':
        if (m.v !== PROTOCOL || !isToken(m.resume)) return stop('Incompatible game version.');
        resume = m.resume;
        nextPing = 0;
        resetRound();
        clearInterval(pulse);
        pulse = setInterval(heartbeat, 1000 / 30);
        break;
      case 'state': {
        const entering = m.room.phase === 'running' && room?.phase !== 'running';
        if (entering || m.room.phase === 'lobby') resetRound();
        room = m.room;
        room.invite = isToken(room.invite)
          ? location.origin + location.pathname + '#crew=' + room.invite : null;
        onState(room);
        if (room?.phase === 'running' &&
          ((!visible && (entering || connection !== 'connected')) ||
           (visible && !room.seats.find(s => s.id === room.seatId)?.connected)))
          send({ type: 'focus', round: room.round, visible });
        if (room.phase === 'lobby' && connection !== 'connected') joined();
        break;
      }
      case 'frame': {
        if (!room || m.round !== room.round || m.run.tick < (run?.tick ?? 0)) return;
        if (pendingDash && m.ack[room.playerId] >= pendingDash) pendingDash = 0;
        arrived = performance.now();
        prev = run;
        run = decodeFrame(m);
        // An explicit keyframe on reconnect or focus may already include
        // effects still waiting in the server's three-tick event batch.
        if (prev) run.events = run.events.filter(e => e.id > prev.eventSeq);
        onRun(run, room.playerId);
        if (connection !== 'connected') joined();
        break;
      }
      case 'pong':
        latency = Math.max(0, Math.min(200, (performance.now() - m.sent) / 2));
        break;
    }
  }

  function lost(ws, code = 0) {
    if (socket !== ws) return;
    socket = null;
    clearTimeout(timeout);
    clearInterval(pulse);
    bits = pendingDash = 0;
    if (ws.readyState < 2) ws.close();
    if (!resume) return stop(unavailable);
    if ([1007, 1008, 1009, 4000].includes(code)) return stop('The room closed. Try a fresh invite.');
    retryUntil ||= performance.now() + RETURN_MS;
    const wait = Math.min(2500, 250 * 2 ** attempt++);
    if (performance.now() + wait >= retryUntil)
      return stop('Lost the room. Join the next lobby or play Solo.');
    setConnection('reconnecting');
    onStatus('Connection lost. Returning to your seat…');
    retry = setTimeout(() => connect({ type: 'resume', resume }), wait);
  }

  function connect(auth) {
    if (!allowedOrigin() || typeof WebSocket !== 'function') return stop(unavailable);
    if (socket || (retryUntil && auth.type !== 'resume')) return;
    let ws;
    try {
      const endpoint = new URL('/ws', location.origin);
      endpoint.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = socket = new WebSocket(endpoint.href);
    } catch { return stop(unavailable); }
    if (!resume) { setConnection('connecting'); onStatus('Connecting…'); }
    timeout = setTimeout(() => lost(ws), 4500);
    ws.onopen = () => { if (ws === socket) send({ ...auth, v: PROTOCOL }); };
    ws.onmessage = event => {
      if (ws !== socket) return;
      let packet;
      try { packet = JSON.parse(event.data); }
      catch { return stop('Room connection failed. Solo is available.'); }
      lastPacket = performance.now();
      receive(packet);
    };
    ws.onerror = () => { /* the subsequent close runs recovery */ };
    ws.onclose = event => lost(ws, event.code);
  }

  return {
    host: () => connect({ type: 'host' }),
    join(value) {
      const invite = invitation(value);
      if (!invite) return onStatus('Paste a private invite from this Afterwake server.');
      connect({ type: 'join', invite });
    },
    ready: ready => send({ type: 'ready', ready }),
    start: (mode = 'slice') => send({ type: 'start', mode }),
    lock: locked => send({ type: 'lock', locked }),
    rotate: () => send({ type: 'rotate' }),
    kick: id => send({ type: 'kick', id }),
    input(value) {
      if (connection !== 'connected' || !visible || !socket || room?.phase !== 'running') return;
      const next = value & 31;
      if (next === bits) return;
      if ((next & 16) && !(bits & 16)) { edge++; pendingDash = seq + 1; }
      bits = next;
      postInput();
    },
    upgrade(id) {
      const player = run?.players[room?.playerId];
      if (connection === 'connected' && player?.offer) send({ type: 'upgrade', round: room.round, id, until: player.offerUntil });
    },
    focus(value) {
      if (visible === !!value) return;
      visible = !!value;
      if (visible) lastPacket = performance.now();
      bits = pendingDash = 0;
      if (connection === 'connected' && room?.phase === 'running') send({ type: 'focus', visible, round: room.round });
    },
    view(now = performance.now()) {
      if (connection !== 'connected') return run;
      return renderView(run, prev, room?.playerId, now - arrived, latency, bits & 15, pendingDash);
    },
    leave() {
      if (resume) send({ type: 'leave' });
      stop();
    }
  };
}
