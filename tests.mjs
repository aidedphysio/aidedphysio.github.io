// The movements the app can measure with one device.
//
// kind: how the angle is worked out (logic.mjs)
//   turn     around the vertical, left is positive        forward  bending forward (+) or back (-)
//   side     bending to the left (+) or right (-)         swing    how far a limb has moved, no direction
//   flex     hand towards the palm (+) or back (-)        thumb    hand towards the thumb (+) or little finger (-)
//   raise    foot up (+) or down (-)
// timing: seconds and repetitions, if not the usual ones (logic.mjs). drifts: the limb moves level, around the vertical,
// where gravity cannot correct the sensor. note: tells apart movements with the same name.
// ends: names of the positive and the negative end. sides: measured for the left and right limb separately.
// worn: where the device is strapped (poses.mjs, which also has how the figure moves). range: end of the scale.

export const PARTS = [
  { id: 'neck', name: 'Neck', joint: 'neck2' },
  { id: 'shoulder', name: 'Shoulder', joint: 'armR' },
  { id: 'trunk', name: 'Trunk', joint: 'spine4' },
  { id: 'elbow', name: 'Elbow', joint: 'forearmR' },
  { id: 'wrist', name: 'Wrist', joint: 'handR' },
  { id: 'hip', name: 'Hip', joint: 'thighL' },
  { id: 'knee', name: 'Knee', joint: 'shinR' },
  { id: 'ankle', name: 'Ankle', joint: 'footL' },
];

const FOREHEAD = { worn: 'forehead', place: 'Middle of the forehead, arrow towards the top of the head.' };
const CHEST = { worn: 'chest', place: 'On the breastbone, arrow towards the head.' };
const UPPER_ARM = { worn: 'arm', place: 'Outside of the upper arm, arrow towards the shoulder.' };
const FOREARM = { worn: 'forearm', place: 'On the forearm just above the wrist, arrow towards the elbow.' };
const HAND = { worn: 'hand', place: 'On the back of the hand, arrow towards the elbow.' };
const FOOT = { worn: 'foot', place: 'On top of the foot, arrow towards the shin.' };
const THIGH = { worn: 'thigh', place: 'Front of the thigh, arrow towards the hip.' };
const CALF = { worn: 'calf', place: 'Back of the calf, arrow towards the knee.' };

const BACK = { worn: 'back', place: 'Between the shoulder blades, arrow towards the head.' };
const HAMSTRING = { worn: 'hamstring', place: 'Back of the thigh, arrow towards the hip.' };
const ANKLE = { worn: 'ankle', place: 'Around the lower leg just above the ankle, arrow towards the knee.' };

const SHORT = { prepare: 3, move: 5, rest: 3, repetitions: 3 }, ONCE = { prepare: 3, move: 10, rest: 0, repetitions: 1 };
const swing = (range, worn, more) => ({ kind: 'swing', ends: ['Angle'], sides: true, range, ...worn, ...more });

