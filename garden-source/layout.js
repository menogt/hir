import * as T from 'three';

/**
 * Single source of truth for the Traditional Korean Spring Garden layout.
 * Enforces zero-overlap placement across:
 *  - Elongated reflecting pond centered at (0, 0) with a narrow central waist
 *  - Slender arched grey stone bridge spanning the waist at z = 0 on 1 central pier
 *  - Left & right winding pale-gravel CatmullRomCurve3 pathways (2.6-unit clear corridor)
 *  - Foreground irregular stepping stones & low wooden post-and-rope pond borders
 *  - Explicit keep-out radii (footprintRadius 3.0–5.0) for architecture, bridge landings,
 *    all 4 original discoveries, and dedicated pocket clearings for all 10 Memory Trail landmarks.
 */

export const WATER_LEVEL = -0.14;
/** Which way the waterfall cliff faces: its front is at (sin, cos) of this angle. */
export const WATERFALL_TURN = -0.76;
export const PATH_CORRIDOR_WIDTH = 2.6;
export const PATH_HALF_WIDTH = PATH_CORRIDOR_WIDTH * 0.5; // 1.30 units clear half-width

export const WORLD_BOUNDS = {
  minX: -72.0,
  maxX: 160.0,
  minZ: -92.0,
  maxZ: 144.0
};

/**
 * Full-Scale Historical Joseon Dynasty Royal Palace Complex (Gyeongbokgung + Changdeokgung Huwon).
 * Spans z in [26.2, 140] & x in [-66, +66] — 100% south/flanking of the restored Huwon Secret Garden.
 */
export const PALACE_LAYOUT = {
  // Zone 1: Gwanghwamun Grand Fortress Gate, Gungseong Battlements, Corner Watchtowers & Haetae Plaza
  fortress: {
    wallZ: 126.0,
    westX: -65.0,
    eastX: 65.0,
    gateHalfX: 11.0,
    gateHalfZ: 3.6,
    centerArchHalfW: 2.25,
    sideArchX: 6.4,
    sideArchHalfW: 1.45,
    haetaeX: 4.9,
    haetaeZ: 131.6
  },
  // Zone 2: Outer Forecourt, Heungnyemun Gate, Geumcheon Royal Canal & Yeongjegyo Carved Stone Bridge
  heungnyemun: {
    x: 0.0,
    z: 112.0,
    halfX: 7.4,
    halfZ: 2.6
  },
  geumcheon: {
    z: 96.0,
    halfW: 3.3,
    minX: -63.0,
    maxX: 63.0,
    bridgeHalfX: 3.85,
    bridgeHalfZ: 4.5,
    bridgeArchRise: 0.78
  },
  // Zone 3: Geunjeongmun Gate, Enlarged Jojeong Royal Courtyard & Monumental Geunjeongjeon Throne Hall
  geunjeongmun: {
    x: 0.0,
    z: 78.0,
    halfX: 7.2,
    halfZ: 2.5
  },
  courtyard: {
    minX: -28.0,
    maxX: 28.0,
    minZ: 26.2,
    maxZ: 78.0,
    eodoHalfW: 2.85
  },
  mainGate: {
    x: 0.0,
    z: 126.0,
    halfX: 11.0,
    halfZ: 3.6,
    archHalfW: 2.25,
    sideArchX: 6.4,
    sideArchHalfW: 1.45
  },
  woldae: {
    x: 0.0,
    z: 42.0,
    lowerHalfX: 14.2,
    lowerHalfZ: 9.0,
    upperHalfX: 11.2,
    upperHalfZ: 6.7,
    lowerY: 0.72,
    upperY: 1.44,
    stairHalfW: 3.8
  },
  throneHall: {
    x: 0.0,
    z: 41.8,
    halfX: 9.4,
    halfZ: 5.4,
    floorY: 1.56,
    doorHalfW: 2.35
  },
  huwonGate: {
    x: 0.0,
    z: 26.2,
    halfX: 3.5,
    openingHalfX: 2.15,
    eastGateX: 44.0,
    westGateX: -36.0
  },
  haenggak: {
    westX: -28.0,
    eastX: 28.0,
    zStart: 26.8,
    zEnd: 77.5,
    outerZStart: 78.5,
    outerZEnd: 111.5,
    southZ: 78.0,
    southGapHalfX: 7.2,
    sideArchZ: 54.0,
    sideArchHalfZ: 2.8,
    corridorHalfW: 1.85,
    deckY: 0.36,
    bayLen: 4.2
  },
  // Zone 4A (West Wing): Gyeonghoeru 2-Story Floating Royal Water Banquet Pavilion
  gyeonghoeru: {
    pondCx: -47.5,
    pondCz: 53.0,
    pondHalfX: 15.8,
    pondHalfZ: 18.8,
    hallCx: -48.0,
    hallCz: 53.0,
    hallHalfX: 7.4,
    hallHalfZ: 9.6,
    floor1Y: 0.56,
    floor2Y: 4.15,
    bridgeZs: [47.2, 53.0, 58.8],
    bridgeX0: -40.6,
    bridgeX1: -31.0,
    bridgeHalfW: 1.35,
    stairX0: -46.2,
    stairX1: -41.4,
    stairZ: 60.2,
    stairHalfZ: 1.05
  },
  // Zone 4B (East Wing): Donggung Crown Prince Residence & Amisan Terraced Flower Chimneys
  donggung: {
    minX: 30.0,
    maxX: 63.0,
    minZ: 26.2,
    maxZ: 78.0,
    hallX: 46.5,
    hallZ: 54.5,
    hallHalfX: 6.2,
    hallHalfZ: 4.0,
    hallFloorY: 0.72,
    amisanX: 46.5,
    amisanZ: 40.5,
    amisanHalfX: 9.5,
    amisanHalfZ: 4.2
  },
  // Interactive Royal Ceremonial Drum (Sinmungo) beside Heungnyemun / Forecourt
  royalDrum: {
    x: -7.2,
    z: 108.5
  }
};

export const SWAN_LAKE = {
  cx: 38.5,
  cz: -2.5,
  rx: 15.5,
  rz: 17.0,
  // 10x Expanded Grand Archipelago bounds (multiple scenic channels, bridges & waterfall cove)
  archCx: 84.0,
  archCz: -28.0,
  archHalfX: 68.0,
  archHalfZ: 56.0,
  islandX: 39.0,
  islandZ: -3.5,
  islandR: 4.6,
  islands: [
    { id: 'moon-island', name: 'Moon Island', x: 39.0, z: -3.5, r: 4.6, height: 0.84, walkable: true },
    { id: 'blossom-islet', name: 'Blossom Islet', x: 68.0, z: -10.5, r: 8.4, height: 1.25, walkable: false },
    { id: 'starlight-isle', name: 'Starlight Pavilion Isle', x: 98.0, z: -15.0, r: 7.8, height: 1.18, walkable: false },
    { id: 'wishing-rock', name: 'Wishing Lantern Rock', x: 58.0, z: -52.0, r: 5.8, height: 1.42, walkable: false },
    { id: 'waterfall-bluff', name: 'Emerald Waterfall Bluff', x: 126.0, z: -52.0, r: 9.6, height: 1.15, walkable: false },
    { id: 'koi-sandbar', name: 'Koi Lagoon Sandbar', x: 84.0, z: 7.5, r: 5.0, height: 0.78, walkable: false }
  ],
  // Boat-navigable Stone Arch Water-Gate Bridge & Crescent Moon Water-Arch (piers collide; wide center arch is open water!)
  waterBridge: { cx: 73.0, cz: -29.5, spanHalfX: 7.6, pierR: 1.85 },
  moonArch: { cx: 52.5, cz: -39.5, spanHalfX: 6.4, pierR: 1.45 },
  // Moon Island mooring (west shore, facing the Pier) where the Swan Boat parks when called to the island
  islandDockX: 32.0,
  islandDockZ: -3.5,
  islandDockYaw: 0.0,
  pierX0: 19.2,
  pierX1: 24.8,
  pierZ: -1.2,
  pierHalfW: 1.25,
  pierY: 0.28,
  dockBoatX: 27.4,
  dockBoatZ: -1.2,
  dockBoatYaw: 0.28
};

/**
 * Moon Island campfire clearing + boat bells. Fire pit sits a little east of the island centre,
 * two log benches face it from the east, a firewood pile to the south, and the west shore is
 * kept clear as the boat landing where the island bell hangs.
 */
export const MOON_CAMPFIRE = {
  x: 39.3,
  z: -3.5,
  pitRadius: 0.62,
  clearingRadius: 2.45,
  woodX: 38.75,
  woodZ: -1.95,
  landingX: 35.6,
  landingZ: -3.5,
  landingRadius: 1.1
};

/** Winter Festival: big decorated tree in the east meadow, on the walk from the garden to the lake. */
export const XMAS_TREE = { x: 19.9, z: 8.9, plazaRadius: 3.0, trunkCollider: 1.75 };

/** Lit fir trees (h = height, r = solid radius) that stand only in the Winter mood. */
export const WINTER_FIRS = [
  // Garden
  { x: 5.6, z: 23.9, h: 5.2, r: 0.7 },
  { x: -6.6, z: 22.6, h: 4.4, r: 0.7 },
  { x: -15.6, z: -6.8, h: 5.6, r: 0.6 },
  { x: 15.5, z: 19.5, h: 5, r: 0.7 },
  // Palace: outer plaza, forecourt and royal courtyard, in pairs along the axis
  { x: -9.6, z: 133.4, h: 5.4, r: 1.2 },
  { x: 9.6, z: 133.4, h: 5.4, r: 1.2 },
  { x: -3.1, z: 134.3, h: 1.5, r: 0.35 },
  { x: 3.1, z: 134.3, h: 1.5, r: 0.35 },
  { x: -12.5, z: 104.6, h: 4.6, r: 1.0 },
  { x: 12.5, z: 104.6, h: 4.6, r: 1.0 },
  { x: -12.5, z: 86.4, h: 4.6, r: 1.0 },
  { x: 12.5, z: 86.4, h: 4.6, r: 1.0 },
  { x: -14.5, z: 65.0, h: 7.4, r: 1.6 },
  { x: 14.5, z: 65.0, h: 7.4, r: 1.6 }
];
export const BOAT_BELLS = {
  pier: { x: 23.7, z: -0.12, yaw: 0, label: 'Pier' },
  island: { x: 35.45, z: -4.55, yaw: Math.PI * 0.5, label: 'Moon Island' }
};

/** Fishing deck on the lake's west bank, south of the pier. People stand near its outer end and cast east. */
export const FISHING_DECK = { x0: 21.7, x1: 25.3, z: -7.0, halfW: 0.95, y: 0.24, standX: 24.55 };

