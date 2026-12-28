import * as T from 'three';
import { TAU, ball, rod, turned } from '../props/kit.js';

/** Round paper lantern with wooden caps, ribs and a tassel. `at` is its middle; its glowing paper goes into `glow`. */
export function hangingLantern(kit, glow, at, size = 1, { ribs = 8 } = {}) {
  const [x, y, z] = at;
  const r = 0.27 * size;
  const h = 0.3 * size;
  const side = [[0.5, -1], [0.86, -0.6], [1, 0], [0.86, 0.6], [0.5, 1]].map(([a, b]) => [a * r, b * h]);
  glow.push(turned(side, 12, { steps: 2 }).translate(x, y, z));
  kit.inside(at, 0, () => {
    for (let i = 0; i < ribs; i++) {
      const a = (i / ribs) * TAU;
      kit.add('wood', rod(side.map(([q, v]) => [Math.cos(a) * q * 1.02, v, Math.sin(a) * q * 1.02]), 0.011 * size, { sides: 4, segs: 6 }), '#a8443a', { grain: 'y' });
    }
    for (const s of [-1, 1]) {
      kit.add('wood', new T.CylinderGeometry(r * 0.62, r * 0.62, h * 0.18, 12), '#6b3a34', { at: [0, s * h * 1.02, 0] });
      kit.add('shine', new T.TorusGeometry(r * 0.62, 0.014 * size, 5, 14).rotateX(Math.PI / 2), '#e0b25c', { at: [0, s * h * 1.02, 0] });
    }
    kit.add('shine', ball(0.045 * size, 8, 6), '#e0b25c', { at: [0, -h * 1.22, 0] });
    kit.add('paint', turned([[0.012, 0], [0.035, -0.06], [0.05, -0.26], [0, -0.27]].map(([a, b]) => [a * size, b * size]), 8, { sharp: true }), '#d05a62', { at: [0, -h * 1.3, 0] });
  });
}
