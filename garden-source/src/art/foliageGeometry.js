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
  coreUv // [u, v] of a fully opaque texel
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
