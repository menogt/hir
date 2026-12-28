import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Korean tiled roof (giwa) with modelled tile ribs, round eave tiles, ridges and upswept corners.
 *
 * Every point of the roof is described by `v` (0 = main ridge, 1 = eave) and `e` (0 = middle of a side,
 * 1 = hip line). Front and side slopes share the same formula, so they always meet on the hips.
 * With `gableV` > 0 the ends are gabled down to that height and hipped below it (paljak);
 * with 0 the roof is a plain hip.
 */

// The giwa texture holds this many tile columns / rows per uv unit (10 x 10 tiles, repeated 3.6 x 2.4)
export const GIWA_COLUMNS = 36;
export const GIWA_ROWS = 24;
export const CREST = 0.24; // where the sunlit crest sits inside one painted column
export const RIB = [0, 0.28, 0.36, 0.5, 0.64, 0.72]; // cross-section samples of one tile column

export function geometryFrom(position, uv, index) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function merge(parts) {
  const flat = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const g = mergeGeometries(flat, false);
  parts.forEach((p) => p.dispose());
  return g;
}

/** Rounded ridge of stacked tiles swept along a list of points; `taper` narrows the last few. */
export function sweepRidge(points, width, height, rowLen, taper = []) {
  const profile = [[-0.5, -0.25], [-0.5, 0.45], [-0.28, 0.9], [0, 1], [0.28, 0.9], [0.5, 0.45], [0.5, -0.25]];
  const shade = [0.74, 0.5, 0.3, CREST, 0.3, 0.5, 0.74];
  const position = [];
  const uv = [];
  const index = [];
  const dir = new T.Vector3();
  const n = profile.length;
  let along = 0;
  points.forEach((p, i) => {
    dir.subVectors(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]).setY(0).normalize();
    if (i) along += p.distanceTo(points[i - 1]);
    const size = taper[i - points.length + taper.length] ?? 1;
    profile.forEach(([a, b], k) => {
      position.push(p.x - dir.z * a * width * size, p.y + b * height * size, p.z + dir.x * a * width * size);
      uv.push(shade[k] / GIWA_COLUMNS, along / (rowLen * GIWA_ROWS));
    });
    if (i < points.length - 1) {
      for (let k = 0; k < n - 1; k++) {
        const q = i * n + k;
        index.push(q, q + 1, q + n, q + 1, q + n + 1, q + n);
      }
      const q = i * n; // underside
      index.push(q + n - 1, q, q + 2 * n - 1, q, q + n, q + 2 * n - 1);
    }
  });
  for (const [start, flip] of [[0, false], [(points.length - 1) * n, true]]) {
    for (let k = 1; k < n - 1; k++) index.push(start, start + (flip ? k : k + 1), start + (flip ? k + 1 : k));
  }
  return geometryFrom(position, uv, index);
}

