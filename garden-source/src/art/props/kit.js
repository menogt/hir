import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createCobbleGeometry } from '../rocks.js';
import { tagShard } from '../materials.js';

/** Soft, rounded shapes for the props, and a kit that paints, places and merges them. */
export const TAU = Math.PI * 2;
export const V = (x, y, z) => new T.Vector3(x, y, z);

// ------------------------------------------------------------------ shapes
export const rbox = (w, h, d, r = 0.02, seg = 1) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w * 0.49, h * 0.49, d * 0.49));
export const ball = (r, a = 12, b = 8) => new T.SphereGeometry(r, a, b);

/** Turned on a lathe: [[radius, y], ...], smoothed unless `sharp`. */
export function turned(profile, sides = 16, { sharp = false, steps = 3 } = {}) {
  let pts = profile.map(([r, y]) => new T.Vector2(r, y));
  if (!sharp) pts = new T.SplineCurve(pts).getPoints((pts.length - 1) * steps).map((p) => new T.Vector2(Math.max(0, p.x), p.y));
  return new T.LatheGeometry(pts, sides);
}

/** Bent rod through points; radius may be a number or a function of 0..1. Ends are closed. */
export function rod(points, radius, { sides = 7, segs = points.length * 4, closed = false } = {}) {
  const curve = new T.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : V(...p))), closed, 'centripetal');
  const g = new T.TubeGeometry(curve, segs, 1, sides, closed);
  const pos = g.attributes.position;
  const p = V(0, 0, 0);
  const q = V(0, 0, 0);
  for (let i = 0; i <= segs; i++) {
    curve.getPointAt(i / segs, p);
    const end = !closed && (i === 0 || i === segs);
    const r = end ? 0.0005 : typeof radius === 'function' ? radius(i / segs) : radius;
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      q.fromBufferAttribute(pos, k).sub(p).multiplyScalar(r).add(p);
      pos.setXYZ(k, q.x, q.y, q.z);
    }
  }
  return g;
}

/** Flat board cut to an outline (Shape in x/y), with worn edges. Centred on z = 0. */
export function board(shape, depth, bevel = 0.008, curveSegments = 8) {
  const g = new T.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: curveSegments > 1 ? 2 : 1, curveSegments });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  return g;
}

export function outline(draw) {
  const s = new T.Shape();
  draw(s);
  return s;
}

/** Soft cushion, round (d omitted) or square. */
export function cushion(w, h, d) {
  if (d === undefined) return turned([[0, 0], [w * 0.8, 0.004], [w, h * 0.42], [w * 0.86, h * 0.86], [w * 0.4, h * 0.97], [0, h * 0.9]], 20);
  const g = rbox(w, h, d, h * 0.48, 3);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = (p.getX(i) / w) * 2;
    const b = (p.getZ(i) / d) * 2;
    const y = p.getY(i);
    if (y > 0) p.setY(i, y * (1.18 - 0.42 * Math.max(a * a, b * b)));
  }
  g.computeVertexNormals();
  return g;
}

/** Five-petalled blossom lying in x/y, facing +z. */
export function blossomParts(r) {
  const petal = new T.SphereGeometry(r * 0.46, ...(r < 0.055 ? [5, 4] : [7, 5]));
  petal.scale(1, 1.2, 0.34);
  petal.translate(0, r * 0.52, 0);
  return { petals: Array.from({ length: 5 }, (_, i) => petal.clone().rotateZ((i / 5) * TAU)), heart: new T.SphereGeometry(r * 0.24, 6, 5).translate(0, 0, r * 0.14) };
}

