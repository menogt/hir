// ============================================================================
// CO-OP PUZZLES — Twin Stones (stand on both at once) & Paired Lanterns (light both halves together)
// Puzzles reset every day so "Solve a co-op puzzle" stays a fun daily.
// ============================================================================
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cataclysmUniforms } from '../art/materials.js';

const KEY = 'hir_garden_coop_v1';
const LIGHT_WINDOW = 6; // seconds both halves of a pair must be lit within

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function stoneLanternGeometry() {
  const base = new T.CylinderGeometry(0.26, 0.32, 0.18, 8).translate(0, 0.09, 0);
  const post = new T.CylinderGeometry(0.1, 0.13, 0.55, 8).translate(0, 0.45, 0);
  const shelf = new T.CylinderGeometry(0.26, 0.22, 0.08, 8).translate(0, 0.76, 0);
  const box = new T.BoxGeometry(0.34, 0.3, 0.34).translate(0, 0.95, 0);
  const roof = new T.ConeGeometry(0.36, 0.24, 8).translate(0, 1.22, 0);
  const tip = new T.SphereGeometry(0.05, 8, 6).translate(0, 1.36, 0);
  const parts = [base, post, shelf, box, roof, tip].map((g) => {
    const q = g.toNonIndexed();
    q.deleteAttribute('uv');
    return q;
  });
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}

/**
 * ctx: { scene, fx, lib, getGround(x,z), findFree(x,z,r), getPlayers(): [{id,x,y,z,local}], isAuthority(), isCoop(),
 *        onSolved(kind, info, local), net: { send(type,p) }, toast(text) }
 */