export function createTiledRoof({
  width, // eave to eave
  depth,
  height, // eave to ridge
  ridgeLen,
  gableV = 0,
  lift = 0.45, // how far the corners sweep up (chuma)
  flare = 0.14, // and how far they reach outward
  pitch = 0.3, // spacing of the tile columns
  rowLen = 0.34,
  eaveY = 0.06,
  concave = 0.4,
  inner, // { w, d, y }: half size and height of the wall line the rafters start from
  rafterStep = 0.44,
  ridgeY = 0, // raises the main ridge's tiles, for a plaster band below them
  lite = null // fewer samples across a tile column, and simpler eave tiles and rafters
}) {
  const ribs = lite || RIB;
  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const ridgeHalf = ridgeLen * 0.5;
  const ribH = pitch * 0.23;

  const reachX = (v) => ridgeHalf + ((halfW - ridgeHalf) * (v - gableV)) / (1 - gableV);
  const edgeX = (v) => (v < gableV ? ridgeHalf : reachX(v));
  const profileY = (v) => eaveY + height * ((1 - concave) * (1 - v) + concave * (1 - v) * (1 - v));
  // side 'z': front/back slope, a = x. side 'x': end slopes, a = z.
  const point = (side, sign, a, v, out = new T.Vector3()) => {
    const limit = side === 'z' ? edgeX(v) : halfD * v;
    const e = limit > 1e-4 ? Math.min(1, Math.abs(a) / limit) : 1;
    const push = flare * Math.pow(e, 4) * Math.pow(v, 4);
    const y = profileY(v) + lift * Math.pow(e, 3) * Math.pow(v, 3);
    const across = a + Math.sign(a) * push;
    const down = sign * ((side === 'z' ? halfD * v : reachX(v)) + push);
    return side === 'z' ? out.set(across, y, down) : out.set(down, y, across);
  };
  const rib = (a) => {
    const t = Math.abs(a / pitch - Math.floor(a / pitch) - 0.5) / 0.22;
    return t < 1 ? ribH * Math.sqrt(1 - t * t) : 0;
  };
  const columnU = (a) => (a / pitch - 0.5 + CREST) / GIWA_COLUMNS;
  const slopeLen = Math.hypot(halfD, height);

  const tiles = [];
  const p = new T.Vector3();

  const slab = (side, sign, from, to, startV, rows) => {
    const cols = [from];
    for (let k = Math.floor(from / pitch); k <= Math.ceil(to / pitch); k++) {
      for (const s of ribs) {
        const a = (k + s) * pitch;
        if (a > from + 0.004 && a < to - 0.004) cols.push(a);
      }
    }
    cols.push(to);
    const position = [];
    const uv = [];
    const index = [];
    cols.forEach((a, i) => {
      const v0 = startV(a);
      for (let r = 0; r <= rows; r++) {
        const v = v0 + ((1 - v0) * r) / rows;
        point(side, sign, a, v, p);
        position.push(p.x, p.y + rib(a), p.z);
        uv.push(columnU(a), (v * slopeLen) / (rowLen * GIWA_ROWS));
        if (i < cols.length - 1 && r < rows) {
          const q = i * (rows + 1) + r;
          const n = q + rows + 1;
          if (side === 'z' ? sign > 0 : sign < 0) index.push(q, q + 1, n + 1, q, n + 1, n);
          else index.push(q, n + 1, q + 1, q, n, n + 1);
        }
      }
    });
    tiles.push(geometryFrom(position, uv, index));
  };
  const wingV = (a) => gableV + ((1 - gableV) * (Math.abs(a) - ridgeHalf)) / (halfW - ridgeHalf);
  for (const sign of [-1, 1]) {
    slab('z', sign, -ridgeHalf, ridgeHalf, () => 0, lite ? 6 : 8);
    slab('z', sign, -halfW, -ridgeHalf, wingV, lite ? 4 : 5);
    slab('z', sign, ridgeHalf, halfW, wingV, lite ? 4 : 5);
    // The end slopes tuck in under the gable
    slab('x', sign, -halfD, halfD, (a) => Math.max(0, gableV - 0.06, Math.abs(a) / halfD), lite ? 4 : 6);
  }

  // Eave edge: a thin tile lip, with a round end tile closing every rib
  const eave = (side, sign, half) => {
    const position = [];
    const uv = [];
    const index = [];
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const a = -half + (2 * half * i) / steps;
      point(side, sign, a, 1, p);
      position.push(p.x, p.y + 0.012, p.z, p.x, p.y - 0.09, p.z);
      uv.push(0.6 / GIWA_COLUMNS, 0.02, 0.6 / GIWA_COLUMNS, 0.03);
      if (i < steps) {
        const q = i * 2;
        if (side === 'z' ? sign > 0 : sign < 0) index.push(q, q + 1, q + 3, q, q + 3, q + 2);
        else index.push(q, q + 3, q + 1, q, q + 2, q + 3);
      }
    }
    tiles.push(geometryFrom(position, uv, index));

    const radius = pitch * 0.27;
    for (let k = Math.floor(-half / pitch); k <= half / pitch; k++) {
      const a = (k + 0.5) * pitch;
      if (Math.abs(a) > half - 0.06) continue;
      point(side, sign, a, 1, p);
      if (lite) {
        const face = new T.CircleGeometry(radius, 7);
        const fuv = face.attributes.uv;
        for (let i = 0; i < fuv.count; i++) fuv.setXY(i, (i ? 0.6 : CREST) / GIWA_COLUMNS, 0.5 / GIWA_ROWS);
        face.rotateY(side === 'z' ? (sign > 0 ? 0 : Math.PI) : (sign * Math.PI) / 2);
        tiles.push(face.translate(p.x + (side === 'x' ? sign * 0.02 : 0), p.y + ribH * 0.2, p.z + (side === 'z' ? sign * 0.02 : 0)));
        continue;
      }
      const disc = new T.CylinderGeometry(radius, radius, 0.05, 9, 1);
      const duv = disc.attributes.uv;
      for (let i = 0; i < duv.count; i++) duv.setXY(i, (i < 20 ? 0.6 : CREST + 0.04) / GIWA_COLUMNS, 0.5 / GIWA_ROWS);
      if (side === 'z') disc.rotateX(Math.PI / 2);
      else disc.rotateZ(Math.PI / 2);
      disc.translate(p.x + (side === 'x' ? sign * 0.012 : 0), p.y + ribH * 0.2, p.z + (side === 'z' ? sign * 0.012 : 0));
      tiles.push(disc);
    }
  };
  for (const sign of [-1, 1]) {
    eave('z', sign, halfW);
    eave('x', sign, halfD);
  }

  // Ridges: main (yongmaru), gable edges (naerimmaru) and hips (chunyeomaru) curling up at the corners
  const line = (count, at) => Array.from({ length: count + 1 }, (_, i) => at(i / count));
  const scale = pitch / 0.3;
  if (ridgeHalf > 0.3) {
    tiles.push(
      sweepRidge(
        line(18, (t) => {
          const s = t * 2 - 1;
          return new T.Vector3(s * (ridgeHalf + 0.06), profileY(0) + ridgeY + 0.02 + 0.2 * Math.pow(Math.abs(s), 5), 0);
        }),
        0.26 * scale,
        0.36 * scale,
        rowLen
      )
    );
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      if (gableV > 0) {
        const x = sx * (ridgeHalf - 0.05);
        tiles.push(
          sweepRidge(
            line(8, (t) => {
              const v = t * (gableV + 0.1);
              return new T.Vector3(x, profileY(v) + 0.05 + 0.1 * Math.pow(t, 8), sz * halfD * v);
            }),
            0.2 * scale,
            0.24 * scale,
            rowLen
          )
        );
      }
      const hip = line(10, (t) => point('z', sz, sx * edgeX(gableV + (1 - gableV) * t), gableV + (1 - gableV) * t).add(new T.Vector3(0, 0.04, 0)));
      const tip = hip[hip.length - 1];
      for (const [out, up] of [[0.07, 0.035], [0.14, 0.085], [0.2, 0.15]]) hip.push(tip.clone().add(new T.Vector3(sx * out, up, sz * out)));
      tiles.push(sweepRidge(hip, 0.18 * scale, 0.19 * scale, rowLen, [0.94, 0.8, 0.58]));
    }
  }

  // Boarded underside, following the swept eave from the wall line outward
  const soffit = [];
  const rafters = [];
  const rafterEnds = [];
  const from = new T.Vector3();
  const to = new T.Vector3();
  const pose = new T.Object3D();
  const under = (side, sign, half, innerHalf, innerOut) => {
    const position = [];
    const uv = [];
    const index = [];
    const steps = 20;
    for (let i = 0; i <= steps; i++) {
      const s = (i / steps) * 2 - 1;
      point(side, sign, s * half, 1, to);
      if (side === 'z') from.set(s * innerHalf, inner.y, sign * innerOut);
      else from.set(sign * innerOut, inner.y, s * innerHalf);
      position.push(from.x, from.y, from.z, to.x, to.y - 0.085, to.z);
      uv.push(s * half * 0.5, 0, s * half * 0.5, 0.5);
      if (i < steps) {
        const q = i * 2;
        if (side === 'z' ? sign > 0 : sign < 0) index.push(q, q + 3, q + 1, q, q + 2, q + 3);
        else index.push(q, q + 1, q + 3, q, q + 3, q + 2);
      }
    }
    soffit.push(geometryFrom(position, uv, index));

    const count = Math.round((2 * half) / rafterStep);
    for (let i = 0; i <= count; i++) {
      const s = (i / count) * 2 - 1;
      point(side, sign, s * half * 0.985, 1, to);
      if (side === 'z') from.set(s * innerHalf, inner.y, sign * innerOut);
      else from.set(sign * innerOut, inner.y, s * innerHalf);
      to.y -= 0.085;
      to.lerp(from, 0.09);
      from.y -= 0.055;
      to.y -= 0.055;
      const len = from.distanceTo(to);
      pose.position.copy(from).lerp(to, 0.5);
      pose.lookAt(to);
      pose.updateMatrix();
      const rafter = new T.BoxGeometry(0.1, 0.1, len);
      if (lite) rafter.setIndex([...rafter.index.array].filter((_, k) => k < 12 || (k >= 18 && k < 24))); // only the sides seen from below
      rafters.push(rafter.applyMatrix4(pose.matrix));
      pose.position.copy(to);
      pose.updateMatrix();
      rafterEnds.push((lite ? new T.PlaneGeometry(0.112, 0.112).translate(0, 0, 0.004) : new T.BoxGeometry(0.112, 0.112, 0.03)).applyMatrix4(pose.matrix));
    }
  };
  for (const sign of [-1, 1]) {
    under('z', sign, halfW, inner.w, inner.d);
    under('x', sign, halfD, inner.d, inner.w);
  }
  if (lite) soffit.push(new T.PlaneGeometry(inner.w * 2, inner.d * 2).rotateX(Math.PI / 2).translate(0, inner.y, 0));

  // Painted gable boards, set back under the roof edge
  const gables = [];
  if (gableV > 0) {
    for (const sx of [-1, 1]) {
      const x = sx * (ridgeHalf - 0.2);
      const outline = [];
      for (let i = 8; i >= -8; i--) {
        const v = (Math.abs(i) / 8) * (gableV + 0.02);
        outline.push([Math.sign(i) * halfD * v, profileY(v) - 0.02]);
      }
      const position = [x, profileY(gableV) - 0.05, 0];
      const uv = [0.5, 0];
      const index = [];
      outline.forEach(([z, y], i) => {
        position.push(x, y, z);
        uv.push(z, y);
        if (i) index.push(0, ...(sx > 0 ? [i, i + 1] : [i + 1, i]));
      });
      gables.push(geometryFrom(position, uv, index));
    }
  }

  return {
    tiles: merge(tiles),
    soffit: merge(soffit),
    rafters: merge(rafters),
    rafterEnds: merge(rafterEnds),
    gables: gables.length ? merge(gables) : null
  };
}

/**
 * Beam painted with dancheong: the pattern's end motifs always land on the posts.
 * `units` is how many painted spans the beam shows.
 */
export function createPaintedBeamGeometry(length, height, thickness, units = 1) {
  const g = new T.BoxGeometry(length, height, thickness);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const longFace = i >= 16; // BoxGeometry order: +x -x +y -y +z -z
    if (longFace) uv.setX(i, uv.getX(i) * 0.25 * units);
    else uv.setXY(i, 0.0875, 0.5); // plain sage ground
  }
  return g;
}
