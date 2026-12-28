import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, V, ball, turned, rod, createKit } from './kit.js';
import { blend, carve, egg, limb, skin, fur, paintSkin } from './sculpt.js';
import { plantInstances } from '../plants/index.js';

const hex = (h) => new T.Color(h);
const RUST = hex('#cf5a2b');
const RUST_LIGHT = hex('#ea8444');
const RUST_DEEP = hex('#a53f22');
const CREAM = hex('#fff1dc');
const BROWN = hex('#4a2a26');
const BROWN_DEEP = hex('#33201f');
const PAD = hex('#c98a80');
const step = T.MathUtils.smoothstep;

/** Skin and fur of one body part as a single geometry. */
function hairy(rng, shape, min, max, cell, blades, colorAt, look) {
  const bare = skin(shape, min, max, cell);
  const coat = fur(rng, bare, blades, { colorAt, ...look });
  const body = paintSkin(bare, colorAt).toNonIndexed();
  const g = mergeGeometries([body, coat], false);
  body.dispose();
  coat.dispose();
  return g;
}

function bodyGeometry(rng) {
  const belly = egg([0, 0.27, 0], [0.245, 0.27, 0.225]);
  const chest = egg([0, 0.46, 0.025], [0.175, 0.17, 0.16]);
  const parts = [];
  for (const s of [-1, 1]) {
    parts.push(
      [egg([s * 0.185, 0.14, 0.04], [0.12, 0.13, 0.16]), 0.09], // thigh
      [limb([s * 0.2, 0.065, 0.08], [s * 0.215, 0.066, 0.25], 0.062, 0.066), 0.05], // foot
      [limb([s * 0.175, 0.47, 0.05], [s * 0.2, 0.34, 0.15], 0.07, 0.062), 0.06], // upper arm
      [limb([s * 0.2, 0.34, 0.15], [s * 0.075, 0.315, 0.262], 0.06, 0.052), 0.035] // forearm and paw
    );
  }
  const shape = (x, y, z) => {
    let d = blend(belly(x, y, z), chest(x, y, z), 0.14);
    for (const [part, k] of parts) d = blend(d, part(x, y, z), k);
    return d;
  };
  const colorAt = (p, n, c) => {
    const ax = Math.abs(p.x);
    c.copy(RUST).lerp(RUST_LIGHT, step(p.y, 0.2, 0.6) * 0.55).lerp(RUST_DEEP, step(-n.y, 0, 0.9) * 0.6);
    // Dark belly, legs and arms; bright soles
    const front = step(p.z, 0.02, 0.12) * step(0.15 - ax, -0.02, 0.05) * step(0.5 - p.y, -0.02, 0.07);
    const legs = step(0.15 - p.y, -0.02, 0.05) * step(p.z, -0.02, 0.09);
    const arms = step(ax * 0.55 + p.z, 0.15, 0.215) * step(p.y, 0.2, 0.26) * step(0.45 - p.y, -0.02, 0.05);
    c.lerp(BROWN, Math.max(front, legs, arms));
    if (p.y < 0.13 && p.z > 0.2) c.lerp(PAD, step(n.z, 0.72, 0.9) * step(0.05 - Math.hypot(ax - 0.215, p.y - 0.066), -0.004, 0.012));
    c.multiplyScalar(0.84 + 0.16 * step(p.y, 0, 0.3));
  };
  return hairy(rng, shape, [-0.36, -0.02, -0.28], [0.36, 0.68, 0.36], 0.024, 2500, colorAt, {
    lengthAt: (p, n) => (p.z > 0.24 && p.y < 0.36 ? 0.012 : 0.034) * (n.z > 0.8 && p.y < 0.14 ? 0 : 1),
    flow: (p, n, out) => out.set(p.x * 0.6, -1, p.z * 0.4)
  });
}

const EYE = { x: 0.108, y: 0.018, z: 0.208 };

