// The Copperline circuit: a closed Catmull-Rom spline through hand-placed
// control points, sampled into a dense centreline. Every sample knows its
// distance along the loop, so cars, laps and the minimap all share one idea
// of "how far around the track".
import { WORLD } from './config.js';

// Control points of the loop, in world coordinates. The start/finish straight
// is the run from the last point back to the first, along the top of the map.
const CONTROL = [
  [706, 489],
  [1597, 354],
  [2501, 408],
  [3149, 759],
  [3311, 1380],
  [2812, 1839],
  [2002, 1947],
  [1597, 1677],
  [1165, 1920],
  [652, 1596],
  [490, 1002],
];

export const TRACK_HALF_WIDTH = 56;
const SAMPLE_STEP = 6;

/** One Catmull-Rom point between p1 and p2, with p0/p3 as neighbours. */
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x =
    0.5 *
    (2 * p1[0] +
      (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y =
    0.5 *
    (2 * p1[1] +
      (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

/** Sample the closed spline into { x, y, dist, angle } points, ~6 px apart. */
function buildSamples() {
  const raw = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.max(4, Math.round(segLen / SAMPLE_STEP));
    for (let s = 0; s < steps; s += 1) raw.push(catmull(p0, p1, p2, p3, s / steps));
  }
  const samples = [];
  let dist = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const [x, y] = raw[i];
    const [nx, ny] = raw[(i + 1) % raw.length];
    if (i > 0) dist += Math.hypot(x - raw[i - 1][0], y - raw[i - 1][1]);
    samples.push({ x, y, dist, angle: Math.atan2(ny - y, nx - x) });
  }
  return samples;
}

export const SAMPLES = buildSamples();
export const TRACK_LENGTH = SAMPLES[SAMPLES.length - 1].dist +
  Math.hypot(SAMPLES[0].x - SAMPLES[SAMPLES.length - 1].x, SAMPLES[0].y - SAMPLES[SAMPLES.length - 1].y);
export const WORLD_BOUNDS = WORLD;

/** Nearest centreline sample to (x, y); `hint` starts the search nearby. */
export function nearestSample(x, y, hint = 0) {
  const n = SAMPLES.length;
  let best = hint % n;
  let bestD = Infinity;
  // A full scan is cheap at this sample count and never gets stuck in a
  // local minimum on a loop that folds back near itself.
  for (let i = 0; i < n; i += 1) {
    const dx = SAMPLES[i].x - x;
    const dy = SAMPLES[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestD), sample: SAMPLES[best] };
}

/** The centreline point `ahead` px further along from sample `index`. */
export function pointAhead(index, ahead) {
  const n = SAMPLES.length;
  const start = SAMPLES[index].dist;
  let target = start + ahead;
  if (target >= TRACK_LENGTH) target -= TRACK_LENGTH;
  // Binary search for the sample whose dist is nearest to target.
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (SAMPLES[mid].dist < target) lo = mid + 1;
    else hi = mid;
  }
  return SAMPLES[lo];
}

/** Curvature ahead of a sample: 0 on a straight, up to ~1 in the hairpins. */
export function curvatureAhead(index, ahead = 160) {
  const a0 = SAMPLES[index].angle;
  const a1 = pointAhead(index, ahead).angle;
  let d = a1 - a0;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return Math.abs(d);
}

/** Signed lateral offset of (x, y) from the centreline at sample `index`. */
export function lateralOffset(x, y, index) {
  const s = SAMPLES[index];
  const dx = x - s.x;
  const dy = y - s.y;
  // Normal to the track direction at this sample.
  return -dx * Math.sin(s.angle) + dy * Math.cos(s.angle);
}