export const BRIDGE_CONFIG = {
  z: 0.0,
  spanHalfX: 3.85,      // Bridge deck spans x in [-3.85, +3.85]
  deckHalfWidth: 0.84,  // Walkable stone deck width = 1.68 units
  archRise: 0.66,       // Gentle arch crown height above deck ends
  endHeight: 0.06,      // Landing elevation smoothly matching bank terrain
  pierRadius: 0.42      // Single central stone pier at (0, 0)
};

export const HERO_SITES = {
  spawn: { x: 0.0, z: 138.2, yaw: 0.0 },
  gardenEntrance: { x: -5.2, z: 16.6, yaw: -0.24 },
  palaceGate: { x: 0.0, z: 138.2, yaw: 0.0 },
  yeongjegyo: { x: 0.0, z: 103.5, yaw: 0.0 },
  throneHall: { x: 0.0, z: 41.8, rotY: 0.0, footprintRadius: 11.5 },
  gyeonghoeru: { x: -48.0, z: 53.0, yaw: 0.35 },
  donggung: { x: 46.5, z: 59.8, yaw: 0.0 },
  teaHouse: { x: -10.3, z: -8.4, rotY: 0.28, footprintRadius: 4.5 },
  jeongja: { x: 8.2, z: -6.3, rotY: -0.26, footprintRadius: 3.8 },
  bridgeWest: { x: -4.8, z: 0.0, footprintRadius: 3.0 },
  bridgeEast: { x: 4.8, z: 0.0, footprintRadius: 3.0 },
  swanPier: { x: 22.3, z: -1.2, footprintRadius: 2.65 },
  moonIsland: { x: 39.0, z: -3.5, footprintRadius: 5.0 },
  balloonPad: { x: -20.2, z: 15.2, footprintRadius: 4.0 },
  blossomGrove: { x: 0.0, z: -22.2, footprintRadius: 4.5 },
  shySpirit: { x: 7.8, z: -13.5, footprintRadius: 3.0 }
};

/**
 * Coordinates for all 4 Original Discoveries and 10 Memory Trail pocket clearings.
 * Imported by memories.js so layout.js remains the sole coordinate authority.
 */
export const STATION_LAYOUT = {
  'discovery-01': { x: -5.2, z: 16.6, footprintRadius: 3.2, kind: 'discovery', label: 'Lantern Gate' },
  'discovery-02': { x: 0.6, z: 13.6, footprintRadius: 3.0, kind: 'discovery', label: 'Firefly Pond' },
  'discovery-03': { x: 7.8, z: -13.5, footprintRadius: 3.0, kind: 'discovery', label: 'Shy Spirit' },
  'discovery-04': { x: 0.0, z: -22.2, footprintRadius: 4.5, kind: 'discovery', label: 'Blossom Grove' },

  'memory-01': { x: -12.2, z: 13.0, footprintRadius: 3.0, kind: 'memory', label: '01 Headband' },
  'memory-02': { x: -13.8, z: 6.4, footprintRadius: 3.0, kind: 'memory', label: '02 First Photo' },
  'memory-03': { x: -15.0, z: 0.4, footprintRadius: 3.0, kind: 'memory', label: '03 First Text' },
  'memory-04': { x: -21.6, z: -8.8, footprintRadius: 3.0, kind: 'memory', label: '04 Little Book' },
  'memory-05': { x: -19.6, z: -17.2, footprintRadius: 3.0, kind: 'memory', label: '05 Cupcake' },
  'memory-06': { x: -9.4, z: -20.2, footprintRadius: 3.0, kind: 'memory', label: '06 Night Talk' },
  'memory-07': { x: 9.6, z: -19.8, footprintRadius: 3.0, kind: 'memory', label: '07 Choir Organ' },
  'memory-08': { x: 16.8, z: -12.8, footprintRadius: 3.0, kind: 'memory', label: '08 Movies' },
  'memory-09': { x: 17.8, z: -5.6, footprintRadius: 3.0, kind: 'memory', label: '09 After Class' },
  'memory-10': { x: 13.8, z: 3.8, footprintRadius: 3.0, kind: 'memory', label: '10 Afternoon' },
  'memory-11': { x: 13.2, z: 10.6, footprintRadius: 3.0, kind: 'memory', label: '11 Childhood Self' },
  'memory-12': { x: 7.6, z: 16.2, footprintRadius: 3.0, kind: 'memory', label: '12 When She Noticed' },
  'memory-13': { x: 1.4, z: 20.2, footprintRadius: 3.2, kind: 'memory', label: '13 Little Secret' },
  // Expanded North-West Blossom Promenade — 7 New Personal Memory Landmarks
  'memory-14': { x: -17.5, z: -34.0, footprintRadius: 3.0, kind: 'memory', label: '14 Dec 17 Bench' },
  'memory-15': { x: -10.8, z: -33.2, footprintRadius: 3.0, kind: 'memory', label: '15 Piano Hands' },
  'memory-16': { x: -34.8, z: -22.5, footprintRadius: 3.0, kind: 'memory', label: '16 5:07 Purple Bus' },
  'memory-17': { x: -32.8, z: -33.8, footprintRadius: 3.0, kind: 'memory', label: '17 Red Panda Corner' },
  'memory-18': { x: 0.2, z: -33.5, footprintRadius: 3.0, kind: 'memory', label: '18 48% Unlocked' },
  'memory-19': { x: 11.4, z: -33.2, footprintRadius: 3.0, kind: 'memory', label: '19 Dec 10 Extra Time' },
  // Places for activities (src/places.js)
  'photo-stand': { x: 0.5, z: -14.0, footprintRadius: 2.0, kind: 'spot', label: 'Photo stand' },
  cafe: { x: 19.4, z: -28.6, footprintRadius: 3.0, kind: 'spot', label: 'Café kitchen' },
  'garden-plot': { x: 18.6, z: -21.6, footprintRadius: 3.2, kind: 'spot', label: 'Garden plot' },
  'yut-mat': { x: -12.6, z: 20.2, footprintRadius: 2.8, kind: 'spot', label: 'Yutnori mat' },
  'fishing-deck': { x: 22.4, z: -7.0, footprintRadius: 1.6, kind: 'spot', label: 'Fishing deck' }
};

/** How the yutnori mat lies: its seats are at the two ends. */
export const YUT_TURN = 0.35;

export const KEEP_OUT_ZONES = [
  { id: 'tea-house', x: HERO_SITES.teaHouse.x, z: HERO_SITES.teaHouse.z, footprintRadius: HERO_SITES.teaHouse.footprintRadius, kind: 'architecture', label: 'Tea House' },
  { id: 'jeongja', x: HERO_SITES.jeongja.x, z: HERO_SITES.jeongja.z, footprintRadius: HERO_SITES.jeongja.footprintRadius, kind: 'architecture', label: 'Jeongja Pavilion' },
  { id: 'swan-pier', x: HERO_SITES.swanPier.x, z: HERO_SITES.swanPier.z, footprintRadius: HERO_SITES.swanPier.footprintRadius, kind: 'pier', label: 'Moonlight Pier' },
  { id: 'moon-island', x: HERO_SITES.moonIsland.x, z: HERO_SITES.moonIsland.z, footprintRadius: HERO_SITES.moonIsland.footprintRadius, kind: 'island', label: 'Moon Island' },
  // Nested inside Moon Island (parent): keeps island boulders, shrubs & trees out of the campfire ring and boat landing
  { id: 'moon-campfire', x: MOON_CAMPFIRE.x, z: MOON_CAMPFIRE.z, footprintRadius: MOON_CAMPFIRE.clearingRadius, kind: 'campfire', parent: 'moon-island', label: 'Moon Island Campfire' },
  { id: 'moon-landing', x: MOON_CAMPFIRE.landingX, z: MOON_CAMPFIRE.landingZ, footprintRadius: MOON_CAMPFIRE.landingRadius, kind: 'landing', parent: 'moon-island', label: 'Moon Island Landing' },
  { id: 'xmas-tree', x: XMAS_TREE.x, z: XMAS_TREE.z, footprintRadius: XMAS_TREE.plazaRadius, kind: 'festival', label: 'Winter Festival Tree' },
  { id: 'balloon-pad', x: HERO_SITES.balloonPad.x, z: HERO_SITES.balloonPad.z, footprintRadius: HERO_SITES.balloonPad.footprintRadius, kind: 'balloon', label: 'Balloon Meadow' },
  { id: 'bridge-west', x: HERO_SITES.bridgeWest.x, z: HERO_SITES.bridgeWest.z, footprintRadius: HERO_SITES.bridgeWest.footprintRadius, kind: 'bridge', label: 'Bridge West' },
  { id: 'bridge-east', x: HERO_SITES.bridgeEast.x, z: HERO_SITES.bridgeEast.z, footprintRadius: HERO_SITES.bridgeEast.footprintRadius, kind: 'bridge', label: 'Bridge East' },
  { id: 'palace-throne-hall', x: PALACE_LAYOUT.woldae.x, z: PALACE_LAYOUT.woldae.z, footprintRadius: 11.2, kind: 'palace', label: 'Geunjeongjeon Throne Hall' },
  { id: 'palace-courtyard', x: 0.0, z: 62.0, footprintRadius: 7.5, kind: 'palace', label: 'Jojeong Royal Courtyard' },
  { id: 'palace-geunjeongmun', x: 0.0, z: 78.0, footprintRadius: 6.5, kind: 'palace', label: 'Geunjeongmun Inner Gate' },
  { id: 'palace-yeongjegyo', x: 0.0, z: 96.0, footprintRadius: 6.5, kind: 'palace', allowInWater: true, label: 'Yeongjegyo Canal Bridge' },
  { id: 'palace-heungnyemun', x: 0.0, z: 112.0, footprintRadius: 6.5, kind: 'palace', label: 'Heungnyemun Second Gate' },
  { id: 'palace-main-gate', x: PALACE_LAYOUT.fortress.gateHalfX * 0, z: PALACE_LAYOUT.fortress.wallZ, footprintRadius: 7.0, kind: 'palace', label: 'Gwanghwamun Fortress Gate' },
  { id: 'palace-gyeonghoeru', x: PALACE_LAYOUT.gyeonghoeru.hallCx, z: PALACE_LAYOUT.gyeonghoeru.hallCz, footprintRadius: 12.0, kind: 'palace', allowInWater: true, label: 'Gyeonghoeru Water Pavilion' },
  { id: 'palace-donggung', x: PALACE_LAYOUT.donggung.hallX, z: PALACE_LAYOUT.donggung.hallZ, footprintRadius: 9.0, kind: 'palace', label: 'Donggung Crown Prince Quarters' },
  ...Object.entries(STATION_LAYOUT).map(([id, cfg]) => ({ id, ...cfg }))
];

