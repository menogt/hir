import { MEMORIES_READABLE } from './src/profile.js'; // must stay first: selects the save slot before anything reads storage
import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createPainterlyGradePass } from './src/art/painterlyGrade.js';
import './src/art/compactShaders.js';
import { createArrival } from './src/art/arrival.js';
import { warmPrograms } from './src/art/warmPrograms.js';
import { GOLDEN_SUN, createGoldenSky, installSunHaze, updateSunHaze } from './src/art/goldenHour.js';
import { ORIGINAL_DISCOVERIES, MEMORY_TRAIL } from './memories.js';
import { createCameraBlockers } from './src/cameraBlockers.js';
import { SPOTS } from './src/places.js';
import { buildSpot } from './src/art/spots.js';
import {
  resetPlacedObstacles,
  WATER_LEVEL,
  HERO_SITES,
  PALACE_LAYOUT,
  SWAN_LAKE,
  MOON_CAMPFIRE,
  XMAS_TREE,
  STATION_LAYOUT,
  PATH_CURVES,
  BRIDGE_CONFIG,
  getWalkableHeight,
  getCozySeats,
  isInsideTeaHouse,
  isInsideThroneHall,
  isInsideDonggungHall,
  isOnGyeonghoeruUpperDeck,
  isOnYeongjegyo,
  isInPalaceCourtyard,
  isInHaenggakCorridor,
  isOnSwanPier,
  FISHING_DECK,
  worldToBuildingLocal,
  buildingLocalToWorld,
  isPlayerBlocked,
  pondSignedDistance,
  getRopeFenceRuns,
  validateLayout,
  buildLayoutDebugOverlay,
  canPlace,
  registerPlacement
} from './layout.js';
import {
  PALETTE,
  windUniforms,
  createRng,
  createMaterialLibrary,
  globalBatchStaticScene,
  moodUniforms,
  worldIsRuined
} from './src/art/materials.js';
import { getTerrainHeight, buildTerrainAndFoliage } from './src/art/terrain.js';
import { buildTrees } from './src/art/trees.js';
import { createPlantMaterials } from './src/art/plants/index.js';
import { createPropMaterials, propFacing } from './src/art/props/index.js';
import { buildGardenPavilion, placeGardenLanterns } from './src/art/architecture.js';
import { buildKoreanPalace } from './src/art/palace.js';
import { buildReflectivePond } from './src/art/pond.js';
import { buildContactShade } from './src/art/contactShade.js';
import { buildSwanLakeArchipelago } from './src/art/swanLakeWorld.js';
import { buildGardenAtmosphere } from './src/art/atmosphere.js';
import { createCataclysmSystem } from './src/art/cataclysm.js';
import { createSnowfallSystem } from './src/art/snowfall.js';
import { buildWinterDecor } from './src/art/winterDecor.js';
import { buildPalaceRoofs } from './src/art/palaceRoofs.js';
import { createFootprints } from './src/art/footprints.js';
import { nextCarolNote } from './src/art/carols.js';
import {
  buildMemoryLandmark,
  buildShySpirit,
  buildBlossomShrine,
  buildPlayerOrb
} from './src/art/landmarks.js';
import { getEntryGreeting } from './src/art/dailyGreetings.js';
import {
  NEW_FEATURE_MEMORY_IDS,
  MOOD_OPTIONS,
  getRealTimeMoodIndex,
  getDailySurpriseData,
  loadDailyStamps,
  collectTodayStamp,
  isTodayEnvelopeCollected,
  loadMoodHistory,
  saveMoodEntry,
  loadSeenNewIds,
  markNewIdSeen,
  buildDailyEnvelopeMesh,
  buildDailyVisitorMesh
} from './src/art/dailyLiving.js';
import { WARDROBE_OUTFITS, WARDROBE_HEADBANDS, buildDetailedGirlAvatar } from './src/art/characterGirl.js';
import { buildDetailedBoyAvatar, BOY_WARDROBE_OUTFITS } from './src/art/characterBoy.js';
import { buildHerbalistAvatar, HERBALIST_OUTFITS } from './src/art/characterHerbalist.js';
import { buildHat, buildSeonbiAvatar, SEONBI_OUTFITS } from './src/art/characterSeonbi.js';
import { buildRoyalMaidenAvatar, ROYAL_MAIDEN_OUTFITS } from './src/art/royals/royalMaiden.js';
import { buildCelestialMaidenAvatar, CELESTIAL_MAIDEN_OUTFITS } from './src/art/royals/celestialMaiden.js';
import { buildHwarangAvatar, HWARANG_OUTFITS } from './src/art/royals/hwarang.js';
import { buildCrownPrinceAvatar, CROWN_PRINCE_OUTFITS } from './src/art/royals/crownPrince.js';
import { buildAvatarShaderProbe, loadFirstCharacter } from './src/art/hanbokGirlAvatar.js';
import { setIcon, showLanterns } from './src/ui/cloth.js';
import './src/ui/cloth-cards.css';
import { createOptionMenu, createPouch } from './src/ui/optionMenu.js';
import { CinematicPass } from './src/art/cinematicPass.js';
import { surface, cineUniforms, createRelief } from './src/art/cineSurface.js';
import { createGame } from './src/game/game.js';
import { isFestivalActive } from './src/game/christmas.js';
import './style.css';

const $ = (id) => document.getElementById(id);
const mobile = innerWidth < 720 || matchMedia('(pointer: coarse)').matches;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function setEntryProgress(pct, label) {
  const bar = $('entryLoaderBar');
  const txt = $('entryLoaderText');
  if (bar) bar.style.width = `${pct}%`;
  if (txt && label) txt.textContent = label;
}
setEntryProgress(24, 'Sculpting terrain & twilight sky…');
// Building the garden keeps the browser busy for seconds, in which a model cannot be unpacked: do that first
await loadFirstCharacter(1500);

// ============================================================================
// RENDERER, SCENE, SKY DOME & TWILIGHT LIGHTING
// ============================================================================
let renderer;
try {
  renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch {
  $('entry').innerHTML =
    '<div class="entry-card"><h1>A little place</h1><p>This garden needs WebGL. Please open it in a recent Chrome, Safari, Firefox, or Edge browser.</p></div>';
  throw new Error('WebGL unavailable');
}

renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.35 : 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
// Asking for errors makes the page wait for every single shader; only useful while developing
renderer.debug.checkShaderErrors = import.meta.env.DEV;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.info.autoReset = false;
$('world').append(renderer.domElement);

installSunHaze();
const scene = new T.Scene();
scene.background = new T.Color('#68a4dc');
scene.fog = new T.FogExp2('#88b8e2', 0.0019);
// Runs for every camera, so the pond's mirror gets the right glow too
scene.onBeforeRender = (_renderer, _scene, cam) => updateSunHaze(cam);

const camera = new T.PerspectiveCamera(mobile ? 58 : 48, innerWidth / innerHeight, 0.1, 480);
camera.layers.enable(1);

const lib = createMaterialLibrary(renderer);
const { textures } = lib;

// Rich hand-painted stylized sky dome & procedural PMREM environment reflections
const skyMat = new T.MeshBasicMaterial({ map: textures.skyTex, side: T.BackSide, fog: false });
// The Afternoon mood has its own painted sky, blended in by moodUniforms.uAfternoon
// Skies and light of the natural moods, drawn the first time each is chosen (goldenHour.js)
const goldenSky = { value: null };
const coolSky = { value: null };
const naturalLight = { sunset: null, morning: null };
skyMat.onBeforeCompile = (shader) => {
  shader.uniforms.uGolden = moodUniforms.uGolden;
  shader.uniforms.uGoldenSky = goldenSky;
  shader.uniforms.uCoolSky = coolSky;
  shader.uniforms.uCool = moodUniforms.uCool;
  shader.vertexShader =
    'varying vec3 vSkyDir;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkyDir = mat3(modelMatrix) * position;');
  shader.uniforms.uAfternoon = moodUniforms.uAfternoon;
  shader.uniforms.uWinter = moodUniforms.uWinter;
  shader.uniforms.uAfternoonSky = { value: textures.skyAfternoonTex };
  shader.fragmentShader =
    'uniform float uAfternoon;\nuniform float uWinter;\nuniform sampler2D uAfternoonSky;\nuniform float uGolden;\nuniform sampler2D uGoldenSky;\nuniform sampler2D uCoolSky;\nuniform float uCool;\nvarying vec3 vSkyDir;\n' +
    shader.fragmentShader.replace(
      '#include <map_fragment>',
      `vec4 painted = texture2D(uAfternoonSky, vMapUv);
      vec4 skyColor = mix(texture2D(map, vMapUv), painted, uAfternoon);
      if (uWinter > 0.001) {
        // Winter is a clear dusk: indigo overhead, violet and rose at the horizon, thin clouds, a faint aurora
        float h = abs(vMapUv.y - 0.5) * 2.0;
        vec3 snowSky = mix(vec3(0.44, 0.21, 0.28), vec3(0.135, 0.105, 0.28), smoothstep(0.0, 0.09, h));
        snowSky = mix(snowSky, vec3(0.040, 0.056, 0.155), smoothstep(0.05, 0.20, h));
        snowSky = mix(snowSky, vec3(0.018, 0.030, 0.088), smoothstep(0.24, 0.70, h));
        float cloud = smoothstep(0.30, 0.75, dot(painted.rgb, vec3(0.3, 0.5, 0.2)));
        snowSky = mix(snowSky, vec3(0.25, 0.15, 0.30), cloud * 0.3 * (1.0 - smoothstep(0.1, 0.5, h)));
        float a = vMapUv.x * 6.28318;
        float up = h - (0.33 + 0.07 * sin(a * 2.0 + 1.0) + 0.035 * sin(a * 5.0));
        float veil = (up > 0.0 ? exp(-up * 6.5) : exp(up * 34.0)) * (0.35 + 0.65 * smoothstep(-0.4, 0.7, sin(a + 0.6) + 0.5 * sin(a * 3.0)));
        veil *= 0.78 + 0.22 * sin(a * 58.0 + 3.0 * sin(a * 11.0));
        snowSky += mix(vec3(0.015, 0.19, 0.17), vec3(0.13, 0.05, 0.24), smoothstep(0.0, 0.26, up)) * veil * 0.75;
        skyColor.rgb = mix(skyColor.rgb, snowSky, uWinter);
      }
      if (uGolden > 0.001) {
        // Fixed to the world, not to the turning dome, so the clouds stay lit by the sun you see
        vec3 dir = normalize(vSkyDir);
        vec2 at = vec2(atan(dir.z, dir.x) * 0.15915494 + 0.5, asin(clamp(dir.y, -1.0, 1.0)) * 0.31830989 + 0.5);
        vec3 evening = vec3(0.0);
        if (uCool < 0.999) evening += textureLod(uGoldenSky, at, 0.0).rgb * (1.0 - uCool);
        if (uCool > 0.001) evening += textureLod(uCoolSky, at, 0.0).rgb * uCool;
        float toSun = max(dot(dir, vec3(${GOLDEN_SUN.toArray().map((n) => n.toFixed(5)).join(', ')})), 0.0);
        evening += mix(vec3(1.6, 0.72, 0.20), vec3(0.9, 0.80, 0.72), uCool) * pow(toSun, 700.0) + mix(vec3(6.0, 4.2, 2.0), vec3(5.0, 4.8, 4.4), uCool) * smoothstep(0.99980, 0.99993, toSun);
        skyColor.rgb = mix(skyColor.rgb, evening, uGolden);
      }
      diffuseColor *= skyColor;`
    );
};
const skyDome = new T.Mesh(new T.SphereGeometry(295, 36, 20), skyMat);
skyDome.position.set(0, 0, 48);
skyDome.rotation.y = Math.PI * 0.5;
scene.add(skyDome);

const pmrem = new T.PMREMGenerator(renderer);
const envScene = new T.Scene();
const envSkyMat = new T.MeshBasicMaterial({ map: textures.skyTex, side: T.BackSide });
envScene.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), envSkyMat));
const envDay = pmrem.fromScene(envScene, 0.04).texture;
envSkyMat.map = textures.skyAfternoonTex;
const envAfternoon = pmrem.fromScene(envScene, 0.04).texture;
// Winter dusk: a soft lilac-grey all around, so that stone stays grey instead of taking on the day sky's blue
envSkyMat.map = null;
envSkyMat.color.set('#a0a1b6');
envSkyMat.needsUpdate = true;
const envWinter = pmrem.fromScene(envScene, 0.04).texture;
scene.environment = envDay;
scene.environmentIntensity = 0.5;
pmrem.dispose();

// Quiet twilight/evening stars & moon (hidden during default Spring Daylight, gently revealed in Dusk/Twilight moods)
const moon = new T.Mesh(
  new T.SphereGeometry(2.1, 20, 14),
  new T.MeshBasicMaterial({ color: '#fff4df', transparent: true, opacity: 0.0, fog: false })
);
moon.position.set(22, 26, -68);
moon.visible = false;
moon.layers.set(1);
scene.add(moon);
const moonHalo = new T.Sprite(
  new T.SpriteMaterial({
    map: textures.glowTex,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: T.AdditiveBlending,
    fog: false
  })
);
moonHalo.position.copy(moon.position);
moonHalo.scale.set(12, 12, 12);
moonHalo.visible = false;
moonHalo.layers.set(1);
scene.add(moonHalo);

const starRng = createRng(9911);
const starCount = 180;
const starPositions = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  const theta = starRng() * Math.PI * 2;
  const phi = Math.acos(0.18 + starRng() * 0.82);
  const rad = 108;
  starPositions[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
  starPositions[i * 3 + 1] = rad * Math.cos(phi);
  starPositions[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
}
const starGeo = new T.BufferGeometry();
starGeo.setAttribute('position', new T.BufferAttribute(starPositions, 3));
const starMat = new T.PointsMaterial({
  color: '#fff6e3',
  size: 0.68,
  transparent: true,
  opacity: 0.0,
  depthWrite: false,
  fog: false
});
const starField = new T.Points(starGeo, starMat);
starField.visible = false;
starField.layers.set(1);
scene.add(starField);

// Crisp Genshin-style warm-sun / rich cool-azure shadow contrast
const hemi = new T.HemisphereLight('#78bcff', '#2f5838', 0.64);
scene.add(hemi);

const sun = new T.DirectionalLight('#ffdfa8', 2.95);
sun.position.set(24, 34, 18);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 4, far: 120 });
sun.shadow.bias = -0.00035;
sun.shadow.normalBias = 0.022;
scene.add(sun);
scene.add(sun.target);
const SUN_OFFSET = new T.Vector3(24, 34, 18);
const GOLDEN_SUN_OFFSET = GOLDEN_SUN.clone().multiplyScalar(62);
let goldenSunUp = false;
let lastShadowAnchorX = 0;
let lastShadowAnchorZ = 136;
function updateSunShadowCenter(cx, cz, force = false) {
  if (!force && Math.hypot(cx - lastShadowAnchorX, cz - lastShadowAnchorZ) < 6.0) return;
  lastShadowAnchorX = Math.round(cx * 2) * 0.5;
  lastShadowAnchorZ = Math.round(cz * 2) * 0.5;
  sun.target.position.set(lastShadowAnchorX, 0, lastShadowAnchorZ);
  sun.position.copy(goldenSunUp ? GOLDEN_SUN_OFFSET : SUN_OFFSET);
  sun.position.x += lastShadowAnchorX;
  sun.position.z += lastShadowAnchorZ;
  sun.target.updateMatrixWorld();
  renderer.shadowMap.needsUpdate = true;
}

const FILL_DAY = new T.Color('#6b88ff');
const FILL_AFTERNOON = new T.Color('#c3a6ee');
const FILL_WINTER = new T.Color('#b8a9c4');
const FILL_GOLDEN = new T.Color('#9fb0d0');
const FILL_MORNING = new T.Color('#86a8f0');
const coolFill = new T.DirectionalLight(FILL_DAY, 0.36);
coolFill.position.set(-24, 18, -22);
scene.add(coolFill);

// ============================================================================
// ENVIRONMENT, PAVILION, POND, TREES & MEMORY LANDMARKS
// ============================================================================
const publicMemories = MEMORY_TRAIL.filter((m) => !m.isPrivate && m.isUnlocked !== false)
  .sort((a, b) => a.sortOrder - b.sortOrder);

const allInteractiveNodes = [
  ...ORIGINAL_DISCOVERIES.map((d, idx) => ({ ...d, nodeIndex: idx })),
  ...publicMemories.map((m, idx) => ({ ...m, nodeIndex: ORIGINAL_DISCOVERIES.length + idx }))
];

const landmarkCoords = allInteractiveNodes.map((n) => n.location);

resetPlacedObstacles();
lib.plants = createPlantMaterials(lib, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
lib.props = createPropMaterials(lib, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
const terrainRes = buildTerrainAndFoliage(scene, lib, landmarkCoords);
const { colliders } = buildTrees(scene, lib);
const pavilion = buildGardenPavilion(scene, lib);
colliders.push(...pavilion.colliders);
const palace = buildKoreanPalace(scene, lib);
colliders.push(...palace.colliders);
const lanterns = placeGardenLanterns(scene, lib);
buildContactShade(scene, terrainRes.heightAt, lanterns.sites);
const pond = buildReflectivePond(scene, lib, sun.position);
const swanLakeWorld = buildSwanLakeArchipelago(scene, lib);
const atmosphere = buildGardenAtmosphere(scene, lib);
const cataclysm = createCataclysmSystem({
  scene,
  getAudioCtx: () => audioCtx,
  getAudioOut: () => audioMasterGain || audioCtx?.destination,
  isSoundEnabled: () => sound,
  reduced,
  mobile
});
const catColors = {
  bg: new T.Color('#0c0404'),
  fog: new T.Color('#160706'),
  skyTint: new T.Color('#2c0a08'),
  sun: new T.Color('#ff6222'),
  hemiSky: new T.Color('#661c10'),
  hemiGround: new T.Color('#120605'),
  moonChill: new T.Color('#fff4df'),
  moonBlood: new T.Color('#c81c0c'),
  mountainChill: new T.Color('#ffffff'),
  mountainAsh: new T.Color('#1a0706')
};
let catCompleteAnnounced = false;
function triggerWorldCataclysm(corrupt, { instant = false } = {}) {
  if (corrupt) {
    game?.activities?.stopAll();
    if (!instant) ensureAudio();
    if ($('message') && !$('message').hidden && typeof closeMessage === 'function') closeMessage();
    if (typeof stopTour === 'function' && tourActive) stopTour();
    spiritFollowing = false;
    if (game?.isInSwanBoat?.()) game.boardOrLeaveSwanBoat();
    if (game?.isInHotBalloon?.()) game.boardOrLeaveBalloon();
    cataclysm.trigger(player.position, { instant });
    catCompleteAnnounced = instant;
    if (!instant) {
      showRpgBanner('The world shatters', 'Everything burns to ash · Darkness consumes the palace');
    }
  } else {
    cataclysm.restore({ instant });
    catCompleteAnnounced = false;
    if (!instant) {
      showRpgBanner('The world rebuilds', 'Restoring the peaceful Palace & Secret Garden');
      showStatusToast('✿ Rewinding time back to the uncorrupted world…', 4200);
    }
  }
}
const layoutAudit = validateLayout();

const animatedProps = {};
// Outside the memory room only the organ can be used (to play it), without its story
const canOpenNode = (node) => MEMORIES_READABLE || node.type !== 'memory' || node.id === 'memory-07';
/** The names are written in capitals; on the screen only the first letters are */
const plainName = (name) => name.toLowerCase().replace(/(^| )(?!(?:the|of|and|a|in) )\S|^\S/g, (c) => c.toUpperCase());
const nodeLabel = (node) => {
  if (node.type !== 'memory') return plainName(node.name);
  return MEMORIES_READABLE ? node.title : node.id === 'memory-07' ? 'The Choir Organ' : 'Along the garden path';
};
const landmarkHitTargets = [];
const landmarkGroups = [];
const landmarkFairyLights = [];
const virtualLights = [
  ...pavilion.lights,
  ...palace.lights,
  ...lanterns.primaryLights,
  ...lanterns.secondaryLights,
  ...(swanLakeWorld.virtualLights || [])
].filter(Boolean);

publicMemories.forEach((m, idx) => {
  const res = buildMemoryLandmark(scene, lib, m);
  Object.assign(animatedProps, res.animated);
  if (res.virtualLights?.length) virtualLights.push(...res.virtualLights);
  if (res.fairyLights?.length) landmarkFairyLights.push(...res.fairyLights);
  landmarkGroups.push(res.group);
  landmarkHitTargets.push({ nodeIdx: ORIGINAL_DISCOVERIES.length + idx, group: res.group });
});

// Places for the activities: photo stand, café kitchen, garden plot, yutnori mat, fishing deck
const spotGroups = SPOTS.map((spot) => {
  const res = buildSpot(scene, lib, spot);
  Object.assign(animatedProps, res.animated);
  virtualLights.push(...res.virtualLights);
  landmarkFairyLights.push(...res.fairyLights);
  colliders.push(...res.colliders);
  return res.group;
});

const {
  shrineGroup,
  bloom: shrineBloom,
  petalInst: shrinePetalInst,
  petalSpecs: shrinePetalSpecs,
  bloomPetals,
  bloomRings,
  coreOrb: shrineCore,
  halo: shrineHalo,
  pollenMotes,
  shrineLight
} = buildBlossomShrine(scene, lib, HERO_SITES.blossomGrove.x, HERO_SITES.blossomGrove.z);
colliders.push({ x: HERO_SITES.blossomGrove.x, z: HERO_SITES.blossomGrove.z, r: 1.72 });
if (shrineLight) virtualLights.push(shrineLight);

// Christmas decorations for the Winter mood (read the roofs before they are merged away below)
const winterDecor = buildWinterDecor(scene, {
  teaHouse: pavilion.teaHouse.group,
  jeongja: pavilion.jeongja.group,
  palace: palace.group,
  heightAt: terrainRes.heightAt,
  lanternSites: lanterns.sites,
  festivalTree: isFestivalActive()
});
colliders.push(...winterDecor.colliders);
const palaceRoofs = buildPalaceRoofs(palace.group, lib);
palace.group.add(palaceRoofs.group);
const footprints = createFootprints(scene);
/** Everybody who can leave footprints right now. */
function snowWalkers() {
  const people = [];
  if (!game?.isInVehicle?.()) people.push({ id: 'me', position: player.position, airborne: game?.abilities?.airborne });
  const friend = game?.partner;
  if (friend?.avatar.player.visible) people.push({ id: 'friend', position: friend.position, airborne: !!(friend.flags & 1) });
  return people;
}

// Globally merge static architecture, bridge, lanterns, rope fences, shrine dais & all Memory Trail bases/props
const dynamicSkipList = [
  shrineBloom,
  animatedProps.photoStandArt,
  animatedProps.childhoodPhotoArt,
  animatedProps.cupcake?.flame,
  animatedProps.cupcake?.halo,
  animatedProps.firstTextPhone?.ring,
  animatedProps.firstTextPhone?.halo,
  animatedProps.duskLantern?.core,
  animatedProps.secretEnvelope?.group,
  animatedProps.dec17Bench?.cardGroup,
  animatedProps.pianoHands?.handsPivot,
  ...(animatedProps.pianoHands?.noteMotes?.map((m) => m.mesh) || []),
  animatedProps.purpleBusStop?.swayPivot,
  animatedProps.redPanda?.pandaRoot,
  ...(animatedProps.redPanda?.burstPetals?.map((p) => p.mesh) || []),
  animatedProps.progressBoard?.boardGroup,
  animatedProps.dec10Walk?.clockPivot,
  ...(animatedProps.dec10Walk?.starMotes?.map((m) => m.mesh) || []),
  ...(palace.dynamicMeshes || []),
  ...(animatedProps.movieNight?.motes?.map((m) => m.mesh) || [])
].filter(Boolean);

const staticArchBatch = globalBatchStaticScene(
  scene,
  [
    terrainRes.ropeGroup,
    pavilion.bridge,
    pavilion.teaHouse.group,
    pavilion.jeongja.group,
    palace.group,
    lanterns.group,
    shrineGroup,
    pavilion.swanPier.group,
    pavilion.balloonPad.group,
    swanLakeWorld.group,
    ...landmarkGroups
  ],
  lib,
  [...dynamicSkipList, ...swanLakeWorld.dynamicMeshes, palaceRoofs.group]
);

// Solid architectural surfaces used by the 3D camera obstruction raycaster (walls, ceilings, roofs, arches)
const cameraBlockers = createCameraBlockers([
  ...(staticArchBatch?.children?.filter((m) => m.isMesh && m.material !== lib.materials.bakedPropsMat) || []),
  ...(swanLakeWorld.occludeMeshes || []),
  ...palaceRoofs.occluders
]);
const camPivotVec = new T.Vector3();
const camRayDir = new T.Vector3();
let camClearDist = 4.6;

// Keep small dynamic landmark sub-props on Layer 1 so planar Reflector focuses cleanly on hero architecture & foliage
dynamicSkipList.forEach((o) => {
  if (o && o !== shrineBloom) {
    o.traverse?.((c) => c.layers.set(1));
  }
});

setEntryProgress(68, 'Lighting lanterns & garden pond…');

const avatarApi = buildPlayerOrb(scene, lib);
let currentAvatar = avatarApi;
const { player, body, wings, aura, starRing } = avatarApi;
let { updateAvatar, applyWardrobe, getWardrobe } = avatarApi;
let localRole = 'girl';
let avatarParts = [...player.children]; // the skinned mesh(es) that belong to the current character
let game = null;
let spiritFollowing = false;

/** The playable characters; their names and skills are in src/game/roles.js */
const CHARACTERS = {
  girl: { build: buildDetailedGirlAvatar, outfits: WARDROBE_OUTFITS, headbands: true },
  boy: { build: buildDetailedBoyAvatar, outfits: BOY_WARDROBE_OUTFITS },
  herbal: { build: buildHerbalistAvatar, outfits: HERBALIST_OUTFITS },
  seonbi: { build: buildSeonbiAvatar, outfits: SEONBI_OUTFITS },
  maiden: { build: buildRoyalMaidenAvatar, outfits: ROYAL_MAIDEN_OUTFITS },
  seonnyeo: { build: buildCelestialMaidenAvatar, outfits: CELESTIAL_MAIDEN_OUTFITS },
  hwarang: { build: buildHwarangAvatar, outfits: HWARANG_OUTFITS },
  gonryong: { build: buildCrownPrinceAvatar, outfits: CROWN_PRINCE_OUTFITS }
};

/** Swap the local character in place, keeping the same player group & everything attached to it. */
function setLocalRole(role) {
  if (role === localRole || !CHARACTERS[role]) return;
  localRole = role;
  const next = CHARACTERS[role].build(scene);
  currentAvatar = next;
  avatarParts.forEach((c) => {
    player.remove(c);
    c.traverse((o) => o.isSkinnedMesh && o.geometry.dispose()); // each avatar has its own copy
  });
  avatarParts = [...next.player.children];
  avatarParts.forEach((c) => {
    player.add(c);
    c.traverse((o) => o.layers.set(1));
  });
  scene.remove(next.player);
  updateAvatar = next.updateAvatar;
  applyWardrobe = next.applyWardrobe;
  getWardrobe = next.getWardrobe;
  if (typeof renderTodayDrawer === 'function' && $('todayDrawer') && !$('todayDrawer').hidden) renderTodayDrawer();
}
player.position.set(
  HERO_SITES.spawn.x,
  getWalkableHeight(HERO_SITES.spawn.x, HERO_SITES.spawn.z),
  HERO_SITES.spawn.z
);
player.rotation.y = HERO_SITES.spawn.yaw + Math.PI;

// Living Daily Garden: today's hidden glowing envelope & rotating 3D garden visitor (Layer 1!)
const dailyData = getDailySurpriseData();
const dailyEnvelope = buildDailyEnvelopeMesh(scene, dailyData);
const dailyVisitor = buildDailyVisitorMesh(scene, dailyData);
let moodLightBoost = 1.0;
let seenNewIds = loadSeenNewIds();
const { ghost, ghostEyes, spiritShadow, baseY: ghostBaseY } = buildShySpirit(
  scene,
  lib,
  HERO_SITES.shySpirit.x,
  HERO_SITES.shySpirit.z
);

// Subtle lantern glow halos + delicate Christmas eaves/fence fairy lights + pond fireflies
// unified into ONE single twinkling ShaderMaterial Points draw call!
const glowRng = createRng(303);
const lanternHalos = lanterns.glowPositions || [];
const eavesFairyLights = pavilion.fairyLights || [];
const fenceFairyLights = [];
getRopeFenceRuns().forEach((run, rIdx) => {
  run.forEach(([fx, fz], pIdx) => {
    if ((rIdx + pIdx) % 2 === 0) {
      fenceFairyLights.push({
        x: fx,
        y: getTerrainHeight(fx, fz) + 0.56,
        z: fz,
        size: 0.34,
        phase: rIdx * 1.9 + pIdx * 0.85
      });
    }
  });
});
const allFairyLights = [...eavesFairyLights, ...fenceFairyLights, ...landmarkFairyLights];
const fireflyCount = 16;
const totalGlowPts = lanternHalos.length + allFairyLights.length + fireflyCount;
const glowPosArr = new Float32Array(totalGlowPts * 3);
const glowSizeArr = new Float32Array(totalGlowPts);
const glowPhaseArr = new Float32Array(totalGlowPts);
const fireflySpecs = [];

let gCursor = 0;
lanternHalos.forEach((pt, i) => {
  glowPosArr[gCursor * 3] = pt.x;
  glowPosArr[gCursor * 3 + 1] = pt.y;
  glowPosArr[gCursor * 3 + 2] = pt.z;
  glowSizeArr[gCursor] = 1.95; // warm golden lantern glow standing out softly against falling snow
  glowPhaseArr[gCursor] = i * 0.7;
  gCursor++;
});
allFairyLights.forEach((pt) => {
  glowPosArr[gCursor * 3] = pt.x;
  glowPosArr[gCursor * 3 + 1] = pt.y;
  glowPosArr[gCursor * 3 + 2] = pt.z;
  glowSizeArr[gCursor] = (pt.size || 0.34) * 1.72;
  glowPhaseArr[gCursor] = pt.phase || glowRng() * 6.28;
  gCursor++;
});
for (let i = 0; i < fireflyCount; i++) {
  const fx = (glowRng() - 0.5) * 14;
  const fz = -12 + glowRng() * 24;
  const fy = Math.max(0.25, getTerrainHeight(fx, fz)) + 0.5 + glowRng() * 1.4;
  glowPosArr[gCursor * 3] = fx;
  glowPosArr[gCursor * 3 + 1] = fy;
  glowPosArr[gCursor * 3 + 2] = fz;
  glowSizeArr[gCursor] = 0.44;
  glowPhaseArr[gCursor] = glowRng() * 6.28;
  fireflySpecs.push({ idx: gCursor, x: fx, y: fy, z: fz, phase: glowPhaseArr[gCursor] });
  gCursor++;
}

const glowGeo = new T.BufferGeometry();
glowGeo.setAttribute('position', new T.BufferAttribute(glowPosArr, 3));
glowGeo.setAttribute('aSize', new T.BufferAttribute(glowSizeArr, 1));
glowGeo.setAttribute('aPhase', new T.BufferAttribute(glowPhaseArr, 1));
const glowPointsMat = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uMap: { value: textures.glowTex },
    uPixelRatio: { value: Math.min(devicePixelRatio, 2) },
    uReduced: { value: reduced ? 1.0 : 0.0 }
  },
  vertexShader: /* glsl */ `
    attribute float aSize;
    attribute float aPhase;
    uniform float uTime;
    uniform float uPixelRatio;
    uniform float uReduced;
    varying float vTwinkle;
    void main() {
      float t = uTime * (1.0 - uReduced);
      vTwinkle = 0.82 + 0.18 * sin(t * 2.1 + aPhase);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = clamp(aSize * 340.0 * uPixelRatio / max(1.2, -mv.z), 5.0, 58.0);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap;
    varying float vTwinkle;
    void main() {
      vec4 tex = texture2D(uMap, gl_PointCoord);
      vec3 warmCol = vec3(1.0, 0.86, 0.58);
      gl_FragColor = vec4(warmCol * tex.rgb, tex.a * 0.92 * vTwinkle);
    }
  `
});
const glowPoints = new T.Points(glowGeo, glowPointsMat);
glowPoints.frustumCulled = false;
scene.add(glowPoints);

