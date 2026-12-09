// ============================================================================
// MOON ISLAND CAMPFIRE — a cozy fire pit reached by Swan Boat.
//  • Light it (E, or cast a skill at it), it slowly burns down; fetch logs from the woodpile to keep it going
//  • Sit on the log benches and roast marshmallows: pull them out in the golden window for a perfect one
//  • Both roast golden together → "S'mores for Two"; both linger by the fire → Fireside Warmth
//  • Boat bells on the Pier and the island landing call the empty Swan Boat back (or ping a partner who's aboard)
// Everything that changes the shared world (fire state, roasting, carried logs, bells) is synced over net.
// ============================================================================
import * as T from 'three';
import { MOON_CAMPFIRE, BOAT_BELLS, getWalkableHeight } from '../../layout.js';
import { batchStaticGroup } from '../art/materials.js';

const BURN_SECONDS = 300; // full fuel → burned out
const LOG_FUEL = 0.34;
const ROAST_RATE = 0.12; // doneness per second at full heat
const GOLDEN = [0.58, 0.8];
const FIRE_REACH = 2.9;
const EMBER_COUNT = 40;

const FLAME_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FLAME_FRAG = /* glsl */ `
uniform float uTime;
uniform float uHeat;
uniform float uSeed;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  float h = vUv.y;
  float n = noise(vec2(vUv.x * 3.5 + uSeed, h * 2.6 - uTime * 2.4)) * 0.62 + noise(vec2(vUv.x * 8.0 - uSeed, h * 6.5 - uTime * 4.3)) * 0.38;
  float x = (vUv.x - 0.5) * 2.0 + (n - 0.5) * 0.7 * h;
  float width = (1.0 - pow(h, 0.8)) * (0.55 + 0.45 * smoothstep(0.0, 0.18, h));
  float body = 1.0 - smoothstep(width * 0.45, width + 0.02, abs(x));
  float top = 1.0 - smoothstep(0.25, 0.95, h + (n - 0.5) * 0.45);
  float a = body * top * smoothstep(0.0, 0.06, h);
  float core = (1.0 - smoothstep(width * 0.05, width * 0.55, abs(x))) * (1.0 - smoothstep(0.05, 0.55, h));
  vec3 col = mix(vec3(0.92, 0.22, 0.05), vec3(1.0, 0.58, 0.16), smoothstep(0.1, 0.75, a));
  col = mix(col, vec3(1.0, 0.92, 0.66), core * 0.85);
  float glow = (1.25 + core * 1.4) * uHeat;
  gl_FragColor = vec4(col * glow * a, a);
}`;