/** Curved hip roof with lifted corners, in four sides. half: half width at the eaves, rise: height. */
export function pagodaRoof(half, rise, { lift = 0.07, rows = 7, cols = 14, ribs = 7, thick = 0.02 } = {}) {
  const position = [];
  const index = [];
  const shade = [];
  for (let side = 0; side < 4; side++) {
    const a = (side / 4) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (const under of [false, true]) {
      const base = position.length / 3;
      for (let i = 0; i <= rows; i++) {
        const v = i / rows;
        const reach = T.MathUtils.lerp(half * 0.1, half, v);
        for (let j = 0; j <= cols; j++) {
          const u = (j / cols) * 2 - 1;
          const rib = Math.abs(Math.sin(u * ribs * v * Math.PI * 0.5 + Math.PI / 2));
          const y = rise * Math.pow(1 - v, 1.65) + lift * Math.pow(Math.abs(u), 3) * v * v * v + (under ? -thick : rib * half * 0.022);
          const x = u * reach;
          position.push(x * c + reach * s, y, -x * s + reach * c);
          shade.push(under ? 0.5 : 0.78 + 0.3 * rib);
        }
      }
      for (let i = 0; i < rows; i++) {
        for (let j = 0; j < cols; j++) {
          const p = base + i * (cols + 1) + j;
          const q = p + cols + 1;
          if (under) index.push(p, p + 1, q, q, p + 1, q + 1);
          else index.push(p, q, p + 1, q, q + 1, p + 1);
        }
      }
      if (under) {
        // Close the edge between the upper and lower skin
        const top = base - (rows + 1) * (cols + 1) + rows * (cols + 1);
        const low = base + rows * (cols + 1);
        for (let j = 0; j < cols; j++) index.push(top + j, low + j, top + j + 1, low + j, low + j + 1, top + j + 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  g.userData.shade = shade;
  return g;
}

/** Round tablecloth: flat top, then folds that open toward a scalloped hem. */
export function tablecloth(radius, drop, folds = 13) {
  const position = [0, 0, 0];
  const index = [];
  const hem = [0];
  const seg = folds * 8;
  const rows = [0.6, 0.96, 1, 1.12, 1.35, 1.6, 1.82, 1.94, 2];
  rows.forEach((r, i) => {
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * TAU;
      const t = Math.max(0, r - 1);
      const fold = Math.sin(a * folds + Math.sin(a * 3) * 0.7);
      const out = r <= 1 ? r * radius : radius + 0.012 + Math.pow(t, 0.7) * radius * (0.09 + 0.085 * fold);
      const y = r <= 1 ? 0 : -0.012 - t * drop * (1 + 0.05 * fold) + (i === rows.length - 1 ? Math.abs(Math.sin(a * folds * 2)) * 0.018 : 0);
      position.push(Math.cos(a) * out, y, Math.sin(a) * out);
      hem.push(t);
      const p = 1 + i * seg + j;
      const q = 1 + i * seg + ((j + 1) % seg);
      if (!i) index.push(0, q, p);
      else index.push(p - seg, q - seg, p, p, q - seg, q);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  g.userData.hem = hem;
  return g;
}

// ------------------------------------------------------------------ the kit
const C = new T.Color();
const D = new T.Color();

/**
 * Collects painted parts and hands back one mesh per surface.
 * add(surface, geometry, color, { at, rot, scale, top, grain, paint })
 *   top    colour toward the top of the part
 *   grain  axis the wood grain follows: 'x' (default), 'y' or 'z'
 *   uv     true keeps the part's own texture coordinates
 *   paint  (color, index, position, normal) => void, for patterns
 */
export function createKit(rng) {
  const buckets = { wood: [], paint: [], shine: [], fur: [], bark: [] };
  const stack = [new T.Matrix4()];
  const kit = {
    /** Everything added inside `fn` is placed relative to this spot. */
    inside(at, turn, fn, scale = 1) {
      const m = new T.Matrix4().compose(V(...at), new T.Quaternion().setFromEuler(Array.isArray(turn) ? new T.Euler(...turn) : new T.Euler(0, turn, 0)), V(scale, scale, scale));
      stack.push(new T.Matrix4().multiplyMatrices(stack[stack.length - 1], m));
      fn();
      stack.pop();
    },
    add(surface, source, color, { at = [0, 0, 0], rot = [0, 0, 0], scale = 1, top = null, grain = 'x', paint = null, shade = true, uv: ownUv = false } = {}) {
      const own = source.userData;
      const g = source.index ? source.toNonIndexed() : source.clone();
      const from = source.index ? source.index.array : null;
      const pos = g.attributes.position;
      const nor = g.attributes.normal;
      const n = pos.count;
      const colors = new Float32Array(n * 3);
      const uv = new Float32Array(n * 2);
      g.computeBoundingBox();
      const { min, max } = g.boundingBox;
      const tall = Math.max(1e-4, max.y - min.y);
      const a = new T.Color(color);
      const b = new T.Color(top || color);
      const tone = 0.96 + rng() * 0.08;
      const [du, dv] = [rng(), rng()];
      const size = surface === 'wood' ? 1.15 : 1.6;
      const p = V(0, 0, 0);
      const q = V(0, 0, 0);
      for (let i = 0; i < n; i++) {
        p.fromBufferAttribute(pos, i);
        q.fromBufferAttribute(nor, i);
        const h = (p.y - min.y) / tall;
        C.lerpColors(a, b, h);
        const [ax, ay, az] = [Math.abs(q.x), Math.abs(q.y), Math.abs(q.z)];
        if (shade) {
          const worn = 1 - Math.max(ax, ay, az); // rounded edges catch the light
          C.multiplyScalar(tone * (0.84 + 0.18 * h + worn * 0.2 + 0.05 * q.y));
        }
        const k = from ? from[i] : i;
        if (own.shade) C.multiplyScalar(own.shade[k]);
        paint?.(C, k, p, q);
        colors.set([C.r, C.g, C.b], i * 3);
        if (ownUv) {
          uv.set([g.attributes.uv.getX(i), g.attributes.uv.getY(i)], i * 2);
          continue;
        }
        // Projected from the side it faces, at one scale for all parts, with the grain along the chosen axis
        const [x, y, z] = [p.x, p.y, p.z];
        let u;
        let v;
        if (grain === 'y') [u, v] = [y, ax > az ? z : x];
        else if (grain === 'z') [u, v] = [z, ax > ay ? y : x];
        else [u, v] = [ax > 0.8 ? z : x, ay > az ? z : y];
        uv.set([u * size + du, v * size * (surface === 'wood' ? 2 : 1) + dv], i * 2);
      }
      for (const key of Object.keys(g.attributes)) if (key !== 'position' && key !== 'normal') g.deleteAttribute(key);
      g.setAttribute('color', new T.BufferAttribute(colors, 3));
      g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      g.clearGroups();
      g.userData = {};
      const local = new T.Matrix4().compose(V(...at), new T.Quaternion().setFromEuler(new T.Euler(...rot)), Array.isArray(scale) ? V(...scale) : V(scale, scale, scale));
      g.applyMatrix4(local.premultiply(stack[stack.length - 1]));
      buckets[surface].push(g);
      return kit;
    },
    blossom(surface, r, color, heart, place) {
      const { petals, heart: middle } = blossomParts(r);
      petals.forEach((g) => kit.add(surface, g, color, place));
      return kit.add(surface, middle, heart, place);
    },
    /** One mesh per surface that was used, added to `parent`. */
    build(parent, materials) {
      return Object.entries(buckets).flatMap(([surface, list]) => {
        if (!list.length) return [];
        const mesh = new T.Mesh(mergeGeometries(list, false), materials[surface]);
        list.forEach((g) => g.dispose());
        list.length = 0;
        mesh.castShadow = mesh.receiveShadow = true;
        parent.add(mesh);
        return [mesh];
      });
    },
    /** The same for a large building: pieces are moved to world space and fall apart one by one in the ruined world. */
    buildShards(root, matrix, materials) {
      return Object.entries(buckets).flatMap(([surface, list]) => {
        if (!list.length) return [];
        const mesh = shardMesh(list, matrix, materials[surface]);
        list.length = 0;
        root.add(mesh);
        return [mesh];
      });
    }
  };
  return kit;
}

/** Joins pieces of one material into a world-space mesh whose parts can fall apart. Uses up the geometries. */
export function shardMesh(list, matrix, material) {
  const parts = list.map((source) => {
    const g = source.index ? source.toNonIndexed() : source;
    for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(key)) g.deleteAttribute(key);
    g.clearGroups();
    g.userData = {};
    return tagShard(g.applyMatrix4(matrix));
  });
  const mesh = new T.Mesh(mergeGeometries(parts, false), material);
  parts.forEach((g) => g.dispose());
  mesh.geometry.computeBoundingSphere();
  mesh.geometry.boundingSphere.radius += 3; // falling pieces leave the outline
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.layers.set(1); // the garden pond's mirror does not need the lake
  return mesh;
}

// ------------------------------------------------------------------ the stone platform
/** Keeps the part of a convex outline on one side of a line: dot(p, n) <= d. */
function cut(poly, nx, nz, d) {
  const out = [];
  poly.forEach(([x, z], i) => {
    const [x2, z2] = poly[(i + 1) % poly.length];
    const a = x * nx + z * nz - d;
    const b = x2 * nx + z2 * nz - d;
    if (a <= 0) out.push([x, z]);
    if (a * b < 0) out.push([x + ((x2 - x) * a) / (a - b), z + ((z2 - z) * a) / (a - b)]);
  });
  return out;
}

/** One worn slab: rounded corners, soft upper edge. */
function slab(poly, top, bottom, edge) {
  for (let k = 0; k < 2; k++) {
    poly = poly.flatMap(([x, z], i) => {
      const [x2, z2] = poly[(i + 1) % poly.length];
      return [[x * 0.78 + x2 * 0.22, z * 0.78 + z2 * 0.22], [x * 0.22 + x2 * 0.78, z * 0.22 + z2 * 0.78]];
    });
  }
  poly = poly.filter(([x, z], i) => Math.hypot(x - poly[(i + 1) % poly.length][0], z - poly[(i + 1) % poly.length][1]) > 0.006);
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
  const cz = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  const n = poly.length;
  const position = [];
  const index = [];
  [[0, bottom], [0, top - edge], [edge * 0.35, top - edge * 0.3], [edge * 1.3, top]].forEach(([inset, y]) => {
    for (const [x, z] of poly) {
      const d = Math.hypot(x - cx, z - cz) || 1;
      position.push(x - ((x - cx) / d) * inset, y, z - ((z - cz) / d) * inset);
    }
  });
  position.push(cx, top + 0.002, cz);
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < n; i++) {
      const a = r * n + i;
      const b = r * n + ((i + 1) % n);
      index.push(a, a + n, b, b, a + n, b + n);
    }
  }
  for (let i = 0; i < n; i++) index.push(3 * n + i, 4 * n, 3 * n + ((i + 1) % n));
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const STONES = ['#c9c0c4', '#bdb6c0', '#d6cbc4', '#b4b0bd', '#cfc6bd'];

/** Hand-laid paving: irregular slabs with moss in the joints. The top is at y = 0.055, like the old platform. */
export function paving(kit, rng, { rx = 1, rz = rx } = {}) {
  const seeds = [[(rng() - 0.5) * 0.14, (rng() - 0.5) * 0.14]];
  const ring = (n, r, turn) => {
    for (let i = 0; i < n; i++) {
      const a = turn + ((i + (rng() - 0.5) * 0.5) / n) * TAU;
      const d = r * (0.9 + rng() * 0.2);
      seeds.push([Math.cos(a) * d, Math.sin(a) * d]);
    }
  };
  ring(5, 0.44, rng() * TAU);
  ring(10, 0.86, rng() * TAU);
  const wobble = [rng() * TAU, rng() * TAU];
  const rim = (r) => Array.from({ length: 30 }, (_, i) => {
    const a = (i / 30) * TAU;
    const k = r * (1 + 0.035 * Math.sin(a * 3 + wobble[0]) + 0.025 * Math.sin(a * 5 + wobble[1]));
    return [Math.cos(a) * k, Math.sin(a) * k];
  });
  seeds.forEach(([x, z], i) => {
    let poly = rim(1);
    seeds.forEach(([x2, z2], j) => {
      if (i === j || !poly.length) return;
      const d = Math.hypot(x2 - x, z2 - z);
      const [nx, nz] = [(x2 - x) / d, (z2 - z) / d];
      poly = cut(poly, nx, nz, ((x + x2) / 2) * nx + ((z + z2) / 2) * nz - 0.02);
    });
    if (poly.length < 3) return;
    // Slabs near the middle carry the furniture and lie level; the outer ones have settled a little
    const settle = Math.hypot(x, z) > 0.7 ? rng() * 0.014 : rng() * 0.003;
    const g = slab(poly.map(([a, b]) => [a * rx, b * rz]), 0.055 - settle, -0.12, 0.02);
    kit.add('paint', g, STONES[Math.floor(rng() * STONES.length)], {
      shade: false,
      paint: (c, k, p, n) => {
        const up = T.MathUtils.smoothstep(n.y, 0.2, 0.95);
        c.multiplyScalar(0.62 + 0.36 * up + 0.05 * Math.sin(p.x * 9 + p.z * 7));
      }
    });
  });
  // Moss bed that shows in the joints and creeps out into the lawn
  const bed = new T.BufferGeometry();
  const edge = rim(1.07);
  const position = [0, 0.034, 0];
  const index = [];
  [[0.93, 0.034], [1, 0.012], [1.03, -0.12]].forEach(([k, y], r) => edge.forEach(([x, z], i) => {
    position.push(x * rx * k, y, z * rz * k);
    const [a, b] = [1 + r * 30 + i, 1 + r * 30 + ((i + 1) % 30)];
    if (!r) index.push(0, b, a);
    else index.push(a - 30, b - 30, a, a, b - 30, b);
  }));
  bed.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  bed.setIndex(index);
  bed.computeVertexNormals();
  kit.add('paint', bed, '#6f8f4a', { shade: false, paint: (c, k, p) => c.multiplyScalar(0.86 + 0.18 * Math.sin(p.x * 13 + 1) * Math.sin(p.z * 11)) });
}

/** A few small mossy rocks and flowers at the edge of a platform. clumps: [[angle, flower geometry | null], ...] */
export function dressEdge(g, lib, rng, clumps, { rx = 1, rz = rx } = {}) {
  const rocks = [];
  const flowers = new Map();
  for (const [a, flower] of clumps) {
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const out = 1.12;
    for (let i = 0; i < (flower ? 1 : 3); i++) {
      const size = (i ? 0.075 : 0.15) * (0.85 + rng() * 0.35);
      const [ox, oz] = i ? [(rng() - 0.5) * 0.42, (rng() - 0.5) * 0.42] : [0, 0];
      const rock = createCobbleGeometry(rng).scale(size * 1.25, size * 0.95, size).rotateY(rng() * TAU);
      rocks.push(rock.translate(c * rx * out + ox + c * 0.04, 0.01, s * rz * out + oz + s * 0.04));
    }
    if (!flower) continue;
    if (!flowers.has(flower)) flowers.set(flower, []);
    for (let i = 0; i < 5; i++) {
      const t = a + (rng() - 0.5) * 0.62;
      const r = 1.16 + rng() * 0.22;
      flowers.get(flower).push([Math.cos(t) * rx * r, -0.02, Math.sin(t) * rz * r, 0.6 + rng() * 0.22]);
    }
  }
  const mesh = new T.Mesh(mergeGeometries(rocks, false), lib.materials.boulderMat);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  for (const [geometry, places] of flowers) bunch(g, lib, rng, geometry, places);
}

/** Living flowers (they move in the wind) at places inside a prop: [[x, y, z, scale], ...] */
export function bunch(g, lib, rng, geometry, places) {
  const mesh = new T.InstancedMesh(geometry, lib.plants.flower, places.length);
  const o = new T.Object3D();
  places.forEach(([x, y, z, s, tiltX = 0, tiltZ = 0], i) => {
    o.position.set(x, y, z);
    o.rotation.set(tiltX, rng() * TAU, tiltZ);
    o.scale.setScalar(s);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    mesh.setColorAt(i, D.setScalar(0.96 + rng() * 0.08));
  });
  mesh.receiveShadow = true;
  mesh.layers.set(1); // not worth drawing twice for the pond's mirror
  mesh.computeBoundingSphere();
  g.add(mesh);
  return mesh;
}
