import { SERVICE, DATA, COMMAND, decode, angleOf, Session, summary, simulatedPacket, simulatedPose } from './logic.mjs';
import { PARTS, TESTS } from './tests.mjs';
import { POSES } from './poses.mjs';
import { createFigure } from './figure.mjs';
import { isNative, openNative } from './native.mjs';

const $ = id => document.getElementById(id);
const STILL_AGAIN_S = 300;  // design: after 5 minutes measure the gyro's zero again
const BATTERY_LOW = 3.5;    // volt
const deg = v => `${Math.round(v)}°`;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

let link = null;            // { send(byte), close() }
let last = null;            // newest packet, with a time that does not roll over
let zero = null, readySince = null, session = null, problem = '';
let part = null, chosen = null, limb = 'right';   // what is on the page: body part, movement, side
const results = new Map();                         // 'movement/side' -> repetitions, until the page is closed
const resultKey = () => chosen && `${chosen.id}/${chosen.sides ? limb : ''}`;
let audio = null, askedAt = 0, live = false;       // live: just watching the angle, no test

// ---------- device ----------
async function connect() {
  problem = '';
  if (isNative) {
    link = openNative({ opened() {}, packet: receive, closed: gone });
    return;
  }
  if (!navigator.bluetooth) {
    problem = 'This browser has no Bluetooth. Use Chrome on a computer, or Bluefy on an iPhone.';
    return;
  }
  let device = null;
  try {
    device = await navigator.bluetooth.requestDevice({ filters: [{ services: [SERVICE] }] });
    device.addEventListener('gattserverdisconnected', () => {
      if (link?.device === device) gone('The connection was lost. Switch the device on and connect again.');
    });
    const service = await (await device.gatt.connect()).getPrimaryService(SERVICE);
    const data = await service.getCharacteristic(DATA), command = await service.getCharacteristic(COMMAND);
    data.addEventListener('characteristicvaluechanged', e => { if (link?.device === device) receive(e.target.value); });
    link = { device, send: c => { const v = new TextEncoder().encode(c); return command.writeValueWithResponse ? command.writeValueWithResponse(v) : command.writeValue(v); }, close: () => device.gatt.disconnect() };
    await data.startNotifications();
    stayAwake();
  } catch (e) {
    const wasOpen = link?.device === device && device;
    link = null;
    if (device?.gatt.connected) device.gatt.disconnect();
    if (e.name !== 'NotFoundError' || wasOpen) problem = `Could not connect: ${e.message}`;  // NotFound: the list was closed
  }
}

// The screen must not go dark during a measurement. The iPhone app does this itself.
let awake = null;
async function stayAwake() {
  try { awake = await navigator.wakeLock?.request('screen') ?? null; } catch { awake = null; }
}
document.addEventListener('visibilitychange', () => { if (link?.device && document.visibilityState === 'visible') stayAwake(); });

function gone(text) {
  awake?.release?.().catch(() => {});
  awake = null;
  link = last = zero = readySince = session = null;
  problem = text;
}

// Without a device: lies still when asked, then turns left and right in rhythm with the test.
function simulate() {
  problem = '';
  let state = 0, stillFrom = 0, counter = 0;
  const t0 = performance.now();
  const timer = setInterval(() => {
    const t = (performance.now() - t0) / 1000;
    if (state === 1 && t - stillFrom >= 5) state = 2;
    const u = session?.phase === 'move' ? (t - session.since) * 10 / session.timing.move : -1, kind = chosen?.kind ?? 'turn', most = (chosen?.range ?? 90) * 0.78;
    const there = chosen?.ends.length === 1 ? 8 : 4;
    const angle = u < 0 ? 0 : u < there ? most * Math.sin(Math.PI * u / there) ** 0.5
      : u < 8 ? -0.9 * most * Math.sin(Math.PI * (u - 4) / 4) ** 0.5 : 0;
    const progress = state === 1 ? Math.min(99, (t - stillFrom) * 20) : state === 2 ? 100 : 0;
    receive(simulatedPacket(t, simulatedPose(kind, angle, limb), { state, progress, counter: counter++, still: u < 0 ? 1 : 0 }));
  }, 20);
  link = { simulated: true, close: () => { clearInterval(timer); gone(''); },
           send: async () => { state = 1; stillFrom = (performance.now() - t0) / 1000; } };
}