// Global Christmas Snowfall & Winter Sparkle System (1 GPU draw call, continuous across all memories)
const snowfall = createSnowfallSystem(scene, { mobile, reduced });

// Placeholder no-op arrays to keep mood animations cleanly compatible
const butterflies = [];
const shootingStarMat = new T.MeshBasicMaterial({ color: '#fff6e0', transparent: true, opacity: 0, depthWrite: false, fog: false });
const shootingStar = new T.Mesh(new T.CylinderGeometry(0.015, 0.09, 8.5, 6), shootingStarMat);
shootingStar.visible = false;
let shootingStarTimer = 3.5;
let shootingStarLife = 0;
const shootingStarVel = new T.Vector3();

// Floating Sky Wish Lanterns (persisted in localStorage)
const LANTERN_KEY = 'hir_garden_lanterns_v1';
const skyLanterns = [];
const skyLanternBodyGeo = new T.CylinderGeometry(0.22, 0.14, 0.42, 10, 1, true);
const skyLanternRimGeo = new T.TorusGeometry(0.14, 0.012, 6, 12);

function spawnSkyLantern(x, y, z, { startHigh = false } = {}) {
  const g = new T.Group();
  const bodyMesh = new T.Mesh(skyLanternBodyGeo, lib.materials.skyLanternMat);
  g.add(bodyMesh);
  const rim = new T.Mesh(skyLanternRimGeo, lib.materials.woodDarkMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.21;
  g.add(rim);
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: textures.glowTex,
      color: '#ffcf8f',
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: T.AdditiveBlending
    })
  );
  glow.scale.set(1.35, 1.35, 1.35);
  g.add(glow);
  g.position.set(x, startHigh ? 7.5 + Math.random() * 8.5 : y, z);
  scene.add(g);
  skyLanterns.push({
    group: g,
    baseX: x,
    baseZ: z,
    riseSpeed: 0.36 + Math.random() * 0.18,
    phase: Math.random() * 6.28,
    ceiling: 18 + Math.random() * 6
  });
}

function loadSavedWishLanterns() {
  try {
    const raw = localStorage.getItem(LANTERN_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (Array.isArray(saved)) {
      saved.slice(0, 10).forEach((l) => spawnSkyLantern(l.x, 8, l.z, { startHigh: true }));
    }
  } catch {
    // ignore storage issues
  }
}

function saveWishLantern(x, z) {
  try {
    const raw = localStorage.getItem(LANTERN_KEY);
    const list = raw ? JSON.parse(raw) : [];
    list.push({ x: Number(x.toFixed(2)), z: Number(z.toFixed(2)) });
    localStorage.setItem(LANTERN_KEY, JSON.stringify(list.slice(-10)));
  } catch {
    // ignore storage issues
  }
}
loadSavedWishLanterns();

// Dynamic Nearest-Light Pool (keeps NUM_POINT_LIGHTS = 5 in all PBR shaders for faster compile & higher FPS)
const LIGHT_POOL_SIZE = 5;
const lightPool = Array.from({ length: LIGHT_POOL_SIZE }, () => {
  const pl = new T.PointLight('#ffd294', 0, 8.5, 1.8);
  pl.position.set(0, -100, 0);
  scene.add(pl);
  return pl;
});
let activeLightCount = LIGHT_POOL_SIZE;

// Guiding Firefly Orb subtly hovering over the next unvisited memory
const guideOrb = new T.Sprite(
  new T.SpriteMaterial({
    map: textures.glowTex,
    color: '#ffe3a8',
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: T.AdditiveBlending
  })
);
guideOrb.scale.set(0.72, 0.72, 0.72);
scene.add(guideOrb);

// Ground discovery & memory marker rings (1 single InstancedMesh draw call)
const ringGeo = new T.RingGeometry(0.62, 0.70, 32);
ringGeo.rotateX(-Math.PI / 2);
const ringMat = new T.MeshBasicMaterial({
  color: '#ffffff',
  transparent: true,
  opacity: 0.45,
  side: T.DoubleSide,
  depthWrite: false
});
const ringInst = new T.InstancedMesh(ringGeo, ringMat, allInteractiveNodes.length);
const ringDummy = new T.Object3D();
const ringColorTmp = new T.Color();
const rings = allInteractiveNodes.map((node, idx) => {
  const ry = getTerrainHeight(node.location.x, node.location.z) + 0.036;
  const isMemory = node.type === 'memory';
  const baseScale = !canOpenNode(node) ? 0 : isMemory ? 0.92 : 1.12;
  ringDummy.position.set(node.location.x, ry, node.location.z);
  ringDummy.rotation.set(0, 0, 0);
  ringDummy.scale.setScalar(baseScale);
  ringDummy.updateMatrix();
  ringInst.setMatrixAt(idx, ringDummy.matrix);
  ringColorTmp.set(isMemory ? PALETTE.blossomMid : PALETTE.lanternGlow);
  ringInst.setColorAt(idx, ringColorTmp);
  return { x: node.location.x, y: ry, z: node.location.z, baseScale, scale: baseScale };
});
ringInst.instanceMatrix.needsUpdate = true;
if (ringInst.instanceColor) ringInst.instanceColor.needsUpdate = true;
scene.add(ringInst);

function setRingColor(idx, hex) {
  if (idx < 0 || idx >= rings.length) return;
  ringColorTmp.set(hex);
  ringInst.setColorAt(idx, ringColorTmp);
  if (ringInst.instanceColor) ringInst.instanceColor.needsUpdate = true;
}

// ============================================================================
// FLOATING SAKURA PETALS & DISCOVERY BURST
// ============================================================================
const rng = createRng(303);
const wisps = [];

// Dropping cherry-blossom flurry (bezier petal shape & flutter tumble from a-flurry-of-cherry-blossoms)
const maxPetals = mobile ? 95 : 190;
const petalShape = new T.PlaneGeometry(0.145, 0.145, 2, 2);
{
  const pPos = petalShape.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    const px = pPos.getX(i);
    const py = pPos.getY(i);
    // Subtle natural petal cupping & arch
    const cupZ = (px * px) * 1.4 - (py * py) * 0.9;
    pPos.setZ(i, cupZ);
  }
  petalShape.computeVertexNormals();
}
const petals = new T.InstancedMesh(petalShape, lib.materials.cherryPetalMat, maxPetals);
const petalPalette = [new T.Color('#ffdce8'), new T.Color('#f7b5ce'), new T.Color('#f298ba'), new T.Color('#fff0f5')];
const petalData = Array.from({ length: maxPetals }, (_, idx) => {
  petals.setColorAt(idx, petalPalette[idx % petalPalette.length]);
  return {
    x: (rng() - 0.5) * 24,
    y: 0.4 + rng() * 8.2,
    z: 22 - rng() * 68,
    vx: (rng() - 0.5) * 0.45,
    vy: 0.45 + rng() * 0.35,
    theta: rng() * Math.PI * 2,
    phi: rng() * Math.PI * 2,
    dTheta: 0.7 + rng() * 0.8,
    dPhi: 0.8 + rng() * 0.9,
    sc: 0.78 + rng() * 0.55,
    restTimer: 0
  };
});
scene.add(petals);
if (reduced) petals.count = 0;

const burstCount = 22;
const burstMesh = new T.InstancedMesh(
  new T.SphereGeometry(0.036, 6, 4),
  new T.MeshBasicMaterial({ color: PALETTE.lanternGlow }),
  burstCount
);
burstMesh.count = 0;
burstMesh.visible = false;
scene.add(burstMesh);
// Put non-reflected micro-markers & distant mountain on Layer 1 so Reflector stays strictly <= 65 draw calls
terrainRes.mountainRidge.layers.set(1);
terrainRes.stepInst.layers.set(1);
terrainRes.gravelMesh.layers.set(1);
shrinePetalInst.layers.set(1);
shrineCore.layers.set(1);
glowPoints.layers.set(1);
guideOrb.layers.set(1);
ringInst.layers.set(1);
petals.layers.set(1);
burstMesh.layers.set(1);
player.traverse((o) => o.layers.set(1));
ghost.traverse((o) => o.layers.set(1));
let burstTimer = 0;
const burstOrigin = new T.Vector3();

function triggerDiscoveryBurst(x, y, z) {
  if (reduced) return;
  burstOrigin.set(x, y + 0.6, z);
  burstTimer = 1.5;
  burstMesh.count = burstCount;
  burstMesh.visible = true;
}

// ============================================================================
// SELECTIVE POST-PROCESSING & QUALITY PRESETS
// ============================================================================
const rt = new T.WebGLRenderTarget(innerWidth, innerHeight, {
  type: T.HalfFloatType
});
const composer = new EffectComposer(renderer, rt);
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(
  new T.Vector2(innerWidth, innerHeight),
  0.24,
  0.42,
  0.88
);
// A pixel whose colour cannot be calculated (not a number) would spread through the blur as a black square.
// mix() with a condition chooses one side; with a number it would calculate with the broken one
{
  const m = bloomPass.materialHighPassFilter;
  m.fragmentShader = m.fragmentShader.replace(
    'float v = luminance',
    'texel.rgb = mix( vec3( 0.0 ), min( texel.rgb, vec3( 1000.0 ) ), greaterThan( texel.rgb, vec3( 0.0 ) ) );\n\t\t\tfloat v = luminance'
  );
}
const outputPass = new OutputPass();
// Painterly colour grade runs after tone mapping on every quality level (one cheap full-screen pass)
const gradePass = createPainterlyGradePass();
composer.addPass(renderPass);
const cinePass = new CinematicPass(scene, camera, sun, { waterLevel: WATER_LEVEL });
composer.addPass(cinePass); // stands in for renderPass on Very High
composer.addPass(bloomPass);
composer.addPass(outputPass);
composer.addPass(gradePass);

let shadersWarm = false; // set once the entry screen has built the shaders for the first preset
// Opens the garden with what the first view shows; the rest follows while the player is already walking
const arrival = createArrival({ renderer, scene, camera, getTarget: () => (usePostFX ? composer.readBuffer : null) });
// 'very_high' is switched off for now. To bring it back, add it here and to the Graphics menu below
const QUALITY_LEVELS = ['low', 'medium', 'high'];
const QUALITY_NAMES = { low: 'Low', medium: 'Medium', high: 'High', very_high: 'Very High' };
let qualityMenu = null;
let qualityIndex = mobile ? 1 : 2;
let usePostFX = true;

// Every lit material has one shader with shadows and one without. The second set is built in the background the
// first time Low is chosen; until it is ready, Low simply keeps the shadows it has
let shadowFreeReady = false;
let shadowFreeJob = null;
let wantShadows = true;
function setShadows(on) {
  renderer.shadowMap.enabled = on;
  sun.castShadow = on;
}
function dropShadowsWhenReady() {
  wantShadows = false;
  if (shadowFreeReady || !shadersWarm) return setShadows(false);
  // Once started it runs to the end, also when another preset is chosen meanwhile, so no work is done twice
  shadowFreeJob ??= arrival.done.then(() => warmPrograms({
    renderer,
    scene,
    camera,
    enter: () => {
      setShadows(false);
      showSurfaces(false);
    },
    leave: () => {
      setShadows(true);
      showSurfaces(cineShown);
    }
  }))
    .catch(() => {}) // whatever is missing is built on first use, as before
    .then(() => {
      shadowFreeReady = true;
      setShadows(wantShadows);
    });
}
function keepShadows() {
  wantShadows = true;
  setShadows(true);
}

// ---- Very High: ray-marched light (cinematicPass.js) on surfaces of their own (cineSurface.js).
// The light starts at once; the surface shaders are built in the background and appear when all are ready
let veryHigh = false;
let cineShown = false; // whether the scene shows the Very High surfaces
let cineReady = false;
let cineJob = null;
let cineEnv = 1;
const relief = createRelief(renderer, lib.relief);
function showSurfaces(on) {
  surface.cinematic = on;
  relief.apply(on);
  pond.setCinematic(on, renderer);
}
function switchSurfaces(on) {
  if (cineShown === on) return;
  cineShown = on;
  showSurfaces(on);
  scene.traverse((o) => {
    for (const m of [o.material].flat()) if (m?.userData.stylized || m?.normalMap || m?.bumpMap) m.needsUpdate = true;
  });
}
function setVeryHigh(on) {
  veryHigh = on;
  cinePass.setEnabled(on);
  renderPass.enabled = !on;
  // Finer shadows close to the player; the map is only drawn again when the player has walked a few metres
  const size = on ? 3072 : 2048;
  if (sun.shadow.mapSize.x !== size) {
    sun.shadow.mapSize.set(size, size);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    const half = on ? 33 : 36;
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = on ? 0.03 : 0.022;
  }
  if (!on) return switchSurfaces(false);
  if (cineReady || !shadersWarm) return switchSurfaces(true);
  let shadowsBefore = true;
  cineJob ??= arrival.done.then(() => warmPrograms({
    renderer,
    scene,
    camera,
    enter: () => {
      shadowsBefore = renderer.shadowMap.enabled;
      setShadows(true);
      showSurfaces(true);
    },
    leave: () => {
      setShadows(shadowsBefore);
      showSurfaces(cineShown);
    }
  }))
    .catch(() => {})
    .then(() => {
      cineReady = true;
      if (veryHigh) switchSurfaces(true);
    });
}

// Very High gives the sun more and the even light from all sides less, so that shapes come out.
// beam/haze: light the air throws back from sun and sky; air: [even haze, mist near the ground, how fast it thins out upward]
const CINE_LIGHT = {
  golden: { sun: 1.8, hemi: 0.42, fill: 0.4, env: 0.62, beam: 0.42, haze: 0.60, glow: 1.5, air: [0.0020, 0.018, 0.6] },
  daylight: { sun: 1.35, hemi: 0.62, fill: 0.7, env: 0.75, beam: 0.40, haze: 0.60, glow: 2.4, air: [0.0016, 0.014, 0.7] },
  twilight: { sun: 1.15, hemi: 0.70, fill: 0.7, env: 0.60, beam: 0.60, haze: 1.0, glow: 2.6, air: [0.0022, 0.030, 0.55] },
  sunset: { sun: 1.05, hemi: 0.60, fill: 0.6, env: 0.72, beam: 0.34, haze: 0.45, glow: 1.8, air: [0.0016, 0.014, 0.7] },
  morning: { sun: 1.25, hemi: 0.50, fill: 0.25, env: 0.62, beam: 0.24, haze: 0.60, glow: 1.2, air: [0.0016, 0.018, 0.65] }
};
const PLAIN_LIGHT = { sun: 1, hemi: 1, fill: 1, env: 1 };
const cineAir = new T.Vector3();
let cineBeam = 0.3;
let cineHaze = 0.5;
function updateCinematic(look, amount, t) {
  const u = cinePass.airMat.uniforms;
  cineUniforms.uCineTime.value = t;
  cineUniforms.uCineSun.value.subVectors(sun.position, sun.target.position).normalize();
  cineUniforms.uCineSunColor.value.copy(sun.color).multiplyScalar(sun.intensity * 0.32);
  cineUniforms.uCineSky.value.copy(scene.fog.color);
  const g = cineUniforms.uCineGlow;
  g.value = T.MathUtils.lerp(g.value, look.glow, amount);
  u.uAir.value.lerp(cineAir.fromArray(look.air), amount);
  cineBeam = T.MathUtils.lerp(cineBeam, look.beam, amount);
  cineHaze = T.MathUtils.lerp(cineHaze, look.haze, amount);
  u.uSunLight.value.copy(sun.color).multiplyScalar(sun.intensity * cineBeam);
  u.uSkyLight.value.copy(scene.fog.color).multiplyScalar(cineHaze);
}

function sizeBloom() {
  if (veryHigh) bloomPass.setSize(innerWidth / 2, innerHeight / 2);
  else bloomPass.setSize(innerWidth, innerHeight);
}

function applyQualityPreset(level) {
  setVeryHigh(level === 'very_high');
  if (level === 'low') {
    renderer.setPixelRatio(1);
    dropShadowsWhenReady();
    usePostFX = true;
    bloomPass.enabled = false;
    gradePass.uniforms.uSharpen.value = 0.0;
    pond.setWaterMode('low');
    petals.visible = false;
    petals.count = 0;
    guideOrb.visible = false;
    activeLightCount = 2;
  } else if (level === 'medium') {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    keepShadows();
    usePostFX = true;
    bloomPass.enabled = false;
    gradePass.uniforms.uSharpen.value = 0.22;
    pond.setWaterMode('medium');
    petals.visible = !reduced;
    petals.count = reduced ? 0 : Math.floor(maxPetals * 0.55);
    guideOrb.visible = true;
    activeLightCount = 4;
  } else if (level === 'very_high') {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    keepShadows();
    usePostFX = true;
    bloomPass.enabled = true;
    bloomPass.radius = 0.55;
    gradePass.uniforms.uSharpen.value = 0.50;
    pond.setWaterMode('very_high');
    petals.visible = !reduced;
    petals.count = reduced ? 0 : Math.floor(maxPetals * 0.78);
    guideOrb.visible = true;
    activeLightCount = LIGHT_POOL_SIZE;
  } else {
    renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2.0));
    keepShadows();
    usePostFX = true;
    bloomPass.enabled = true;
    bloomPass.threshold = 0.78;
    bloomPass.strength = 0.38;
    bloomPass.radius = 0.62;
    gradePass.uniforms.uSharpen.value = 0.32;
    pond.setWaterMode('high');
    petals.visible = !reduced;
    petals.count = reduced ? 0 : Math.floor(maxPetals * 0.78);
    guideOrb.visible = true;
    activeLightCount = LIGHT_POOL_SIZE;
  }
  atmosphere.setQuality(level);
  terrainRes.groundCover.setDensity(level);
  const drawnRatio = renderer.getPixelRatio() * (veryHigh ? cinePass.scale : 1);
  snowfall.setQuality(level, drawnRatio);
  winterDecor.setPixelRatio(drawnRatio);
  glowPointsMat.uniforms.uPixelRatio.value = drawnRatio;
  composer.setSize(innerWidth, innerHeight);
  composer.setPixelRatio(renderer.getPixelRatio());
  sizeBloom();
  gradePass.setResolution(innerWidth, innerHeight, renderer.getPixelRatio());
  renderer.shadowMap.needsUpdate = true;
  const qText = QUALITY_NAMES[level];
  $('qualityButton').querySelector('.slot-label').textContent = qText;
  $('qualityButton').title = `Graphics: ${qText}`;
  qualityMenu?.refresh();
}
applyQualityPreset(QUALITY_LEVELS[qualityIndex]);

function setQuality(level) {
  const idx = QUALITY_LEVELS.indexOf(level);
  if (idx < 0) return;
  qualityIndex = idx;
  applyQualityPreset(level);
}
const beforeOptionMenu = () => {
  exitCanvasPointerLock(true);
  closeTodayDrawer();
  game?.hud.closeAdventure();
  $('map').hidden = true;
  $('journal').hidden = true;
};
qualityMenu = createOptionMenu({
  button: $('qualityButton'),
  anchor: $('pouchButton'),
  title: 'Graphics',
  options: [
    { id: 'low', icon: 'low', label: 'Low', hint: 'Smoothest · no shadows' },
    { id: 'medium', icon: 'medium', label: 'Medium', hint: 'Balanced · shadows on' },
    { id: 'high', icon: 'high', label: 'High', hint: 'Sharp with soft glow' }
  ],
  getValue: () => QUALITY_LEVELS[qualityIndex],
  onPick: (level) => {
    setQuality(level);
    showStatusToast(`Graphics: ${QUALITY_NAMES[level]}`, 2200);
  },
  onOpen: beforeOptionMenu
});

// ============================================================================
// SKY / LIGHTING MOOD PRESETS (Spring Daylight · Golden Afternoon · Quiet Twilight)
// ============================================================================
const MOOD_PRESETS = [
  {
    key: 'daylight',
    label: 'Winter',
    icon: '❄',
    hint: 'Snowfall and Christmas lights',
    bg: new T.Color('#4a4d90'),
    fog: new T.Color('#57548e'),
    fogDensity: 0.0044,
    skyTint: new T.Color('#ffffff'),
    sunColor: new T.Color('#ffd9c2'),
    sunInt: 1.3,
    hemiSky: new T.Color('#b3b0cc'),
    hemiGround: new T.Color('#776a76'),
    hemiInt: 0.62,
    lightScale: 1.7,
    starOp: 0.8,
    moonOp: 0.75
  },
  {
    key: 'golden',
    label: 'Afternoon',
    icon: '☀',
    hint: 'Warm sun and falling petals',
    bg: new T.Color('#d3bfd2'),
    fog: new T.Color('#d8c0cc'),
    fogDensity: 0.0026,
    skyTint: new T.Color('#ffffff'),
    sunColor: new T.Color('#ffd8ac'),
    sunInt: 2.6,
    hemiSky: new T.Color('#d6c6ec'),
    hemiGround: new T.Color('#74704c'),
    hemiInt: 0.8,
    lightScale: 0.8,
    starOp: 0.0,
    moonOp: 0.0
  },
  {
    key: 'twilight',
    label: 'Twilight',
    icon: '🌙',
    hint: 'Moon, stars and lanterns',
    bg: new T.Color('#2b3957'),
    fog: new T.Color('#3d4d6e'),
    fogDensity: 0.0042,
    skyTint: new T.Color('#7a88b2'),
    sunColor: new T.Color('#f2bf8c'),
    sunInt: 1.45,
    hemiSky: new T.Color('#7480d4'),
    hemiGround: new T.Color('#222648'),
    hemiInt: 0.56,
    lightScale: 1.55,
    starOp: 0.72,
    moonOp: 0.65
  },
  {
    key: 'sunset',
    label: 'Golden Hour',
    icon: '🌇',
    hint: 'Low sun, long shadows, natural light',
    bg: new T.Color('#c09a80'),
    fog: new T.Color('#c0a08a'),
    fogDensity: 0.0062,
    skyTint: new T.Color('#ffffff'),
    sunColor: new T.Color('#ffae62'),
    sunInt: 5.6,
    hemiSky: new T.Color('#a9b4cc'),
    hemiGround: new T.Color('#6b563c'),
    hemiInt: 0.55,
    lightScale: 1.0,
    starOp: 0.0,
    moonOp: 0.0
  },
  {
    key: 'morning',
    label: 'Clear Morning',
    icon: '🌤',
    hint: 'Cool blue air, soft natural light',
    bg: new T.Color('#8fa6cf'),
    fog: new T.Color('#93a8cf'),
    fogDensity: 0.0056,
    skyTint: new T.Color('#ffffff'),
    sunColor: new T.Color('#ffe3cc'),
    sunInt: 4.0,
    hemiSky: new T.Color('#8fb0f2'),
    hemiGround: new T.Color('#4d5a56'),
    hemiInt: 0.75,
    lightScale: 0.8,
    starOp: 0.0,
    moonOp: 0.0
  }
];
let moodIndex = 0;
let curMoodLightScale = 0.55;

function setMoodByKey(key, silent = false) {
  const idx = MOOD_PRESETS.findIndex((m) => m.key === key);
  if (idx < 0) return;
  if (key in naturalLight && !naturalLight[key]) {
    const made = createGoldenSky(renderer, key === 'morning');
    (key === 'morning' ? coolSky : goldenSky).value = made.texture;
    naturalLight[key] = made.environment;
  }
  moodIndex = idx;
  showMoodOnButton();
  if (!silent) showStatusToast(`Weather: ${MOOD_PRESETS[moodIndex].label}`, 2200);
}
const moodMenu = createOptionMenu({
  button: $('moodButton'),
  anchor: $('pouchButton'),
  title: 'Weather and sky',
  options: MOOD_PRESETS.map((m) => ({ id: m.key, icon: m.key, label: m.label, hint: m.hint })),
  getValue: () => MOOD_PRESETS[moodIndex].key,
  onPick: (key) => setMoodByKey(key),
  onOpen: beforeOptionMenu
});
function showMoodOnButton() {
  const { key, label } = MOOD_PRESETS[moodIndex];
  setIcon($('moodButton').querySelector('.slot-icon'), key);
  $('moodButton').querySelector('.slot-label').textContent = label;
  $('moodButton').title = `Weather and sky: ${label} (V)`;
  moodMenu.refresh();
}

// ============================================================================
// STATUS TOAST, PROGRESS, INDEXEDDB PHOTOS & SYNTHESIZED SOUNDSCAPE
// ============================================================================
let started = false;
let sound = true;
let nearest = -1;
let activeNode = null;
let yaw = HERO_SITES.spawn.yaw;
let pitch = 0.20;
let camZoom = 1.0;
let mouseLockEnabled = false;
let isPointerLocked = false;
let unlockedForUi = false;
let opening = 0;
let ghostShyTimer = 0;
let organPulseTimer = 0;
let stepTimer = 0;
let firstFrameRendered = false;
let screenPrograms = 'missing'; // the shaders of everything visible at the start: missing | building | ready

