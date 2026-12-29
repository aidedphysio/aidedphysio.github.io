// How the figure stands, sits or lies for each movement, and how it moves.
// Figure axes: y up, z the way it looks, x its left. Limb movements are written for the left side
// (s = +1) and mirrored for the right (s = -1).
//
// base: posture. bend: what the angle does to the bones. arc: where the angle is drawn (joint, turning axis,
// direction at zero, radius in m). see: camera (degrees around, 0 = from the front, + = from its left; height angle;
// point looked at; how many metres fit in the picture).
const spread = (bones, axis, share) => (r, a, s) => bones.forEach((b, i) => r.turn(b, axis(s), a * share[i]));
const NECK = ['neck1', 'neck2', 'neck3', 'head'], SPINE = ['spine1', 'spine2', 'spine3', 'spine4', 'chest'];
const UP = () => [0, 1, 0], FORWARD = () => [1, 0, 0], LEFT = () => [0, 0, -1], OUT = s => [0, 0, s], BACK = () => [1, 0, 0], FRONT = () => [-1, 0, 0], THUMB = s => [0, -s, 0],
  IN = s => [0, 0, -s], OUTWARDS = s => [0, s, 0];
const neck = [0.2, 0.2, 0.25, 0.35], even = [0.2, 0.2, 0.2, 0.2, 0.2];

