// Angles and test timing. No Bluetooth and no page in here, so that it can be tested alone.

export const SERVICE = '6f1d0001-8c5e-4b7a-9d42-3a1be0c47d10';
export const DATA = '6f1d0002-8c5e-4b7a-9d42-3a1be0c47d10';
export const COMMAND = '6f1d0003-8c5e-4b7a-9d42-3a1be0c47d10';
const STATES = ['needs still start', 'measuring still', 'ready'];

// The 20 bytes the firmware sends (plan-2-neck-rotation.md).
export function decode(view) {
  if (view.byteLength !== 20) throw new Error(`packet of ${view.byteLength} bytes`);
  const q = [0, 1, 2, 3].map(i => view.getInt16(4 + 2 * i, true) / 32767);
  const b = i => view.getUint8(12 + i);
  return { t: view.getUint32(0, true) / 1e6, q, state: STATES[b(0)], progress: b(1), volt: 2.5 + b(2) / 100,
           lost: b(3), froze: b(4), still: b(5) === 1, counter: b(6), version: b(7) };
}

const conj = q => [q[0], -q[1], -q[2], -q[3]];
const mul = (a, b) => [
  a[0]*b[0] - a[1]*b[1] - a[2]*b[2] - a[3]*b[3], a[0]*b[1] + a[1]*b[0] + a[2]*b[3] - a[3]*b[2],
  a[0]*b[2] - a[1]*b[3] + a[2]*b[0] + a[3]*b[1], a[0]*b[3] + a[1]*b[2] - a[2]*b[1] + a[3]*b[0]];
const DEG = 180 / Math.PI;

const rotate = (q, v) => mul(mul(q, [0, ...v]), conj(q)).slice(1);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const LID = [0, 0, 1], ARROW = [0, 1, 0];  // device axes: out through the lid, along the lid arrow

