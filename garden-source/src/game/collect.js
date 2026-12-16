// ============================================================================
// COLLECTIBLES — Blossom Motes (daily), Frost Crystals (sky, need updrafts), Lost Letters
// Positions are deterministic (seeded + layout-validated) so both players share the same items.
// ============================================================================
import * as T from 'three';
import { cataclysmUniforms } from '../art/materials.js';

export const LETTER_NOTES = [
  'Some days the garden is quiet, but it always keeps a light on for you.',
  'The koi swim a little faster whenever you walk by. I checked.',
  'Every blossom here was planted for a small, good moment.',
  'If you are reading this, you climbed, glided or wandered far. Proud of you.',
  'Two lanterns are brighter than one. That is the whole secret of this place.'
];

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function blossomGeometry() {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const p = new T.SphereGeometry(0.075, 8, 6);
    p.scale(1, 0.4, 0.62);
    p.translate(0.075, 0, 0);
    p.rotateY(a);
    parts.push(p);
  }
  const c = new T.SphereGeometry(0.045, 8, 6);
  parts.push(c);
  // merge (same attributes)
  const geo = new T.BufferGeometry();
  const all = parts.map((g) => g.toNonIndexed());
  let n = 0;
  all.forEach((g) => (n += g.attributes.position.count));
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  let o = 0;
  all.forEach((g, gi) => {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    const cc = gi === 5 ? [1, 0.86, 0.45] : [1, 0.72, 0.85];
    for (let k = 0; k < g.attributes.position.count; k++) col.set(cc, (o + k) * 3);
    o += g.attributes.position.count;
  });
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.BufferAttribute(nor, 3));
  geo.setAttribute('color', new T.BufferAttribute(col, 3));
  return geo;
}

/**
 * ctx: { scene, fx, getGround(x,z), isFree(x,z), updrafts:[{x,z,height,y}], getState(): {motes:Set,crystals:Set,letters:Set},
 *        onCollect(kind, id, local) }
 */