export const POSES = {
  'neck-rotation': { base: 'sit', bend: spread(NECK, UP, neck), arc: { joint: 'head', at: [0, 0.075, -0.01], axis: UP, zero: [0, 0, 1], r: 0.25 }, see: [28, 34, [0, 1.12, 0], 0.95], show: [70, -70] },
  'neck-flexion': { base: 'sit', bend: spread(NECK, FORWARD, neck), arc: { joint: 'neck2', axis: FORWARD, zero: [0, 1, 0], r: 0.34 }, see: [82, 6, [0, 1.1, 0.03], 0.95], show: [45, -55] },
  'neck-side': { base: 'sit', bend: spread(NECK, LEFT, neck), arc: { joint: 'neck2', at: [0, 0, 0.06], axis: LEFT, zero: [0, 1, 0], r: 0.36 }, see: [0, 6, [0, 1.1, 0], 0.95], show: [40, -40] },
  'trunk-rotation': { base: 'sitCrossed', bend: spread(SPINE, UP, even), arc: { joint: 'chest', at: [0, 0.05, 0], axis: UP, zero: [0, 0, 1], r: 0.42 }, see: [26, 36, [0, 0.86, 0], 1.25], show: [45, -45] },
  'trunk-flexion': { base: 'stand', bend: (r, a, s) => { const hip = Math.max(0, a - 25) * 0.62; r.lean(hip); spread(SPINE, FORWARD, even)(r, a - hip, s); r.hang(a); },
    arc: { joint: 'hips', at: [0, 0.03, 0], axis: FORWARD, zero: [0, 1, 0], r: 0.62 }, see: [84, 5, [0, 0.9, 0.12], 1.95], show: [95, -25] },
  'trunk-side': { base: 'stand', bend: (r, a, s) => { spread(SPINE, LEFT, even)(r, a, s); r.hangSide(a); }, arc: { joint: 'spine1', at: [0, 0, 0.24], axis: LEFT, zero: [0, 1, 0], r: 0.6 }, see: [0, 5, [0, 1.05, 0], 1.6], show: [35, -35] },

  'trunk-extension-lying': { base: 'front', bend: spread(SPINE, FRONT, [0.3, 0.25, 0.2, 0.15, 0.1]), arc: { joint: 'spine1', axis: FRONT, zero: [0, 1, 0], r: 0.62 }, see: [76, 9, [0, 0.92, 0.1], 1.95], show: [38] },

  'shoulder-flexion': { base: 'stand', bend: (r, a, s) => r.raise(FRONT(), a, s), arc: { joint: 'arm', axis: FRONT, zero: [0, -1, 0], r: 0.4 }, see: [72, 5, [0, 1.25, 0.05], 1.75], show: [165] },
  'shoulder-abduction': { base: 'stand', bend: (r, a, s) => r.raise(OUT(s), a, s), arc: { joint: 'arm', at: [0, 0, 0.06], axis: OUT, zero: [0, -1, 0], r: 0.4 }, see: [0, 5, [0.05, 1.25, 0], 1.75], show: [165] },
  'shoulder-extension': { base: 'stand', bend: (r, a, s) => r.turn('arm', BACK(), a, s), arc: { joint: 'arm', axis: BACK, zero: [0, -1, 0], r: 0.4 }, see: [78, 5, [0, 1.15, 0], 1.35], show: [50] },
  'shoulder-external-side': { base: 'sitArmSide', bend: (r, a, s) => r.turn('forearm', OUTWARDS(s), a, s), arc: { joint: 'forearm', at: [0, 0.03, 0], axis: OUTWARDS, zero: [0, 0, 1], r: 0.32 }, see: [16, 42, [0.12, 0.92, 0.1], 1.2], show: [60] },
  'shoulder-external-front': { base: 'sitArmFront', bend: (r, a, s) => r.turn('forearm', IN(s), a, s), arc: { joint: 'forearm', at: [0, 0, 0.05], axis: IN, zero: [0, 1, 0], r: 0.34 }, see: [14, 8, [0.12, 1.12, 0], 1.25], show: [65] },
  'shoulder-internal-front': { base: 'sitArmFront', bend: (r, a, s) => r.turn('forearm', OUT(s), a, s), arc: { joint: 'forearm', at: [0, 0, 0.05], axis: OUT, zero: [0, 1, 0], r: 0.34 }, see: [14, 8, [0.12, 1.12, 0], 1.25], show: [60] },
  'shoulder-external-out': { base: 'sitArmOut', bend: (r, a, s) => r.turn('forearm', FRONT(), a, s), arc: { joint: 'forearm', at: [0.06, 0, 0], axis: FRONT, zero: [0, 1, 0], r: 0.34 }, see: [62, 8, [0.25, 1.15, 0], 1.25], show: [40] },
  'shoulder-internal-out': { base: 'sitArmOut', bend: (r, a, s) => r.turn('forearm', BACK(), a, s), arc: { joint: 'forearm', at: [0.06, 0, 0], axis: BACK, zero: [0, 1, 0], r: 0.34 }, see: [62, 8, [0.25, 1.15, 0], 1.25], show: [80] },
  'elbow-flexion': { base: 'stand', bend: (r, a, s) => r.turn('forearm', FRONT(), a, s), arc: { joint: 'forearm', axis: FRONT, zero: [0, -1, 0], r: 0.3 }, see: [70, 6, [0.1, 1.12, 0.08], 1.15], show: [140] },

  'wrist-flexion': { base: 'sitTable', bend: (r, a, s) => r.turn('hand', BACK(), a, s), arc: { joint: 'hand', axis: BACK, zero: [0, 0, 1], r: 0.21 }, see: [74, 10, 'hand', 0.66], show: [65, -60] },
  'wrist-side': { base: 'sitTable', bend: (r, a, s) => r.turn('hand', THUMB(s), a, s), arc: { joint: 'hand', at: [0, 0.035, 0], axis: THUMB, zero: [0, 0, 1], r: 0.21 }, see: [38, 58, 'hand', 0.66], show: [20, -32] },

  'hip-flexion': { base: 'back', bend: (r, a, s) => { r.turn('thigh', FRONT(), a, s); r.turn('shin', BACK(), Math.min(a * 1.05, 120), s); }, arc: { joint: 'thigh', axis: FRONT, zero: [0, -1, 0], r: 0.44 }, see: [76, 12, [0, 0.82, 0], 1.95], show: [115] },
  'hip-straight-leg': { base: 'back', bend: (r, a, s) => r.turn('thigh', FRONT(), a, s), arc: { joint: 'thigh', axis: FRONT, zero: [0, -1, 0], r: 0.5 }, see: [76, 12, [0, 0.9, 0], 2.05], show: [78] },
  'hip-abduction-lying': { base: 'back', bend: (r, a, s) => r.turn('thigh', OUT(s), a, s), arc: { joint: 'thigh', at: [0, 0, 0.12], axis: OUT, zero: [0.035, -1, 0], r: 0.55 }, see: [10, 58, [0.05, 0.72, 0.3], 1.75], show: [38] },
  'hip-adduction-lying': { base: 'backApart', bend: (r, a, s) => r.turn('thigh', IN(s), a, s), arc: { joint: 'thigh', at: [0, 0, 0.12], axis: IN, zero: [0.45, -1, 0], r: 0.55 }, see: [10, 58, [0.05, 0.72, 0.3], 1.75], show: [24] },
  'hip-extension-lying': { base: 'front', bend: (r, a, s) => r.turn('thigh', BACK(), a, s), arc: { joint: 'thigh', axis: BACK, zero: [0, -1, 0], r: 0.5 }, see: [76, 11, [0, 0.82, 0], 1.95], show: [20] },
  'hip-external': { base: 'sitEdge', bend: (r, a, s) => r.turn('shin', IN(s), a, s), arc: { joint: 'shin', at: [0, 0, 0.09], axis: IN, zero: [0, -1, 0], r: 0.34 }, see: [6, 6, 'shin', 1.05], show: [38] },
  'hip-internal': { base: 'sitEdge', bend: (r, a, s) => r.turn('shin', OUT(s), a, s), arc: { joint: 'shin', at: [0, 0, 0.09], axis: OUT, zero: [0, -1, 0], r: 0.34 }, see: [6, 6, 'shin', 1.05], show: [36] },
  'hip-abduction': { base: 'stand', bend: (r, a, s) => r.turn('thigh', OUT(s), a, s), arc: { joint: 'thigh', at: [0, 0, 0.1], axis: OUT, zero: [0, -1, 0], r: 0.5 }, see: [0, 6, [0.06, 0.72, 0], 1.6], show: [40] },
  'hip-extension': { base: 'stand', bend: (r, a, s) => r.turn('thigh', BACK(), a, s), arc: { joint: 'thigh', axis: BACK, zero: [0, -1, 0], r: 0.5 }, see: [80, 6, [0, 0.72, -0.06], 1.6], show: [22] },
  'ankle': { base: 'backEnd', bend: (r, a, s) => r.turn('foot', FRONT(), a, s), arc: { joint: 'foot', axis: FRONT, zero: [0, 0, 1], r: 0.24 }, see: [74, 12, 'foot', 0.74], show: [18, -42] },
  'knee-extension': { base: 'frontBent', bend: (r, a, s) => r.turn('shin', FRONT(), a, s), arc: { joint: 'shin', axis: FRONT, zero: [0, 0.17, -0.98], r: 0.32 }, see: [76, 12, [0, 0.82, 0], 1.95], show: [95] },
  // both feet stay on the floor; the shins lean a third as far as the thighs, the trunk a little less
  'knee-squat': { base: 'stand', planted: true, bend: (r, a) => { for (const L of 'LR') { r.turn('thigh' + L, FRONT(), a); r.turn('shin' + L, BACK(), a * 1.33); r.turn('foot' + L, FRONT(), a * 0.33); r.turn('arm' + L, FRONT(), a * 0.95); } r.lean(a * 0.42); },
    arc: { joint: 'thigh', axis: FRONT, zero: [0, -1, 0], r: 0.42 }, see: [64, 6, [0, 0.78, 0], 1.85], show: [85] },
  'knee-flexion': { base: 'front', bend: (r, a, s) => r.turn('shin', BACK(), a, s), arc: { joint: 'shin', axis: BACK, zero: [0, -1, 0], r: 0.32 }, see: [76, 12, [0, 0.82, 0], 1.95], show: [125] },
};

