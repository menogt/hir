import * as T from 'three';

/**
 * Foliage "puffs": a rounded cloud of small leaf/blossom cards around a dark inner core.
 *
 * Every card's four corners sit on the same point and carry their offset in `aCard`
 * (x, y = corner offset, z = random phase). The `foliage` option of applyStylizedShader opens the
 * card up in view space, so cards always face the camera (no edge-on slices), while their normals
 * and colours come from the cloud itself — that is what makes the canopy read as soft volume.
 */

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

export function createPuffGeometry({
  rng,
  cards = 46,
  cardSize = 0.4, // half width of one card, relative to a puff of radius 1
  flat = 0.72, // height of the cloud relative to its width
  lobes = 5, // cauliflower bumps around the cloud
  lobeDepth = 0.16,
  minY = -0.8, // how far down the shell cards go (-1 = all the way round)
  roll = Math.PI, // random card roll, radians either way
  upBias = 0.25, // tips the normals toward the sky
  ramp, // (t 0 underside .. 1 crown, target Color) => void
  coreColor,
  shellJitter = 0.16, // cards sit up to this far inside the shell, for a ragged edge
  coreScale = 0.7,
  coreDetail = 1,
  tiles, // [{ u0, v0, u1, v1 }] card art in the atlas (v0 = top edge)
  coreUv, // [u, v] of a fully opaque texel
  blooms = null // { count, size, tiles, colors }: single flowers resting on the leaves
}) {
  const position = [];
  const normal = [];
  const color = [];
  const uv = [];
  const card = [];
  const index = [];
  const n = new T.Vector3();
  const c = new T.Color();

  const lobeDirs = Array.from({ length: lobes }, (_, i) => {
    const a = (i / lobes) * Math.PI * 2 + rng() * 0.7;
    const y = 0.05 + rng() * 0.6;
    const s = Math.sqrt(1 - y * y);
    return new T.Vector3(Math.cos(a) * s, y, Math.sin(a) * s);
  });
  const shellRadius = (x, y, z) => {
    let bump = 0;
    for (const l of lobeDirs) bump = Math.max(bump, Math.pow(Math.max(0, l.x * x + l.y * y + l.z * z), 5));
    return 1 - lobeDepth + lobeDepth * 1.6 * bump;
  };

  // Inner core: closes the gaps between cards with deep shade
  const core = new T.IcosahedronGeometry(1, coreDetail);
  const cp = core.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    n.fromBufferAttribute(cp, i).normalize();
    const r = shellRadius(n.x, n.y, n.z) * coreScale;
    position.push(n.x * r, n.y * r * flat, n.z * r);
    normal.push(n.x, n.y, n.z);
    c.copy(coreColor);
    c.multiplyScalar(0.86 + 0.3 * Math.max(0, n.y));
    color.push(c.r, c.g, c.b);
    uv.push(coreUv[0], coreUv[1]);
    card.push(0, 0, 0);
    index.push(i);
  }
  core.dispose();

  const turn = rng() * 6.28;
  for (let k = 0; k < cards; k++) {
    const y = 1 - ((k + 0.5) / cards) * (1 - minY);
    const s = Math.sqrt(Math.max(0, 1 - y * y));
    const a = turn + k * GOLDEN + (rng() - 0.5) * 0.35;
    const dx = Math.cos(a) * s;
    const dz = Math.sin(a) * s;
    const r = shellRadius(dx, y, dz) * (1 - shellJitter * rng());
    const px = dx * r;
    const py = y * r * flat;
    const pz = dz * r;
    n.set(dx, y / Math.max(0.5, flat) + upBias, dz).normalize();

    const size = cardSize * (0.82 + rng() * 0.4);
    const ang = (rng() * 2 - 1) * roll;
    const cos = Math.cos(ang) * size;
    const sin = Math.sin(ang) * size;
    const phase = rng();
    const shade = 0.93 + rng() * 0.14;
    const t = tiles[Math.floor(rng() * tiles.length) % tiles.length];
    const flip = rng() < 0.5;
    const base = position.length / 3;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const ox = sx * cos - sy * sin;
      const oy = sx * sin + sy * cos;
      position.push(px, py, pz);
      normal.push(n.x, n.y, n.z);
      card.push(ox, oy, phase);
      ramp(T.MathUtils.clamp(((py + oy * 0.55) / flat) * 0.5 + 0.5, 0, 1), c);
      color.push(c.r * shade, c.g * shade, c.b * shade);
      uv.push((sx > 0) !== flip ? t.u1 : t.u0, sy > 0 ? t.v0 : t.v1);
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  for (let k = 0; blooms && k < blooms.count; k++) {
    const y = 0.12 + 0.8 * rng();
    const s = Math.sqrt(1 - y * y);
    const a = k * GOLDEN + rng() * 0.8;
    const dx = Math.cos(a) * s;
    const dz = Math.sin(a) * s;
    const r = shellRadius(dx, y, dz) * 1.05;
    const size = blooms.size * (0.8 + rng() * 0.45);
    const ang = rng() * 6.28;
    const phase = rng();
    const t = blooms.tiles[k % blooms.tiles.length];
    c.set(blooms.colors[k % blooms.colors.length]);
    const base = position.length / 3;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      position.push(dx * r, y * r * flat, dz * r);
      normal.push(dx * 0.5, 0.86, dz * 0.5);
      card.push((sx * Math.cos(ang) - sy * Math.sin(ang)) * size, (sx * Math.sin(ang) + sy * Math.cos(ang)) * size, phase);
      color.push(c.r, c.g, c.b);
      uv.push(sx > 0 ? t.u1 : t.u0, sy > 0 ? t.v0 : t.v1);
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return finish(position, normal, color, uv, card, index, 1.45);
}

/** Hanging blossom strands: narrow cards that keep their real height and only turn around it. */
export function createSprayGeometry({ rng, strands = 5, tile, ramp }) {
  const position = [];
  const normal = [];
  const color = [];
  const uv = [];
  const card = [];
  const index = [];
  const c = new T.Color();
  for (let k = 0; k < strands; k++) {
    const a = (k / strands) * Math.PI * 2 + rng();
    const r = k === 0 ? 0 : 0.28 + rng() * 0.45;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const len = 0.8 + rng() * 0.75;
    const w = 0.17 + rng() * 0.05;
    const phase = rng();
    const base = position.length / 3;
    for (let j = 0; j <= 3; j++) {
      const t = j / 3;
      for (const sx of [-1, 1]) {
        position.push(x, 0.1 - t * len, z);
        normal.push(Math.cos(a) * 0.6, 0.7, Math.sin(a) * 0.6);
        card.push(sx * w, 0, phase);
        ramp(1 - t, c);
        color.push(c.r, c.g, c.b);
        uv.push(sx > 0 ? tile.u1 : tile.u0, T.MathUtils.lerp(tile.v0, tile.v1, t));
      }
      if (j < 3) {
        const b = base + j * 2;
        index.push(b + 2, b + 3, b + 1, b + 2, b + 1, b);
      }
    }
  }
  return finish(position, normal, color, uv, card, index, 1.8);
}

function finish(position, normal, color, uv, card, index, radius) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('aCard', new T.Float32BufferAttribute(card, 3));
  g.setIndex(index);
  // Cards open up in the vertex shader, so give culling the real size by hand
  g.boundingSphere = new T.Sphere(new T.Vector3(), radius);
  return g;
}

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