function receive(view) {
  const p = decode(view);
  const rolled = last && p.t < last.t - last.over - 2000 ? 2 ** 32 / 1e6 : 0;  // the board's clock starts again after 71 min
  p.over = (last?.over ?? 0) + rolled;
  p.t += p.over;
  if (p.state === 'ready' && last?.state !== 'ready') { readySince = p.t; zero = p.q; }
  if (p.state !== 'ready') { readySince = zero = null; session = null; }
  last = p;
  if (session) {
    const phase = session.phase;
    session.add(p);
    if (session.phase !== phase) {
      if (session.phase === 'move') { beep(880, .15); beep(880, .15, .2); zero = session.zero; }
      else beep(440, .3);
      if (session.done) { results.set(resultKey(), session.reps); session = null; }
    }
  }
}

// ---------- actions ----------
async function stillStart() {
  session = null; askedAt = performance.now();
  try { await link.send('z'); } catch (e) { problem = `The device did not answer: ${e.message}`; }
}
function startTest() {
  try { audio ??= new AudioContext(); audio.resume(); } catch { audio = null; }
  results.delete(resultKey()); live = false;
  session = new Session(chosen.kind, last.t, { limb, timing: chosen.timing, drifts: chosen.drifts });
}
function beep(hz, seconds, after = 0) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + after;
  o.frequency.value = hz; g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.001, t + seconds);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + seconds);
}

// ---------- what the page says and offers in each situation ----------
const disconnect = () => { const l = link; live = false; if (!l.simulated) gone(''); l.close(); };
function situation() {
  if (!link) return { say: problem ? 'Not connected' : 'Connect the device', more: problem || 'Switch it on first.', stage: 'demo',
    main: ['Connect', connect], second: ['Try without device', simulate] };
  if (!last) return { say: 'Connecting …', more: 'Keep it switched on and close by.', stage: 'demo', second: ['Cancel', disconnect] };
  if (last.state === 'measuring still') {
    const moving = performance.now() - askedAt > 8000;  // it takes 5 s when the device really lies still
    return { say: moving ? 'It is still moving' : 'Hands off', more: moving ? 'Take it off and lay it on a table. It cannot be done while you wear it.' : 'You can move, the device must not.',
      stage: 'table', progress: last.progress };
  }
  const old = readySince !== null && last.t - readySince > STILL_AGAIN_S;
  if (!session && (last.state !== 'ready' || old)) return { say: old ? 'Lay it on the table again' : 'Lay the device on a table', stage: 'table',
    more: old ? 'After 5 minutes the angle may have drifted. It needs 5 seconds of rest.' : 'It rests there for 5 seconds. Then you put it on.', main: ['It is on the table', stillStart] };
  if (session) {
    const n = Math.min(session.reps.length + 1, session.timing.repetitions), moving = session.phase === 'move', stop = ['Stop', () => { session = null; }];
    if (session.phase === 'return') return { say: 'Return to the start position', more: 'The rest starts when you are back.', stage: 'live', repetition: n, second: stop };
    return { say: moving ? chosen.move : chosen.start, more: moving ? 'As far as is comfortable. Hold each end for a moment.' : session.phase === 'rest' ? 'Rest. The next repetition starts by itself.' : 'Small movements are fine.',
      stage: 'live', count: Math.ceil(session.left), part: session.left / (session.timing[session.phase] || 1), repetition: n, moving, second: stop };
  }
  if (live) return { say: 'Live angle', more: chosen.start, stage: 'live', main: ['Set zero here', () => { zero = last.q; }], second: ['Done', () => { live = false; }] };
  if (results.get(resultKey())) {
    const other = limb === 'left' ? 'right' : 'left', todo = chosen.sides && !results.get(`${chosen.id}/${other}`);
    return { stage: 'result', main: todo ? [`Measure ${other} side`, () => { limb = other; }] : ['Repeat', startTest], second: todo ? ['Repeat', startTest] : null };
  }
  return { say: 'Put it on', more: `${chosen.place} ${chosen.start}`, stage: 'demo', main: ['Start', startTest] };
}
const MENU = [
  ['Live angle', () => { session = null; live = true; zero = last.q; }, () => last?.state === 'ready'],
  ['5 seconds on the table', () => { live = false; stillStart(); }, () => !!last],
  ['Disconnect', disconnect, () => true],
];

