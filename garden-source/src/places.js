// ============================================================================
// PLACES FOR ACTIVITIES along the garden paths. Coordinates come from layout.js, models from src/art/props/.
// ============================================================================
import { STATION_LAYOUT } from '../layout.js';

export const SPOTS = [
  { id: 'cafe', name: 'The Café Table & Kitchen', model: 'cafe-table', seed: 6 },
  { id: 'photo-stand', name: 'The Photo Stand', model: 'photo-stand', seed: 2 },
  { id: 'garden-plot', name: 'The Garden Plot', model: 'garden-plot', seed: 21 },
  { id: 'yut-mat', name: 'The Yutnori Mat', model: 'yut-mat', seed: 22 },
  { id: 'fishing-deck', name: 'The Fishing Deck', model: 'fishing-deck', seed: 23 }
].map((s) => ({ type: 'spot', interactionRadius: 3.2, location: { x: STATION_LAYOUT[s.id].x, z: STATION_LAYOUT[s.id].z }, ...s }));
