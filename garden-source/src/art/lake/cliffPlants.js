import * as T from 'three';
import { createAzalea } from '../plants/index.js';
import { createGrassTuftGeometry } from '../foliageGeometry.js';
import { rockTop } from './waterfall.js';

/** Bushes, grass and one pine growing on the ledges of the waterfall cliff. Returns the meshes. */
export function plantCliff(parent, shape, lib, rng) {
  const { plants, materials } = lib;
  const o = new T.Object3D();
  const tint = new T.Color();
  const grow = (geometry, material, places, sink, shadow = false) => {
    const mesh = new T.InstancedMesh(geometry, material, places.length);
    places.forEach(([x, y, z, s], i) => {
      o.position.set(x, y - sink * s, z);
      o.rotation.set(0, rng() * Math.PI * 2, 0);
      o.scale.setScalar(s);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, tint.setScalar(0.94 + rng() * 0.1));
    });
    mesh.castShadow = shadow;
    mesh.layers.set(1);
    mesh.computeBoundingSphere();
    parent.add(mesh);
    return mesh;
  };
  const on = (list) => list.map(([x, z, s]) => [x, rockTop(shape, x, z), z, s]).filter((p) => p[1] !== null);

  const bushes = on([[-4.9, -0.7, 1.15], [-3.6, -0.3, 0.6], [-5.5, 1.9, 0.75], [5.5, 0.7, 1.05], [4.6, 2.1, 0.5], [-4.1, 4.3, 0.55], [5.0, 3.6, 0.85], [4.9, -2.6, 0.7], [-2.9, -3.9, 0.8], [-6.2, -0.3, 0.55]]);
  const tufts = [];
  for (let i = 0; i < 260 && tufts.length < 70; i++) {
    const [x, z] = [(rng() - 0.5) * 12.5, -4.6 + rng() * 10.6];
    if (Math.abs(x) < 2.5 && z > -5 && z < 8) continue; // the water's way
    const y = rockTop(shape, x, z);
    if (y === null || y < 1.9) continue;
    const flat = Math.abs((rockTop(shape, x + 0.25, z) ?? 0) - y) + Math.abs((rockTop(shape, x, z + 0.25) ?? 0) - y);
    if (flat < 0.25) tufts.push([x, y, z, 0.42 + rng() * 0.3]);
  }
  const meshes = [
    grow(createAzalea(rng).leaves, plants.shrub, bushes, 0.12),
    grow(createGrassTuftGeometry({ rng, blades: 9, base: '#4a7c2c', tip: '#9cc84f' }), materials.grassMat, tufts, 0.05)
  ];
  if (plants.pineModel) {
    const spot = on([[4.1, -1.1, 0.62]]);
    meshes.push(grow(plants.pineModel.wood, plants.pineBark, spot, 0.2, true), grow(plants.pineModel.leaves, plants.pine, spot, 0.2));
    // The same turn for wood and leaves
    meshes[2].getMatrixAt(0, o.matrix);
    meshes[3].setMatrixAt(0, o.matrix);
  }
  return meshes;
}