// ---------- pages: #/ the body, #/neck/neck-rotation a movement ----------
const RIGHT = ['neck', 'trunk', 'hip', 'ankle'];
const LIGHT = { neck: 0.1, shoulder: 0.12, trunk: 0.2, elbow: 0.1, hip: 0.15, knee: 0.12, wrist: 0.09, ankle: 0.11 };
let pointed = null;  // body part under the finger or the mouse
for (const p of PARTS) {
  const a = Object.assign(document.createElement('a'), { href: `#/${p.id}`, textContent: p.name, className: RIGHT.includes(p.id) ? 'label right' : 'label' });
  a.dataset.part = p.id;
  for (const [on, v] of [['pointerenter', p], ['focus', p], ['pointerleave', null], ['blur', null]]) a.addEventListener(on, () => { pointed = v; });
  $('labels').append(a);
}
const partTitle = () => { const n = TESTS.filter(t => t.part === part.id).length; return n > 3 ? chosen.name : n > 1 ? part.name : `${part.name} ${chosen.name.toLowerCase()}`; };
function route() {
  const [, partId, testId] = location.hash.split('/');
  part = PARTS.find(p => p.id === partId) ?? null;
  const tests = part ? TESTS.filter(t => t.part === part.id) : [], many = tests.length > 3;  // too many for buttons in a row: a list first
  chosen = tests.find(t => t.id === testId) ?? (many ? null : tests[0] ?? null);
  session = null; live = false; pointed = null; demoFrom = performance.now();
  document.body.dataset.page = chosen ? 'measure' : part ? 'list' : 'home';
  $('title').textContent = document.title = chosen ? partTitle() : part ? part.name : 'What do you want to measure?';
  $('back').hidden = !part;
  $('back').href = chosen && many ? `#/${part.id}` : '#/';
  const row = t => {
    const a = Object.assign(document.createElement('a'), { href: `#/${part.id}/${t.id}`, textContent: t.name });
    if (t === chosen) a.setAttribute('aria-current', 'true');
    if (!chosen && t.note) a.append(make('span', t.note));
    return a;
  };
  $('movements').replaceChildren(...(many ? [] : tests.map(row)));
  $('list').replaceChildren(...(chosen ? [] : tests.map(row)));
  $('list').scrollTop = 0;
  $('menu').hidden = true;
}

// ---------- drawing ----------
let actions = {}, shown = '', demoFrom = 0, figure = null, lastFrame = 0;
const set = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
const make = (tag, text, cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });

// Out, a pause, and back; for two directions one after the other.
function demoAngle(now) {
  const ends = POSES[chosen.id].show;
  if (calm.matches) return ends[0];
  const t = (now - demoFrom) / 1000 - 0.6, one = 3.8, k = Math.floor(t / one), u = t - k * one;
  if (t < 0) return 0;
  const ease = x => x * x * (3 - 2 * x), up = u < 1.4 ? ease(u / 1.4) : u < 2 ? 1 : u < 3.2 ? 1 - ease((u - 2) / 1.2) : 0;
  return ends[k % ends.length] * up;
}