// ============================================================================
// PATHWAY CURVES (CatmullRomCurve3, guaranteed 2.6-unit clear corridor)
// ============================================================================
const LEFT_PATH_CONTROL_PTS = [
  new T.Vector3(-5.2, 0, 16.4),
  new T.Vector3(-8.4, 0, 12.6),
  new T.Vector3(-10.1, 0, 6.8),
  new T.Vector3(-8.6, 0, 0.2),
  new T.Vector3(-11.8, 0, -1.0),
  new T.Vector3(-16.6, 0, -3.4),
  new T.Vector3(-18.2, 0, -9.2),
  new T.Vector3(-16.6, 0, -14.6),
  new T.Vector3(-11.8, 0, -16.8),
  new T.Vector3(-6.4, 0, -17.0),
  new T.Vector3(0.0, 0, -16.8)
];

const RIGHT_PATH_CONTROL_PTS = [
  new T.Vector3(-5.2, 0, 16.4),
  new T.Vector3(0.6, 0, 13.8),
  new T.Vector3(8.2, 0, 11.4),
  new T.Vector3(9.9, 0, 4.4),
  new T.Vector3(8.6, 0, 0.0),
  new T.Vector3(12.6, 0, -2.6),
  new T.Vector3(14.2, 0, -6.2),
  new T.Vector3(12.8, 0, -12.6),
  new T.Vector3(6.8, 0, -16.6),
  new T.Vector3(0.0, 0, -16.8)
];

const BRIDGE_PATH_CONTROL_PTS = [
  new T.Vector3(-8.6, 0, 0.0),
  new T.Vector3(-3.85, 0, 0.0),
  new T.Vector3(0.0, 0, 0.0),
  new T.Vector3(3.85, 0, 0.0),
  new T.Vector3(8.6, 0, 0.0)
];

const NORTH_SPUR_CONTROL_PTS = [
  new T.Vector3(0.0, 0, -16.8),
  new T.Vector3(0.0, 0, -18.4),
  new T.Vector3(0.0, 0, -19.8)
];

const PIER_SPUR_CONTROL_PTS = [
  new T.Vector3(14.2, 0, -4.6),
  new T.Vector3(16.8, 0, -2.4),
  new T.Vector3(19.6, 0, -1.2)
];

const BALLOON_SPUR_CONTROL_PTS = [
  new T.Vector3(-8.2, 0, 14.8),
  new T.Vector3(-13.2, 0, 16.8),
  new T.Vector3(-17.0, 0, 15.6)
];

const PALACE_AXIS_CONTROL_PTS = [
  new T.Vector3(-5.2, 0, 16.4),
  new T.Vector3(-2.6, 0, 21.0),
  new T.Vector3(0.0, 0, 25.4),
  new T.Vector3(0.0, 0, 29.0)
];

// Expanded North-West Blossom Promenade looping gently past the 7 new memory clearings
const NORTH_GARDEN_LOOP_PTS = [
  new T.Vector3(-16.6, 0, -14.6),
  new T.Vector3(-25.8, 0, -18.5),
  new T.Vector3(-30.5, 0, -25.8),
  new T.Vector3(-28.4, 0, -35.8),
  new T.Vector3(-20.2, 0, -39.2),
  new T.Vector3(-10.5, 0, -38.4),
  new T.Vector3(0.4, 0, -38.0),
  new T.Vector3(11.8, 0, -37.2),
  new T.Vector3(16.2, 0, -29.2),
  new T.Vector3(14.6, 0, -20.5),
  new T.Vector3(12.8, 0, -12.6)
];

export const PATH_CURVES = {
  left: new T.CatmullRomCurve3(LEFT_PATH_CONTROL_PTS, false, 'catmullrom', 0.45),
  right: new T.CatmullRomCurve3(RIGHT_PATH_CONTROL_PTS, false, 'catmullrom', 0.45),
  bridge: new T.CatmullRomCurve3(BRIDGE_PATH_CONTROL_PTS, false, 'catmullrom', 0.25),
  northSpur: new T.CatmullRomCurve3(NORTH_SPUR_CONTROL_PTS, false, 'catmullrom', 0.25),
  pierSpur: new T.CatmullRomCurve3(PIER_SPUR_CONTROL_PTS, false, 'catmullrom', 0.25),
  balloonSpur: new T.CatmullRomCurve3(BALLOON_SPUR_CONTROL_PTS, false, 'catmullrom', 0.25),
  palaceAxis: new T.CatmullRomCurve3(PALACE_AXIS_CONTROL_PTS, false, 'catmullrom', 0.35),
  northGardenLoop: new T.CatmullRomCurve3(NORTH_GARDEN_LOOP_PTS, false, 'catmullrom', 0.42)
};

// Pre-sampled dense polyline segments for fast exact point-to-path distance queries
function sampleCurveSegments(curve, divisions, halfWidth = PATH_HALF_WIDTH) {
  const pts = curve.getPoints(divisions);
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    segs.push({
      ax: pts[i].x,
      az: pts[i].z,
      bx: pts[i + 1].x,
      bz: pts[i + 1].z,
      halfWidth
    });
  }
  return { pts, segs };
}

export const PATH_SAMPLES = {
  left: sampleCurveSegments(PATH_CURVES.left, 96, PATH_HALF_WIDTH),
  right: sampleCurveSegments(PATH_CURVES.right, 96, PATH_HALF_WIDTH),
  bridge: sampleCurveSegments(PATH_CURVES.bridge, 32, 1.05),
  northSpur: sampleCurveSegments(PATH_CURVES.northSpur, 12, 1.15),
  pierSpur: sampleCurveSegments(PATH_CURVES.pierSpur, 18, 1.15),
  balloonSpur: sampleCurveSegments(PATH_CURVES.balloonSpur, 16, 1.12),
  palaceAxis: sampleCurveSegments(PATH_CURVES.palaceAxis, 24, 1.45),
  northGardenLoop: sampleCurveSegments(PATH_CURVES.northGardenLoop, 110, 1.24)
};

const ALL_PATH_SEGMENTS = [
  ...PATH_SAMPLES.left.segs,
  ...PATH_SAMPLES.right.segs,
  ...PATH_SAMPLES.bridge.segs,
  ...PATH_SAMPLES.northSpur.segs,
  ...PATH_SAMPLES.pierSpur.segs,
  ...PATH_SAMPLES.balloonSpur.segs,
  ...PATH_SAMPLES.palaceAxis.segs,
  ...PATH_SAMPLES.northGardenLoop.segs
];

function pointToSegmentDistSq(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  let t = 0;
  if (lenSq > 1e-8) {
    t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  }
  const cx = ax + abx * t;
  const cz = az + abz * t;
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz;
}

/**
 * Signed distance from any (x, z) to the nearest gravel/bridge walkway corridor edge.
 *  < 0 => inside the guaranteed 2.6-unit clear walking corridor
 *  = 0 => corridor boundary
 *  > 0 => outside corridor
 */
export function pathCorridorSignedDistance(x, z) {
  let minSigned = Infinity;
  for (let i = 0; i < ALL_PATH_SEGMENTS.length; i++) {
    const s = ALL_PATH_SEGMENTS[i];
    const d = Math.sqrt(pointToSegmentDistSq(x, z, s.ax, s.az, s.bx, s.bz)) - s.halfWidth;
    if (d < minSigned) minSigned = d;
  }
  return minSigned;
}

