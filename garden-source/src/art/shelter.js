import * as T from 'three';
import { HERO_SITES, PALACE_LAYOUT, getGroundHeight } from '../../layout.js';

/**
 * Roofed places, as boxes: snow neither falls nor lies inside them.
 * Shared by the snow cover on every material (vertex shader), the snowfall and the footprints.
 */
const P = PALACE_LAYOUT;
const box = (x, z, halfX, halfZ, top, rotY = 0) => ({ x, z, halfX, halfZ, top, rotY });
const tea = HERO_SITES.teaHouse;
const jeongja = HERO_SITES.jeongja;
const corridorMidZ = (P.haenggak.zStart + P.haenggak.outerZEnd) * 0.5;
const corridorHalfZ = (P.haenggak.outerZEnd - P.haenggak.zStart) * 0.5;

export const SHELTERS = [
  box(tea.x, tea.z, 3.3, 2.75, getGroundHeight(tea.x, tea.z) + 3.5, tea.rotY),
  box(jeongja.x, jeongja.z, 1.75, 1.75, getGroundHeight(jeongja.x, jeongja.z) + 3.0, jeongja.rotY),
  box(P.throneHall.x, P.throneHall.z, 10.6, 6.6, 6.4),
  box(0, P.fortress.wallZ, 11.1, 3.5, 5.3),
  box(0, P.heungnyemun.z, 28, 2.5, 3.6),
  box(0, P.geunjeongmun.z, 28, 2.4, 3.6),
  box(P.haenggak.westX, corridorMidZ, 2.35, corridorHalfZ, 3.6),
  box(P.haenggak.eastX, corridorMidZ, 2.35, corridorHalfZ, 3.6),
  box(P.gyeonghoeru.hallCx, P.gyeonghoeru.hallCz, 8.0, 10.2, 7.7),
  box(P.donggung.hallX, P.donggung.hallZ, 6.9, 4.7, 4.0),
  box(P.huwonGate.x, P.huwonGate.z, 3.3, 1.2, 3.5),
  box(P.huwonGate.eastGateX, P.huwonGate.z, 2.5, 1.2, 3.5),
  box(P.huwonGate.westGateX, P.huwonGate.z, 2.5, 1.2, 3.5),
  box(P.royalDrum.x, P.royalDrum.z, 1.5, 1.5, 2.9)
];

export function isSheltered(x, z, y = 0) {
  return SHELTERS.some((s) => {
    if (y > s.top) return false;
    const [dx, dz, cos, sin] = [x - s.x, z - s.z, Math.cos(s.rotY), Math.sin(s.rotY)];
    return Math.abs(dx * cos - dz * sin) < s.halfX && Math.abs(dx * sin + dz * cos) < s.halfZ;
  });
}

export const shelterUniforms = {
  uShelterBox: { value: SHELTERS.map((s) => new T.Vector4(s.x, s.z, s.halfX, s.halfZ)) },
  uShelterTurn: { value: SHELTERS.map((s) => new T.Vector3(Math.cos(s.rotY), Math.sin(s.rotY), s.top)) }
};

/** GLSL: openSky(p) is 1 under open sky and 0 under a roof. */
export const SHELTER_GLSL = /* glsl */ `
  uniform vec4 uShelterBox[${SHELTERS.length}];
  uniform vec3 uShelterTurn[${SHELTERS.length}];
  float openSky(vec3 p) {
    for (int i = 0; i < ${SHELTERS.length}; i++) {
      vec2 d = p.xz - uShelterBox[i].xy;
      vec3 turn = uShelterTurn[i];
      vec2 q = abs(vec2(d.x * turn.x - d.y * turn.y, d.x * turn.y + d.y * turn.x));
      if (p.y < turn.z && q.x < uShelterBox[i].z && q.y < uShelterBox[i].w) return 0.0;
    }
    return 1.0;
  }
`;