function drawResult() {
  const reps = results.get(resultKey()), r = summary(reps), show = v => v == null ? '–' : deg(v), big = [];
  $('best').dataset.rows = chosen.sides && chosen.ends.length === 2 ? 'two' : 'one';
  if (chosen.sides) {
    const o = results.get(`${chosen.id}/${limb === 'left' ? 'right' : 'left'}`), here = r, there = o && summary(o);
    chosen.ends.forEach((end, i) => {
      const name = i ? 'second' : 'first', pair = [here, there].map(v => v?.[name].best), [left, right] = limb === 'left' ? pair : pair.reverse();
      if (chosen.ends.length === 2) big.push([end]);  // a heading for each direction
      big.push(['Left', show(left)], ['Right', show(right)], ['Difference', left == null || right == null ? '–' : deg(Math.abs(left - right))]);
    });
  } else {
    big.push([chosen.ends[0], show(r?.first.best)]);
    if (chosen.ends.length === 2) big.push([chosen.ends[1], show(r?.second.best)], chosen.kind === 'forward' ? ['Total', r ? deg(r.first.best + r.second.best) : '–'] : ['Difference', r ? deg(Math.abs(r.first.best - r.second.best)) : '–']);
  }
  $('best').replaceChildren(...big.map(([name, value]) => { if (value === undefined) return make('h2', name); const d = make('div', ''); d.append(make('b', value), make('span', name)); return d; }));
  const bad = reps.filter(v => v.problem);
  $('warning').hidden = !bad.length;
  if (bad.length) $('warning').textContent = `${bad.length} of ${reps.length} repetitions not counted: ${bad[0].problem}. Repeat the test.`;
  $('columns').replaceChildren(...['Repetition', ...chosen.ends, 'Back at'].map(t => make('th', t)));
  $('reps').replaceChildren(...reps.map((v, i) => {
    const row = make('tr', ''), angles = chosen.ends.length === 2 ? [v.first, v.second] : [v.first];
    row.append(...[i + 1, ...(v.problem ? angles.map(() => '–') : angles.map(deg)), v.problem ? '–' : `${v.back.toFixed(1)}°`].map(t => make('td', t)));
    return row;
  }));
}

function draw(now) {
  const low = link && !link.simulated && last && last.volt > 2.6 && last.volt < BATTERY_LOW;
  set('status', low ? `Battery low, ${last.volt.toFixed(1)} V` : link?.simulated && part ? 'Simulated' : '');
  $('more-button').hidden = !link || !chosen;
  let picture;
  if (!chosen) {
    $('reading').hidden = true;
    set('subtitle', '');
    if (part) pointed = part;
    picture = { mode: 'body', close: part?.joint, light: pointed && { point: { x: 0, y: 0, z: 0, ...point(pointed.joint) }, size: LIGHT[pointed.id] } };
  } else {
    const s = situation(), reps = s.stage === 'result' ? summary(results.get(resultKey())) : null, two = chosen.ends.length === 2;
    actions = s;
    document.body.dataset.stage = s.stage;
    $('text').hidden = s.stage === 'result'; $('result').hidden = s.stage !== 'result';
    if (s.say != null) { set('say', s.say); set('more', s.more); }
    $('progress').hidden = s.progress == null; $('progress').value = s.progress ?? 0;
    $('ring').hidden = !s.count;
    if (s.count) { set('count', String(s.count)); $('ringarc').style.strokeDashoffset = String(1 - s.part); $('ring').dataset.moving = s.moving; }
    $('dots').hidden = !s.repetition;
    if (s.repetition && $('dots').childElementCount !== session.timing.repetitions) $('dots').replaceChildren(...Array.from({ length: session.timing.repetitions }, () => make('i', '')));
    if (s.repetition) [...$('dots').children].forEach((d, i) => { d.dataset.is = i + 1 < s.repetition ? 'done' : i + 1 === s.repetition ? 'now' : ''; });
    for (const id of ['main', 'second']) { $(id).hidden = !s[id]; if (s[id]) set(id, s[id][0]); }
    $('limbs').hidden = !chosen.sides || !!session;
    $('movements').hidden = !!session || $('movements').children.length < 2;
    set('title', partTitle());
    set('subtitle', [chosen.note, session && chosen.sides && limb].filter(Boolean).join(', '));
    for (const b of document.querySelectorAll('[data-limb]')) { b.setAttribute('aria-pressed', String(b.dataset.limb === limb)); }

    const angle = s.stage === 'live' && zero && last && session?.phase !== 'prepare' ? angleOf(chosen.kind, zero, last.q, limb) : null;
    const swing = Math.sin(now / 1100), best = reps && (two ? (swing > 0 ? reps.first.best : -reps.second.best) * Math.min(1, Math.abs(swing) * 1.6) : reps.first.best);
    picture = { mode: s.stage === 'table' ? 'table' : 'move', test: chosen, limb, range: chosen.range, two,
      angle: s.stage === 'live' ? Math.max(-chosen.range, Math.min(chosen.range, angle ?? 0)) : s.stage === 'result' ? (calm.matches ? reps?.first.best : best) ?? 0 : demoAngle(now) };
    $('reading').hidden = angle === null;
    if (angle !== null) { set('angle', deg(Math.abs(angle))); set('side', !two || Math.abs(angle) < 1 ? '' : chosen.ends[angle > 0 ? 0 : 1]); }
    const key = s.stage === 'result' ? resultKey() + results.get(resultKey()).map(v => v.first).join() + results.size : '';
    if (key !== shown) { shown = key; if (key) drawResult(); }
  }
  if (!figure) return;
  figure.show(picture);
  const wide = innerWidth >= 860, reading = $('reading').hidden ? 0 : $('reading').offsetHeight;
  const clear = reading ? `${$('reading').offsetTop + reading - 12}px` : '';  // and behind the number
  if ($('figure').style.getPropertyValue('--clear') !== clear) $('figure').style.setProperty('--clear', clear);
  figure.render(Math.min(0.1, (now - lastFrame) / 1000), reading ? (wide ? 40 : 52) + reading : chosen ? 58 : 52);
  lastFrame = now;
  drawOverlay();
}
const point = joint => { const [x, y, z] = figure.joint(joint); return { x, y, z }; };