let statusToastTimer = null;
/** Messages come with little pictures at the ends, which do not go with the embroidered look */
const plainWords = (text) => text.replace(/^[^\p{L}\p{N}"“★☆+]+|\s*[✦✿❀]+\s*$/gu, '');
function showStatusToast(text, durationMs = 3600) {
  const el = $('status');
  if (!el) return;
  el.textContent = plainWords(text);
  if (statusToastTimer) clearTimeout(statusToastTimer);
  statusToastTimer = setTimeout(() => {
    el.textContent = '';
  }, durationMs);
}

let rpgBannerTimer = null;
function showRpgBanner(sub, title) {
  const banner = $('rpgBanner');
  if (!banner) return;
  $('rpgBannerSub').textContent = plainWords(sub);
  $('rpgBannerTitle').textContent = plainWords(title);
  banner.hidden = false;
  requestAnimationFrame(() => banner.classList.add('show'));
  if (rpgBannerTimer) clearTimeout(rpgBannerTimer);
  rpgBannerTimer = setTimeout(() => {
    banner.classList.remove('show');
    setTimeout(() => {
      if (!banner.classList.contains('show')) banner.hidden = true;
    }, 480);
  }, 3600);
}

const PROGRESS_KEY = 'hir_garden_progress_v1';
const PHOTO_DB_NAME = 'hir_garden_photos_v1';
const PHOTO_STORE = 'photos';
const foundDiscoveries = new Set();
const foundMemories = new Set();
const customPhotos = new Map();
let uploadedEaselTexture = null;

function loadSavedProgress() {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    saved.discoveries?.forEach((id) => foundDiscoveries.add(id));
    saved.memories?.forEach((id) => foundMemories.add(id));
  } catch {
    // ignore storage access issues
  }
}

function saveProgress() {
  try {
    localStorage.setItem(
      PROGRESS_KEY,
      JSON.stringify({
        discoveries: [...foundDiscoveries],
        memories: [...foundMemories]
      })
    );
  } catch {
    // ignore storage access issues
  }
}

function openPhotoDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(PHOTO_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PHOTO_STORE)) {
        db.createObjectStore(PHOTO_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function savePhotoToDB(id, dataUrl) {
  try {
    const db = await openPhotoDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(PHOTO_STORE, 'readwrite');
      tx.objectStore(PHOTO_STORE).put(dataUrl, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // gracefully ignore in private browsing or restricted storage
  }
}

function applyPhotoTo3DEasel(dataUrl, targetMesh = animatedProps.photoStandArt) {
  const artMesh = targetMesh;
  if (!artMesh || !dataUrl) return;
  const img = new Image();
  img.onload = () => {
    const tex = new T.Texture(img);
    tex.colorSpace = T.SRGBColorSpace;
    tex.needsUpdate = true;
    if (targetMesh === animatedProps.photoStandArt && uploadedEaselTexture) uploadedEaselTexture.dispose();
    if (targetMesh === animatedProps.photoStandArt) uploadedEaselTexture = tex;
    artMesh.material.map = tex;
    artMesh.material.needsUpdate = true;
  };
  img.src = dataUrl;
}

async function loadSavedPhotosFromDB() {
  try {
    const db = await openPhotoDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(PHOTO_STORE, 'readonly');
      const store = tx.objectStore(PHOTO_STORE);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          customPhotos.set(cursor.key, cursor.value);
          cursor.continue();
        } else {
          resolve();
        }
      };
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (customPhotos.has('memory-02')) {
      applyPhotoTo3DEasel(customPhotos.get('memory-02'), animatedProps.photoStandArt);
    }
    if (customPhotos.has('memory-11')) {
      applyPhotoTo3DEasel(customPhotos.get('memory-11'), animatedProps.childhoodPhotoArt);
    }
  } catch {
    // ignore storage access issues
  }
}

loadSavedProgress();
loadSavedPhotosFromDB();
let trailCompleteTriggered =
  foundDiscoveries.size === ORIGINAL_DISCOVERIES.length &&
  foundMemories.size === publicMemories.length;

// Living Daily Entry Greeting (visit-aware + time-of-day sky match + daily whispers)
const VISITS_KEY = 'hir_garden_visits_v1';
let visitCount = 0;
try {
  visitCount = Math.max(0, parseInt(localStorage.getItem(VISITS_KEY) || '0', 10) || 0);
} catch {
  visitCount = 0;
}

const entryGreeting = getEntryGreeting({
  visitCount,
  memoriesFound: foundMemories.size,
  totalMemories: MEMORIES_READABLE ? publicMemories.length : 0,
  wishLanternCount: skyLanterns.length
});

if ($('entryEyebrow')) $('entryEyebrow').textContent = entryGreeting.eyebrow;
if ($('entryHeading')) $('entryHeading').innerHTML = entryGreeting.headingHtml;
if ($('entryLead')) $('entryLead').textContent = entryGreeting.lead;
if ($('begin')) $('begin').textContent = entryGreeting.buttonLabel;
if ($('entryStatusTrail')) $('entryStatusTrail').textContent = entryGreeting.trailPill;
if ($('entryStatusSky')) $('entryStatusSky').textContent = entryGreeting.skyPill;
if ($('entryStatusExtra')) $('entryStatusExtra').textContent = entryGreeting.extraPill;

// Start in sky mood matching her real local time of day (Clear Blue Day · Golden Afternoon · Starry Twilight)
moodIndex = getRealTimeMoodIndex();
{
  const initMood = MOOD_PRESETS[moodIndex];
  moodUniforms.uAfternoon.value = initMood.key === 'golden' ? 1 : 0;
  moodUniforms.uWinter.value = initMood.key === 'daylight' ? 1 : 0;
  scene.background.copy(initMood.bg);
  scene.fog.color.copy(initMood.fog);
  scene.fog.density = initMood.fogDensity;
  skyMat.color.copy(initMood.skyTint);
  sun.color.copy(initMood.sunColor);
  sun.intensity = initMood.sunInt;
  hemi.color.copy(initMood.hemiSky);
  hemi.groundColor.copy(initMood.hemiGround);
  hemi.intensity = initMood.hemiInt;
  starMat.opacity = initMood.starOp;
  starField.visible = initMood.starOp > 0.02;
  moon.material.opacity = initMood.moonOp;
  moon.visible = initMood.moonOp > 0.02;
  moonHalo.material.opacity = initMood.moonOp;
  moonHalo.visible = initMood.moonOp > 0.02;
  curMoodLightScale = initMood.lightScale;
  showMoodOnButton();
}

allInteractiveNodes.forEach((node, idx) => {
  const visited = node.type === 'discovery' ? foundDiscoveries.has(node.id) : foundMemories.has(node.id);
  if (visited) setRingColor(idx, '#f5d292');
});

let audioCtx;
let audioMasterGain;
let gameAudioDucked = false;
let ambientGain;
let waterGain;
let sharedNoiseBuffer;

function setGameAudioDuck(ducked) {
  const next = !!ducked;
  if (next === gameAudioDucked) return;
  gameAudioDucked = next;
  if (!audioCtx || !audioMasterGain) return;
  audioMasterGain.gain.setTargetAtTime(next ? 0.6 : 1.0, audioCtx.currentTime, next ? 0.08 : 0.22);
}

function ensureAudio() {
  if (!sound) return;
  audioCtx ??= new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  if (!audioMasterGain) {
    audioMasterGain = audioCtx.createGain();
    audioMasterGain.gain.value = gameAudioDucked ? 0.6 : 1.0;
    audioMasterGain.connect(audioCtx.destination);
  }
  if (!sharedNoiseBuffer) {
    const bufferSize = audioCtx.sampleRate * 2;
    sharedNoiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = sharedNoiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2) * 0.12;
    }
  }
  if (!ambientGain) {
    const noise = audioCtx.createBufferSource();
    noise.buffer = sharedNoiseBuffer;
    noise.loop = true;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 380;
    ambientGain = audioCtx.createGain();
    ambientGain.gain.value = 0.055;
    noise.connect(filter);
    filter.connect(ambientGain);
    ambientGain.connect(audioMasterGain);
    noise.start();
  }
  if (!waterGain) {
    const waterNoise = audioCtx.createBufferSource();
    waterNoise.buffer = sharedNoiseBuffer;
    waterNoise.loop = true;
    const waterFilter = audioCtx.createBiquadFilter();
    waterFilter.type = 'bandpass';
    waterFilter.frequency.value = 920;
    waterFilter.Q.value = 1.3;
    waterGain = audioCtx.createGain();
    waterGain.gain.value = 0.0;
    waterNoise.connect(waterFilter);
    waterFilter.connect(waterGain);
    waterGain.connect(audioMasterGain);
    waterNoise.start();
  }
}

function playFootstep() {
  if (!sound || !audioCtx || audioCtx.state !== 'running' || !sharedNoiseBuffer) return;
  const src = audioCtx.createBufferSource();
  src.buffer = sharedNoiseBuffer;
  const filter = audioCtx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 540 + Math.random() * 140;
  filter.Q.value = 1.6;
  const g = audioCtx.createGain();
  const t = audioCtx.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.028, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
  src.connect(filter);
  filter.connect(g);
  g.connect(audioMasterGain);
  src.start(t, Math.random() * 1.4, 0.07);
}

/** A few bright notes from one side: `pan` -1 left … 1 right, `volume` 0..1. */
function chimeFrom(notes, pan, volume) {
  if (!sound) return;
  ensureAudio();
  const out = audioCtx.createStereoPanner();
  out.pan.value = T.MathUtils.clamp(pan, -1, 1);
  out.connect(audioMasterGain);
  notes.forEach((f, i) => {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    const t = audioCtx.currentTime + i * 0.1;
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09 * Math.max(0.02, volume), t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + 0.25);
  });
}

function chime(notes) {
  if (!sound) return;
  ensureAudio();
  if (cataclysm.getIntensity() > 0.2) {
    // Creepy detuned dark tritone toll instead of cheerful chimes in the corrupted world
    const base = Array.isArray(notes) && notes.length ? Math.max(72, notes[0] * 0.22) : 92;
    [base, base * 1.414, base * 0.94].forEach((f, i) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      const t = audioCtx.currentTime + i * 0.09;
      o.type = i === 0 ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.92, t + 1.4);
      const lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.028, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
      o.connect(lp);
      lp.connect(g);
      g.connect(audioMasterGain);
      o.start(t);
      o.stop(t + 1.6);
    });
    return;
  }
  notes.forEach((f, i) => {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    const t = audioCtx.currentTime + i * 0.14;
    o.type = 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.038, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    o.connect(g);
    g.connect(audioMasterGain);
    o.start(t);
    o.stop(t + 1.5);
  });
}

function playRoyalDrumBoom() {
  if (!sound) return;
  ensureAudio();
  const t = audioCtx.currentTime;
  // Deep resonant Joseon Buk / Sinmungo drum body
  const body = audioCtx.createOscillator();
  const bodyGain = audioCtx.createGain();
  body.type = 'sine';
  body.frequency.setValueAtTime(118, t);
  body.frequency.exponentialRampToValueAtTime(44, t + 0.24);
  body.frequency.exponentialRampToValueAtTime(34, t + 1.45);
  bodyGain.gain.setValueAtTime(0.001, t);
  bodyGain.gain.exponentialRampToValueAtTime(0.32, t + 0.018);
  bodyGain.gain.exponentialRampToValueAtTime(0.0008, t + 1.65);
  body.connect(bodyGain);
  bodyGain.connect(audioMasterGain);
  body.start(t);
  body.stop(t + 1.7);

  // Warm wooden harmonic knock
  const knock = audioCtx.createOscillator();
  const knockGain = audioCtx.createGain();
  knock.type = 'triangle';
  knock.frequency.setValueAtTime(215, t);
  knock.frequency.exponentialRampToValueAtTime(86, t + 0.14);
  knockGain.gain.setValueAtTime(0.001, t);
  knockGain.gain.exponentialRampToValueAtTime(0.14, t + 0.008);
  knockGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.35);
  knock.connect(knockGain);
  knockGain.connect(audioMasterGain);
  knock.start(t);
  knock.stop(t + 0.38);
}

function playOrganChord(notes, delaySec = 0, durationSec = 2.2) {
  if (!sound || cataclysm.getIntensity() > 0.2) return;
  ensureAudio();
  notes.forEach((f, i) => {
    const o1 = audioCtx.createOscillator();
    const o2 = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const g = audioCtx.createGain();
    const t = audioCtx.currentTime + delaySec + i * 0.06;
    o1.type = 'triangle';
    o2.type = 'sine';
    o1.frequency.value = f;
    o2.frequency.value = f * 2;
    filter.type = 'lowpass';
    filter.frequency.value = 1100;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.03, t + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, t + durationSec);
    o1.connect(filter);
    o2.connect(filter);
    filter.connect(g);
    g.connect(audioMasterGain);
    o1.start(t);
    o2.start(t);
    o1.stop(t + durationSec + 0.1);
    o2.stop(t + durationSec + 0.1);
  });
}

function playOrganNote(freq, durationSec = 1.1, volume = 1) {
  organPulseTimer = Math.max(organPulseTimer, 1.4);
  if (!sound) return;
  ensureAudio();
  const o1 = audioCtx.createOscillator();
  const o2 = audioCtx.createOscillator();
  const filter = audioCtx.createBiquadFilter();
  const g = audioCtx.createGain();
  const t = audioCtx.currentTime;
  o1.type = 'triangle';
  o2.type = 'sine';
  o1.frequency.value = freq;
  o2.frequency.value = freq * 2;
  filter.type = 'lowpass';
  filter.frequency.value = 1250;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.048 * Math.max(0.05, volume), t + 0.04);
  g.gain.exponentialRampToValueAtTime(0.0001, t + durationSec);
  o1.connect(filter);
  o2.connect(filter);
  filter.connect(g);
  g.connect(audioMasterGain);
  o1.start(t);
  o2.start(t);
  o1.stop(t + durationSec + 0.06);
  o2.stop(t + durationSec + 0.06);
}

const MUSIC_BOX_NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
let musicBoxTimer = 3.2;
let musicBoxIdx = 0;

/** @returns {number | undefined} seconds until the next note, when a tune is playing */
function playGentleMusicBoxNote() {
  if (!sound || !audioCtx || audioCtx.state !== 'running') return;
  if (cataclysm.getIntensity() > 0.2) {
    // Haunting distant out-of-tune horror bell toll instead of cute music box
    const eerieNotes = [98.0, 103.83, 138.59, 87.31, 92.5];
    const f = eerieNotes[musicBoxIdx % eerieNotes.length];
    musicBoxIdx++;
    const t = audioCtx.currentTime;
    [f, f * 1.059].forEach((hz) => {
      const o = audioCtx.createOscillator();
      const lp = audioCtx.createBiquadFilter();
      const g = audioCtx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(hz, t);
      o.frequency.exponentialRampToValueAtTime(hz * 0.96, t + 3.2);
      lp.type = 'lowpass';
      lp.frequency.value = 280;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.011, t + 0.15);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);
      o.connect(lp);
      lp.connect(g);
      g.connect(audioMasterGain);
      o.start(t);
      o.stop(t + 3.5);
    });
    return;
  }
  if (MOOD_PRESETS[moodIndex].key === 'daylight') {
    const { freq, wait } = nextCarolNote();
    playMusicBoxTone(freq, 0.011);
    return wait;
  }
  const seq = [0, 3, 5, 4, 2, 5, 6, 3, 1, 4, 7, 5];
  playMusicBoxTone(MUSIC_BOX_NOTES[seq[musicBoxIdx % seq.length]], 0.014);
  musicBoxIdx++;
}

function playMusicBoxTone(freq, volume) {
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  const t = audioCtx.currentTime;
  o.type = 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.045);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
  o.connect(g);
  g.connect(audioMasterGain);
  o.start(t);
  o.stop(t + 2.5);
}

function playOrganMelody() {
  organPulseTimer = 4.5;
  if (!sound) return;
  ensureAudio();
  const progression = [
    { delay: 0.0, notes: [261.63, 329.63, 392.0, 523.25], dur: 1.15 },
    { delay: 0.85, notes: [220.0, 261.63, 329.63, 392.0], dur: 1.15 },
    { delay: 1.7, notes: [174.61, 261.63, 329.63, 440.0], dur: 1.15 },
    { delay: 2.55, notes: [196.0, 293.66, 329.63, 392.0], dur: 1.15 },
    { delay: 3.4, notes: [261.63, 329.63, 392.0, 493.88, 587.33], dur: 2.4 }
  ];
  progression.forEach((step) => playOrganChord(step.notes, step.delay, step.dur));
}

function playCandlePuff(relight = false) {
  if (!sound) return;
  ensureAudio();
  if (relight) {
    chime([523.25, 659.25]);
    return;
  }
  if (sharedNoiseBuffer) {
    const src = audioCtx.createBufferSource();
    src.buffer = sharedNoiseBuffer;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 680;
    const g = audioCtx.createGain();
    const t = audioCtx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.08, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    src.connect(filter);
    filter.connect(g);
    g.connect(audioMasterGain);
    src.start(t, 0.2, 0.35);
  }
  chime([659.25, 783.99, 1046.5]);
}

// ============================================================================
// UI PANELS: MAP, COMPACT JOURNAL, PHOTO VIEWER & INTERACTION
// ============================================================================
function updateProgressUI() {
  if (!MEMORIES_READABLE) {
    showLanterns($('count'), foundDiscoveries.size, ORIGINAL_DISCOVERIES.length, `${foundDiscoveries.size} of ${ORIGINAL_DISCOVERIES.length} places found`);
    $('journalButton').style.setProperty('display', 'none', 'important'); // the bar's own style beats `hidden`
    $('mapMemories').closest('.map-section').hidden = true;
    renderMapAndJournal();
    return;
  }
  const memories = `${foundMemories.size} of ${publicMemories.length} memories`;
  showLanterns($('count'), foundDiscoveries.size, ORIGINAL_DISCOVERIES.length, `${foundDiscoveries.size} of ${ORIGINAL_DISCOVERIES.length} places and ${memories} found`);
  $('count').insertAdjacentHTML('beforeend', `<span class="more">${memories}</span>`);
  $('journalCount').textContent = `${foundMemories.size}/${publicMemories.length}`;
  renderMapAndJournal();
}

function renderMapAndJournal() {
  const discContainer = $('mapDiscoveries');
  discContainer.innerHTML = '';
  ORIGINAL_DISCOVERIES.forEach((d, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'map-item' + (foundDiscoveries.has(d.id) ? ' visited' : '');
    btn.innerHTML = `<span>${plainName(d.name)}</span><span class="status-dot">${foundDiscoveries.has(d.id) ? 'Found' : ''}</span>`;
    btn.onclick = () => teleportToNode(idx);
    discContainer.appendChild(btn);
  });

  if (!MEMORIES_READABLE) return;
  const memContainer = $('mapMemories');
  memContainer.innerHTML = '';
  publicMemories.forEach((m, idx) => {
    const nodeIdx = ORIGINAL_DISCOVERIES.length + idx;
    const isNew = NEW_FEATURE_MEMORY_IDS.includes(m.id) && !foundMemories.has(m.id) && !seenNewIds.has(m.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'map-item' + (foundMemories.has(m.id) ? ' visited' : '');
    btn.innerHTML = `<span>${String(idx + 1).padStart(2, '0')} ${m.title}${isNew ? '<em class="new-badge">New</em>' : ''}</span><span class="status-dot">${foundMemories.has(m.id) ? 'Found' : ''}</span>`;
    btn.onclick = () => teleportToNode(nodeIdx);
    memContainer.appendChild(btn);
  });

  const jList = $('journalList');
  jList.innerHTML = '';
  publicMemories.forEach((m, idx) => {
    const visited = foundMemories.has(m.id);
    const isNew = NEW_FEATURE_MEMORY_IDS.includes(m.id) && !visited && !seenNewIds.has(m.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'journal-item' + (visited ? ' visited' : '');
    btn.innerHTML = `<span><strong>${m.code}</strong> ${m.title}${isNew ? '<em class="new-badge">New</em>' : ''}<br><small style="margin:2px 0 0;opacity:.7">${m.date}</small></span><span class="status-dot">${visited ? 'View' : 'Walk there'}</span>`;
    btn.onclick = () => {
      $('journal').hidden = true;
      $('journalButton').setAttribute('aria-expanded', 'false');
      teleportToNode(ORIGINAL_DISCOVERIES.length + idx, visited);
    };
    jList.appendChild(btn);
  });
}

/** Fast travel and the tour are off during a round of hide & seek. */
function travelBlocked() {
  if (!game?.travelLocked) return false;
  showStatusToast('🙈 No fast travel during hide & seek!', 2200);
  return true;
}

function goToSwanPier() {
  if (travelBlocked()) return;
  stopTour();
  seatedSpot = null;
  if (game?.isInSwanBoat?.()) game.boardOrLeaveSwanBoat();
  const px = SWAN_LAKE.pierX1 - 1.05;
  const pz = SWAN_LAKE.pierZ;
  player.position.set(px, getWalkableHeight(px, pz), pz);
  player.rotation.y = Math.PI * 0.5;
  yaw = -Math.PI * 0.5;
  closeMessage();
  $('map').hidden = true;
  $('journal').hidden = true;
  $('mapButton').setAttribute('aria-expanded', 'false');
  $('journalButton').setAttribute('aria-expanded', 'false');
  keys.clear();
  // bring the empty boat home if it was left at Moon Island or out on the lake
  const boatWhere = game?.swanBoat?.whereIs?.();
  const called = boatWhere && boatWhere !== 'pier' && boatWhere !== 'coming' && game.callBoat('pier', { quiet: true }) === 'ok';
  showStatusToast(
    called
      ? '🦢 Arrived at the Pier — the Swan Boat is gliding back to meet you!'
      : '🦢 Arrived at Moonlight Swan Lake Pier — step to the tip & press E to board!',
    4200
  );
}

$('mapSwanPierBtn')?.addEventListener('click', goToSwanPier);

function snapCameraToPlayer() {
  const inIndoor = isInsideTeaHouse(player.position.x, player.position.z) ||
    isInsideThroneHall(player.position.x, player.position.z) ||
    isInsideDonggungHall(player.position.x, player.position.z);
  const effPitch = clampPitch(pitch, inIndoor);
  const dist = inIndoor ? 3.2 : 4.6 * camZoom;
  const pivotY = player.position.y + (inIndoor ? 1.32 : 1.42);
  camera.position.set(
    player.position.x + Math.sin(yaw) * dist * Math.cos(effPitch),
    pivotY + dist * Math.sin(effPitch),
    player.position.z + Math.cos(yaw) * dist * Math.cos(effPitch)
  );
  camTarget.copy(camera.position);
}

function quickTravelTo(x, z, targetYaw, toastMsg) {
  if (travelBlocked()) return;
  stopTour();
  seatedSpot = null;
  if (currentAvatar?.activeEmote === 'sit') currentAvatar.setEmote?.('stop');
  if (game?.isInSwanBoat?.()) game.boardOrLeaveSwanBoat();
  if (game?.isInHotBalloon?.()) game.boardOrLeaveBalloon();
  player.position.set(x, getWalkableHeight(x, z), z);
  player.rotation.y = targetYaw + Math.PI;
  yaw = targetYaw;
  snapCameraToPlayer();
  updateSunShadowCenter(x, z, true);
  closeMessage();
  $('map').hidden = true;
  $('journal').hidden = true;
  $('mapButton').setAttribute('aria-expanded', 'false');
  $('journalButton').setAttribute('aria-expanded', 'false');
  keys.clear();
  if (toastMsg) showStatusToast(toastMsg, 3600);
}
$('mapPalaceGateBtn')?.addEventListener('click', () =>
  quickTravelTo(HERO_SITES.palaceGate.x, HERO_SITES.palaceGate.z, 0.0, '🏛️ Arrived at Gwanghwamun — the Grand Fortress Gate')
);
$('mapYeongjegyoBtn')?.addEventListener('click', () =>
  quickTravelTo(HERO_SITES.yeongjegyo.x, HERO_SITES.yeongjegyo.z, 0.0, '🌉 Arrived at Yeongjegyo Bridge over Geumcheon Royal Canal')
);
$('mapThroneHallBtn')?.addEventListener('click', () =>
  quickTravelTo(0.0, PALACE_LAYOUT.throneHall.z + 2.4, 0.0, '👑 Arrived inside Geunjeongjeon — the Grand Royal Throne Hall')
);
$('mapGyeonghoeruBtn')?.addEventListener('click', () =>
  quickTravelTo(HERO_SITES.gyeonghoeru.x, HERO_SITES.gyeonghoeru.z, HERO_SITES.gyeonghoeru.yaw, '🪷 Arrived on Gyeonghoeru — the 2nd-Floor Floating Water Pavilion')
);
$('mapDonggungBtn')?.addEventListener('click', () =>
  quickTravelTo(HERO_SITES.donggung.x, HERO_SITES.donggung.z, HERO_SITES.donggung.yaw, '🏮 Arrived at Donggung Crown Prince Residence & Amisan Terraces')
);
$('mapSecretGardenBtn')?.addEventListener('click', () =>
  quickTravelTo(HERO_SITES.gardenEntrance.x, HERO_SITES.gardenEntrance.z, HERO_SITES.gardenEntrance.yaw, '🌸 Arrived at Huwon — the Royal Secret Garden')
);

function goToBalloonPad() {
  if (travelBlocked()) return;
  stopTour();
  seatedSpot = null;
  velocity.x = velocity.z = 0;
  if (game?.isInSwanBoat?.()) game.boardOrLeaveSwanBoat();
  if (game?.isInHotBalloon?.()) game.boardOrLeaveBalloon();
  game?.hotBalloon?.callHome();
  const bp = HERO_SITES.balloonPad;
  const px = bp.x + 2.25;
  const pz = bp.z;
  player.position.set(px, getWalkableHeight(px, pz), pz);
  player.rotation.y = -Math.PI * 0.5;
  yaw = Math.PI * 0.5;
  closeMessage();
  $('map').hidden = true;
  $('journal').hidden = true;
  $('mapButton').setAttribute('aria-expanded', 'false');
  $('journalButton').setAttribute('aria-expanded', 'false');
  keys.clear();
  showStatusToast('🎈 Arrived at Hot Air Balloon Meadow — step onto the pad & press E to board!', 4200);
}

$('mapBalloonBtn')?.addEventListener('click', goToBalloonPad);

function goToSpot(x, z, message, force = false) {
  if (!force && travelBlocked()) return;
  stopTour();
  leaveVehicles();
  seatedSpot = null;
  velocity.x = velocity.z = 0;
  player.position.set(x, getWalkableHeight(x, z), z);
  closeMessage();
  $('map').hidden = true;
  $('journal').hidden = true;
  keys.clear();
  if (message) showStatusToast(message, 4200);
}

/** In front of an activity, looking at it. */
function goToActivity(id) {
  if (worldIsRuined()) return void showStatusToast('Nothing can be done here until the world is restored.', 3200);
  const front = (spotId, away) => {
    const { x, z } = SPOTS.find((s) => s.id === spotId).location;
    const turn = propFacing(spotId);
    return [x + Math.sin(turn) * away, z + Math.cos(turn) * away, turn];
  };
  const kitchen = game?.activities.cooking.stand;
  const bed = game?.activities.plot.stand;
  const [x, z, turn, text] = {
    plot: [bed.x, bed.z, propFacing('garden-plot'), '🌱 This bed is yours. Press E at a planting place'],
    fishing: [FISHING_DECK.standX, FISHING_DECK.z, -Math.PI / 2, '🎣 Press E to cast. When the float dives, press E again'],
    cooking: [kitchen.x, kitchen.z, propFacing('cafe-table'), '🥣 Press E to cook something'],
    yut: [...front('yut-mat', 1.0), '🎲 Sit on a cushion (E), then press E again to play'],
    photo: [...front('photo-stand', 1.75), '📷 Press E to take a photo']
  }[id];
  quickTravelTo(x, z, turn, text);
}

function goToXmasTree() {
  if (travelBlocked()) return;
  stopTour();
  seatedSpot = null;
  velocity.x = velocity.z = 0;
  if (game?.isInSwanBoat?.()) game.boardOrLeaveSwanBoat();
  if (game?.isInHotBalloon?.()) game.boardOrLeaveBalloon();
  const px = XMAS_TREE.x - 0.4;
  const pz = XMAS_TREE.z + 2.75;
  player.position.set(px, getWalkableHeight(px, pz), pz);
  player.rotation.y = Math.PI;
  yaw = 0;
  closeMessage();
  $('map').hidden = true;
  $('journal').hidden = true;
  $('mapButton').setAttribute('aria-expanded', 'false');
  $('journalButton').setAttribute('aria-expanded', 'false');
  keys.clear();
  showStatusToast('🎄 Arrived at the Christmas tree — hang ornaments, place the star & leave a gift!', 4200);
}

function teleportToNode(nodeIdx, openImmediately = false) {
  if (travelBlocked()) return;
  const node = allInteractiveNodes[nodeIdx];
  if (!node) return;
  stopTour();
  leaveVehicles();
  seatedSpot = null;
  velocity.x = velocity.z = 0;
  // Stand in front of it: the small places each face their own way
  const facing = node.type === 'spot' ? propFacing(node.model) : 0;
  const away = node.id === 'discovery-04' ? 2.65 : node.type === 'spot' ? 1.75 : 1.55;
  const tx = node.location.x + Math.sin(facing) * away;
  const tz = node.location.z + Math.cos(facing) * away;
  player.position.set(tx, getWalkableHeight(tx, tz), tz);
  yaw = facing;
  closeMessage();
  $('map').hidden = true;
  $('journal').hidden = true;
  $('mapButton').setAttribute('aria-expanded', 'false');
  $('journalButton').setAttribute('aria-expanded', 'false');
  keys.clear();
  if (openImmediately) {
    nearest = nodeIdx;
    interact();
  }
}

let detailCameraView = null;

function setSceneFocus(mode) {
  const wbBtn = $('focusWhiteboard');
  const keyBtn = $('focusBrokenKey');
  const ovBtn = $('focusOverview');
  wbBtn?.classList.toggle('active', mode === 'whiteboard');
  keyBtn?.classList.toggle('active', mode === 'key');
  ovBtn?.classList.toggle('active', mode === 'overview');

  const m09 = publicMemories.find((m) => m.id === 'memory-09');
  const mx = m09 ? m09.location.x : 17.2;
  const mz = m09 ? m09.location.z : -5.0;
  const my = getTerrainHeight(mx, mz);

  if (mode === 'whiteboard') {
    $('message').classList.add('inspecting-detail');
    detailCameraView = {
      pos: [mx - 0.45, my + 1.38, mz + 0.72],
      look: [mx - 0.42, my + 1.15, mz - 0.38]
    };
  } else if (mode === 'key') {
    $('message').classList.add('inspecting-detail');
    detailCameraView = {
      pos: [mx + 0.42, my + 0.92, mz + 0.75],
      look: [mx + 0.68, my + 0.56, mz + 0.12]
    };
  } else {
    $('message').classList.remove('inspecting-detail');
    detailCameraView = null;
  }
}

$('focusWhiteboard')?.addEventListener('click', () => setSceneFocus('whiteboard'));
$('focusBrokenKey')?.addEventListener('click', () => setSceneFocus('key'));
$('focusOverview')?.addEventListener('click', () => setSceneFocus('overview'));

// ============================================================================
// PLAYABLE 1-OCTAVE CHOIR ORGAN MINI-KEYBOARD (Memory 07)
// ============================================================================
const ORGAN_KEYS = [
  { note: 'C4', freq: 261.63, key: 'KeyA', label: 'A', black: false },
  { note: 'C#4', freq: 277.18, key: 'KeyW', label: 'W', black: true, leftPct: 8.6 },
  { note: 'D4', freq: 293.66, key: 'KeyS', label: 'S', black: false },
  { note: 'D#4', freq: 311.13, key: 'KeyE', label: 'E', black: true, leftPct: 21.1 },
  { note: 'E4', freq: 329.63, key: 'KeyD', label: 'D', black: false },
  { note: 'F4', freq: 349.23, key: 'KeyF', label: 'F', black: false },
  { note: 'F#4', freq: 369.99, key: 'KeyT', label: 'T', black: true, leftPct: 45.8 },
  { note: 'G4', freq: 392.0, key: 'KeyG', label: 'G', black: false },
  { note: 'G#4', freq: 415.3, key: 'KeyY', label: 'Y', black: true, leftPct: 58.3 },
  { note: 'A4', freq: 440.0, key: 'KeyH', label: 'H', black: false },
  { note: 'A#4', freq: 466.16, key: 'KeyU', label: 'U', black: true, leftPct: 70.8 },
  { note: 'B4', freq: 493.88, key: 'KeyJ', label: 'J', black: false },
  { note: 'C5', freq: 523.25, key: 'KeyK', label: 'K', black: false }
];
const organKeyButtons = new Map();

// Playable Choir Organ Song Challenges (Memory 07)
const ORGAN_SONGS = {
  twinkle: {
    name: 'Twinkle Starlight',
    seq: ['KeyA', 'KeyA', 'KeyG', 'KeyG', 'KeyH', 'KeyH', 'KeyG', 'KeyF', 'KeyF', 'KeyD', 'KeyD', 'KeyS', 'KeyS', 'KeyA']
  },
  lullaby: {
    name: 'Gentle Lullaby',
    seq: ['KeyD', 'KeyD', 'KeyG', 'KeyD', 'KeyD', 'KeyG', 'KeyD', 'KeyG', 'KeyK', 'KeyJ', 'KeyH', 'KeyH', 'KeyG']
  },
  breeze: {
    name: 'Spring Breeze',
    seq: ['KeyA', 'KeyD', 'KeyG', 'KeyH', 'KeyG', 'KeyD', 'KeyF', 'KeyD', 'KeyS', 'KeyA']
  }
};
let activeSongKey = null;
let activeSongIdx = 0;

function updateOrganSongHint() {
  organKeyButtons.forEach((b) => b.classList.remove('target-hint'));
  const statusEl = $('organSongStatus');
  if (!activeSongKey || !ORGAN_SONGS[activeSongKey]) {
    if (statusEl) statusEl.hidden = true;
    return;
  }
  const song = ORGAN_SONGS[activeSongKey];
  const nextCode = song.seq[activeSongIdx];
  const nextSpec = ORGAN_KEYS.find((k) => k.key === nextCode);
  if (nextCode && organKeyButtons.has(nextCode)) {
    organKeyButtons.get(nextCode).classList.add('target-hint');
  }
  if (statusEl) {
    statusEl.hidden = false;
    statusEl.textContent = nextSpec
      ? `♪ ${song.name} (${activeSongIdx}/${song.seq.length}) — tap glowing key [${nextSpec.label}]`
      : `✿ You played ${song.name}!`;
  }
}

// Notes your friend plays on the choir organ: heard everywhere, louder the closer you stand to it
let lastOrganHeardAt = -99;
function hearPartnerOrganKey(keyCode, name) {
  const spec = ORGAN_KEYS.find((k) => k.key === keyCode);
  if (!spec) return;
  const organ = STATION_LAYOUT['memory-07'];
  const d = Math.hypot(player.position.x - organ.x, player.position.z - organ.z);
  playOrganNote(spec.freq, 1.25, T.MathUtils.clamp(1.15 - d / 45, 0.4, 1));
  const btn = organKeyButtons.get(spec.key);
  if (btn) {
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 220);
  }
  const now = performance.now() / 1000;
  if (now - lastOrganHeardAt > 25 && d > 5) showStatusToast(`🎹 ${name} is playing the choir organ…`, 3200);
  lastOrganHeardAt = now;
}

function triggerOrganKey(spec) {
  playOrganNote(spec.freq, 1.25);
  game?.sendOrganKey?.(spec.key);
  const btn = organKeyButtons.get(spec.key);
  if (btn) {
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 220);
  }
  if (activeSongKey && ORGAN_SONGS[activeSongKey]) {
    const song = ORGAN_SONGS[activeSongKey];
    if (spec.key === song.seq[activeSongIdx]) {
      activeSongIdx++;
      if (activeSongIdx >= song.seq.length) {
        triggerDiscoveryBurst(player.position.x, player.position.y + 0.8, player.position.z);
        showStatusToast(`✿ Beautiful! You played "${song.name}" on the choir organ`, 3800);
        updateOrganSongHint();
        setTimeout(() => {
          activeSongKey = null;
          activeSongIdx = 0;
          document.querySelectorAll('.organ-song-btn').forEach((b) => b.classList.remove('active'));
          updateOrganSongHint();
        }, 1600);
      } else {
        updateOrganSongHint();
      }
    }
  }
}

