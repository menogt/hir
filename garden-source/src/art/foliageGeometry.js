import * as T from 'three';

/** Shadow-map twin of a foliage material: same cards, opened toward the light. */
export function createFoliageDepthMaterial(map, alphaTest) {
  const mat = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map, alphaTest });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec3 aCard;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        #ifdef USE_INSTANCING
          mvPosition.xy += aCard.xy * length(instanceMatrix[0].xyz);
        #else
          mvPosition.xy += aCard.xy;
        #endif
        gl_Position = projectionMatrix * mvPosition;`
      );
  };
  mat.customProgramCacheKey = () => 'foliage-depth';
  return mat;
}

/**
 * One grass tuft of tapered, arching blades (3 triangles each, no alpha test: cheap to draw).
 * Heights run 0..1 so the wind can bend the tips and leave the roots alone.
 */
export function createGrassTuftGeometry({ rng, blades = 7, base, tip }) {
  const position = [];
  const normal = [];
  const color = [];
  const index = [];
  const cBase = new T.Color(base);
  const cTip = new T.Color(tip);
  const c = new T.Color();
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + rng() * 0.9;
    const r = 0.06 + rng() * 0.44;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = 0.42 + rng() * 0.58;
    const lean = 0.12 + rng() * 0.34;
    const w = 0.030 + rng() * 0.016;
    const face = a + Math.PI / 2 + (rng() - 0.5) * 1.4;
    const wx = Math.cos(face) * w;
    const wz = Math.sin(face) * w;
    const at = (t, k) => [x + Math.cos(a) * lean * t * t + wx * k, h * t * (1 - lean * 0.22 * t), z + Math.sin(a) * lean * t * t + wz * k];
    const i0 = position.length / 3;
    for (const [t, k] of [[0, -1], [0, 1], [0.55, -0.72], [0.55, 0.72], [1, 0]]) {
      position.push(...at(t, k));
      normal.push(Math.cos(a) * 0.22, 1, Math.sin(a) * 0.22);
      c.lerpColors(cBase, cTip, Math.pow(t, 0.9));
      color.push(c.r, c.g, c.b);
    }
    index.push(i0, i0 + 1, i0 + 3, i0, i0 + 3, i0 + 2, i0 + 2, i0 + 3, i0 + 4);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  return g;
}

/** Three small five-petal wildflowers on thin stems; the instance colour paints the petals. */
export function createWildflowerGeometry({ rng }) {
  const position = [];
  const normal = [];
  const color = [];
  const index = [];
  const push = (x, y, z, r, g, b) => {
    position.push(x, y, z);
    normal.push(0, 1, 0);
    color.push(r, g, b);
    return position.length / 3 - 1;
  };
  for (let f = 0; f < 3; f++) {
    const a = f * 2.1 + rng();
    const d = 0.1 + rng() * 0.22;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const h = 0.72 + rng() * 0.28;
    const s0 = push(x * 0.5 - 0.014, 0, z * 0.5, 0.12, 0.3, 0.08);
    push(x * 0.5 + 0.014, 0, z * 0.5, 0.12, 0.3, 0.08);
    push(x, h, z, 0.25, 0.5, 0.14);
    index.push(s0, s0 + 1, s0 + 2);
    const tiltX = (rng() - 0.5) * 0.7;
    const tiltZ = 0.35 + rng() * 0.3;
    const petal = 0.125;
    const mid = push(x, h, z, 1.0, 0.86, 0.45);
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * Math.PI * 2 + f;
      const pt = (ang, len, v) => {
        const px = Math.cos(ang) * len;
        const pz = Math.sin(ang) * len;
        return push(x + px, h + px * tiltX + pz * -tiltZ, z + pz, v, v, v);
      };
      const l = pt(pa - 0.56, petal * 0.74, 0.88);
      const t = pt(pa, petal, 1);
      const r = pt(pa + 0.56, petal * 0.74, 0.88);
      index.push(mid, t, l, mid, r, t);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  return g;
}
