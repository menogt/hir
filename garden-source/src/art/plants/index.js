import * as T from 'three';
import { createFoliageDepthMaterial } from '../foliageGeometry.js';
import { paintCherryCards, paintPineCards, paintMapleCards, paintShrubCards, paintCherryBark, paintPineBark, paintMapleBark } from './atlases.js';

export * from './species.js';
export * from './flowers.js';

/** Plant materials on top of the garden's shared shader: same wind, snow, moods and shadows as everything else. */
export function createPlantMaterials({ applyStylizedShader }, aniso = 4) {
  const leaf = (map, foliage, winter, wind = 0.04) => {
    const m = new T.MeshLambertMaterial({ map, alphaTest: 0.42, vertexColors: true });
    m.shadowSide = T.DoubleSide; // cards turn toward the light in the shadow pass: without this it throws them away
    applyStylizedShader(m, { wind: { usePosY: true, amp: wind, speed: 1.15 }, rimStrength: 0.04, rimColor: [1, 0.94, 0.92], coolShadowLift: 0.04, foliageBurn: true, foliage, winter });
    return m;
  };
  const wood = (maps, bumpScale, roughness) => {
    const m = new T.MeshStandardMaterial({ ...maps, bumpScale, vertexColors: true, roughness, metalness: 0 });
    applyStylizedShader(m, { rimStrength: 0.08, coolShadowLift: 0.05, foliageBurn: true, winter: { cover: 0.88, minY: 0.35 } });
    return m;
  };
  // Beds sink into the ground while Winter lays its snow
  const flower = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  applyStylizedShader(flower, { wind: { usePosY: true, amp: 0.07, speed: 1.5 }, rimStrength: 0, coolShadowLift: 0.03, foliageBurn: true, groundLit: true, winter: { frost: [0.8, 0.84, 0.8, 0.6], cover: 0.35, minY: 0.2, shrink: 1 } });
  return {
    flower,
    cherry: leaf(paintCherryCards(aniso), { wrap: 0.75, backlight: 0.85, backColor: [1.0, 0.78, 0.84] }, { frost: [0.95, 0.74, 0.86, 0.2], cover: 0.5, minY: 0.62, patchy: 0.6 }),
    pine: leaf(paintPineCards(aniso), { wrap: 0.8, backlight: 0.45, backColor: [0.95, 1.0, 0.6] }, { frost: [0.42, 0.6, 0.55, 0.3], cover: 0.92, minY: 0.66, patchy: 0.2 }, 0.022),
    maple: leaf(paintMapleCards(aniso), { wrap: 0.75, backlight: 1.0, backColor: [1.0, 0.62, 0.34] }, { frost: [0.8, 0.62, 0.6, 0.25], cover: 0.7, minY: 0.62, patchy: 0.4 }),
    shrub: leaf(paintShrubCards(aniso), { wrap: 0.75, backlight: 0.5, backColor: [0.95, 1.0, 0.62] }, { frost: [0.5, 0.62, 0.56, 0.3], cover: 0.8, minY: 0.6, patchy: 0.45 }, 0.014),
    cherryBark: wood(paintCherryBark(aniso), 0.5, 0.74),
    pineBark: wood(paintPineBark(aniso), 1.1, 0.92),
    mapleBark: wood(paintMapleBark(aniso), 0.5, 0.86)
  };
}

// Parts of the garden that are never all in view together: each gets its own mesh, so the rest can be skipped
const regionOf = ({ x, z }) => (x > 48 ? 'lake' : z < -27 ? 'north' : x < -8 ? 'west' : 'east');
const depthTwins = new Map();

/** Plants one geometry at many places: [{ x, y, z, turn, sx, sy, sz?, tint? }]. Returns the meshes. */
export function plantInstances(scene, geometry, material, places, { castShadow = false, receiveShadow = false, tinted = true, reflect = true } = {}) {
  const regions = new Map();
  for (const p of places) {
    const key = regionOf(p);
    if (!regions.has(key)) regions.set(key, []);
    regions.get(key).push(p);
  }
  const dummy = new T.Object3D();
  return [...regions.values()].map((list) => {
    const mesh = new T.InstancedMesh(geometry, material, list.length);
    list.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.turn, 0);
      dummy.scale.set(p.sx, p.sy ?? p.sx, p.sz ?? p.sx);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (tinted) mesh.setColorAt(i, p.tint);
    });
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    if (!reflect) mesh.layers.set(1); // left out of the pond's mirror
    if (castShadow && geometry.attributes.aCard) {
      if (!depthTwins.has(material)) depthTwins.set(material, createFoliageDepthMaterial(material.map, material.alphaTest));
      mesh.customDepthMaterial = depthTwins.get(material);
    }
    mesh.computeBoundingSphere();
    scene.add(mesh);
    return mesh;
  });
}