document.querySelectorAll('.organ-song-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const id = btn.dataset.song;
    if (activeSongKey === id) {
      activeSongKey = null;
      activeSongIdx = 0;
      btn.classList.remove('active');
    } else {
      activeSongKey = id;
      activeSongIdx = 0;
      document.querySelectorAll('.organ-song-btn').forEach((b) => b.classList.toggle('active', b === btn));
    }
    updateOrganSongHint();
  });
});

(function buildOrganKeyboardUI() {
  const kb = $('organKeyboard');
  if (!kb) return;
  ORGAN_KEYS.forEach((spec) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `organ-key ${spec.black ? 'black' : 'white'}`;
    btn.textContent = spec.label;
    btn.title = `${spec.note} (${spec.label})`;
    if (spec.black) btn.style.left = `${spec.leftPct}%`;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      triggerOrganKey(spec);
    });
    kb.appendChild(btn);
    organKeyButtons.set(spec.key, btn);
  });
})();

function releaseWishLanternAtPlayer() {
  const lx = player.position.x - Math.sin(yaw) * 1.1;
  const lz = player.position.z - Math.cos(yaw) * 1.1;
  // released from wherever you are: ground level on foot, or up beside the balloon basket
  const ly = Math.max(getTerrainHeight(lx, lz) + 1.15, player.position.y + 0.9);
  spawnSkyLantern(lx, ly, lz);
  saveWishLantern(lx, lz);
  game?.onWishLantern(lx, lz);
  triggerDiscoveryBurst(lx, ly, lz);
  chime([523.25, 659.25, 783.99]);
  showStatusToast('✦ A wish lantern floats into the twilight sky…', 3400);
}
$('lanternButton')?.addEventListener('click', releaseWishLanternAtPlayer);

// Guided Memory Walk (Auto-Tour)
let tourActive = false;
let tourStep = 0;
let tourPauseTimer = 0;
const tourStops = [
  ...publicMemories.map((_, idx) => ORIGINAL_DISCOVERIES.length + idx),
  ORIGINAL_DISCOVERIES.findIndex((d) => d.id === 'discovery-04')
].filter((i) => i >= 0);

function stopTour() {
  if (!tourActive) return;
  tourActive = false;
  $('tourButton')?.setAttribute('aria-pressed', 'false');
  const lbl = $('tourButton')?.querySelector('.slot-label');
  if (lbl) lbl.textContent = 'Start';
}

function toggleTour() {
  if (!tourActive && travelBlocked()) return;
  if (tourActive) {
    stopTour();
    showStatusToast('Guided tour paused', 2200);
    return;
  }
  closeMessage();
  $('map').hidden = true;
  $('journal').hidden = true;
  leaveVehicles();
  seatedSpot = null;
  tourActive = true;
  tourStep = 0;
  tourPauseTimer = 0;
  $('tourButton')?.setAttribute('aria-pressed', 'true');
  const lbl = $('tourButton')?.querySelector('.slot-label');
  if (lbl) lbl.textContent = 'Stop';
  showStatusToast('Guided walk started. Sit back and enjoy', 3400);
}
$('tourButton')?.addEventListener('click', toggleTour);

// Interactive "48% Unlocked" Progress Board Modal Controller (memory-18)
let progressBoardPct = 45.0;
let progressBoardLockedHit = false;

function renderProgressBoardWidget(node) {
  const wrap = $('progressBoardWrap');
  if (!wrap) return;
  const isBoard = node?.id === 'memory-18';
  wrap.hidden = !isBoard;
  if (!isBoard) return;
  const cfg = node.progressConfig || {
    start: 45.0,
    step: 0.5,
    max: 48.0,
    lockedFootnote: '🔒 48.0% max for now!'
  };
  if (progressBoardPct < cfg.start) progressBoardPct = cfg.start;
  const pctStr = `${progressBoardPct.toFixed(1)}%`;
  if ($('pbPercentText')) $('pbPercentText').textContent = pctStr;
  if ($('pbFill')) $('pbFill').style.width = `${Math.min(100, progressBoardPct)}%`;
  if ($('pbTrack')) $('pbTrack').setAttribute('aria-valuenow', progressBoardPct.toFixed(1));
  if ($('pbUnlockBtn')) {
    $('pbUnlockBtn').textContent =
      progressBoardPct >= cfg.max ? `Unlock +${cfg.step.toFixed(1)}% 🔒` : `Unlock +${cfg.step.toFixed(1)}%`;
  }
  const fn = $('pbFootnote');
  if (fn) {
    fn.hidden = !progressBoardLockedHit;
    fn.textContent = cfg.lockedFootnote || '';
  }
  animatedProps.progressBoard?.redraw?.(progressBoardPct, progressBoardLockedHit);
}

$('pbUnlockBtn')?.addEventListener('click', () => {
  if (activeNode?.id !== 'memory-18') return;
  const cfg = activeNode.progressConfig || { start: 45.0, step: 0.5, max: 48.0, lockedFootnote: '🔒 48.0% max for now!' };
  const wrap = $('progressBoardWrap');
  if (progressBoardPct < cfg.max - 0.001) {
    progressBoardPct = Math.min(cfg.max, Number((progressBoardPct + cfg.step).toFixed(1)));
    const pitchRatio = (progressBoardPct - cfg.start) / Math.max(0.5, cfg.max - cfg.start);
    chime([440 + pitchRatio * 180, 587.33 + pitchRatio * 200]);
    renderProgressBoardWidget(activeNode);
  } else {
    progressBoardLockedHit = true;
    renderProgressBoardWidget(activeNode);
    if (wrap) {
      wrap.classList.remove('pb-shaking');
      void wrap.offsetWidth;
      wrap.classList.add('pb-shaking');
    }
    if (animatedProps.progressBoard) {
      animatedProps.progressBoard.shakeTimer = 0.65;
    }
    chime([311.13, 277.18]);
  }
});

function updateMemoryActionBar(node) {
  const bar = $('memoryActionBar');
  const label = $('memoryActionLabel');
  const btn = $('memoryActionBtn');
  if ($('organKeyboardWrap')) {
    $('organKeyboardWrap').hidden = node?.id !== 'memory-07';
  }
  renderProgressBoardWidget(node);
  if (!bar || !label || !btn) return;
  if (node?.id === 'memory-05' && animatedProps.cupcake) {
    bar.hidden = false;
    label.textContent = 'Birthday cupcake candle:';
    btn.textContent = animatedProps.cupcake.lit ? 'Blow out the candle' : 'Light the candle again';
  } else if (node?.id === 'memory-07') {
    bar.hidden = false;
    label.textContent = 'Choir organ:';
    btn.textContent = '♪ play organ melody';
  } else if (node?.id === 'memory-15') {
    bar.hidden = false;
    label.textContent = 'Piano Hands:';
    btn.textContent = '🎹 compare hands & chord';
  } else if (node?.id === 'memory-17') {
    bar.hidden = false;
    label.textContent = 'Tiny Red Panda:';
    btn.textContent = '🐾 pet red panda';
  } else if (node?.id === 'discovery-04') {
    bar.hidden = false;
    label.textContent = 'Blossom sanctuary:';
    btn.textContent = 'Let the wish lantern rise';
  } else {
    bar.hidden = true;
  }
}

$('memoryActionBtn')?.addEventListener('click', () => {
  if (activeNode?.id === 'memory-05' && animatedProps.cupcake) {
    const c = animatedProps.cupcake;
    c.lit = !c.lit;
    c.flame.visible = c.lit;
    c.halo.visible = c.lit;
    if (c.tableGlow) c.tableGlow.intensity = c.lit ? 1.4 : 0.22;
    if (!c.lit) {
      triggerDiscoveryBurst(
        activeNode.location.x,
        getTerrainHeight(activeNode.location.x, activeNode.location.z) + 0.35,
        activeNode.location.z
      );
      showStatusToast('Make a wish ✿');
    } else {
      showStatusToast('Candle relit ✦', 2400);
    }
    playCandlePuff(c.lit);
    updateMemoryActionBar(activeNode);
  } else if (activeNode?.id === 'memory-07') {
    playOrganMelody();
    showStatusToast('♪ Playing a quiet organ melody…', 4400);
  } else if (activeNode?.id === 'memory-15') {
    if (animatedProps.pianoHands) animatedProps.pianoHands.alignTimer = 3.2;
    playOrganChord([261.63, 329.63, 392.0, 493.88, 523.25], 0, 2.6);
    showStatusToast('🎹 Hand over hand — a warm piano chord rings out', 3200);
  } else if (activeNode?.id === 'memory-17') {
    if (animatedProps.redPanda) animatedProps.redPanda.bounceTimer = 1.6;
    triggerDiscoveryBurst(
      activeNode.location.x,
      getTerrainHeight(activeNode.location.x, activeNode.location.z) + 0.55,
      activeNode.location.z
    );
    chime([587.33, 739.99, 880.0]);
    showStatusToast('🐾 The tiny red panda does a happy hop!', 2600);
  } else if (activeNode?.id === 'discovery-04') {
    releaseWishLanternAtPlayer();
  }
});

function checkTrailComplete() {
  if (
    MEMORIES_READABLE &&
    !trailCompleteTriggered &&
    foundDiscoveries.size === ORIGINAL_DISCOVERIES.length &&
    foundMemories.size === publicMemories.length
  ) {
    trailCompleteTriggered = true;
    opening = 1;
    triggerDiscoveryBurst(
      HERO_SITES.blossomGrove.x,
      getTerrainHeight(HERO_SITES.blossomGrove.x, HERO_SITES.blossomGrove.z) + 0.6,
      HERO_SITES.blossomGrove.z
    );
    chime([392, 493.88, 587.33, 659.25, 783.99, 987.77]);
    showRpgBanner('Trail complete', 'Every Memory Unlocked ✿');
    showStatusToast('✿ You walked through every memory in the garden.', 6200);
  }
}

function closeMessage() {
  $('message').hidden = true;
  $('message').classList.remove('inspecting-detail', 'memory-theme-scrapbook', 'memory-theme-dusk', 'memory-theme-cottage');
  if ($('memoryActionBar')) $('memoryActionBar').hidden = true;
  if ($('organKeyboardWrap')) $('organKeyboardWrap').hidden = true;
  if ($('progressBoardWrap')) $('progressBoardWrap').hidden = true;
  if ($('memorySpecialStage')) $('memorySpecialStage').hidden = true;
  detailCameraView = null;
  activeNode = null;
  keys.clear();
}

function setupSpecialMemoryStage(node) {
  const msg = $('message');
  const stage = $('memorySpecialStage');
  const chStage = $('childhoodStage');
  const duskStage = $('duskLanternStage');
  const envStage = $('envelopeStage');
  msg.classList.remove('memory-theme-scrapbook', 'memory-theme-dusk', 'memory-theme-cottage');
  if (!stage) return;

  stage.hidden = true;
  if (chStage) chStage.hidden = true;
  if (duskStage) duskStage.hidden = true;
  if (envStage) envStage.hidden = true;

  if (node?.id === 'memory-11') {
    msg.classList.add('memory-theme-scrapbook');
    stage.hidden = false;
    chStage.hidden = false;
    $('childhoodReveal').hidden = true;
    $('childhoodReveal').textContent = node.revealMessage || '';
    $('childhoodPhotoTap').setAttribute('aria-expanded', 'false');
    $('childhoodTapHint').textContent = 'Tap the photograph to reveal a note';
    triggerWinterSparkle($('childhoodPhotoTap'));
  } else if (node?.id === 'memory-12') {
    msg.classList.add('memory-theme-dusk');
    stage.hidden = false;
    duskStage.hidden = false;
    const orb = $('duskLanternGlow');
    const quote = $('duskReveal');
    orb.classList.remove('illuminated');
    quote.classList.remove('revealed');
    quote.textContent = node.revealMessage || '';
    if (animatedProps.duskLantern) {
      animatedProps.duskLantern.targetLit = 1;
    }
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        orb.classList.add('illuminated');
        quote.classList.add('revealed');
      });
    });
  } else if (node?.id === 'memory-13') {
    msg.classList.add('memory-theme-cottage');
    stage.hidden = false;
    envStage.hidden = false;
    const btn = $('envelopeBtn');
    btn.classList.remove('opened');
    btn.setAttribute('aria-expanded', 'false');
    $('envelopeHint').textContent = 'Tap to open the pink envelope';
    $('envelopeReveal').hidden = true;
    $('envelopeReveal').textContent = node.revealMessage || '';
  }
}

$('childhoodPhotoTap')?.addEventListener('click', () => {
  if (activeNode?.id !== 'memory-11') return;
  const rev = $('childhoodReveal');
  if (!rev) return;
  rev.hidden = false;
  $('childhoodPhotoTap').setAttribute('aria-expanded', 'true');
  $('childhoodTapHint').textContent = '✿ Note revealed';
  triggerWinterSparkle($('childhoodPhotoTap'));
  chime([523.25, 659.25, 783.99]);
});

$('memoryPhoto')?.addEventListener('click', () => {
  if (activeNode?.id === 'memory-11') {
    $('childhoodPhotoTap')?.click();
  }
});

$('envelopeBtn')?.addEventListener('click', () => {
  if (activeNode?.id !== 'memory-13') return;
  const btn = $('envelopeBtn');
  if (!btn) return;
  btn.classList.add('opened');
  btn.setAttribute('aria-expanded', 'true');
  $('envelopeHint').textContent = 'Opened 🌷';
  $('envelopeReveal').hidden = false;
  triggerWinterSparkle($('envelopeStage'));
  if (animatedProps.secretEnvelope) {
    animatedProps.secretEnvelope.pulseTimer = 2.4;
  }
  chime([440, 554.37, 659.25, 880]);
});

function triggerWinterSparkle(el) {
  if (!el || reduced) return;
  el.classList.remove('winter-sparkle');
  void el.offsetWidth;
  el.classList.add('winter-sparkle');
}

function clampPitch(val, inIndoor = false) {
  return inIndoor ? T.MathUtils.clamp(val, -0.22, 0.42) : T.MathUtils.clamp(val, -0.48, 0.92);
}

function syncMouseLockUi() {
  const btn = $('mouseLockBtn');
  if (btn) {
    const active = isPointerLocked || mouseLockEnabled;
    btn.setAttribute('aria-pressed', String(active));
    btn.classList.toggle('active', active);
  }
  const ret = $('lockReticle');
  if (ret) ret.hidden = !isPointerLocked;
}

function requestCanvasPointerLock() {
  try {
    const p = renderer.domElement.requestPointerLock?.();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch {}
}

function exitCanvasPointerLock(forUi = false) {
  unlockedForUi = !!forUi;
  if (document.pointerLockElement === renderer.domElement) {
    try {
      document.exitPointerLock?.();
    } catch {}
  }
}

function toggleMouseLock() {
  if (isPointerLocked || mouseLockEnabled) {
    mouseLockEnabled = false;
    exitCanvasPointerLock(false);
    syncMouseLockUi();
    showStatusToast('Free look is off. Hold and drag to look around', 2400);
  } else {
    mouseLockEnabled = true;
    unlockedForUi = false;
    syncMouseLockUi();
    requestCanvasPointerLock();
    showStatusToast('Free look is on. Press P or Esc to stop', 3400);
  }
}

$('mouseLockBtn')?.addEventListener('click', toggleMouseLock);

document.addEventListener('pointerlockchange', () => {
  isPointerLocked = document.pointerLockElement === renderer.domElement;
  if (!isPointerLocked && !unlockedForUi) {
    mouseLockEnabled = false;
  }
  if (isPointerLocked) {
    unlockedForUi = false;
  }
  syncMouseLockUi();
});

function openNodePanel(node, nodeIdx) {
  if (!canOpenNode(node)) return;
  exitCanvasPointerLock(true);
  activeNode = node;
  setSceneFocus('overview');
  if ($('sceneFocusBar')) {
    $('sceneFocusBar').hidden = node.id !== 'memory-09';
  }
  updateMemoryActionBar(node);
  setupSpecialMemoryStage(node);

  const isFirstTime =
    node.type === 'discovery' ? !foundDiscoveries.has(node.id) : !foundMemories.has(node.id);

  if (node.type === 'discovery') {
    foundDiscoveries.add(node.id);
    $('chapter').textContent = plainName(node.name);
    $('memoryDate').textContent = '';
    $('themeLine').hidden = true;
    $('title').innerHTML = node.title;
    $('copy').textContent = node.description;
    $('photoContainer').hidden = true;
    $('photoPlaceholder').hidden = true;
    $('closeMessage').textContent = node.id === 'discovery-04' ? 'One tiny surprise' : 'Keep exploring';
    if (node.id === 'discovery-01' && lanterns.gate.light) lanterns.gate.light.intensity = 12;
    if (node.id === 'discovery-03') ghostShyTimer = 2.0;
    if (node.id === 'discovery-04') opening = 1;
    if (isFirstTime) showRpgBanner('Garden discovery', plainName(node.name));
  } else if (!MEMORIES_READABLE) {
    $('chapter').textContent = 'CHOIR ORGAN';
    $('memoryDate').textContent = '';
    $('themeLine').hidden = true;
    $('title').textContent = nodeLabel(node);
    $('copy').textContent = 'Play a few notes on the keys below. A friend in your room hears them too.';
    $('photoContainer').hidden = true;
    $('photoPlaceholder').hidden = true;
    $('closeMessage').textContent = 'Keep walking';
  } else {
    foundMemories.add(node.id);
    $('chapter').textContent = node.code;
    $('memoryDate').textContent = node.date || '';
    if (node.theme) {
      $('themeLine').textContent = node.theme;
      $('themeLine').hidden = false;
    } else {
      $('themeLine').hidden = true;
    }
    $('title').textContent = node.title;
    $('copy').textContent = node.description;
    $('closeMessage').textContent = 'Keep walking';
    if (isFirstTime) showRpgBanner('Memory unlocked', node.title);

    const photoSrc = customPhotos.get(node.id) || node.photo;
    if (photoSrc) {
      $('memoryPhoto').src = photoSrc;
      $('photoContainer').hidden = false;
      $('photoPlaceholder').hidden = true;
      triggerWinterSparkle($('photoContainer'));
    } else if (node.photoCaption) {
      $('photoContainer').hidden = true;
      $('photoCaptionText').textContent = node.photoCaption;
      $('photoPlaceholder').hidden = false;
      triggerWinterSparkle($('photoPlaceholder'));
    } else {
      $('photoContainer').hidden = true;
      $('photoPlaceholder').hidden = true;
    }
  }

  if (MEMORIES_READABLE && NEW_FEATURE_MEMORY_IDS.includes(node.id)) {
    seenNewIds = markNewIdSeen(node.id);
  }
  setRingColor(nodeIdx, '#f5d292');
  triggerDiscoveryBurst(node.location.x, getTerrainHeight(node.location.x, node.location.z), node.location.z);
  saveProgress();
  updateProgressUI();
  $('message').hidden = false;
  $('closeMessage').focus({ preventScroll: true });
  $('message').scrollTop = 0;
  if (node.id === 'memory-07') {
    playOrganChord([261.63, 329.63, 392.0, 523.25]);
  } else if (node.id === 'memory-14') {
    if (animatedProps.dec17Bench) animatedProps.dec17Bench.pulseTimer = 3.5;
    chime([440.0, 554.37, 659.25]);
  } else if (node.id === 'memory-15') {
    if (animatedProps.pianoHands) animatedProps.pianoHands.alignTimer = 3.4;
    playOrganChord([261.63, 329.63, 392.0, 493.88, 523.25], 0, 2.8);
  } else if (node.id === 'memory-16') {
    if (animatedProps.purpleBusStop) animatedProps.purpleBusStop.swayTimer = 2.6;
    chime([523.25, 659.25, 783.99]);
  } else if (node.id === 'memory-17') {
    if (animatedProps.redPanda) animatedProps.redPanda.bounceTimer = 1.8;
    chime([587.33, 739.99, 880.0]);
  } else if (node.id === 'memory-19') {
    if (animatedProps.dec10Walk) animatedProps.dec10Walk.pulseTimer = 2.8;
    chime([523.25, 659.25, 783.99, 1046.5]);
  } else {
    chime([392 + (nodeIdx % 6) * 45, 523.25, 659.25]);
  }
  checkTrailComplete();
  keys.clear();
}

// ============================================================================
// LIVING DAILY GARDEN UI CONTROLLER (Today's Letter · Stamps · Mood Jar · Style · Koi)
// ============================================================================
let nearLivingAction = null; // 'envelope' | 'visitor' | 'spirit' | 'seat' | 'koi' | null
let nearSeat = null;
let seatedSpot = null;
const cozySeats = getCozySeats();
let indoorCamBlend = 0;
let selectedMoodOption = MOOD_OPTIONS[0];

function openTodayDrawer(tabName = 'daily') {
  exitCanvasPointerLock(true);
  $('todayDrawer').hidden = false;
  game?.hud.closeAdventure();
  $('map').hidden = true;
  $('journal').hidden = true;
  $('todayButton')?.setAttribute('aria-expanded', 'true');
  $('mapButton')?.setAttribute('aria-expanded', 'false');
  $('journalButton')?.setAttribute('aria-expanded', 'false');
  switchTodayTab(tabName);
  renderTodayDrawer();
}

function closeTodayDrawer() {
  if ($('todayDrawer')) $('todayDrawer').hidden = true;
  $('todayButton')?.setAttribute('aria-expanded', 'false');
}

function switchTodayTab(tabName) {
  document.querySelectorAll('.today-tab').forEach((btn) => {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  if ($('todayTabDaily')) $('todayTabDaily').hidden = tabName !== 'daily';
  if ($('todayTabMood')) $('todayTabMood').hidden = tabName !== 'mood';
  if ($('todayTabStyle')) $('todayTabStyle').hidden = tabName !== 'style';
}

document.querySelectorAll('.today-tab').forEach((btn) => {
  btn.addEventListener('click', () => switchTodayTab(btn.dataset.tab));
});

function renderTodayDrawer() {
  if ($('todayDateEyebrow')) $('todayDateEyebrow').textContent = dailyData.dateNice;
  const collected = isTodayEnvelopeCollected(dailyData.dateKey);
  dailyEnvelope.collected = collected;
  if ($('todayDot')) $('todayDot').hidden = collected;

  if ($('dailyLetterStatus')) {
    $('dailyLetterStatus').textContent = collected
      ? `Found. Stamp: ${dailyData.stamp.icon} ${dailyData.stamp.name}`
      : 'Hidden somewhere in the garden';
  }
  if ($('dailyLetterTitle')) {
    $('dailyLetterTitle').textContent = collected
      ? dailyData.letter.title
      : 'A glowing letter is waiting in the garden';
  }
  if ($('dailyLetterBody')) {
    $('dailyLetterBody').textContent = collected
      ? dailyData.letter.body
      : `Clue: look ${dailyData.spot.label} to collect today’s note and botanical stamp.`;
  }
  if ($('walkToLetterBtn')) {
    $('walkToLetterBtn').textContent = collected ? 'Revisit today’s spot' : 'Walk to today’s letter';
  }

  if ($('dailyVisitorName')) $('dailyVisitorName').textContent = dailyData.visitor.name;
  if ($('dailyVisitorNote')) $('dailyVisitorNote').textContent = dailyData.visitor.note;

  // Render Keepsake Stamp Book
  const stamps = loadDailyStamps();
  if ($('stampCountBadge')) {
    $('stampCountBadge').textContent = `${stamps.length} ${stamps.length === 1 ? 'stamp' : 'stamps'}`;
  }
  const sGrid = $('stampGrid');
  if (sGrid) {
    sGrid.innerHTML = '';
    if (!stamps.length) {
      sGrid.innerHTML = '<p class="panel-sub" style="grid-column:1/-1;margin:2px 0">Find today’s glowing envelope to press your first botanical stamp.</p>';
    } else {
      stamps.slice(0, 12).forEach((st) => {
        const chip = document.createElement('div');
        chip.className = 'stamp-chip';
        chip.title = `${st.title} (${st.dateNice})`;
        chip.innerHTML = `<strong>${st.icon}</strong><span>${st.dateKey.slice(5)}</span>`;
        sGrid.appendChild(chip);
      });
    }
  }

  // Render Mood Jar options & history
  const mGrid = $('moodGrid');
  if (mGrid) {
    mGrid.innerHTML = '';
    MOOD_OPTIONS.forEach((opt) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mood-btn' + (selectedMoodOption.id === opt.id ? ' selected' : '');
      b.innerHTML = `<span>${opt.icon}</span><span>${opt.label}</span>`;
      b.onclick = () => {
        selectedMoodOption = opt;
        applyMoodReaction(opt, false);
        renderTodayDrawer();
      };
      mGrid.appendChild(b);
    });
  }
  const mHist = $('moodHistoryList');
  if (mHist) {
    const entries = loadMoodHistory();
    mHist.innerHTML = entries.length
      ? entries
          .slice(0, 5)
          .map((e) => `<div class="mood-history-item"><strong>${e.icon} ${e.dateNice}</strong> · ${e.label}${e.note ? `<br><span style="opacity:.82">“${e.note}”</span>` : ''}</div>`)
          .join('')
      : '';
  }

  // Render Cozy Girl Wardrobe Swatches
  const curW = getWardrobe ? getWardrobe() : { outfitId: 'royal-hanbok', headbandId: 'sakura-pink' };
  const outfitList = CHARACTERS[localRole].outfits;
  const hbGrid = $('headbandGrid');
  if (hbGrid) {
    const none = !CHARACTERS[localRole].headbands;
    hbGrid.hidden = none;
    if (hbGrid.previousElementSibling) hbGrid.previousElementSibling.hidden = none;
  }
  const oGrid = $('outfitGrid');
  if (oGrid) {
    oGrid.innerHTML = '';
    outfitList.forEach((o) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'wardrobe-btn' + (curW.outfitId === o.id ? ' selected' : '');
      b.innerHTML = `<span class="wardrobe-swatch" style="background:${o.swatch}"></span><span>${o.name}</span>`;
      b.onclick = () => {
        applyWardrobe?.(o.id, curW.headbandId, true);
        game?.onWardrobeChanged();
        chime([440, 554.37, 659.25]);
        showStatusToast(`🎀 Outfit changed: ${o.name}`, 2400);
        renderTodayDrawer();
      };
      oGrid.appendChild(b);
    });
  }
  const hGrid = $('headbandGrid');
  if (hGrid) {
    hGrid.innerHTML = '';
    WARDROBE_HEADBANDS.forEach((h) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'wardrobe-btn' + (curW.headbandId === h.id ? ' selected' : '');
      b.innerHTML = `<span class="wardrobe-swatch" style="background:${h.swatch}"></span><span>${h.name}</span>`;
      b.onclick = () => {
        applyWardrobe?.(curW.outfitId, h.id, true);
        game?.onWardrobeChanged();
        chime([523.25, 659.25]);
        showStatusToast(`🎀 Headband changed: ${h.name}`, 2400);
        renderTodayDrawer();
      };
      hGrid.appendChild(b);
    });
  }
}

