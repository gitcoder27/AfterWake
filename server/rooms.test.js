import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import WebSocket from 'ws';
import { createAfterwakeServer } from './index.js';
import { createReferee } from './referee.js';
import { createRoomClient, takeInvite } from '../src/net/index.js';
import { isToken, PROTOCOL } from '../src/net/protocol.js';
import * as sim from '../src/sim/index.js';

async function until(fn, label) {
  const start = Date.now();
  while (!fn()) {
    if (Date.now() > start + 4000) assert.fail('Timed out: ' + label);
    await sleep(8);
  }
  return fn();
}

async function service(t, options = {}) {
  const app = createAfterwakeServer({ port: 0, options });
  const { port } = await app.listen();
  const origin = 'http://127.0.0.1:' + port;
  const endpoint = 'ws://127.0.0.1:' + port + '/ws';
  const peers = [];
  t.after(async () => {
    for (const p of peers) p.ws.terminate();
    await app.close();
  });
  async function connect(type, args = {}) {
    const ws = new WebSocket(endpoint, { origin });
    const messages = [];
    const last = kind => messages.findLast(m => m.type === kind);
    const peer = {
      ws, messages, last,
      send: (type, args = {}) => ws.send(JSON.stringify({ type, ...args })),
      get state() { return last('state')?.room; },
      get frame() { return last('frame'); },
      get resume() { return last('seat')?.resume; }
    };
    peers.push(peer);
    ws.on('message', data => messages.push(JSON.parse(data)));
    ws.on('open', () => peer.send(type, { v: PROTOCOL, ...args }));
    await until(() => peer.state || last('refused'), 'seat or refusal');
    return peer;
  }
  return { app, origin, endpoint, connect };
}

test('real sockets: scoped credentials, ready gate, input, repeated edge, return and host transfer', async t => {
  const { connect, app } = await service(t);
  const a = await connect('host');
  const invite = a.state.invite;
  const b = await connect('join', { invite });
  assert.ok(isToken(invite) && isToken(a.resume) && isToken(b.resume));
  assert.ok(invite !== a.resume && b.resume !== a.resume);
  assert.equal(b.state.invite, null);
  assert.ok(!JSON.stringify(b.messages).includes(a.resume));
  assert.equal(app.roomCount, 1);
  a.send('ready', { ready: true });
  a.send('start', { mode: 'slice' });
  await until(() => a.last('notice'), 'premature host start refused');
  b.send('ready', { ready: true });
  b.send('start', { mode: 'slice' });
  await until(() => b.last('notice') && a.state.canStart, 'guest cannot start');
  assert.equal(a.state.phase, 'lobby');
  a.send('start', { mode: 'slice' });
  await until(() => a.frame && b.frame, 'first complete keyframe');
  const input = (peer, seq, held, edge) => peer.send('input', {
    round: peer.state.round, tick: peer.frame.run.tick + 1, seq, held, edge,
    // Bogus client fields must not award credit or steer the other player.
    playerId: 0, score: 999_999, x: 999
  });
  input(a, 1, 2, 1);
  input(b, 1, 1, 0);
  input(b, 1, 2, 1);
  await until(() => a.frame.ack[0] && b.frame.ack[1], 'server accepted both inputs');
  const dash = p => p.messages.find(m => m.run?.events.some(e => e.type === 'dash'));
  await until(() => dash(a) && dash(b), 'ordered events on both sockets');
  assert.deepEqual(dash(a), dash(b));
  assert.equal(dash(a).run.events.filter(e => e.type === 'dash').length, 1);
  assert.ok(a.frame.run.players[0].heading > 0 && b.frame.run.players[1].heading < 0);
  assert.equal(b.frame.run.score, 0);
  assert.equal(b.frame.run.players[0].x < 100, true);
  const late = await connect('join', { invite });
  assert.match(late.last('refused').message, /in progress/);
  assert.equal(late.frame, undefined);
  const savedToken = b.resume;
  const savedTick = b.frame.run.tick;
  b.ws.terminate();
  await until(() => !a.state.seats[1].connected, 'dropped seat held');
  const rejoined = await connect('resume', { resume: savedToken });
  await until(() => rejoined.frame, 'rejoin snapshot');
  assert.ok(rejoined.resume !== savedToken);
  assert.equal(rejoined.state.playerId, 1);
  assert.ok(rejoined.frame.run.tick >= savedTick);
  assert.equal(rejoined.frame.run.seed, b.frame.run.seed);
  assert.equal(rejoined.frame.run.players[1].hull, b.frame.run.players[1].hull);
  assert.equal(dash(rejoined), undefined);
  const stale = await connect('resume', { resume: savedToken });
  assert.ok(stale.last('refused'));
  input(rejoined, 1, 2, 0);
  await until(() => rejoined.frame.ack[1] === 1, 'rejoined rider steers');
  a.send('leave');
  await until(() => rejoined.state.isHost && rejoined.state.seats.length === 1, 'host transfer');
  const tick = rejoined.frame.run.tick;
  await until(() => rejoined.frame.run.tick > tick, 'one player continues');
  assert.equal(rejoined.frame.run.players[0].connected, false);
  rejoined.send('leave');
  await until(() => app.roomCount === 0, 'empty room removed');
});

