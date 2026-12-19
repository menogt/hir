// ============================================================================
// MOVEMENT ABILITIES — sprint (stamina), jump, paper-umbrella glide, petal updrafts
// ============================================================================
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cataclysmUniforms } from '../art/materials.js';

export const STAMINA_MAX = 100;
const GRAVITY = 15;
const JUMP_V = 5.4;
const GLIDE_FALL = 0.95;
const SPRINT_DRAIN = 20;
const GLIDE_DRAIN = 5.5;
const REGEN = 24;
const REGEN_DELAY = 0.7;

export const UMBRELLA_COLORS = [
  { id: 'sakura', name: 'Sakura Paper', canopy: '#f2a7c0', rim: '#c96a8e', level: 1 },
  { id: 'moon', name: 'Moonlit Indigo', canopy: '#6f7fd6', rim: '#3d4a9c', level: 3 },
  { id: 'jade', name: 'Jade Pavilion', canopy: '#6fbf96', rim: '#3e8063', level: 5 },
  { id: 'ember', name: 'Lantern Ember', canopy: '#f3a45c', rim: '#c0662c', level: 7 },
  { id: 'aurora', name: 'Aurora Silk', canopy: '#b7a3f0', rim: '#6fd0d8', level: 10 }
];

/** Paper umbrella: scalloped canopy with painted ribs + bamboo shaft (one small group, two materials). */
export function buildUmbrella(colorDef = UMBRELLA_COLORS[0]) {
  const g = new T.Group();
  const ribs = 12;
  const canopyGeo = new T.ConeGeometry(0.62, 0.3, ribs * 2, 2, true);
  {
    // scallop the hem and add rib folds
    const p = canopyGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const a = Math.atan2(z, x);
      const r = Math.hypot(x, z);
      const fold = 1 + 0.06 * Math.abs(Math.sin(a * ribs * 0.5));
      const hemLift = y < -0.1 ? Math.abs(Math.sin(a * ribs * 0.5)) * 0.05 : 0;
      p.setXYZ(i, (x / (r || 1)) * r * fold, y + hemLift, (z / (r || 1)) * r * fold);
    }
    canopyGeo.computeVertexNormals();
  }
  const canopyMat = new T.MeshStandardMaterial({
    color: colorDef.canopy,
    roughness: 0.62,
    side: T.DoubleSide,
    emissive: new T.Color(colorDef.canopy),
    emissiveIntensity: 0.18
  });
  const canopy = new T.Mesh(canopyGeo, canopyMat);
  canopy.position.y = 0.95;
  g.add(canopy);
  const rimMat = new T.MeshStandardMaterial({ color: colorDef.rim, roughness: 0.5 });
  const shaftG = new T.CylinderGeometry(0.014, 0.014, 1.0, 6).translate(0, 0.55, 0).toNonIndexed();
  const tipG = new T.SphereGeometry(0.035, 8, 6).translate(0, 1.12, 0).toNonIndexed();
  const handleG = new T.TorusGeometry(0.05, 0.014, 6, 10, Math.PI).rotateZ(Math.PI).translate(0, 0.06, 0).toNonIndexed();
  const sticks = mergeGeometries([shaftG, tipG, handleG].map((q) => {
    q.deleteAttribute('uv');
    return q;
  }));
  g.add(new T.Mesh(sticks, rimMat));
  g.userData.setColor = (def) => {
    canopyMat.color.set(def.canopy);
    canopyMat.emissive.set(def.canopy);
    rimMat.color.set(def.rim);
  };
  g.traverse((o) => {
    o.castShadow = true;
  });
  return g;
}

