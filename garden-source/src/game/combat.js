// ============================================================================
// CUTE LIGHT COMBAT — mischievous Snow Sprites, two character kits, co-op reactions
//  Her kit (bloom):  click/X Petal Flick · Q Petal Gust (cone push) · R Blossom Storm (swirl)
//  His kit (glow):   click/X Spark Flick · Q Lantern Spark (exploding orb) · R Starfall
//  Reaction: bloom + glow on the same sprite within 3 s → FIREFLY BLOOM (bonus burst)
// The host (or a solo player) simulates sprites; the guest renders the host's snapshot
// and sends damage requests.
// ============================================================================
import * as T from 'three';
import { cataclysmUniforms } from '../art/materials.js';

export const KITS = {
  girl: {
    element: 'bloom',
    colors: ['#ffc2dc', '#ff8fbd', '#fff0f6'],
    basic: { name: 'Petal Flick', cd: 0.45, dmg: 1 },
    skill: { key: 'Q', name: 'Petal Gust', cd: 5, dmg: 2 },
    burst: { key: 'R', name: 'Blossom Storm', cd: 15, dmg: 4 }
  },
  boy: {
    element: 'glow',
    colors: ['#ffd27a', '#ffb347', '#fff4d6'],
    basic: { name: 'Spark Flick', cd: 0.45, dmg: 1 },
    skill: { key: 'Q', name: 'Lantern Spark', cd: 4.5, dmg: 3 },
    burst: { key: 'R', name: 'Starfall', cd: 15, dmg: 2 }
  }
};

const SPRITE_HP = 5;
const MAX_SPRITES = 14;

function buildSpriteMeshes(scene) {
  // Fluffy snowball body with a little frosty topknot
  const body = new T.IcosahedronGeometry(0.34, 3);
  {
    const p = body.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const fluff = 1 + Math.sin(x * 22 + y * 9) * Math.cos(z * 19 - y * 7) * 0.05;
      p.setXYZ(i, x * fluff, y * 0.88 * fluff, z * fluff);
    }
    body.computeVertexNormals();
  }
  const bodyMat = new T.MeshStandardMaterial({
    color: '#f4f8ff',
    roughness: 0.85,
    emissive: new T.Color('#9fc4ff'),
    emissiveIntensity: 0.22
  });
  const bodies = new T.InstancedMesh(body, bodyMat, MAX_SPRITES);
  bodies.count = 0;
  bodies.castShadow = true;

  // Two shiny dark eyes + a tiny blush mouth, merged into one "face" geometry
  const eye = new T.SphereGeometry(0.052, 10, 8);
  const eyeL = eye.clone().translate(-0.1, 0.06, 0.29);
  const eyeR = eye.clone().translate(0.1, 0.06, 0.29);
  const mouth = new T.TorusGeometry(0.035, 0.012, 5, 10, Math.PI);
  mouth.rotateZ(Math.PI);
  mouth.translate(0, -0.04, 0.315);
  const faceGeo = new T.BufferGeometry();
  {
    const parts = [eyeL, eyeR, mouth].map((g) => (g.index ? g.toNonIndexed() : g));
    let n = 0;
    parts.forEach((g) => (n += g.attributes.position.count));
    const pos = new Float32Array(n * 3);
    const nor = new Float32Array(n * 3);
    let o = 0;
    parts.forEach((g) => {
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      o += g.attributes.position.count;
    });
    faceGeo.setAttribute('position', new T.BufferAttribute(pos, 3));
    faceGeo.setAttribute('normal', new T.BufferAttribute(nor, 3));
  }
  const faces = new T.InstancedMesh(faceGeo, new T.MeshBasicMaterial({ color: '#2a2440' }), MAX_SPRITES);
  faces.count = 0;

  // frosty topknot crystal
  const knot = new T.OctahedronGeometry(0.09, 0);
  knot.scale(0.7, 1.4, 0.7);
  knot.translate(0, 0.36, 0);
  const knots = new T.InstancedMesh(
    knot,
    new T.MeshStandardMaterial({ color: '#bfe3ff', emissive: new T.Color('#7fc4ff'), emissiveIntensity: 0.6, roughness: 0.3 }),
    MAX_SPRITES
  );
  knots.count = 0;
  // instances move every frame; a bounding sphere computed while empty would cull them forever
  [bodies, faces, knots].forEach((m) => (m.frustumCulled = false));
  scene.add(bodies, faces, knots);
  return { bodies, faces, knots };
}