function headGeometry(rng) {
  const skull = egg([0, 0.01, 0], [0.262, 0.21, 0.215]);
  const muzzle = egg([0, -0.068, 0.19], [0.092, 0.066, 0.078]);
  const neck = egg([0, -0.17, -0.03], [0.15, 0.1, 0.13]);
  const sides = [-1, 1].map((s) => ({
    cheek: egg([s * 0.19, -0.062, 0.045], [0.115, 0.088, 0.1], [0, 0, s * 0.35]),
    ear: egg([s * 0.196, 0.205, -0.015], [0.088, 0.118, 0.045], [0.1, s * 0.25, -s * 0.52]),
    hollow: egg([s * 0.203, 0.212, 0.036], [0.05, 0.078, 0.034], [0.1, s * 0.25, -s * 0.52]),
    socket: egg([s * EYE.x, EYE.y, EYE.z + 0.022], [0.032, 0.034, 0.022])
  }));
  const shape = (x, y, z) => {
    let d = blend(skull(x, y, z), neck(x, y, z), 0.1);
    d = blend(d, muzzle(x, y, z), 0.05);
    const s = sides[x < 0 ? 0 : 1];
    d = blend(d, s.cheek(x, y, z), 0.09);
    d = blend(d, carve(s.ear(x, y, z), s.hollow(x, y, z), 0.02), 0.035);
    return carve(d, s.socket(x, y, z), 0.022);
  };
  const colorAt = (p, n, c) => {
    const ax = Math.abs(p.x);
    c.copy(RUST).lerp(RUST_LIGHT, step(p.y, -0.05, 0.2) * 0.75);
    const face = step(p.z, 0.02, 0.09);
    // Cream: muzzle, cheeks, spots over the eyes
    const snout = step(0.115 - Math.hypot(p.x, (p.y + 0.075) * 1.2), -0.012, 0.014) * face;
    const cheek = step(0.118 - Math.hypot(ax - 0.205, (p.y + 0.055) * 1.05), -0.014, 0.018) * step(p.z, -0.03, 0.05);
    const brow = step(0.046 - Math.hypot((ax - 0.098) * 0.9, (p.y - 0.098) * 1.25), -0.01, 0.01) * face;
    c.lerp(CREAM, Math.max(snout, cheek, brow));
    // Tear marks from the eyes down past the muzzle
    const down = T.MathUtils.clamp((0.02 - p.y) / 0.15, 0, 1);
    const tear = step(0.026 + down * 0.01 - Math.abs(ax - (0.108 + down * 0.03)), -0.008, 0.012) * step(0.02 - p.y, -0.01, 0.02) * step(p.y, -0.17, -0.1) * face;
    c.lerp(RUST_DEEP, tear * 0.85);
    c.lerp(BROWN, step(0.05 - Math.hypot(ax - EYE.x, p.y - EYE.y), -0.004, 0.012) * face * 0.75);
    c.lerp(BROWN, step(-p.y, 0.125, 0.19) * step(0.13 - ax, -0.02, 0.05));
    // Ears: white rim and tuft, dark hollow
    if (p.y > 0.13) {
      const ear = step(p.y - 0.14 + (ax - 0.12) * 0.55, 0, 0.05) * step(ax, 0.1, 0.14);
      const front = step(n.z, -0.25, 0.25);
      c.lerp(CREAM, ear * front);
      c.lerp(BROWN, ear * step(0.047 - Math.hypot((ax - 0.205) * 1.1, (p.y - 0.2) * 0.72), -0.006, 0.012) * step(p.z, -0.02, 0.012));
    }
  };
  return hairy(rng, shape, [-0.36, -0.3, -0.27], [0.36, 0.36, 0.31], 0.0195, 2900, colorAt, {
    lengthAt: (p, n) => {
      const ax = Math.abs(p.x);
      if (p.z > 0.21 && ax < 0.085 && p.y < 0.01) return 0.009; // short on the nose bridge
      if (Math.hypot(ax - EYE.x, p.y - EYE.y) < 0.044 && p.z > 0.1) return 0;
      if (ax > 0.2 && p.y < 0.03) return 0.062; // fluffy cheeks
      return p.y > 0.2 ? 0.036 : 0.027;
    },
    flow: (p, n, out) => out.set(p.x * 3.4, p.y > 0.14 ? 0.9 : -0.35 + p.y * 1.2, -0.7)
  });
}