test('separate lobbies, invite rotation, lock, eviction and four-rider capacity', async t => {
  const { connect } = await service(t);
  const host = await connect('host'), other = await connect('host');
  const invite = host.state.invite;
  host.send('lock', { locked: true });
  await until(() => host.state.locked, 'locked');
  assert.match((await connect('join', { invite })).last('refused').message, /locked/);
  host.send('lock', { locked: false });
  await until(() => !host.state.locked, 'unlocked');
  const guest = await connect('join', { invite });
  guest.send('kick', { id: host.state.seatId });
  await until(() => guest.last('notice'), 'guest cannot kick');
  host.send('kick', { id: guest.state.seatId });
  await until(() => guest.last('refused') && host.state.invite !== invite, 'eviction');
  assert.ok((await connect('join', { invite })).last('refused'));
  assert.ok((await connect('resume', { resume: guest.resume })).last('refused'));
  const roster = [host];
  for (let i = 1; i < 4; i++) roster.push(await connect('join', { invite: host.state.invite }));
  const excess = await connect('join', { invite: host.state.invite });
  assert.match(excess.last('refused').message, /four/);
  for (const p of roster) p.send('ready', { ready: true });
  await until(() => host.state.canStart, 'all four ready');
  host.send('start', { mode: 'vigil' });
  await until(() => roster.every(p => p.frame?.run.tick > 0), 'four-rider round');
  for (const p of roster) {
    assert.equal(p.frame.run.players.length, 4);
    assert.equal(p.frame.run.mode, 'vigil');
    assert.equal(p.frame.run.seed, host.frame.run.seed);
  }
  assert.equal(other.state.seats.length, 1);
  assert.equal(other.frame, undefined);
});

test('same-origin service fails closed on cross-origin, query-string, malformed or oversized packets', async t => {
  const { endpoint, origin, connect } = await service(t);
  assert.deepEqual(await (await fetch(origin + '/healthz')).json(), { afterwake: true, protocol: PROTOCOL });
  assert.equal((await fetch(origin + '/server/index.js')).status, 404);
  for (const [url, from] of [[endpoint, 'https://example.invalid'], [endpoint + '?join=bad', origin]]) {
    await new Promise((resolve, reject) => {
      const socket = new WebSocket(url, { origin: from });
      socket.once('open', () => reject(new Error('Accepted a forbidden handshake')));
      socket.once('error', e => { assert.match(e.message, /403/); resolve(); });
    });
  }
  for (const [data, expected] of [['{', 1007], [Buffer.from('x'), 1008], ['x'.repeat(1200), 1009]]) {
    const p = await connect('host');
    const code = new Promise(resolve => p.ws.once('close', resolve));
    p.ws.send(data);
    assert.equal(await code, expected);
  }
});

test('actual client connector: fragment scrub, movement, prediction, hidden return and socket recovery', async t => {
  const { origin } = await service(t, { detachMs: 200 });
  const sockets = [];
  const originalWs = globalThis.WebSocket;
  globalThis.location = new URL(origin + '/?debug=1');
  globalThis.history = { replaceState: (_, __, path) => { globalThis.location = new URL(path, origin); } };
  globalThis.WebSocket = class extends WebSocket {
    constructor(url) { super(url, { origin }); sockets.push(this); }
  };
  function client() {
    const p = {};
    p.net = createRoomClient({
      onState: s => { p.state = s; },
      onRun: r => { p.run = r; },
      onStatus: m => { p.status = m; }
    });
    return p;
  }
  const a = client(), b = client();
  t.after(() => {
    a.net.leave(); b.net.leave();
    globalThis.WebSocket = originalWs;
    delete globalThis.history;
    delete globalThis.location;
  });
  a.net.host();
  await until(() => a.state?.invite, 'private URL');
  location.hash = new URL(a.state.invite).hash;
  const token = takeInvite();
  assert.equal(location.href, origin + '/?debug=1');
  assert.ok(isToken(token));
  b.net.join(token);
  await until(() => b.state?.seats.length === 2, 'two clients');
  a.net.ready(true); b.net.ready(true);
  await until(() => a.state.canStart, 'ready');
  a.net.start('hook');
  await until(() => a.run && b.run, 'playing');
  a.net.input(2); b.net.input(1);
  await until(() => a.run.players[0].heading > 0.2 && b.run.players[1].heading < -0.2, 'turning');
  const before = structuredClone(a.run);
  const visual = a.net.view(performance.now() + 40);
  assert.ok(visual.players[0].heading !== a.run.players[0].heading);
  assert.deepEqual(a.run, before);
  b.net.focus(false);
  await until(() => !a.run.players[1].connected, 'hidden board detached');
  b.net.focus(true);
  await until(() => a.run.players[1].connected, 'seat recovered');
  assert.ok(a.run.players[1].trail.length <= 5);
  const tick = a.run.tick;
  sockets[1].terminate();
  await until(() => !a.state.seats[1].connected, 'guest dropped');
  await until(() => sockets.length === 3 && a.state.seats[1].connected && b.run.tick > tick, 'auto-rejoin');
  assert.equal(a.run.seed, b.run.seed);
  assert.equal(b.state.playerId, 1);
});