function applyMoodReaction(opt, withToast = true) {
  moodLightBoost = opt.lightBoost;
  if ($('moodResponseBox')) {
    $('moodResponseBox').textContent = `${opt.icon} ${opt.response}`;
    $('moodResponseBox').hidden = false;
  }
  chime(opt.chime);
  if (opt.id === 'happy') {
    triggerDiscoveryBurst(player.position.x, player.position.y + 0.9, player.position.z);
    pond.feedKoi(0, 2.2);
  }
  if (withToast) {
    showStatusToast(`${opt.icon} Saved to Mood Jar — the garden softened for you`, 3400);
  }
}

function collectDailyEnvelopeNow() {
  const { isNew } = collectTodayStamp(dailyData);
  dailyEnvelope.collected = true;
  triggerDiscoveryBurst(dailyEnvelope.x, dailyEnvelope.baseY, dailyEnvelope.z);
  chime([523.25, 659.25, 783.99, 1046.5]);
  if (isNew) {
    showRpgBanner(`New stamp: ${dailyData.stamp.name}`, dailyData.letter.title);
  }
  openTodayDrawer('daily');
}

function triggerFeedKoi() {
  pond.feedKoi(player.position.x, player.position.z);
  game?.onFeedKoi();
  chime([392.0, 523.25, 659.25]);
  showStatusToast('🐟 The pond koi gather beneath the ripples…', 3200);
}

$('todayButton')?.addEventListener('click', () => {
  if ($('todayDrawer')?.hidden) openTodayDrawer('daily');
  else closeTodayDrawer();
});
$('closeToday')?.addEventListener('click', closeTodayDrawer);

// Teleport the player to a walkable spot near (tx, tz) — never into the pond or a collider —
// facing the target with a slight angle so the avatar doesn't hide what we walked to.
function teleportNear(tx, tz, { minR = 1.3, maxR = 2.6, turn = 0.38 } = {}) {
  if (travelBlocked()) return;
  stopTour();
  keys.clear();
  velocity.x = velocity.z = 0;
  let best = null;
  for (let r = minR; r <= maxR + 1e-6 && !best; r += 0.3) {
    for (let k = 0; k < 16; k++) {
      // Start from "south" (toward the entrance, where the camera usually looks from) and fan outwards
      const a = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
      const x = tx + Math.sin(a) * r;
      const z = tz + Math.cos(a) * r;
      if (!isPlayerBlocked(x, z, colliders)) {
        best = { x, z };
        break;
      }
    }
  }
  if (!best) best = { x: tx, z: tz };
  player.position.set(best.x, getWalkableHeight(best.x, best.z), best.z);
  const dx = tx - best.x;
  const dz = tz - best.z;
  yaw = Math.atan2(-dx, -dz) + turn;
}

$('walkToLetterBtn')?.addEventListener('click', () => {
  closeTodayDrawer();
  teleportNear(dailyEnvelope.x, dailyEnvelope.z);
  showStatusToast(
    dailyEnvelope.collected
      ? '✉ Here’s where today’s letter was hidden — press E to reread it'
      : '✉ Today’s letter is right here — press E to open',
    3600
  );
});

$('walkToVisitorBtn')?.addEventListener('click', () => {
  closeTodayDrawer();
  teleportNear(dailyVisitor.x, dailyVisitor.z, { minR: 1.85, maxR: 2.05, turn: 0.62 });
  showStatusToast(`✿ ${dailyVisitor.visitor.name} is resting right here — press E to say hi`, 3400);
});

$('feedKoiQuickBtn')?.addEventListener('click', () => {
  closeTodayDrawer();
  stopTour();
  keys.clear();
  velocity.x = velocity.z = 0;
  // Bridge crown, looking down the pond toward the entrance so the koi are in view
  player.position.set(0, getWalkableHeight(0, 0), 0);
  yaw = Math.PI;
  triggerFeedKoi();
});

$('saveMoodBtn')?.addEventListener('click', () => {
  const noteText = $('moodNoteInput')?.value || '';
  saveMoodEntry(selectedMoodOption, noteText);
  if ($('moodNoteInput')) $('moodNoteInput').value = '';
  applyMoodReaction(selectedMoodOption, true);
  renderTodayDrawer();
});

renderTodayDrawer();

function toggleSpiritFollow() {
  spiritFollowing = !spiritFollowing;
  ghostShyTimer = 1.6;
  triggerDiscoveryBurst(ghost.position.x, ghost.position.y + 0.2, ghost.position.z);
  chime(spiritFollowing ? [523.25, 659.25, 783.99] : [523.25, 392.0]);
  showStatusToast(
    spiritFollowing
      ? '👻 The little spirit floats along beside you! (Press H or E near it to rest)'
      : '👻 The little spirit drifts back to its quiet spot',
    3400
  );
  game?.refreshHud?.();
}

/** Step out of the swan boat / balloon (used before teleports and the guided tour). */
function leaveVehicles() {
  if (game?.isInSwanBoat?.()) game.boardOrLeaveSwanBoat();
  if (game?.isInHotBalloon?.()) game.boardOrLeaveBalloon();
}
/** True only when the player is standing/sitting in the world: not riding a vehicle, jumping or gliding. */
function isOnFoot() {
  return !game?.isInVehicle?.() && !game?.abilities?.airborne;
}

function interact() {
  if (!$('message').hidden || $('note').open) return;
  if (game?.modalOpen) return;
  // mid-air (jumping / gliding): nothing on the ground is in reach
  if (!game?.isInVehicle?.() && game?.abilities?.airborne) return;
  if (game?.travelLocked || game?.activityActive) return void game.interact(); // hide & seek, fishing…: E belongs to it
  if (
    game?.isInVehicle?.() ||
    game?.swanBoat?.canLocalBoard?.(player.position.x, player.position.z) ||
    game?.hotBalloon?.canLocalBoard?.(player.position.x, player.position.z)
  ) {
    if (game.interact()) return;
  }
  if (nearLivingAction === 'spirit') {
    toggleSpiritFollow();
    return;
  }
  if (nearLivingAction === 'seat' && nearSeat) {
    stopTour();
    keys.clear();
    velocity.x = velocity.z = 0;
    seatedSpot = nearSeat;
    player.position.set(nearSeat.x, getWalkableHeight(nearSeat.x, nearSeat.z) + (nearSeat.yOffset || 0), nearSeat.z);
    player.rotation.y = Math.atan2(nearSeat.faceX - nearSeat.x, nearSeat.faceZ - nearSeat.z);
    if (isInsideTeaHouse(nearSeat.x, nearSeat.z)) {
      yaw = player.rotation.y + 0.55;
    }
    const style = nearSeat.sitStyle || 'floor';
    currentAvatar?.setSitStyle?.(style);
    game?.hangout?.triggerEmote?.('sit', true, style);
    chime([392.0, 493.88, 587.33]);
    showStatusToast(
      nearSeat.id.startsWith('campfire')
        ? '🔥 Cozy by the fire — press E to roast a marshmallow (WASD to stand)'
        : '🍵 Seated — walk with WASD to stand, or press B for cards to talk over',
      3800
    );
    return;
  }
  if (nearLivingAction === 'envelope') {
    collectDailyEnvelopeNow();
    return;
  }
  if (game?.interact()) return;
  if (nearLivingAction === 'visitor') {
    triggerDiscoveryBurst(dailyVisitor.x, getWalkableHeight(dailyVisitor.x, dailyVisitor.z) + 0.5, dailyVisitor.z);
    chime([523.25, 659.25, 783.99]);
    showStatusToast(`✿ ${dailyVisitor.visitor.name}: ${dailyVisitor.visitor.note}`, 4600);
    return;
  }
  if (nearest >= 0) {
    openNodePanel(allInteractiveNodes[nearest], nearest);
    return;
  }
  if (nearLivingAction === 'royalDrum' && palace?.drumPos) {
    playRoyalDrumBoom();
    triggerDiscoveryBurst(palace.drumPos.x, palace.drumPos.y + 0.4, palace.drumPos.z);
    showStatusToast('🥁 Boom! The Royal Sinmungo Drum echoes across the Joseon Palace!', 4200);
    return;
  }
  if (nearLivingAction === 'koi') {
    triggerFeedKoi();
  }
}

$('photoInput').onchange = (e) => {
  const file = e.target.files?.[0];
  if (!file || !activeNode) return;
  const nodeId = activeNode.id;
  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = reader.result;
    customPhotos.set(nodeId, dataUrl);
    savePhotoToDB(nodeId, dataUrl);
    $('memoryPhoto').src = dataUrl;
    $('photoContainer').hidden = false;
    $('photoPlaceholder').hidden = true;
    if (nodeId === 'memory-02') {
      applyPhotoTo3DEasel(dataUrl, animatedProps.photoStandArt);
      showStatusToast('Photo saved & framed on the garden easel ✿', 4200);
    } else if (nodeId === 'memory-11') {
      applyPhotoTo3DEasel(dataUrl, animatedProps.childhoodPhotoArt);
      showStatusToast('Photo saved & framed in the pastel scrapbook frame ✿', 4200);
    } else {
      showStatusToast('Photo saved to this memory ✿', 3200);
    }
  };
  reader.readAsDataURL(file);
};

$('snapshotBtn')?.addEventListener('click', () => {
  try {
    document.body.classList.add('capturing-postcard');
    if (usePostFX) composer.render();
    else renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'memory-garden-postcard.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showStatusToast('Postcard saved ✿', 3400);
  } catch {
    showStatusToast('Could not save postcard in this browser', 3400);
  } finally {
    document.body.classList.remove('capturing-postcard');
  }
});

$('openLightbox').onclick = () => {
  if (!activeNode) return;
  const src = customPhotos.get(activeNode.id) || activeNode.photo;
  if (!src) return;
  $('lightboxImg').src = src;
  $('lightboxCaption').textContent = `${activeNode.title} (${activeNode.date || ''})`;
  $('lightbox').showModal();
  triggerWinterSparkle($('lightbox'));
};
$('closeLightbox').onclick = () => $('lightbox').close();

function enterGardenNow() {
  if (started) return;
  started = true;
  visitCount += 1;
  try {
    localStorage.setItem(VISITS_KEY, String(visitCount));
  } catch {
    // ignore storage issues
  }
  document.body.classList.add('playing');
  if ($('entry')) {
    $('entry').classList.add('leaving');
    setTimeout(() => ($('entry').hidden = true), 480);
  }
  setTimeout(() => game?.openTogetherIfInvited(), 650);
}

createPouch({ button: $('pouchButton'), root: $('pouch'), onOpen: beforeOptionMenu });

$('begin').onclick = () => {
  enterGardenNow();
  if (sound) ensureAudio();
  chime([392, 523.25, 659.25]);
};

// Unlock Web Audio cleanly on first click or keypress since we enter the 3D garden immediately
function unlockAudioOnFirstGesture() {
  if (sound && started) ensureAudio();
}
addEventListener('pointerdown', unlockAudioOnFirstGesture, { once: true, passive: true });
addEventListener('keydown', unlockAudioOnFirstGesture, { once: true, passive: true });

$('sound').onclick = () => {
  sound = !sound;
  const lbl = $('sound').querySelector('.slot-label');
  if (lbl) lbl.textContent = sound ? 'On' : 'Off';
  else $('sound').textContent = sound ? '♪ sound on' : '♪ sound off';
  $('sound').setAttribute('aria-pressed', String(sound));
  if (sound && started) ensureAudio();
  else audioCtx?.suspend();
};

$('partyBarBtn')?.addEventListener('click', () => {
  closeTodayDrawer();
  $('map').hidden = true;
  $('journal').hidden = true;
  game?.hud.toggleAdventure();
});

$('minimapWrap')?.addEventListener('click', () => $('mapButton').click());

$('mapButton').onclick = () => {
  const open = $('map').hidden;
  if (open) exitCanvasPointerLock(true);
  closeTodayDrawer();
  game?.hud.closeAdventure();
  $('map').hidden = !open;
  $('journal').hidden = true;
  $('mapButton').setAttribute('aria-expanded', String(open));
  $('journalButton').setAttribute('aria-expanded', 'false');
};
$('closeMap').onclick = () => {
  $('map').hidden = true;
  $('mapButton').setAttribute('aria-expanded', 'false');
};

$('journalButton').onclick = () => {
  if (!MEMORIES_READABLE) return; // also reached with J
  const open = $('journal').hidden;
  if (open) exitCanvasPointerLock(true);
  closeTodayDrawer();
  game?.hud.closeAdventure();
  $('journal').hidden = !open;
  $('map').hidden = true;
  $('journalButton').setAttribute('aria-expanded', String(open));
  $('mapButton').setAttribute('aria-expanded', 'false');
};
$('closeJournal').onclick = () => {
  $('journal').hidden = true;
  $('journalButton').setAttribute('aria-expanded', 'false');
};

$('home').onclick = $('reset').onclick = () => {
  if (travelBlocked()) return;
  stopTour();
  player.position.set(
    HERO_SITES.spawn.x,
    getWalkableHeight(HERO_SITES.spawn.x, HERO_SITES.spawn.z),
    HERO_SITES.spawn.z
  );
  yaw = HERO_SITES.spawn.yaw;
  closeMessage();
  $('map').hidden = true;
  $('journal').hidden = true;
  $('place').textContent = 'The Lantern Gate';
  keys.clear();
};

$('closeMessage').onclick = () => {
  if (activeNode?.id === 'discovery-04') {
    $('note').showModal();
    triggerWinterSparkle($('note'));
    $('closeNote').focus();
  } else {
    closeMessage();
  }
};
$('closeNote').onclick = () => {
  $('note').close();
  closeMessage();
};
$('interact').onclick = interact;

// ============================================================================
// INPUT, EYE-LEVEL WALK-THROUGH CAMERA & RENDER LOOP
// ============================================================================
const keys = new Set();
const stick = { x: 0, y: 0 };
const velocity = { x: 0, z: 0 };
let drag = null;
let last = performance.now();

addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
    if (e.code === 'Escape') {
      closeTodayDrawer();
      game?.hangout?.closeChat?.();
      e.target.blur?.();
    }
    return;
  }
  if (e.target.tagName === 'BUTTON' && [' ', 'Enter'].includes(e.key)) return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();

  // Playable 1-Octave Organ Mini-Keyboard takes keyboard priority when Memory 07 is open
  if (activeNode?.id === 'memory-07' && !$('message').hidden) {
    if (e.code === 'Escape') {
      closeMessage();
      return;
    }
    const organSpec = ORGAN_KEYS.find((k) => k.key === e.code);
    if (organSpec && !e.repeat) {
      e.preventDefault();
      triggerOrganKey(organSpec);
      return;
    }
  }

  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    stopTour();
  }
  // game layer: Space jump/glide · Q/R/X skills · B adventure book (Shift sprint is read from `keys`)
  keys.add(e.code);
  if (started && game && $('message').hidden) {
    if (e.repeat && ['Space', 'KeyB'].includes(e.code)) return;
    if (game.onKeyDown(e)) {
      if (e.code === 'KeyB' && game.hud.adventureOpen) {
        exitCanvasPointerLock(true);
        closeTodayDrawer();
      }
      return;
    }
  }
  if (e.code === 'KeyE' && !e.repeat) interact();
  if (e.code === 'Escape') {
    stopTour();
    closeMessage();
    closeTodayDrawer();
    game?.hud.closeAdventure();
    $('map').hidden = true;
    $('journal').hidden = true;
  }
  if (e.code === 'KeyG' && !e.repeat && started) $('todayButton')?.click();
  if (e.code === 'KeyF' && !e.repeat && started && isOnFoot()) {
    const dKoi = pondSignedDistance(player.position.x, player.position.z);
    if (dKoi < 2.6) triggerFeedKoi();
    else if (dKoi < 9) showStatusToast('🐟 Step up to the pond’s edge to feed the koi', 2400);
  }
  if (e.code === 'KeyM' && !e.repeat) $('mapButton').click();
  if (e.code === 'KeyJ' && !e.repeat) $('journalButton').click();
  if (e.code === 'KeyT' && !e.repeat && started) toggleTour();
  if (e.code === 'KeyL' && !e.repeat && started) releaseWishLanternAtPlayer();
  if (e.code === 'KeyV' && !e.repeat && started) moodMenu.toggle();
  if (e.code === 'KeyP' && !e.repeat && started) toggleMouseLock();
});
addEventListener('keyup', (e) => keys.delete(e.code));
// A button that was just clicked must not keep the keyboard: Enter (chat) or Space (jump, rise) would press it again
addEventListener('pointerup', () => {
  if (started && document.activeElement?.tagName === 'BUTTON') document.activeElement.blur();
}, true);
addEventListener('blur', () => {
  keys.clear();
  stick.x = stick.y = 0;
});

const raycaster = new T.Raycaster();
const tapNdc = new T.Vector2();

renderer.domElement.addEventListener('pointerdown', (e) => {
  // Click/tap outside open Map, Journal, or Today drawer dismisses it
  if (!$('map').hidden || !$('journal').hidden || !$('todayDrawer')?.hidden) {
    $('map').hidden = true;
    $('journal').hidden = true;
    closeTodayDrawer();
    $('mapButton').setAttribute('aria-expanded', 'false');
    $('journalButton').setAttribute('aria-expanded', 'false');
    return;
  }
  if (isPointerLocked) {
    if (e.button === 0 && started && $('message').hidden && !$('note').open && $('map').hidden && $('journal').hidden) {
      if (nearest >= 0) interact();
      else game?.tapAttack();
    }
    return;
  }
  if (mouseLockEnabled && started && $('message').hidden && !$('note').open && !game?.hud?.adventureOpen && !game?.chatOpen) {
    requestCanvasPointerLock();
  }
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY };
  renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (drag && drag.id === e.pointerId && !isPointerLocked) {
    const inIndoor =
    !game?.isInVehicle?.() &&
    (isInsideTeaHouse(player.position.x, player.position.z) ||
      isInsideThroneHall(player.position.x, player.position.z) ||
      isInsideDonggungHall(player.position.x, player.position.z) ||
      isInHaenggakCorridor(player.position.x, player.position.z));
    yaw -= (e.clientX - drag.x) * 0.005;
    pitch = clampPitch(pitch + (e.clientY - drag.y) * 0.0042, inIndoor);
    drag.x = e.clientX;
    drag.y = e.clientY;
  }
});
addEventListener('mousemove', (e) => {
  if (!isPointerLocked || !started) return;
  if (!$('message').hidden || $('note').open || !$('map').hidden || !$('journal').hidden) return;
  if (game?.hud?.adventureOpen || game?.chatOpen) return;
  if (Math.abs(e.movementX) > 350 || Math.abs(e.movementY) > 350) return;
  const inIndoor =
    !game?.isInVehicle?.() &&
    (isInsideTeaHouse(player.position.x, player.position.z) ||
      isInsideThroneHall(player.position.x, player.position.z) ||
      isInsideDonggungHall(player.position.x, player.position.z) ||
      isInHaenggakCorridor(player.position.x, player.position.z));
  yaw -= e.movementX * 0.0026;
  pitch = clampPitch(pitch + e.movementY * 0.0022, inIndoor);
});
renderer.domElement.addEventListener(
  'wheel',
  (e) => {
    if (!started || !$('message').hidden || $('note').open || !$('map').hidden || !$('journal').hidden) return;
    camZoom = T.MathUtils.clamp(camZoom + Math.sign(e.deltaY) * 0.07, 0.72, 1.42);
  },
  { passive: true }
);
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!drag || drag.id !== e.pointerId) {
    drag = null;
    return;
  }
  const moved = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
  drag = null;
  if (moved < 6 && started && $('message').hidden && !$('note').open && $('map').hidden && $('journal').hidden) {
    tapNdc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    raycaster.setFromCamera(tapNdc, camera);
    for (const target of landmarkHitTargets) {
      if (canOpenNode(allInteractiveNodes[target.nodeIdx]) && raycaster.intersectObject(target.group, true).length > 0) {
        const node = allInteractiveNodes[target.nodeIdx];
        const dist = Math.hypot(node.location.x - player.position.x, node.location.z - player.position.z);
        if (isOnFoot() && dist <= (node.interactionRadius || 3.2) + 1.4) {
          openNodePanel(node, target.nodeIdx);
          return;
        }
      }
    }
    if (nearest >= 0) interact();
    else game?.tapAttack();
  }
});
renderer.domElement.addEventListener('pointercancel', () => (drag = null));

$('resetProgress')?.addEventListener('click', () => {
  foundDiscoveries.clear();
  foundMemories.clear();
  trailCompleteTriggered = false;
  saveProgress();
  rings.forEach((r, idx) => {
    const isMem = allInteractiveNodes[idx]?.type === 'memory';
    setRingColor(idx, isMem ? PALETTE.blossomMid : PALETTE.lanternGlow);
    r.scale = r.baseScale;
  });
  updateProgressUI();
  showStatusToast('Trail progress reset', 2400);
});

const joy = $('joystick');
function stickMove(e) {
  const r = joy.getBoundingClientRect();
  const x = (e.clientX - r.left - r.width / 2) / 34;
  const y = (e.clientY - r.top - r.height / 2) / 34;
  const l = Math.max(1, Math.hypot(x, y));
  stick.x = x / l;
  stick.y = y / l;
  joy.firstElementChild.style.transform = `translate(${stick.x * 30}px,${stick.y * 30}px)`;
}
joy.onpointerdown = (e) => {
  joy.setPointerCapture(e.pointerId);
  stickMove(e);
};
joy.onpointermove = (e) => {
  if (joy.hasPointerCapture(e.pointerId)) stickMove(e);
};
joy.onpointerup = joy.onpointercancel = () => {
  stick.x = stick.y = 0;
  joy.firstElementChild.style.transform = 'none';
};

document.addEventListener('visibilitychange', () => {
  keys.clear();
  stick.x = stick.y = 0;
  if (document.hidden) audioCtx?.suspend();
  else if (started && sound) audioCtx?.resume();
});

updateProgressUI();

// Pre-convert virtual light colors once & reuse scoring array to avoid per-frame GC
const scoredLights = virtualLights.map((vl) => {
  vl.colorObj = new T.Color(vl.color);
  return { vl, d2: 0 };
});

// Position guiding firefly at initial unvisited target
{
  const firstUnvisited = MEMORIES_READABLE ? publicMemories.find((m) => !foundMemories.has(m.id)) : ORIGINAL_DISCOVERIES.find((d) => !foundDiscoveries.has(d.id));
  const gx = firstUnvisited ? firstUnvisited.location.x : 0;
  const gz = firstUnvisited ? firstUnvisited.location.z : -41;
  guideOrb.position.set(gx, getTerrainHeight(gx, gz) + 1.55, gz);
}
const guideTargetVec = new T.Vector3();

const camTarget = new T.Vector3();
const look = new T.Vector3();
// Start right behind the player: the loading screen prepares what the first picture shows
snapCameraToPlayer();

// Top-down orthographic debug camera (?debugLayout=1 or window.setTopDownDebug(true))
const debugParams = new URLSearchParams(location.search);
let topDownDebug = debugParams.get('debugLayout') === '1';
const aspect = innerWidth / innerHeight;
const orthoHalfH = 26.5;
const orthoCamera = new T.OrthographicCamera(
  -orthoHalfH * aspect,
  orthoHalfH * aspect,
  orthoHalfH,
  -orthoHalfH,
  0.1,
  160
);
orthoCamera.layers.enable(1);
orthoCamera.position.set(0, 62, -2.0);
orthoCamera.up.set(0, 0, -1);
orthoCamera.lookAt(0, 0, -2.0);
let debugOverlayGroup = null;
function applyTopDownDebug(enabled) {
  topDownDebug = Boolean(enabled);
  if (topDownDebug && !debugOverlayGroup) {
    debugOverlayGroup = buildLayoutDebugOverlay(scene);
  }
  if (debugOverlayGroup) debugOverlayGroup.visible = topDownDebug;
}
if (topDownDebug) {
  applyTopDownDebug(true);
  started = true;
  document.body.classList.add('playing');
  if ($('entry')) $('entry').hidden = true;
}

let overrideCameraView = null;
const dummy = new T.Object3D();

// ============================================================================
// MMORPG CIRCULAR FANTASY MINI-MAP & QUEST OBJECTIVE TRACKER
// ============================================================================
const minimapCanvas = $('minimapCanvas');
const minimapCtx = minimapCanvas?.getContext('2d');
let minimapTimer = 0;

