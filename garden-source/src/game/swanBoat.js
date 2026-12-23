import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cataclysmUniforms } from '../art/materials.js';
import { isHullWaterValid, slideOffShore } from './boatHull.js';
import {
  WATER_LEVEL,
  SWAN_LAKE,
  isSwanBoatWaterValid,
  isOnSwanPier,
  lakeSignedDistance,
  getGroundHeight
} from '../../layout.js';

const BOAT_SCALE = 0.0175;
const BOAT_WATER_Y = WATER_LEVEL + 0.045;

// Side-by-side padded bench coordinates measured inside swanboat.glb at scale 0.0175
const SEAT_LOCAL_OFFSETS = [
  { x: -0.42, y: 0.14, z: -0.26 }, // Seat 0: Driver (left)
  { x: +0.42, y: 0.14, z: -0.26 }  // Seat 1: Passenger (right)
];

// 24 Scenic Floating Lotus Lanterns tracing ALL multi-path channels of the 10x Swan Lake Archipelago!
const LOTUS_LANTERN_SPOTS = [
  // Original Moon Island Loop
  [31.5, -10.5],
  [38.5, -13.4],
  [45.8, -10.8],
  [48.2, -3.2],
  [45.6, 5.2],
  [38.6, 8.8],
  [31.4, 5.8],
  [29.2, -5.8],
  // West-to-Blossom & Central Blossom Channel
  [54.5, -6.5],
  [58.5, -18.5],
  // Right under the Joseon Stone Arch Water-Gate Bridge (73, -29.5)!
  [73.0, -25.0],
  [73.0, -34.0],
  // Through the Crescent Moon Stone Water-Arch (52.5, -39.5) into Wishing Rock Bay!
  [52.5, -39.5],
  [48.5, -49.5],
  [65.5, -62.0],
  [79.5, -52.5],
  // Around Starlight Floating Water Pavilion Isle (98, -15)
  [84.5, -14.5],
  [97.0, -28.0],
  [112.0, -16.0],
  [104.0, -2.5],
  // Emerald Waterfall Cliff Cove (126, -52)
  [116.0, -36.5],
  [116.5, -56.0],
  // Southern Whispering Bamboo & Giant Koi Lagoon (84, 7.5)
  [69.0, 6.5],
  [92.5, 11.5]
];