// Fake wall clock but real simulation. No 20-second sleeps in the test suite.
function fixture() {
  let now = 100;
  const ref = createReferee(sim, { now: () => now });
  function peer(type, fields = {}) {
    const p = {
      readyState: 1, bufferedAmount: 0, events: [],
      send(data) {
        const m = JSON.parse(data);
        if (m.run) this.events.push(...m.run.events);
        if (m.type !== 'seat') this[m.type] = m;
      },
      close() { this.readyState = 3; },
      post(type, m = {}) { ref.message(this, { type, ...m }); }
    };
    p.post(type, { ...fields, v: PROTOCOL });
    return p;
  }
  const a = peer('host');
  const b = peer('join', { invite: a.state.room.invite });
  a.post('ready', { ready: true }); b.post('ready', { ready: true });
  a.post('start', { mode: 'hook' });
  return { a, b, ref, peer, pass(ms) { now += ms; ref.cleanup(); } };
}

test('silent controls neutralize, disconnect clears wake, all-away freeze and seat expiry use wall time', () => {
  const { a, b, ref, peer, pass } = fixture();
  const round = a.state.room.round;
  const run = a.seat.room.run;
  const resume = a.seat.credential;
  a.post('input', { round, seq: 1, held: 2, edge: 0, tick: 1 });
  for (let i = 0; i < 9; i++) ref.tick();
  assert.ok(Math.abs(run.players[0].heading - Math.PI / 15) < 0.0001);
  a.post('input', { round, seq: 2, held: 1, edge: 1, tick: 500 });
  for (let i = 0; i < 9; i++) ref.tick();
  a.post('input', { round, seq: 3, held: 1, edge: 1, tick: 1 });
  ref.tick();
  a.post('input', { round, seq: 4, held: 0, edge: 1, tick: run.tick + 1 });
  ref.tick();
  assert.equal(run.players[0].dashing, 0);
  assert.ok(Math.abs(run.players[0].heading - Math.PI / 15) < 0.0001);
  ref.disconnected(a); ref.disconnected(b);
  const tick = run.tick;
  pass(1001);
  assert.ok(run.players.every(p => !p.connected && p.trail.length === 1));
  ref.tick();
  assert.equal(run.tick, tick);
  pass(19_000);
  assert.equal(ref.size, 0);
  assert.ok(peer('resume', { resume }).refused);
});

test('a returning, temporarily hidden last rider inherits a departed host’s privileges', () => {
  const { a, b, ref, pass } = fixture();
  const round = b.state.room.round;
  b.post('focus', { visible: false, round });
  pass(1001);
  a.post('leave');
  b.post('focus', { visible: true, round });
  ref.tick();
  assert.equal(b.state.room.isHost, true);
  assert.equal(b.seat.room.run.tick, 1);
  assert.equal(b.seat.room.run.players[1].connected, true);
});

test('one upgrade per seat/window; fresh opt-in and round identity required on rematch', () => {
  const { a, b, ref } = fixture();
  const round = a.state.room.round;
  const run = a.seat.room.run;
  for (let n = 0; n < 200; n++) {
    if (n % 3 === 0) a.post('input', { round, seq: n + 1, held: 1, edge: 0, tick: n + 1 });
    ref.tick();
  }
  assert.ok(a.frame.run.score > 0);
  assert.equal(a.frame.run.score, b.frame.run.score);
  assert.deepEqual(a.events, b.events);
  assert.ok(b.events.some(e => e.type === 'seal' && e.count && e.polygon.length));
  run.tick = 1199;
  ref.tick();
  a.post('upgrade', { round, id: 'fork', until: 0 });
  assert.equal(run.players[0].upgrades.length, 0);
  a.post('upgrade', { round, id: 'fork', until: run.players[0].offerUntil });
  a.post('upgrade', { round, id: 'echo', until: run.players[0].offerUntil });
  for (let n = 0; n < 3; n++) ref.tick();
  assert.deepEqual(run.players[0].upgrades, ['fork']);
  assert.equal(run.players[1].upgrades.length, 0);
  assert.equal(b.events.filter(e => e.type === 'upgrade').length, 1);
  run.tick = run.duration * 60 - 1;
  ref.tick();
  assert.equal(a.state.room.phase, 'ended');
  assert.equal(b.frame.run.status, 'won');
  a.post('ready', { ready: true });
  a.post('start', { mode: 'hook' });
  assert.equal(a.state.room.phase, 'lobby');
  b.post('ready', { ready: true });
  a.post('start', { mode: 'slice' });
  assert.equal(a.state.room.round, round + 1);
  b.post('input', { round, seq: 1, held: 1, edge: 1, tick: 1 });
  for (let n = 0; n < 3; n++) ref.tick();
  assert.equal(b.frame.run.players[1].dashing, 0);
});
