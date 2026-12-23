import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from './materials.js';
import { createPuffGeometry, createSprayGeometry, createFoliageDepthMaterial } from './foliageGeometry.js';
import { getGroundHeight, registerPlacement, waterSignedDistance } from '../../layout.js';

const TAU = Math.PI * 2;

/**
 * Tapered bark tube along a spline.
 * radiusAt(t, theta) shapes the cross-section; colorAt(t, point, normal, out) paints it.
 */
function createBarkTube(points, tubularSegs, radialSegs, radiusAt, colorAt) {
  const curve = new T.CatmullRomCurve3(points, false, 'centripetal');
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const length = curve.getLength();
  const stride = radialSegs + 1;
  const count = (tubularSegs + 1) * stride;
  const positions = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const colors = new Float32Array(count * 3);
  const indices = [];
  const p = new T.Vector3();
  const n = new T.Vector3();
  const c = new T.Color();
  // Whole plates around the trunk, so the bark has no seam
  const uRepeat = Math.max(1, Math.round((TAU * radiusAt(0.3, 0)) / 1.15));

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    curve.getPointAt(t, p);
    for (let j = 0; j <= radialSegs; j++) {
      const theta = ((j % radialSegs) / radialSegs) * TAU;
      n.set(0, 0, 0).addScaledVector(frames.normals[i], Math.cos(theta)).addScaledVector(frames.binormals[i], Math.sin(theta));
      const r = radiusAt(t, theta);
      const k = i * stride + j;
      positions[k * 3] = p.x + n.x * r;
      positions[k * 3 + 1] = p.y + n.y * r;
      positions[k * 3 + 2] = p.z + n.z * r;
      uvs[k * 2] = (j / radialSegs) * uRepeat;
      uvs[k * 2 + 1] = (t * length) / 1.7;
    }
  }
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + stride;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Weld the lengthwise seam so the bark shades as one round surface
  const normals = geo.attributes.normal;
  const n1 = new T.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const a = i * stride;
    n.fromBufferAttribute(normals, a).add(n1.fromBufferAttribute(normals, a + radialSegs)).normalize();
    normals.setXYZ(a, n.x, n.y, n.z);
    normals.setXYZ(a + radialSegs, n.x, n.y, n.z);
  }
  for (let k = 0; k < count; k++) {
    p.fromArray(positions, k * 3);
    n.fromBufferAttribute(normals, k);
    colorAt(Math.floor(k / stride) / tubularSegs, p, n, c);
    c.toArray(colors, k * 3);
  }
  geo.setAttribute('color', new T.BufferAttribute(colors, 3));
  return geo;
}

const taper = (r0, r1, power = 0.85) => (t) => T.MathUtils.lerp(r0, r1, Math.pow(t, power));

// Card art inside the 512 px atlases (v0 = top edge; see buildBlossomAtlas / buildPineAtlas)
const CLUSTER_TILES = [
  { u0: 0.004, v0: 0.004, u1: 0.496, v1: 0.496 },
  { u0: 0.504, v0: 0.004, u1: 0.996, v1: 0.496 },
  { u0: 0.004, v0: 0.504, u1: 0.496, v1: 0.996 }
];
const STRAND_TILE = { u0: 0.502, v0: 0.504, u1: 0.748, v1: 0.996 };
const OPAQUE_UV = [0.88, 0.75];

function colorRamp(stops) {
  const cols = stops.map(([at, hex]) => [at, new T.Color(hex)]);
  return (t, out) => {
    for (let i = 1; i < cols.length; i++) {
      if (t <= cols[i][0] || i === cols.length - 1) {
        const [a0, c0] = cols[i - 1];
        const [a1, c1] = cols[i];
        return out.lerpColors(c0, c1, T.MathUtils.clamp((t - a0) / (a1 - a0), 0, 1));
      }
    }
    return out;
  };
}

// Lavender-rose undersides, sakura pink body, sunlit cream-pink crowns
const blossomRamp = colorRamp([[0, '#CC83B0'], [0.4, '#EBA8CB'], [0.75, '#F4C8DC'], [1, '#FAE0E8']]);
const pineRamp = colorRamp([[0, '#2c5a43'], [0.5, '#467f4c'], [1, '#8dbb5e']]);