export const TESTS = [
  { id: 'neck-rotation', part: 'neck', name: 'Rotation', kind: 'turn', ends: ['Left', 'Right'], range: 90, ...FOREHEAD,
    start: 'Sit upright and look straight ahead.', move: 'Turn left, then right, then back' },
  { id: 'neck-flexion', part: 'neck', name: 'Flexion and extension', kind: 'forward', ends: ['Forward', 'Back'], range: 90, ...FOREHEAD,
    start: 'Sit upright and look straight ahead.', move: 'Chin to chest, then look up, then back' },
  { id: 'neck-side', part: 'neck', name: 'Side bend', kind: 'side', ends: ['Left', 'Right'], range: 90, ...FOREHEAD,
    start: 'Sit upright and look straight ahead.', move: 'Ear to left shoulder, then right, then back' },

  { id: 'trunk-rotation', part: 'trunk', name: 'Rotation', kind: 'turn', ends: ['Left', 'Right'], range: 90, timing: ONCE, ...CHEST,
    start: 'Sit upright, arms crossed. The pelvis stays still.', move: 'Turn left, then right, then back' },
  { id: 'trunk-flexion', part: 'trunk', name: 'Flexion and extension', kind: 'forward', ends: ['Forward', 'Back'], range: 120, ...CHEST,
    start: 'Stand upright with straight knees.', move: 'Bend forward, then back, then upright' },
  { id: 'trunk-side', part: 'trunk', name: 'Side bend', kind: 'side', ends: ['Left', 'Right'], range: 90, ...CHEST,
    start: 'Stand upright, arms at the sides.', move: 'Bend left, then right, then upright' },

  { id: 'trunk-extension-lying', part: 'trunk', name: 'Extension', note: 'lying face down', kind: 'swing', ends: ['Extension'], range: 90, ...BACK, timing: ONCE,
    start: 'Lie face down, legs straight, arms at the sides.', move: 'Lift head and chest, then lower them slowly' },

  { id: 'shoulder-flexion', part: 'shoulder', name: 'Flexion', kind: 'swing', ends: ['Angle'], sides: true, range: 180, ...UPPER_ARM,
    start: 'Stand upright, arm hanging down.', move: 'Raise the arm forward and up, then down' },
  { id: 'shoulder-abduction', part: 'shoulder', name: 'Abduction', kind: 'swing', ends: ['Angle'], sides: true, range: 180, ...UPPER_ARM,
    start: 'Stand upright, arm hanging down.', move: 'Raise the arm out to the side and up, then down' },
  { id: 'shoulder-extension', part: 'shoulder', name: 'Extension', kind: 'swing', ends: ['Angle'], sides: true, range: 90, ...UPPER_ARM,
    start: 'Stand upright, arm hanging down.', move: 'Move the straight arm back, then down' },

  { id: 'shoulder-external-side', part: 'shoulder', name: 'External rotation', note: 'arm at the side', ...swing(90, FOREARM, { drifts: true }),
    start: 'Sit upright, elbow at the side and bent to 90°, forearm forward.', move: 'Turn the forearm outwards, then back' },
  { id: 'shoulder-external-front', part: 'shoulder', name: 'External rotation', note: 'arm forward', ...swing(90, FOREARM),
    start: 'Sit upright, upper arm level to the front, forearm straight up. Support the elbow.', move: 'Turn the forearm outwards, then back up' },
  { id: 'shoulder-internal-front', part: 'shoulder', name: 'Internal rotation', note: 'arm forward', ...swing(90, FOREARM),
    start: 'Sit upright, upper arm level to the front, forearm straight up. Support the elbow.', move: 'Turn the forearm inwards, then back up' },
  { id: 'shoulder-external-out', part: 'shoulder', name: 'External rotation', note: 'arm out to the side', ...swing(90, FOREARM),
    start: 'Sit upright, upper arm level to the side, forearm straight up. Support the elbow.', move: 'Turn the forearm backwards, then back up' },
  { id: 'shoulder-internal-out', part: 'shoulder', name: 'Internal rotation', note: 'arm out to the side', ...swing(90, FOREARM),
    start: 'Sit upright, upper arm level to the side, forearm straight up. Support the elbow.', move: 'Turn the forearm forwards and down, then back up' },

  { id: 'elbow-flexion', part: 'elbow', name: 'Flexion', kind: 'swing', ends: ['Angle'], sides: true, range: 180, ...FOREARM,
    start: 'Arm straight down. The upper arm stays still.', move: 'Bend the elbow, then straighten it' },

  { id: 'wrist-flexion', part: 'wrist', name: 'Flexion and extension', kind: 'flex', ends: ['Flexion', 'Extension'], sides: true, range: 90, ...HAND,
    start: 'Forearm on a table, palm down, hand over the edge. The forearm stays still.', move: 'Bend the hand down, then up, then back' },
  { id: 'wrist-side', part: 'wrist', name: 'Side bend', kind: 'thumb', ends: ['Thumb side', 'Little finger'], sides: true, range: 60, ...HAND,
    start: 'Forearm on a table, palm down, hand over the edge. The forearm stays still.', move: 'Bend towards the thumb, then the little finger, then back' },

  { id: 'hip-flexion', part: 'hip', name: 'Flexion', note: 'lying on the back', kind: 'swing', ends: ['Angle'], sides: true, range: 180, timing: SHORT, ...THIGH,
    start: 'Lie on the back, legs straight. The pelvis stays still.', move: 'Knee towards the chest, then back' },
  { id: 'hip-straight-leg', part: 'hip', name: 'Straight leg raise', note: 'lying on the back', ...swing(120, THIGH, { timing: ONCE }),
    start: 'Lie on the back, legs straight. The pelvis stays still.', move: 'Lift the straight leg, then lower it' },
  { id: 'hip-abduction', part: 'hip', name: 'Abduction', note: 'standing', kind: 'swing', ends: ['Angle'], sides: true, range: 90, ...THIGH,
    start: 'Stand upright and hold on to something.', move: 'Move the leg out to the side, then back' },
  { id: 'hip-abduction-lying', part: 'hip', name: 'Abduction', note: 'lying on the back', ...swing(90, THIGH, { drifts: true, timing: SHORT }),
    start: 'Lie on the back, legs straight. The pelvis and the other leg stay still.', move: 'Slide the leg out to the side, then back' },
  { id: 'hip-adduction-lying', part: 'hip', name: 'Adduction', note: 'lying on the back', ...swing(90, THIGH, { drifts: true, timing: SHORT }),
    start: 'Lie on the back, the leg about 25° out to the side. The pelvis stays still.', move: 'Bring the leg inwards, then back out' },
  { id: 'hip-extension', part: 'hip', name: 'Extension', note: 'standing', kind: 'swing', ends: ['Angle'], sides: true, range: 90, ...THIGH,
    start: 'Stand upright and hold on to something.', move: 'Move the straight leg back, then return' },

  { id: 'hip-extension-lying', part: 'hip', name: 'Extension', note: 'lying face down', ...swing(90, HAMSTRING, { timing: SHORT }),
    start: 'Lie face down, legs straight. The pelvis stays on the table.', move: 'Lift the straight leg, then lower it' },
  { id: 'hip-external', part: 'hip', name: 'External rotation', note: 'sitting', ...swing(90, ANKLE),
    start: 'Sit on the edge of the table, feet off the floor. The thigh stays still.', move: 'Swing the foot inwards, then back' },
  { id: 'hip-internal', part: 'hip', name: 'Internal rotation', note: 'sitting', ...swing(90, ANKLE),
    start: 'Sit on the edge of the table, feet off the floor. The thigh stays still.', move: 'Swing the foot outwards, then back' },

  { id: 'knee-flexion', part: 'knee', name: 'Flexion', kind: 'swing', ends: ['Angle'], sides: true, range: 180, timing: SHORT, ...CALF,
    start: 'Lie face down, legs straight. The thigh stays on the table.', move: 'Heel towards the buttock, then back' },

  { id: 'knee-extension', part: 'knee', name: 'Extension', ...swing(180, CALF, { timing: SHORT }),
    start: 'Lie face down, the knee bent. The thigh stays on the table.', move: 'Straighten the knee, then bend it again' },
  { id: 'knee-squat', part: 'knee', name: 'Squat', ...swing(120, THIGH),
    start: 'Stand upright, feet hip-width apart.', move: 'Squat as low as is comfortable, then stand up' },

  { id: 'ankle', part: 'ankle', name: 'Up and down', kind: 'raise', ends: ['Foot up', 'Foot down'], sides: true, range: 60, ...FOOT,
    start: 'Lie on the back, leg straight, foot over the end of the table. The lower leg stays still.', move: 'Pull the foot up, then point it down, then back' },
];