export function distanceToPathCenterline(x, z) {
  let minSq = Infinity;
  for (let i = 0; i < ALL_PATH_SEGMENTS.length; i++) {
    const s = ALL_PATH_SEGMENTS[i];
    const dSq = pointToSegmentDistSq(x, z, s.ax, s.az, s.bx, s.bz);
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

// ============================================================================
// ELONGATED REFLECTING POND CENTERED AT (0, 0) WITH NARROW CENTRAL WAIST
// ============================================================================
function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0.0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/**
 * Signed distance to the reflecting pond shoreline:
 *  < 0 => water interior (center at (0, 0), narrow waist at z = 0)
 *  = 0 => natural bank water line
 *  > 0 => dry garden land
 */
export function pondSignedDistance(x, z) {
  // North lobe (facing the lakeside tea house and right-bank jeongja)
  const dNorth = (Math.hypot((x + 0.15) / 4.55, (z + 6.1) / 5.25) - 1.0) * 4.7;
  // South lobe (wide calm mirror foreground pool)
  const dSouth = (Math.hypot((x - 0.25) / 5.35, (z - 5.1) / 4.95) - 1.0) * 5.0;
  // Narrow central waist spanned by the arched stone bridge
  const dWaist = (Math.hypot(x / 2.55, z / 3.35) - 1.0) * 2.75;

  const base = smin(smin(dNorth, dSouth, 1.35), dWaist, 1.15);
  // Subtle natural shoreline irregularity
  const ang = Math.atan2(z, x);
  const ripple = Math.sin(ang * 4 + 0.6) * 0.14 + Math.cos(ang * 5 - 0.4) * 0.1;
  return base + ripple;
}

export function isInPondWater(x, z, margin = 0.0) {
  return pondSignedDistance(x, z) < margin;
}

/**
 * 10x Expanded Korean Royal Moonlight Swan Lake Archipelago (Grand Wolji):
 * 4 blended scenic lake basins carved into winding navigable channels around 6 islands
 * (Moon Island, Blossom Islet, Starlight Pavilion Isle, Wishing Rock, Emerald Waterfall Bluff, Koi Sandbar).
 *  < 0 => navigable open water
 *  > 0 => dry outer bank OR island land
 */
export function lakeSignedDistance(x, z) {
  // 1. Original Moonlight Bay (keeps Pier at 24.8,-1.2 and Moon Island at 39,-3.5 intact!)
  const dWestBay = (Math.hypot((x - SWAN_LAKE.cx) / SWAN_LAKE.rx, (z - SWAN_LAKE.cz) / SWAN_LAKE.rz) - 1.0) * 15.0;
  const dSouthBay = (Math.hypot((x - 41.5) / 9.2, (z - 8.2) / 7.8) - 1.0) * 8.2;
  // 2. Central Grand Archipelago Basin (wide open water framing Blossom Islet, Starlight Isle & Koi Sandbar)
  const dGrandCentral = (Math.hypot((x - 82.0) / 40.0, (z + 16.0) / 32.0) - 1.0) * 32.0;
  // 3. Northern Wishing Star & Crescent Moon Bay (well east of memory-20 at x=18.6, z=-24.8)
  const dNorthBay = (Math.hypot((x - 66.0) / 30.0, (z + 52.0) / 23.0) - 1.0) * 23.0;
  // 4. Eastern Emerald Waterfall Gorge Cove
  const dEastGorge = (Math.hypot((x - 118.0) / 26.0, (z + 44.0) / 27.0) - 1.0) * 25.0;

  let dOuter = smin(dWestBay, dSouthBay, 3.2);
  dOuter = smin(dOuter, dGrandCentral, 8.5);
  dOuter = smin(dOuter, dNorthBay, 7.5);
  dOuter = smin(dOuter, dEastGorge, 8.0);

  const ang = Math.atan2(z + 24.0, x - 80.0);
  const wave = Math.sin(ang * 5 + 0.5) * 0.95 + Math.cos(ang * 8 - 0.3) * 0.45;
  let d = dOuter + wave;

  // Subtract all 6 archipelago islands so each island rises cleanly as dry land surrounded by channels
  for (let i = 0; i < SWAN_LAKE.islands.length; i++) {
    const isl = SWAN_LAKE.islands[i];
    const dIsl = Math.hypot(x - isl.x, z - isl.z) - isl.r;
    if (-dIsl > d) d = -dIsl;
  }
  return d;
}

export function waterSignedDistance(x, z) {
  let d = Math.min(pondSignedDistance(x, z), lakeSignedDistance(x, z));

  // Geumcheon Royal Canal Stream (Zone 2, z = 96.0, running West <-> East)
  const gc = PALACE_LAYOUT.geumcheon;
  if (x >= gc.minX - 4 && x <= gc.maxX + 4 && Math.abs(z - gc.z) < gc.halfW + 6) {
    const dx = Math.max(gc.minX - x, 0, x - gc.maxX);
    const dz = Math.abs(z - gc.z) - gc.halfW;
    const dCanal = dx > 0 ? Math.hypot(dx, Math.max(0, dz)) : dz;
    if (dCanal < d) d = dCanal;
  }

  // Gyeonghoeru Square Royal Lotus Lake (Zone 4A West Wing)
  const gh = PALACE_LAYOUT.gyeonghoeru;
  const gDx = Math.abs(x - gh.pondCx) - gh.pondHalfX;
  const gDz = Math.abs(z - gh.pondCz) - gh.pondHalfZ;
  const dGh = Math.max(gDx, gDz) < 0 ? Math.max(gDx, gDz) : Math.hypot(Math.max(0, gDx), Math.max(0, gDz));
  if (dGh < d) d = dGh;

  return d;
}

export function isOnYeongjegyo(x, z, padX = 0.0, padZ = 0.0) {
  const gc = PALACE_LAYOUT.geumcheon;
  return Math.abs(x) <= gc.bridgeHalfX + padX && Math.abs(z - gc.z) <= gc.bridgeHalfZ + padZ;
}

export function getYeongjegyoHeight(z) {
  const gc = PALACE_LAYOUT.geumcheon;
  const u = T.MathUtils.clamp((z - (gc.z - gc.bridgeHalfZ)) / (gc.bridgeHalfZ * 2), 0, 1);
  return 0.08 + Math.pow(Math.sin(u * Math.PI), 1.15) * gc.bridgeArchRise;
}

export function isOnGyeonghoeruWalkable(x, z) {
  const gh = PALACE_LAYOUT.gyeonghoeru;
  // Pavilion island deck (1st & 2nd floor footprint)
  if (Math.abs(x - gh.hallCx) <= gh.hallHalfX + 0.4 && Math.abs(z - gh.hallCz) <= gh.hallHalfZ + 0.4) {
    return true;
  }
  // 3 Stone Bridges connecting East shore (-31) to Pavilion (-40.6)
  if (x >= gh.bridgeX0 - 0.5 && x <= gh.bridgeX1 + 0.5) {
    for (let i = 0; i < gh.bridgeZs.length; i++) {
      if (Math.abs(z - gh.bridgeZs[i]) <= gh.bridgeHalfW) return true;
    }
  }
  return false;
}

export function isOnSwanPier(x, z, padX = 0.0, padZ = 0.0) {
  return (
    x >= SWAN_LAKE.pierX0 - padX &&
    x <= SWAN_LAKE.pierX1 + padX &&
    Math.abs(z - SWAN_LAKE.pierZ) <= SWAN_LAKE.pierHalfW + padZ
  );
}

export function isOnFishingDeck(x, z, pad = 0.0) {
  const d = FISHING_DECK;
  return x >= d.x0 - pad && x <= d.x1 + pad && Math.abs(z - d.z) <= d.halfW + pad;
}

export function isSwanBoatWaterValid(x, z) {
  if (lakeSignedDistance(x, z) >= -1.42) return false;
  if (isOnSwanPier(x, z, 1.35, 1.35) || isOnFishingDeck(x, z, 1.35)) return false;
  // Keep boat hull clear of the Stone Arch Water-Gate Bridge piers (wide 12m center span stays navigable!)
  const wb = SWAN_LAKE.waterBridge;
  if (
    Math.hypot(x - (wb.cx - wb.spanHalfX), z - wb.cz) < wb.pierR + 1.15 ||
    Math.hypot(x - (wb.cx + wb.spanHalfX), z - wb.cz) < wb.pierR + 1.15
  ) {
    return false;
  }
  // Keep boat hull clear of the Crescent Moon Water-Arch stone pillars (wide center opening stays navigable!)
  const ma = SWAN_LAKE.moonArch;
  if (
    Math.hypot(x - (ma.cx - ma.spanHalfX), z - ma.cz) < ma.pierR + 1.05 ||
    Math.hypot(x - (ma.cx + ma.spanHalfX), z - ma.cz) < ma.pierR + 1.05
  ) {
    return false;
  }
  return true;
}

// ============================================================================
// WALKABLE ARCHED STONE BRIDGE & CONTINUOUS TERRAIN HEIGHT
// ============================================================================
export function isOnBridge(x, z, padX = 0.0, padZ = 0.0) {
  return (
    Math.abs(x) <= BRIDGE_CONFIG.spanHalfX + padX &&
    Math.abs(z - BRIDGE_CONFIG.z) <= BRIDGE_CONFIG.deckHalfWidth + padZ
  );
}

/**
 * Smooth arch deck height along the bridge x-axis (x in [-spanHalfX, +spanHalfX]).
 * Uses sin^1.15 for a graceful slender Korean stone arch profile matching the photo.
 */
export function getBridgeDeckHeight(x) {
  const u = T.MathUtils.clamp((x + BRIDGE_CONFIG.spanHalfX) / (BRIDGE_CONFIG.spanHalfX * 2), 0, 1);
  const arch = Math.pow(Math.sin(u * Math.PI), 1.15);
  return BRIDGE_CONFIG.endHeight + arch * BRIDGE_CONFIG.archRise;
}

/**
 * Raw ground elevation (without the elevated bridge deck).
 * Pond & Swan Lake basins dip smoothly to -0.72 below water level; Moon Island rises warmly in the lake center.
 */
export function getGroundHeight(x, z) {
  // Rise all 6 Swan Lake Archipelago islands smoothly out of the lake basin
  for (let i = 0; i < SWAN_LAKE.islands.length; i++) {
    const isl = SWAN_LAKE.islands[i];
    const dIsl = Math.hypot(x - isl.x, z - isl.z) - isl.r;
    if (dIsl < 1.35) {
      const islT = 1 - T.MathUtils.smoothstep(dIsl, -2.0, 1.35);
      // Tall dramatic basalt waterfall bluff rises steeper toward its peak
      const shaped = isl.height > 2.5 ? Math.pow(islT, 1.25) : islT;
      return T.MathUtils.lerp(-0.70, isl.height, shaped);
    }
  }

  const dWater = waterSignedDistance(x, z);
  if (dWater < 0.95) {
    const bankT = T.MathUtils.smoothstep(dWater, -2.2, 0.95);
    return T.MathUtils.lerp(-0.72, 0.06, bankT);
  }

  // Keep pathways, bridge approaches, tea house, jeongja, pier & memory pockets gently leveled
  const dPath = Math.max(0, pathCorridorSignedDistance(x, z));
  let flatMask = T.MathUtils.smoothstep(dPath, 0.35, 3.8);

  for (let i = 0; i < KEEP_OUT_ZONES.length; i++) {
    const zInfo = KEEP_OUT_ZONES[i];
    const dist = Math.hypot(x - zInfo.x, z - zInfo.z);
    const zoneMask = T.MathUtils.smoothstep(dist, zInfo.footprintRadius * 0.72, zInfo.footprintRadius + 2.8);
    if (zoneMask < flatMask) flatMask = zoneMask;
  }

  const waterShoreFlat = T.MathUtils.smoothstep(dWater, 0.95, 3.6);
  flatMask *= waterShoreFlat;

  // Level the entire 5-Zone Grand Joseon Royal Palace plateau (z in [24.0, 141.0], x in [-66.5, 65.5]) cleanly at y = 0.06
  const inPalaceX = Math.max(0, Math.abs(x) - 65.5);
  const inPalaceZ = z < 24.5 ? 24.5 - z : z > 140.5 ? z - 140.5 : 0;
  const palaceDist = Math.hypot(inPalaceX, inPalaceZ);
  const palaceMask = T.MathUtils.smoothstep(palaceDist, 0.0, 5.0);
  flatMask *= palaceMask;

  // Soft natural garden undulations in outer lawn / tree hills
  const gentle =
    Math.sin(x * 0.14 + 0.5) * Math.cos(z * 0.12 - 0.3) * 0.42 +
    Math.sin((x + z) * 0.08) * 0.24;

  // Distant soft perimeter berms outside the Expanded Secret Garden, 10x Swan Lake, and Grand Royal Palace
  const edgeXLeft = Math.max(0, -68.0 - x);
  const edgeXRight = Math.max(0, x - 152.0);
  const edgeX = edgeXLeft + edgeXRight;
  const edgeNorth = Math.max(0, -82.0 - z);
  const edgeSouth = Math.max(0, z - 140.5);
  const perimeterRise = Math.min(
    2.4,
    (edgeX * edgeX * 0.012 + edgeNorth * edgeNorth * 0.014 + edgeSouth * edgeSouth * 0.01) * palaceMask
  );

  return Math.max(0.04, 0.06 + gentle * flatMask + perimeterRise);
}

export function worldToBuildingLocal(x, z, site) {
  const dx = x - site.x;
  const dz = z - site.z;
  const c = Math.cos(site.rotY || 0);
  const s = Math.sin(site.rotY || 0);
  return {
    lx: dx * c - dz * s,
    lz: dx * s + dz * c
  };
}

export function buildingLocalToWorld(lx, lz, site) {
  const c = Math.cos(site.rotY || 0);
  const s = Math.sin(site.rotY || 0);
  return {
    x: site.x + lx * c + lz * s,
    z: site.z - lx * s + lz * c
  };
}

export function isInsideTeaHouse(x, z) {
  const { lx, lz } = worldToBuildingLocal(x, z, HERO_SITES.teaHouse);
  return lx >= -2.95 && lx <= 2.45 && Math.abs(lz) <= 2.25;
}

export function isInsideThroneHall(x, z) {
  const th = PALACE_LAYOUT.throneHall;
  return Math.abs(x - th.x) <= th.halfX - 0.35 && Math.abs(z - th.z) <= th.halfZ - 0.35;
}

export function isInPalaceCourtyard(x, z) {
  return x >= -66.5 && x <= 66.5 && z >= 25.0 && z <= 141.5;
}

export function isInHaenggakCorridor(x, z) {
  const hg = PALACE_LAYOUT.haenggak;
  const onWest = Math.abs(x - hg.westX) <= hg.corridorHalfW && z >= hg.zStart && z <= hg.outerZEnd;
  const onEast = Math.abs(x - hg.eastX) <= hg.corridorHalfW && z >= hg.zStart && z <= hg.outerZEnd;
  const onSouth = Math.abs(z - hg.southZ) <= hg.corridorHalfW && Math.abs(x) >= hg.southGapHalfX && Math.abs(x) <= hg.eastX;
  return onWest || onEast || onSouth;
}

export function isInsideDonggungHall(x, z) {
  const dg = PALACE_LAYOUT.donggung;
  return Math.abs(x - dg.hallX) <= dg.hallHalfX - 0.3 && Math.abs(z - dg.hallZ) <= dg.hallHalfZ - 0.3;
}

export function isOnGyeonghoeruUpperDeck(x, z) {
  const gh = PALACE_LAYOUT.gyeonghoeru;
  // Upper floor deck spans the entire pavilion except the open stair well at the southeast bay
  return (
    Math.abs(x - gh.hallCx) <= gh.hallHalfX - 0.2 &&
    Math.abs(z - gh.hallCz) <= gh.hallHalfZ - 0.2 &&
    z < gh.stairZ - gh.stairHalfZ
  );
}

export function getCozySeats() {
  const th = HERO_SITES.teaHouse;
  const jj = HERO_SITES.jeongja;
  const thN = buildingLocalToWorld(-0.30, -1.12, th);
  const thNFace = buildingLocalToWorld(-0.30, 0.25, th);
  const thS = buildingLocalToWorld(-0.30, 1.12, th);
  const thSFace = buildingLocalToWorld(-0.30, -0.25, th);
  const jjN = buildingLocalToWorld(1.06, -0.56, jj);
  const jjNFace = buildingLocalToWorld(-0.5, -0.56, jj);
  const jjS = buildingLocalToWorld(1.06, 0.56, jj);
  const jjSFace = buildingLocalToWorld(-0.5, 0.56, jj);

  const cf = MOON_CAMPFIRE;
  const campSeat = (id, ang) => ({
    id,
    x: cf.x + Math.cos(ang) * 1.72,
    z: cf.z + Math.sin(ang) * 1.72,
    yOffset: 0.28,
    sitStyle: 'chair',
    faceX: cf.x,
    faceZ: cf.z,
    label: 'Sit on the log by the campfire',
    place: 'Moon Island Campfire'
  });

  const ym = STATION_LAYOUT['yut-mat'];
  const yutSeat = (id, s) => ({
    id,
    x: ym.x + s * Math.cos(YUT_TURN) * 0.98,
    z: ym.z - s * Math.sin(YUT_TURN) * 0.98,
    yOffset: 0.11,
    radius: 1.1,
    faceX: ym.x,
    faceZ: ym.z,
    label: 'Sit down for a game of yutnori',
    place: 'Yutnori Mat'
  });

  return [
    yutSeat('yut-west', -1),
    yutSeat('yut-east', 1),
    campSeat('campfire-north', -0.74),
    campSeat('campfire-south', 0.74),
    {
      id: 'teahouse-north',
      ...thN,
      yOffset: 0.07,
      faceX: thNFace.x,
      faceZ: thNFace.z,
      label: 'Sit at the Tea Table',
      place: 'Tea House Interior'
    },
    {
      id: 'teahouse-south',
      ...thS,
      yOffset: 0.07,
      faceX: thSFace.x,
      faceZ: thSFace.z,
      label: 'Sit at the Tea Table',
      place: 'Tea House Interior'
    },
    {
      id: 'jeongja-north',
      ...jjN,
      yOffset: 0.30,
      sitStyle: 'chair',
      faceX: jjNFace.x,
      faceZ: jjNFace.z,
      label: 'Sit in the Jeongja Pavilion',
      place: 'Jeongja Pavilion'
    },
    {
      id: 'jeongja-south',
      ...jjS,
      yOffset: 0.30,
      sitStyle: 'chair',
      faceX: jjSFace.x,
      faceZ: jjSFace.z,
      label: 'Sit in the Jeongja Pavilion',
      place: 'Jeongja Pavilion'
    },
    {
      id: 'throne-left',
      x: PALACE_LAYOUT.throneHall.x - 1.02,
      z: PALACE_LAYOUT.throneHall.z - 0.92,
      yOffset: 0.44,
      sitStyle: 'throne-left',
      radius: 2.65,
      faceX: PALACE_LAYOUT.throneHall.x - 1.02,
      faceZ: PALACE_LAYOUT.throneHall.z + 5.5,
      label: 'Sit on the Royal Throne',
      place: 'Geunjeongjeon Throne Hall'
    },
    {
      id: 'throne-right',
      x: PALACE_LAYOUT.throneHall.x + 1.02,
      z: PALACE_LAYOUT.throneHall.z - 0.92,
      yOffset: 0.44,
      sitStyle: 'throne-right',
      radius: 2.65,
      faceX: PALACE_LAYOUT.throneHall.x + 1.02,
      faceZ: PALACE_LAYOUT.throneHall.z + 5.5,
      label: 'Sit on the Royal Throne',
      place: 'Geunjeongjeon Throne Hall'
    },
    {
      id: 'gyeonghoeru-north',
      x: PALACE_LAYOUT.gyeonghoeru.hallCx + 3.2,
      z: PALACE_LAYOUT.gyeonghoeru.hallCz - 2.2,
      yOffset: 0.14,
      faceX: PALACE_LAYOUT.gyeonghoeru.hallCx + 12.0,
      faceZ: PALACE_LAYOUT.gyeonghoeru.hallCz - 2.2,
      label: 'Sit on Gyeonghoeru Upper Balcony',
      place: 'Gyeonghoeru Water Pavilion'
    },
    {
      id: 'gyeonghoeru-south',
      x: PALACE_LAYOUT.gyeonghoeru.hallCx + 3.2,
      z: PALACE_LAYOUT.gyeonghoeru.hallCz + 1.4,
      yOffset: 0.14,
      faceX: PALACE_LAYOUT.gyeonghoeru.hallCx + 12.0,
      faceZ: PALACE_LAYOUT.gyeonghoeru.hallCz + 1.4,
      label: 'Sit on Gyeonghoeru Upper Balcony',
      place: 'Gyeonghoeru Water Pavilion'
    },
    {
      id: 'donggung-west',
      x: PALACE_LAYOUT.donggung.hallX - 1.15,
      z: PALACE_LAYOUT.donggung.hallZ - 0.6,
      yOffset: 0.14,
      faceX: PALACE_LAYOUT.donggung.hallX - 1.15,
      faceZ: PALACE_LAYOUT.donggung.hallZ + 4.0,
      label: 'Sit in Crown Prince Study',
      place: 'Donggung Royal Residence'
    },
    {
      id: 'donggung-east',
      x: PALACE_LAYOUT.donggung.hallX + 1.15,
      z: PALACE_LAYOUT.donggung.hallZ - 0.6,
      yOffset: 0.14,
      faceX: PALACE_LAYOUT.donggung.hallX + 1.15,
      faceZ: PALACE_LAYOUT.donggung.hallZ + 4.0,
      label: 'Sit in Crown Prince Study',
      place: 'Donggung Royal Residence'
    }
  ];
}

export function getBuildingDeckHeight(x, z, groundY, currentY = null) {
  let h = groundY;

  // Expanded Tea House raised wooden veranda, interior room floor & front granite steps
  const th = HERO_SITES.teaHouse;
  const thLocal = worldToBuildingLocal(x, z, th);
  const thBase = getGroundHeight(th.x, th.z);
  const thFloor = thBase + 0.785;
  if (thLocal.lx >= -3.35 && thLocal.lx <= 3.35 && Math.abs(thLocal.lz) <= 2.75) {
    h = Math.max(h, thFloor);
  } else if (thLocal.lx > 3.35 && thLocal.lx <= 4.45 && Math.abs(thLocal.lz) <= 1.35) {
    const t = 1 - T.MathUtils.smoothstep(thLocal.lx, 3.35, 4.45);
    h = Math.max(h, T.MathUtils.lerp(groundY, thFloor, t));
  }

  // Wooden Swan Boat Boathouse Pier on western edge of Moonlight Swan Lake
  if (isOnSwanPier(x, z, 0.25, 0.08)) {
    if (x < SWAN_LAKE.pierX0 + 0.45) {
      const tp = T.MathUtils.smoothstep(x, SWAN_LAKE.pierX0 - 0.25, SWAN_LAKE.pierX0 + 0.45);
      h = Math.max(h, T.MathUtils.lerp(groundY, SWAN_LAKE.pierY, tp));
    } else {
      h = Math.max(h, SWAN_LAKE.pierY);
    }
  }

  // Right-bank Jeongja Pavilion raised wood deck & west/south entrance steps
  const jj = HERO_SITES.jeongja;
  const jjLocal = worldToBuildingLocal(x, z, jj);
  const jjBase = getGroundHeight(jj.x, jj.z);
  const jjFloor = jjBase + 0.52;
  if (Math.abs(jjLocal.lx) <= 1.72 && Math.abs(jjLocal.lz) <= 1.72) {
    h = Math.max(h, jjFloor);
  } else {
    if (jjLocal.lx < -1.72 && jjLocal.lx >= -2.58 && Math.abs(jjLocal.lz) <= 1.1) {
      const tw = 1 - T.MathUtils.smoothstep(-jjLocal.lx, 1.72, 2.58);
      h = Math.max(h, T.MathUtils.lerp(groundY, jjFloor, tw));
    }
    if (jjLocal.lz > 1.72 && jjLocal.lz <= 2.58 && Math.abs(jjLocal.lx) <= 1.1) {
      const ts = 1 - T.MathUtils.smoothstep(jjLocal.lz, 1.72, 2.58);
      h = Math.max(h, T.MathUtils.lerp(groundY, jjFloor, ts));
    }
  }

  // Hot Air Balloon Meadow octagonal wooden launch pad in southwest clearing
  const bp = HERO_SITES.balloonPad;
  const bpDist = Math.hypot(x - bp.x, z - bp.z);
  const bpFloor = getGroundHeight(bp.x, bp.z) + 0.24;
  if (bpDist <= 3.15) {
    h = Math.max(h, bpFloor);
  } else if (bpDist <= 3.95 && x > bp.x + 2.3) {
    const tb = 1 - T.MathUtils.smoothstep(bpDist, 3.15, 3.95);
    h = Math.max(h, T.MathUtils.lerp(groundY, bpFloor, tb));
  }

  // Joseon Palace Courtyard Bakseok Paving & Raised Triple-Lane Royal Walkway (Eodo) — prevents shoe sinking!
  const wd = PALACE_LAYOUT.woldae;
  const hall = PALACE_LAYOUT.throneHall;
  const pBase = 0.06;
  if (isInPalaceCourtyard(x, z)) {
    h = Math.max(h, pBase + 0.024);
    const absX = Math.abs(x);
    const onEodoZ =
      (z >= 114.4 && z <= 140.1) ||
      (z >= 100.5 && z <= 109.6) ||
      (z >= 80.4 && z <= 91.5) ||
      (z >= 52.7 && z <= 75.6) ||
      (z >= 24.7 && z <= 30.9);
    if (onEodoZ) {
      if (absX <= 1.44) {
        h = Math.max(h, pBase + 0.144);
      } else if (absX <= 3.06) {
        h = Math.max(h, pBase + 0.104);
      }
    }
  } else if (pathCorridorSignedDistance(x, z) <= 0.18) {
    // Garden pale-gravel ribbons sit at +0.036 above ground
    h = Math.max(h, groundY + 0.038);
  }

  // Joseon Palace Two-Tier Granite Woldae Terrace, South & North Staircases, and Jeongjeon Throne Hall Floor
  const lowerTop = pBase + wd.lowerY;
  const upperTop = pBase + wd.upperY;
  const hallTop = pBase + hall.floorY;
  const dxW = Math.abs(x - wd.x);
  const dzW = z - wd.z;
  const absDzW = Math.abs(dzW);

  if (Math.abs(x - hall.x) <= hall.halfX && Math.abs(z - hall.z) <= hall.halfZ) {
    h = Math.max(h, hallTop);
    // Stepped Crimson Royal Dais & front access steps inside Geunjeongjeon Throne Hall (walkable, never clip through!)
    const daisWorldZ = hall.z - 1.15;
    const daisTop = hallTop + 0.38;
    if (Math.abs(x - hall.x) <= 3.25 && z >= daisWorldZ - 1.48 && z <= daisWorldZ + 1.48) {
      h = Math.max(h, daisTop);
    } else if (Math.abs(x - hall.x) <= 1.25 && z > daisWorldZ + 1.48 && z <= daisWorldZ + 2.02) {
      const td = 1 - T.MathUtils.smoothstep(z, daisWorldZ + 1.48, daisWorldZ + 2.02);
      h = Math.max(h, T.MathUtils.lerp(hallTop, daisTop, td));
    }
  } else if (dxW <= wd.upperHalfX && absDzW <= wd.upperHalfZ) {
    h = Math.max(h, upperTop);
  } else if (dxW <= wd.lowerHalfX && absDzW <= wd.lowerHalfZ) {
    // Upper stair ramp between lower terrace and upper terrace (on both South +Z and North -Z center stairs)
    if (dxW <= wd.stairHalfW && absDzW > wd.upperHalfZ && absDzW <= wd.lowerHalfZ) {
      const tu = 1 - T.MathUtils.smoothstep(absDzW, wd.upperHalfZ, wd.lowerHalfZ);
      h = Math.max(h, T.MathUtils.lerp(lowerTop, upperTop, tu));
    } else {
      h = Math.max(h, lowerTop);
    }
  } else if (dxW <= wd.stairHalfW && absDzW > wd.lowerHalfZ && absDzW <= wd.lowerHalfZ + 2.2) {
    // Lower stair ramp from courtyard Bakseok floor up onto the lower Woldae terrace
    const tl = 1 - T.MathUtils.smoothstep(absDzW, wd.lowerHalfZ, wd.lowerHalfZ + 2.2);
    h = Math.max(h, T.MathUtils.lerp(groundY, lowerTop, tl));
  }

  // Walkable Haenggak Royal Corridor raised wooden galleries (Inner + Outer Forecourt wings)
  const hg = PALACE_LAYOUT.haenggak;
  const hgFloor = pBase + hg.deckY;
  const inWestHg = Math.abs(x - hg.westX) <= hg.corridorHalfW && z >= hg.zStart && z <= hg.outerZEnd;
  const inEastHg = Math.abs(x - hg.eastX) <= hg.corridorHalfW && z >= hg.zStart && z <= hg.outerZEnd;
  const inSouthHg = Math.abs(z - hg.southZ) <= hg.corridorHalfW && Math.abs(x) >= hg.southGapHalfX && Math.abs(x) <= hg.eastX + hg.corridorHalfW;
  if (inWestHg || inEastHg || inSouthHg) {
    h = Math.max(h, hgFloor);
  } else {
    const stepWest = x > hg.westX + hg.corridorHalfW && x <= hg.westX + hg.corridorHalfW + 0.85 && z >= hg.zStart && z <= hg.outerZEnd;
    const stepEast = x < hg.eastX - hg.corridorHalfW && x >= hg.eastX - hg.corridorHalfW - 0.85 && z >= hg.zStart && z <= hg.outerZEnd;
    const stepSouth = z < hg.southZ - hg.corridorHalfW && z >= hg.southZ - hg.corridorHalfW - 0.85 && Math.abs(x) >= hg.southGapHalfX && Math.abs(x) <= hg.eastX;
    if (stepWest) {
      const tw = 1 - T.MathUtils.smoothstep(x, hg.westX + hg.corridorHalfW, hg.westX + hg.corridorHalfW + 0.85);
      h = Math.max(h, T.MathUtils.lerp(groundY, hgFloor, tw));
    } else if (stepEast) {
      const te = T.MathUtils.smoothstep(x, hg.eastX - hg.corridorHalfW - 0.85, hg.eastX - hg.corridorHalfW);
      h = Math.max(h, T.MathUtils.lerp(groundY, hgFloor, te));
    } else if (stepSouth) {
      const ts = T.MathUtils.smoothstep(z, hg.southZ - hg.corridorHalfW - 0.85, hg.southZ - hg.corridorHalfW);
      h = Math.max(h, T.MathUtils.lerp(groundY, hgFloor, ts));
    }
  }

  // Yeongjegyo Grand 3-Lane Carved Stone Arch Bridge over Geumcheon Royal Canal (Zone 2)
  if (isOnYeongjegyo(x, z, 0.15, 0.35)) {
    h = Math.max(h, getYeongjegyoHeight(z));
  }

  // Gyeonghoeru Floating Water Banquet Pavilion (Zone 4A West Wing: 3 bridges + 2nd-floor balcony + grand staircase!)
  const gh = PALACE_LAYOUT.gyeonghoeru;
  if (x >= gh.bridgeX0 - 0.5 && x <= gh.bridgeX1 + 0.85) {
    for (let i = 0; i < gh.bridgeZs.length; i++) {
      if (Math.abs(z - gh.bridgeZs[i]) <= gh.bridgeHalfW + 0.1) {
        // Granite bridge slab top sits flat at pBase + 0.40 (smoothly ramping up at East shore & West island deck!)
        if (x > gh.bridgeX1 - 0.35) {
          const te = 1 - T.MathUtils.smoothstep(x, gh.bridgeX1 - 0.35, gh.bridgeX1 + 0.85);
          h = Math.max(h, T.MathUtils.lerp(pBase + 0.025, pBase + 0.405, te));
        } else if (x < gh.bridgeX0 + 0.55) {
          const tw = 1 - T.MathUtils.smoothstep(x, gh.bridgeX0 - 0.5, gh.bridgeX0 + 0.55);
          h = Math.max(h, T.MathUtils.lerp(pBase + 0.405, pBase + gh.floor1Y, tw));
        } else {
          h = Math.max(h, pBase + 0.405);
        }
      }
    }
  }
  if (Math.abs(x - gh.hallCx) <= gh.hallHalfX + 0.4 && Math.abs(z - gh.hallCz) <= gh.hallHalfZ + 0.4) {
    const f1 = pBase + gh.floor1Y;
    const f2 = pBase + gh.floor2Y;
    // South-bay grand timber staircase rising cleanly from 1st-floor colonnade (x=-41.4) up to 2nd-floor balcony (x=-46.2)
    if (Math.abs(z - gh.stairZ) <= gh.stairHalfZ + 0.15 && x >= gh.stairX0 - 0.3 && x <= gh.stairX1 + 0.5) {
      const ts = T.MathUtils.clamp((gh.stairX1 - x) / (gh.stairX1 - gh.stairX0), 0, 1);
      h = Math.max(h, T.MathUtils.lerp(f1, f2, ts));
    } else if (
      (currentY === null || currentY >= f1 + 1.4) &&
      (z < gh.stairZ - gh.stairHalfZ + 0.25 || x <= gh.stairX0 + 0.3)
    ) {
      // Elevated 2nd-floor open-air banquet balcony deck + Hwamunseok rush mat & crimson carpet!
      let deckH = f2;
      if (Math.abs(x - (gh.hallCx + 1.8)) <= 2.95 && Math.abs(z - (gh.hallCz - 0.6)) <= 4.05) {
        deckH = f2 + 0.108;
      } else if (Math.abs(x - (gh.hallCx + 1.8)) <= 3.15 && Math.abs(z - (gh.hallCz - 0.6)) <= 4.25) {
        deckH = f2 + 0.064;
      }
      h = Math.max(h, deckH);
    } else {
      // 1st-floor monumental 24-pillar granite colonnade hall!
      h = Math.max(h, f1);
    }
  }

  // Donggung Crown Prince Residence (Zone 4B East Wing: raised Daecheongmaru wooden hall & front steps)
  const dg = PALACE_LAYOUT.donggung;
  const dgFloor = pBase + dg.hallFloorY;
  if (Math.abs(x - dg.hallX) <= dg.hallHalfX && Math.abs(z - dg.hallZ) <= dg.hallHalfZ) {
    h = Math.max(h, dgFloor);
  } else if (Math.abs(x - dg.hallX) <= 2.2 && z > dg.hallZ + dg.hallHalfZ && z <= dg.hallZ + dg.hallHalfZ + 1.4) {
    const td = 1 - T.MathUtils.smoothstep(z, dg.hallZ + dg.hallHalfZ, dg.hallZ + dg.hallHalfZ + 1.4);
    h = Math.max(h, T.MathUtils.lerp(groundY, dgFloor, td));
  }

  return h;
}

/**
 * Walkable elevation used by player, shy spirit, and camera ground-follow.
 * Seamlessly transitions onto the arched stone bridge, Tea House floor, and Jeongja deck.
 */
export function getWalkableHeight(x, z, currentY = null) {
  const groundY = getGroundHeight(x, z);
  let h = groundY;
  if (isOnBridge(x, z, 0.35, 0.12)) {
    const bridgeY = getBridgeDeckHeight(x);
    const absX = Math.abs(x);
    if (absX > BRIDGE_CONFIG.spanHalfX - 0.35) {
      const blend = 1 - T.MathUtils.smoothstep(absX, BRIDGE_CONFIG.spanHalfX - 0.35, BRIDGE_CONFIG.spanHalfX + 0.35);
      h = Math.max(h, T.MathUtils.lerp(groundY, bridgeY, blend));
    } else {
      h = Math.max(h, bridgeY);
    }
  }
  if (isOnFishingDeck(x, z, 0.1)) {
    // a short ramp up from the lawn
    h = Math.max(h, T.MathUtils.lerp(groundY, FISHING_DECK.y, T.MathUtils.smoothstep(x, FISHING_DECK.x0 - 0.1, FISHING_DECK.x0 + 0.7)));
  }
  return Math.max(h, getBuildingDeckHeight(x, z, groundY, currentY));
}

/**
 * Returns true if the player is blocked from walking to (x, z).
 * Allows smooth walking across the arched bridge while blocking open pond water & obstacles.
 */
export function isPlayerBlocked(x, z, colliders = [], ruinPhysics = null, curY = 0) {
  if (x < WORLD_BOUNDS.minX || x > WORLD_BOUNDS.maxX || z < WORLD_BOUNDS.minZ || z > WORLD_BOUNDS.maxZ) {
    return true;
  }

  // On bridge deck: allow crossing over water, keep player safely between low bridge curbs
  if (Math.abs(x) <= BRIDGE_CONFIG.spanHalfX + 0.15 && Math.abs(z - BRIDGE_CONFIG.z) <= BRIDGE_CONFIG.deckHalfWidth + 0.4) {
    if (Math.abs(z - BRIDGE_CONFIG.z) > BRIDGE_CONFIG.deckHalfWidth - 0.14 && pondSignedDistance(x, z) < 0.25) {
      return true;
    }
    if (ruinPhysics?.isBlockedByRuins?.(x, z, curY)) return true;
    return false;
  }

  // On Swan Lake Wooden Pier: allow walking smoothly out over the western shoreline
  if (isOnSwanPier(x, z, 0.05, 0.05)) {
    if (Math.abs(z - SWAN_LAKE.pierZ) > SWAN_LAKE.pierHalfW - 0.18 && lakeSignedDistance(x, z) < 0.25) {
      return true;
    }
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (ruinPhysics?.isColliderBreached?.(c)) continue;
      if (Math.hypot(x - c.x, z - c.z) < c.r + 0.28) return true;
    }
    if (ruinPhysics?.isBlockedByRuins?.(x, z, curY)) return true;
    return false;
  }

  // On the fishing deck: out over the water, up to its edge
  if (isOnFishingDeck(x, z)) {
    const d = FISHING_DECK;
    if (lakeSignedDistance(x, z) < 0.35 && (Math.abs(z - d.z) > d.halfW - 0.24 || x > d.x1 - 0.3)) return true;
    if (colliders.some((c) => !ruinPhysics?.isColliderBreached?.(c) && Math.hypot(x - c.x, z - c.z) < c.r + 0.28)) return true;
    return !!ruinPhysics?.isBlockedByRuins?.(x, z, curY);
  }

  // On Yeongjegyo Royal Canal Bridge or Gyeonghoeru Bridges/Pavilion: allow crossing safely over water
  if (isOnYeongjegyo(x, z, -0.22, 0.15) || isOnGyeonghoeruWalkable(x, z)) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (ruinPhysics?.isColliderBreached?.(c)) continue;
      if (Math.hypot(x - c.x, z - c.z) < c.r + 0.28) return true;
    }
    if (ruinPhysics?.isBlockedByRuins?.(x, z, curY)) return true;
    return false;
  }

  // Block stepping into pond, Moonlight Swan Lake, Geumcheon Canal, or Gyeonghoeru Lotus Lake off bridges/decks
  if (waterSignedDistance(x, z) < 0.35) {
    return true;
  }

  // Solid colliders (tea house walls, jeongja columns, tree trunks, large boulders — with dynamic breaches during Cataclysm!)
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (ruinPhysics?.isColliderBreached?.(c)) continue;
    if (Math.hypot(x - c.x, z - c.z) < c.r + 0.28) return true;
  }
  if (ruinPhysics?.isBlockedByRuins?.(x, z, curY)) return true;
  return false;
}

