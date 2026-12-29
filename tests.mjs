// The movements the app can measure with one device.
//
// kind: how the angle is worked out (logic.mjs)
//   turn     around the vertical, left is positive        forward  bending forward (+) or back (-)
//   side     bending to the left (+) or right (-)         swing    how far a limb has moved, no direction
//   flex     hand towards the palm (+) or back (-)        thumb    hand towards the thumb (+) or little finger (-)
//   raise    foot up (+) or down (-)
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

export const TESTS = [
  { id: 'neck-rotation', part: 'neck', name: 'Rotation', kind: 'turn', ends: ['Left', 'Right'], range: 90, ...FOREHEAD,
    start: 'Sit upright and look straight ahead.', move: 'Turn left, then right, then back' },
  { id: 'neck-flexion', part: 'neck', name: 'Flexion and extension', kind: 'forward', ends: ['Forward', 'Back'], range: 90, ...FOREHEAD,
    start: 'Sit upright and look straight ahead.', move: 'Chin to chest, then look up, then back' },
  { id: 'neck-side', part: 'neck', name: 'Side bend', kind: 'side', ends: ['Left', 'Right'], range: 90, ...FOREHEAD,
    start: 'Sit upright and look straight ahead.', move: 'Ear to left shoulder, then right, then back' },

  { id: 'trunk-rotation', part: 'trunk', name: 'Rotation', kind: 'turn', ends: ['Left', 'Right'], range: 90, ...CHEST,
    start: 'Sit upright, arms crossed. The pelvis stays still.', move: 'Turn left, then right, then back' },
  { id: 'trunk-flexion', part: 'trunk', name: 'Flexion and extension', kind: 'forward', ends: ['Forward', 'Back'], range: 120, ...CHEST,
    start: 'Stand upright with straight knees.', move: 'Bend forward, then back, then upright' },
  { id: 'trunk-side', part: 'trunk', name: 'Side bend', kind: 'side', ends: ['Left', 'Right'], range: 90, ...CHEST,
    start: 'Stand upright, arms at the sides.', move: 'Bend left, then right, then upright' },

  { id: 'shoulder-flexion', part: 'shoulder', name: 'Flexion', kind: 'swing', ends: ['Angle'], sides: true, range: 180, ...UPPER_ARM,
    start: 'Stand upright, arm hanging down.', move: 'Raise the arm forward and up, then down' },
  { id: 'shoulder-abduction', part: 'shoulder', name: 'Abduction', kind: 'swing', ends: ['Angle'], sides: true, range: 180, ...UPPER_ARM,
    start: 'Stand upright, arm hanging down.', move: 'Raise the arm out to the side and up, then down' },
  { id: 'shoulder-extension', part: 'shoulder', name: 'Extension', kind: 'swing', ends: ['Angle'], sides: true, range: 90, ...UPPER_ARM,
    start: 'Stand upright, arm hanging down.', move: 'Move the straight arm back, then down' },

  { id: 'elbow-flexion', part: 'elbow', name: 'Flexion', kind: 'swing', ends: ['Angle'], sides: true, range: 180, ...FOREARM,
    start: 'Arm straight down. The upper arm stays still.', move: 'Bend the elbow, then straighten it' },

  { id: 'wrist-flexion', part: 'wrist', name: 'Flexion and extension', kind: 'flex', ends: ['Flexion', 'Extension'], sides: true, range: 90, ...HAND,
    start: 'Forearm on a table, palm down, hand over the edge. The forearm stays still.', move: 'Bend the hand down, then up, then back' },
  { id: 'wrist-side', part: 'wrist', name: 'Side bend', kind: 'thumb', ends: ['Thumb side', 'Little finger'], sides: true, range: 60, ...HAND,
    start: 'Forearm on a table, palm down, hand over the edge. The forearm stays still.', move: 'Bend towards the thumb, then the little finger, then back' },

  { id: 'hip-flexion', part: 'hip', name: 'Flexion', kind: 'swing', ends: ['Angle'], sides: true, range: 180, ...THIGH,
    start: 'Lie on the back, legs straight. The pelvis stays still.', move: 'Knee towards the chest, then back' },
  { id: 'hip-abduction', part: 'hip', name: 'Abduction', kind: 'swing', ends: ['Angle'], sides: true, range: 90, ...THIGH,
    start: 'Stand upright and hold on to something.', move: 'Move the leg out to the side, then back' },
  { id: 'hip-extension', part: 'hip', name: 'Extension', kind: 'swing', ends: ['Angle'], sides: true, range: 90, ...THIGH,
    start: 'Stand upright and hold on to something.', move: 'Move the straight leg back, then return' },

  { id: 'knee-flexion', part: 'knee', name: 'Flexion', kind: 'swing', ends: ['Angle'], sides: true, range: 180, ...CALF,
    start: 'Lie face down, legs straight. The thigh stays on the table.', move: 'Heel towards the buttock, then back' },

  { id: 'ankle', part: 'ankle', name: 'Up and down', kind: 'raise', ends: ['Foot up', 'Foot down'], sides: true, range: 60, ...FOOT,
    start: 'Lie on the back, leg straight, foot over the end of the table. The lower leg stays still.', move: 'Pull the foot up, then point it down, then back' },
];