/**
 * ctx: { scene, fx, getGround(x,z), patches: [{x,z,r}], getPlayers(): [{id,x,y,z,local}],
 *        onLocalHit(dirX,dirZ), onRemoteHit(id,dirX,dirZ), onKill(sprite, byLocal), onReaction(x,y,z, byLocal),
 *        net: { isGuest(), sendDamage(id,dmg,el), sendFx(fx) } }
 */
export function createCombat(ctx) {
  const { fx } = ctx;
  const meshes = buildSpriteMeshes(ctx.scene);
  const sprites = []; // {id,x,y,z,vx,vz,hp,state,timer,target,mark,flash,patch,tx,tz}
  let nextId = 1;
  const respawn = ctx.patches.map(() => 0);
  const dummy = new T.Object3D();
  const flashCol = new T.Color();
  const white = new T.Color('#ffffff');
  const markBloomCol = new T.Color('#ffb3d1');
  const markGlowCol = new T.Color('#ffd98a');
  const hitFlashCol = new T.Color('#ff9ec4');
  const bossTintCol = new T.Color('#b8dcff');

  // ------------------------------------------------------------ simulation (host / solo)
  function spawnIn(pi) {
    const p = ctx.patches[pi];
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * p.r * 0.8;
    const x = p.x + Math.cos(a) * r;
    const z = p.z + Math.sin(a) * r;
    const s = { id: nextId++, x, z, y: ctx.getGround(x, z) + 0.45, vx: 0, vz: 0, hp: SPRITE_HP, maxHp: SPRITE_HP, scale: 1, boss: false, trial: false, state: 'wander', timer: 1 + Math.random() * 2, target: null, mark: null, flash: 0, patch: pi, tx: x, tz: z, born: 0.6 };
    sprites.push(s);
    fx.burst(x, s.y, z, { count: 18, colors: ['#ffffff', '#cfe6ff'], speed: 1.6, up: 1.4, life: 0.8, size: 0.2 });
    return s;
  }

  function spawnCustom({ x, z, hp = SPRITE_HP, scale = 1, boss = false, trial = true }) {
    if (sprites.length >= MAX_SPRITES) return null;
    const y = ctx.getGround(x, z) + 0.42 * scale;
    const s = {
      id: nextId++, x, z, y, vx: 0, vz: 0,
      hp, maxHp: hp, scale, boss: !!boss, trial: !!trial,
      state: 'chase', timer: 0.8, target: null, mark: null, flash: 0,
      patch: 0, tx: x, tz: z, born: 0.6, homeX: x, homeZ: z
    };
    sprites.push(s);
    fx.burst(x, y, z, { count: boss ? 55 : 24, colors: boss ? ['#ffd27a', '#9fc4ff', '#ffffff'] : ['#ffffff', '#cfe6ff'], speed: boss ? 3.2 : 1.8, up: 1.8, life: 0.9, size: boss ? 0.3 : 0.22 });
    return s;
  }

  function nearestPlayer(s, maxD) {
    let best = null;
    let bd = maxD;
    for (const pl of ctx.getPlayers()) {
      const d = Math.hypot(pl.x - s.x, pl.z - s.z);
      if (d < bd) {
        bd = d;
        best = pl;
      }
    }
    return best ? { pl: best, d: bd } : null;
  }

  function simulate(dt, t) {
    // keep each patch populated while someone is around
    ctx.patches.forEach((p, pi) => {
      const alive = sprites.filter((s) => s.patch === pi).length;
      const anyone = ctx.getPlayers().some((pl) => Math.hypot(pl.x - p.x, pl.z - p.z) < p.r + 14);
      if (alive < p.max && anyone && sprites.length < MAX_SPRITES) {
        respawn[pi] -= dt;
        if (respawn[pi] <= 0) {
          spawnIn(pi);
          respawn[pi] = alive === 0 ? 0.6 : 6;
        }
      }
    });

    for (const s of sprites) {
      s.timer -= dt;
      s.flash = Math.max(0, s.flash - dt * 3);
      s.born = Math.max(0, s.born - dt);
      if (s.mark && t - s.mark.t > 3) s.mark = null;
      const patch = ctx.patches[s.patch];
      const anchorX = s.trial ? (s.homeX ?? patch.x) : patch.x;
      const anchorZ = s.trial ? (s.homeZ ?? patch.z) : patch.z;
      const leashR = s.trial ? 18 : patch.r + 7;
      const near = nearestPlayer(s, s.trial ? 18 : 8);
      if (s.state === 'wander') {
        if (near) {
          s.state = 'chase';
        } else if (s.timer <= 0) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * (s.trial ? 4.5 : patch.r * 0.8);
          s.tx = anchorX + Math.cos(a) * r;
          s.tz = anchorZ + Math.sin(a) * r;
          s.timer = 2 + Math.random() * 2;
        }
        steer(s, s.tx, s.tz, 0.9, dt);
      } else if (s.state === 'chase') {
        if (!near || Math.hypot(s.x - anchorX, s.z - anchorZ) > leashR) {
          s.state = 'wander';
          s.timer = 0;
        } else if (near.d < 1.35 * (s.scale || 1)) {
          s.state = 'windup';
          s.timer = s.boss ? 0.8 : 0.65;
          s.target = near.pl.id;
        } else {
          steer(s, near.pl.x, near.pl.z, s.boss ? 1.55 : 1.75, dt);
        }
      } else if (s.state === 'windup') {
        s.vx *= 0.9;
        s.vz *= 0.9;
        if (s.timer <= 0) {
          // frosty puff!
          fx.burst(s.x, s.y, s.z, { count: 26, colors: ['#ffffff', '#d9ecff', '#bfe0ff'], speed: 3.2, up: 1, life: 0.6, size: 0.26, gravity: 1 });
          for (const pl of ctx.getPlayers()) {
            const dx = pl.x - s.x;
            const dz = pl.z - s.z;
            const d = Math.hypot(dx, dz);
            if (d < 1.75 && Math.abs(pl.y - s.y) < 1.6) {
              const nx = dx / (d || 1);
              const nz = dz / (d || 1);
              if (pl.local) ctx.onLocalHit(nx, nz);
              else ctx.onRemoteHit?.(pl.id, nx, nz);
            }
          }
          s.state = 'cooldown';
          s.timer = 1.3;
        }
      } else if (s.state === 'cooldown') {
        steer(s, s.x - (near ? near.pl.x - s.x : 0), s.z - (near ? near.pl.z - s.z : 0), 0.7, dt);
        if (s.timer <= 0) s.state = near ? 'chase' : 'wander';
      }
      // integrate + hover
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      s.vx *= Math.exp(-dt * 2.5);
      s.vz *= Math.exp(-dt * 2.5);
      s.y = ctx.getGround(s.x, s.z) + 0.42 * (s.scale || 1) + Math.sin(t * 3 + s.id) * 0.07;
    }
  }

  function steer(s, tx, tz, speed, dt) {
    const dx = tx - s.x;
    const dz = tz - s.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.1) return;
    const k = 1 - Math.exp(-dt * 4);
    s.vx += ((dx / d) * speed - s.vx) * k;
    s.vz += ((dz / d) * speed - s.vz) * k;
  }

  /** Apply damage on the authority. Returns {killed, reaction}. */
  function applyDamage(id, dmg, el, byLocal, t, knock = null) {
    const s = sprites.find((q) => q.id === id);
    if (!s) return null;
    let reaction = false;
    let total = dmg;
    if (s.mark && s.mark.el !== el && t - s.mark.t < 3) {
      reaction = true;
      s.mark = null;
      total += 3;
      ctx.onReaction?.(s.x, s.y, s.z, byLocal);
      // splash to neighbours
      for (const o of sprites) {
        if (o !== s && Math.hypot(o.x - s.x, o.z - s.z) < 2.4) hurt(o, 2);
      }
    } else {
      s.mark = { el, t };
    }
    if (knock) {
      s.vx += knock.x;
      s.vz += knock.z;
    }
    hurt(s, total);
    fx.floatText(s.x, s.y + 0.5, s.z, reaction ? `${total}!` : String(total), reaction ? 'fx-reaction' : el === 'bloom' ? 'fx-bloom' : 'fx-glow');
    return { killed: s.hp <= 0, reaction };

    function hurt(q, amount) {
      q.hp -= amount;
      q.flash = 1;
      if (q.state === 'wander') q.state = 'chase';
      if (q.hp <= 0) kill(q, byLocal);
    }
  }

  function kill(s, byLocal) {
    const i = sprites.indexOf(s);
    if (i < 0) return;
    sprites.splice(i, 1);
    fx.burst(s.x, s.y, s.z, { count: 40, colors: ['#ffffff', '#e3f1ff', '#ffd6e8', '#fff3c4'], speed: 3.6, up: 2.4, life: 1.1, size: 0.26 });
    ctx.onKill?.(s, byLocal);
  }

  // ------------------------------------------------------------ guest mirror
  let snapshot = null; // [[id,x,y,z,hp,flash]...]
  const mirror = new Map(); // id -> {x,y,z,hp,flash}
  function applySnapshot(arr) {
    snapshot = arr;
    const seen = new Set();
    for (const [id, x, y, z, hp, flash, sc = 1, maxHp = SPRITE_HP, boss = 0] of arr) {
      seen.add(id);
      const m = mirror.get(id);
      if (m) Object.assign(m, { tx: x, ty: y, tz: z, hp, maxHp, scale: sc, boss: !!boss, flash: Math.max(m.flash, flash) });
      else mirror.set(id, { id, x, y, z, tx: x, ty: y, tz: z, hp, maxHp, scale: sc, boss: !!boss, flash });
    }
    for (const [id, m] of mirror) {
      if (!seen.has(id)) {
        fx.burst(m.x, m.y, m.z, { count: 40, colors: ['#ffffff', '#e3f1ff', '#ffd6e8', '#fff3c4'], speed: 3.6, up: 2.4, life: 1.1, size: 0.26 });
        mirror.delete(id);
      }
    }
  }

  /** The list of sprites the local player can see & aim at. */
  function visibleSprites() {
    return ctx.net.isGuest() ? [...mirror.values()] : sprites;
  }

  // ------------------------------------------------------------ player attacks
  const cds = { basic: 0, skill: 0, burst: 0 };

  function autoAim(px, pz, fdx, fdz, range) {
    let best = null;
    let bestScore = Infinity;
    for (const s of visibleSprites()) {
      const dx = s.x - px;
      const dz = s.z - pz;
      const d = Math.hypot(dx, dz);
      if (d > range) continue;
      const dot = (dx * fdx + dz * fdz) / (d || 1);
      if (dot < 0.45) continue;
      const score = d * (1.5 - dot);
      if (score < bestScore) {
        bestScore = score;
        best = s;
      }
    }
    if (!best) return { x: fdx, z: fdz };
    const dx = best.x - px;
    const dz = best.z - pz;
    const d = Math.hypot(dx, dz) || 1;
    return { x: dx / d, z: dz / d };
  }

  /** Deal damage from the local player: directly when authoritative, via the network when guest. */
  function dealLocal(s, dmg, el, t, knock) {
    if (ctx.net.isGuest()) {
      s.flash = 1;
      fx.floatText(s.x, s.y + 0.5, s.z, String(dmg), el === 'bloom' ? 'fx-bloom' : 'fx-glow');
      ctx.net.sendDamage(s.id, dmg, el, knock);
    } else {
      applyDamage(s.id, dmg, el, true, t, knock);
    }
  }

  /**
   * Fire a move for the local player. Returns true if it went off (not on cooldown).
   * origin: {x,y,z}, facing: {x,z} normalized, role 'girl'|'boy', which 'basic'|'skill'|'burst'
   */
  function cast(role, which, origin, facing, t, { remote = false } = {}) {
    const kit = KITS[role];
    if (!remote) {
      if (cds[which] > 0) return false;
      cds[which] = kit[which].cd;
    }
    const el = kit.element;
    const cols = kit.colors;
    const ox = origin.x;
    const oy = origin.y + 0.9;
    const oz = origin.z;
    const aim = remote ? facing : autoAim(ox, oz, facing.x, facing.z, which === 'basic' ? 11 : 10);
    if (!remote) ctx.net.sendFx({ role, which, x: ox, y: origin.y, z: oz, dx: aim.x, dz: aim.z });
    const hitTest = (dmg, radius = 0.55) => (p) => {
      if (remote) return false;
      for (const s of visibleSprites()) {
        if (Math.hypot(s.x - p.x, s.z - p.z) < radius && Math.abs(s.y - p.y) < 0.8) {
          dealLocal(s, dmg, el, t, { x: aim.x * 1.2, z: aim.z * 1.2 });
          return true;
        }
      }
      return false;
    };

    if (which === 'basic') {
      fx.projectile(ox + aim.x * 0.4, oy, oz + aim.z * 0.4, aim.x, aim.z, {
        color: cols[0],
        trail: cols,
        speed: 15,
        range: 11,
        size: 0.8,
        test: hitTest(kit.basic.dmg),
        onEnd: (x, y, z) => fx.burst(x, y, z, { count: 10, colors: cols, speed: 1.8, up: 0.8, life: 0.45, size: 0.18 })
      });
      return true;
    }

    if (role === 'girl' && which === 'skill') {
      fx.cone(ox, origin.y + 0.4, oz, aim.x, aim.z, { colors: cols, range: 4.8, halfAngle: 0.85, count: 70, size: 0.24 });
      if (!remote) {
        for (const s of visibleSprites()) {
          const dx = s.x - ox;
          const dz = s.z - oz;
          const d = Math.hypot(dx, dz);
          if (d < 4.8 && (dx * aim.x + dz * aim.z) / (d || 1) > Math.cos(0.9)) {
            dealLocal(s, kit.skill.dmg, el, t, { x: (dx / (d || 1)) * 5, z: (dz / (d || 1)) * 5 });
          }
        }
      }
      return true;
    }

    if (role === 'girl' && which === 'burst') {
      fx.ring(ox, origin.y + 0.2, oz, 4.6, { colors: cols, count: 120, size: 0.3, up: 2.8 });
      fx.burst(ox, origin.y + 1, oz, { count: 50, colors: cols, speed: 5, up: 3, life: 1.2, size: 0.3 });
      if (!remote) {
        for (const s of visibleSprites()) {
          const dx = s.x - ox;
          const dz = s.z - oz;
          const d = Math.hypot(dx, dz);
          if (d < 5.2) dealLocal(s, kit.burst.dmg, el, t, { x: (-dx / (d || 1)) * 2, z: (-dz / (d || 1)) * 2 });
        }
      }
      return true;
    }

    if (role === 'boy' && which === 'skill') {
      fx.projectile(ox + aim.x * 0.5, oy, oz + aim.z * 0.5, aim.x, aim.z, {
        color: '#ffcf6a',
        trail: cols,
        speed: 11,
        range: 10,
        size: 1.9,
        test: remote ? null : (p) => visibleSprites().some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 0.7),
        onEnd: (x, y, z) => {
          fx.burst(x, y, z, { count: 60, colors: cols, speed: 4.2, up: 2, life: 0.9, size: 0.28 });
          if (remote) return;
          for (const s of visibleSprites()) {
            if (Math.hypot(s.x - x, s.z - z) < 1.9) dealLocal(s, kit.skill.dmg, el, t, { x: (s.x - x) * 2, z: (s.z - z) * 2 });
          }
        }
      });
      return true;
    }

    if (role === 'boy' && which === 'burst') {
      const cx = ox + aim.x * 3.2;
      const cz = oz + aim.z * 3.2;
      for (let k = 0; k < 6; k++) {
        setTimeout(() => {
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * 2.6;
          const sx = cx + Math.cos(a) * r;
          const sz = cz + Math.sin(a) * r;
          const gy = ctx.getGround(sx, sz);
          fx.projectile(sx, gy + 6, sz, 0, 0.0001, {
            color: '#fff1b8',
            trail: ['#fff1b8', '#ffd27a', '#ffffff'],
            speed: 0.001,
            range: 1,
            arc: -14,
            size: 1.4,
            test: (p) => p.y <= gy + 0.3,
            onEnd: (x, y, z) => {
              fx.burst(x, gy + 0.3, z, { count: 34, colors: ['#fff1b8', '#ffd27a', '#ffffff'], speed: 3.4, up: 2.6, life: 0.8, size: 0.26 });
              if (remote) return;
              for (const s of visibleSprites()) {
                if (Math.hypot(s.x - x, s.z - z) < 1.7) dealLocal(s, kit.burst.dmg, el, performance.now() / 1000, { x: 0, z: 0 });
              }
            }
          });
        }, k * 170);
      }
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------ render
  function render(dt) {
    const list = ctx.net.isGuest() ? [...mirror.values()] : sprites;
    if (ctx.net.isGuest()) {
      for (const m of list) {
        const k = 1 - Math.exp(-dt * 10);
        m.x += (m.tx - m.x) * k;
        m.y += (m.ty - m.y) * k;
        m.z += (m.tz - m.z) * k;
        m.flash = Math.max(0, m.flash - dt * 3);
      }
    }
    const pls = ctx.getPlayers();
    const nowMs = performance.now();
    const n = Math.min(list.length, MAX_SPRITES);
    for (let i = 0; i < n; i++) {
      const s = list[i];
      const sc = s.scale || 1;
      const sq = 1 + Math.sin(nowMs * 0.006 + s.id) * 0.05 + (s.state === 'windup' ? 0.18 : 0);
      const grow = (1 - (s.born || 0) / 0.6) * sc;
      dummy.position.set(s.x, s.y, s.z);
      let near = null;
      let bestD = Infinity;
      for (let pIdx = 0; pIdx < pls.length; pIdx++) {
        const p = pls[pIdx];
        const pd = Math.hypot(p.x - s.x, p.z - s.z);
        if (pd < bestD) {
          bestD = pd;
          near = p;
        }
      }
      dummy.rotation.set(0, near ? Math.atan2(near.x - s.x, near.z - s.z) : 0, 0);
      dummy.scale.set(sq * grow, (2 - sq) * grow, sq * grow);
      dummy.updateMatrix();
      meshes.bodies.setMatrixAt(i, dummy.matrix);
      meshes.faces.setMatrixAt(i, dummy.matrix);
      meshes.knots.setMatrixAt(i, dummy.matrix);
      flashCol.copy(s.boss ? bossTintCol : white);
      if (s.mark) flashCol.lerp(s.mark.el === 'bloom' ? markBloomCol : markGlowCol, 0.55);
      if (s.flash) flashCol.lerp(hitFlashCol, s.flash);
      meshes.bodies.setColorAt(i, flashCol);
    }
    meshes.bodies.count = meshes.faces.count = meshes.knots.count = n;
    meshes.bodies.instanceMatrix.needsUpdate = true;
    meshes.faces.instanceMatrix.needsUpdate = true;
    meshes.knots.instanceMatrix.needsUpdate = true;
    if (meshes.bodies.instanceColor) meshes.bodies.instanceColor.needsUpdate = true;
  }

  let snapTimer = 0;
  return {
    meshes,
    cooldowns: cds,
    cast,
    applyDamage,
    applySnapshot,
    spawnCustom,
    trialCount() {
      return visibleSprites().filter((s) => s.trial || s.boss || (s.maxHp && s.maxHp > SPRITE_HP)).length;
    },
    getBossInfo() {
      const b = visibleSprites().find((s) => s.boss);
      return b ? { hp: Math.max(0, b.hp), maxHp: b.maxHp || 32 } : null;
    },
    get spriteCount() {
      return visibleSprites().length;
    },
    nearestSpriteDistance(x, z) {
      let d = Infinity;
      for (const s of visibleSprites()) d = Math.min(d, Math.hypot(s.x - x, s.z - z));
      return d;
    },
    update(dt, t) {
      if (cataclysmUniforms.uCataclysm.value > 0.15) {
        meshes.bodies.visible = false;
        meshes.faces.visible = false;
        meshes.knots.visible = false;
        return;
      }
      meshes.bodies.visible = true;
      meshes.faces.visible = true;
      meshes.knots.visible = true;
      for (const k of Object.keys(cds)) cds[k] = Math.max(0, cds[k] - dt);
      if (!ctx.net.isGuest()) {
        simulate(dt, t);
        snapTimer -= dt;
        if (snapTimer <= 0 && ctx.net.isOnline()) {
          snapTimer = 0.15;
          ctx.net.sendSnapshot(sprites.map((s) => [s.id, +s.x.toFixed(2), +s.y.toFixed(2), +s.z.toFixed(2), s.hp, +s.flash.toFixed(2), +(s.scale || 1).toFixed(2), s.maxHp || SPRITE_HP, s.boss ? 1 : 0]));
        }
      }
      render(dt);
    },
    /** guest → becomes solo/host again: rebuild sprites from the mirror so nothing pops */
    adoptMirror() {
      for (const m of mirror.values()) {
        sprites.push({ ...m, vx: 0, vz: 0, state: 'wander', timer: 0, target: null, mark: null, patch: 0, born: 0 });
        nextId = Math.max(nextId, m.id + 1);
      }
      mirror.clear();
    },
    reset() {
      sprites.length = 0;
      mirror.clear();
    }
  };
}