// Where the device is strapped: bone, height along it (0 = its joint, 1 = the next), side it sits on.
export const WORN = {
  forehead: { bone: 'head', at: [0, 0.075, 0.02], out: [0, 0, 1], up: [0, 1, 0], strap: ['head', 'neck3'] },
  chest: { bone: 'chest', at: [0, 0.035, 0.02], out: [0, 0, 1], up: [0, 1, 0], strap: ['chest', 'spine4', 'spine3', 'spine2'] },
  back: { bone: 'chest', at: [0, 0.035, -0.02], out: [0, 0, -1], up: [0, 1, 0], strap: ['chest', 'spine4', 'spine3', 'spine2'] },
  hamstring: { bone: 'thigh', along: 0.55, to: 'shin', out: [0.1, 0, -1], strap: ['thigh'] },
  ankle: { bone: 'shin', along: 0.82, to: 'foot', out: [0.1, 0, 1], strap: ['shin'] },
  arm: { bone: 'arm', along: 0.55, to: 'forearm', out: [1, 0, 0.15], strap: ['arm'] },
  forearm: { bone: 'forearm', along: 0.72, to: 'hand', out: [0.75, 0, 1], strap: ['forearm'] },
  hand: { bone: 'hand', along: 0.62, to: 'middle', across: ['index', 'little'], strap: ['hand'], within: 0.052 },
  thigh: { bone: 'thigh', along: 0.55, to: 'shin', out: [0.1, 0, 1], strap: ['thigh'] },
  calf: { bone: 'shin', along: 0.5, to: 'foot', out: [0.05, 0, -1], strap: ['shin'] },
  foot: { bone: 'foot', along: 0.6, to: 'midtoe', across: ['bigtoe', 'smalltoe'], strap: ['foot'], within: 0.07 },
};