export function createCoop(ctx) {
  const { scene, fx } = ctx;
  let saved = { date: today(), stones: false, pairs: [false, false, false] };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && raw.date === today()) saved = raw;
  } catch {
    // fresh
  }
  const persist = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      // ignore
    }
  };

  // ---------------------------------------------------------------- Twin Stones (west meadow)
  const sA = ctx.findFree(-17.5, -9.5, 1.3);
  const sB = ctx.findFree(-12.0, -14.5, 1.3);
  const stones = [sA, sB].map((p) => ({ ...p, y: ctx.getGround(p.x, p.z), pressed: false, by: null }));
  const discGeo = new T.CylinderGeometry(0.95, 1.05, 0.16, 24);
  const discs = new T.InstancedMesh(discGeo, ctx.lib.materials.stoneMat, 2);
  const runeMat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false });
  const runeGeo = new T.RingGeometry(0.55, 0.72, 6);
  runeGeo.rotateX(-Math.PI / 2);
  const runes = new T.InstancedMesh(runeGeo, runeMat, 2);
  const d = new T.Object3D();
  stones.forEach((s, i) => {
    d.position.set(s.x, s.y + 0.06, s.z);
    d.rotation.set(0, 0, 0);
    d.updateMatrix();
    discs.setMatrixAt(i, d.matrix);
    d.position.y = s.y + 0.16;
    d.updateMatrix();
    runes.setMatrixAt(i, d.matrix);
    runes.setColorAt(i, new T.Color('#7fd6ff'));
  });
  discs.receiveShadow = true;
  scene.add(discs, runes);
  let stonesHold = 0;

  // reward chest that pops out between the stones
  const chest = new T.Group();
  const chestMat = new T.MeshStandardMaterial({ color: '#8a5a3c', roughness: 0.6 });
  const trimMat = new T.MeshStandardMaterial({ color: '#f0c470', metalness: 0.85, roughness: 0.3, emissive: new T.Color('#5a3a10'), emissiveIntensity: 0.4 });
  const chestBody = new T.Mesh(new T.BoxGeometry(0.7, 0.42, 0.46), chestMat);
  chestBody.position.y = 0.21;
  const lid = new T.Mesh(new T.CylinderGeometry(0.23, 0.23, 0.7, 12, 1, false, 0, Math.PI), chestMat);
  lid.rotation.z = Math.PI / 2;
  lid.position.y = 0.42;
  const trim = new T.Mesh(new T.BoxGeometry(0.74, 0.07, 0.5), trimMat);
  trim.position.y = 0.42;
  chest.add(chestBody, lid, trim);
  const chestSpot = ctx.findFree((sA.x + sB.x) / 2, (sA.z + sB.z) / 2, 0.9);
  chest.position.set(chestSpot.x, ctx.getGround(chestSpot.x, chestSpot.z), chestSpot.z);
  chest.visible = false;
  scene.add(chest);

  // ---------------------------------------------------------------- Paired Lanterns (north lawns)
  const pairSeeds = [
    [
      [-14, -21],
      [-10, -23.5]
    ],
    [
      [10, -23.5],
      [14, -21]
    ],
    [
      [15.5, 9],
      [23.6, 12.6] // east of the Winter Festival tree plaza
    ]
  ];
  const lanterns = [];
  pairSeeds.forEach((pair, pi) =>
    pair.forEach(([x, z], side) => {
      const p = ctx.findFree(x, z, 0.8);
      lanterns.push({ pair: pi, side, x: p.x, z: p.z, y: ctx.getGround(p.x, p.z), litAt: -99, litBy: null });
    })
  );
  const lanternBodies = new T.InstancedMesh(stoneLanternGeometry(), ctx.lib.materials.stoneMat, lanterns.length);
  const coreMat = new T.MeshBasicMaterial({ color: '#ffffff' });
  const cores = new T.InstancedMesh(new T.BoxGeometry(0.22, 0.2, 0.36).translate(0, 0.95, 0), coreMat, lanterns.length);
  lanterns.forEach((l, i) => {
    d.position.set(l.x, l.y, l.z);
    d.rotation.set(0, i * 0.7, 0);
    d.updateMatrix();
    lanternBodies.setMatrixAt(i, d.matrix);
    cores.setMatrixAt(i, d.matrix);
    cores.setColorAt(i, new T.Color('#3a3346'));
  });
  lanternBodies.castShadow = true;
  scene.add(lanternBodies, cores);

  const unlit = new T.Color('#3a3346');
  const litCol = new T.Color('#ffd27a');
  const doneCol = new T.Color('#ffb3d6');
  const tmp = new T.Color();

  function solvePair(pi, local) {
    if (saved.pairs[pi]) return;
    saved.pairs[pi] = true;
    persist();
    const [a, b] = lanterns.filter((l) => l.pair === pi);
    fx.burst((a.x + b.x) / 2, a.y + 1.4, (a.z + b.z) / 2, { count: 60, colors: ['#ffd27a', '#ffb3d6', '#fff4d6'], speed: 3.6, up: 3, life: 1.3, size: 0.3 });
    ctx.onSolved('lanternPair', { pair: pi, all: saved.pairs.every(Boolean) }, local);
  }

  function solveStones(local) {
    if (saved.stones) return;
    saved.stones = true;
    persist();
    chest.visible = true;
    chest.scale.setScalar(0.01);
    fx.burst(chest.position.x, chest.position.y + 0.6, chest.position.z, { count: 80, colors: ['#fff1b8', '#7fd6ff', '#ffb3d6'], speed: 4, up: 3.5, life: 1.4, size: 0.3 });
    ctx.onSolved('stones', {}, local);
  }

  if (saved.stones) chest.visible = true;

  return {
    stones,
    lanterns,
    get solved() {
      return saved;
    },
    /** E near a puzzle lantern. Returns true if it handled the press. */
    tryInteract(px, pz, myId, t) {
      const l = lanterns.find((q) => Math.hypot(q.x - px, q.z - pz) < 1.6);
      if (!l) return false;
      if (saved.pairs[l.pair]) {
        ctx.toast('✦ This pair is already glowing for today');
        return true;
      }
      this.lightLantern(lanterns.indexOf(l), myId, t, true);
      ctx.net.send('lanternLit', { i: lanterns.indexOf(l) });
      return true;
    },
    nearLantern(px, pz) {
      if (cataclysmUniforms.uCataclysm.value > 0.15) return false;
      return lanterns.some((q) => Math.hypot(q.x - px, q.z - pz) < 1.6);
    },
    lightLantern(i, by, t, local) {
      const l = lanterns[i];
      if (!l) return;
      l.litAt = t;
      l.litBy = by;
      fx.burst(l.x, l.y + 1, l.z, { count: 20, colors: ['#ffd27a', '#fff4d6'], speed: 1.6, up: 1.4, life: 0.8, size: 0.22 });
      const other = lanterns.find((q) => q.pair === l.pair && q !== l);
      if (other && t - other.litAt < LIGHT_WINDOW && other.litBy && other.litBy !== by) {
        solvePair(l.pair, local);
      } else if (local) {
        ctx.toast(ctx.isCoop() ? '🏮 Lit! Your partner must light the other lantern of this pair soon' : '🏮 Lit — its twin needs a second pair of hands (play together!)');
      }
    },
    remoteSolved(kind, info) {
      if (kind === 'stones') solveStones(false);
      if (kind === 'lanternPair') solvePair(info.pair, false);
    },
    update(dt, t) {
      if (cataclysmUniforms.uCataclysm.value > 0.15) {
        runes.visible = false;
        cores.visible = false;
        chest.visible = false;
        return;
      }
      runes.visible = true;
      cores.visible = true;
      // Twin stones: authority decides when two different players hold both stones
      const players = ctx.getPlayers();
      stones.forEach((s) => {
        const on = players.find((p) => Math.hypot(p.x - s.x, p.z - s.z) < 1.0 && Math.abs(p.y - s.y) < 0.8);
        s.pressed = !!on;
        s.by = on ? on.id : null;
      });
      const bothHeld = stones[0].pressed && stones[1].pressed && stones[0].by !== stones[1].by;
      stonesHold = bothHeld ? stonesHold + dt : 0;
      if (!saved.stones && stonesHold > 0.7 && ctx.isAuthority()) {
        solveStones(true);
        ctx.net.send('solved', { kind: 'stones' });
      }
      stones.forEach((s, i) => {
        tmp.set(saved.stones ? '#ffd27a' : s.pressed ? '#ffb3d6' : '#7fd6ff');
        tmp.multiplyScalar(0.75 + Math.sin(t * 3 + i) * 0.25);
        runes.setColorAt(i, tmp);
      });
      runes.instanceColor.needsUpdate = true;

      lanterns.forEach((l, i) => {
        if (saved.pairs[l.pair]) tmp.copy(doneCol).lerp(litCol, 0.5 + Math.sin(t * 2 + i) * 0.5);
        else if (t - l.litAt < LIGHT_WINDOW) tmp.copy(litCol).multiplyScalar(0.6 + 0.4 * (1 - (t - l.litAt) / LIGHT_WINDOW));
        else tmp.copy(unlit);
        cores.setColorAt(i, tmp);
      });
      cores.instanceColor.needsUpdate = true;

      if (chest.visible && chest.scale.x < 1) chest.scale.setScalar(Math.min(1, chest.scale.x + dt * 2.5));
      if (chest.visible) chest.rotation.y = Math.sin(t * 0.8) * 0.15;
    },
    objects: [discs, runes, chest, lanternBodies, cores]
  };
}
