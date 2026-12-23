import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HERO_SITES, WATER_LEVEL, getGroundHeight, getWalkableHeight, waterSignedDistance } from '../../layout.js';
import { cataclysmUniforms } from '../art/materials.js';
import { isSheltered } from '../art/shelter.js';

const BALLOON_SCALE = 1.35;
const MAX_ALTITUDE = 26.0;
const BASKET_R = 0.95;
const STEP_OUT_MAX = 1.8; // step out or hop in up to this height above the ground

// Side-by-side standing slots inside the woven wicker basket (visible waist-up above rim)
const SEAT_LOCAL_OFFSETS = [
  { x: -0.42, y: 0.32, z: 0.0 }, // Seat 0: Pilot (left)
  { x: +0.42, y: 0.32, z: 0.0 }  // Seat 1: Companion (right)
];

const FLIGHT_CTRL_CSS = `
#balloonCtrlBar {
  position: fixed;
  left: 50%;
  bottom: 84px;
  transform: translateX(-50%);
  z-index: 36;
  display: flex;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 999px;
  background: rgba(20, 24, 36, 0.78);
  border: 1px solid rgba(245, 210, 146, 0.45);
  backdrop-filter: blur(10px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.38);
  pointer-events: auto;
  font-family: 'DM Sans', system-ui, sans-serif;
}
#balloonCtrlBar[hidden] { display: none; }
#balloonCtrlBar button {
  border: 1px solid rgba(245, 210, 146, 0.42);
  background: rgba(255, 255, 255, 0.08);
  color: #fff6e0;
  font: 600 12px 'DM Sans', sans-serif;
  padding: 6px 12px;
  border-radius: 999px;
  cursor: pointer;
  user-select: none;
  touch-action: none;
}
#balloonCtrlBar button:hover, #balloonCtrlBar button:active {
  background: rgba(245, 210, 146, 0.28);
}
#balloonCtrlBar .bc-alt {
  font-size: 11.5px;
  color: #f5d292;
  align-self: center;
  padding: 0 6px;
  min-width: 56px;
  text-align: center;
}
`;

