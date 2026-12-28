import * as T from 'three';
import { CREST, GIWA_COLUMNS, GIWA_ROWS, RIB, geometryFrom, merge, sweepRidge } from '../roof.js';

/**
 * Tiled roof over a regular polygon, with the same tile ribs, round eave tiles, ridges and upswept corners as
 * createTiledRoof. Side 0 faces +z. `radius` and `inner` are measured to the middle of a side; with `inner` > 0
 * the roof is a skirt around a storey above. Returns one geometry per side, so the sides can fall separately.
 */
export function createPolygonRoof({ sides = 8, radius, inner = 0, height, lift = 0.4, flare = 0.2, pitch = 0.3, rowLen = 0.34, concave = 0.45, rows = 7, wall, rafterStep = 0.46 }) {
  const slope = Math.tan(Math.PI / sides);
  const ribH = pitch * 0.23;
  const reach = (v) => inner + (radius - inner) * v;
  const profileY = (v) => height * ((1 - concave) * (1 - v) + concave * (1 - v) * (1 - v));
  const point = (a, v, out = new T.Vector3()) => {
    const limit = reach(v) * slope;
    const e = limit > 1e-4 ? Math.min(1, Math.abs(a) / limit) : 1;
    const push = flare * Math.pow(e, 4) * Math.pow(v, 4);
    return out.set(a + Math.sign(a) * push * slope, profileY(v) + lift * Math.pow(e, 3) * Math.pow(v, 3), reach(v) + push);
  };
  const rib = (a) => {
    const t = Math.abs(a / pitch - Math.floor(a / pitch) - 0.5) / 0.22;
    return t < 1 ? ribH * Math.sqrt(1 - t * t) : 0;
  };
  const half = radius * slope;
  const slopeLen = Math.hypot(radius - inner, height);
  const p = new T.Vector3();

  const tiles = [];
  // ---- one slope
  {
    const cols = [-half];
    for (let k = Math.floor(-half / pitch); k <= Math.ceil(half / pitch); k++) {
      for (const s of RIB) {
        const a = (k + s) * pitch;
        if (a > -half + 0.004 && a < half - 0.004) cols.push(a);
      }
    }
    cols.push(half);
    const position = [];
    const uv = [];
    const index = [];
    cols.forEach((a, i) => {
      const v0 = Math.min(1, Math.max(0, (Math.abs(a) / slope - inner) / (radius - inner)));
      for (let r = 0; r <= rows; r++) {
        const v = v0 + ((1 - v0) * r) / rows;
        point(a, v, p);
        position.push(p.x, p.y + rib(a), p.z);
        uv.push((a / pitch - 0.5 + CREST) / GIWA_COLUMNS, (v * slopeLen) / (rowLen * GIWA_ROWS));
        if (i < cols.length - 1 && r < rows) {
          const q = i * (rows + 1) + r;
          const n = q + rows + 1;
          index.push(q, q + 1, n + 1, q, n + 1, n);
        }
      }
    });
    tiles.push(geometryFrom(position, uv, index));
  }
  // ---- eave edge with a round tile closing every rib
  {
    const position = [];
    const uv = [];
    const index = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      point(-half + (2 * half * i) / steps, 1, p);
      position.push(p.x, p.y + 0.012, p.z, p.x, p.y - 0.09, p.z);
      uv.push(0.6 / GIWA_COLUMNS, 0.02, 0.6 / GIWA_COLUMNS, 0.03);
      if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
    }
    tiles.push(geometryFrom(position, uv, index));
    const r = pitch * 0.27;
    for (let k = Math.floor(-half / pitch); k <= half / pitch; k++) {
      const a = (k + 0.5) * pitch;
      if (Math.abs(a) > half - 0.06) continue;
      point(a, 1, p);
      const disc = new T.CylinderGeometry(r, r, 0.05, 8, 1);
      const duv = disc.attributes.uv;
      for (let i = 0; i < duv.count; i++) duv.setXY(i, (i < 18 ? 0.6 : CREST + 0.04) / GIWA_COLUMNS, 0.5 / GIWA_ROWS);
      tiles.push(disc.rotateX(Math.PI / 2).translate(p.x, p.y + ribH * 0.2, p.z + 0.012));
    }
  }
  // ---- the ridge on one corner, curling up at its end, and the ridge along the foot of the upper storey
  const scale = pitch / 0.3;
  const hip = Array.from({ length: 11 }, (_, i) => point(reach(i / 10) * slope, i / 10).add(new T.Vector3(0, 0.04, 0)));
  const tip = hip[hip.length - 1];
  const out = new T.Vector3(slope, 0, 1).normalize();
  for (const [far, up] of [[0.1, 0.035], [0.2, 0.09], [0.29, 0.165]]) hip.push(tip.clone().addScaledVector(out, far).add(new T.Vector3(0, up, 0)));
  tiles.push(sweepRidge(hip, 0.19 * scale, 0.21 * scale, rowLen, [0.94, 0.8, 0.58]));
  if (inner > 0.4) tiles.push(sweepRidge([-1, 0, 1].map((s) => new T.Vector3(s * inner * slope * 1.02, height + 0.02, inner + 0.05)), 0.22, 0.24, rowLen));

  // ---- boarded underside and rafters, from the wall line out to the eave
  const soffit = [];
  const rafters = [];
  const ends = [];
  const from = new T.Vector3();
  const to = new T.Vector3();
  const pose = new T.Object3D();
  const inHalf = wall.r * slope;
  {
    const position = [];
    const uv = [];
    const index = [];
    for (let i = 0; i <= 12; i++) {
      const s = (i / 12) * 2 - 1;
      point(s * half, 1, to);
      position.push(s * inHalf, wall.y, wall.r, to.x, to.y - 0.085, to.z);
      uv.push(0, 0, 0, 0);
      if (i < 12) index.push(i * 2, i * 2 + 3, i * 2 + 1, i * 2, i * 2 + 2, i * 2 + 3);
    }
    soffit.push(geometryFrom(position, uv, index));
  }
  const count = Math.round((2 * half) / rafterStep);
  for (let i = 0; i < count; i++) {
    const s = ((i + 0.5) / count) * 2 - 1;
    point(s * half * 0.985, 1, to);
    from.set(s * inHalf, wall.y - 0.055, wall.r);
    to.y -= 0.14;
    to.lerp(from, 0.06);
    pose.position.copy(from).lerp(to, 0.5);
    pose.lookAt(to);
    pose.updateMatrix();
    rafters.push(new T.BoxGeometry(0.1, 0.1, from.distanceTo(to)).applyMatrix4(pose.matrix));
    pose.position.copy(to);
    pose.updateMatrix();
    ends.push(new T.BoxGeometry(0.115, 0.115, 0.04).applyMatrix4(pose.matrix));
  }
  return { tiles: merge(tiles), soffit: merge(soffit), rafters: merge(rafters), ends: merge(ends) };
}
