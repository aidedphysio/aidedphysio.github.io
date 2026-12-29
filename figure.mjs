// The figure: one body that shows where the device goes, how to move and how far you are.
import * as T from './vendor/three.js';
import { POSES, WORN } from './poses.mjs';

const RAD = Math.PI / 180;
const v3 = a => new T.Vector3(...a);
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
const about = (axis, deg) => new T.Quaternion().setFromAxisAngle(v3(axis).normalize(), deg * RAD);
const COLORS = { skin: '#e9ddd2', cloth: '#33506a', device: '#ff6a3d', lid: '#fff6ef', strap: '#22384c', seat: '#c9d3dc' };

export async function createFigure(canvas) {
  const file = await (await fetch(new URL('./body.json', import.meta.url))).json();
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(24, 1, 0.1, 30);
  scene.add(new T.HemisphereLight('#ffffff', '#9aa8b8', 1.9));
  const sun = new T.DirectionalLight('#fff4e8', 2.1);
  sun.position.set(-1.6, 3.4, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.012;
  Object.assign(sun.shadow.camera, { left: -1.4, right: 1.4, top: 2, bottom: -1.4 });
  const rim = new T.DirectionalLight('#cfe3ff', 1.1);
  rim.position.set(2.4, 1.6, -2.2);
  scene.add(sun, sun.target, rim);

  // ---------- body ----------
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(bytes(file.positions)), 3));
  geometry.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(bytes(file.skinIndex)), 4));
  geometry.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(bytes(file.skinWeight)), 4, true));
  geometry.setIndex(new T.BufferAttribute(new Uint16Array(bytes(file.index)), 1));
  geometry.computeVertexNormals();

  const at = Object.fromEntries(Object.entries(file.marks).map(([k, p]) => [k, v3(p)])), bones = {}, list = file.bones.map(b => {
    const bone = new T.Bone();
    bone.name = b.name;
    at[b.name] = v3(b.at);
    bones[b.name] = bone;
    if (b.parent >= 0) { const p = file.bones[b.parent]; bone.position.copy(v3(b.at).sub(v3(p.at))); bones[p.name].add(bone); }
    else bone.position.copy(at[b.name]);
    return bone;
  });

  // Clothes are painted by where a point was on the resting body: edges stay sharp in every pose.
  const skin = new T.MeshStandardMaterial({ color: COLORS.skin, roughness: 0.72 });
  const glow = { value: new T.Vector3(0, -9, 0) }, glowSize = { value: 0.12 }, glowOn = { value: 0 };
  const sleeve = at.armL.clone().lerp(at.forearmL, 0.5), sleeveWay = at.forearmL.clone().sub(at.armL).normalize();
  skin.onBeforeCompile = s => {
    Object.assign(s.uniforms, { cloth: { value: new T.Color(COLORS.cloth) }, accent: { value: new T.Color(COLORS.device) }, glow, glowSize, glowOn,
      sleeve: { value: sleeve }, sleeveWay: { value: sleeveWay }, collar: { value: new T.Vector3(0, at.neck1.y + 0.035, at.neck1.z + 0.03) } });
    s.vertexShader = 'varying vec3 rest;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrest = position;');
    s.fragmentShader = `varying vec3 rest; uniform vec3 cloth, accent, glow, sleeve, sleeveWay, collar; uniform float glowSize, glowOn;
      float edge(float d) { float w = fwidth(d); return smoothstep(-w, w, d); }
    ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 side = vec3(abs(rest.x), rest.yz);
      float shirt = edge(rest.y - 0.915) * max(edge(dot(sleeve - side, sleeveWay)), edge(0.2 - side.x)) * edge(length((rest - collar) * vec3(1.0, 1.35, 1.0)) - 0.088) * edge(1.43 - rest.y);
      float shorts = edge(0.925 - rest.y) * edge(rest.y - 0.60) * edge(0.30 - side.x);
      diffuseColor.rgb = mix(diffuseColor.rgb, cloth, max(shirt, shorts * 0.999));
      diffuseColor.rgb = mix(diffuseColor.rgb, cloth * 0.62, shorts);
      diffuseColor.rgb = mix(diffuseColor.rgb, accent, glowOn * (1.0 - smoothstep(glowSize * 0.45, glowSize, length(rest - glow))));`);
  };
  const body = new T.SkinnedMesh(geometry, skin);
  body.castShadow = body.receiveShadow = true;
  body.frustumCulled = false;
  body.add(list[0]);
  body.bind(new T.Skeleton(list));
  const person = new T.Group();
  person.add(body);
  scene.add(person);

  // ---------- floor, stool, treatment table ----------
  const floor = new T.Mesh(new T.PlaneGeometry(8, 8), new T.ShadowMaterial({ opacity: 0.1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const matte = color => new T.MeshStandardMaterial({ color, roughness: 0.85 });
  function block(w, h, d, r, material) {  // a box with rounded corners and soft edges, standing on y = 0
    const s = new T.Shape(), x = w / 2 - r, y = d / 2 - r;
    s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, 1.5 * Math.PI); s.absarc(x, -y, r, 1.5 * Math.PI, 2 * Math.PI);
    const e = Math.min(r, h / 2) * 0.35;
    const g = new T.ExtrudeGeometry(s, { depth: h - 2 * e, bevelEnabled: true, bevelSize: e, bevelOffset: -e, bevelThickness: e, bevelSegments: 4, curveSegments: 10 });
    g.translate(0, 0, e);
    g.rotateX(-Math.PI / 2);
    const m = new T.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  const stool = new T.Group(), seat = block(0.42, 0.07, 0.4, 0.09, matte(COLORS.seat));
  const leg = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.4, 20), matte('#a9b6c2')), foot = new T.Mesh(new T.CylinderGeometry(0.19, 0.2, 0.025, 40), matte('#a9b6c2'));
  stool.add(seat, leg, foot);
  const couch = new T.Group(), pad = block(0.68, 0.1, 2.0, 0.06, matte(COLORS.seat));
  pad.position.y = 0.56;
  couch.add(pad);
  for (const [x, z] of [[-0.24, -0.8], [0.24, -0.8], [-0.24, 0.8], [0.24, 0.8]]) { const l = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.56, 16), matte('#a9b6c2')); l.position.set(x, 0.28, z); couch.add(l); }
  const desk = new T.Group(), deskTop = block(0.44, 0.03, 0.34, 0.03, matte(COLORS.seat)), deskLeg = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, 1, 20), matte('#a9b6c2')), deskFoot = new T.Mesh(new T.CylinderGeometry(0.16, 0.17, 0.02, 40), matte('#a9b6c2'));
  desk.add(deskTop, deskLeg, deskFoot);
  scene.add(stool, couch, desk);

  // ---------- device: the real case, 60 x 36 x 24 mm, lid outwards, arrow along y ----------
  function makeDevice() {
    const g = new T.Group(), shell = block(0.06, 0.017, 0.036, 0.005, matte(COLORS.device)), lid = block(0.06, 0.0075, 0.036, 0.005, matte(COLORS.lid));
    for (const m of [shell, lid]) m.rotation.x = Math.PI / 2;
    lid.position.z = 0.017;
    const a = new T.Shape([[-0.0022, -0.011], [0.0022, -0.011], [0.0022, 0.002], [0.0075, 0.002], [0, 0.012], [-0.0075, 0.002], [-0.0022, 0.002]].map(p => new T.Vector2(...p)));
    const arrow = new T.Mesh(new T.ExtrudeGeometry(a, { depth: 0.0008, bevelEnabled: false }), matte(COLORS.device));
    arrow.position.z = 0.0245;
    g.add(shell, lid, arrow);
    return g;
  }
  // Straps: cut the resting body with a plane across the limb and lay a band around it.
  const resting = new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide }));
  const main = file.bones.map(b => b.name), strongest = i => main[geometry.attributes.skinIndex.getX(i)];
  const worn = {};
  function wear(name, s) {
    const key = name + s;
    if (worn[key]) return worn[key];
    const w = WORN[name], L = s > 0 ? 'L' : 'R', real = b => bones[b] ? b : b + L, m = a => v3([a[0] * s, a[1], a[2]]);
    const bone = real(w.bone), middle = w.to ? at[bone].clone().lerp(at[at[w.to + L] ? w.to + L : w.to], w.along) : at[bone].clone().add(v3(w.at));
    const up = w.up ? v3(w.up) : at[bone].clone().sub(at[at[w.to + L] ? w.to + L : w.to]).normalize();
    // hand and foot: outwards is at right angles to the row of knuckles or toes, on the back of the hand or on top
    const out = w.across ? at[w.across[0] + L].clone().sub(at[w.across[1] + L]).cross(up).multiplyScalar(-s) : m(w.out);
    out.addScaledVector(up, -out.dot(up)).normalize();
    const allowed = new Set(w.strap.map(real)), pos = geometry.attributes.position, idx = geometry.index, cut = [];
    const sideways = new T.Vector3().crossVectors(up, out), p = [0, 1, 2].map(() => new T.Vector3());
    for (let k = 0; k < idx.count; k += 3) {
      const id = [idx.getX(k), idx.getX(k + 1), idx.getX(k + 2)];
      if (!id.every(i => allowed.has(strongest(i)))) continue;
      const h = id.map((i, j) => p[j].fromBufferAttribute(pos, i).sub(middle).dot(up));
      for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) if (h[a] * h[b] < 0) {
        const c = p[a].clone().lerp(p[b], h[a] / (h[a] - h[b]));
        if (w.within && Math.hypot(c.dot(sideways), c.dot(out)) > w.within) continue;  // not around the thumb
        cut.push([Math.atan2(c.dot(sideways), c.dot(out)), Math.hypot(c.dot(sideways), c.dot(out))]);
      }
    }
    const N = 72, r = new Array(N).fill(0);
    for (const [a, d] of cut) { const k = Math.round(a / (2 * Math.PI) * N + N) % N; r[k] = Math.max(r[k], d); }
    for (let k = 0; k < N; k++) if (!r[k]) { let i = 1; while (!r[(k + i) % N] && i < N) i++; let j = 1; while (!r[(k - j + N) % N] && j < N) j++; r[k] = (r[(k + i) % N] * j + r[(k - j + N) % N] * i) / (i + j); }
    // an elastic band spans hollows: take the largest distance nearby, then even it out
    const near = (a, k, n) => Array.from({ length: 2 * n + 1 }, (_, i) => a[(k + i - n + N) % N]);
    const wide = r.map((_, k) => Math.max(...near(r, k, name === 'chest' ? 3 : 1))), even = wide.map((_, k) => near(wide, k, 3).reduce((x, y) => x + y) / 7);
    const V = [], I = [], push = (k, d, y) => { const a = k / N * 2 * Math.PI; V.push(...out.clone().multiplyScalar(Math.cos(a) * d).addScaledVector(sideways, Math.sin(a) * d).addScaledVector(up, y).toArray()); };
    for (let k = 0; k <= N; k++) { const d = even[k % N]; push(k, d + 0.001, 0.0105); push(k, d + 0.0045, 0.009); push(k, d + 0.0045, -0.009); push(k, d + 0.001, -0.0105); }
    for (let k = 0; k < N; k++) for (let j = 0; j < 3; j++) { const a = 4 * k + j; I.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); }
    const band = new T.BufferGeometry();
    band.setAttribute('position', new T.Float32BufferAttribute(V, 3));
    band.setIndex(I);
    band.computeVertexNormals();
    const group = new T.Group(), strap = new T.Mesh(band, new T.MeshStandardMaterial({ color: COLORS.strap, roughness: 0.9, side: T.DoubleSide })), device = makeDevice();
    strap.castShadow = true;
    device.position.copy(out).multiplyScalar(even[0] - 0.002);
    device.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3().crossVectors(up, out), up, out));
    group.add(strap, device);
    group.position.copy(middle).sub(at[bone]);
    bones[bone].add(group);
    return worn[key] = group;
  }

  // ---------- the angle ----------
  const wedge = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: COLORS.device, transparent: true, opacity: 0.24, side: T.DoubleSide, depthWrite: false }));
  const scale = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: '#7b8b9a', transparent: true, opacity: 0.9 }));
  const hand = new T.Mesh(new T.CylinderGeometry(0.0045, 0.0045, 1, 12), new T.MeshBasicMaterial({ color: COLORS.device }));
  for (const o of [wedge, scale, hand]) { o.frustumCulled = false; person.add(o); }

  // ---------- posture ----------
  const world = {}, ID = new T.Quaternion();
  const rig = {
    s: 1, bent: {},
    name(b) { return bones[b] ? b : b + (rig.s > 0 ? 'L' : 'R'); },
    turn(b, axis, deg) { const n = rig.name(b); (rig.bent[n] ??= new T.Quaternion()).premultiply(about(axis, deg)); },
    raise(axis, deg) { rig.turn('shoulder', axis, Math.max(0, deg - 50) * 0.22); rig.turn('arm', axis, deg - Math.max(0, deg - 50) * 0.22); },
    lean(deg) { rig.turn('hips', [1, 0, 0], deg); for (const L of 'LR') (rig.bent['thigh' + L] ??= new T.Quaternion()).premultiply(about([1, 0, 0], -deg)); },
    hangSide(deg) { for (const [L, s] of [['L', 1], ['R', -1]]) (rig.bent['arm' + L] ??= new T.Quaternion()).premultiply(about([0, 0, 1], deg * 0.9 + s * Math.abs(deg) * 0.36)); },
    hang(deg) { for (const L of 'LR') (rig.bent['arm' + L] ??= new T.Quaternion()).premultiply(about([1, 0, 0], -deg * 0.95)); },
  };
  const NEXT = { arm: 'forearm', forearm: 'hand', thigh: 'shin', shin: 'foot' };
  // direction of each limb, for the left side
  const STAND = { arm: [0.16, -1, 0.0], forearm: [0.1, -1, 0.14], thigh: [0.035, -1, 0.0], shin: [0.02, -1, -0.03] };
  const SIT = { arm: [0.2, -1, 0.12], forearm: [-0.1, -0.42, 1], thigh: [0.16, -0.06, 1], shin: [0.02, -1, 0.02] };
  const LIE = { ...STAND, arm: [0.24, -1, 0.0], forearm: [0.12, -1, 0.05], shin: [0.02, -1, 0] };
  const FLAT = { ...LIE, thigh: [0.035, -1, -0.05], shin: [0.02, -1, -0.07] };  // on the back, heels down
  const BASE = {
    stand: { limbs: STAND }, sit: { limbs: SIT, seat: 'stool' },
    sitCrossed: { limbs: { ...SIT, arm: [0.12, -0.86, 0.5], forearmL: [-1, 0.42, 0.16], forearmR: [-1, 0.3, 0.5] }, seat: 'stool' },
    // the forearm of the measured side lies on a table, palm down, the hand over the edge
    sitTable: { limbs: SIT, seat: 'stool', reach: { arm: [0.2, -0.9, 0.42], forearm: [0.02, 0, 1] }, roll: 85, desk: true },
    sitArmSide: { limbs: SIT, seat: 'stool', reach: { arm: [0.13, -1, 0], forearm: [0, 0, 1] } },
    sitArmFront: { limbs: SIT, seat: 'stool', reach: { arm: [0.06, 0, 1], forearm: [0, 1, 0] } },
    sitArmOut: { limbs: SIT, seat: 'stool', reach: { arm: [1, 0, 0.06], forearm: [0, 1, 0] } },
    sitEdge: { limbs: { ...SIT, thigh: [0.12, -0.02, 1] }, seat: 'couchEdge' },
    backApart: { limbs: FLAT, seat: 'couch', lie: -90, reach: { thigh: [0.45, -1, -0.05], shin: [0.45, -1, -0.07] } },
    frontBent: { limbs: LIE, seat: 'couch', lie: 90, reach: { shin: [0.02, 0.17, -0.98] } },
    back: { limbs: FLAT, seat: 'couch', lie: -90 },
    backEnd: { limbs: FLAT, seat: 'couch', lie: -90, shift: 0.24 },  // feet over the end
    front: { limbs: LIE, seat: 'couch', lie: 90 },
  };
  function posture(base, bend, angle, s) {
    const { limbs: both, reach, roll = 0 } = BASE[base], tested = s > 0 ? 'L' : 'R', limbs = { ...both };
    for (const k in reach) limbs[k + tested] = reach[k];
    rig.s = s; rig.bent = {};
    bend?.(rig, angle, s);
    for (const b of list) {
      const parent = world[file.bones[list.indexOf(b)].parent >= 0 ? b.parent.name : ''] ?? ID, side = b.name.at(-1) === 'R' ? -1 : 1;
      const part = b.name.slice(0, -1), way = limbs[b.name] ?? limbs[part];
      let own = new T.Quaternion();
      if (way && NEXT[part]) {
        const L = side > 0 ? 'L' : 'R', now = at[NEXT[part] + L].clone().sub(at[b.name]).normalize();
        const aim = new T.Quaternion().setFromUnitVectors(now, v3([way[0] * side, way[1], way[2]]).normalize());
        const above = { forearm: 'arm', shin: 'thigh' }[part], up = limbs[above + b.name.at(-1)] ?? limbs[above];
        if (part === 'forearm' && b.name.at(-1) === tested && roll) aim.premultiply(about([way[0] * side, way[1], way[2]], roll * 0.6 * side));
        if (up) {  // directions are given for the whole body, the bone hangs on the one above
          const L2 = { forearm: 'arm', shin: 'thigh' }[part], was = at[part + L].clone().sub(at[L2 + L]).normalize();
          own.copy(new T.Quaternion().setFromUnitVectors(was, v3([up[0] * side, up[1], up[2]]).normalize()).invert().multiply(rig.bent[b.name] ?? ID).multiply(aim));
        } else own.copy(rig.bent[b.name] ?? ID).multiply(aim);
      } else if (part === 'foot') {
        const shin = limbs.shin, was = at[b.name].clone().sub(at['shin' + b.name.at(-1)]).normalize();
        own.setFromUnitVectors(was, v3([shin[0] * side, shin[1], shin[2]]).normalize()).invert();
        if (rig.bent[b.name]) own.premultiply(rig.bent[b.name].clone().premultiply(parent.clone().invert()).multiply(parent));
      } else if (part === 'hand') {  // turns are given for the whole body here too
        const turn = (rig.bent[b.name] ?? ID).clone(), way = limbs['forearm' + b.name.at(-1)];
        if (way && b.name.at(-1) === tested && roll) turn.multiply(about([way[0] * side, way[1], way[2]], roll * 0.4 * side));
        own.copy(turn.premultiply(parent.clone().invert()).multiply(parent));
      } else if (rig.bent[b.name]) own.copy(rig.bent[b.name]);
      b.quaternion.copy(own);
      world[b.name] = parent.clone().multiply(own);
    }
  }
  const where = name => bones[name].getWorldPosition(new T.Vector3());

  // ---------- what is shown ----------
  let home = null, footAt = null, inset = -1, near = null, shownFor = '', view = null, eye = null;
  function place(base, s) {  // put feet, seat or back where they belong; measured without the movement
    person.rotation.set(0, 0, 0); person.position.set(0, 0, 0);
    posture(base, null, 0, s);
    person.updateMatrixWorld(true);
    const { seat: on, lie, shift = 0 } = BASE[base];
    stool.visible = on === 'stool'; couch.visible = !!on?.startsWith('couch'); desk.visible = !!BASE[base].desk;
    couch.rotation.y = on === 'couchEdge' ? Math.PI / 2 : 0; couch.position.z = 0;
    if (lie) {
      person.rotation.x = lie * RAD;
      person.position.set(0, 0.66 + (lie < 0 ? 0.115 : 0.125), (lie < 0 ? 0.9 : -0.9) + shift);
    } else {
      person.position.y = at.footL.y - where('footL').y;
      if (on === 'couchEdge') {  // sitting across it, feet off the floor
        person.position.y += 0.66 + 0.1 - where('hips').y;  // where() already includes the position
        couch.position.z = where('shinL').z - 0.34 - 0.07;
      } else if (on) {
        const h = where('hips').y - 0.1;
        seat.position.set(0, h - 0.07, 0.03); leg.position.y = (h - 0.07) / 2; leg.scale.y = (h - 0.07) / 0.4; leg.position.z = foot.position.z = 0.03; foot.position.y = 0.0125;
      }
    }
    person.updateMatrixWorld(true);
    home = person.position.clone(); footAt = where('footL');
    if (desk.visible) {
      const w = where(rig.name('hand')), h = w.y - 0.075;
      deskTop.position.set(w.x, h, w.z - 0.045 - 0.17); deskLeg.position.set(w.x + 0.12 * s, h / 2, w.z - 0.2); deskLeg.scale.y = h; deskFoot.position.set(w.x + 0.12 * s, 0.01, w.z - 0.2);
    }
  }
  function drawAngle(arc, a, s, range, two) {
    const mirror = p => v3([p[0] * s, p[1], p[2]]);  // written for the left side
    const pivot = where(rig.name(arc.joint)).add(mirror(arc.at ?? [0, 0, 0]).applyQuaternion(person.quaternion));
    person.worldToLocal(pivot);
    const axis = arc.axis(s), zero = mirror(arc.zero).normalize(), point = (deg, r) => zero.clone().applyQuaternion(about(axis, deg)).multiplyScalar(r).add(pivot);
    const V = [], n = Math.max(2, Math.ceil(Math.abs(a) / 3));
    for (let k = 0; k < n; k++) V.push(...pivot.toArray(), ...point(a * k / n, arc.r).toArray(), ...point(a * (k + 1) / n, arc.r).toArray());
    wedge.geometry.setAttribute('position', new T.Float32BufferAttribute(V, 3));
    const S = [];
    for (let d = two ? -range : 0; d <= range; d += 5) S.push(...point(d, arc.r * 1.02).toArray(), ...point(d, arc.r * (d % 30 === 0 ? 1.12 : d % 10 === 0 ? 1.075 : 1.045)).toArray());
    scale.geometry.setAttribute('position', new T.Float32BufferAttribute(S, 3));
    marks = [];
    for (let d = two ? -range : 0; d <= range; d += arc.axis === POSES['neck-rotation'].arc.axis || range > 90 || arc.r < 0.25 ? 30 : 10) marks.push([Math.abs(d), point(d, arc.r * 1.2)]);
    const tip = point(a, arc.r);
    hand.position.copy(pivot).lerp(tip, 0.5);
    hand.scale.y = arc.r;
    hand.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), tip.sub(pivot).normalize());
  }

  // places for the numbers beside the scale
  let marks = [];
  const lonely = makeDevice(), top = block(0.5, 0.02, 0.34, 0.04, matte(COLORS.seat));
  lonely.rotation.x = -Math.PI / 2;
  scene.add(lonely, top);

  return {
    // state: { mode: 'body' | 'table' | 'move', close: joint to look at (body), part: point to light up, test, limb, angle, range, two, arc }
    show(state) {
      const s = state.limb === 'right' ? -1 : 1, table = state.mode === 'table', pose = state.mode === 'move' ? POSES[state.test.id] : null;
      person.visible = !table; lonely.visible = top.visible = table;
      if (table) stool.visible = couch.visible = desk.visible = false;
      const key = state.mode + (state.close ?? '') + (pose ? state.test.id + s : '');
      if (key !== shownFor) {
        shownFor = key;
        if (!table) place(pose?.base ?? 'stand', s);
        for (const g of Object.values(worn)) g.visible = false;
        if (!table) person.updateMatrixWorld(true);
        near = state.close ? where(state.close).toArray().map((v, i) => i ? v : v * s) : pose && typeof pose.see[2] === 'string' ? where(rig.name(pose.see[2])).toArray().map((v, i) => i ? v : v * s) : null;  // look at a joint
        if (pose) wear(state.test.worn, s).visible = true;
      }
      wedge.visible = scale.visible = hand.visible = !!pose && state.arc !== false;
      if (pose) {
        posture(pose.base, pose.bend, state.angle, s);
        person.position.copy(home);
        person.updateMatrixWorld(true);
        if (pose.planted) { person.position.add(footAt.clone().sub(where('footL'))); person.updateMatrixWorld(true); }
        if (state.arc !== false) drawAngle(pose.arc, state.angle, s, state.range, state.two);
      }
      glowOn.value = state.light ? 0.55 : 0;
      if (state.light) { glow.value.copy(state.light.point); glowSize.value = state.light.size; }
      const [around, height, aimed, size] = table ? [24, 30, [0, 0.01, 0], 0.27] : pose ? pose.see : state.close ? [18, 5, null, 0.95] : [18, 4, [0, 0.84, 0], 1.78];
      const target = near ?? aimed;
      view = { around: around * (pose && state.test.sides ? s : 1), height, target: [target[0] * s, target[1], target[2]], size,
        wide: pose && state.two && pose.arc.axis !== POSES['neck-rotation'].arc.axis ? 2.62 * pose.arc.r : 0 };  // the whole scale must fit
    },
    // top: pixels at the top that belong to the title and the number
    render(seconds, top = 0) {
      const box = canvas.parentElement.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio);
      if (canvas.width !== Math.round(box.width * dpr) || canvas.height !== Math.round(box.height * dpr)) {
        renderer.setPixelRatio(dpr); renderer.setSize(box.width, box.height, false);
        camera.aspect = box.width / box.height; inset = -1;
      }
      const free = (box.height - top) / box.height;
      if (inset !== top) { inset = top; camera.setViewOffset(box.width, box.height, 0, -top / 2, box.width, box.height); }
      const now = [view.around, view.height, ...view.target, Math.max(view.size / free, view.size / (camera.aspect * (couch.visible ? 1 : 1.35)), view.wide / camera.aspect)];
      const ease = eye ? 1 - Math.exp(-6 * seconds) : 1;
      eye = eye ? eye.map((v, i) => v + (now[i] - v) * ease) : now;
      const [a, h, x, y, z, size] = eye, d = size / 2 / Math.tan(12 * RAD);
      camera.position.set(x + d * Math.sin(a * RAD) * Math.cos(h * RAD), y + d * Math.sin(h * RAD), z + d * Math.cos(a * RAD) * Math.cos(h * RAD));
      camera.lookAt(x, y, z);
      sun.target.position.set(x, y, z);
      renderer.render(scene, camera);
    },
    // where a joint of the figure is on the page, 0 to 1
    project(name) { const v = where(name).project(camera); return [(v.x + 1) / 2, (1 - v.y) / 2]; },
    numbers: () => scale.visible ? marks.map(([text, p]) => { const v = person.localToWorld(p.clone()).project(camera); return [text, (v.x + 1) / 2, (1 - v.y) / 2]; }) : [],
    joint: name => at[name].toArray(),
    still: () => eye && Math.abs(eye[0] - view.around) < 0.3,
  };
}