export function createCollectibles(ctx) {
  const { scene, fx } = ctx;
  const rng = seeded(20261205);
  const items = { mote: [], crystal: [], letter: [] };

  // --- motes: scattered over the walkable garden
  let guard = 0;
  while (items.mote.length < 36 && guard++ < 4000) {
    const x = -22 + rng() * 44;
    const z = -26 + rng() * 48;
    if (!ctx.isFree(x, z)) continue;
    if (items.mote.some((m) => Math.hypot(m.x - x, m.z - z) < 3.2)) continue;
    items.mote.push({ id: items.mote.length, x, z, y: ctx.getGround(x, z) + 0.75 });
  }
  // --- crystals: hanging in the air above the updrafts' reach + a few on the gliding lines between them
  const ups = ctx.updrafts;
  ups.forEach((u, i) => {
    items.crystal.push({ id: items.crystal.length, x: u.x, z: u.z, y: u.y + u.height + 0.6 });
    const a = i * 2.1 + 0.7;
    const x = u.x + Math.cos(a) * 5.5;
    const z = u.z + Math.sin(a) * 5.5;
    items.crystal.push({ id: items.crystal.length, x, z, y: ctx.getGround(x, z) + 4.2 });
  });
  while (items.crystal.length < 8 && guard++ < 6000) {
    const x = -18 + rng() * 36;
    const z = -22 + rng() * 40;
    if (!ctx.isFree(x, z)) continue;
    items.crystal.push({ id: items.crystal.length, x, z, y: ctx.getGround(x, z) + 2.3 });
  }
  // --- letters: tucked into far corners
  const letterSeeds = [
    [-21, 19],
    [21, 18],
    [-21, -24],
    [21, -24],
    [0, 21]
  ];
  letterSeeds.forEach(([sx, sz]) => {
    let best = null;
    for (let k = 0; k < 200 && !best; k++) {
      const x = sx + (rng() - 0.5) * k * 0.08;
      const z = sz + (rng() - 0.5) * k * 0.08;
      if (ctx.isFree(x, z)) best = { x, z };
    }
    if (best) items.letter.push({ id: items.letter.length, x: best.x, z: best.z, y: ctx.getGround(best.x, best.z) + 0.55 });
  });

  // ---------------------------------------------------------------- meshes
  const moteMesh = new T.InstancedMesh(
    blossomGeometry(),
    new T.MeshStandardMaterial({ vertexColors: true, emissive: new T.Color('#ff7fb0'), emissiveIntensity: 0.9, roughness: 0.5 }),
    items.mote.length
  );
  const crystalGeo = new T.OctahedronGeometry(0.22, 0);
  crystalGeo.scale(0.7, 1.5, 0.7);
  const crystalMesh = new T.InstancedMesh(
    crystalGeo,
    new T.MeshStandardMaterial({ color: '#bfe8ff', emissive: new T.Color('#6fc8ff'), emissiveIntensity: 1.1, roughness: 0.15, metalness: 0.1, flatShading: true }),
    items.crystal.length
  );
  const envGeo = new T.BoxGeometry(0.34, 0.03, 0.24);
  const letterMesh = new T.InstancedMesh(
    envGeo,
    new T.MeshStandardMaterial({ color: '#fff4e0', emissive: new T.Color('#ffcf7a'), emissiveIntensity: 0.65, roughness: 0.6 }),
    items.letter.length
  );
  [moteMesh, crystalMesh, letterMesh].forEach((m) => (m.frustumCulled = false));
  scene.add(moteMesh, crystalMesh, letterMesh);
  const dummy = new T.Object3D();

  const collected = { mote: new Set(), crystal: new Set(), letter: new Set() };
  function syncFromState() {
    const st = ctx.getState();
    collected.mote = new Set(st.motes);
    collected.crystal = new Set(st.crystals);
    collected.letter = new Set(st.letters);
  }
  syncFromState();

  function pickup(kind, id, local) {
    if (collected[kind].has(id)) return;
    collected[kind].add(id);
    const it = items[kind][id];
    if (it) {
      const colors = kind === 'mote' ? ['#ffc2dc', '#ff8fbd', '#fff0f6'] : kind === 'crystal' ? ['#bfe8ff', '#ffffff', '#8fd3ff'] : ['#fff1c4', '#ffd27a'];
      fx.burst(it.x, it.y, it.z, { count: kind === 'mote' ? 16 : 36, colors, speed: 2.2, up: 1.8, life: 0.8, size: 0.22 });
    }
    ctx.onCollect(kind, id, local);
  }

  function draw(mesh, list, kind, t, spin, bob) {
    list.forEach((it, i) => {
      const gone = collected[kind].has(it.id);
      dummy.position.set(it.x, gone ? -500 : it.y + Math.sin(t * 2 + i) * bob, it.z);
      dummy.rotation.set(kind === 'letter' ? 0.25 * Math.sin(t + i) : 0, t * spin + i, 0);
      dummy.scale.setScalar(gone ? 0.001 : 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  return {
    items,
    collected,
    syncFromState,
    remotePickup(kind, id) {
      pickup(kind, id, false);
    },
    counts() {
      return {
        motes: [items.mote.length - collected.mote.size, items.mote.length],
        crystals: [collected.crystal.size, items.crystal.length],
        letters: [collected.letter.size, items.letter.length]
      };
    },
    update(dt, t, px, py, pz) {
      if (cataclysmUniforms.uCataclysm.value > 0.15) {
        moteMesh.visible = false;
        crystalMesh.visible = false;
        letterMesh.visible = false;
        return;
      }
      moteMesh.visible = true;
      crystalMesh.visible = true;
      letterMesh.visible = true;
      for (const kind of ['mote', 'crystal', 'letter']) {
        for (const it of items[kind]) {
          if (collected[kind].has(it.id)) continue;
          const dy = it.y - (py + 0.8);
          if (Math.hypot(it.x - px, it.z - pz) < (kind === 'crystal' ? 1.2 : 1.0) && Math.abs(dy) < (kind === 'crystal' ? 1.4 : 1.3)) {
            pickup(kind, it.id, true);
          }
        }
      }
      draw(moteMesh, items.mote, 'mote', t, 1.2, 0.12);
      draw(crystalMesh, items.crystal, 'crystal', t, 0.9, 0.18);
      draw(letterMesh, items.letter, 'letter', t, 0.4, 0.08);
    }
  };
}