// ============================================================================
// FOREGROUND STEPPING STONES & LOW WOODEN POST-AND-ROPE POND BORDERS
// ============================================================================
export const FOREGROUND_STEPPING_STONES = [
  { x: -4.75, z: 16.45, rx: 0.52, rz: 0.38, rot: 0.22 },
  { x: -5.35, z: 15.55, rx: 0.46, rz: 0.34, rot: -0.18 },
  { x: -6.05, z: 14.75, rx: 0.56, rz: 0.40, rot: 0.34 },
  { x: -6.72, z: 13.95, rx: 0.48, rz: 0.36, rot: -0.12 },
  { x: -7.45, z: 13.12, rx: 0.54, rz: 0.38, rot: 0.26 },
  { x: -8.08, z: 12.22, rx: 0.50, rz: 0.35, rot: -0.25 },
  { x: -8.62, z: 11.30, rx: 0.52, rz: 0.38, rot: 0.14 },
  // Branch stones toward south pond overlook
  { x: -3.75, z: 15.85, rx: 0.44, rz: 0.34, rot: -0.32 },
  { x: -2.70, z: 15.25, rx: 0.48, rz: 0.35, rot: 0.18 },
  { x: -1.60, z: 14.68, rx: 0.46, rz: 0.34, rot: -0.14 }
];