function drawMinimap(t, nextRingIdx) {
  if (!minimapCtx || !minimapCanvas) return;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const scale = 2.25; // pixels per world meter

  minimapCtx.clearRect(0, 0, w, h);

  // Quiet Korean slate-garden radar backdrop
  const bg = minimapCtx.createRadialGradient(cx, cy, 4, cx, cy, cx);
  bg.addColorStop(0, '#2a363c');
  bg.addColorStop(0.72, '#1d262b');
  bg.addColorStop(1, '#141a1e');
  minimapCtx.fillStyle = bg;
  minimapCtx.fillRect(0, 0, w, h);

  // Subtle compass rings
  minimapCtx.strokeStyle = 'rgba(242, 229, 201, 0.16)';
  minimapCtx.lineWidth = 1;
  for (const r of [22, 42]) {
    minimapCtx.beginPath();
    minimapCtx.arc(cx, cy, r, 0, Math.PI * 2);
    minimapCtx.stroke();
  }

  const toMapX = (wx) => cx + (wx - player.position.x) * scale;
  const toMapY = (wz) => cy + (wz - player.position.z) * scale;

  // Centered hourglass reflecting pond silhouette (north & south lobes + narrow waist)
  minimapCtx.fillStyle = 'rgba(126, 174, 212, 0.45)';
  minimapCtx.beginPath();
  minimapCtx.ellipse(toMapX(-0.15), toMapY(-6.1), 4.55 * scale, 5.25 * scale, 0, 0, Math.PI * 2);
  minimapCtx.ellipse(toMapX(0.25), toMapY(5.1), 5.35 * scale, 4.95 * scale, 0, 0, Math.PI * 2);
  minimapCtx.fill();

  // 10x Moonlight Swan Lake Archipelago (East & Northeast) + all 6 scenic islands
  minimapCtx.fillStyle = 'rgba(118, 172, 218, 0.44)';
  minimapCtx.beginPath();
  minimapCtx.ellipse(toMapX(SWAN_LAKE.cx), toMapY(SWAN_LAKE.cz), SWAN_LAKE.rx * scale, SWAN_LAKE.rz * scale, 0, 0, Math.PI * 2);
  minimapCtx.ellipse(toMapX(82.0), toMapY(-16.0), 40.0 * scale, 32.0 * scale, 0, 0, Math.PI * 2);
  minimapCtx.ellipse(toMapX(66.0), toMapY(-52.0), 30.0 * scale, 23.0 * scale, 0, 0, Math.PI * 2);
  minimapCtx.ellipse(toMapX(118.0), toMapY(-44.0), 26.0 * scale, 27.0 * scale, 0, 0, Math.PI * 2);
  minimapCtx.fill();
  minimapCtx.fillStyle = '#3a6648';
  for (const isl of SWAN_LAKE.islands) {
    minimapCtx.beginPath();
    minimapCtx.arc(toMapX(isl.x), toMapY(isl.z), isl.r * scale, 0, Math.PI * 2);
    minimapCtx.fill();
  }

  // Joseon Royal Palace Complex (All 5 Zones) on Minimap
  const pc = PALACE_LAYOUT.courtyard;
  const ft = PALACE_LAYOUT.fortress;
  const gcM = PALACE_LAYOUT.geumcheon;
  const ghM = PALACE_LAYOUT.gyeonghoeru;
  const dgM = PALACE_LAYOUT.donggung;

  // Zone 4A: Gyeonghoeru Square Lotus Lake + 2-Story Floating Pavilion (West Wing)
  minimapCtx.fillStyle = 'rgba(112, 168, 214, 0.48)';
  minimapCtx.fillRect(
    toMapX(ghM.pondCx - ghM.pondHalfX),
    toMapY(ghM.pondCz - ghM.pondHalfZ),
    ghM.pondHalfX * 2 * scale,
    ghM.pondHalfZ * 2 * scale
  );
  minimapCtx.fillStyle = 'rgba(226, 114, 88, 0.78)';
  minimapCtx.fillRect(
    toMapX(ghM.hallCx - ghM.hallHalfX),
    toMapY(ghM.hallCz - ghM.hallHalfZ),
    ghM.hallHalfX * 2 * scale,
    ghM.hallHalfZ * 2 * scale
  );

  // Zone 4B: Donggung Residence & Amisan Terraces (East Wing)
  minimapCtx.fillStyle = 'rgba(210, 198, 176, 0.18)';
  minimapCtx.fillRect(
    toMapX(dgM.minX),
    toMapY(dgM.minZ),
    (dgM.maxX - dgM.minX) * scale,
    (dgM.maxZ - dgM.minZ) * scale
  );
  minimapCtx.fillStyle = 'rgba(226, 134, 96, 0.72)';
  minimapCtx.fillRect(
    toMapX(dgM.hallX - dgM.hallHalfX),
    toMapY(dgM.hallZ - dgM.hallHalfZ),
    dgM.hallHalfX * 2 * scale,
    dgM.hallHalfZ * 2 * scale
  );

  // Zone 1–3: Outer Fortress Enclosure, Forecourt & Jojeong Courtyard
  minimapCtx.fillStyle = 'rgba(210, 198, 176, 0.20)';
  minimapCtx.fillRect(
    toMapX(pc.minX),
    toMapY(pc.minZ),
    (pc.maxX - pc.minX) * scale,
    (ft.wallZ - pc.minZ) * scale
  );
  // Zone 2: Geumcheon Royal Canal & Yeongjegyo Stone Bridge
  minimapCtx.fillStyle = 'rgba(110, 172, 222, 0.52)';
  minimapCtx.fillRect(
    toMapX(gcM.minX),
    toMapY(gcM.z - gcM.halfW),
    (gcM.maxX - gcM.minX) * scale,
    gcM.halfW * 2 * scale
  );
  minimapCtx.fillStyle = 'rgba(242, 232, 210, 0.85)';
  minimapCtx.fillRect(
    toMapX(-gcM.bridgeHalfX),
    toMapY(gcM.z - gcM.bridgeHalfZ),
    gcM.bridgeHalfX * 2 * scale,
    gcM.bridgeHalfZ * 2 * scale
  );
  // Haenggak corridor perimeter lines (vermilion)
  minimapCtx.strokeStyle = 'rgba(218, 96, 80, 0.72)';
  minimapCtx.lineWidth = 2.8;
  minimapCtx.strokeRect(
    toMapX(pc.minX),
    toMapY(pc.minZ),
    (pc.maxX - pc.minX) * scale,
    (pc.maxZ - pc.minZ) * scale
  );
  // Gungseong South Fortress Wall (granite)
  minimapCtx.strokeStyle = 'rgba(215, 206, 190, 0.72)';
  minimapCtx.lineWidth = 3.2;
  minimapCtx.beginPath();
  minimapCtx.moveTo(toMapX(ft.westX), toMapY(ft.wallZ));
  minimapCtx.lineTo(toMapX(ft.eastX), toMapY(ft.wallZ));
  minimapCtx.stroke();
  // Geunjeongjeon Throne Hall + Woldae terrace rectangle
  const wdM = PALACE_LAYOUT.woldae;
  minimapCtx.fillStyle = 'rgba(224, 108, 86, 0.78)';
  minimapCtx.fillRect(
    toMapX(wdM.x - wdM.upperHalfX),
    toMapY(wdM.z - wdM.upperHalfZ),
    wdM.upperHalfX * 2 * scale,
    wdM.upperHalfZ * 2 * scale
  );
  // Gwanghwamun, Heungnyemun & Geunjeongmun ceremonial gates
  minimapCtx.fillStyle = 'rgba(242, 198, 112, 0.88)';
  for (const g of [
    { x: 0, z: ft.wallZ, hx: ft.gateHalfX, hz: ft.gateHalfZ },
    { x: 0, z: PALACE_LAYOUT.heungnyemun.z, hx: PALACE_LAYOUT.heungnyemun.halfX, hz: PALACE_LAYOUT.heungnyemun.halfZ },
    { x: 0, z: PALACE_LAYOUT.geunjeongmun.z, hx: PALACE_LAYOUT.geunjeongmun.halfX, hz: PALACE_LAYOUT.geunjeongmun.halfZ }
  ]) {
    minimapCtx.fillRect(toMapX(g.x - g.hx), toMapY(g.z - g.hz), g.hx * 2 * scale, g.hz * 2 * scale);
  }

  // Winding pale-gravel pathways + Pier spur + Balloon Meadow spur + Palace Axis
  minimapCtx.strokeStyle = 'rgba(235, 224, 200, 0.5)';
  minimapCtx.lineWidth = 2.6;
  minimapCtx.lineCap = 'round';
  for (const curve of [
    PATH_CURVES.left,
    PATH_CURVES.right,
    PATH_CURVES.bridge,
    PATH_CURVES.pierSpur,
    PATH_CURVES.balloonSpur,
    PATH_CURVES.palaceAxis,
    PATH_CURVES.northGardenLoop
  ].filter(Boolean)) {
    const pts = curve.getPoints(32);
    minimapCtx.beginPath();
    pts.forEach((p, idx) => {
      const mx = toMapX(p.x);
      const my = toMapY(p.z);
      if (idx === 0) minimapCtx.moveTo(mx, my);
      else minimapCtx.lineTo(mx, my);
    });
    minimapCtx.stroke();
  }

  // Hot Air Balloon Meadow pad marker + live balloon marker
  if (HERO_SITES.balloonPad) {
    const bpx = toMapX(HERO_SITES.balloonPad.x);
    const bpz = toMapY(HERO_SITES.balloonPad.z);
    if (Math.hypot(bpx - cx, bpz - cy) <= cx - 4) {
      minimapCtx.fillStyle = 'rgba(220, 178, 108, 0.52)';
      minimapCtx.beginPath();
      minimapCtx.arc(bpx, bpz, 3.0 * scale, 0, Math.PI * 2);
      minimapCtx.fill();
    }
  }
  const balPos = game?.hotBalloon?.state;
  if (balPos) {
    const blx = toMapX(balPos.x);
    const blz = toMapY(balPos.z);
    if (Math.hypot(blx - cx, blz - cy) <= cx - 4) {
      minimapCtx.fillStyle = '#ff94b2';
      minimapCtx.beginPath();
      minimapCtx.arc(blx, blz, 4.0, 0, Math.PI * 2);
      minimapCtx.fill();
    }
  }

  // Slender stone bridge bar + wooden Moonlight Pier bar
  minimapCtx.strokeStyle = '#ffffff';
  minimapCtx.lineWidth = 3.2;
  minimapCtx.beginPath();
  minimapCtx.moveTo(toMapX(-BRIDGE_CONFIG.spanHalfX), toMapY(BRIDGE_CONFIG.z));
  minimapCtx.lineTo(toMapX(BRIDGE_CONFIG.spanHalfX), toMapY(BRIDGE_CONFIG.z));
  minimapCtx.stroke();

  minimapCtx.strokeStyle = '#d9a774';
  minimapCtx.lineWidth = 3.4;
  minimapCtx.beginPath();
  minimapCtx.moveTo(toMapX(SWAN_LAKE.pierX0), toMapY(SWAN_LAKE.pierZ));
  minimapCtx.lineTo(toMapX(SWAN_LAKE.pierX1), toMapY(SWAN_LAKE.pierZ));
  minimapCtx.stroke();

  // Moon Island campfire marker (flickers when lit)
  if (game?.moonIsland) {
    const fx0 = toMapX(MOON_CAMPFIRE.x);
    const fy0 = toMapY(MOON_CAMPFIRE.z);
    if (Math.hypot(fx0 - cx, fy0 - cy) <= cx - 4) {
      const lit = game.moonIsland.fire.lit;
      minimapCtx.fillStyle = lit ? `rgba(255, ${140 + Math.round(Math.sin(t * 9) * 30)}, 60, 0.95)` : 'rgba(120, 96, 84, 0.9)';
      minimapCtx.beginPath();
      minimapCtx.moveTo(fx0, fy0 - 4.2);
      minimapCtx.quadraticCurveTo(fx0 + 3.4, fy0 + 0.6, fx0, fy0 + 2.8);
      minimapCtx.quadraticCurveTo(fx0 - 3.4, fy0 + 0.6, fx0, fy0 - 4.2);
      minimapCtx.fill();
    }
  }

  // Winter Festival tree marker (+ hidden ornaments still to find)
  if (game?.christmas) {
    const tx0 = toMapX(XMAS_TREE.x);
    const ty0 = toMapY(XMAS_TREE.z);
    if (Math.hypot(tx0 - cx, ty0 - cy) <= cx - 4) {
      minimapCtx.fillStyle = '#3f9a5c';
      minimapCtx.beginPath();
      minimapCtx.moveTo(tx0, ty0 - 5.5);
      minimapCtx.lineTo(tx0 + 4, ty0 + 3.5);
      minimapCtx.lineTo(tx0 - 4, ty0 + 3.5);
      minimapCtx.closePath();
      minimapCtx.fill();
      minimapCtx.fillStyle = '#ffd86b';
      minimapCtx.beginPath();
      minimapCtx.arc(tx0, ty0 - 5.8, 1.6, 0, Math.PI * 2);
      minimapCtx.fill();
    }
    for (const o of game.christmas.fieldOrnaments) {
      if (!o.group.visible) continue;
      const ox = toMapX(o.x);
      const oy = toMapY(o.z);
      if (Math.hypot(ox - cx, oy - cy) > cx - 4) continue;
      minimapCtx.fillStyle = `rgba(255, 120, 120, ${0.55 + 0.35 * Math.sin(t * 4 + o.id)})`;
      minimapCtx.beginPath();
      minimapCtx.arc(ox, oy, 2.2, 0, Math.PI * 2);
      minimapCtx.fill();
    }
  }

  // Live Swan Boat marker on minimap
  const boatPos = game?.swanBoat?.state;
  if (boatPos) {
    const bx = toMapX(boatPos.x);
    const by = toMapY(boatPos.z);
    if (Math.hypot(bx - cx, by - cy) <= cx - 4) {
      minimapCtx.fillStyle = '#fff3d2';
      minimapCtx.beginPath();
      minimapCtx.arc(bx, by, 3.6, 0, Math.PI * 2);
      minimapCtx.fill();
    }
  }

  // Waypoint markers (visited = champagne gold, next target = pulsing sakura pink, unvisited = soft violet)
  allInteractiveNodes.forEach((node, idx) => {
    if (!canOpenNode(node)) return;
    const mx = toMapX(node.location.x);
    const my = toMapY(node.location.z);
    if (Math.hypot(mx - cx, my - cy) > cx - 5) return;
    const visited = node.type === 'discovery' ? foundDiscoveries.has(node.id) : foundMemories.has(node.id);
    if (idx === nextRingIdx) {
      const pulseR = 4.8 + Math.sin(t * 4.5) * 1.8;
      minimapCtx.strokeStyle = 'rgba(243, 180, 208, 0.78)';
      minimapCtx.lineWidth = 1.4;
      minimapCtx.beginPath();
      minimapCtx.arc(mx, my, pulseR, 0, Math.PI * 2);
      minimapCtx.stroke();
    }
    minimapCtx.fillStyle =
      node.id === 'discovery-04'
        ? '#f5b6ff'
        : visited
          ? '#f5d292'
          : idx === nextRingIdx
            ? '#ff9ec9'
            : '#b28cff';
    minimapCtx.beginPath();
    minimapCtx.arc(mx, my, node.id === 'discovery-04' ? 4.2 : visited ? 2.8 : 3.2, 0, Math.PI * 2);
    minimapCtx.fill();
  });

  // Player directional chevron at center
  minimapCtx.save();
  minimapCtx.translate(cx, cy);
  minimapCtx.rotate(-yaw);
  minimapCtx.fillStyle = '#ffe5a8';
  minimapCtx.beginPath();
  minimapCtx.moveTo(0, -6.5);
  minimapCtx.lineTo(4.6, 5.2);
  minimapCtx.lineTo(0, 2.4);
  minimapCtx.lineTo(-4.6, 5.2);
  minimapCtx.closePath();
  minimapCtx.fill();
  minimapCtx.restore();
}