export function createMoonIsland({ scene, camera, lib, fx, net, player, getPartner, getPartnerName, swanBoat, progress, toast, banner, chime, onRefreshHud }) {
  const cf = MOON_CAMPFIRE;
  const { materials, textures } = lib;
  const baseY = getWalkableHeight(cf.x, cf.z);
  const colliders = [];

  // ---------------------------------------------------------------- static art
  const stat = new T.Group();
  const stoneMat = materials.stoneMat;
  const woodMat = materials.woodMat;
  const woodDark = materials.woodDarkMat || woodMat;
  const ashMat = new T.MeshStandardMaterial({ color: '#2e2622', roughness: 1 });

  // fire-pit ring of river stones
  const stoneGeo = new T.DodecahedronGeometry(0.15, 0);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    const s = new T.Mesh(stoneGeo, stoneMat);
    s.position.set(cf.x + Math.cos(a) * 0.56, baseY + 0.06, cf.z + Math.sin(a) * 0.56);
    s.scale.set(1.15 + Math.sin(i * 2.3) * 0.2, 0.72 + Math.cos(i * 1.7) * 0.12, 1.0);
    s.rotation.set(i * 0.7, a, i * 0.4);
    s.castShadow = true;
    stat.add(s);
  }
  const ash = new T.Mesh(new T.CircleGeometry(0.5, 18), ashMat);
  ash.rotation.x = -Math.PI / 2;
  ash.position.set(cf.x, baseY + 0.02, cf.z);
  stat.add(ash);
  // teepee of burning logs
  const pitLogGeo = new T.CylinderGeometry(0.045, 0.055, 0.7, 7);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const l = new T.Mesh(pitLogGeo, woodDark);
    l.position.set(cf.x + Math.cos(a) * 0.17, baseY + 0.25, cf.z + Math.sin(a) * 0.17);
    l.lookAt(cf.x, baseY + 0.62, cf.z);
    l.rotateX(Math.PI / 2);
    stat.add(l);
  }

  // two log benches facing the fire (match the cozy seats in layout.js)
  const benchGeo = new T.CylinderGeometry(0.2, 0.21, 1.2, 10);
  const ringGeo = new T.CircleGeometry(0.19, 10);
  const footGeo = new T.BoxGeometry(0.16, 0.14, 0.34);
  for (const ang of [-0.74, 0.74]) {
    const bx = cf.x + Math.cos(ang) * 1.78;
    const bz = cf.z + Math.sin(ang) * 1.78;
    const by = getWalkableHeight(bx, bz);
    const log = new T.Group();
    log.position.set(bx, by, bz);
    log.rotation.y = -ang; // log axis tangent to the circle around the fire
    const body = new T.Mesh(benchGeo, woodDark);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.2;
    body.castShadow = true;
    body.receiveShadow = true;
    log.add(body);
    for (const side of [-1, 1]) {
      const cap = new T.Mesh(ringGeo, woodMat);
      cap.position.set(0, 0.2, side * 0.601);
      cap.rotation.y = side > 0 ? 0 : Math.PI;
      log.add(cap);
      const foot = new T.Mesh(footGeo, woodDark);
      foot.position.set(0, 0.05, side * 0.38);
      foot.rotation.y = Math.PI / 2;
      log.add(foot);
    }
    stat.add(log);
  }

  // firewood pile + chopping stump
  const pileLogGeo = new T.CylinderGeometry(0.075, 0.08, 0.72, 8);
  const pileY = getWalkableHeight(cf.woodX, cf.woodZ);
  const pileRows = [3, 2, 1];
  let row = 0;
  for (const n of pileRows) {
    for (let i = 0; i < n; i++) {
      const l = new T.Mesh(pileLogGeo, i % 2 ? woodMat : woodDark);
      l.rotation.z = Math.PI / 2;
      l.rotation.y = 0.35;
      const off = (i - (n - 1) / 2) * 0.16;
      l.position.set(cf.woodX + off * Math.cos(0.35), pileY + 0.08 + row * 0.135, cf.woodZ - off * Math.sin(0.35));
      l.castShadow = true;
      stat.add(l);
    }
    row += 1;
  }
  const stump = new T.Mesh(new T.CylinderGeometry(0.2, 0.24, 0.3, 10), woodDark);
  stump.position.set(cf.woodX - 0.62, pileY + 0.15, cf.woodZ + 0.18);
  stat.add(stump);
  const axe = new T.Mesh(new T.BoxGeometry(0.035, 0.42, 0.035), woodMat);
  axe.position.set(cf.woodX - 0.62, pileY + 0.42, cf.woodZ + 0.18);
  axe.rotation.z = 0.35;
  stat.add(axe);

  colliders.push({ x: cf.x, z: cf.z, r: 0.5 });
  colliders.push({ x: cf.woodX, z: cf.woodZ, r: 0.34 });
  colliders.push({ x: cf.woodX - 0.62, z: cf.woodZ + 0.18, r: 0.2 });

  // bell posts (static) + swinging bells (dynamic)
  const bellMat = materials.brassMat || materials.darkMetalMat || woodDark;
  const bellProfile = [
    [0.0, 0.0], [0.13, 0.0], [0.145, 0.02], [0.13, 0.06], [0.11, 0.14], [0.1, 0.22], [0.085, 0.27], [0.04, 0.29], [0.0, 0.3]
  ].map(([r, y]) => new T.Vector2(r, y));
  const bellGeo = new T.LatheGeometry(bellProfile, 14);
  const bells = {};
  for (const [key, b] of Object.entries(BOAT_BELLS)) {
    const y0 = getWalkableHeight(b.x, b.z);
    const post = new T.Mesh(new T.CylinderGeometry(0.065, 0.08, 1.9, 8), woodDark);
    post.position.set(b.x, y0 + 0.95, b.z);
    post.castShadow = true;
    stat.add(post);
    const armDir = new T.Vector3(Math.sin(b.yaw), 0, Math.cos(b.yaw));
    const arm = new T.Mesh(new T.BoxGeometry(0.07, 0.07, 0.55), woodDark);
    arm.position.set(b.x + armDir.x * 0.24, y0 + 1.84, b.z + armDir.z * 0.24);
    arm.rotation.y = b.yaw;
    stat.add(arm);
    const pivot = new T.Group();
    pivot.position.set(b.x + armDir.x * 0.42, y0 + 1.8, b.z + armDir.z * 0.42);
    pivot.rotation.y = b.yaw;
    const bell = new T.Mesh(bellGeo, bellMat);
    bell.rotation.x = Math.PI;
    bell.position.y = -0.02;
    bell.castShadow = true;
    pivot.add(bell);
    const clapper = new T.Mesh(new T.SphereGeometry(0.03, 6, 5), woodDark);
    clapper.position.y = -0.3;
    pivot.add(clapper);
    const cord = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.5, 4), materials.ropeMat || woodMat);
    cord.position.y = -0.56;
    pivot.add(cord);
    scene.add(pivot);
    colliders.push({ x: b.x, z: b.z, r: 0.12 });
    bells[key] = { ...b, key, pivot, swing: 0, phase: 0 };
  }

  batchStaticGroup(stat);
  scene.add(stat);

  // ---------------------------------------------------------------- fire fx
  const fireRoot = new T.Group();
  fireRoot.position.set(cf.x, baseY + 0.08, cf.z);
  scene.add(fireRoot);
  const flames = [];
  for (let i = 0; i < 3; i++) {
    const mat = new T.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uHeat: { value: 1 }, uSeed: { value: i * 3.7 } },
      vertexShader: FLAME_VERT,
      fragmentShader: FLAME_FRAG,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide
    });
    const geo = new T.PlaneGeometry(1, 1);
    geo.translate(0, 0.5, 0);
    const m = new T.Mesh(geo, mat);
    m.renderOrder = 5;
    m.position.set((i - 1) * 0.1, 0, (i % 2) * 0.06 - 0.03);
    fireRoot.add(m);
    flames.push({ mesh: m, mat, w: i === 1 ? 0.95 : 0.6, h: i === 1 ? 1.35 : 0.95 });
  }
  const coalMat = new T.MeshStandardMaterial({ color: '#3a1d12', emissive: '#ff5a1a', emissiveIntensity: 0.6, roughness: 0.9 });
  const coalGeo = new T.DodecahedronGeometry(0.07, 0);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.1;
    const c = new T.Mesh(coalGeo, coalMat);
    c.position.set(Math.cos(a) * (0.1 + (i % 3) * 0.08), -0.03, Math.sin(a) * (0.1 + (i % 3) * 0.08));
    c.rotation.set(i, i * 2, 0);
    fireRoot.add(c);
  }
  const glowMat = new T.SpriteMaterial({ map: textures.glowTex, color: '#ff9446', transparent: true, opacity: 0.6, depthWrite: false, blending: T.AdditiveBlending });
  const glow = new T.Sprite(glowMat);
  glow.position.y = 0.55;
  glow.scale.setScalar(2.6);
  fireRoot.add(glow);
  const groundGlowMat = new T.MeshBasicMaterial({ map: textures.glowTex, color: '#ff7a2c', transparent: true, opacity: 0.45, depthWrite: false, blending: T.AdditiveBlending });
  const groundGlow = new T.Mesh(new T.PlaneGeometry(5.2, 5.2), groundGlowMat);
  groundGlow.rotation.x = -Math.PI / 2;
  groundGlow.position.y = -0.05;
  fireRoot.add(groundGlow);

  const emberPos = new Float32Array(EMBER_COUNT * 3);
  const emberVel = new Float32Array(EMBER_COUNT * 3);
  const emberLife = new Float32Array(EMBER_COUNT);
  for (let i = 0; i < EMBER_COUNT; i++) emberLife[i] = Math.random() * 2;
  const emberGeo = new T.BufferGeometry();
  emberGeo.setAttribute('position', new T.BufferAttribute(emberPos, 3));
  const emberMat = new T.PointsMaterial({ map: textures.glowTex, color: '#ffb35c', size: 0.11, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const embers = new T.Points(emberGeo, emberMat);
  embers.frustumCulled = false;
  fireRoot.add(embers);
  fireRoot.traverse((o) => o.layers.set(1));

  // pooled warm point light (main.js puts it into the nearest-light pool)
  const light = { x: cf.x, y: baseY + 1.0, z: cf.z, color: '#ff9a4a', intensity: 0, distance: 9.5, decay: 1.6 };

  // ---------------------------------------------------------------- per-player props (stick + marshmallow, carried log)
  const stickGeo = new T.CylinderGeometry(0.011, 0.013, 1, 5);
  stickGeo.translate(0, 0.5, 0);
  const mallowGeo = new T.CylinderGeometry(0.05, 0.05, 0.085, 10);
  const carryGeo = new T.CylinderGeometry(0.07, 0.075, 0.6, 8);
  function makeHands() {
    const stick = new T.Mesh(stickGeo, woodMat);
    const mallowMat = new T.MeshStandardMaterial({ color: '#fff7ec', roughness: 0.75, emissive: '#000000' });
    const mallow = new T.Mesh(mallowGeo, mallowMat);
    const burn = new T.Sprite(new T.SpriteMaterial({ map: textures.glowTex, color: '#ff7a2a', transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
    burn.scale.setScalar(0.3);
    const carry = new T.Mesh(carryGeo, woodDark);
    [stick, mallow, burn, carry].forEach((o) => {
      o.visible = false;
      o.layers.set(1);
      scene.add(o);
    });
    return { stick, mallow, mallowMat, burn, carry, roasting: false, doneness: 0, rate: ROAST_RATE, carrying: false };
  }
  const me = makeHands();
  const them = makeHands();

  // ---------------------------------------------------------------- state
  const fire = { lit: false, fuel: 0.55 };
  let litSeconds = 0;
  let warmthTimer = 0;
  let warmthDone = false;
  let myGoldenAt = -99;
  let partnerGoldenAt = -99;
  let lastRoastResult = '';

  const vA = new T.Vector3();
  const vB = new T.Vector3();
  const vDir = new T.Vector3();
  const UP = new T.Vector3(0, 1, 0);
  const cRaw = new T.Color('#fff7ec');
  const cGold = new T.Color('#e9b25c');
  const cDark = new T.Color('#7a4720');
  const cBurnt = new T.Color('#231a16');

  const now = () => performance.now() / 1000;
  const distFire = (x, z) => Math.hypot(x - cf.x, z - cf.z);
  const heat = () => (fire.lit ? 0.45 + 0.55 * fire.fuel : 0);

  function shareFire() {
    net?.sendShared?.('campfire', { lit: fire.lit, fuel: Number(fire.fuel.toFixed(3)), ts: Date.now() });
    onRefreshHud?.();
  }

  function sparkBurst(big = false) {
    fx.burst(cf.x, baseY + 0.5, cf.z, {
      count: big ? 110 : 45,
      colors: ['#ffb35c', '#ff7a2a', '#ffe7a8'],
      speed: big ? 3.2 : 1.8,
      up: big ? 5 : 3,
      life: big ? 1.6 : 1.1,
      size: 0.16
    });
  }

  function lightFire(byWhat = '') {
    if (fire.lit) return false;
    if (fire.fuel <= 0.02) {
      toast?.('🪵 The pit is empty — fetch a log from the woodpile first', 3000);
      return false;
    }
    fire.lit = true;
    sparkBurst(true);
    chime?.([392, 523.25, 659.25]);
    toast?.(byWhat ? `🔥 ${byWhat} sparked the campfire!` : '🔥 The campfire crackles to life!', 3000);
    progress.addXp(8, 'Campfire');
    progress.track('campfire');
    shareFire();
    return true;
  }

  function addLog() {
    me.carrying = false;
    net?.sendEvent?.('carry', { on: false });
    fire.fuel = Math.min(1, fire.fuel + LOG_FUEL);
    const relit = !fire.lit;
    fire.lit = true;
    sparkBurst(true);
    chime?.([329.63, 440]);
    toast?.(relit ? '🔥 You rebuilt the fire — it roars back!' : '🪵 Log added — the fire burns brighter', 2600);
    progress.addXp(4, 'Firewood');
    if (relit) progress.track('campfire');
    shareFire();
  }

  // ---------------------------------------------------------------- roasting
  function roastLabel(d) {
    if (d < 0.3) return 'still raw';
    if (d < GOLDEN[0]) return 'warming up…';
    if (d < GOLDEN[1]) return '✦ GOLDEN — pull it out now!';
    if (d < 1) return 'getting dark…';
    return 'on fire!';
  }
  function meter(d) {
    const n = Math.round(Math.min(1, d) * 10);
    return '▰'.repeat(n) + '▱'.repeat(10 - n);
  }
  function startRoast() {
    me.roasting = true;
    me.doneness = 0;
    me.rate = ROAST_RATE;
    net?.sendEvent?.('roast', { on: true });
    chime?.([493.88]);
    toast?.('🍡 Marshmallow on the stick — watch it turn golden, then press E', 2600);
  }
  function finishRoast(burntOut = false) {
    if (!me.roasting) return;
    me.roasting = false;
    const d = burntOut ? 1.05 : me.doneness;
    let result;
    if (d >= 1) result = 'burnt';
    else if (d >= GOLDEN[1]) result = 'dark';
    else if (d >= GOLDEN[0]) result = 'golden';
    else if (d >= 0.3) result = 'toasty';
    else result = 'raw';
    lastRoastResult = result;
    net?.sendEvent?.('roast', { on: false, result });
    const px = player.position.x;
    const py = player.position.y + 1.6;
    const pz = player.position.z;
    if (result === 'golden') {
      fx.burst(px, py, pz, { count: 50, colors: ['#ffd27a', '#fff2c4', '#ffb35c'], speed: 2.2, up: 2.4, life: 1.1, size: 0.18 });
      fx.floatText(px, py + 0.3, pz, '✦ Perfect golden!', 'fx-xp');
      chime?.([659.25, 783.99, 1046.5]);
      progress.addXp(15, 'Golden marshmallow');
      progress.track('marshmallow');
      progress.bumpStat('marshmallows');
      myGoldenAt = now();
      checkSmores();
    } else if (result === 'toasty') {
      fx.floatText(px, py, pz, 'Lightly toasted', 'fx-xp');
      progress.addXp(5, 'Toasty marshmallow');
      chime?.([523.25, 587.33]);
    } else if (result === 'dark') {
      fx.floatText(px, py, pz, 'Extra crispy!', 'fx-xp');
      progress.addXp(3, 'Crispy marshmallow');
      chime?.([392]);
    } else if (result === 'burnt') {
      fx.burst(px, py - 0.4, pz, { count: 30, colors: ['#3a3330', '#6d625c', '#ff7a2a'], speed: 1.2, up: 1.6, life: 1.2, size: 0.14 });
      fx.floatText(px, py, pz, 'Whoops — charcoal!', 'fx-xp');
      toast?.('🔥 It caught fire! Blow it out and try again (E)', 2600);
      chime?.([196, 174.61]);
    } else {
      fx.floatText(px, py, pz, 'Still raw & squishy', 'fx-xp');
      progress.addXp(2, 'Marshmallow');
    }
    onRefreshHud?.();
  }
  function checkSmores() {
    if (Math.abs(myGoldenAt - partnerGoldenAt) > 12) return;
    myGoldenAt = -99;
    partnerGoldenAt = -99;
    banner?.("✦ S'MORES FOR TWO ✦", 'Two perfect golden marshmallows by the fire');
    chime?.([523.25, 659.25, 783.99, 1046.5]);
    progress.addXp(30, "S'mores for Two");
    fx.ring(cf.x, baseY + 0.3, cf.z, 2.2, { colors: ['#ffd27a', '#ffb3d6', '#fff6c8'], count: 90 });
  }

  // ---------------------------------------------------------------- bells
  function ringBell(key, local = true) {
    const b = bells[key];
    if (!b) return;
    b.swing = 1;
    b.phase = 0;
    if (local || Math.hypot(player.position.x - b.x, player.position.z - b.z) < 24) chime?.([392, 783.99]);
  }

  function nearBell(px, pz) {
    for (const key in bells) {
      const b = bells[key];
      if (Math.hypot(px - b.x, pz - b.z) < 1.7) return b;
    }
    return null;
  }

  // ---------------------------------------------------------------- interaction
  function prompt(px, pz) {
    if (me.roasting) return `🍡 ${meter(me.doneness)} ${roastLabel(me.doneness)}`;
    const b = nearBell(px, pz);
    if (b) {
      const where = swanBoat.whereIs();
      if (where === b.key) return '🔔 Ring the bell (the Swan Boat is already here)';
      if (swanBoat.getPartnerSeat() >= 0) return `🔔 Ring the bell — ${getPartnerName()} is out on the boat`;
      return `🔔 Ring the bell to call the Swan Boat to ${b.key === 'pier' ? 'the Pier' : 'Moon Island'}`;
    }
    const dF = distFire(px, pz);
    const dW = Math.hypot(px - cf.woodX, pz - cf.woodZ);
    if (dW < 1.35 && !me.carrying && dW < dF) return '🪵 Pick up a firewood log';
    if (dF < FIRE_REACH) {
      if (me.carrying) return fire.lit ? '🪵 Add the log to the fire' : '🔥 Rebuild the campfire with your log';
      if (!fire.lit) return fire.fuel > 0.02 ? '🔥 Light the campfire' : '🪵 Burned out — bring a log from the woodpile';
      return '🍡 Roast a marshmallow';
    }
    if (me.carrying && dF < 6) return '🪵 Carry the log to the fire pit';
    return null;
  }

  /** Returns true when the press was consumed. callBoat(where) is provided by game.js. */
  function interact(px, pz, callBoat) {
    if (me.roasting) {
      finishRoast(false);
      return true;
    }
    const b = nearBell(px, pz);
    if (b) {
      ringBell(b.key, true);
      net?.sendEvent?.('bell', { key: b.key });
      callBoat(b.key);
      return true;
    }
    const dF = distFire(px, pz);
    const dW = Math.hypot(px - cf.woodX, pz - cf.woodZ);
    if (dW < 1.35 && !me.carrying && dW < dF) {
      me.carrying = true;
      net?.sendEvent?.('carry', { on: true });
      chime?.([293.66]);
      toast?.('🪵 Got a log — carry it to the fire pit', 2200);
      return true;
    }
    if (dF < FIRE_REACH) {
      if (me.carrying) addLog();
      else if (!fire.lit) lightFire('');
      else startRoast();
      return true;
    }
    return false;
  }

  function handleNetEvent(type, p) {
    switch (type) {
      case 'roast':
        if (p.on) {
          them.roasting = true;
          them.doneness = 0;
        } else {
          them.roasting = false;
          if (p.result === 'golden') {
            partnerGoldenAt = now();
            toast?.(`🍡 ${getPartnerName()} roasted a perfect golden marshmallow!`, 2800);
            checkSmores();
          } else if (p.result === 'burnt') {
            toast?.(`🔥 ${getPartnerName()}'s marshmallow went up in flames!`, 2400);
          }
        }
        return true;
      case 'carry':
        them.carrying = !!p.on;
        return true;
      case 'bell':
        ringBell(p.key, false);
        return true;
      default:
        return false;
    }
  }

  function applyShared(v) {
    if (!v || typeof v.fuel !== 'number') return;
    const wasLit = fire.lit;
    fire.lit = !!v.lit;
    fire.fuel = T.MathUtils.clamp(v.fuel, 0, 1);
    if (fire.lit && !wasLit && distFire(player.position.x, player.position.z) < 20) sparkBurst(true);
    onRefreshHud?.();
  }

  // a skill cast at the unlit pit lights it (petal magic / royal lantern light)
  function onSkill(x, z, role) {
    if (fire.lit || distFire(x, z) > 4.2) return false;
    return lightFire(role === 'boy' ? 'Your Royal Lantern light' : 'Your Petal magic');
  }

  // secret show / sky lantern hooks
  function flare() {
    if (!fire.lit) return;
    fire.fuel = Math.min(1, fire.fuel + 0.15);
    if (distFire(player.position.x, player.position.z) < 30) sparkBurst(true);
  }
  function isNearLitFire(x, z, r = 5) {
    return fire.lit && distFire(x, z) < r;
  }

  // ---------------------------------------------------------------- per-frame
  function placeHands(h, px, py, pz, active, roastBase) {
    // stick from the hand toward the flames
    if (h.roasting) {
      vDir.set(cf.x - px, 0, cf.z - pz);
      const flat = Math.max(0.001, vDir.length());
      vDir.multiplyScalar(1 / flat);
      vA.set(px + vDir.x * 0.22, py + roastBase, pz + vDir.z * 0.22);
      const reach = Math.max(0.5, flat - 0.32);
      vB.set(px + vDir.x * reach, baseY + 0.62, pz + vDir.z * reach);
      const len = vA.distanceTo(vB);
      vDir.subVectors(vB, vA).normalize();
      h.stick.position.copy(vA);
      h.stick.quaternion.setFromUnitVectors(UP, vDir);
      h.stick.scale.set(1, len, 1);
      h.mallow.position.copy(vB).addScaledVector(vDir, -0.06);
      h.mallow.quaternion.copy(h.stick.quaternion);
      const d = h.doneness;
      if (d < GOLDEN[0]) h.mallowMat.color.lerpColors(cRaw, cGold, d / GOLDEN[0]);
      else if (d < 1) h.mallowMat.color.lerpColors(cGold, cDark, (d - GOLDEN[0]) / (1 - GOLDEN[0]));
      else h.mallowMat.color.copy(cBurnt);
      h.burn.position.copy(h.mallow.position);
      h.burn.material.opacity = d >= 1 ? 0.9 : d > GOLDEN[1] ? 0.25 : 0;
    }
    h.stick.visible = h.mallow.visible = h.roasting && active;
    h.burn.visible = h.roasting && active && h.burn.material.opacity > 0;
    h.carry.visible = h.carrying && active;
    if (h.carry.visible) {
      h.carry.position.set(px, py + 0.62, pz);
      h.carry.rotation.set(0, 0, Math.PI / 2);
    }
  }

  function update(dt, t) {
    // fuel burns down; a burned-out fire leaves glowing coals for a while
    if (fire.lit) {
      fire.fuel = Math.max(0, fire.fuel - dt / BURN_SECONDS);
      litSeconds += dt;
      if (fire.fuel <= 0) {
        fire.lit = false;
        toast?.('🪵 The campfire burned down to embers — add a log to rekindle it', 3400);
        if (me.roasting) finishRoast(false);
        onRefreshHud?.();
      }
    }
    const hNow = heat();
    const flick = 0.86 + Math.sin(t * 13.1) * 0.06 + Math.sin(t * 7.3 + 1.3) * 0.05 + Math.sin(t * 23.7) * 0.03;
    const near = distFire(player.position.x, player.position.z) < 60;
    fireRoot.visible = near;
    light.intensity = (fire.lit ? 2.8 * (0.55 + 0.45 * fire.fuel) * flick : 0.0);
    if (near) {
      const s = fire.lit ? 0.62 + 0.5 * fire.fuel : 0;
      for (let i = 0; i < flames.length; i++) {
        const f = flames[i];
        f.mesh.visible = s > 0.01;
        f.mat.uniforms.uTime.value = t;
        f.mat.uniforms.uHeat.value = hNow * (0.9 + Math.sin(t * 9 + i) * 0.1);
        f.mesh.scale.set(f.w * s, f.h * s * (0.94 + Math.sin(t * 6.1 + i * 2) * 0.06), 1);
        f.mesh.rotation.y = Math.atan2(camera.position.x - cf.x, camera.position.z - cf.z) + (i - 1) * 0.5;
      }
      // lit → bright coals; burned out → faint glowing embers; never lit → cold
      coalMat.emissiveIntensity = fire.lit ? 0.9 + 0.6 * flick : litSeconds > 0 && fire.fuel <= 0.02 ? 0.3 + 0.1 * flick : 0.04;
      glowMat.opacity = fire.lit ? 0.55 * flick * (0.6 + 0.4 * fire.fuel) : 0;
      groundGlowMat.opacity = fire.lit ? 0.42 * flick * (0.55 + 0.45 * fire.fuel) : 0;
      emberMat.opacity = fire.lit ? 0.95 : 0;
      if (fire.lit) {
        for (let i = 0; i < EMBER_COUNT; i++) {
          emberLife[i] -= dt;
          const k = i * 3;
          if (emberLife[i] <= 0) {
            emberLife[i] = 1.2 + Math.random() * 1.6;
            emberPos[k] = (Math.random() - 0.5) * 0.4;
            emberPos[k + 1] = 0.15 + Math.random() * 0.3;
            emberPos[k + 2] = (Math.random() - 0.5) * 0.4;
            emberVel[k] = (Math.random() - 0.5) * 0.35;
            emberVel[k + 1] = 0.7 + Math.random() * 0.9 * (0.5 + fire.fuel);
            emberVel[k + 2] = (Math.random() - 0.5) * 0.35;
          }
          emberPos[k] += (emberVel[k] + Math.sin(t * 2 + i) * 0.15) * dt;
          emberPos[k + 1] += emberVel[k + 1] * dt;
          emberPos[k + 2] += (emberVel[k + 2] + Math.cos(t * 1.7 + i) * 0.15) * dt;
        }
        emberGeo.attributes.position.needsUpdate = true;
      }
    }

    // bells swing & settle
    for (const key in bells) {
      const b = bells[key];
      if (b.swing > 0.001) {
        b.phase += dt * 9;
        b.swing *= Math.max(0, 1 - dt * 1.1);
        b.pivot.rotation.x = Math.sin(b.phase) * 0.55 * b.swing;
      }
    }

    // local roast
    if (me.roasting) {
      if (!fire.lit || distFire(player.position.x, player.position.z) > FIRE_REACH + 0.5) {
        finishRoast(false);
      } else {
        me.doneness += dt * me.rate * (0.55 + hNow);
        if (me.doneness >= 1.12) finishRoast(true);
      }
    }
    placeHands(me, player.position.x, player.position.y, player.position.z, true, 0.62);

    // partner props mirror their events
    const partner = getPartner?.();
    if (partner && partner.avatar?.player?.visible) {
      if (them.roasting) them.doneness = Math.min(1.1, them.doneness + dt * them.rate * (0.55 + hNow));
      placeHands(them, partner.position.x, partner.position.y, partner.position.z, true, 0.62);
    } else {
      them.roasting = false;
      them.carrying = false;
      placeHands(them, 0, 0, 0, false, 0);
    }

    // Fireside Warmth — both travelers linger by the lit fire
    if (!warmthDone && fire.lit && partner && distFire(player.position.x, player.position.z) < 3.2 && distFire(partner.position.x, partner.position.z) < 3.2) {
      warmthTimer += dt;
      if (warmthTimer > 12) {
        warmthDone = true;
        banner?.('✦ FIRESIDE WARMTH ✦', 'Crackling fire, starry lake, good company');
        chime?.([392, 493.88, 587.33, 783.99]);
        progress.addXp(25, 'Fireside Warmth');
        progress.track('fireside');
      }
    } else if (!warmthDone) {
      warmthTimer = Math.max(0, warmthTimer - dt * 0.5);
    }
  }

  return {
    colliders,
    light,
    fire,
    bells,
    get roasting() {
      return me.roasting;
    },
    get carrying() {
      return me.carrying;
    },
    get lastRoastResult() {
      return lastRoastResult;
    },
    prompt,
    interact,
    handleNetEvent,
    applyShared,
    shareFire,
    onSkill,
    flare,
    isNearLitFire,
    ringBell,
    status() {
      if (fire.lit) return `Burning · ${Math.round(fire.fuel * 100)}% firewood`;
      return fire.fuel > 0.02 ? 'Unlit — ready to light' : 'Burned out — needs a log';
    },
    update
  };
}
