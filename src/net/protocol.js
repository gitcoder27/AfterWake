// Only presentation data crosses the wire. The referee keeps all geometry,
// collision samples, timers and scores at their original precision.
export const PROTOCOL = 2;
export const RETURN_MS = 20_000;
export const isToken = s => typeof s === 'string' && /^[\w-]{22}$/.test(s);
const coord = n => Math.round(n * 256);
const angle = n => Math.round(n * 10000);

function packTrail(points) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    // Keep both ends and every other sample, aligned by tick so the middle
    // doesn't shimmer as the tail expires. Never use these to score a loop.
    if (!i || i === points.length - 1 || p.tick % 2 === 0)
      out.push(coord(p.x), coord(p.z), p.tick);
  }
  return out;
}

function unpackTrail(points) {
  const out = [];
  for (let i = 0; i < points.length; i += 3)
    out.push({ x: points[i] / 256, z: points[i + 1] / 256, tick: points[i + 2] });
  return out;
}

// Each delivery is independently usable, including immediately after a stall.
// Deflate can reuse repeated runs of coordinates, but no baseline is required.
export function encodeFrame(run, events, round, ack) {
  const players = run.players.map(p => ({ ...p, trail: packTrail(p.trail) }));
  const enemies = run.enemies.map(e => [
    e.id, e.type, coord(e.x), coord(e.z), angle(e.heading), e.phase, e.remaining, e.owner ?? null
  ]);
  const stats = { ...run.stats };
  if (run.status === 'running') delete stats.bestPolygon;
  return JSON.stringify({
    type: 'frame', round, ack,
    run: { ...run, players, enemies, stats, events, cutoffs: undefined }
  }, (_, v) => typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 10000) / 10000 : v);
}

export function decodeFrame({ run }) {
  for (const player of run.players) player.trail = unpackTrail(player.trail);
  run.enemies = run.enemies.map(([id, type, x, z, heading, phase, remaining, owner]) => ({
    id, type, x: x / 256, z: z / 256, heading: heading / 10000, phase, remaining, owner
  }));
  return run;
}