const COMPASS_ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.max(0.001, Math.min((now - last) / 1000, 0.05));
  last = now;
  if (document.hidden || screenPrograms === 'building') return;
  const t = now / 1000;
  renderer.info.reset();

  windUniforms.uTime.value = t;
  windUniforms.uWindAmp.value = reduced ? 0 : 1.0;
  snowfall.update(t);
  if (winterDecor.update(t, player.position)) renderer.shadowMap.needsUpdate = true;
  footprints.update(t, snowWalkers());
  dailyEnvelope.update(t, reduced);
  dailyVisitor.update(t, reduced);
  glowPointsMat.uniforms.uTime.value = t;

  let movedWhileWalking = false;
  if (game?.inputLocked) velocity.x = velocity.z = 0; // no leftover push when control comes back
  if (started && $('message').hidden && !$('note').open && $('map').hidden && $('journal').hidden && !game?.isInVehicle?.() && !game?.inputLocked) {
    if (tourActive && tourStops.length > 0) {
      const stopNodeIdx = tourStops[tourStep % tourStops.length];
      const stopNode = allInteractiveNodes[stopNodeIdx];
      const stopZ = stopNode.location.z + (stopNode.id === 'discovery-04' ? 2.8 : 1.7);
      const dx = stopNode.location.x - player.position.x;
      const dz = stopZ - player.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.38) {
        const stepSpeed = Math.min(2.65, dist * 1.4);
        const vx = (dx / dist) * stepSpeed;
        const vz = (dz / dist) * stepSpeed;
        player.position.x += vx * dt;
        player.position.z += vz * dt;
        player.position.y = getWalkableHeight(player.position.x, player.position.z);
        player.rotation.y = Math.atan2(vx, vz);
        const desiredYaw = Math.atan2(-dx, -dz);
        const diff = Math.atan2(Math.sin(desiredYaw - yaw), Math.cos(desiredYaw - yaw));
        yaw += diff * Math.min(1, dt * 2.2);
        movedWhileWalking = true;
      } else {
        if (tourPauseTimer <= 0) {
          tourPauseTimer = 4.2;
          showStatusToast(
            `Guided walk: ${nodeLabel(stopNode)}`,
            3800
          );
          if (stopNode.id === 'discovery-04') opening = 1;
        } else {
          tourPauseTimer -= dt;
          yaw += dt * 0.22;
          if (tourPauseTimer <= 0) {
            tourStep++;
            if (tourStep >= tourStops.length) {
              stopTour();
              showStatusToast('✿ Guided walk complete', 4200);
            }
          }
        }
      }
    } else {
      let inputX = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')) + stick.x;
      let inputZ = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp')) + stick.y;
      const len = Math.max(1, Math.hypot(inputX, inputZ));
      inputX /= len;
      inputZ /= len;

      const moveSpeed = 3.8 * (game ? game.speedMul(Math.hypot(inputX, inputZ) > 0.1) : 1);
      const targetVx = (inputX * Math.cos(yaw) + inputZ * Math.sin(yaw)) * moveSpeed;
      const targetVz = (-inputX * Math.sin(yaw) + inputZ * Math.cos(yaw)) * moveSpeed;
      const accel = 1 - Math.exp(-dt * 10);
      velocity.x = T.MathUtils.lerp(velocity.x, targetVx, accel);
      velocity.z = T.MathUtils.lerp(velocity.z, targetVz, accel);

      const nx = player.position.x + velocity.x * dt;
      const nz = player.position.z + velocity.z * dt;
      const curY = player.position.y;
      const stuckNow = cataclysm.getIntensity() > 0.2 && isPlayerBlocked(player.position.x, player.position.z, colliders, cataclysm, curY);
      const blocked = stuckNow ? false : isPlayerBlocked(nx, nz, colliders, cataclysm, curY);

      const prevSeated = seatedSpot;
      const speed = Math.hypot(velocity.x, velocity.z);
      // Standing up cleanly via WASD even when seated on a solid throne/chair collider!
      if (seatedSpot && Math.hypot(inputX, inputZ) > 0.18) {
        const wasThrone = seatedSpot.id?.startsWith('throne-');
        seatedSpot = null;
        if (currentAvatar?.activeEmote === 'sit') currentAvatar.setEmote?.('stop');
        if (wasThrone) {
          player.position.z = PALACE_LAYOUT.throneHall.z + 0.35;
        }
      }
      if (!blocked) {
        player.position.x = nx;
        player.position.z = nz;
        if (speed > 0.65) {
          movedWhileWalking = true;
          seatedSpot = null;
        }
      } else {
        // Smooth wall & rubble sliding along open axes so weaving through shattered ruins feels crisp & natural!
        const slideX = !isPlayerBlocked(nx, player.position.z, colliders, cataclysm, curY);
        const slideZ = !isPlayerBlocked(player.position.x, nz, colliders, cataclysm, curY);
        if (slideX) {
          player.position.x = nx;
          if (Math.abs(velocity.x) > 0.5) {
            movedWhileWalking = true;
            seatedSpot = null;
          }
        } else if (slideZ) {
          player.position.z = nz;
          if (Math.abs(velocity.z) > 0.5) {
            movedWhileWalking = true;
            seatedSpot = null;
          }
        }
      }
      if (currentAvatar?.activeEmote !== 'sit') seatedSpot = null;
      if (
        prevSeated?.id?.startsWith('throne-') &&
        !seatedSpot &&
        Math.hypot(player.position.x - prevSeated.x, player.position.z - prevSeated.z) < 2.2
      ) {
        // Step cleanly forward off the Royal Throne onto the front of the dais clear of the footstool collider
        player.position.z = Math.max(player.position.z, PALACE_LAYOUT.throneHall.z + 0.35);
      }
      // jump / glide / updraft vertical motion + climbable ruined slabs & fallen rubble height!
      const baseWalkY = getWalkableHeight(player.position.x, player.position.z, player.position.y);
      const groundY = cataclysm.getWalkableHeightAt(player.position.x, player.position.z, baseWalkY) + (seatedSpot?.yOffset || 0);
      player.position.y = game ? game.updateVertical(dt, t, groundY) : groundY;
      if (game?.abilities.airborne) movedWhileWalking = false;
      if (speed > 0.18) {
        const targetRot = Math.atan2(velocity.x, velocity.z);
        const rotDiff = Math.atan2(Math.sin(targetRot - player.rotation.y), Math.cos(targetRot - player.rotation.y));
        player.rotation.y += rotDiff * Math.min(1, dt * 12);
      }
    }
  }

  // Subtle footsteps, proximity pond shimmer & gentle pentatonic music-box underscore
  if (started && sound && audioCtx && audioCtx.state === 'running') {
    if (movedWhileWalking) {
      stepTimer -= dt;
      if (stepTimer <= 0) {
        playFootstep();
        stepTimer = 0.42;
      }
    } else {
      stepTimer = Math.min(stepTimer, 0.12);
    }
    if (ambientGain) {
      const calmWind = Math.max(0.0001, 0.055 * (1 - cataclysm.getIntensity()));
      ambientGain.gain.setTargetAtTime(calmWind, audioCtx.currentTime, 0.25);
    }
    if (waterGain) {
      const pDist = pondSignedDistance(player.position.x, player.position.z);
      const waterProx = T.MathUtils.clamp(1 - pDist / 6.5, 0, 1);
      waterGain.gain.setTargetAtTime(Math.max(0.0001, waterProx * 0.042 * (1 - cataclysm.getIntensity())), audioCtx.currentTime, 0.2);
    }
    if ($('message').hidden) {
      musicBoxTimer -= dt;
      if (musicBoxTimer <= 0) {
        musicBoxTimer = playGentleMusicBoxNote() ?? (cataclysm.getIntensity() > 0.2 ? 6.5 + Math.random() * 4.5 : 2.4 + Math.random() * 1.6);
      }
    }
  }

  // Smooth sky & mood lighting transition + gentle Albion cloud drift + Dual-State Cataclysm Inferno override
  if (!reduced) skyDome.rotation.y += dt * 0.0028;
  const catState = cataclysm.update(dt, t, player.position);
  const cAmt = catState.intensity;
  const targetMood = MOOD_PRESETS[moodIndex];
  const moodLerp = reduced ? 1 : 1 - Math.exp(-dt * 2.8);
  const afternoonTarget = targetMood.key === 'golden' ? 1 - cAmt : 0;
  moodUniforms.uAfternoon.value = T.MathUtils.lerp(moodUniforms.uAfternoon.value, afternoonTarget, moodLerp);
  const winterTarget = targetMood.key === 'daylight' ? 1 - Math.min(1, cAmt * 3) : 0;
  const winter = T.MathUtils.lerp(moodUniforms.uWinter.value, winterTarget, moodLerp * 0.7);
  moodUniforms.uWinter.value = Math.abs(winter - winterTarget) < 0.002 ? winterTarget : winter;
  const goldenTarget = targetMood.key in naturalLight ? 1 - Math.min(1, cAmt * 3) : 0;
  const golden = T.MathUtils.lerp(moodUniforms.uGolden.value, goldenTarget, moodLerp);
  moodUniforms.uGolden.value = Math.abs(golden - goldenTarget) < 0.002 ? goldenTarget : golden;
  if (targetMood.key in naturalLight) {
    // Coming from another mood the palette is simply set; between the two natural moods it fades
    const coolTarget = targetMood.key === 'morning' ? 1 : 0;
    const cool = golden < 0.15 || !goldenSky.value || !coolSky.value ? coolTarget : T.MathUtils.lerp(moodUniforms.uCool.value, coolTarget, moodLerp);
    moodUniforms.uCool.value = Math.abs(cool - coolTarget) < 0.002 ? coolTarget : cool;
  }
  if (golden > 0.5 !== goldenSunUp) {
    goldenSunUp = !goldenSunUp;
    updateSunShadowCenter(player.position.x, player.position.z, true);
  }
  scene.environment = goldenSunUp ? naturalLight[moodUniforms.uCool.value > 0.5 ? 'morning' : 'sunset'] : moodUniforms.uWinter.value > 0.5 ? envWinter : moodUniforms.uAfternoon.value > 0.5 ? envAfternoon : envDay;
  const cineLook = veryHigh ? CINE_LIGHT[targetMood.key] : PLAIN_LIGHT;
  cineEnv = veryHigh ? T.MathUtils.lerp(cineEnv, cineLook.env, moodLerp) : 1;
  scene.environmentIntensity = (0.5 + 0.3 * moodUniforms.uGolden.value) * cineEnv;
  gradePass.setNatural(moodUniforms.uGolden.value, veryHigh);
  coolFill.intensity = 0.36 * cineLook.fill;
  coolFill.color.lerpColors(FILL_DAY, FILL_AFTERNOON, moodUniforms.uAfternoon.value).lerp(FILL_WINTER, moodUniforms.uWinter.value)
    .lerp(moodUniforms.uCool.value > 0.5 ? FILL_MORNING : FILL_GOLDEN, moodUniforms.uGolden.value);
  scene.background.lerp(targetMood.bg, moodLerp);
  scene.fog.color.lerp(targetMood.fog, moodLerp);
  scene.fog.density = T.MathUtils.lerp(scene.fog.density, targetMood.fogDensity, moodLerp);
  skyMat.color.lerp(targetMood.skyTint, moodLerp);
  sun.color.lerp(targetMood.sunColor, moodLerp);
  sun.intensity = T.MathUtils.lerp(sun.intensity, targetMood.sunInt * cineLook.sun, moodLerp);
  hemi.color.lerp(targetMood.hemiSky, moodLerp);
  hemi.groundColor.lerp(targetMood.hemiGround, moodLerp);
  hemi.intensity = T.MathUtils.lerp(hemi.intensity, targetMood.hemiInt * cineLook.hemi, moodLerp);
  starMat.opacity = T.MathUtils.lerp(starMat.opacity, targetMood.starOp, moodLerp);
  starField.visible = QUALITY_LEVELS[qualityIndex] !== 'low' && starMat.opacity > 0.02;
  moon.material.opacity = T.MathUtils.lerp(moon.material.opacity, targetMood.moonOp, moodLerp);
  moon.material.color.copy(catColors.moonChill);
  moonHalo.material.opacity = T.MathUtils.lerp(moonHalo.material.opacity, targetMood.moonOp, moodLerp);
  curMoodLightScale = T.MathUtils.lerp(curMoodLightScale, targetMood.lightScale * moodLightBoost, moodLerp);

  if (veryHigh) updateCinematic(cineLook, moodLerp, t);

  if (cAmt > 0.001) {
    scene.background.lerp(catColors.bg, cAmt);
    scene.fog.color.lerp(catColors.fog, cAmt);
    scene.fog.density = T.MathUtils.lerp(scene.fog.density, 0.0046, cAmt);
    skyMat.color.lerp(catColors.skyTint, cAmt);
    sun.color.lerp(catColors.sun, cAmt);
    const flickerSun = 1.15 + Math.sin(t * 9.5) * 0.16;
    sun.intensity = T.MathUtils.lerp(sun.intensity, flickerSun, cAmt);
    hemi.color.lerp(catColors.hemiSky, cAmt);
    hemi.groundColor.lerp(catColors.hemiGround, cAmt);
    hemi.intensity = T.MathUtils.lerp(hemi.intensity, 0.30, cAmt);
    // Deep crimson eclipsed moon looming through dark ash smoke
    moon.material.color.lerp(catColors.moonBlood, cAmt);
    moon.material.opacity = Math.max(moon.material.opacity, cAmt * 0.82);
    moon.scale.setScalar(1.0 + cAmt * 0.95);
    moonHalo.material.opacity = Math.max(moonHalo.material.opacity, cAmt * 0.45);
    if (bloomPass.enabled) {
      // Disciplined bloom so molten cracks & flame cores pop crisply with ZERO milky washout!
      bloomPass.strength = T.MathUtils.lerp(0.38, 0.42, cAmt);
      bloomPass.threshold = T.MathUtils.lerp(0.78, 0.84, cAmt);
    }
    if (snowfall?.points) snowfall.points.visible = cAmt < 0.30 && QUALITY_LEVELS[qualityIndex] !== 'low';
    petals.visible = cAmt < 0.25 && QUALITY_LEVELS[qualityIndex] !== 'low' && !reduced && moodUniforms.uWinter.value < 0.5;
    // Seal blue snow-mountain horizon leak & hide bright pastel shrine lotus / floating orbs during volcanic ruin!
    if (terrainRes.mountainRidge?.material?.color) {
      terrainRes.mountainRidge.material.color.copy(catColors.mountainChill).lerp(catColors.mountainAsh, cAmt);
    }
    const hidePastel = cAmt > 0.15;
    if (shrineBloom) shrineBloom.visible = !hidePastel;
    if (shrinePetalInst) shrinePetalInst.visible = !hidePastel;
    if (shrineGroup) shrineGroup.visible = !hidePastel;
    if (dailyEnvelope?.group) dailyEnvelope.group.visible = !hidePastel;
    if (dailyVisitor?.group) dailyVisitor.group.visible = !hidePastel;
    if (ghost) ghost.visible = !hidePastel;
    if (spiritShadow) spiritShadow.visible = !hidePastel;
    if (glowPoints) glowPoints.visible = !hidePastel && QUALITY_LEVELS[qualityIndex] !== 'low';
    for (let i = 0; i < skyLanterns.length; i++) {
      if (skyLanterns[i]?.group) skyLanterns[i].group.visible = !hidePastel;
    }
    if (animatedProps.secretEnvelope?.group) animatedProps.secretEnvelope.group.visible = !hidePastel;
    if (animatedProps.duskLantern?.core) animatedProps.duskLantern.core.visible = !hidePastel;
    if (animatedProps.photoStandArt) animatedProps.photoStandArt.visible = !hidePastel;
    if (animatedProps.childhoodPhotoArt) animatedProps.childhoodPhotoArt.visible = !hidePastel;
    if (animatedProps.firstTextPhone?.ring) animatedProps.firstTextPhone.ring.visible = !hidePastel;
    if (animatedProps.firstTextPhone?.halo) animatedProps.firstTextPhone.halo.visible = !hidePastel;
    if (animatedProps.dec17Bench?.cardGroup) animatedProps.dec17Bench.cardGroup.visible = !hidePastel;
    if (animatedProps.pianoHands?.handsPivot) animatedProps.pianoHands.handsPivot.visible = !hidePastel;
    if (animatedProps.purpleBusStop?.swayPivot) animatedProps.purpleBusStop.swayPivot.visible = !hidePastel;
    if (animatedProps.redPanda?.pandaRoot) animatedProps.redPanda.pandaRoot.visible = !hidePastel;
    if (animatedProps.progressBoard?.boardGroup) animatedProps.progressBoard.boardGroup.visible = !hidePastel;
    if (animatedProps.dec10Walk?.clockPivot) animatedProps.dec10Walk.clockPivot.visible = !hidePastel;
    if (animatedProps.movieNight?.motes) {
      animatedProps.movieNight.motes.forEach((m) => { if (m?.mesh) m.mesh.visible = !hidePastel; });
    }
    guideOrb.visible = !hidePastel && QUALITY_LEVELS[qualityIndex] !== 'low';
    ringInst.visible = !hidePastel;
    if (cataclysm.isCorrupted() && !catCompleteAnnounced && cAmt >= 0.96) {
      catCompleteAnnounced = true;
      showStatusToast('🔥 Ash & Ruin · Type /restore anytime to rebuild the peaceful world', 5200);
    }
  } else {
    moon.scale.setScalar(1.0);
    if (bloomPass.enabled) {
      bloomPass.strength = veryHigh ? 0.30 : 0.38;
      // Bloom sees light before tone mapping, where sunlit white is about 1.2: above that only lamps are left
      bloomPass.threshold = veryHigh ? 1.35 : 0.78 + 0.16 * moodUniforms.uWinter.value; // lit snow must not glow
    }
    if (snowfall?.points) snowfall.points.visible = QUALITY_LEVELS[qualityIndex] !== 'low' || moodUniforms.uWinter.value > 0.05;
    petals.visible = QUALITY_LEVELS[qualityIndex] !== 'low' && !reduced && moodUniforms.uWinter.value < 0.5;
    if (terrainRes.mountainRidge?.material?.color) {
      terrainRes.mountainRidge.material.color.copy(catColors.mountainChill);
    }
    if (shrineBloom) shrineBloom.visible = true;
    if (shrinePetalInst) shrinePetalInst.visible = true;
    if (shrineGroup) shrineGroup.visible = true;
    if (dailyEnvelope?.group) dailyEnvelope.group.visible = true;
    if (dailyVisitor?.group) dailyVisitor.group.visible = true;
    if (ghost) ghost.visible = true;
    if (spiritShadow) spiritShadow.visible = true;
    if (glowPoints) glowPoints.visible = QUALITY_LEVELS[qualityIndex] !== 'low';
    for (let i = 0; i < skyLanterns.length; i++) {
      if (skyLanterns[i]?.group) skyLanterns[i].group.visible = true;
    }
    if (animatedProps.secretEnvelope?.group) animatedProps.secretEnvelope.group.visible = true;
    if (animatedProps.duskLantern?.core) animatedProps.duskLantern.core.visible = true;
    if (animatedProps.photoStandArt) animatedProps.photoStandArt.visible = true;
    if (animatedProps.childhoodPhotoArt) animatedProps.childhoodPhotoArt.visible = true;
    if (animatedProps.firstTextPhone?.ring) animatedProps.firstTextPhone.ring.visible = true;
    if (animatedProps.firstTextPhone?.halo) animatedProps.firstTextPhone.halo.visible = true;
    if (animatedProps.dec17Bench?.cardGroup) animatedProps.dec17Bench.cardGroup.visible = true;
    if (animatedProps.pianoHands?.handsPivot) animatedProps.pianoHands.handsPivot.visible = true;
    if (animatedProps.purpleBusStop?.swayPivot) animatedProps.purpleBusStop.swayPivot.visible = true;
    if (animatedProps.redPanda?.pandaRoot) animatedProps.redPanda.pandaRoot.visible = true;
    if (animatedProps.progressBoard?.boardGroup) animatedProps.progressBoard.boardGroup.visible = true;
    if (animatedProps.dec10Walk?.clockPivot) animatedProps.dec10Walk.clockPivot.visible = true;
    if (animatedProps.movieNight?.motes) {
      animatedProps.movieNight.motes.forEach((m) => { if (m?.mesh) m.mesh.visible = true; });
    }
    guideOrb.visible = QUALITY_LEVELS[qualityIndex] !== 'low';
    ringInst.visible = true;
  }
  moon.visible = moon.material.opacity > 0.02;
  moonHalo.visible = QUALITY_LEVELS[qualityIndex] !== 'low' && moonHalo.material.opacity > 0.02;
  gradePass.uniforms.uCataclysm.value = cAmt;
  gradePass.uniforms.uCataclysmFlash.value = catState.flash;
  atmosphere.update(t, targetMood.key, curMoodLightScale);
  pond.setShimmerMood?.(targetMood.key);

  // Nearest interactive station + Living Daily Envelope / Visitor / Cozy Seat / Bridge Koi feeding
  nearest = -1;
  nearLivingAction = null;
  nearSeat = null;
  let minDist = 3.6;
  allInteractiveNodes.forEach((node, idx) => {
    if (!canOpenNode(node)) return;
    const radius = node.interactionRadius || 3.2;
    const d = Math.hypot(node.location.x - player.position.x, node.location.z - player.position.z);
    if (d < Math.min(minDist, radius)) {
      minDist = d;
      nearest = idx;
    }
  });

  let minSeatDist = 999;
  for (let i = 0; i < cozySeats.length; i++) {
    const seat = cozySeats[i];
    const sd = Math.hypot(seat.x - player.position.x, seat.z - player.position.z);
    const maxR = seat.radius || 1.55;
    if (sd >= maxR) continue;
    // a cushion or bench your friend is already on is taken
    const pp = game?.partner?.position;
    if (pp && Math.hypot(seat.x - pp.x, seat.z - pp.z) < 0.6) continue;
    if (sd < minSeatDist) {
      minSeatDist = sd;
      nearSeat = seat;
    }
  }

  // Riding the boat/balloon, jumping or gliding: ground-level things (memories, seats, letters…) are out of reach
  const hideCuteNow = cAmt > 0.15;
  const onFoot = isOnFoot();
  if (!onFoot || hideCuteNow) {
    nearest = -1;
    nearSeat = null;
  }

  if (game?.activityActive) {
    nearest = -1;
    nearSeat = null;
  }

  const dEnv = Math.hypot(dailyEnvelope.x - player.position.x, dailyEnvelope.z - player.position.z);
  const dVis = Math.hypot(dailyVisitor.x - player.position.x, dailyVisitor.z - player.position.z);
  const dGhostNow = Math.hypot(ghost.position.x - player.position.x, ghost.position.z - player.position.z);
  const dPondKoi = pondSignedDistance(player.position.x, player.position.z);
  const dRoyalDrum = palace?.drumPos
    ? Math.hypot(palace.drumPos.x - player.position.x, palace.drumPos.z - player.position.z)
    : 999;
  if (!onFoot || game?.activityActive) nearLivingAction = null;
  else if (hideCuteNow) nearLivingAction = dRoyalDrum < 3.1 ? 'royalDrum' : null;
  else if (dEnv < 2.25 && !dailyEnvelope.collected) nearLivingAction = 'envelope';
  else if (dVis < 1.55 && (!nearSeat || dVis < minSeatDist)) nearLivingAction = 'visitor';
  else if (dGhostNow < 2.75 && (spiritFollowing || foundDiscoveries.has('discovery-03'))) nearLivingAction = 'spirit';
  else if (nearSeat && currentAvatar?.activeEmote !== 'sit') nearLivingAction = 'seat';
  else if (dRoyalDrum < 3.1) nearLivingAction = 'royalDrum';
  else if (nearest < 0 && dPondKoi < 2.1 && !game?.interactPrompt?.()) nearLivingAction = 'koi'; // the photo stand is close by
  else if (nearest < 0 && dEnv < 2.25) nearLivingAction = 'envelope';

  const boatOverridePrompt = game && (
    game.travelLocked ||
    game.isInVehicle?.() ||
    game.swanBoat?.canLocalBoard?.(player.position.x, player.position.z) ||
    game.hotBalloon?.canLocalBoard?.(player.position.x, player.position.z)
  )
    ? game.interactPrompt()
    : null;
  // E boards/leaves the vehicle first, so its prompt must win over anything else nearby
  if (boatOverridePrompt) {
    nearest = -1;
    nearLivingAction = null;
  }
  const inAir = !onFoot && !game?.isInVehicle?.();
  const gamePrompt = inAir ? null : boatOverridePrompt || (nearest < 0 && nearLivingAction === null && game ? game.interactPrompt() : null);
  const hasPrompt = !inAir && (boatOverridePrompt || nearest >= 0 || nearLivingAction !== null || !!gamePrompt);
  $('interact').hidden = !started || !hasPrompt || !$('message').hidden || $('note').open;
  if (game?.isInSwanBoat?.()) $('place').textContent = 'Moonlight Swan Lake';
  else if (game?.isInHotBalloon?.()) $('place').textContent = 'Hot Air Balloon';
  else if (HERO_SITES.balloonPad && Math.hypot(player.position.x - HERO_SITES.balloonPad.x, player.position.z - HERO_SITES.balloonPad.z) <= 3.6) $('place').textContent = 'Balloon Meadow';
  else if (isOnSwanPier(player.position.x, player.position.z)) $('place').textContent = 'Moonlight Pier';
  else if (Math.hypot(player.position.x - SWAN_LAKE.islandX, player.position.z - SWAN_LAKE.islandZ) < SWAN_LAKE.islandR) $('place').textContent = 'Moon Island';
  else if (isInsideThroneHall(player.position.x, player.position.z)) $('place').textContent = 'Geunjeongjeon Throne Hall';
  else if (isInsideDonggungHall(player.position.x, player.position.z)) $('place').textContent = 'Donggung Royal Study';
  else if (isOnGyeonghoeruUpperDeck(player.position.x, player.position.z) || (Math.abs(player.position.x - PALACE_LAYOUT.gyeonghoeru.pondCx) < PALACE_LAYOUT.gyeonghoeru.pondHalfX + 3.0 && Math.abs(player.position.z - PALACE_LAYOUT.gyeonghoeru.pondCz) < PALACE_LAYOUT.gyeonghoeru.pondHalfZ + 3.0)) $('place').textContent = 'Gyeonghoeru Water Pavilion';
  else if (player.position.x >= PALACE_LAYOUT.donggung.minX && player.position.x <= PALACE_LAYOUT.donggung.maxX && player.position.z >= PALACE_LAYOUT.donggung.minZ && player.position.z <= PALACE_LAYOUT.donggung.maxZ) $('place').textContent = 'Donggung & Amisan Terraces';
  else if (isOnYeongjegyo(player.position.x, player.position.z, 1.5, 2.5)) $('place').textContent = 'Yeongjegyo Royal Bridge';
  else if (player.position.z >= PALACE_LAYOUT.fortress.wallZ - 6.0) $('place').textContent = 'Gwanghwamun Fortress Gate';
  else if (player.position.z > PALACE_LAYOUT.geunjeongmun.z + 2.0 && player.position.z < PALACE_LAYOUT.fortress.wallZ - 6.0) $('place').textContent = 'Heungnyemun Forecourt';
  else if (isInHaenggakCorridor(player.position.x, player.position.z)) $('place').textContent = 'Haenggak Royal Corridor';
  else if (isInPalaceCourtyard(player.position.x, player.position.z)) $('place').textContent = 'Jojeong Royal Courtyard';
  else if (isInsideTeaHouse(player.position.x, player.position.z)) $('place').textContent = 'Tea House Interior';
  else if (Math.hypot(player.position.x - HERO_SITES.jeongja.x, player.position.z - HERO_SITES.jeongja.z) < 2.2) $('place').textContent = 'Jeongja Pavilion';
  else if (nearest < 0 && !nearLivingAction) {
    const spot = SPOTS.find(({ location: l, interactionRadius: r }) => Math.hypot(l.x - player.position.x, l.z - player.position.z) < r);
    $('place').textContent = spot ? spot.name : 'The Memory Garden';
  }
  if (inAir) {
    // no prompt text while airborne
  } else if (boatOverridePrompt) $('interact').textContent = boatOverridePrompt;
  else if (gamePrompt) $('interact').textContent = `${gamePrompt}`;
  if (!boatOverridePrompt && nearLivingAction === 'envelope') {
    $('interact').textContent = `${dailyEnvelope.collected ? 'Reread' : 'Open'} today’s letter`;
    $('place').textContent = 'Daily Secret Envelope';
  } else if (nearLivingAction === 'visitor') {
    $('interact').textContent = `Say hi to ${dailyVisitor.visitor.name}`;
    $('place').textContent = dailyVisitor.visitor.name;
  } else if (nearLivingAction === 'spirit') {
    $('interact').textContent = `${spiritFollowing ? 'Let the little spirit rest' : 'Call the little spirit'}`;
    $('place').textContent = 'Little Garden Spirit';
  } else if (nearLivingAction === 'seat' && nearSeat) {
    $('interact').textContent = `${nearSeat.label}`;
    $('place').textContent = nearSeat.place;
  } else if (nearest >= 0) {
    const node = allInteractiveNodes[nearest];
    $('interact').textContent = `${!MEMORIES_READABLE && node.type === 'memory' ? 'Play the choir organ' : node.interactLabel}`;
    $('place').textContent = nodeLabel(node);
  } else if (nearLivingAction === 'royalDrum') {
    $('interact').textContent = `Strike the Royal Sinmungo Drum`;
    $('place').textContent = 'Royal Sinmungo Drum Pavilion';
  } else if (nearLivingAction === 'koi') {
    $('interact').textContent = `Feed the pond koi`;
  }

  // Guiding firefly hovering over the next unvisited memory + gentle ground ring pulse
  const nextMemIdx = MEMORIES_READABLE ? publicMemories.findIndex((m) => !foundMemories.has(m.id)) : -1;
  let guideRingIdx = -1;
  let gx = 0;
  let gz = -41;
  if (nextMemIdx >= 0) {
    const targetNode = publicMemories[nextMemIdx];
    gx = targetNode.location.x;
    gz = targetNode.location.z;
    guideRingIdx = ORIGINAL_DISCOVERIES.length + nextMemIdx;
  } else {
    const nextDiscovery = MEMORIES_READABLE ? -1 : ORIGINAL_DISCOVERIES.findIndex((d) => !foundDiscoveries.has(d.id));
    guideRingIdx = nextDiscovery >= 0 ? nextDiscovery : ORIGINAL_DISCOVERIES.findIndex((d) => d.id === 'discovery-04');
    const nextNode = allInteractiveNodes[guideRingIdx];
    if (nextDiscovery >= 0) {
      gx = nextNode.location.x;
      gz = nextNode.location.z;
    }
  }
  const orbBobX = reduced ? 0 : Math.sin(t * 1.4) * 0.34;
  const orbBobY = reduced ? 0 : Math.sin(t * 2.2) * 0.2;
  const orbBobZ = reduced ? 0 : Math.cos(t * 1.1) * 0.34;
  guideTargetVec.set(gx + orbBobX, getTerrainHeight(gx, gz) + 1.55 + orbBobY, gz + orbBobZ);
  guideOrb.position.lerp(guideTargetVec, reduced ? 1 : 1 - Math.exp(-dt * 3.2));
  guideOrb.scale.setScalar(0.68 + (reduced ? 0 : Math.sin(t * 3.2) * 0.12));

  let ringDirty = false;
  rings.forEach((r, idx) => {
    const targetSc = idx === guideRingIdx && !reduced ? r.baseScale * (1.0 + Math.sin(t * 3.0) * 0.11) : r.baseScale;
    if (Math.abs(targetSc - r.scale) > 0.002) {
      r.scale = targetSc;
      ringDummy.position.set(r.x, r.y, r.z);
      ringDummy.rotation.set(0, 0, 0);
      ringDummy.scale.setScalar(targetSc);
      ringDummy.updateMatrix();
      ringInst.setMatrixAt(idx, ringDummy.matrix);
      ringDirty = true;
    }
  });
  if (ringDirty) ringInst.instanceMatrix.needsUpdate = true;

  // Throttle Circular Mini-Map & Quest Tracker redraws (~20fps)
  minimapTimer -= dt;
  if (minimapTimer <= 0) {
    minimapTimer = 0.05;
    drawMinimap(t, guideRingIdx);
  }

  // Update character rig & vehicles (Swan Boat / Hot Air Balloon) BEFORE the camera so boat/balloon tracking has ZERO 1-frame stutter!
  const ledSpeed = game?.ledSpeed ?? null;
  const avatarSpeed = ledSpeed !== null ? (ledSpeed > 0.5 ? Math.max(2.2, ledSpeed) : 0) : movedWhileWalking ? Math.max(2.2, Math.hypot(velocity.x, velocity.z)) : 0;
  if (updateAvatar) {
    updateAvatar(dt, t, avatarSpeed, reduced);
    if (game && started) game.update(dt, t, avatarSpeed, stick);
  } else {
    body.position.y = 0.56 + (reduced ? 0 : Math.sin(t * 3.0) * 0.055);
  }

  // Eye-level, cinematic third-person follow camera (or test bookmark / smooth detail focus)
  if (overrideCameraView) {
    camera.position.set(...overrideCameraView.pos);
    camera.lookAt(...overrideCameraView.look);
  } else if (detailCameraView) {
    camTarget.set(...detailCameraView.pos);
    const dLook = new T.Vector3(...detailCameraView.look);
    camera.position.lerp(camTarget, reduced ? 1 : 1 - Math.exp(-dt * 6.5));
    look.lerp(dLook, reduced ? 1 : 1 - Math.exp(-dt * 6.5));
    camera.lookAt(look);
  } else {
    const inBoat = game?.isInSwanBoat?.();
    const inBalloon = game?.isInHotBalloon?.();
    const pxNow = player.position.x;
    const pyNow = player.position.y;
    const pzNow = player.position.z;
    const inTea = !inBoat && !inBalloon && isInsideTeaHouse(pxNow, pzNow);
    const inThrone = !inBoat && !inBalloon && isInsideThroneHall(pxNow, pzNow);
    const inDonggung = !inBoat && !inBalloon && isInsideDonggungHall(pxNow, pzNow);
    const ghC = PALACE_LAYOUT.gyeonghoeru;
    const ghF1Y = 0.06 + ghC.floor1Y;
    const ghF2Y = 0.06 + ghC.floor2Y;
    const inGhFootprint =
      !inBoat &&
      !inBalloon &&
      Math.abs(pxNow - ghC.hallCx) <= ghC.hallHalfX + 0.85 &&
      Math.abs(pzNow - ghC.hallCz) <= ghC.hallHalfZ + 0.85;
    const inGhUnder = inGhFootprint && pyNow < ghF2Y - 0.55;
    const inGhUpper = inGhFootprint && pyNow >= ghF2Y - 0.55;
    const inHaenggak = !inBoat && !inBalloon && isInHaenggakCorridor(pxNow, pzNow);
    const inJeongja =
      !inBoat &&
      !inBalloon &&
      Math.hypot(pxNow - HERO_SITES.jeongja.x, pzNow - HERO_SITES.jeongja.z) <= 2.45;
    const inGateArch =
      !inBoat &&
      !inBalloon &&
      Math.abs(pxNow) <= 10.5 &&
      (Math.abs(pzNow - PALACE_LAYOUT.fortress.wallZ) <= 4.2 ||
        Math.abs(pzNow - PALACE_LAYOUT.heungnyemun.z) <= 3.2 ||
        Math.abs(pzNow - PALACE_LAYOUT.geunjeongmun.z) <= 3.1);
    const inCovered = inTea || inThrone || inDonggung || inGhUnder || inGhUpper || inHaenggak || inJeongja || inGateArch;
    const inIndoor = inTea || inThrone || inDonggung || inGhUnder || inHaenggak;
    indoorCamBlend = T.MathUtils.lerp(indoorCamBlend, inIndoor ? 1 : 0, reduced ? 1 : 1 - Math.exp(-dt * 5.2));
    const indoorTargetDist = inThrone ? 3.85 : inDonggung ? 3.15 : inGhUnder ? 2.95 : inHaenggak ? 2.75 : 2.35;
    let camDist = T.MathUtils.lerp(4.6 * camZoom, indoorTargetDist, indoorCamBlend);
    let lookY = T.MathUtils.lerp(1.42, inThrone ? 1.45 : inDonggung || inGhUnder ? 1.15 : 0.96, indoorCamBlend);
    let lookFwd = T.MathUtils.lerp(3.8, inThrone ? 2.6 : inDonggung || inGhUnder ? 2.0 : 1.45, indoorCamBlend);
    updateSunShadowCenter(pxNow, pzNow);
    if (inBoat) {
      camDist = 6.2 * camZoom;
      lookY = 1.25;
      lookFwd = 4.6;
    } else if (inBalloon) {
      camDist = 11.4 * camZoom;
      lookY = 2.8;
      lookFwd = 6.5;
    }
    const effPitch = clampPitch(pitch, inIndoor || inGhUpper || inGateArch);
    const pivotY = pyNow + lookY;
    const horizDist = camDist * Math.cos(effPitch);
    const vertOff = camDist * Math.sin(effPitch);
    camTarget.set(
      pxNow + Math.sin(yaw) * horizDist,
      pivotY + vertOff,
      pzNow + Math.cos(yaw) * horizDist
    );
    if (!inIndoor && !inBalloon) {
      const floorCamY = Math.max(getWalkableHeight(camTarget.x, camTarget.z), WATER_LEVEL) + 0.35;
      if (camTarget.y < floorCamY) camTarget.y = floorCamY;
    }

    // Helper: enforce explicit architectural room/ceiling/undercroft bounds so camera never clips outside walls or above upper floors!
    const clampCameraToCoveredZone = (posVec, blendAmt) => {
      if (inTea) {
        const thSite = HERO_SITES.teaHouse;
        const thFloor = getTerrainHeight(thSite.x, thSite.z) + 0.785;
        const lc = worldToBuildingLocal(posVec.x, posVec.z, thSite);
        lc.lx = T.MathUtils.clamp(lc.lx, -2.52, 1.98);
        lc.lz = T.MathUtils.clamp(lc.lz, -1.82, 1.82);
        const cw = buildingLocalToWorld(lc.lx, lc.lz, thSite);
        posVec.x = T.MathUtils.lerp(posVec.x, cw.x, blendAmt);
        posVec.z = T.MathUtils.lerp(posVec.z, cw.z, blendAmt);
        posVec.y = T.MathUtils.clamp(posVec.y, thFloor + 0.88, thFloor + 2.42);
      } else if (inThrone) {
        const th = PALACE_LAYOUT.throneHall;
        const hFloor = 0.06 + th.floorY;
        posVec.x = T.MathUtils.clamp(posVec.x, th.x - th.halfX + 0.85, th.x + th.halfX - 0.85);
        posVec.z = T.MathUtils.clamp(posVec.z, th.z - th.halfZ + 0.85, th.z + th.halfZ - 0.85);
        posVec.y = T.MathUtils.clamp(posVec.y, hFloor + 1.05, hFloor + 4.75);
      } else if (inDonggung) {
        const dg = PALACE_LAYOUT.donggung;
        const dFloor = 0.06 + dg.hallFloorY;
        posVec.x = T.MathUtils.clamp(posVec.x, dg.hallX - dg.hallHalfX + 0.75, dg.hallX + dg.hallHalfX - 0.75);
        posVec.z = T.MathUtils.clamp(posVec.z, dg.hallZ - dg.hallHalfZ + 0.75, dg.hallZ + dg.hallHalfZ - 0.75);
        posVec.y = T.MathUtils.clamp(posVec.y, dFloor + 0.95, dFloor + 2.98);
      } else if (inGhUnder) {
        // Strictly keep camera UNDER Gyeonghoeru's 2nd-floor underside ceiling slab (ghF2Y - 0.34)!
        posVec.y = T.MathUtils.clamp(posVec.y, ghF1Y + 0.72, ghF2Y - 0.62);
      } else if (inGhUpper) {
        // Strictly keep camera below Gyeonghoeru's 2nd-floor Dancheong roof ceiling!
        posVec.y = T.MathUtils.clamp(posVec.y, ghF2Y + 0.85, ghF2Y + 3.12);
      } else if (inHaenggak) {
        posVec.y = T.MathUtils.clamp(posVec.y, 0.95, 2.88);
      } else if (inJeongja) {
        const jjFloor = getTerrainHeight(HERO_SITES.jeongja.x, HERO_SITES.jeongja.z) + 0.52;
        posVec.y = T.MathUtils.clamp(posVec.y, jjFloor + 0.82, jjFloor + 2.38);
      } else if (inGateArch) {
        posVec.y = T.MathUtils.clamp(posVec.y, 0.95, 3.05);
      }
    };

    if (inCovered) {
      clampCameraToCoveredZone(camTarget, inIndoor ? Math.max(0.65, indoorCamBlend) : 1.0);
    }

    // 3D Camera Obstruction Raycaster: prevents camera from clipping behind ANY solid wall, pillar, arch, or ceiling!
    // (Skip in Swan Boat & Hot Air Balloon where player glides over open lake/sky so vehicle motion stays 100% stutter-free!)
    if (!inBoat && !inBalloon && cAmt < 0.25) {
      camPivotVec.set(pxNow, pyNow + 1.22, pzNow);
      camRayDir.subVectors(camTarget, camPivotVec);
      const desiredDist = camRayDir.length();
      if (desiredDist > 0.75) {
        camRayDir.divideScalar(desiredDist);
        const blocked = cameraBlockers.nearest(camPivotVec, camRayDir, 0.32, desiredDist + 0.12);
        const safeDist = blocked < Infinity ? Math.max(0.82, blocked - 0.34) : desiredDist;
        // Pull in fast on obstruction; release smoothly when sightline clears!
        const rate = safeDist < camClearDist ? 20.0 : 6.0;
        camClearDist = reduced ? safeDist : T.MathUtils.lerp(camClearDist, safeDist, 1 - Math.exp(-dt * rate));
        const effDist = Math.min(desiredDist, camClearDist);
        camTarget.copy(camPivotVec).addScaledVector(camRayDir, effDist);
      }
    } else {
      camClearDist = camDist;
    }

    const camFollowRate = inBoat ? 16.0 : inBalloon ? 11.0 : 8.5;
    camera.position.lerp(camTarget, reduced ? 1 : 1 - Math.exp(-dt * camFollowRate));
    if (inCovered) {
      clampCameraToCoveredZone(camera.position, 1.0);
    }
    const lookVertOff = -Math.sin(effPitch) * (lookFwd * 0.65);
    const fwBonus = game?.secretFireworks?.isActive && !inIndoor ? (inBalloon ? 3.0 : 3.4) : 0;
    look.set(
      player.position.x - Math.sin(yaw) * lookFwd * Math.cos(effPitch),
      pivotY + lookVertOff + fwBonus,
      player.position.z - Math.cos(yaw) * lookFwd * Math.cos(effPitch)
    );
    camera.lookAt(look);
  }
  if (catState.shakeOffset.lengthSq() > 0.00001) {
    camera.position.add(catState.shakeOffset);
  }

  // Shy Spirit animation — stays peacefully at its home spot unless called by the player!
  if (spiritFollowing && started) {
    const followX = player.position.x + Math.cos(yaw) * 1.25 + Math.sin(yaw) * 1.15;
    const followZ = player.position.z - Math.sin(yaw) * 1.25 + Math.cos(yaw) * 1.15;
    ghost.position.x = T.MathUtils.lerp(ghost.position.x, followX, 1 - Math.exp(-dt * 1.9));
    ghost.position.z = T.MathUtils.lerp(ghost.position.z, followZ, 1 - Math.exp(-dt * 1.9));
    const gTerrain = getTerrainHeight(ghost.position.x, ghost.position.z);
    ghost.position.y = gTerrain + 0.8 + (reduced ? 0 : Math.sin(t * 2.1) * 0.11);
    if (spiritShadow) spiritShadow.position.set(ghost.position.x, gTerrain + 0.02, ghost.position.z);
    ghost.rotation.y = Math.atan2(player.position.x - ghost.position.x, player.position.z - ghost.position.z);
  } else {
    ghost.position.x = T.MathUtils.lerp(ghost.position.x, HERO_SITES.shySpirit.x, 1 - Math.exp(-dt * 1.8));
    ghost.position.z = T.MathUtils.lerp(ghost.position.z, HERO_SITES.shySpirit.z, 1 - Math.exp(-dt * 1.8));
    const gHomeY = getTerrainHeight(ghost.position.x, ghost.position.z);
    ghost.position.y = gHomeY + 0.78 + (reduced ? 0 : Math.sin(t * 2.0) * 0.11);
    if (spiritShadow) spiritShadow.position.set(ghost.position.x, gHomeY + 0.02, ghost.position.z);
    ghost.rotation.y = Math.sin(t * 0.6) * 0.28;
  }
  const distToGhost = Math.hypot(player.position.x - ghost.position.x, player.position.z - ghost.position.z);
  if (ghostShyTimer > 0) ghostShyTimer = Math.max(0, ghostShyTimer - dt);
  ghost.rotation.z = distToGhost < 3.6 || ghostShyTimer > 0 ? -0.16 : 0;
  const blink = Math.sin(t * 1.7) > 0.96 ? 0.14 : 1;
  ghostEyes.forEach((eye) => (eye.scale.y = blink));

  // Distance-cull tiny Layer-1 story display canvases & micro-props beyond 16m so draw calls stay ultra-lean
  const refCamX = overrideCameraView ? overrideCameraView.pos[0] : player.position.x;
  const refCamZ = overrideCameraView ? overrideCameraView.pos[2] : player.position.z;
  for (let i = 0; i < landmarkGroups.length; i++) {
    const lg = landmarkGroups[i];
    const m = publicMemories[i];
    if (!lg || !m) continue;
    const d = Math.hypot(m.location.x - refCamX, m.location.z - refCamZ);
    lg.visible = !hideCuteNow && d < 24.0;
  }
  for (let i = 0; i < spotGroups.length; i++) {
    const { x, z } = SPOTS[i].location;
    // The deck stays: it can still be walked on
    spotGroups[i].visible = (!hideCuteNow || SPOTS[i].id === 'fishing-deck') && Math.hypot(x - refCamX, z - refCamZ) < 24.0;
  }
  for (const room of [pavilion.teaHouse.interior, pavilion.jeongja.interior, palace.interior]) {
    const near = Math.hypot(room.x - refCamX, room.z - refCamZ) < room.reach;
    for (const m of room.meshes) m.visible = near;
  }
  palaceRoofs.update(refCamX, refCamZ);

  // Pond, 10x Swan Lake Archipelago & bespoke memory prop subtle life
  pond.update(dt, t);
  swanLakeWorld.update(dt, t);
  if (animatedProps.cupcake) {
    const c = animatedProps.cupcake;
    if (c.lit && !hideCuteNow) {
      c.flame.visible = true;
      c.halo.visible = true;
      const f = 1 + Math.sin(t * 9.5) * 0.12;
      c.flame.scale.set(0.75, 1.45 * f, 0.75);
      c.halo.scale.setScalar(0.3 + Math.sin(t * 8) * 0.04);
      if (c.tableGlow) c.tableGlow.intensity = 1.4 + Math.sin(t * 9.5) * 0.14;
    } else {
      c.flame.visible = false;
      c.halo.visible = false;
      if (c.tableGlow) c.tableGlow.intensity = 0.22;
    }
  }
  if (animatedProps.organLamp) {
    if (organPulseTimer > 0) {
      organPulseTimer = Math.max(0, organPulseTimer - dt);
      animatedProps.organLamp.intensity = 1.6 + Math.sin(t * 7.5) * 0.55 + (organPulseTimer / 4.5) * 1.6;
    } else {
      animatedProps.organLamp.intensity = T.MathUtils.lerp(animatedProps.organLamp.intensity, 1.6, dt * 4);
    }
  }
  if (animatedProps.firstTextPhone) {
    const fp = animatedProps.firstTextPhone;
    const dPhone = Math.hypot(player.position.x - fp.location.x, player.position.z - fp.location.z);
    const wake = dPhone < 4.2 ? 1.0 : 0.22;
    const pulse = 0.85 + Math.sin(t * 4.5) * 0.2;
    fp.screenMat.emissiveIntensity = T.MathUtils.lerp(fp.screenMat.emissiveIntensity, wake * 0.78 * pulse, dt * 5);
    fp.halo.material.opacity = T.MathUtils.lerp(fp.halo.material.opacity, wake * 0.38 * pulse, dt * 5);
    fp.light.intensity = T.MathUtils.lerp(fp.light.intensity, wake * 1.55 * pulse, dt * 5);
    const rScale = 1 + Math.sin(t * 3.8) * (dPhone < 4.2 ? 0.18 : 0.05);
    fp.ring.scale.set(rScale, rScale, 1);
  }
  if (animatedProps.movieNight) {
    const mn = animatedProps.movieNight;
    mn.motes.forEach((m, idx) => {
      const wave = 0.5 + 0.5 * Math.sin(t * 3.2 - m.phase);
      m.mesh.position.y = m.baseY + Math.sin(t * 2.4 + idx) * 0.025;
      m.mesh.scale.setScalar(0.68 + wave * 0.55);
    });
  }
  if (animatedProps.duskLantern) {
    const dl = animatedProps.duskLantern;
    dl.litProgress = T.MathUtils.lerp(dl.litProgress, dl.targetLit, reduced ? 1 : 1 - Math.exp(-dt * 1.4));
    const flicker = reduced ? 0 : Math.sin(t * 3.2) * 0.08 * dl.litProgress;
    dl.mat.emissiveIntensity = T.MathUtils.lerp(0.45, 2.35, dl.litProgress) + flicker;
    if (dl.light) {
      dl.light.intensity = T.MathUtils.lerp(0.85, 3.4, dl.litProgress) + flicker;
    }
  }
  if (animatedProps.secretEnvelope) {
    const se = animatedProps.secretEnvelope;
    if (se.pulseTimer > 0 && !reduced) {
      se.pulseTimer = Math.max(0, se.pulseTimer - dt);
      se.group.position.y = se.baseY + Math.sin(se.pulseTimer * 5.2) * 0.035 + 0.035;
      se.group.rotation.y = 0.24 + Math.sin(se.pulseTimer * 3.5) * 0.16;
    } else {
      se.group.position.y = T.MathUtils.lerp(se.group.position.y, se.baseY, dt * 5);
    }
  }
  // Animations for the 7 new interactive memory landmarks (memory-14..20)
  if (animatedProps.dec17Bench) {
    const db = animatedProps.dec17Bench;
    if (db.pulseTimer > 0) db.pulseTimer = Math.max(0, db.pulseTimer - dt);
    const boost = db.pulseTimer > 0 ? Math.sin(db.pulseTimer * 4.5) * 0.5 + 0.5 : 0;
    db.cardMat.emissiveIntensity = 0.45 + boost * 1.45;
    db.cardHaloMat.opacity = 0.34 + boost * 0.52 + (reduced ? 0 : Math.sin(t * 2.6) * 0.08);
    db.cardHalo.scale.setScalar(1.0 + boost * 0.38);
    db.cardGroup.position.z = T.MathUtils.lerp(db.cardGroup.position.z, db.baseZ + boost * 0.09, dt * 6);
    if (db.light) db.light.intensity = 2.1 + boost * 1.6;
  }
  if (animatedProps.pianoHands) {
    const ph = animatedProps.pianoHands;
    if (ph.alignTimer > 0) ph.alignTimer = Math.max(0, ph.alignTimer - dt);
    const align = ph.alignTimer > 0 ? Math.sin(Math.min(1, ph.alignTimer / 1.2) * Math.PI * 0.5) : 0;
    const hover = reduced ? 0 : Math.sin(t * 2.1) * 0.028;
    // Small hand glides gently over the larger hand when clicked, with a warm pulse (calibrated emissive — zero white blow-out!)
    ph.bigHand.position.set(T.MathUtils.lerp(-0.20, 0.0, align), 0.18 + hover, -0.06);
    ph.smallHand.position.set(T.MathUtils.lerp(0.22, 0.0, align), T.MathUtils.lerp(0.26, 0.28, align) + hover * 1.2, -0.04);
    ph.bigHandMat.emissiveIntensity = 0.36 + align * 0.45;
    ph.smallHandMat.emissiveIntensity = 0.42 + align * 0.52;
    if (ph.light) ph.light.intensity = 1.35 + align * 1.1;
    for (let i = 0; i < ph.noteMotes.length; i++) {
      const m = ph.noteMotes[i];
      m.mesh.position.y = m.by + (reduced ? 0 : Math.sin(t * 2.4 + m.phase) * 0.06 + align * 0.12);
      m.mesh.rotation.y = t * 1.5 + m.phase;
    }
  }
  if (animatedProps.purpleBusStop) {
    const pb = animatedProps.purpleBusStop;
    if (pb.swayTimer > 0) {
      pb.swayTimer = Math.max(0, pb.swayTimer - dt);
      const decay = pb.swayTimer / 2.6;
      pb.swayPivot.rotation.z = Math.sin(pb.swayTimer * 10.5) * 0.13 * decay;
    } else {
      pb.swayPivot.rotation.z = T.MathUtils.lerp(pb.swayPivot.rotation.z, 0, dt * 6);
    }
    pb.halo.rotation.z = t * 0.8;
    pb.haloMat.opacity = 0.36 + Math.sin(t * 2.5) * 0.10;
  }
  if (animatedProps.redPanda) {
    const rp = animatedProps.redPanda;
    const breath = reduced ? 0 : Math.sin(t * 2.4) * 0.032;
    rp.bodyGroup.scale.set(1 + breath * 0.6, 1 + breath, 1 + breath * 0.6);
    rp.tailPivot.rotation.y = reduced ? 0 : Math.sin(t * 1.9) * 0.22;
    rp.headGroup.rotation.z = reduced ? 0 : Math.sin(t * 1.2) * 0.06;
    if (rp.bounceTimer > 0 && !reduced) {
      rp.bounceTimer = Math.max(0, rp.bounceTimer - dt);
      const u = 1 - rp.bounceTimer / 1.8;
      rp.pandaRoot.position.y = 0.12 + Math.abs(Math.sin(u * Math.PI * 3)) * 0.28 * (1 - u);
      for (let i = 0; i < rp.burstPetals.length; i++) {
        const bp = rp.burstPetals[i];
        bp.mesh.position.set(bp.vx * u * 0.9, 0.52 + bp.vy * u - u * u * 1.3, bp.vz * u * 0.9);
        bp.mesh.rotation.set(t * 4 + i, t * 3 + i, 0);
        bp.mesh.material.opacity = Math.max(0, 1 - u * 1.25);
      }
    } else {
      rp.pandaRoot.position.y = T.MathUtils.lerp(rp.pandaRoot.position.y, 0.12, dt * 8);
      for (let i = 0; i < rp.burstPetals.length; i++) {
        rp.burstPetals[i].mesh.material.opacity = 0;
      }
    }
  }
  if (animatedProps.progressBoard) {
    const pbr = animatedProps.progressBoard;
    if (pbr.shakeTimer > 0) {
      pbr.shakeTimer = Math.max(0, pbr.shakeTimer - dt);
      pbr.boardGroup.rotation.z = Math.sin(pbr.shakeTimer * 44) * 0.065 * (pbr.shakeTimer / 0.65);
    } else {
      pbr.boardGroup.rotation.z = T.MathUtils.lerp(pbr.boardGroup.rotation.z, 0, dt * 10);
    }
  }
  if (animatedProps.dec10Walk) {
    const dw = animatedProps.dec10Walk;
    if (dw.pulseTimer > 0 && !reduced) {
      dw.pulseTimer = Math.max(0, dw.pulseTimer - dt);
      const decay = dw.pulseTimer / 2.8;
      dw.clockPivot.rotation.z = Math.sin(dw.pulseTimer * 10.5) * 0.24 * decay;
      dw.goldRimMat.emissiveIntensity = 0.35 + decay * 0.95;
      if (dw.light) dw.light.intensity = 1.6 + decay * 1.4;
    } else {
      dw.clockPivot.rotation.z = reduced ? 0 : Math.sin(t * 1.4) * 0.05;
      dw.goldRimMat.emissiveIntensity = 0.35;
      if (dw.light) dw.light.intensity = 1.6;
    }
    for (let i = 0; i < dw.starMotes.length; i++) {
      const sm = dw.starMotes[i];
      const a = sm.ang + t * 0.52;
      sm.mesh.position.set(0.55 + Math.cos(a) * sm.rad, sm.baseY + Math.sin(t * 2.1 + i) * 0.07, -0.12 + Math.sin(a) * sm.rad);
      sm.mesh.rotation.y = t * 1.8 + i;
    }
  }

  // Assign nearest virtual lights to the 5-light GPU pool (centered around player or override camera)
  const focusX = overrideCameraView ? overrideCameraView.look[0] : player.position.x;
  const focusZ = overrideCameraView ? overrideCameraView.look[2] : player.position.z;
  for (let i = 0; i < scoredLights.length; i++) {
    const entry = scoredLights[i];
    const dx = entry.vl.x - focusX;
    const dz = entry.vl.z - focusZ;
    entry.d2 = dx * dx + dz * dz;
  }
  scoredLights.sort((a, b) => a.d2 - b.d2);
  for (let i = 0; i < LIGHT_POOL_SIZE; i++) {
    const pl = lightPool[i];
    if (i < activeLightCount && i < scoredLights.length) {
      const vl = scoredLights[i].vl;
      pl.position.set(vl.x, vl.y, vl.z);
      pl.color.copy(vl.colorObj);
      pl.intensity = vl.intensity * curMoodLightScale;
      pl.distance = vl.distance;
      pl.decay = vl.decay ?? 1.8;
    } else {
      pl.intensity = 0;
    }
  }

  // Mood-Adaptive Butterflies, Shooting Stars & Floating Sky Wish Lanterns
  const bfTargetOp = targetMood.key === 'night' ? 0.0 : targetMood.key === 'golden' ? 0.92 : 0.65;
  butterflies.forEach((b) => {
    b.mat.opacity = T.MathUtils.lerp(b.mat.opacity, bfTargetOp, dt * 2.5);
    b.group.visible = b.mat.opacity > 0.04;
    if (!b.group.visible || reduced) return;
    const a = t * b.speed + b.phase;
    const bx = b.cx + Math.cos(a) * b.rad;
    const bz = b.cz + Math.sin(a * 1.3) * b.rad * 0.72;
    const by = b.cy + Math.sin(a * 2.4) * 0.24;
    b.group.position.set(bx, by, bz);
    b.group.rotation.y = -a;
    const flap = Math.sin(t * 14 + b.phase) * 0.85;
    b.wL.rotation.y = flap;
    b.wR.rotation.y = -flap;
  });

  if (targetMood.key === 'night' && !reduced) {
    if (shootingStarLife > 0) {
      shootingStarLife -= dt;
      shootingStar.position.addScaledVector(shootingStarVel, dt);
      shootingStarMat.opacity = Math.sin(Math.max(0, shootingStarLife / 1.1) * Math.PI) * 0.88;
      if (shootingStarLife <= 0) shootingStar.visible = false;
    } else {
      shootingStarTimer -= dt;
      if (shootingStarTimer <= 0) {
        shootingStarTimer = 4.2 + Math.random() * 4.5;
        shootingStarLife = 1.1;
        shootingStar.visible = true;
        shootingStar.position.set(-28 + Math.random() * 24, 38 + Math.random() * 14, -75 - Math.random() * 20);
        shootingStarVel.set(36, -15, 6);
      }
    }
  } else {
    shootingStar.visible = false;
  }

  skyLanterns.forEach((l) => {
    if (reduced) return;
    l.group.position.y += l.riseSpeed * dt;
    l.group.position.x = l.baseX + Math.sin(t * 0.45 + l.phase) * 0.9;
    l.group.position.z = l.baseZ + Math.cos(t * 0.38 + l.phase) * 0.9;
    l.group.rotation.y = Math.sin(t * 0.5 + l.phase) * 0.25;
    if (l.group.position.y > l.ceiling) {
      l.group.position.y = 8.5 + (l.phase % 2.5);
    }
  });

  // Subtle pond firefly drift inside the unified Points batch + falling blossom petals
  if (!reduced && fireflySpecs.length) {
    const gAttr = glowGeo.attributes.position;
    for (let i = 0; i < fireflySpecs.length; i++) {
      const f = fireflySpecs[i];
      gAttr.setXYZ(
        f.idx,
        f.x + Math.sin(t * 0.48 + f.phase) * 0.45,
        f.y + Math.sin(t * 1.0 + f.phase) * 0.18,
        f.z + Math.cos(t * 0.42 + f.phase) * 0.45
      );
    }
    gAttr.needsUpdate = true;
  }

  if (!reduced && petals.count > 0) {
    for (let i = 0; i < petals.count; i++) {
      const p = petalData[i];
      const groundY = Math.max(-0.14, getTerrainHeight(p.x, p.z)) + 0.025;
      if (p.restTimer > 0) {
        p.restTimer -= dt;
        const fade = Math.max(0.001, Math.min(1, p.restTimer / 1.1));
        dummy.position.set(p.x, groundY, p.z);
        dummy.rotation.set(-Math.PI / 2, p.theta, 0);
        dummy.scale.setScalar(p.sc * fade);
        if (p.restTimer <= 0) {
          p.x = (rng() - 0.5) * 34;
          p.y = 6.2 + rng() * 3.0;
          p.z = -22 + rng() * 38;
          p.theta = rng() * Math.PI * 2;
          p.phi = rng() * Math.PI * 2;
        }
      } else {
        p.x += (p.vx + Math.sin(t * 0.7 + p.theta) * 0.28) * dt;
        p.y -= p.vy * dt;
        p.z += Math.cos(t * 0.55 + p.phi) * 0.14 * dt;
        p.theta += p.dTheta * dt;
        p.phi += p.dPhi * dt;

        if (p.y <= groundY) {
          p.y = groundY;
          p.restTimer = 1.1;
          if (pondSignedDistance(p.x, p.z) < 0) {
            pond.spawnRipple(p.x, p.z);
          }
        }
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.phi, p.theta, Math.sin(p.phi) * 0.6);
        dummy.scale.set(p.sc, p.sc * (0.45 + 0.55 * Math.abs(Math.sin(p.phi))), p.sc);
      }
      dummy.updateMatrix();
      petals.setMatrixAt(i, dummy.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
  }

  if (burstTimer > 0) {
    burstTimer = Math.max(0, burstTimer - dt);
    const progress = 1 - burstTimer / 1.5;
    for (let i = 0; i < burstCount; i++) {
      const ang = (i / burstCount) * Math.PI * 2;
      const rad = progress * 1.5;
      dummy.position.set(
        burstOrigin.x + Math.cos(ang) * rad,
        burstOrigin.y + Math.sin(progress * Math.PI) * 1.0 + (i % 3) * 0.14,
        burstOrigin.z + Math.sin(ang) * rad
      );
      dummy.scale.setScalar(Math.max(0.01, (1 - progress) * 1.1));
      dummy.updateMatrix();
      burstMesh.setMatrixAt(i, dummy.matrix);
    }
    burstMesh.instanceMatrix.needsUpdate = true;
    if (burstTimer === 0) {
      burstMesh.count = 0;
      burstMesh.visible = false;
    }
  }

  // Hero Multi-Layered Blooming Flower progressive unfurling (1 InstancedMesh draw call!)
  const bloomProgress = T.MathUtils.clamp(
    0.22 + (foundMemories.size / Math.max(1, publicMemories.length)) * 0.56 + (opening ? 0.22 : 0),
    0.22,
    1.0
  );
  if (shrinePetalInst && shrinePetalSpecs) {
    for (let i = 0; i < shrinePetalSpecs.length; i++) {
      const sp = shrinePetalSpecs[i];
      const targetTilt = T.MathUtils.lerp(sp.closedTilt, sp.openTilt, bloomProgress);
      const breathe = reduced ? 0 : Math.sin(t * 1.3 + sp.rIdx * 0.9) * 0.035;
      sp.tilt = T.MathUtils.lerp(sp.tilt, targetTilt + breathe, dt * 2.2);
      dummy.position.set(Math.sin(sp.yawAng) * sp.radius, 0.02, Math.cos(sp.yawAng) * sp.radius);
      dummy.rotation.set(0, sp.yawAng, 0);
      dummy.rotateX(sp.tilt);
      dummy.scale.set(sp.scale[0], sp.scale[1], sp.scale[2]);
      dummy.updateMatrix();
      shrinePetalInst.setMatrixAt(sp.idx, dummy.matrix);
    }
    shrinePetalInst.instanceMatrix.needsUpdate = true;
  }
  if (shrineBloom && !reduced) {
    shrineBloom.rotation.y += dt * 0.055;
  }
  shrineCore.position.y = 0.46 + (reduced ? 0 : Math.sin(t * 1.8) * 0.05);
  if (shrineHalo) {
    const haloScale = 2.4 + bloomProgress * 1.2 + (reduced ? 0 : Math.sin(t * 2.1) * 0.22);
    shrineHalo.scale.setScalar(haloScale);
  }
  if (pollenMotes && !reduced) {
    pollenMotes.forEach((m) => {
      const a = m.angle + t * m.speed;
      const r = m.rad * (0.85 + bloomProgress * 0.35);
      m.mesh.position.set(
        Math.cos(a) * r,
        m.baseH + Math.sin(t * 1.4 + m.angle) * 0.16,
        Math.sin(a) * r
      );
    });
  }

  if (screenPrograms === 'missing') {
    buildScreenPrograms(); // everything is in its place now, but nothing has been drawn yet
    return;
  }
  arrival.update();
  if (topDownDebug) {
    const savedFog = scene.fog;
    scene.fog = null;
    renderer.render(scene, orthoCamera);
    scene.fog = savedFog;
  } else if (usePostFX) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }

  if (!firstFrameRendered) {
    firstFrameRendered = true;
    markGardenReady();
    // Everything on screen is there; the hidden extras follow while the player looks around
    arrival.done.then(prewarmShaders);
  }
}