export function createHotBalloon({ scene, net, toast, chime, isFree = () => true }) {
  const bp = HERO_SITES.balloonPad;
  const padY = getGroundHeight(bp.x, bp.z) + 0.24;

  const state = {
    x: bp.x,
    y: padY,
    z: bp.z,
    yaw: 0.35,
    vx: 0,
    vy: 0,
    vz: 0,
    burner: 0,
    localSeat: -1,
    partnerSeat: -1,
    remoteTarget: null,
    syncTimer: 0,
    lastSyncX: bp.x,
    lastSyncY: padY,
    lastSyncZ: bp.z,
    uiAscend: false,
    uiDescend: false
  };

  const balloonRoot = new T.Group();
  balloonRoot.position.set(state.x, state.y, state.z);
  balloonRoot.rotation.y = state.yaw;
  scene.add(balloonRoot);

  // Quick placeholder visible until hotballoon.glb finishes loading
  const placeholder = new T.Group();
  const pBasket = new T.Mesh(
    new T.BoxGeometry(1.5, 1.0, 1.5),
    new T.MeshStandardMaterial({ color: '#9c7344', roughness: 0.85 })
  );
  pBasket.position.y = 0.52;
  placeholder.add(pBasket);
  const pEnv = new T.Mesh(
    new T.SphereGeometry(2.8, 16, 12),
    new T.MeshStandardMaterial({ color: '#f27878', roughness: 0.65 })
  );
  pEnv.position.y = 6.2;
  placeholder.add(pEnv);
  balloonRoot.add(placeholder);

  // Warm pulsing propane burner flame + point light inside envelope throat
  const flameMat = new T.MeshBasicMaterial({
    color: '#ffae42',
    transparent: true,
    opacity: 0.72
  });
  const flameMesh = new T.Mesh(new T.ConeGeometry(0.24, 0.72, 10), flameMat);
  flameMesh.position.set(0, 2.28, 0);
  balloonRoot.add(flameMesh);

  const burnerLight = new T.PointLight('#ff9e44', 1.6, 14, 1.6);
  burnerLight.position.set(0, 2.55, 0);
  balloonRoot.add(burnerLight);

  const balloonMats = [];
  const registerBalloonMat = (m) => {
    if (!m || !m.color) return;
    balloonMats.push({
      mat: m,
      origColor: m.color.clone(),
      origEmissive: m.emissive ? m.emissive.clone() : null,
      origEmissiveIntensity: m.emissiveIntensity || 0
    });
  };
  registerBalloonMat(pBasket.material);
  registerBalloonMat(pEnv.material);

  const loader = new GLTFLoader();
  loader.load(
    './assets/models/hotballoon.glb',
    (gltf) => {
      placeholder.visible = false;
      const model = gltf.scene;
      model.scale.setScalar(BALLOON_SCALE);
      model.traverse((child) => {
        child.layers.enable(0);
        child.layers.enable(1);
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          if (child.material) {
            if (Array.isArray(child.material)) {
              child.material = child.material.map((m) => {
                const c = m.clone();
                registerBalloonMat(c);
                return c;
              });
            } else {
              child.material = child.material.clone();
              registerBalloonMat(child.material);
            }
          }
        }
      });
      model.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(model);
      model.position.y -= box.min.y;
      balloonRoot.add(model);
    },
    undefined,
    (err) => {
      console.warn('[hotBalloon] failed to load ./assets/models/hotballoon.glb', err);
    }
  );

  // Floating flight controls bar (shown only when local player is inside the basket)
  if (!document.getElementById('balloonCtrlStyle')) {
    const st = document.createElement('style');
    st.id = 'balloonCtrlStyle';
    st.textContent = FLIGHT_CTRL_CSS;
    document.head.appendChild(st);
  }
  const ctrlBar = document.createElement('div');
  ctrlBar.id = 'balloonCtrlBar';
  ctrlBar.hidden = true;
  ctrlBar.innerHTML = `
    <span class="bc-alt" id="bcAltTxt">0 m</span>
    <button type="button" id="bcUpBtn">🔥 Rise (Space)</button>
    <button type="button" id="bcDnBtn">↓ Lower (C)</button>
    <button type="button" id="bcLandBtn">Land (F)</button>
  `;
  document.body.appendChild(ctrlBar);

  const bcAltTxt = ctrlBar.querySelector('#bcAltTxt');
  const bcUpBtn = ctrlBar.querySelector('#bcUpBtn');
  const bcDnBtn = ctrlBar.querySelector('#bcDnBtn');
  const bcLandBtn = ctrlBar.querySelector('#bcLandBtn');

  bcUpBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); state.uiAscend = true; });
  bcUpBtn.addEventListener('pointerup', () => (state.uiAscend = false));
  bcUpBtn.addEventListener('pointercancel', () => (state.uiAscend = false));
  bcUpBtn.addEventListener('pointerleave', () => (state.uiAscend = false));

  bcDnBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); state.uiDescend = true; });
  bcDnBtn.addEventListener('pointerup', () => (state.uiDescend = false));
  bcDnBtn.addEventListener('pointercancel', () => (state.uiDescend = false));
  bcDnBtn.addEventListener('pointerleave', () => (state.uiDescend = false));

  let onLandClick = null;
  bcLandBtn.addEventListener('click', () => onLandClick?.());

  function getSeatWorldTransform(seatIdx) {
    const idx = seatIdx === 1 ? 1 : 0;
    const off = SEAT_LOCAL_OFFSETS[idx];
    const cosY = Math.cos(balloonRoot.rotation.y);
    const sinY = Math.sin(balloonRoot.rotation.y);
    return {
      x: balloonRoot.position.x + off.x * cosY + off.z * sinY,
      y: balloonRoot.position.y + off.y,
      z: balloonRoot.position.z - off.x * sinY + off.z * cosY,
      yaw: balloonRoot.rotation.y
    };
  }

  function altitude() {
    return Math.max(0, state.y - padY);
  }

  const overPad = (x, z) => Math.hypot(x - bp.x, z - bp.z) <= 3.1;
  const overWater = (x, z) => waterSignedDistance(x, z) < 1.4;
  /** Lowest the basket can hang here: the pad, just above the ground, or clear of the water. */
  function floorAt(x, z) {
    if (overPad(x, z)) return padY;
    let y = getWalkableHeight(x, z);
    for (const [ox, oz] of [[BASKET_R, 0], [-BASKET_R, 0], [0, BASKET_R], [0, -BASKET_R]]) y = Math.max(y, getWalkableHeight(x + ox, z + oz));
    return overWater(x, z) ? Math.max(y, WATER_LEVEL) + 0.55 : y + 0.05;
  }
  const clearance = () => Math.max(0, state.y - floorAt(state.x, state.z));

  /** Open ground beside the basket to step out onto, or null (over water, under a roof, hemmed in). */
  function stepOutSpot() {
    const { x, z } = state;
    if (overPad(x, z)) return { x: bp.x + 2.25, y: getWalkableHeight(bp.x + 2.25, bp.z), z: bp.z };
    if (overWater(x, z) || isSheltered(x, z, getWalkableHeight(x, z) + 0.5)) return null;
    const ground = getWalkableHeight(x, z);
    for (const r of [2.1, 2.7, 3.3]) {
      for (let k = 0; k < 12; k++) {
        const a = state.yaw + Math.PI / 2 + ((k % 2 ? -1 : 1) * Math.ceil(k / 2) * Math.PI) / 6;
        const [px, pz] = [x + Math.sin(a) * r, z + Math.cos(a) * r];
        const y = getWalkableHeight(px, pz);
        if (isFree(px, pz) && !overWater(px, pz) && Math.abs(y - ground) < 0.9) return { x: px, y, z: pz };
      }
    }
    return null;
  }

  function canLocalBoard(px, pz) {
    if (cataclysmUniforms.uCataclysm.value > 0.2) return false;
    if (state.localSeat !== -1) return false;
    return Math.hypot(px - state.x, pz - state.z) <= 3.85 && clearance() < STEP_OUT_MAX;
  }

  const isEmpty = () => state.localSeat === -1 && state.partnerSeat === -1;
  const nearEmptyPad = (px, pz) => isEmpty() && !state.auto && awayFromPad() && Math.hypot(px - bp.x, pz - bp.z) <= 3.6;
  /** Bring the empty balloon back to its pad. */
  function callHome() {
    if (!isEmpty() || state.auto || !awayFromPad()) return false;
    state.auto = true;
    chime?.([523.25, 659.25]);
    toast?.('🎈 The balloon is on its way back to the pad…', 3000);
    return true;
  }

  function pickSeat() {
    if (state.partnerSeat !== 0) return 0;
    if (state.partnerSeat !== 1) return 1;
    return -1;
  }

  function boardLocal(px, pz) {
    if (!canLocalBoard(px, pz)) return false;
    const seat = pickSeat();
    if (seat < 0) {
      toast?.('Both Hot Air Balloon basket spots are taken!');
      return false;
    }
    state.localSeat = seat;
    if (seat === 0) state.remoteTarget = null;
    state.auto = false;
    state.exitOnLand = false;
    ctrlBar.hidden = false;
    net?.sendEvent?.('balloonBoard', { seat });
    chime?.([523.25, 659.25]);
    toast?.(
      seat === 0
        ? '🎈 Boarded Hot Air Balloon · Hold [Space] to rise · [WASD] to glide!'
        : '🎈 Joined the Hot Air Balloon flight!'
    );
    return true;
  }

  function returnToPadState() {
    state.x = bp.x;
    state.y = padY;
    state.z = bp.z;
    state.yaw = 0.35;
    state.vx = state.vy = state.vz = 0;
    state.burner = 0;
  }

  const awayFromPad = () => altitude() > 1.8 || Math.hypot(state.x - bp.x, state.z - bp.z) > 4.2;
  const isAuthority = () => state.localSeat === 0 || state.partnerSeat === -1;
  let onAutoLanded = null;

  /**
   * Ask to get out. Close to open ground → 'now' (caller steps out right here, the balloon stays).
   * Up in the air the balloon flies itself home and parks first: 'auto' when this client steers it,
   * 'asked' when the pilot is the partner. 'blocked' when there is nowhere to stand.
   */
  function requestLanding() {
    if (state.localSeat === -1) return 'none';
    if (clearance() <= STEP_OUT_MAX) {
      if (stepOutSpot()) return 'now';
      toast?.('🎈 No room to step out here — glide to open ground', 2800);
      return 'blocked';
    }
    state.exitOnLand = true;
    if (isAuthority()) {
      state.auto = true;
      toast?.('🎈 Heading back to the pad… (F to keep flying · to get out anywhere else, lower with C first)', 4200);
      return 'auto';
    }
    net?.sendEvent?.('balloonLandReq', {});
    toast?.('🎈 Asked the pilot to head back to the launch pad', 3000);
    return 'asked';
  }
  function cancelLanding() {
    state.auto = false;
    state.exitOnLand = false;
  }
  /** the partner (a passenger) asked the pilot to land */
  function onLandRequest(name) {
    if (state.localSeat !== 0 || state.auto || !awayFromPad()) return;
    state.auto = true;
    toast?.(`🎈 ${name} asked to land — flying back to the pad (F to keep flying)`, 3800);
  }

  function syncShared() {
    state.lastSyncX = state.x;
    state.lastSyncY = state.y;
    state.lastSyncZ = state.z;
    net?.sendShared?.('hotBalloon', {
      x: Number(state.x.toFixed(3)),
      y: Number(state.y.toFixed(3)),
      z: Number(state.z.toFixed(3)),
      yaw: Number(state.yaw.toFixed(3)),
      burner: Number(state.burner.toFixed(2)),
      ts: Date.now()
    });
  }

  // Fly home at a safe height, then settle straight down onto the pad
  function updateAutoReturn(dt) {
    const dx = bp.x - state.x;
    const dz = bp.z - state.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.12) {
      const sp = Math.min(6.5, dist * 1.1 + 0.5);
      state.vx = (dx / dist) * sp;
      state.vz = (dz / dist) * sp;
      state.x += state.vx * dt;
      state.z += state.vz * dt;
    } else {
      state.x = bp.x;
      state.z = bp.z;
      state.vx = state.vz = 0;
    }
    const floor = dist <= 3.1 ? padY : getGroundHeight(state.x, state.z) + 0.55;
    const wantY = dist > 7 ? Math.max(state.y, padY + 6) : padY + Math.min(Math.max(0, state.y - padY), dist * 0.85);
    const step = T.MathUtils.clamp(wantY - state.y, -3.0 * dt, 3.4 * dt);
    state.vy = step / Math.max(dt, 1e-4);
    state.y = Math.max(floor, state.y + step);
    state.burner += ((step > 0.001 ? 1.0 : 0.3) - state.burner) * Math.min(1, dt * 6);
    const dyaw = Math.atan2(Math.sin(0.35 - state.yaw), Math.cos(0.35 - state.yaw));
    state.yaw += dyaw * Math.min(1, dt * 1.2);
    state.syncTimer += dt;
    if (state.syncTimer >= 0.08) {
      state.syncTimer = 0;
      syncShared();
    }
    if (dist <= 0.12 && state.y - padY < 0.04) {
      returnToPadState();
      state.auto = false;
      syncShared();
      chime?.([523.25, 392]);
    }
  }

  function leaveLocal() {
    if (state.localSeat === -1) return null;
    const spot = clearance() <= STEP_OUT_MAX ? stepOutSpot() : null;
    state.localSeat = -1;
    state.exitOnLand = false;
    state.uiAscend = state.uiDescend = false;
    ctrlBar.hidden = true;
    if (state.partnerSeat === -1) {
      if (spot) {
        // stays where it was landed, settling gently onto the ground
        state.auto = false;
        state.vx = state.vy = state.vz = 0;
        state.remoteTarget = { x: state.x, y: floorAt(state.x, state.z), z: state.z, yaw: state.yaw, burner: 0 };
      } else {
        // left in mid-air (fast travel): the empty balloon drifts home and parks itself
        state.auto = awayFromPad();
      }
    }
    const restY = spot && state.partnerSeat === -1 ? state.remoteTarget.y : state.y;
    net?.sendEvent?.('balloonLeave', { x: state.x, y: restY, z: state.z, yaw: state.yaw });
    if (state.partnerSeat === -1) {
      net?.sendShared?.('hotBalloon', {
        x: Number(state.x.toFixed(3)),
        y: Number(restY.toFixed(3)),
        z: Number(state.z.toFixed(3)),
        yaw: Number(state.yaw.toFixed(3)),
        burner: 0,
        ts: Date.now()
      });
    }
    chime?.([440]);
    toast?.(
      state.partnerSeat !== -1
        ? '🎈 You stepped out — your friend keeps the balloon'
        : state.auto
          ? '🎈 The balloon drifts home to its pad on its own'
          : awayFromPad()
            ? '🎈 The balloon waits here for you'
            : '🎈 Touched down safely on the Launch Meadow!'
    );
    return spot || { x: bp.x + 2.25, y: getWalkableHeight(bp.x + 2.25, bp.z), z: bp.z };
  }

  function swapSeat() {
    if (state.localSeat === -1) return false;
    const other = state.localSeat === 0 ? 1 : 0;
    if (state.partnerSeat === other) {
      toast?.('Your companion is standing there!');
      return false;
    }
    state.localSeat = other;
    if (other === 0) state.remoteTarget = null;
    net?.sendEvent?.('balloonBoard', { seat: other });
    return true;
  }

  /** both players took the same spot at the same moment: slide over to the other one */
  function yieldSeat() {
    if (state.localSeat === -1) return false;
    state.localSeat = state.localSeat === 0 ? 1 : 0;
    if (state.localSeat === 0) state.remoteTarget = null;
    net?.sendEvent?.('balloonBoard', { seat: state.localSeat });
    toast?.(state.localSeat === 1 ? '🎈 Your friend is flying — enjoy the view' : '🎈 You are flying the balloon', 2800);
    return true;
  }

  function applyRemoteState(payload) {
    if (!payload || typeof payload.x !== 'number') return;
    if (state.localSeat === 0 || (state.auto && isAuthority())) return;
    state.remoteTarget = {
      x: payload.x,
      y: typeof payload.y === 'number' ? payload.y : padY,
      z: payload.z,
      yaw: typeof payload.yaw === 'number' ? payload.yaw : state.yaw,
      burner: typeof payload.burner === 'number' ? payload.burner : 0
    };
  }

  function update(dt, t, flightInput = null) {
    const isPilot = state.localSeat === 0;
    if (state.auto && isAuthority()) {
      updateAutoReturn(dt);
    } else if (isPilot) {
      // No input (chat or a panel is open): hover in place
      const ascend = !!(flightInput?.ascend || state.uiAscend);
      const descend = !!(flightInput?.descend || state.uiDescend);
      const targetVy = ascend ? 4.2 : descend ? -3.4 : 0;
      state.vy += (targetVy - state.vy) * Math.min(1, dt * 3.8);
      state.burner += ((ascend ? 1.0 : 0.22) - state.burner) * Math.min(1, dt * 6.0);

      const minTerrainY = floorAt(state.x, state.z);
      const wantY = Math.min(state.y + state.vy * dt, padY + MAX_ALTITUDE);
      // Rises over steps and shores smoothly instead of snapping up
      state.y = wantY >= minTerrainY ? wantY : state.y >= minTerrainY ? minTerrainY : Math.min(minTerrainY, state.y + 5 * dt);
      if (state.y <= minTerrainY + 0.01 && state.vy < 0) state.vy = 0;

      const altRatio = T.MathUtils.clamp((state.y - minTerrainY) / 1.5, 0.15, 1.0);
      const maxHoriz = 7.4 * altRatio;
      const vxT = (flightInput?.vx || 0) * maxHoriz;
      const vzT = (flightInput?.vz || 0) * maxHoriz;
      state.vx += (vxT - state.vx) * Math.min(1, dt * 2.6);
      state.vz += (vzT - state.vz) * Math.min(1, dt * 2.6);

      state.x = T.MathUtils.clamp(state.x + state.vx * dt, -62.0, 146.0);
      state.z = T.MathUtils.clamp(state.z + state.vz * dt, -84.0, 136.0);

      if (Math.hypot(state.vx, state.vz) > 0.45) {
        const tgtYaw = Math.atan2(state.vx, state.vz);
        const diff = Math.atan2(Math.sin(tgtYaw - state.yaw), Math.cos(tgtYaw - state.yaw));
        state.yaw += diff * Math.min(1, dt * 1.4);
      }

      state.syncTimer += dt;
      if (
        state.syncTimer >= 0.08 &&
        (Math.hypot(state.x - state.lastSyncX, state.z - state.lastSyncZ) > 0.02 ||
          Math.abs(state.y - state.lastSyncY) > 0.02)
      ) {
        state.syncTimer = 0;
        state.lastSyncX = state.x;
        state.lastSyncY = state.y;
        state.lastSyncZ = state.z;
        net?.sendShared?.('hotBalloon', {
          x: Number(state.x.toFixed(3)),
          y: Number(state.y.toFixed(3)),
          z: Number(state.z.toFixed(3)),
          yaw: Number(state.yaw.toFixed(3)),
          burner: Number(state.burner.toFixed(2)),
          ts: Date.now()
        });
      }
    } else if (state.remoteTarget) {
      const a = Math.min(1, dt * 7.5);
      state.x += (state.remoteTarget.x - state.x) * a;
      state.y += (state.remoteTarget.y - state.y) * a;
      state.z += (state.remoteTarget.z - state.z) * a;
      const dy = Math.atan2(
        Math.sin(state.remoteTarget.yaw - state.yaw),
        Math.cos(state.remoteTarget.yaw - state.yaw)
      );
      state.yaw += dy * a;
      state.burner += (state.remoteTarget.burner - state.burner) * a;
    } else {
      state.burner += (0.18 - state.burner) * Math.min(1, dt * 4.0);
    }

    const cat = cataclysmUniforms.uCataclysm.value;
    const airRatio = T.MathUtils.clamp(clearance() / 2.0, 0, 1);
    const bob = airRatio * Math.sin(t * 1.15) * 0.09;
    const swayX = airRatio * Math.sin(t * 0.72) * 0.032 - state.vz * 0.008;
    const swayZ = airRatio * Math.cos(t * 0.65) * 0.032 + state.vx * 0.008;

    if (cat > 0.005) {
      // Deflated, charred, toppled sideways onto the burnt launch pad
      const k = Math.min(1, cat * 1.25);
      balloonRoot.position.set(
        T.MathUtils.lerp(state.x, bp.x, k),
        T.MathUtils.lerp(state.y + bob, padY - 0.14, k),
        T.MathUtils.lerp(state.z, bp.z, k)
      );
      balloonRoot.rotation.set(
        T.MathUtils.lerp(swayX, 1.18, k),
        state.yaw + k * 0.42,
        T.MathUtils.lerp(swayZ, 0.56, k)
      );
      balloonRoot.scale.set(1 + k * 0.16, 1 - k * 0.52, 1 + k * 0.12);
      flameMesh.visible = k < 0.25;
      burnerLight.intensity = (1.0 + state.burner * 2.6) * Math.max(0, 1 - k * 2.2);
      for (let i = 0; i < balloonMats.length; i++) {
        const bm = balloonMats[i];
        bm.mat.color.copy(bm.origColor).lerp(new T.Color('#190d0c'), k * 0.92);
        if (bm.mat.emissive && bm.origEmissive) {
          bm.mat.emissive.copy(bm.origEmissive).lerp(new T.Color('#4a1006'), k * 0.55);
          bm.mat.emissiveIntensity = T.MathUtils.lerp(bm.origEmissiveIntensity, 0.42, k);
        }
      }
      ctrlBar.hidden = true;
    } else {
      balloonRoot.position.set(state.x, state.y + bob, state.z);
      balloonRoot.rotation.set(swayX, state.yaw, swayZ);
      balloonRoot.scale.set(1, 1, 1);
      flameMesh.visible = true;
      for (let i = 0; i < balloonMats.length; i++) {
        const bm = balloonMats[i];
        bm.mat.color.copy(bm.origColor);
        if (bm.mat.emissive && bm.origEmissive) {
          bm.mat.emissive.copy(bm.origEmissive);
          bm.mat.emissiveIntensity = bm.origEmissiveIntensity;
        }
      }
      // Burner flame & light glow
      const fScale = 0.62 + state.burner * 1.15 + Math.sin(t * 24) * 0.08;
      flameMesh.scale.set(0.85 + state.burner * 0.45, fScale, 0.85 + state.burner * 0.45);
      flameMat.opacity = 0.35 + state.burner * 0.62;
      burnerLight.intensity = 1.0 + state.burner * 2.6 + Math.sin(t * 18) * 0.25;
    }

    // step out automatically once the balloon has parked
    if (state.exitOnLand && state.localSeat !== -1 && !(state.auto && isAuthority()) && !awayFromPad() && altitude() < 0.2) {
      state.exitOnLand = false;
      onAutoLanded?.();
    }

    if (!ctrlBar.hidden && bcAltTxt) {
      bcAltTxt.textContent = `${Math.round(altitude())} m`;
      const label = clearance() <= STEP_OUT_MAX ? 'Step out (F)' : 'Back to pad (F)';
      if (bcLandBtn.textContent !== label) bcLandBtn.textContent = label;
    }
  }

  function getPrompt(px, pz) {
    if (cataclysmUniforms.uCataclysm.value > 0.2) return '';
    if (state.localSeat !== -1) {
      if (state.exitOnLand && awayFromPad()) return 'Returning to the launch pad… · [F] keep flying';
      return clearance() <= STEP_OUT_MAX
        ? 'Hold [Space] to Ascend · [WASD] steer · [F] Step out here'
        : 'Flying Balloon · [Space] Rise · [C] Lower · [WASD] glide · [F] Fly back to the pad';
    }
    if (canLocalBoard(px, pz)) {
      return state.partnerSeat !== -1 ? 'Press [E] to hop into the balloon with your friend' : 'Press [E] to board 2-Seater Hot Air Balloon';
    }
    if (nearEmptyPad(px, pz)) return 'Call the balloon back';
    return '';
  }

  return {
    state,
    balloonRoot,
    canLocalBoard,
    boardLocal,
    leaveLocal,
    swapSeat,
    applyRemoteState,
    setLandHandler(fn) {
      onLandClick = fn;
    },
    requestLanding,
    cancelLanding,
    onLandRequest,
    isReturning: () => !!state.exitOnLand,
    setAutoLandedHandler(fn) {
      onAutoLanded = fn;
    },
    setPartnerSeat(s) {
      state.partnerSeat = typeof s === 'number' ? s : -1;
      if (state.partnerSeat !== -1 && state.localSeat === -1) state.auto = false; // they fly it now
      if (isEmpty() && clearance() > STEP_OUT_MAX) state.auto = true; // left in mid-air (or lost connection): home it goes
      if (state.partnerSeat === -1 && state.localSeat === 1) {
        // the pilot stepped out: the passenger takes over
        state.localSeat = 0;
        state.remoteTarget = null;
        net?.sendEvent?.('balloonBoard', { seat: 0 });
        toast?.('🎈 The balloon is yours now — Space to rise, WASD to glide', 3200);
      }
    },
    callHome,
    callFromPad: (px, pz) => nearEmptyPad(px, pz) && callHome(),
    yieldSeat,
    isLocalAboard() {
      return state.localSeat !== -1;
    },
    getLocalSeat() {
      return state.localSeat;
    },
    getPartnerSeat() {
      return state.partnerSeat;
    },
    getSeatWorldTransform,
    getPrompt,
    altitude,
    update
  };
}