/**
 * Generates low wooden post-and-rope border runs hugging the pond side of the pathways
 * (matching the foreground & left-bank borders in the reference photograph).
 * Leaves openings at the bridge landings, tea house water edge, and jeongja deck.
 */
export function getRopeFenceRuns() {
  return [
    // South-west foreground bank border (between left gravel path and south pond)
    [
      [-7.25, 11.15],
      [-7.75, 9.55],
      [-7.95, 7.85],
      [-7.80, 6.10],
      [-7.35, 4.45],
      [-6.55, 2.95]
    ],
    // South foreground pond border (curving across bottom-right of entrance view)
    [
      [-5.10, 11.75],
      [-3.35, 11.65],
      [-1.55, 11.55],
      [0.35, 11.52],
      [2.25, 11.45],
      [4.05, 11.05],
      [5.55, 10.10]
    ],
    // South-east bank border (between right gravel path and south-east pond)
    [
      [6.95, 8.75],
      [7.70, 7.05],
      [7.85, 5.20],
      [7.35, 3.45],
      [6.35, 2.05]
    ],
    // North-west shore border (gentle low rope beside left walk approaching north bend)
    [
      [-5.95, -2.15],
      [-6.25, -3.55]
    ],
    // North-east shore border (between right bridge landing and jeongja edge)
    [
      [5.85, -1.95],
      [6.35, -3.15]
    ]
  ];
}