// ============================================================================
// GAME LAYER (abilities, combat, collectibles, co-op puzzles, quests, two-player rooms)
// ============================================================================
function findFreeSpot(x, z, r = 1) {
  for (let ring = 0; ring < 40; ring++) {
    const steps = ring === 0 ? 1 : 8 + ring * 2;
    for (let k = 0; k < steps; k++) {
      const a = (k / steps) * Math.PI * 2;
      const px = x + Math.cos(a) * ring * 0.6;
      const pz = z + Math.sin(a) * ring * 0.6;
      if (canPlace(px, pz, r) && !isPlayerBlocked(px, pz, colliders)) {
        registerPlacement(px, pz, r, 'game');
        return { x: px, z: pz };
      }
    }
  }
  return { x, z };
}
game = createGame({
  scene,
  camera,
  player,
  keys,
  lib,
  pond,
  textures,
  reduced,
  mobile,
  getGround: getTerrainHeight,
  getWalkable: (x, z, curY) => cataclysm.getWalkableHeightAt(x, z, getWalkableHeight(x, z, curY)),
  isFree: (x, z) => !isPlayerBlocked(x, z, colliders) && pondSignedDistance(x, z) > 0.8,
  findFree: findFreeSpot,
  heroSites: HERO_SITES,
  getYaw: () => yaw,
  getAvatarApi: () => currentAvatar,
  clearSeated: () => {
    seatedSpot = null;
    velocity.x = 0;
    velocity.z = 0;
  },
  goToSwanPier,
  goToBalloonPad,
  goToXmasTree,
  goToSpot,
  goToActivity,
  releasePointer: () => exitCanvasPointerLock(true),
  capture: () => {
    try {
      if (usePostFX) composer.render();
      else renderer.render(scene, camera);
      const src = renderer.domElement;
      const copy = document.createElement('canvas'); // the drawing buffer is cleared after this frame
      copy.width = src.width;
      copy.height = src.height;
      copy.getContext('2d').drawImage(src, 0, 0);
      return copy;
    } catch {
      return null;
    }
  },
  prepareRound: () => {
    stopTour();
    leaveVehicles();
    seatedSpot = null;
    currentAvatar?.setEmote?.('stop');
    closeMessage();
    velocity.x = velocity.z = 0;
    keys.clear();
  },
  clearFootprints: () => footprints.clear(),
  chimeFrom,
  goToTeaTable: () => {
    const seat = cozySeats.find((c) => c.id === 'teahouse-south') || cozySeats[0];
    goToSpot(seat.x + (seat.faceX - seat.x) * 0.2 + 0.9, seat.z + 0.5, '🍵 Sit on a cushion (E), then press E again to begin the tea ceremony');
  },
  getSeatedId: () => (seatedSpot && currentAvatar?.activeEmote === 'sit' ? seatedSpot.id : null),
  setCameraOverride: (pos, look) => {
    overrideCameraView = pos ? { pos, look } : null;
  },
  getMoodKey: () => MOOD_PRESETS[moodIndex].key,
  isBlocked: (x, z) => isPlayerBlocked(x, z, colliders, cataclysm, player.position.y),
  onPartnerOrganKey: (key, name) => hearPartnerOrganKey(key, name),
  setMoodByKey,
  setCataclysm: (corrupt, opts) => triggerWorldCataclysm(corrupt, opts),
  toggleSpiritFollow,
  isSpiritFollowing: () => spiritFollowing,
  avatarFactories: Object.fromEntries(Object.entries(CHARACTERS).map(([id, c]) => [id, c.build])),
  setLocalRole,
  getWardrobe: () => (getWardrobe ? getWardrobe() : null),
  onKnockback: (vx, vz) => {
    velocity.x += vx;
    velocity.z += vz;
  },
  spawnSkyLantern: (x, y, z) => spawnSkyLantern(x, y, z),
  toast: (text, ms) => showStatusToast(text, ms),
  banner: (sub, title) => showRpgBanner(sub, title),
  chime: (f) => chime(f),
  setGameAudioDuck,
  getGameAudioMasterGain: () => audioMasterGain,
  closeOtherPanels: () => {
    closeTodayDrawer();
    $('map').hidden = true;
    $('journal').hidden = true;
  }
});

// Moon Island campfire: solid fire pit / woodpile / bell posts + a flickering pooled firelight
colliders.push(...game.moonIsland.colliders);
if (game.christmas) colliders.push(...game.christmas.colliders);
if (game.snowman) colliders.push(...game.snowman.colliders);
colliders.push(...game.constellations.colliders);
for (const fl of [game.moonIsland.light, game.christmas?.light].filter(Boolean)) {
  fl.colorObj = new T.Color(fl.color);
  scoredLights.push({ vl: fl, d2: 0 });
}

// ============================================================================
// SHADER PRE-WARM: compile every material up front (behind the entry screen) so the first
// wish lantern, twilight sky, tour or burst doesn't freeze the game while a program links.
// ============================================================================
function markGardenReady() {
  setEntryProgress(100, 'Garden ready');
  $('entryLoader')?.classList.add('ready');
  enterGardenNow();
}
/** The bloom and colour passes: small shaders, but the first picture would build them one after the other */
function passPrograms() {
  if (!usePostFX) return [];
  const empty = new T.Scene();
  const quad = new T.PlaneGeometry(2, 2);
  const prevTarget = renderer.getRenderTarget();
  const inBuffer = [bloomPass.materialHighPassFilter, ...bloomPass.separableBlurMaterials, bloomPass.compositeMaterial, bloomPass.blendMaterial];
  const programs = [];
  // The output pass sets these two when it first draws; three.js shares programs between equal materials
  const output = outputPass.material.clone();
  output.defines = { SRGB_TRANSFER: '', ACES_FILMIC_TONE_MAPPING: '' };
  inBuffer.push(output);
  try {
    for (const [materials, target] of [[inBuffer, composer.readBuffer], [[gradePass.material], null]]) {
      renderer.setRenderTarget(target);
      for (const m of materials) {
        renderer.compile(new T.Mesh(quad, m), camera, empty);
        programs.push(renderer.properties.get(m).currentProgram);
      }
    }
  } catch {
    // built at the first draw instead
  } finally {
    renderer.setRenderTarget(prevTarget);
    quad.dispose();
  }
  return programs.filter(Boolean);
}
/** Drawing right away would build the shaders one after the other, each time stopping the page: that took most of the loading time */
async function buildScreenPrograms() {
  screenPrograms = 'building';
  const open = () => (screenPrograms = 'ready');
  const tooLong = setTimeout(open, 90000); // whatever happens, the garden opens
  try {
    await arrival.first((share) => setEntryProgress(68 + Math.round(30 * share), 'Warming up lanterns & sky…'), {
      also: passPrograms(),
      character: currentAvatar.ready
    });
  } catch (err) {
    console.warn('Shaders are built while playing:', err);
    arrival.skip();
  }
  clearTimeout(tooLong);
  open();
  shadersWarm = true;
}
/** What the garden does not hold yet, prepared once everything else has arrived */
function prewarmShaders() {
  // A sample wish lantern, so its paper, rim and glow-sprite programs exist before the first "L"
  const probe = new T.Group();
  probe.add(new T.Mesh(skyLanternBodyGeo, lib.materials.skyLanternMat));
  probe.add(new T.Mesh(skyLanternRimGeo, lib.materials.woodDarkMat));
  probe.add(
    new T.Sprite(
      new T.SpriteMaterial({
        map: textures.glowTex,
        color: '#ffcf8f',
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        blending: T.AdditiveBlending
      })
    )
  );
  compileLater(probe);
  setTimeout(() => compileLater(new T.Group().add(buildAvatarShaderProbe(), buildHat())), 4000); // characters nobody plays yet
}
/** In the background, for the buffer the game draws into; whatever fails is built at its first use */
function compileLater(objects) {
  const prevTarget = renderer.getRenderTarget();
  try {
    if (usePostFX) renderer.setRenderTarget(composer.readBuffer);
    renderer.compileAsync(objects, camera, scene).catch(() => {});
  } catch {
    // built at its first use
  } finally {
    renderer.setRenderTarget(prevTarget);
  }
}
requestAnimationFrame(frame);

addEventListener('resize', () => {
  const newAspect = innerWidth / innerHeight;
  camera.aspect = newAspect;
  camera.updateProjectionMatrix();
  orthoCamera.left = -orthoHalfH * newAspect;
  orthoCamera.right = orthoHalfH * newAspect;
  orthoCamera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  sizeBloom();
  gradePass.setResolution(innerWidth, innerHeight, renderer.getPixelRatio());
});

window.setGardenView = (pos, lookAt) => {
  if (!pos) {
    overrideCameraView = null;
    return;
  }
  overrideCameraView = { pos, look: lookAt };
  if (lookAt) updateSunShadowCenter(lookAt[0], lookAt[2], true);
};

window.setTopDownDebug = (enabled) => applyTopDownDebug(enabled);
window.gardenGame = () => game;
window.setLocalRole = (r) => {
  if (game?.setRole) game.setRole(r);
  else setLocalRole(r);
};
window.setGardenMood = (key) => setMoodByKey(key, true);
window.triggerCataclysm = (opts = {}) => triggerWorldCataclysm(true, opts);
window.restoreWorld = (opts = {}) => triggerWorldCataclysm(false, opts);
window.testRuinPhysics = (x, z, curY = 0) => ({
  baseY: Number(getWalkableHeight(x, z, curY).toFixed(3)),
  ruinY: Number(cataclysm.getWalkableHeightAt(x, z, getWalkableHeight(x, z, curY)).toFixed(3)),
  blocked: isPlayerBlocked(x, z, colliders, cataclysm, curY),
  ruinBlocked: cataclysm.isBlockedByRuins(x, z, curY)
});
if (new URLSearchParams(location.search).get('world') === 'ruined') {
  triggerWorldCataclysm(true, { instant: true });
}
window.setQualityPreset = setQuality;
window.teleportPlayer = (x, z, targetYaw = 0, targetPitch = null) => {
  overrideCameraView = null;
  seatedSpot = null;
  if (currentAvatar?.activeEmote === 'sit') currentAvatar.setEmote?.('stop');
  player.position.set(x, cataclysm.getWalkableHeightAt(x, z, getWalkableHeight(x, z)), z);
  player.rotation.y = targetYaw + Math.PI;
  yaw = targetYaw;
  if (typeof targetPitch === 'number') {
    pitch = clampPitch(targetPitch, isInsideTeaHouse(x, z) || isInsideThroneHall(x, z) || isInsideDonggungHall(x, z));
  }
  snapCameraToPlayer();
  updateSunShadowCenter(x, z, true);
};
window.setCameraAngles = (newYaw, newPitch) => {
  yaw = newYaw;
  pitch = clampPitch(newPitch, isInsideTeaHouse(player.position.x, player.position.z));
};

window.gardenState = () => {
  let meshes = 0, instanced = 0, sprites = 0, groupsMulti = 0, totalTris = 0;
  scene.traverse((o) => {
    if (o.isInstancedMesh) {
      instanced++;
      const idx = o.geometry.index;
      totalTris += ((idx ? idx.count : o.geometry.attributes.position.count) / 3) * o.count;
    } else if (o.isMesh) {
      meshes++;
      if (o.geometry.groups && o.geometry.groups.length > 1) groupsMulti++;
      const idx = o.geometry.index;
      totalTris += (idx ? idx.count : o.geometry.attributes.position.count) / 3;
    } else if (o.isSprite) {
      sprites++;
    }
  });
  return {
    started,
    firstFrameRendered,
    visitCount,
    entryGreeting,
    quality: QUALITY_LEVELS[qualityIndex],
    finerSurfaces: cineShown,
    mood: MOOD_PRESETS[moodIndex].key,
    cataclysmProgress: Number(cataclysm.getIntensity().toFixed(3)),
    tourActive,
    skyLanternCount: skyLanterns.length,
    cupcakeLit: animatedProps.cupcake?.lit ?? null,
    activeLightCount,
    virtualLightCount: virtualLights.length,
    position: player.position.toArray(),
    cameraPos: camera.position.toArray(),
    pitch: Number(pitch.toFixed(3)),
    mouseLockEnabled,
    isPointerLocked,
    nearest,
    discoveriesFound: foundDiscoveries.size,
    memoriesFound: foundMemories.size,
    totalStations: allInteractiveNodes.length,
    drawCalls: renderer.info.render.calls,
    programs: renderer.info.programs?.length ?? 0,
    triangles: renderer.info.render.triangles,
    layoutAudit,
    sceneObjects: { meshes, instanced, sprites, groupsMulti, totalTris: Math.round(totalTris) }
  };
};