// Names beside the body with a line to their place; numbers beside the scale.
const numbers = [];
function drawOverlay() {
  const w = $('stage').clientWidth, h = $('stage').clientHeight, seen = !part ? 1 : 0;
  $('labels').hidden = !seen;
  if (seen) {
    let lines = '', below = { true: 0, false: 0 };
    const middle = w / 2, reach = Math.min(w / 2 - 12, h * 0.36);
    for (const a of $('labels').querySelectorAll('a')) {
      const p = PARTS.find(v => v.id === a.dataset.part), [x, y] = figure.project(p.joint), right = a.classList.contains('right');
      const at = [x * w, y * h], edge = middle + (right ? reach - a.offsetWidth : -reach + a.offsetWidth);
      const cy = Math.max(at[1], below[right] + a.offsetHeight / 2);  // keep the names apart
      below[right] = cy + a.offsetHeight / 2 + 10;
      a.style.transform = `translate(${right ? middle + reach - a.offsetWidth : middle - reach}px, ${cy - a.offsetHeight / 2}px)`;
      lines += `M${edge.toFixed(1)} ${cy.toFixed(1)}L${at[0].toFixed(1)} ${at[1].toFixed(1)}`;
      const dot = $('dot-' + p.id); dot.setAttribute('cx', at[0]); dot.setAttribute('cy', at[1]);
    }
    $('lines').setAttribute('d', lines);
  }
  const list = chosen ? figure.numbers() : [];
  while (numbers.length < list.length) { const n = make('i', ''); $('numbers').append(n); numbers.push(n); }
  numbers.forEach((n, i) => {
    n.hidden = i >= list.length;
    if (n.hidden) return;
    const [text, x, y] = list[i];
    if (n.textContent !== String(text)) n.textContent = text;
    n.style.transform = `translate(${(x * w).toFixed(1)}px, ${(y * h).toFixed(1)}px) translate(-50%, -50%)`;
  });
}

for (const id of ['main', 'second']) $(id).addEventListener('click', () => { actions[id]?.[1](); demoFrom = performance.now(); });
for (const b of document.querySelectorAll('[data-limb]')) b.addEventListener('click', () => { limb = b.dataset.limb; demoFrom = performance.now(); });
$('more-button').addEventListener('click', e => {
  e.stopPropagation();
  $('menu').replaceChildren(...MENU.filter(m => m[2]()).map(([text, act]) => { const b = make('button', text); b.addEventListener('click', act); return b; }));
  $('menu').hidden = !$('menu').hidden;
});
addEventListener('click', () => { $('menu').hidden = true; });
addEventListener('keydown', e => { if (e.key === 'Escape') $('menu').hidden = true; });
addEventListener('hashchange', route);
route();
createFigure($('figure')).then(f => { figure = f; document.body.dataset.ready = 'true'; }, e => { console.error(e); document.body.dataset.ready = 'nofigure'; });
(function frame(now) { draw(now); requestAnimationFrame(frame); })(performance.now());