/** One Points cloud + one instanced ring for ALL updraft columns (2 draw calls total). */
function buildUpdraftVisuals(scene, sites) {
  const per = 70;
  const count = per * sites.length;
  const geo = new T.BufferGeometry();
  const pos = new Float32Array(Math.max(1, count) * 3);
  const seed = new Float32Array(Math.max(1, count));
  for (let i = 0; i < count; i++) seed[i] = Math.random();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  // soft round petal dot (PointsMaterial without a map would draw hard squares)
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g2 = c.getContext('2d');
  const grad = g2.createRadialGradient(32, 32, 0, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,230,242,0.85)');
  grad.addColorStop(1, 'rgba(255,200,225,0)');
  g2.fillStyle = grad;
  g2.beginPath();
  g2.ellipse(32, 32, 30, 20, 0.6, 0, Math.PI * 2);
  g2.fill();
  const dot = new T.CanvasTexture(c);
  dot.colorSpace = T.SRGBColorSpace;
  const mat = new T.PointsMaterial({
    color: '#ffd9ec',
    map: dot,
    size: 0.2,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: T.AdditiveBlending
  });
  const pts = new T.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  const ringMat = new T.MeshBasicMaterial({ color: '#ffe6f2', transparent: true, opacity: 0.45, depthWrite: false, side: T.DoubleSide });
  const rings = new T.InstancedMesh(new T.RingGeometry(1.1, 1.45, 40), ringMat, Math.max(1, sites.length));
  const d = new T.Object3D();
  sites.forEach((s, i) => {
    d.position.set(s.x, s.y + 0.04, s.z);
    d.rotation.set(-Math.PI / 2, 0, 0);
    d.updateMatrix();
    rings.setMatrixAt(i, d.matrix);
  });
  rings.count = sites.length;
  scene.add(rings);
  return {
    objects: [pts, rings],
    update(t) {
      if (cataclysmUniforms.uCataclysm.value > 0.15) {
        pts.visible = false;
        rings.visible = false;
        return;
      }
      pts.visible = true;
      rings.visible = true;
      const p = geo.attributes.position;
      for (let u = 0; u < sites.length; u++) {
        const { x, y, z, height } = sites[u];
        for (let k = 0; k < per; k++) {
          const i = u * per + k;
          const s = seed[i];
          const h = ((t * (0.35 + s * 0.3) + s) % 1) * height;
          const a = t * (1.6 + s) + s * 40;
          const r = 0.35 + s * 0.9 + Math.sin(t + s * 9) * 0.1;
          p.setXYZ(i, x + Math.cos(a) * r, y + h, z + Math.sin(a) * r);
        }
      }
      p.needsUpdate = true;
      ringMat.opacity = 0.32 + Math.sin(t * 2.4) * 0.12;
    }
  };
}

/**
 * @param {object} ctx { scene, player, keys, getGround(x,z), updraftSites: [{x,z,height}], onUpdraft(), onJump() }
 */