export function createSwanBoat({ scene, lib, net, onLanternLit, toast, chime }) {
  const boatRoot = new T.Group();
  const state = {
    x: SWAN_LAKE.dockBoatX,
    z: SWAN_LAKE.dockBoatZ,
    yaw: SWAN_LAKE.dockBoatYaw,
    speed: 0,
    steer: 0,
    localSeat: -1,   // -1 not aboard, 0 driver (left), 1 passenger (right)
    partnerSeat: -1, // -1 not aboard, 0 or 1
    remoteTarget: null,
    pedalPhase: 0,
    wakeTimer: 0,
    syncTimer: 0,
    lastSyncX: SWAN_LAKE.dockBoatX,
    lastSyncZ: SWAN_LAKE.dockBoatZ,
    lastSyncYaw: SWAN_LAKE.dockBoatYaw,
    // Autopilot when an empty boat is called by a bell: { where, wps: [{x,z}], i, tx, tz, tyaw, settle, timer }
    auto: null,
    // Pedal-together: the passenger's pedalling, received by the steering client { t, s, b, at }
    partnerPedal: null,
    pedalSent: { t: 0, s: 0, b: false, at: 0 },
    togetherToastAt: -1e9,
    // pedalling without getting anywhere: offer a reset
    blockedFor: 0,
    stuckUntil: 0,
    ignoreRemoteUntil: 0
  };
  const STUCK_AFTER = 2; // s of pedalling on the spot
  const PEDAL_STALE_MS = 900;

  const DOCKS = {
    pier: { x: SWAN_LAKE.dockBoatX, z: SWAN_LAKE.dockBoatZ, yaw: SWAN_LAKE.dockBoatYaw, label: 'the Pier' },
    island: { x: SWAN_LAKE.islandDockX, z: SWAN_LAKE.islandDockZ, yaw: SWAN_LAKE.islandDockYaw, label: 'Moon Island' }
  };

  boatRoot.position.set(state.x, BOAT_WATER_Y, state.z);
  boatRoot.rotation.y = state.yaw;
  scene.add(boatRoot);

  // Quick lightweight fallback hull shown strictly until swanboat.glb loads
  const fallbackHull = new T.Mesh(
    new T.BoxGeometry(1.4, 0.45, 3.0),
    new T.MeshStandardMaterial({ color: '#f4efe8', roughness: 0.5 })
  );
  fallbackHull.position.y = 0.28;
  boatRoot.add(fallbackHull);

  let pedalPivot = null;
  const boatMats = [];
  const boatCharColor = new T.Color('#161112');
  const loader = new GLTFLoader();
  loader.load(
    './assets/models/swanboat.glb',
    (gltf) => {
      fallbackHull.visible = false;
      const model = gltf.scene;
      model.scale.setScalar(BOAT_SCALE);
      model.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          if (child.material && !Array.isArray(child.material)) {
            child.material = child.material.clone();
            if (child.material.color) {
              child.material.userData._origCol = child.material.color.clone();
              child.material.userData._origRough = typeof child.material.roughness === 'number' ? child.material.roughness : 0.6;
              boatMats.push(child.material);
            }
          }
        }
      });
      boatRoot.add(model);

      // Wrap pedal node in an accurately centered pivot so pedaling spins cleanly in place
      model.updateMatrixWorld(true);
      let rawPedal = null;
      model.traverse((n) => {
        if (!rawPedal && /pedal/i.test(n.name || '')) rawPedal = n;
      });
      if (rawPedal && rawPedal.parent) {
        const box = new T.Box3().setFromObject(rawPedal);
        const worldCenter = new T.Vector3();
        box.getCenter(worldCenter);
        const parent = rawPedal.parent;
        parent.worldToLocal(worldCenter);
        pedalPivot = new T.Group();
        pedalPivot.position.copy(worldCenter);
        parent.add(pedalPivot);
        pedalPivot.attach(rawPedal);
      }
    },
    undefined,
    (err) => {
      console.warn('[swanBoat] failed to load ./assets/models/swanboat.glb', err);
    }
  );

  // Build 8 Floating Lotus Lanterns with glowing golden/blossom petals
  const lanternGroup = new T.Group();
  scene.add(lanternGroup);
  const padMat = new T.MeshStandardMaterial({ color: '#397b4c', roughness: 0.85, metalness: 0.04 });
  const petalMat = new T.MeshStandardMaterial({
    color: '#ffd0e2',
    emissive: '#f48fb1',
    emissiveIntensity: 0.55,
    roughness: 0.35
  });
  const coreMat = new T.MeshStandardMaterial({
    color: '#fff2cc',
    emissive: '#ffbe5c',
    emissiveIntensity: 1.4,
    roughness: 0.2
  });
  const padGeo = new T.CylinderGeometry(0.46, 0.48, 0.03, 12);
  const petalGeo = new T.ConeGeometry(0.11, 0.24, 5);
  const coreGeo = new T.SphereGeometry(0.12, 10, 8);
  const haloGeo = new T.RingGeometry(0.32, 0.44, 18);
  haloGeo.rotateX(-Math.PI / 2);

  const lanterns = LOTUS_LANTERN_SPOTS.map(([lx, lz], idx) => {
    const g = new T.Group();
    g.position.set(lx, WATER_LEVEL + 0.025, lz);
    return {
      idx,
      x: lx,
      z: lz,
      group: g,
      cooldown: 0,
      pulse: 0
    };
  });

  // All 24 lanterns draw as 4 instanced meshes. instanceColor carries each lantern's own glow:
  // it scales the core's emissive light and the halo's opacity.
  coreGeo.translate(0, 0.14, 0);
  haloGeo.translate(0, 0.02, 0);
  const petalPose = new T.Object3D();
  const petalGeos = [];
  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * Math.PI * 2;
    petalPose.position.set(Math.cos(a) * 0.20, 0.12, Math.sin(a) * 0.20);
    petalPose.rotation.set(Math.sin(a) * 0.65, 0, -Math.cos(a) * 0.65);
    petalPose.updateMatrix();
    petalGeos.push(petalGeo.clone().applyMatrix4(petalPose.matrix));
  }
  coreMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', '')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor;');
  };
  const haloMat = new T.MeshBasicMaterial({ color: '#ffd670', transparent: true, depthWrite: false });
  haloMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.a *= vColor.r;');
  };
  const makeLanternInst = (geo, mat, tinted) => {
    const inst = new T.InstancedMesh(geo, mat, lanterns.length);
    inst.frustumCulled = false;
    inst.layers.set(1);
    if (tinted) inst.instanceColor = new T.InstancedBufferAttribute(new Float32Array(lanterns.length * 3).fill(1), 3);
    lanternGroup.add(inst);
    return inst;
  };
  const padInst = makeLanternInst(padGeo, padMat, false);
  const petalInst = makeLanternInst(mergeGeometries(petalGeos, false), petalMat, false);
  const coreInst = makeLanternInst(coreGeo, coreMat, true);
  const haloInst = makeLanternInst(haloGeo, haloMat, true);
  petalGeos.forEach((g) => g.dispose());
  const haloMatrix = new T.Matrix4();
  const haloScale = new T.Vector3();

  function getSeatWorldTransform(seatIdx) {
    const idx = seatIdx === 1 ? 1 : 0;
    const off = SEAT_LOCAL_OFFSETS[idx];
    const cosY = Math.cos(state.yaw);
    const sinY = Math.sin(state.yaw);
    const wx = state.x + off.x * cosY + off.z * sinY;
    const wz = state.z - off.x * sinY + off.z * cosY;
    return {
      x: wx,
      y: boatRoot.position.y + off.y,
      z: wz,
      yaw: state.yaw
    };
  }

  function canLocalBoard(px, pz) {
    if (cataclysmUniforms.uCataclysm.value > 0.2) return false;
    if (state.localSeat !== -1) return false;
    const distBoat = Math.hypot(px - state.x, pz - state.z);
    const nearDocked =
      isOnSwanPier(px, pz, 0.35, 0.35) &&
      px >= SWAN_LAKE.pierX1 - 2.3 &&
      distBoat <= 5.8;
    // Only from the island's west landing — keeps the boat prompt from hijacking the campfire clearing
    const nearIsland =
      Math.hypot(px - SWAN_LAKE.islandX, pz - SWAN_LAKE.islandZ) <= SWAN_LAKE.islandR + 0.8 &&
      distBoat <= 4.6;
    return nearDocked || nearIsland || distBoat <= 3.6;
  }

  function pickAvailableSeat() {
    if (state.partnerSeat !== 0) return 0;
    if (state.partnerSeat !== 1) return 1;
    return -1;
  }

  function boardLocal(px, pz) {
    if (!canLocalBoard(px, pz)) return false;
    const seat = pickAvailableSeat();
    if (seat < 0) {
      toast?.('Both Swan Boat seats are occupied!');
      return false;
    }
    state.localSeat = seat;
    state.auto = null;
    state.exitOnDock = false;
    state.partnerPedal = null;
    net?.sendEvent?.('boatBoard', { seat });
    const roleLabel =
      seat === 0 ? 'Driver Seat (WASD / Stick to steer)' : state.partnerSeat === 0 ? 'Passenger Seat · pedal together with W' : 'Passenger Seat';
    toast?.(`🦢 Boarded Swan Boat · ${roleLabel}`);
    chime?.([587.33]);
    return true;
  }

  function findDisembarkSpot() {
    // Near Moonlight Pier -> step smoothly onto pier deck
    if (Math.hypot(state.x - SWAN_LAKE.pierX1, state.z - SWAN_LAKE.pierZ) <= 5.4) {
      return {
        x: SWAN_LAKE.pierX1 - 0.75,
        y: SWAN_LAKE.pierY,
        z: SWAN_LAKE.pierZ
      };
    }
    // Near Moon Island -> step onto Moon Island shore facing center
    const dIsland = Math.hypot(state.x - SWAN_LAKE.islandX, state.z - SWAN_LAKE.islandZ);
    if (dIsland <= SWAN_LAKE.islandR + 4.0) {
      const dx = (state.x - SWAN_LAKE.islandX) / Math.max(0.01, dIsland);
      const dz = (state.z - SWAN_LAKE.islandZ) / Math.max(0.01, dIsland);
      const ix = SWAN_LAKE.islandX + dx * (SWAN_LAKE.islandR - 1.15);
      const iz = SWAN_LAKE.islandZ + dz * (SWAN_LAKE.islandR - 1.15);
      return { x: ix, y: getGroundHeight(ix, iz), z: iz };
    }
    // Deep lake (fast travel away mid-cruise): a partner still aboard keeps the boat,
    // otherwise the empty boat sails itself home to the pier
    if (state.partnerSeat === -1) callTo('pier');
    return {
      x: SWAN_LAKE.pierX1 - 0.75,
      y: SWAN_LAKE.pierY,
      z: SWAN_LAKE.pierZ
    };
  }

  const nearADock = () =>
    Math.hypot(state.x - SWAN_LAKE.pierX1, state.z - SWAN_LAKE.pierZ) <= 5.4 ||
    Math.hypot(state.x - SWAN_LAKE.islandX, state.z - SWAN_LAKE.islandZ) <= SWAN_LAKE.islandR + 4.0;
  const isAuthority = () => state.localSeat === 0 || state.partnerSeat === -1;
  let onAutoDocked = null;
  const nearestDockKey = () =>
    Math.hypot(state.x - DOCKS.island.x, state.z - DOCKS.island.z) < Math.hypot(state.x - DOCKS.pier.x, state.z - DOCKS.pier.z) ? 'island' : 'pier';

  function startRideHome() {
    const where = nearestDockKey();
    const dock = DOCKS[where];
    state.auto = { where, wps: planRoute(state.x, state.z, dock), i: 0, dock, settle: 0, timer: 0, riders: true };
    state.remoteTarget = null;
    return dock;
  }
  /**
   * Ask to get out. Beside the pier/island → 'now'. Out on the lake the boat sails itself to the
   * nearest mooring first: 'auto' when this client steers it, 'asked' when the partner is driving.
   */
  function requestDock() {
    if (state.localSeat === -1) return 'none';
    if (nearADock()) return 'now';
    state.exitOnDock = true;
    if (isAuthority()) {
      const dock = startRideHome();
      toast?.(`🦢 Sailing to ${dock.label}… (F again to keep cruising)`, 3200);
      return 'auto';
    }
    net?.sendEvent?.('boatDockReq', {});
    toast?.('🦢 Asked the driver to head for the nearest mooring', 3000);
    return 'asked';
  }
  function cancelDock() {
    if (state.auto?.riders) state.auto = null;
    state.exitOnDock = false;
  }
  function onDockRequest(name) {
    if (state.localSeat !== 0 || state.auto || nearADock()) return;
    const dock = startRideHome();
    toast?.(`🦢 ${name} asked to go ashore — sailing to ${dock.label} (F to keep cruising)`, 3800);
  }

  function leaveLocal() {
    if (state.localSeat === -1) return null;
    state.localSeat = -1;
    state.exitOnDock = false;
    if (state.auto?.riders) state.auto = null;
    state.speed = 0;
    const spot = findDisembarkSpot();
    net?.sendEvent?.('boatLeave', { x: state.x, z: state.z, yaw: state.yaw });
    net?.sendShared?.('swanBoat', {
      x: Number(state.x.toFixed(3)),
      z: Number(state.z.toFixed(3)),
      yaw: Number(state.yaw.toFixed(3)),
      speed: 0,
      ts: Date.now()
    });
    toast?.(
      Math.hypot(spot.x - SWAN_LAKE.islandX, spot.z - SWAN_LAKE.islandZ) < 5
        ? '🏝️ Stepped onto Moon Island!'
        : '🦢 Docked gently back at the Pier'
    );
    chime?.([440]);
    return spot;
  }

  function swapSeat() {
    if (state.localSeat === -1) return false;
    const other = state.localSeat === 0 ? 1 : 0;
    if (state.partnerSeat === other) {
      toast?.('Your companion is in that seat — sail together!');
      return false;
    }
    state.localSeat = other;
    state.speed = 0;
    state.partnerPedal = null;
    net?.sendEvent?.('boatBoard', { seat: other });
    toast?.(other === 0 ? '🦢 Switched to Driver Seat' : '💐 Switched to Passenger Seat');
    return true;
  }

  /**
   * Both players grabbed the same seat at the same moment (each client saw the boat empty).
   * The caller decides who gives way; the one who yields slides into the other seat.
   */
  function yieldSeat() {
    if (state.localSeat === -1) return false;
    const other = state.localSeat === 0 ? 1 : 0;
    state.localSeat = other;
    state.partnerPedal = null;
    net?.sendEvent?.('boatBoard', { seat: other });
    toast?.(other === 1 ? '💐 Your friend took the driver seat — you are the passenger (W pedals too)' : '🦢 You are steering the Swan Boat', 3200);
    return true;
  }

  /** passenger → steering client: how hard this player is pedalling (latest value wins) */
  function sendPedal(input, force = false) {
    const q = (v) => Math.round(T.MathUtils.clamp(v || 0, -1, 1) * 10) / 10;
    const tq = q(input?.throttle);
    const sq = q(input?.steer);
    const b = !!input?.boost;
    const last = state.pedalSent;
    const now = performance.now();
    const changed = tq !== last.t || sq !== last.s || b !== last.b;
    const active = tq !== 0 || sq !== 0;
    // send on change, and keep refreshing while pedalling so the receiver knows it is still live
    if (!force && !changed && !(active && now - last.at > 300)) return;
    state.pedalSent = { t: tq, s: sq, b, at: now };
    net?.sendShared?.('boatPedal', { t: tq, s: sq, b, ts: Date.now() });
  }

  function applyPartnerPedal(v) {
    if (!v || typeof v.t !== 'number') return;
    state.partnerPedal = { t: v.t, s: Number(v.s) || 0, b: !!v.b, at: performance.now() };
  }

  function syncShared() {
    state.lastSyncX = state.x;
    state.lastSyncZ = state.z;
    state.lastSyncYaw = state.yaw;
    net?.sendShared?.('swanBoat', {
      x: Number(state.x.toFixed(3)),
      z: Number(state.z.toFixed(3)),
      yaw: Number(state.yaw.toFixed(3)),
      speed: Number(state.speed.toFixed(2)),
      ts: Date.now()
    });
  }

  /** Where the boat is right now: 'pier' | 'island' | 'lake' (plus 'coming' while on autopilot). */
  function whereIs() {
    if (state.auto) return 'coming';
    for (const key of ['pier', 'island']) {
      const d = DOCKS[key];
      if (Math.hypot(state.x - d.x, state.z - d.z) < 1.6) return key;
    }
    return 'lake';
  }

  // Plan an open-water route that swings around Moon Island and glides into the dock along its final heading
  function planRoute(fromX, fromZ, dock) {
    const ax = dock.x - Math.sin(dock.yaw) * 2.6;
    const az = dock.z - Math.cos(dock.yaw) * 2.6;
    const clear = SWAN_LAKE.islandR + 2.3;
    const route = [];
    const addLeg = (x0, z0, x1, z1, depth) => {
      // closest point on the segment to the island centre
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len2 = Math.max(1e-6, dx * dx + dz * dz);
      const u = T.MathUtils.clamp(((SWAN_LAKE.islandX - x0) * dx + (SWAN_LAKE.islandZ - z0) * dz) / len2, 0, 1);
      const cx = x0 + dx * u - SWAN_LAKE.islandX;
      const cz = z0 + dz * u - SWAN_LAKE.islandZ;
      const cd = Math.hypot(cx, cz);
      if (depth < 3 && cd < clear && u > 0.02 && u < 0.98) {
        let nx = cd > 0.01 ? cx / cd : -dz / Math.sqrt(len2);
        let nz = cd > 0.01 ? cz / cd : dx / Math.sqrt(len2);
        const wx = SWAN_LAKE.islandX + nx * (clear + 0.7);
        const wz = SWAN_LAKE.islandZ + nz * (clear + 0.7);
        addLeg(x0, z0, wx, wz, depth + 1);
        addLeg(wx, wz, x1, z1, depth + 1);
      } else {
        route.push({ x: x1, z: z1 });
      }
    };
    const useApproach = isHullWaterValid(ax, az, dock.yaw) && Math.hypot(fromX - dock.x, fromZ - dock.z) > 3.2;
    if (useApproach) {
      addLeg(fromX, fromZ, ax, az, 0);
      addLeg(ax, az, dock.x, dock.z, 0);
    } else {
      addLeg(fromX, fromZ, dock.x, dock.z, 0);
    }
    return route;
  }

  /**
   * Call the empty boat to a dock ('pier' | 'island'). Returns 'ok' | 'here' | 'busy'.
   * The caller's client steers it and streams the motion to the partner.
   */
  function callTo(where) {
    const dock = DOCKS[where];
    if (!dock) return 'busy';
    if (state.localSeat !== -1 || state.partnerSeat !== -1) return 'busy';
    if (!state.auto && Math.hypot(state.x - dock.x, state.z - dock.z) < 1.0) return 'here';
    state.auto = { where, wps: planRoute(state.x, state.z, dock), i: 0, dock, settle: 0, timer: 0 };
    state.remoteTarget = null;
    return 'ok';
  }

  function cancelAuto() {
    state.auto = null;
  }

  function updateAutopilot(dt) {
    const a = state.auto;
    a.timer += dt;
    const dock = a.dock;
    const wp = a.wps[Math.min(a.i, a.wps.length - 1)];
    const moor = () => {
      state.x = dock.x;
      state.z = dock.z;
      state.yaw = dock.yaw;
      state.speed = 0;
      state.steer = 0;
      state.auto = null;
      syncShared();
      if (!a.riders) toast?.(`🦢 The Swan Boat is waiting at ${dock.label}`, 2600);
      chime?.([587.33, 783.99]);
    };
    const last = a.i >= a.wps.length - 1;
    const dx = wp.x - state.x;
    const dz = wp.z - state.z;
    const dist = Math.hypot(dx, dz);

    // an island in the way: after a few seconds without getting closer, skip the rest of the trip
    if (a.i !== a.legI || dist < a.closest - 0.2) {
      a.legI = a.i;
      a.closest = dist;
      a.lostFor = 0;
    } else {
      a.lostFor += dt;
    }
    if (a.settle <= 0 && (a.lostFor > 4 || a.timer > 50)) {
      moor();
      return;
    }

    if (a.settle > 0 || (last && dist < 0.4)) {
      // final glide into the mooring
      a.settle += dt;
      const k = Math.min(1, dt * 2.4);
      state.x += (dock.x - state.x) * k;
      state.z += (dock.z - state.z) * k;
      state.yaw += Math.atan2(Math.sin(dock.yaw - state.yaw), Math.cos(dock.yaw - state.yaw)) * k;
      state.speed *= Math.max(0, 1 - dt * 4);
      if (a.settle > 1.4) moor();
      return;
    }
    if (!last && dist < 1.3) {
      a.i += 1;
      return;
    }
    const want = Math.atan2(dx, dz);
    const err = Math.atan2(Math.sin(want - state.yaw), Math.cos(want - state.yaw));
    const turn = T.MathUtils.clamp(err, -1.7 * dt, 1.7 * dt);
    state.yaw += turn;
    state.steer += (T.MathUtils.clamp(err * 1.4, -1, 1) - state.steer) * Math.min(1, dt * 5);
    const cruise = last ? Math.min(3.6, 0.7 + dist * 0.9) : 5.4;
    const target = cruise * Math.max(0.25, Math.cos(err));
    state.speed += (target - state.speed) * Math.min(1, dt * 2.2);
    const nx = state.x + Math.sin(state.yaw) * state.speed * dt;
    const nz = state.z + Math.cos(state.yaw) * state.speed * dt;
    // planned routes stay in open water; the check is a safety net near shores
    if (isSwanBoatWaterValid(nx, nz) || lakeSignedDistance(nx, nz) < lakeSignedDistance(state.x, state.z)) {
      state.x = nx;
      state.z = nz;
    } else {
      state.speed *= 0.5;
    }
    state.syncTimer += dt;
    if (state.syncTimer >= 0.1) {
      state.syncTimer = 0;
      syncShared();
    }
  }

  /** Back to the pier at once, whatever state the boat is in. Riders keep their seats. */
  function reset() {
    Object.assign(state, {
      x: DOCKS.pier.x,
      z: DOCKS.pier.z,
      yaw: DOCKS.pier.yaw,
      speed: 0,
      steer: 0,
      auto: null,
      remoteTarget: null,
      partnerPedal: null,
      exitOnDock: false,
      blockedFor: 0,
      stuckUntil: 0,
      // positions sent just before the other player heard about the reset
      ignoreRemoteUntil: performance.now() + 1500
    });
    syncShared();
  }
  const isStuck = () => performance.now() < state.stuckUntil;

  /** someone here is pedalling but the boat does not move */
  function watchForStuck(dt, driveInput, moved) {
    if (state.localSeat === -1 || state.auto) {
      state.blockedFor = 0;
      state.stuckUntil = 0;
      return;
    }
    const speed = moved / Math.max(dt, 1e-3);
    if (speed > 1.2) {
      state.blockedFor = 0;
      state.stuckUntil = 0;
    } else if (Math.abs(driveInput?.throttle || 0) < 0.3) {
      state.blockedFor = 0;
    } else if (speed < 0.4) {
      state.blockedFor += dt;
      if (state.blockedFor > STUCK_AFTER) state.stuckUntil = performance.now() + 8000;
    }
  }

  function applyRemoteState(payload) {
    if (!payload || typeof payload.x !== 'number') return;
    if ((state.localSeat !== -1 && isAuthority()) || (state.auto && isAuthority())) return; // local steering / autopilot is authoritative
    if (performance.now() < state.ignoreRemoteUntil && Math.hypot(payload.x - DOCKS.pier.x, payload.z - DOCKS.pier.z) > 4) return;
    state.remoteTarget = {
      x: payload.x,
      z: payload.z,
      yaw: typeof payload.yaw === 'number' ? payload.yaw : state.yaw,
      speed: typeof payload.speed === 'number' ? payload.speed : 0
    };
  }

  function update(rawDt, t, driveInput = null, pond = null) {
    // Clamp dt so brief frame spikes never jump/stutter the Swan Boat!
    const dt = Math.min(rawDt, 0.05);
    const fromX = state.x;
    const fromZ = state.z;
    // Whoever is aboard and holds authority steers (the driver seat, or either seat when riding alone).
    // A passenger next to a driver pedals too: their input travels to the steering client.
    const steering = state.localSeat !== -1 && isAuthority();
    if (state.localSeat !== -1 && !steering) sendPedal(driveInput);
    if (state.auto && isAuthority()) {
      updateAutopilot(dt);
    } else if (steering) {
      const pp =
        state.partnerSeat !== -1 && state.partnerPedal && performance.now() - state.partnerPedal.at < PEDAL_STALE_MS
          ? state.partnerPedal
          : null;
      const myT = T.MathUtils.clamp(driveInput?.throttle || 0, -1, 1);
      const myS = T.MathUtils.clamp(driveInput?.steer || 0, -1, 1);
      const throttle = T.MathUtils.clamp(myT + (pp?.t || 0), -1, 1);
      const steerIn = T.MathUtils.clamp(myS + (pp?.s || 0), -1, 1);
      const together = !!pp && myT > 0.3 && pp.t > 0.3;
      if (together && t - state.togetherToastAt > 45) {
        state.togetherToastAt = t;
        toast?.('💞 Pedalling together — the swan glides faster!', 2600);
      }
      const boost = (driveInput?.boost || pp?.b ? 1.38 : 1.0) * (together ? 1.22 : 1.0);

      const targetSpeed = (throttle >= 0 ? throttle * 6.5 : throttle * 2.6) * boost;
      state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 3.4);
      const steerScale = Math.abs(state.speed) > 0.25 ? 1.15 : 0.72;
      const steerSign = state.speed < -0.2 ? -1 : 1;
      state.steer += (steerIn - state.steer) * Math.min(1, dt * 6.5);
      state.yaw += state.steer * steerScale * steerSign * dt;
      slideOffShore(state, dt);

      if (Math.abs(state.speed) > 0.02) {
        const vx = Math.sin(state.yaw) * state.speed * dt;
        const vz = Math.cos(state.yaw) * state.speed * dt;
        const nx = state.x + vx;
        const nz = state.z + vz;
        if (isHullWaterValid(nx, nz, state.yaw)) {
          state.x = nx;
          state.z = nz;
        } else if (isHullWaterValid(nx, state.z, state.yaw)) {
          state.x = nx;
          state.speed *= 0.82;
        } else if (isHullWaterValid(state.x, nz, state.yaw)) {
          state.z = nz;
          state.speed *= 0.82;
        } else {
          // Smooth gentle shoreline deceleration (never snap-reverse!)
          state.speed *= Math.max(0, 1 - dt * 6.5);
        }
      }

      // Broadcast swan boat transform at ~12 Hz when moving
      state.syncTimer += dt;
      if (
        state.syncTimer >= 0.08 &&
        (Math.hypot(state.x - state.lastSyncX, state.z - state.lastSyncZ) > 0.02 ||
          Math.abs(state.yaw - state.lastSyncYaw) > 0.015 ||
          Math.abs(state.speed) > 0.05)
      ) {
        state.syncTimer = 0;
        state.lastSyncX = state.x;
        state.lastSyncZ = state.z;
        state.lastSyncYaw = state.yaw;
        net?.sendShared?.('swanBoat', {
          x: Number(state.x.toFixed(3)),
          z: Number(state.z.toFixed(3)),
          yaw: Number(state.yaw.toFixed(3)),
          speed: Number(state.speed.toFixed(2)),
          ts: Date.now()
        });
      }
    } else if (state.remoteTarget) {
      // Smoothly follow remote driver
      // a long way off (a reset or a mooring elsewhere): go there at once instead of racing across the lake
      const far = Math.hypot(state.remoteTarget.x - state.x, state.remoteTarget.z - state.z) > 8;
      const lerpAlpha = far ? 1 : Math.min(1, dt * 8.0);
      state.x += (state.remoteTarget.x - state.x) * lerpAlpha;
      state.z += (state.remoteTarget.z - state.z) * lerpAlpha;
      const diffYaw = Math.atan2(
        Math.sin(state.remoteTarget.yaw - state.yaw),
        Math.cos(state.remoteTarget.yaw - state.yaw)
      );
      state.yaw += diffYaw * lerpAlpha;
      state.speed += (state.remoteTarget.speed - state.speed) * lerpAlpha;
      state.steer *= Math.max(0, 1 - dt * 6);
    } else {
      state.speed *= Math.max(0, 1 - dt * 3.0);
      state.steer *= Math.max(0, 1 - dt * 5.0);
    }

    watchForStuck(dt, driveInput, Math.hypot(state.x - fromX, state.z - fromZ));

    // step ashore automatically once the boat has moored
    if (state.exitOnDock && state.localSeat !== -1 && !(state.auto && isAuthority()) && nearADock() && Math.abs(state.speed) < 0.35) {
      state.exitOnDock = false;
      onAutoDocked?.();
    }

    // Gentle floating bob + turn lean (or capsized, charred & half-sunk wreck during Cataclysm!)
    const cat = cataclysmUniforms.uCataclysm.value;
    const bob = Math.sin(t * 2.1 + state.x * 0.4) * 0.026 * (1 - cat * 0.7);
    boatRoot.position.set(state.x, BOAT_WATER_Y + bob - cat * 0.42, state.z);
    boatRoot.rotation.set(
      T.MathUtils.clamp(-state.speed * 0.012, -0.05, 0.05) + cat * 0.36,
      state.yaw,
      T.MathUtils.clamp(state.steer * 0.042, -0.06, 0.06) + cat * 0.92
    );
    for (let i = 0; i < boatMats.length; i++) {
      const m = boatMats[i];
      if (m.userData._origCol) m.color.copy(m.userData._origCol).lerp(boatCharColor, cat * 0.94);
      if (typeof m.roughness === 'number' && typeof m.userData._origRough === 'number') {
        m.roughness = T.MathUtils.lerp(m.userData._origRough, 0.97, cat);
      }
    }
    lanternGroup.visible = cat < 0.25;

    if (pedalPivot) {
      state.pedalPhase += dt * (1.2 + Math.abs(state.speed) * 2.2);
      if (Math.abs(state.speed) > 0.15) {
        pedalPivot.rotation.x = state.pedalPhase;
      }
    }

    // Soft wake ripples behind boat while cruising
    if (pond && Math.abs(state.speed) > 0.55 && (state.localSeat !== -1 || state.auto || state.remoteTarget)) {
      state.wakeTimer += dt;
      if (state.wakeTimer >= 0.28) {
        state.wakeTimer = 0;
        const backX = state.x - Math.sin(state.yaw) * 1.4;
        const backZ = state.z - Math.cos(state.yaw) * 1.4;
        if (lakeSignedDistance(backX, backZ) < -0.2) {
          pond.spawnRipple(backX, backZ);
        }
      }
    }

    // Animate & detect pass-through for all 8 Floating Lotus Lanterns
    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i];
      if (l.cooldown > 0) l.cooldown = Math.max(0, l.cooldown - dt);
      if (l.pulse > 0) l.pulse = Math.max(0, l.pulse - dt * 1.8);

      const bobL = Math.sin(t * 1.7 + i * 0.9) * 0.024;
      l.group.position.y = WATER_LEVEL + 0.025 + bobL;
      l.group.rotation.y = t * 0.22 + i;

      if (state.localSeat !== -1 && l.cooldown <= 0) {
        const dist = Math.hypot(state.x - l.x, state.z - l.z);
        if (dist <= 2.35) {
          l.cooldown = 18.0;
          l.pulse = 1.0;
          onLanternLit?.(l);
        }
      }

      const readyFactor = l.cooldown <= 0 ? 1.0 : 0.35;
      const glow = ((1.35 * readyFactor) + l.pulse * 2.2) / coreMat.emissiveIntensity;
      const sc = 1.0 + Math.sin(t * 2.6 + i) * 0.08 + l.pulse * 0.35;
      const haloA = (0.36 * readyFactor) + l.pulse * 0.45;
      l.group.updateMatrix();
      padInst.setMatrixAt(i, l.group.matrix);
      petalInst.setMatrixAt(i, l.group.matrix);
      coreInst.setMatrixAt(i, l.group.matrix);
      coreInst.instanceColor.setXYZ(i, glow, glow, glow);
      haloInst.setMatrixAt(i, haloMatrix.copy(l.group.matrix).scale(haloScale.set(sc, sc, sc)));
      haloInst.instanceColor.setXYZ(i, haloA, haloA, haloA);
    }
    if (lanternGroup.visible) {
      for (const inst of [padInst, petalInst, coreInst, haloInst]) inst.instanceMatrix.needsUpdate = true;
      coreInst.instanceColor.needsUpdate = true;
      haloInst.instanceColor.needsUpdate = true;
    }
  }

  function getPrompt(px, pz) {
    if (cataclysmUniforms.uCataclysm.value > 0.2) return '';
    if (state.localSeat !== -1) {
      if (isStuck()) return 'Boat stuck? Press [R] to put it back at the pier';
      if (state.exitOnDock && !nearADock()) return 'Sailing to the nearest mooring… · [F] keep cruising';
      const nearPier = Math.hypot(state.x - SWAN_LAKE.pierX1, state.z - SWAN_LAKE.pierZ) <= 5.4;
      const nearIsland =
        Math.hypot(state.x - SWAN_LAKE.islandX, state.z - SWAN_LAKE.islandZ) <= SWAN_LAKE.islandR + 4.0;
      if (nearPier) return 'Press [F] to dock at Pier · [WASD] steer · [Tab] swap seat';
      if (nearIsland) return 'Press [F] to step onto Moon Island · [WASD] steer · [Tab] swap seat';
      return isAuthority()
        ? 'Cruising Moonlight Lake · [WASD] steer · [F] sail to the nearest mooring & step out · [Tab] swap seat'
        : 'Passenger seat · [W] pedal together · [A/D] lean to steer · [F] sail to the nearest mooring & step out';
    }
    if (canLocalBoard(px, pz)) {
      return 'Press [E] to board 2-Seater Swan Boat';
    }
    return '';
  }

  return {
    state,
    boatRoot,
    lanterns,
    canLocalBoard,
    boardLocal,
    leaveLocal,
    swapSeat,
    reset,
    isStuck,
    callTo,
    cancelAuto,
    requestDock,
    cancelDock,
    onDockRequest,
    isDocking: () => !!state.exitOnDock,
    setAutoDockedHandler(fn) {
      onAutoDocked = fn;
    },
    whereIs,
    docks: DOCKS,
    applyRemoteState,
    setPartnerSeat(seatIdx) {
      state.partnerSeat = typeof seatIdx === 'number' ? seatIdx : -1;
      if (state.partnerSeat !== -1 && !state.auto?.riders) state.auto = null;
      if (state.partnerSeat === -1) state.partnerPedal = null;
      // whoever steers re-sends the boat's exact spot so the newcomer starts from the same place
      if (state.localSeat !== -1 && isAuthority()) syncShared();
    },
    yieldSeat,
    applyPartnerPedal,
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
    update
  };
}