/** Thick ringed tail that curls round to the front. */
function tailGeometry(rng) {
  const path = new T.CatmullRomCurve3([V(0, 0, 0.06), V(0.08, -0.03, -0.09), V(0.27, -0.045, -0.12), V(0.44, -0.03, 0.03), V(0.47, -0.005, 0.24), V(0.39, 0.03, 0.4)], false, 'centripetal');
  const segs = 46;
  const thick = (t) => 0.052 + 0.072 * Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.1)) * (1 - 0.35 * t);
  const bare = rod(path.points, (t) => (t > 0.97 ? 0.03 : thick(t)), { sides: 14, segs });
  const along = path.getSpacedPoints(120);
  const c1 = hex('#f7c58f');
  const at = (p) => {
    let best = 0;
    let d = 9;
    along.forEach((q, i) => {
      const e = q.distanceToSquared(p);
      if (e < d) [d, best] = [e, i];
    });
    return best / 120;
  };
  const colorAt = (p, n, c) => {
    const t = at(p);
    const ring = Math.sin(t * 6.5 * TAU);
    c.copy(RUST).lerp(c1, step(ring, 0.05, 0.4)).lerp(BROWN_DEEP, step(t, 0.88, 0.93));
    c.multiplyScalar(0.8 + 0.2 * step(n.y, -0.8, 0.5));
  };
  const flow = (p, n, out) => {
    const t = at(p);
    return path.getTangentAt(Math.min(1, t), out);
  };
  const coat = fur(rng, bare, 1500, { colorAt, flow, lengthAt: () => 0.05, width: 0.009 });
  const body = paintSkin(bare, colorAt).toNonIndexed();
  return mergeGeometries([body, coat], false);
}