// Angle in degrees between the position `zero` and now, for one kind of movement (tests.mjs).
// Earth axes have z up; which way the person faces comes from the lid, so that nothing has to
// be set up. null = cannot be told in this position. limb: 'left' or 'right', needed for 'thumb'.
export function angleOf(kind, zero, q, limb) {
  if (kind === 'flex' || kind === 'raise' || kind === 'thumb') {
    // Hand and foot: where the fingers or toes (against the lid arrow) have gone, seen from the device itself.
    // The lid is on the back of the hand or the top of the foot; the thumb is on the device's right
    // on the right hand and on its left on the left hand.
    const [x, y, z] = rotate(mul(conj(zero), q), [0, -1, 0]);
    return Math.atan2(kind === 'flex' ? -z : kind === 'raise' ? z : limb === 'left' ? -x : x, -y) * DEG;
  }
  const r = mul(q, conj(zero));  // the movement, seen in earth axes
  if (kind === 'turn') {
    const a = 2 * Math.atan2(r[3], r[0]) * DEG;
    return a > 180 ? a - 360 : a < -180 ? a + 360 : a;
  }
  if (kind === 'swing') {
    const a = rotate(zero, ARROW), b = rotate(q, ARROW);
    const cross = [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
    return Math.atan2(Math.hypot(...cross), dot(a, b)) * DEG;
  }
  const lid = rotate(zero, LID), flat = Math.hypot(lid[0], lid[1]);
  if (flat < 0.5) return null;  // the lid must look forward, not up
  const forward = [lid[0] / flat, lid[1] / flat, 0], left = [-forward[1], forward[0], 0];
  const top = rotate(r, [0, 0, 1]);  // where the point that was on top has gone
  return Math.atan2(dot(top, kind === 'forward' ? forward : left), top[2]) * DEG;
}

const HOLD_S = 0.3;

// Largest angle to one side that was held for at least HOLD_S.
export function held(samples, side) {
  let best = 0, from = 0;
  for (let k = 0; k < samples.length; k++) {
    while (samples[k].t - samples[from].t > HOLD_S) from++;
    if (from === 0 && samples[k].t - samples[0].t < HOLD_S * 0.9) continue;
    let low = Infinity;
    for (let j = from; j <= k; j++) low = Math.min(low, side * samples[j].a);
    best = Math.max(best, low);
  }
  return best;
}

// The limb counts as back at the start within BACK_DEG, and as gone again beyond AWAY_DEG.
const BACK_DEG = 12, AWAY_DEG = 15;
// Movements around the vertical: gravity does not correct them, so they can drift within a minute.
const DRIFTING = new Set(['turn', 'thumb']);

export const TIMING = { prepare: 5, move: 10, rest: 5, repetitions: 3 };

// One measurement: 5 s to get ready, then three times 10 s of moving with 5 s of rest.
// Angles count from the very first start position. Only movements that can drift get a new zero at the end of
// every pause; there, coming back a few degrees off shifts the next angles by as much. A pause only counts while
// the limb is back at the start ('return' waits for that): otherwise a limb still stretched out would become 0.
export class Session {
  constructor(kind, t, { limb, timing = TIMING, drifts = DRIFTING.has(kind) } = {}) {
    this.kind = kind;
    this.drifts = drifts;
    this.limb = limb;
    this.start = null;  // the very first zero: where the limb has to return to
    this.timing = timing;
    this.phase = 'prepare';
    this.since = t;
    this.now = t;
    this.zero = null;
    this.recent = [];
    this.samples = [];
    this.reps = [];
    this.lostBefore = null;
  }
  get done() { return this.phase === 'done'; }
  get left() { return this.done || this.phase === 'return' ? 0 : Math.max(0, this.timing[this.phase] - (this.now - this.since)); }

  add(p) {
    if (this.done) return;
    this.now = p.t;
    this.recent.push(p);
    while (p.t - this.recent[0].t > 0.5) this.recent.shift();
    if (this.phase === 'move') {
      const a = angleOf(this.kind, this.zero, p.q, this.limb);
      this.upright &&= a !== null;
      this.samples.push({ t: p.t, a: a ?? 0 });
    }
    if (this.phase === 'return' ? this.#off(p) <= BACK_DEG : this.phase === 'rest' && this.#off(p) > AWAY_DEG) {
      this.phase = this.phase === 'return' ? 'rest' : 'return';
      this.since = p.t;
    }
    if (this.phase === 'return' || p.t - this.since < this.timing[this.phase]) return;
    if (this.phase === 'move') this.#finishRepetition(p);
    else this.#startRepetition(p);
    this.since = p.t;
  }

  // how far the limb is from the start; a position that cannot be judged must not block the test
  #off(p) { return Math.abs(angleOf(this.kind, this.start, p.q, this.limb) ?? 0); }

  #startRepetition(p) {
    // mean of the last half second; the quaternions are close together, so a plain mean is fine
    const first = this.recent[0].q, sum = [0, 0, 0, 0];
    for (const { q } of this.recent) {
      const sign = q.reduce((s, v, i) => s + v * first[i], 0) < 0 ? -1 : 1;
      q.forEach((v, i) => { sum[i] += sign * v; });
    }
    const size = Math.hypot(...sum);
    const here = sum.map(v => v / size);
    this.start ??= here;
    this.zero = this.drifts ? here : this.start;
    this.samples = [];
    this.lostBefore = p.lost;
    this.upright = true;
    this.phase = 'move';
  }

  #finishRepetition(p) {
    const s = this.samples, peak = side => Math.max(0, ...s.map(v => side * v.a));
    this.reps.push({ first: held(s, 1), second: held(s, -1), peakFirst: peak(1), peakSecond: peak(-1), back: s.at(-1).a,
                     problem: p.lost !== this.lostBefore ? 'data lost' : !this.upright ? 'device not upright' : null });
    this.phase = this.reps.length === this.timing.repetitions ? 'done' : this.#off(p) <= BACK_DEG ? 'rest' : 'return';
  }
}

export function summary(reps) {
  const good = reps.filter(r => !r.problem);
  if (!good.length) return null;
  const end = name => {
    const v = good.map(r => r[name]);
    return { best: Math.max(...v), mean: v.reduce((a, b) => a + b, 0) / v.length };
  };
  return { first: end('first'), second: end('second'), count: good.length };
}

// For trying the page without the device: how it would sit after moving by `deg` ...
export function simulatedPose(kind, deg, limb) {
  const turn = (axis, d) => { const h = d / DEG / 2, k = Math.sin(h); return [Math.cos(h), ...axis.map(v => v * k)]; };
  if (kind === 'flex') return turn([1, 0, 0], deg);  // lid up, turned about the device's own axes
  if (kind === 'raise') return turn([1, 0, 0], -deg);
  if (kind === 'thumb') return turn([0, 0, 1], limb === 'left' ? -deg : deg);
  return mul(turn({ turn: [0, 0, 1], side: [-1, 0, 0] }[kind] ?? [0, 1, 0], deg), [0.5, 0.5, 0.5, 0.5]);
}

// ... and the 20 bytes it would send.
export function simulatedPacket(t, q, { state, progress, counter, still = 0 }) {
  const d = new DataView(new ArrayBuffer(20));
  d.setUint32(0, Math.round(t * 1e6) >>> 0, true);
  q.forEach((v, i) => d.setInt16(4 + 2 * i, Math.round(v * 32767), true));
  [state, progress, 160, 0, 0, still, counter & 255, 1].forEach((v, i) => d.setUint8(12 + i, v));
  return d;
}
