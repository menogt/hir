import * as T from 'three';
import { createRng } from './materials.js';
import { createCherry, createPine, createMaple, plantInstances } from './plants/index.js';
import { getGroundHeight, registerPlacement } from '../../layout.js';

// These cherries turned into red maples: single accents, spread over the garden
const MAPLES = new Set(['-16.6,19.4', '19,1.7', '-24.2,-12.2', '8.3,-24.6', '16.8,-38.4', '-38.8,-27.2', '133,-56.1']);

/**
 * Cherry trees, red maples and Korean red pines. A few different trees are grown once
 * (plants/species.js) and then planted many times, turned and scaled.
 */
export function buildTrees(scene, { plants }) {
  const colliders = [];
  const cherries = [[], [], []];
  const maples = [[], []];
  const pines = [[], []];

  // Everything about a tree follows from where it stands: changing one never moves another
  const rngAt = (x, z, a, b, c) => createRng(Math.abs(Math.round(x * a + z * b)) + c);
  const tint = (rng, spread) => {
    const v = 1 - spread + rng() * spread * 2;
    return new T.Color(v, v * (0.98 + rng() * 0.04), v * (0.98 + rng() * 0.04));
  };

  /** leanX/leanZ: the side the crown reaches toward */
  function addCherry(x, z, scale = 1.0, leanX = 0, leanZ = 0, options = {}) {
    if (!registerPlacement(x, z, 0.56 * scale + 0.45, 'tree', options)) return false;
    colliders.push({ x, z, r: 0.38 * scale * 1.35 });
    const rng = rngAt(x, z, 131, 977, 11);
    const turn = Math.hypot(leanX, leanZ) > 0.2 ? Math.atan2(-leanZ, leanX) + (rng() - 0.5) * 0.7 : rng() * Math.PI * 2;
    const maple = MAPLES.has(`${x},${z}`);
    const kinds = maple ? maples : cherries;
    const size = scale * (maple ? 1.24 : 1.13);
    kinds[Math.floor(rng() * kinds.length)].push({ x, y: getGroundHeight(x, z) - 0.05, z, turn, sx: size, sy: size * (0.89 + rng() * 0.12), tint: tint(rng, 0.045) });
    return true;
  }

  function addPine(x, z, scale = 1.0, options = {}) {
    if (!registerPlacement(x, z, 0.72 * scale + 0.35, 'evergreen', options)) return false;
    colliders.push({ x, z, r: 0.3 * scale * 1.4 });
    const rng = rngAt(x, z, 173, 619, 29);
    pines[Math.floor(rng() * pines.length)].push({ x, y: getGroundHeight(x, z) - 0.05, z, turn: rng() * Math.PI * 2, sx: scale * 1.06, sy: scale * (1.02 + rng() * 0.14), tint: tint(rng, 0.07) });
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
    [-14.5, -4.9, 0.74, -1.5, 1.6, BANK], // leans away from the tea house: its crown must not reach into the walls
    // Center-back continuous billowy cherry blossom ridge framing the distant mountain
    [-7.2, -13.4, 1.22, 0.5, -0.9],
    [-3, -14.1, 1.28, 0.2, 0.8, BANK],
    [3.6, -13.2, 1.24, 0.0, 0.7, BANK],
    [-11.3, -14.2, 1.12, -0.2, -0.9, BANK],
    [-6, -23.4, 1.28, 0.3, 0.4, BANK],
    [8.3, -24.6, 1.12, -0.4, 0.4, BANK],
    [18.6, -17, 1.22, -0.6, 0.5, BANK],
    // Right foreground & mid-right sakura canopies arching over the right bank & jeongja
    [14.4, 14.7, 1.12, -1.9, -0.4, BANK],
    [16, 0.2, 1.30, -1.8, -0.3, BANK],
    [20.4, -10.7, 1.24, -1.3, 0.2, BANK],
    [8.6, 20.3, 1.22, -1.6, -0.5, BANK],
    // Outer soft enclosure trees
    [-24.2, -12.2, 1.18, 0.8, 0.2, BANK],
    [19, 1.7, 1.12, -0.8, 0.1, BANK],
    [-16.6, 19.4, 1.16, 1.1, -0.6, BANK],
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
    [133.0, -56.1, 1.05, 0.6, -0.4, { allowBankEdge: true, minPondMargin: 0.35 }],
    [123.6, -60.0, 1.0, -0.5, -0.4, { allowBankEdge: true, minPondMargin: 0.35 }],
    [25.2, -36.5, 1.18, 0.5, 0.3, { allowBankEdge: true, minPondMargin: 0.55 }],
    [94.0, 19.2, 1.24, -0.4, -0.6, { allowBankEdge: true, minPondMargin: 0.55 }],
    [138.0, -18.0, 1.26, -0.7, 0.2, { allowBankEdge: true, minPondMargin: 0.55 }],
    [102.0, -76.0, 1.22, -0.3, 0.7, { allowBankEdge: true, minPondMargin: 0.55 }]
  ];
  heroSakuras.forEach(([x, z, sc, lx, lz, options]) => addCherry(x, z, sc, lx, lz, options));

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
    [133.7, -51.1, 1.1, { allowBankEdge: true, minPondMargin: 0.35 }],
    [129.2, -59.2, 1.1, { allowBankEdge: true, minPondMargin: 0.35 }],
    [10.8, -10.2, 1.04],
    [15.2, -16.8, 1.22],
    [19.8, -9.2, 1.24],
    [19.6, 5.2, 1.18],
    [-11.4, -23.5, 1.26],
    [11.4, -23.5, 1.26]
  ];
  heroEvergreens.forEach(([x, z, sc, options]) => addPine(x, z, sc, options));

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
    addCherry(x, z, sc, lx ?? -Math.cos(inward) * 0.6, lz ?? -Math.sin(inward) * 0.6);
  });
  const ringPines = [
    [18.17836704884709, 15.680242097783271, 1.2173673],
    [-24.720891158449025, -2.9425678852343125, 1.1842896],
    [-16.74761376999574, -21.499017123347503, 1.2742499]
  ];
  ringPines.forEach(([x, z, sc]) => addPine(x, z, sc));

  const grow = (create, seeds, kinds, leafMat, barkMat, options) =>
    kinds.forEach((places, i) => {
      if (!places.length) return;
      const { wood, leaves } = create(createRng(seeds[i]), options);
      if (create === createCherry && !i) plants.cherryModel = { wood, leaves }; // the red panda sits under a small one
      if (create === createPine && !i) plants.pineModel = { wood, leaves }; // and one grows on the waterfall cliff
      plantInstances(scene, wood, barkMat, places, { castShadow: true, receiveShadow: true, tinted: false });
      plantInstances(scene, leaves, leafMat, places, { castShadow: true });
    });
  grow(createCherry, [12, 77, 140], cherries, plants.cherry, plants.cherryBark);
  grow(createMaple, [58, 91], maples, plants.maple, plants.mapleBark);
  grow(createPine, [31, 64], pines, plants.pine, plants.pineBark);

  return { colliders };
}