/** A sleepy red panda on a mossy stone, under a small cherry tree. */
export function buildRedPanda({ g, kit, lib, rng, light }) {
  const { fur: coat } = lib.props;
  // Its seat: one low, worn stone
  kit.add('paint', turned([[0, 0.05], [0.47, 0.05], [0.5, 0.08], [0.47, 0.115], [0.4, 0.125], [0, 0.128]], 22), '#c3bcc2', {
    shade: false,
    paint: (c, i, p, n) => {
      const moss = step(n.y, 0.6, 0.95) * step(Math.sin(p.x * 7 + 1) + Math.sin(p.z * 8 + p.x * 3), -0.2, 0.9);
      c.multiplyScalar(0.7 + 0.3 * step(n.y, 0, 0.9)).lerp(hex('#7d9c52'), moss * 0.85);
    }
  });
  const { cherryModel } = lib.plants;
  if (cherryModel) {
    const place = [{ x: -0.62, y: -0.02, z: -0.72, turn: -0.6, sx: 0.4, tint: hex('#ffffff') }];
    plantInstances(g, cherryModel.wood, lib.plants.cherryBark, place, { castShadow: true, receiveShadow: true, tinted: false });
    plantInstances(g, cherryModel.leaves, lib.plants.cherry, place, { castShadow: true });
  }

  const pandaRoot = new T.Group();
  pandaRoot.position.set(0, 0.12, 0);
  pandaRoot.rotation.y = 0.58;
  g.add(pandaRoot);
  const bodyGroup = new T.Group();
  pandaRoot.add(bodyGroup);
  const hide = (geometry, parent) => {
    const m = new T.Mesh(geometry, coat);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  hide(bodyGeometry(rng), bodyGroup);

  const headGroup = new T.Group();
  headGroup.position.set(0, 0.68, 0.055);
  bodyGroup.add(headGroup);
  hide(headGeometry(rng), headGroup);

  // Eyes, nose, smile
  const face = createKit(rng);
  for (const s of [-1, 1]) {
    face.add('shine', ball(0.0345, 16, 12), '#1d1417', { at: [s * EYE.x, EYE.y, EYE.z - 0.006], shade: false, paint: (c, i, p) => p.y < -0.012 && c.set('#4a2c22') });
    face.add('shine', ball(0.0105, 8, 6), '#ffffff', { at: [s * EYE.x + 0.011, EYE.y + 0.014, EYE.z + 0.023], shade: false });
    face.add('shine', ball(0.005, 6, 5), '#ffffff', { at: [s * EYE.x - 0.01, EYE.y - 0.012, EYE.z + 0.026], shade: false });
    face.add('paint', rod([[0, -0.092, 0.27], [s * 0.012, -0.106, 0.268], [s * 0.034, -0.108, 0.258], [s * 0.046, -0.098, 0.246]], 0.0042, { sides: 5 }), '#4a2a26', { shade: false });
    face.add('paint', ball(0.024, 9, 6).scale(1.2, 0.8, 0.25), '#f59a8c', { at: [s * 0.186, -0.05, 0.146], rot: [0.1, s * 0.75, 0], shade: false });
  }
  face.add('shine', turned([[0, -0.018], [0.014, -0.012], [0.026, 0.006], [0.02, 0.016], [0, 0.019]], 12).scale(1.15, 1, 0.72), '#241719', { at: [0, -0.05, 0.268], shade: false });
  face.build(headGroup, lib.props);

  // A sprig of bamboo held in both paws
  const sprig = createKit(rng);
  sprig.inside([0, 0.33, 0.315], [0.25, 0, 0.42], () => {
    sprig.add('paint', rod([[0, -0.17, 0], [0, 0, 0], [0.01, 0.2, 0.012]], 0.0095, { sides: 7 }), '#8fb74d', { shade: false });
    for (const y of [-0.09, 0.03, 0.14]) sprig.add('paint', new T.TorusGeometry(0.0105, 0.003, 4, 9), '#6d9440', { at: [0, y, 0], rot: [Math.PI / 2, 0, 0] });
    [[0.2, 0.2, 0.4], [0.2, 2.6, 0.5], [0.17, 4.3, 0.75], [0.12, 1.2, 1.0], [0.1, 3.4, 1.05], [0.21, 5.4, 0.2]].forEach(([y, a, tilt]) => {
      const leaf = ball(0.075, 8, 6).scale(0.2, 1, 0.045).translate(0, 0.07, 0).rotateX(tilt);
      sprig.add('paint', leaf, '#86bb52', { at: [0, y, 0], rot: [0, a, 0], top: '#b3d873' });
    });
  });
  sprig.build(bodyGroup, lib.props);

  const tailPivot = new T.Group();
  tailPivot.position.set(0.04, 0.12, -0.2);
  pandaRoot.add(tailPivot);
  hide(tailGeometry(rng), tailPivot);

  // Petals that fly up when it hops
  const burstPetals = [];
  const petalGeo = new T.CircleGeometry(0.065, 5);
  const petalMat = new T.MeshBasicMaterial({ color: '#ffb8d4', side: T.DoubleSide, transparent: true, opacity: 0 });
  for (let i = 0; i < 12; i++) {
    const mesh = new T.Mesh(petalGeo, petalMat.clone());
    mesh.position.set(0, 0.55, 0);
    g.add(mesh);
    const a = (i / 12) * TAU;
    burstPetals.push({ mesh, vx: Math.cos(a) * (0.9 + (i % 3) * 0.35), vy: 1.4 + (i % 4) * 0.32, vz: Math.sin(a) * (0.9 + (i % 3) * 0.35) });
  }
  light(0.45, 0.85, 1.15, '#ffd4b8', 0.5, 4.5, 1.6);
  return { redPanda: { pandaRoot, bodyGroup, headGroup, tailPivot, burstPetals, bounceTimer: 0 } };
}