export function buildSakuraTrees(scene, lib) {
  const { materials } = lib;
  const barkGeos = [];
  const blossomPuffs = []; // { matrix, color }
  const blossomSprays = [];
  const pinePads = [];
  const colliders = [];
  const dummy = new T.Object3D();

  function place(list, pos, sx, sy, yaw, color) {
    dummy.position.copy(pos);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(sx, sy, sx);
    dummy.updateMatrix();
    list.push({ matrix: dummy.matrix.clone(), color });
  }

  // Bark tint: a little darker in the crown, mossy on the upward side of the roots
  const cMoss = new T.Color('#8f9f55');
  function barkPaint(low, high, groundY, top, scale) {
    const cLow = new T.Color(low);
    const cHigh = new T.Color(high);
    return (t, p, n, out) => {
      const up = T.MathUtils.clamp((p.y - groundY) / top, 0, 1);
      out.lerpColors(cLow, cHigh, up);
      out.multiplyScalar(0.74 + 0.26 * T.MathUtils.smoothstep(p.y - groundY, -0.1, 0.7 * scale));
      const patch = 0.5 + 0.5 * Math.sin(p.x * 3.1 + p.z * 2.3 + p.y * 1.7);
      const moss = (1 - T.MathUtils.smoothstep(p.y - groundY, 0.1 * scale, 1.15 * scale)) * T.MathUtils.clamp(n.y * 0.9 + 0.35, 0, 1) * patch;
      out.lerp(cMoss, moss * 0.6);
    };
  }

  // Roots flow out of the trunk flare and dive into the soil
  function addRoots(rng, base, trunk, count, r, scale, paint) {
    // Start on the trunk's own centre line, so a leaning trunk still swallows every root top
    const heart = trunk.getPoint(0.15);
    const hip = trunk.getPoint(0.09);
    const turn = rng() * TAU;
    for (let i = 0; i < count; i++) {
      const a = turn + (i / count) * TAU + (rng() - 0.5) * 0.5;
      const bend = (rng() - 0.5) * 0.9;
      const reach = r * (2.5 + rng() * 1.1);
      const at = (d, h, turnBy) =>
        new T.Vector3(base.x + Math.cos(a + turnBy) * d, base.y + h, base.z + Math.sin(a + turnBy) * d);
      barkGeos.push(
        createBarkTube(
          [heart, at(r * 0.6, 0.4 * scale, 0).lerp(hip, 0.3), at(r * 1.15, 0.17 * scale, bend * 0.1), at(reach * 0.72, 0.03 * scale, bend * 0.35), at(reach, -0.2 * scale, bend * 0.6)],
          8, 7, taper(r * 0.42, r * 0.14, 0.8), paint
        )
      );
    }
  }

  /** A crooked bough: leaves its parent low, then lifts. Returns the curve so twigs can start on it. */
  function addBough(rng, start, angle, length, rise, r0, r1, segs, sides, paint) {
    const side = new T.Vector3(-Math.sin(angle), 0, Math.cos(angle));
    const out = new T.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const crook = (rng() - 0.5) * 0.36 * length;
    const pts = [
      start.clone(),
      start.clone().addScaledVector(out, length * 0.34).addScaledVector(side, crook).add(new T.Vector3(0, rise * (0.12 + rng() * 0.16), 0)),
      start.clone().addScaledVector(out, length * 0.7).addScaledVector(side, -crook * 0.55).add(new T.Vector3(0, rise * (0.55 + rng() * 0.12), 0)),
      start.clone().addScaledVector(out, length).add(new T.Vector3(0, rise, 0))
    ];
    barkGeos.push(createBarkTube(pts, segs, sides, taper(r0, r1), paint));
    return new T.CatmullRomCurve3(pts, false, 'centripetal');
  }

  function addSakuraTree(x, z, scale = 1.0, leanX = 0, leanZ = 0, options = {}) {
    if (!registerPlacement(x, z, 0.56 * scale + 0.45, 'tree', options)) return false;
    colliders.push({ x, z, r: 0.38 * scale * 1.35 });

    // Every tree owns its random stream, seeded by where it stands: reshaping one never moves another
    const rng = createRng(Math.abs(Math.round(x * 131 + z * 977)) + 11);
    const y = getGroundHeight(x, z) - 0.05;
    const base = new T.Vector3(x, y, z);
    const paint = barkPaint('#b39a8a', '#9a8072', y, 5 * scale, scale);

    // 1. S-curved trunk: sways away from the lean, then arches into it
    const lean = new T.Vector3(leanX, 0, leanZ);
    if (lean.length() < 0.75) lean.add(new T.Vector3(rng() - 0.5, 0, rng() - 0.5).normalize().multiplyScalar(0.7));
    lean.clampLength(0, 1.9);
    const side = new T.Vector3(-lean.z, 0, lean.x).normalize().multiplyScalar((rng() < 0.5 ? -1 : 1) * 0.3 * scale);
    const H = (3.35 + rng() * 0.55) * scale;
    const at = (k, l, s) => base.clone().addScaledVector(lean, l).addScaledVector(side, s).setY(y + H * k);
    const trunkPts = [at(-0.05, 0, 0), at(0.2, -0.16, 0.35), at(0.46, 0.06, 0.8), at(0.74, 0.52, -0.1), at(1, 0.86, -0.35)];
    const rB = 0.4 * scale;
    const rT = 0.2 * scale;
    const twist = rng() * TAU;
    barkGeos.push(
      createBarkTube(trunkPts, 13, 10, (t, th) => {
        const flare = Math.exp(-t * 11);
        const flute = Math.sin(th * 5 + twist + t * 3.2) * (0.05 + flare * 0.22);
        return T.MathUtils.lerp(rB, rT, Math.pow(t, 0.8)) * (1 + flare * 0.5 + flute);
      }, paint)
    );
    const trunk = new T.CatmullRomCurve3(trunkPts, false, 'centripetal');
    addRoots(rng, base, trunk, 5, rB, scale, paint);

    // 2. Boughs, forks and dark twigs that weave out through the blossom
    const top = y + 6.4 * scale;
    const hue = rng();
    const tint = (py) => {
      const k = T.MathUtils.clamp((py - y - 2.4 * scale) / (top - y - 2.4 * scale), 0, 1);
      const j = 0.97 + rng() * 0.06;
      // low clouds sit in the shade of the crown: deeper and rosier
      return new T.Color(j * (0.93 + k * 0.1), j * (0.84 + k * 0.17 + hue * 0.03), j * (0.90 + k * 0.11 + (1 - hue) * 0.03));
    };
    const cloud = (pos, r) => place(blossomPuffs, pos, r * scale, r * scale * (0.92 + rng() * 0.18), rng() * TAU, tint(pos.y));
    const nearWater = waterSignedDistance(x, z) < 7;
    const boughs = 6;
    const turn = Math.atan2(lean.z, lean.x) + 0.5;
    for (let b = 0; b < boughs; b++) {
      const u = b / (boughs - 1);
      const start = trunk.getPoint(0.5 + u * 0.49);
      const ang = turn + b * 2.4 + (rng() - 0.5) * 0.4;
      const len = (2.55 - u * 1.15 + rng() * 0.35) * scale;
      const rise = (0.55 + u * 1.15 + rng() * 0.7) * scale;
      const r0 = T.MathUtils.lerp(0.17, 0.13, u) * scale;
      const bough = addBough(rng, start, ang, len, rise, r0, 0.045 * scale, 7, 6, paint);
      const tip = bough.getPoint(1);
      cloud(tip.clone().add(new T.Vector3(0, 0.2 * scale, 0)), 0.92 + rng() * 0.2);

      // Fills the dome between this bough and the next one up
      cloud(bough.getPoint(0.55 + rng() * 0.2).add(new T.Vector3(0, (0.5 + rng() * 0.45) * scale, 0)), 0.72 + rng() * 0.3);

      for (let f = 0; f < 3; f++) {
        const from = bough.getPoint(0.36 + f * 0.2);
        const fa = ang + (f % 2 === 0 ? 1 : -1) * (0.7 + rng() * 0.5);
        const fork = addBough(rng, from, fa, len * (0.58 - f * 0.08), (0.15 + rng() * 1.0) * scale, 0.07 * scale, 0.025 * scale, 4, 4, paint);
        const end = fork.getPoint(1);
        cloud(end.clone().add(new T.Vector3(0, 0.16 * scale, 0)), 0.68 + rng() * 0.22);
        if (nearWater && b < 4 && f < 2) {
          place(blossomSprays, end.clone().add(new T.Vector3(0, -0.28 * scale, 0)), 0.95 * scale, (0.9 + rng() * 0.45) * scale, rng() * TAU, tint(end.y));
        }
      }
    }
    // Crown: closes the top of the dome over the leader
    const head = trunk.getPoint(1);
    cloud(head.clone().add(new T.Vector3((rng() - 0.5) * 0.6, 2.05, (rng() - 0.5) * 0.6).multiplyScalar(scale)), 1.0);
    cloud(head.clone().add(new T.Vector3((rng() - 0.5) * 1.6, 1.25, (rng() - 0.5) * 1.6).multiplyScalar(scale)), 1.08);
    return true;
  }

  /** Korean red pine (sonamu): winding red-brown trunk carrying flat, separate needle pads. */
  function addPineTree(x, z, scale = 1.0, options = {}) {
    if (!registerPlacement(x, z, 0.72 * scale + 0.35, 'evergreen', options)) return false;
    colliders.push({ x, z, r: 0.3 * scale * 1.4 });

    const rng = createRng(Math.abs(Math.round(x * 173 + z * 619)) + 29);
    const y = getGroundHeight(x, z) - 0.06;
    const base = new T.Vector3(x, y, z);
    const H = (5.7 + rng() * 1.3) * scale;
    const paint = barkPaint('#a07f70', '#b98068', y, H * 0.7, scale);

    const dir = rng() * TAU;
    const sway = 0.62 * scale;
    const at = (k, a, d) => new T.Vector3(x + Math.cos(dir + a) * d * sway, y + H * k, z + Math.sin(dir + a) * d * sway);
    const trunkPts = [at(-0.03, 0, 0), at(0.16, 0, 0.45), at(0.33, 0.5, 1.0), at(0.5, 2.7, 0.55), at(0.68, 3.3, 0.95), at(0.84, 5.4, 0.3), at(0.97, 0.4, 0.25)];
    const rB = 0.33 * scale;
    const twist = rng() * TAU;
    barkGeos.push(
      createBarkTube(trunkPts, 18, 8, (t, th) => {
        const flare = Math.exp(-t * 13);
        return T.MathUtils.lerp(rB, 0.07 * scale, Math.pow(t, 0.9)) * (1 + flare * 0.55 + Math.sin(th * 4 + twist + t * 5) * (0.06 + flare * 0.2));
      }, paint)
    );
    const trunk = new T.CatmullRomCurve3(trunkPts, false, 'centripetal');
    addRoots(rng, base, trunk, 5, rB, scale, paint);

    const pad = (pos, r) => {
      const j = 0.9 + rng() * 0.18;
      place(pinePads, pos, r * scale, r * scale * (0.95 + rng() * 0.2), rng() * TAU, new T.Color(j * (0.96 + rng() * 0.1), j, j * 0.98));
    };
    const tiers = 6;
    for (let i = 0; i < tiers; i++) {
      const u = i / (tiers - 1);
      const start = trunk.getPoint(0.4 + u * 0.5);
      const ang = dir + 1.2 + i * 2.55 + (rng() - 0.5) * 0.5;
      const len = (1.95 - u * 0.95 + rng() * 0.3) * scale;
      const bough = addBough(rng, start, ang, len, (0.12 + rng() * 0.2) * scale, 0.095 * scale, 0.035 * scale, 5, 5, paint);
      const tip = bough.getPoint(0.92);
      const r = 1.18 - u * 0.3;
      pad(tip.clone().add(new T.Vector3(0, 0.2 * scale, 0)), r);
      const inner = bough.getPoint(0.55);
      const off = ang + (rng() < 0.5 ? 1.35 : -1.35);
      pad(inner.add(new T.Vector3(Math.cos(off) * 0.55, 0.26, Math.sin(off) * 0.55).multiplyScalar(scale)), r * 0.72);
    }
    const head = trunk.getPoint(1);
    pad(head.clone().add(new T.Vector3(0, 0.12 * scale, 0)), 1.12);
    pad(head.clone().add(new T.Vector3(0.12 * scale, 0.5 * scale, 0)), 0.78);
    return true;
  }

  // ============================================================================
  // CURATED HERO TREES (every entry passes canPlace; a blocked one would silently not appear)
  // ============================================================================
  // Left foreground & mid-left sakura canopies framing the tea house + lush center-back blossom bank
  const BANK = { allowBankEdge: true, minPondMargin: 0.5, minPathMargin: 0.25 };
  const heroSakuras = [
    [-20.6, 10, 1.12, 1.6, -0.4, BANK],
    [-19.2, 2, 1.32, 1.8, -0.3, BANK],
    [-14.5, -4.9, 0.9, 1.5, -0.2, BANK],
    // Center-back continuous billowy cherry blossom ridge framing the distant mountain
    [-7.2, -13.4, 1.22, 0.5, 0.7],
    [-3, -14.1, 1.28, 0.2, 0.8, BANK],
    [1.2, -14, 1.24, 0.0, 0.7, BANK],
    [-11.3, -14.2, 1.12, 0.6, 0.5, BANK],
    [-6, -23.4, 1.28, 0.3, 0.4, BANK],
    [8.3, -24.6, 1.12, -0.4, 0.4, BANK],
    [17, -18.6, 1.22, -0.6, 0.5, BANK],
    // Right foreground & mid-right sakura canopies arching over the right bank & jeongja
    [14.4, 14.7, 1.12, -1.9, -0.4, BANK],
    [16, 0.2, 1.30, -1.8, -0.3, BANK],
    [20.4, -10.7, 1.24, -1.3, 0.2, BANK],
    [8.6, 20.3, 1.22, -1.6, -0.5, BANK],
    // Outer soft enclosure trees
    [-24.2, -12.2, 1.18, 0.8, 0.2, BANK],
    [19, 1.7, 1.12, -0.8, 0.1, BANK],
    [-14.6, 19.2, 1.16, 1.1, -0.6, BANK],
    // Moon Island cherry blossom & Expanded North-West Blossom Promenade + 10x Swan Lake Archipelago trees!
    [40.7, -6.8, 0.88, 0.2, 0.1, { ignoreKeepOutKinds: ['island'], allowBankEdge: true, minPondMargin: 0.25 }],
    [27.7, 16, 1.18, -0.3, -0.5, { allowBankEdge: true, minPondMargin: 0.55 }],
    // Dedicated hero cherry blossom trees arching directly over The Red Panda Corner (-32.8, -33.8)!
    [-36.3, -37.5, 1.38, 2.4, 2.2, { allowBankEdge: true, minPondMargin: 0.5 }],
    [-30, -37.9, 1.24, -1.6, 1.9, { allowBankEdge: true, minPondMargin: 0.5 }],
    // Framing sakura trees along the expanded North-West Blossom Promenade
    [-25.2, -31.8, 1.24, 0.5, 0.4],
    [-19.8, -42.5, 1.28, 0.3, 0.8],
    [-7.4, -43.0, 1.26, -0.2, 0.7],
    [5.5, -43.8, 1.30, -0.4, 0.7, BANK],
    [16.8, -38.4, 1.24, -0.6, 0.5],
    [-38.8, -27.2, 1.22, 0.8, 0.2],
    [-39.2, -16.2, 1.18, 0.7, -0.2],
    // Swan Lake Archipelago Islands — Blossom Islet, Wishing Rock, Waterfall Bluff shoulders & distant shoreline!
    [66.2, -8.8, 1.28, 0.8, -0.6, { allowBankEdge: true, minPondMargin: 0.35 }],
    [71.0, -13.2, 1.16, -0.7, 0.5, { allowBankEdge: true, minPondMargin: 0.35 }],
    [68.4, -5.8, 1.02, 0.2, 0.9, { allowBankEdge: true, minPondMargin: 0.35 }],
    [56.8, -51.4, 1.15, 0.6, 0.4, { allowBankEdge: true, minPondMargin: 0.35 }],
    [131.5, -55.8, 1.15, -0.6, 0.4, { allowBankEdge: true, minPondMargin: 0.35 }],
    [124.2, -58.2, 1.08, 0.4, 0.4, { allowBankEdge: true, minPondMargin: 0.35 }],
    [25.2, -36.5, 1.18, 0.5, 0.3, { allowBankEdge: true, minPondMargin: 0.55 }],
    [94.0, 19.2, 1.24, -0.4, -0.6, { allowBankEdge: true, minPondMargin: 0.55 }],
    [138.0, -18.0, 1.26, -0.7, 0.2, { allowBankEdge: true, minPondMargin: 0.55 }],
    [102.0, -76.0, 1.22, -0.3, 0.7, { allowBankEdge: true, minPondMargin: 0.55 }]
  ];
  heroSakuras.forEach(([x, z, sc, lx, lz, options]) => addSakuraTree(x, z, sc, lx, lz, options));

  // Korean red pines (sonamu) tucked behind the tea house and outer sides (leaving mountain vista open!)
  const heroEvergreens = [
    [-11.8, -10.4, 1.12],
    [-9.8, -12.8, 1.18],
    [-16.4, -17.8, 1.22],
    [-19.8, 6.2, 1.24],
    [-20.2, -4.4, 1.20],
    [41.45, -0.45, 0.90, { ignoreKeepOutKinds: ['island'], allowBankEdge: true, minPondMargin: 0.25 }],
    [23.2, 15.2, 1.18, { allowBankEdge: true, minPondMargin: 0.55 }],
    // Expanded North-West Garden & 10x Swan Lake Archipelago evergreens (safely on dry land!)
    [-41.5, -34.5, 1.28],
    [-28.2, -43.8, 1.26],
    [-14.5, -45.2, 1.24],
    [12.5, -43.5, 1.24],
    [23.8, -31.0, 1.22],
    [60.2, -53.8, 1.06, { allowBankEdge: true, minPondMargin: 0.35 }],
    [132.0, -51.8, 1.18, { allowBankEdge: true, minPondMargin: 0.35 }],
    [127.8, -58.4, 1.16, { allowBankEdge: true, minPondMargin: 0.35 }],
    [10.8, -10.2, 1.04],
    [15.2, -16.8, 1.22],
    [19.8, -9.2, 1.24],
    [19.6, 5.2, 1.18],
    [-11.4, -23.5, 1.26],
    [11.4, -23.5, 1.26]
  ];
  heroEvergreens.forEach(([x, z, sc, options]) => addPineTree(x, z, sc, options));

  // Outer ring. These were scattered at random once; the spots that passed the layout check are
  // written out so that changing how a tree looks can never move one.
  const ringSakuras = [
    [12.107721902472361, 17.84640978611896, 1.1130383],
    [-23.70850638992446, 3.856979078985159, 0.9974688],
    [22.234824526252247, -15.103934803306577, 1.1771456],
    [0.8911830670718026, -28.656884463545616, 1.1262908, 0, 0.5],
    [6.805721761276243, -28.304886198668004, 1.2113493, 0, 0.5]
  ];
  ringSakuras.forEach(([x, z, sc, lx, lz]) => {
    const inward = Math.atan2((z + 3) / 1.05, x);
    addSakuraTree(x, z, sc, lx ?? -Math.cos(inward) * 0.6, lz ?? -Math.sin(inward) * 0.6);
  });
  const ringPines = [
    [18.17836704884709, 15.680242097783271, 1.2173673],
    [-24.720891158449025, -2.9425678852343125, 1.1842896],
    [-16.74761376999574, -21.499017123347503, 1.2742499]
  ];
  ringPines.forEach(([x, z, sc]) => addPineTree(x, z, sc));

  // ============================================================================
  // One mesh for all bark, one instanced mesh per kind of foliage
  // ============================================================================
  const bark = new T.Mesh(mergeGeometries(barkGeos, false), materials.treeBarkMat);
  barkGeos.forEach((g) => g.dispose());
  bark.castShadow = true;
  bark.receiveShadow = true;
  scene.add(bark);

  function addInstances(geometry, material, list, castShadow) {
    if (!list.length) return null;
    const inst = new T.InstancedMesh(geometry, material, list.length);
    list.forEach((it, i) => {
      inst.setMatrixAt(i, it.matrix);
      inst.setColorAt(i, it.color);
    });
    inst.castShadow = castShadow;
    if (castShadow) inst.customDepthMaterial = createFoliageDepthMaterial(material.map, material.alphaTest);
    scene.add(inst);
    return inst;
  }

  const shapeRng = createRng(708);
  const blossomInst = addInstances(
    createPuffGeometry({
      rng: shapeRng,
      cards: 34,
      cardSize: 0.44,
      flat: 0.84,
      minY: -0.7,
      lobeDepth: 0.24,
      shellJitter: 0.34,
      coreScale: 0.6,
      ramp: blossomRamp,
      coreColor: new T.Color('#c985ad'),
      tiles: CLUSTER_TILES,
      coreUv: OPAQUE_UV
    }),
    materials.sakuraCanopyMat,
    blossomPuffs,
    true
  );
  addInstances(createSprayGeometry({ rng: shapeRng, strands: 5, tile: STRAND_TILE, ramp: blossomRamp }), materials.sakuraCanopyMat, blossomSprays, false);
  const pineInst = addInstances(
    createPuffGeometry({
      rng: shapeRng,
      cards: 44,
      cardSize: 0.36,
      flat: 0.36,
      lobes: 6,
      lobeDepth: 0.22,
      minY: -0.55,
      roll: 0.45,
      upBias: 0.7,
      ramp: pineRamp,
      coreColor: new T.Color('#2f5a40'),
      coreScale: 0.78,
      tiles: CLUSTER_TILES,
      coreUv: OPAQUE_UV
    }),
    materials.pineCanopyMat,
    pinePads,
    true
  );

  return { colliders, blossomInst, everInst: pineInst };
}