export function createAbilities(ctx) {
  const { scene, player, keys } = ctx;
  let stamina = STAMINA_MAX;
  let regenWait = 0;
  let exhausted = false;
  let vy = 0;
  let airborne = false;
  let gliding = false;
  let jumpQueued = false;
  let sprinting = false;
  let usedUpdraft = false;
  let airTime = 0;
  let manualCloseCd = 0;

  const umbrella = buildUmbrella();
  umbrella.visible = false;
  umbrella.scale.setScalar(0.01);
  umbrella.position.set(0.12, 1.05, 0);
  player.add(umbrella);

  const updrafts = (ctx.updraftSites || []).map((s) => ({ ...s, y: ctx.getGround(s.x, s.z) }));
  const updraftVis = buildUpdraftVisuals(scene, updrafts);

  function spend(amount) {
    stamina = Math.max(0, stamina - amount);
    regenWait = REGEN_DELAY;
    if (stamina <= 0) exhausted = true;
  }

  return {
    umbrella,
    updrafts,
    updraftObjects: updraftVis.objects,
    get stamina() {
      return stamina;
    },
    get airborne() {
      return airborne;
    },
    get gliding() {
      return gliding;
    },
    get sprinting() {
      return sprinting;
    },
    get exhausted() {
      return exhausted;
    },
    /** Space: jump on the ground, open the umbrella mid-air, fold it again if already gliding */
    requestJump() {
      if (gliding) {
        gliding = false;
        manualCloseCd = 1.0;
        return;
      }
      jumpQueued = true;
    },
    /** horizontal speed multiplier for this frame */
    speedMul(moving) {
      if (gliding) return 1.3;
      const wantSprint = (keys.has('ShiftLeft') || keys.has('ShiftRight') || ctx.sprintHeld?.()) && moving && !airborne;
      sprinting = wantSprint && !exhausted && stamina > 0;
      return sprinting ? 1.7 : airborne ? 1.05 : 1;
    },
    /**
     * Vertical integration. Returns the player's new y.
     * @param {number} dt
     * @param {number} groundY walkable height under the player
     */
    update(dt, t, groundY) {
      manualCloseCd = Math.max(0, manualCloseCd - dt);
      const y = player.position.y;
      const updraftsActive = cataclysmUniforms.uCataclysm.value <= 0.15;
      let activeUpdraft = null;
      let walkUpdraft = null;
      if (updraftsActive) {
        for (const u of updrafts) {
          const d = Math.hypot(player.position.x - u.x, player.position.z - u.z);
          if (y < u.y + u.height) {
            if (d < 2.85 && !activeUpdraft) activeUpdraft = u;
            if (d < 1.95 && !walkUpdraft) walkUpdraft = u;
          }
        }
      }

      // stamina (riding a floating-petal updraft gently restores stamina!)
      if (sprinting) spend(SPRINT_DRAIN * dt);
      else if (gliding && activeUpdraft) stamina = Math.min(STAMINA_MAX, stamina + 16 * dt);
      else if (gliding) spend(GLIDE_DRAIN * dt);
      else if (regenWait > 0) regenWait -= dt;
      else stamina = Math.min(STAMINA_MAX, stamina + REGEN * dt * (airborne ? 0 : 1));
      if (exhausted && stamina > 30) exhausted = false;

      if (!airborne) {
        airTime = 0;
        if (jumpQueued) {
          vy = activeUpdraft ? 5.8 : JUMP_V;
          airborne = true;
          ctx.onJump?.();
          if (activeUpdraft && stamina > 5) {
            // Jumping anywhere inside a petal column immediately pops open the umbrella!
            gliding = true;
            airTime = 0.2;
          }
        } else if (walkUpdraft && manualCloseCd <= 0 && stamina > 5) {
          // Stepping right into the swirling floating petals auto-lifts you with the umbrella!
          airborne = true;
          gliding = true;
          vy = 5.4;
          airTime = 0.25;
          ctx.onJump?.();
          if (!usedUpdraft) {
            usedUpdraft = true;
            ctx.onUpdraft?.();
          }
        } else if (y > groundY + 0.25) {
          // walked off a ledge (bridge edge etc.)
          airborne = true;
          vy = 0;
        }
      } else {
        airTime += dt;
        const holdGlide = keys.has('Space') && manualCloseCd <= 0 && airTime > 0.20 && vy <= 1.6;
        const tapGlide = jumpQueued && airTime > 0.06;
        const updraftCatch = !!activeUpdraft && manualCloseCd <= 0;
        if (!gliding && stamina > 5 && (tapGlide || holdGlide || updraftCatch)) {
          gliding = true;
        }
      }
      jumpQueued = false;
      if (gliding && (stamina <= 0 || !airborne)) gliding = false;

      let ny = y;
      if (airborne) {
        vy -= GRAVITY * dt;
        if (gliding) {
          vy = Math.max(vy, -GLIDE_FALL);
          // generous floating-petal updraft lift
          if (activeUpdraft) {
            vy = Math.min(vy + 18 * dt, 5.6);
            if (!usedUpdraft) {
              usedUpdraft = true;
              ctx.onUpdraft?.();
            }
          }
        }
        ny = y + vy * dt;
        if (ny <= groundY) {
          ny = groundY;
          airborne = false;
          gliding = false;
          usedUpdraft = false;
          airTime = 0;
          vy = 0;
          ctx.onLand?.();
        }
      } else {
        ny = groundY;
      }

      // umbrella open/close animation
      const targetScale = gliding ? 1 : 0.01;
      const s = T.MathUtils.lerp(umbrella.scale.x, targetScale, 1 - Math.exp(-dt * 12));
      umbrella.scale.setScalar(s);
      umbrella.visible = s > 0.05;
      umbrella.rotation.y += dt * (gliding ? 1.4 : 0);

      updraftVis.update(t);
      return ny;
    },
    /** cancel glide (e.g. pressing Space again while gliding) */
    toggleGlideOff() {
      if (gliding) gliding = false;
    },
    knockback(amount) {
      spend(amount);
    },
    setUmbrellaColor(def) {
      umbrella.userData.setColor(def);
    },
    /** flags bitmask for networking: 1 airborne, 2 gliding, 4 sprinting */
    flags() {
      return (airborne ? 1 : 0) | (gliding ? 2 : 0) | (sprinting ? 4 : 0);
    }
  };
}
