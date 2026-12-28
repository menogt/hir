import { TAU, createKit, paving, dressEdge } from './kit.js';
import { buildOrgan, buildCupcakeTable, buildCafe, buildPhotoStand, buildGardenLantern } from './furniture.js';
import { PLOT, buildFishingDeck, buildGardenPlot, buildYutMat } from './activityPlaces.js';
import { FISHING_DECK, STATION_LAYOUT, YUT_TURN } from '../../../layout.js';
import { buildRedPanda } from './redPanda.js';
import { createDaisy, createSage, createPeony, createIris } from '../plants/index.js';

export { createPropMaterials } from './materials.js';

const flowers = { daisy: createDaisy, sage: createSage, peony: createPeony, iris: createIris };

/**
 * turn: which way it faces, size: platform radii, edge: rocks and flowers around it [angle / full turn, flower?],
 * solid: circles nobody can walk through [x, z, radius], in the prop's own space, bare: no stone platform
 */
const MODELS = {
  'photo-stand': { build: buildPhotoStand, turn: Math.PI - 0.35, size: [1.02, 0.98], edge: [[0.62, null], [0.86, 'sage'], [0.42, 'daisy']], solid: [[-0.42, -0.05, 0.16], [-0.16, -0.12, 0.2], [0.1, -0.05, 0.16], [0.55, 0.22, 0.18], [-0.66, 0.42, 0.1]] },
  'cupcake-table': { build: buildCupcakeTable, turn: -0.24, size: [0.96, 0.96], edge: [[0.95, null], [0.55, 'daisy'], [0.8, 'peony']], solid: [[0, 0, 0.5]] },
  'cafe-table': { build: buildCafe, turn: -1.3, size: [1.12, 1.0], edge: [[0.68, null], [0.9, 'daisy'], [0.4, 'sage']], solid: [[0, 0, 0.42], [-0.74, 0.12, 0.18], [0.74, 0.12, 0.18], [-0.62, -2.07, 0.3], [-0.2, -2.07, 0.3], [0.2, -2.07, 0.3], [0.62, -2.07, 0.3]] },
  organ: { build: buildOrgan, turn: -0.26, size: [1.02, 0.98], edge: [[0.48, null], [0.94, 'sage'], [0.62, 'peony']], solid: [[-0.36, -0.1, 0.24], [0, -0.1, 0.24], [0.36, -0.1, 0.24], [-0.18, 0.44, 0.14], [0.18, 0.44, 0.14]] },
  'garden-lantern': { build: buildGardenLantern, turn: Math.PI - 0.2, size: [1.26, 1.0], edge: [[0.44, null], [0.72, 'iris'], [0.02, 'daisy']], solid: [[-0.62, -0.1, 0.2], [0.02, -0.28, 0.2], [0.42, -0.3, 0.2], [0.82, -0.33, 0.2]] },
  'red-panda': { build: buildRedPanda, turn: 0, size: [0.98, 0.98], edge: [[0.04, null], [0.4, null], [0.68, 'daisy']], solid: [[0, 0, 0.44], [-0.62, -0.72, 0.1]] },
  'garden-plot': {
    build: buildGardenPlot, turn: PLOT.turn, size: [2.3, 1.62], edge: [[0.02, null], [0.56, 'daisy'], [0.42, 'sage'], [0.93, 'peony']],
    solid: [...PLOT.beds.flatMap((x) => [-0.55, 0, 0.55].map((dx) => [x + dx, 0, 0.36])), [0, -1.12, 0.12], [-1.5, -1.05, 0.2], [1.42, -0.98, 0.2]]
  },
  'yut-mat': { build: buildYutMat, turn: YUT_TURN, bare: true, solid: [[0, 0, 0.3], [-0.95, -1.32, 0.12]] },
  'fishing-deck': { build: buildFishingDeck, turn: 0, bare: true, solid: deckSolids() }
};

/** The deck is laid out in world coordinates (layout.js); its station is the middle of the landward end. */
function deckSpace(y = 0) {
  const { x, z } = STATION_LAYOUT['fishing-deck'];
  return { x0: FISHING_DECK.x0 - x, x1: FISHING_DECK.x1 - x, y: FISHING_DECK.y - y, halfW: FISHING_DECK.halfW, z: FISHING_DECK.z - z };
}
function deckSolids() {
  const d = deckSpace();
  return [[d.x0 + 1.5, -d.halfW + 0.3, 0.06], [d.x0 + 0.85, d.halfW - 0.1, 0.04]];
}

/** Which way a place faces, as the camera yaw of somebody standing in front of it. */
export const propFacing = (model) => MODELS[model].turn;

/** Builds one furnished place into `g`. light(x, y, z, colour, strength, reach, falloff) registers a lamp. */
export function buildProp(model, { g, lib, rng, light }) {
  const spec = MODELS[model];
  if (!spec) throw new Error(`No model for '${model}'`);
  g.rotation.y = spec.turn;
  const kit = createKit(rng);
  if (!spec.bare) paving(kit, rng, { rx: spec.size[0], rz: spec.size[1] });
  const parts = spec.build({ g, kit, lib, rng, light, deck: deckSpace(g.position.y) });
  kit.build(g, lib.props);
  const [rx, rz] = spec.size || [];
  const grown = {};
  if (!spec.bare) dressEdge(g, lib, rng, spec.edge.map(([a, kind]) => [a * TAU, kind && (grown[kind] ||= flowers[kind](rng))]), { rx, rz });
  g.updateMatrixWorld(true);
  return { ...parts, solid: spec.solid };
}