// ============================================================================
// ZERO-OVERLAP PLACEMENT REGISTRY & VALIDATOR (canPlace)
// ============================================================================
const placedObstacles = [];

export function resetPlacedObstacles() {
  placedObstacles.length = 0;
}

export function getPlacedObstacles() {
  return placedObstacles;
}

/**
 * Enforces zero-overlap placement for every tree, shrub cushion, mossy boulder, and lantern.
 * Options:
 *  - allowBankEdge: true for mossy bank boulders/shrubs/lanterns that hug the shoreline (still outside water & path)
 *  - allowNearBridge: true for primary bridge landing stone lanterns
 *  - minPondMargin: required dry distance from shoreline (default 0.95)
 *  - minPathMargin: extra buffer outside the 2.6-unit corridor (default 0.25)
 *  - ignoreKeepOutKinds: array of zone kinds to ignore (e.g. ['bridge'] for bridge landing lanterns)
 */
export function canPlace(x, z, radius = 0.6, options = {}) {
  const {
    allowBankEdge = false,
    minPondMargin = allowBankEdge ? 0.12 : 0.95,
    minPathMargin = allowBankEdge ? 0.18 : 0.35,
    ignoreKeepOutKinds = [],
    ignoreObstacleOverlap = false
  } = options;

  // 1. World bounds check
  if (
    x < WORLD_BOUNDS.minX - 6 ||
    x > WORLD_BOUNDS.maxX + 6 ||
    z < WORLD_BOUNDS.minZ - 8 ||
    z > WORLD_BOUNDS.maxZ + 6
  ) {
    return false;
  }

  // 2. Pond & Moonlight Swan Lake water & bank margin check
  const dWater = waterSignedDistance(x, z);
  if (dWater < minPondMargin + (allowBankEdge ? radius * 0.25 : radius)) {
    return false;
  }

  // 3. Bridge & Swan Pier footprint check (never spawn props on walkways/dock)
  if (isOnBridge(x, z, radius + 0.55, radius + 0.65) || isOnSwanPier(x, z, radius + 0.5, radius + 0.5) || isOnFishingDeck(x, z, radius + 0.35)) {
    return false;
  }

  // 4. Pathway 2.6-unit clear corridor check
  const dPath = pathCorridorSignedDistance(x, z);
  if (dPath < radius + minPathMargin) {
    return false;
  }

  // 5. Foreground stepping-stone apron check
  for (let i = 0; i < FOREGROUND_STEPPING_STONES.length; i++) {
    const st = FOREGROUND_STEPPING_STONES[i];
    if (Math.hypot(x - st.x, z - st.z) < radius + 0.72) return false;
  }

  // 5b. Keep dynamic garden props (trees, boulders, shrubs) completely out of the Royal Palace Courtyard & Gate
  if (isInPalaceCourtyard(x, z)) {
    return false;
  }

  // 6. Explicit keep-out zones check (tea house, jeongja, bridge landings, 4 discoveries, 10 memory pockets)
  for (let i = 0; i < KEEP_OUT_ZONES.length; i++) {
    const zone = KEEP_OUT_ZONES[i];
    if (ignoreKeepOutKinds.includes(zone.kind)) continue;
    const dist = Math.hypot(x - zone.x, z - zone.z);
    if (dist < zone.footprintRadius + radius) {
      return false;
    }
  }

  // 7. Previously placed dynamic props check
  if (!ignoreObstacleOverlap) {
    for (let i = 0; i < placedObstacles.length; i++) {
      const obs = placedObstacles[i];
      if (Math.hypot(x - obs.x, z - obs.z) < obs.radius + radius) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Validates and registers a placed item so subsequent placements cannot overlap it.
 */
export function registerPlacement(x, z, radius, kind = 'prop', options = {}) {
  if (!canPlace(x, z, radius, options)) {
    if (import.meta.env?.DEV && /tree|evergreen|lantern/.test(kind)) console.warn(`No room for the ${kind} at ${x}, ${z}`);
    return false;
  }
  placedObstacles.push({ x, z, radius, kind });
  return true;
}

/**
 * Automated zero-overlap audit used during Phase 1 verification.
 * Checks pairwise keep-out zone overlaps, pond intrusions, and placed-obstacle overlaps.
 */
export function validateLayout() {
  const issues = [];

  // Check pairwise keep-out zone separation
  for (let i = 0; i < KEEP_OUT_ZONES.length; i++) {
    const a = KEEP_OUT_ZONES[i];
    if (!a.allowInWater && waterSignedDistance(a.x, a.z) < 0) {
      issues.push(`Zone ${a.id} center (${a.x}, ${a.z}) is inside water`);
    }
    for (let j = i + 1; j < KEEP_OUT_ZONES.length; j++) {
      const b = KEEP_OUT_ZONES[j];
      if (a.parent === b.id || b.parent === a.id) continue; // nested clearings live inside their parent site
      const dist = Math.hypot(a.x - b.x, a.z - b.z);
      const minDist = a.footprintRadius + b.footprintRadius;
      if (dist < minDist - 0.05) {
        issues.push(
          `Zones ${a.id} (r=${a.footprintRadius}) and ${b.id} (r=${b.footprintRadius}) overlap: dist=${dist.toFixed(2)} < ${minDist.toFixed(2)}`
        );
      }
    }
  }

  // Winter firs: clear of water, paths, every zone, each other and all year-round props
  WINTER_FIRS.forEach((w, i) => {
    const label = `Winter fir #${i} at (${w.x}, ${w.z})`;
    if (waterSignedDistance(w.x, w.z) < w.r) issues.push(`${label} overlaps water`);
    if (pathCorridorSignedDistance(w.x, w.z) < w.r) issues.push(`${label} overlaps a path`);
    KEEP_OUT_ZONES.forEach((k) => {
      if (Math.hypot(w.x - k.x, w.z - k.z) < k.footprintRadius + w.r) issues.push(`${label} overlaps zone ${k.id}`);
    });
    WINTER_FIRS.slice(i + 1).forEach((o) => {
      if (Math.hypot(w.x - o.x, w.z - o.z) < o.r + w.r) issues.push(`${label} overlaps another fir`);
    });
    placedObstacles.forEach((o) => {
      if (Math.hypot(w.x - o.x, w.z - o.z) < o.radius + w.r) issues.push(`${label} overlaps a ${o.kind} at (${o.x.toFixed(1)}, ${o.z.toFixed(1)})`);
    });
  });

  // Check all registered placed obstacles against pond, path corridor, and each other
  for (let i = 0; i < placedObstacles.length; i++) {
    const o = placedObstacles[i];
    if (waterSignedDistance(o.x, o.z) < 0) {
      issues.push(`Placed ${o.kind} #${i} at (${o.x.toFixed(2)}, ${o.z.toFixed(2)}) overlaps water`);
    }
    if (pathCorridorSignedDistance(o.x, o.z) < 0) {
      issues.push(`Placed ${o.kind} #${i} at (${o.x.toFixed(2)}, ${o.z.toFixed(2)}) overlaps 2.6u path corridor`);
    }
    for (let j = i + 1; j < placedObstacles.length; j++) {
      const p = placedObstacles[j];
      const dist = Math.hypot(o.x - p.x, o.z - p.z);
      if (dist < o.radius + p.radius - 0.02) {
        issues.push(
          `Placed ${o.kind} #${i} and ${p.kind} #${j} overlap: dist=${dist.toFixed(2)} < ${(o.radius + p.radius).toFixed(2)}`
        );
      }
    }
  }

  return {
    ok: issues.length === 0,
    overlapCount: issues.length,
    issues,
    stats: {
      keepOutZones: KEEP_OUT_ZONES.length,
      placedObstacles: placedObstacles.length,
      steppingStones: FOREGROUND_STEPPING_STONES.length,
      ropeFenceRuns: getRopeFenceRuns().length
    }
  };
}

/**
 * Builds a clean top-down orthographic debug overlay showing:
 *  - Cyan outline: reflecting pond shoreline
 *  - Gold ribbon: 2.6-unit guaranteed gravel walking corridor
 *  - White rectangle: walkable arched stone bridge
 *  - Color-coded circles: keep-out zones (blue = architecture, amber = bridge landings,
 *    green = 4 discoveries, magenta = 10 memory pockets)
 *  - Crisp small rings: every placed tree/shrub/boulder/lantern from placedObstacles
 */
export function buildLayoutDebugOverlay(scene) {
  const group = new T.Group();
  group.name = 'LayoutDebugOverlay';
  const yBase = 14.5;

  // 1. Pond shoreline contour (marching radial rays from north/waist/south)
  const pondPts = [];
  for (let a = 0; a <= 180; a++) {
    const theta = (a / 180) * Math.PI * 2;
    let r = 0.5;
    for (let step = 0; step < 60; step++) {
      const px = Math.cos(theta) * r;
      const pz = Math.sin(theta) * r;
      const d = pondSignedDistance(px, pz);
      if (Math.abs(d) < 0.04) break;
      r = Math.max(0.2, r - d * 0.75);
    }
    pondPts.push(new T.Vector3(Math.cos(theta) * r, yBase, Math.sin(theta) * r));
  }
  const pondLine = new T.LineLoop(
    new T.BufferGeometry().setFromPoints(pondPts),
    new T.LineBasicMaterial({ color: '#00e5ff' })
  );
  group.add(pondLine);

  // 2. 2.6-unit clear path corridor edges & centerlines
  const addCorridorLines = (curve, halfW, color) => {
    const pts = curve.getPoints(80);
    const leftPts = [];
    const rightPts = [];
    const centerPts = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const prev = pts[Math.max(0, i - 1)];
      const tx = next.x - prev.x;
      const tz = next.z - prev.z;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len;
      const nz = tx / len;
      centerPts.push(new T.Vector3(p.x, yBase + 0.05, p.z));
      leftPts.push(new T.Vector3(p.x + nx * halfW, yBase + 0.05, p.z + nz * halfW));
      rightPts.push(new T.Vector3(p.x - nx * halfW, yBase + 0.05, p.z - nz * halfW));
    }
    const edgeMat = new T.LineBasicMaterial({ color });
    const centerMat = new T.LineBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.65 });
    group.add(new T.Line(new T.BufferGeometry().setFromPoints(leftPts), edgeMat));
    group.add(new T.Line(new T.BufferGeometry().setFromPoints(rightPts), edgeMat));
    group.add(new T.Line(new T.BufferGeometry().setFromPoints(centerPts), centerMat));
  };
  addCorridorLines(PATH_CURVES.left, PATH_HALF_WIDTH, '#ffd166');
  addCorridorLines(PATH_CURVES.right, PATH_HALF_WIDTH, '#ffd166');
  addCorridorLines(PATH_CURVES.bridge, 1.05, '#ffffff');
  addCorridorLines(PATH_CURVES.northSpur, 1.15, '#ffd166');

  // 3. Bridge footprint rectangle
  const bw = BRIDGE_CONFIG.spanHalfX;
  const bd = BRIDGE_CONFIG.deckHalfWidth;
  const bridgeRect = new T.LineLoop(
    new T.BufferGeometry().setFromPoints([
      new T.Vector3(-bw, yBase + 0.15, -bd),
      new T.Vector3(bw, yBase + 0.15, -bd),
      new T.Vector3(bw, yBase + 0.15, bd),
      new T.Vector3(-bw, yBase + 0.15, bd)
    ]),
    new T.LineBasicMaterial({ color: '#ffffff' })
  );
  group.add(bridgeRect);

  // 4. Keep-out zone circles with subtle translucent fill
  const kindColors = {
    architecture: '#3b82f6',
    bridge: '#f59e0b',
    discovery: '#22c55e',
    memory: '#ec4899'
  };
  KEEP_OUT_ZONES.forEach((zone) => {
    const col = kindColors[zone.kind] || '#ffffff';
    const ringGeo = new T.RingGeometry(zone.footprintRadius - 0.14, zone.footprintRadius, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ring = new T.Mesh(
      ringGeo,
      new T.MeshBasicMaterial({ color: col, side: T.DoubleSide })
    );
    ring.position.set(zone.x, yBase + 0.12, zone.z);
    group.add(ring);

    const fillGeo = new T.CircleGeometry(zone.footprintRadius - 0.14, 36);
    fillGeo.rotateX(-Math.PI / 2);
    const fill = new T.Mesh(
      fillGeo,
      new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false })
    );
    fill.position.set(zone.x, yBase + 0.08, zone.z);
    group.add(fill);
  });

  // 5. All registered dynamic obstacles (trees, shrubs, boulders, lanterns)
  const obsColors = {
    tree: '#a3e635',
    evergreen: '#15803d',
    shrub: '#34d399',
    boulder: '#cbd5e1',
    lantern: '#fde047'
  };
  placedObstacles.forEach((obs) => {
    const col = obsColors[obs.kind] || '#e2e8f0';
    const g = new T.RingGeometry(Math.max(0.06, obs.radius - 0.08), obs.radius, 20);
    g.rotateX(-Math.PI / 2);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: col, side: T.DoubleSide }));
    m.position.set(obs.x, yBase + 0.18, obs.z);
    group.add(m);
  });

  scene.add(group);
  return group;
}
