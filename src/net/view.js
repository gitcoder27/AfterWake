import { move } from '../sim/movement.js';

function pose(a, b, t) {
  const d = b.heading - a.heading;
  return {
    ...b, x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t,
    heading: a.heading + Math.atan2(Math.sin(d), Math.cos(d)) * t
  };
}

function smooth(a, b, t) {
  if (!a || !b || (b.x - a.x) ** 2 + (b.z - a.z) ** 2 > 9 || t >= 1) return b;
  return pose(a, b, t);
}

// Only kinematics are predicted. Never run collisions, closure logic, draft
// choices, scoring or effects here. The next keyframe replaces this projection.
function predict(p, tick, elapsed, controls, pendingDash) {
  if (!p.connected || p.knocked) return p;
  const frames = Math.min(6, elapsed * .06), whole = Math.floor(frames);
  const q = { ...p, trail: p.trail.slice() };
  let last;
  for (let n = 0; n <= whole; n++) {
    if (n === whole) last = { x: q.x, z: q.z, heading: q.heading };
    move(q, controls | (n === 0 && pendingDash ? 16 : 0), tick + n + 1);
  }
  const result = pose(last, q, frames - whole);
  result.trail[result.trail.length - 1] = { x: result.x, z: result.z, tick: tick + frames };
  return result;
}

export function renderView(run, prev, playerId, age, latency, held, pendingDash) {
  if (!run || run.status !== 'running') return run;
  const span = prev ? run.tick - prev.tick : 0;
  const t = span > 0 && span <= 6 ? Math.min(1, Math.max(0, age * .06 / span)) : 1;
  const previous = new Map(prev?.enemies.map(e => [e.id, e]));
  const players = run.players.map((p, i) => {
    if (p.id === playerId) return predict(p, run.tick, Math.max(0, age + latency), held, pendingDash);
    const old = prev?.players[i];
    if (!p.connected || p.knocked || !old?.connected || old.knocked || p.trail.length < 3) return p;
    const q = smooth(old, p, t);
    if (q === p) return p;
    const tick = run.tick - span * (1 - t);
    q.trail = p.trail.filter(a => a.tick < tick);
    q.trail.push({ x: q.x, z: q.z, tick });
    return q;
  });
  return {
    ...run, players,
    enemies: run.enemies.map(e => smooth(previous.get(e.id), e, t)),
    boss: smooth(prev?.boss, run.boss, t)
  };
}
