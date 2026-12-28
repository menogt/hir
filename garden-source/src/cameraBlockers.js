// CAMERA BLOCKERS — the nearest wall, pillar or roof between the player and the camera.
// The buildings are merged into a few huge meshes, so testing them one by one means testing every triangle in
// the garden on every frame. Their triangles are sorted once into squares on the ground instead, and a
// sightline of a few metres only looks into the squares it passes.
import * as T from 'three';

const CELL = 2; // metres

/** @param {T.Mesh[]} meshes solid meshes that never move */
export function createCameraBlockers(meshes) {
  const seen = new T.Raycaster().layers; // the same layer rule as a ray test
  const solid = meshes.filter((m) => m.layers.test(seen));
  const v = new T.Vector3();
  const sources = solid.map((m) => {
    m.updateWorldMatrix(true, false);
    const { index, attributes } = m.geometry;
    return { m, index, position: attributes.position, count: Math.floor((index || attributes.position).count / 3) };
  });
  const total = sources.reduce((n, s) => n + s.count, 0);

  // Corners in world space, and per triangle which faces count (1 front, -1 back, 0 both)
  const corners = new Float32Array(total * 9);
  const facing = new Int8Array(total);
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  let tri = 0;
  for (const { m, index, position, count } of sources) {
    const mirrored = m.matrixWorld.determinant() < 0 ? -1 : 1;
    const side = m.material.side === T.DoubleSide ? 0 : m.material.side === T.BackSide ? -mirrored : mirrored;
    for (let i = 0; i < count; i++, tri++) {
      facing[tri] = side;
      for (let k = 0; k < 3; k++) {
        v.fromBufferAttribute(position, index ? index.getX(i * 3 + k) : i * 3 + k).applyMatrix4(m.matrixWorld);
        v.toArray(corners, tri * 9 + k * 3);
        if (v.x < minX) minX = v.x;
        if (v.x > maxX) maxX = v.x;
        if (v.z < minZ) minZ = v.z;
        if (v.z > maxZ) maxZ = v.z;
      }
    }
  }
  if (!total) return { nearest: () => Infinity, triangles: 0 };

  const cols = Math.floor((maxX - minX) / CELL) + 1;
  const rows = Math.floor((maxZ - minZ) / CELL) + 1;
  const col = (x) => Math.min(cols - 1, Math.max(0, Math.floor((x - minX) / CELL)));
  const row = (z) => Math.min(rows - 1, Math.max(0, Math.floor((z - minZ) / CELL)));
  /** Calls visit(square) for every square a triangle's outline box touches. */
  const eachSquare = (t, visit) => {
    const o = t * 9;
    const c0 = col(Math.min(corners[o], corners[o + 3], corners[o + 6]));
    const c1 = col(Math.max(corners[o], corners[o + 3], corners[o + 6]));
    const r0 = row(Math.min(corners[o + 2], corners[o + 5], corners[o + 8]));
    const r1 = row(Math.max(corners[o + 2], corners[o + 5], corners[o + 8]));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) visit(r * cols + c);
  };
  const start = new Uint32Array(cols * rows + 1);
  for (let t = 0; t < total; t++) eachSquare(t, (s) => start[s + 1]++);
  for (let s = 0; s < cols * rows; s++) start[s + 1] += start[s];
  const list = new Uint32Array(start[cols * rows]);
  const fill = start.slice(0, -1);
  for (let t = 0; t < total; t++) eachSquare(t, (s) => (list[fill[s]++] = t));

  /** Distance along the ray to triangle t, or Infinity. */
  const hit = (t, p, d) => {
    const o = t * 9;
    const ax = corners[o];
    const ay = corners[o + 1];
    const az = corners[o + 2];
    const ux = corners[o + 3] - ax;
    const uy = corners[o + 4] - ay;
    const uz = corners[o + 5] - az;
    const wx = corners[o + 6] - ax;
    const wy = corners[o + 7] - ay;
    const wz = corners[o + 8] - az;
    const px = d.y * wz - d.z * wy;
    const py = d.z * wx - d.x * wz;
    const pz = d.x * wy - d.y * wx;
    const det = ux * px + uy * py + uz * pz; // above zero: the ray meets the front
    if (det === 0 || det * facing[t] < 0) return Infinity;
    const sx = p.x - ax;
    const sy = p.y - ay;
    const sz = p.z - az;
    const a = (sx * px + sy * py + sz * pz) / det;
    if (a < 0 || a > 1) return Infinity;
    const qx = sy * uz - sz * uy;
    const qy = sz * ux - sx * uz;
    const qz = sx * uy - sy * ux;
    const b = (d.x * qx + d.y * qy + d.z * qz) / det;
    if (b < 0 || a + b > 1) return Infinity;
    return (wx * qx + wy * qy + wz * qz) / det;
  };

  return {
    triangles: total,
    /** Distance to the first surface between `from` and `to` metres along the ray, or Infinity. */
    nearest(origin, direction, from, to) {
      const ex = origin.x + direction.x * to;
      const ez = origin.z + direction.z * to;
      if (Math.max(origin.x, ex) < minX || Math.min(origin.x, ex) > maxX || Math.max(origin.z, ez) < minZ || Math.min(origin.z, ez) > maxZ) return Infinity;
      const c0 = col(Math.min(origin.x, ex));
      const c1 = col(Math.max(origin.x, ex));
      const r0 = row(Math.min(origin.z, ez));
      const r1 = row(Math.max(origin.z, ez));
      let best = Infinity;
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const s = r * cols + c;
          for (let k = start[s]; k < start[s + 1]; k++) {
            const distance = hit(list[k], origin, direction);
            if (distance >= from && distance <= to && distance < best) best = distance;
          }
        }
      }
      return best;
    }
  };
}
