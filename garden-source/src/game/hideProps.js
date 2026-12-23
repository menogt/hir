import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Things a hider can turn into. All share one vertex-coloured material, so a disguise costs one draw call. */
export const HIDE_FORMS = [
  { id: 'bush', icon: '🌿', label: 'a bush' },
  { id: 'rock', icon: '🪨', label: 'a rock' },
  { id: 'lantern', icon: '🏮', label: 'a stone lantern' },
  { id: 'jar', icon: '🏺', label: 'an onggi jar' },
  { id: 'snowman', icon: '⛄', label: 'a snowman' },
  { id: 'gift', icon: '🎁', label: 'a present' }
];

function part(geometry, color, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, turn = 0) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  g.deleteAttribute('uv');
  g.scale(sx, sy, sz);
  if (turn) g.rotateY(turn);
  g.translate(x, y, z);
  const c = new T.Color(color);
  const n = g.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new T.BufferAttribute(colors, 3));
  return g;
}

/** Push the corners of a ball around so it looks grown or weathered; shared corners move together. */
function rough(detail, amount, seed) {
  const g = new T.IcosahedronGeometry(1, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 1 + (Math.sin(x * 7.3 + seed) * Math.cos(y * 6.1 - seed * 2) + Math.sin(z * 8.7 + seed * 3)) * amount;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}

const BUILD = {
  bush() {
    const blobs = [[0, 0.42, 0, 0.56], [0.42, 0.32, 0.1, 0.38], [-0.4, 0.34, 0.14, 0.4], [0.08, 0.34, 0.4, 0.4], [-0.1, 0.32, -0.4, 0.4]];
    return blobs.map(([x, y, z, r], i) => part(rough(3, 0.07, i * 2.1), ['#4e6b45', '#5d7a4e', '#567349'][i % 3], x, y, z, r, r * 0.85, r));
  },
  rock: () => [part(rough(1, 0.09, 4), '#85888a', 0, 0.3, 0, 0.66, 0.5, 0.56), part(rough(1, 0.1, 9), '#74787c', 0.5, 0.14, 0.24, 0.27, 0.22, 0.25)],
  lantern: () => [
    part(new T.CylinderGeometry(0.3, 0.36, 0.16, 8), '#6e7376', 0, 0.08),
    part(new T.CylinderGeometry(0.12, 0.15, 0.62, 8), '#8a8d8f', 0, 0.46),
    part(new T.CylinderGeometry(0.29, 0.2, 0.12, 8), '#6e7376', 0, 0.82),
    part(new T.BoxGeometry(0.32, 0.3, 0.32), '#8a8d8f', 0, 1.02),
    part(new T.BoxGeometry(0.2, 0.2, 0.34), '#ffd9a0', 0, 1.02),
    part(new T.BoxGeometry(0.34, 0.2, 0.2), '#ffd9a0', 0, 1.02),
    part(new T.CylinderGeometry(0.08, 0.46, 0.22, 4), '#6e7376', 0, 1.28, 0, 1, 1, 1, Math.PI / 4),
    part(new T.SphereGeometry(0.08, 8, 6), '#8a8d8f', 0, 1.44)
  ],
  jar: () => [
    part(new T.LatheGeometry([[0, 0], [0.26, 0], [0.4, 0.22], [0.46, 0.5], [0.4, 0.78], [0.3, 0.9], [0.34, 0.95], [0, 0.95]].map((q) => new T.Vector2(...q)), 16), '#5b3a29'),
    part(new T.CylinderGeometry(0.3, 0.36, 0.1, 16), '#6d4833', 0, 1.0),
    part(new T.SphereGeometry(0.08, 8, 6), '#6d4833', 0, 1.08)
  ],
  snowman: () => [
    part(rough(2, 0.02, 1), '#e9eef6', 0, 0.36, 0, 0.42, 0.39, 0.42),
    part(rough(2, 0.02, 5), '#e9eef6', 0, 0.88, 0, 0.31, 0.29, 0.31),
    part(rough(2, 0.02, 7), '#e9eef6', 0, 1.27, 0, 0.23),
    part(new T.TorusGeometry(0.2, 0.055, 6, 14).rotateX(Math.PI / 2), '#a8352d', 0, 1.09),
    part(new T.ConeGeometry(0.035, 0.18, 6).rotateX(Math.PI / 2), '#d8833a', 0, 1.27, 0.29),
    ...[-0.08, 0.08].map((x) => part(new T.SphereGeometry(0.028, 6, 5), '#22201f', x, 1.34, 0.2)),
    part(new T.CylinderGeometry(0.26, 0.26, 0.03, 12), '#2a2830', 0, 1.46),
    part(new T.CylinderGeometry(0.15, 0.17, 0.2, 12), '#2a2830', 0, 1.56)
  ],
  gift: () => [
    part(new T.BoxGeometry(0.72, 0.6, 0.72), '#a8352d', 0, 0.3),
    part(new T.BoxGeometry(0.735, 0.61, 0.13), '#e3b254', 0, 0.3),
    part(new T.BoxGeometry(0.13, 0.61, 0.735), '#e3b254', 0, 0.3),
    ...[-1, 1].map((d) => part(new T.TorusGeometry(0.13, 0.045, 5, 12), '#e3b254', d * 0.13, 0.68, 0, 1, 0.7, 1, d * 0.4))
  ]
};

export function createHideProp(scene, lib) {
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 });
  lib.applyStylizedShader(material, { rimStrength: 0.1, coolShadowLift: 0.08, winter: { cover: 0.94, minY: 0.35, patchy: 0.15 } }); // snowed on like everything around it
  const geometries = { bush: mergeGeometries(BUILD.bush()) };
  const mesh = new T.Mesh(geometries.bush, material);
  mesh.name = 'HideDisguise';
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.visible = false;
  scene.add(mesh);
  return {
    show(form, x, y, z, yaw) {
      if (!BUILD[form]) return;
      mesh.geometry = geometries[form] ||= mergeGeometries(BUILD[form]());
      mesh.position.set(x, y, z);
      mesh.rotation.y = yaw;
      mesh.visible = true;
    },
    hide() {
      mesh.visible = false;
    }
  };
}
