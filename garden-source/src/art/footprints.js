import * as T from 'three';
import { getWalkableHeight, isOnBridge, waterSignedDistance } from '../../layout.js';
import { moodUniforms } from './materials.js';
import { isSheltered } from './shelter.js';

/** Footprints in the snow (Winter mood only): one instanced draw call, slowly filled in by the snowfall. */
const MAX = 220;
const LIFE = 40; // seconds
const STRIDE = 0.44;

export function createFootprints(scene) {
  const geo = new T.PlaneGeometry(0.17, 0.32).rotateX(-Math.PI / 2);
  const born = new T.InstancedBufferAttribute(new Float32Array(MAX).fill(-1e4), 1);
  geo.setAttribute('aBorn', born);
  const uniforms = { uTime: { value: 0 }, uWinter: moodUniforms.uWinter };
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `
      attribute float aBorn;
      uniform float uTime;
      varying vec2 vUv;
      varying float vFade;
      void main() {
        vUv = uv;
        vFade = 1.0 - smoothstep(0.35, 1.0, (uTime - aBorn) / ${LIFE.toFixed(1)});
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uWinter;
      varying vec2 vUv;
      varying float vFade;
      void main() {
        // Sole and heel pressed into the snow, with a pale rim on one side
        vec2 p = vUv - 0.5;
        float sole = length(p * vec2(2.7, 2.5) - vec2(0.0, 0.42));
        float heel = length(p * vec2(3.4, 3.4) + vec2(0.0, 1.12));
        float d = min(sole, heel + 0.28);
        float dent = smoothstep(0.82, 0.62, d);
        float rim = smoothstep(1.0, 0.86, d) - dent;
        float a = (dent * 0.46 + rim * 0.2) * vFade * uWinter;
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(vec3(0.16, 0.18, 0.36), vec3(0.75, 0.78, 0.94), rim), a);
      }
    `
  });
  const mesh = new T.InstancedMesh(geo, mat, MAX);
  mesh.name = 'Footprints';
  mesh.frustumCulled = false;
  mesh.layers.set(1);
  scene.add(mesh);

  const m = new T.Matrix4();
  const q = new T.Quaternion();
  const up = new T.Vector3(0, 1, 0);
  const one = new T.Vector3(1, 1, 1);
  const walkers = new Map(); // id -> { x, z, left }
  let next = 0;

  function step(id, pos, airborne, t) {
    const w = walkers.get(id);
    if (!w) return void walkers.set(id, { x: pos.x, z: pos.z, left: false });
    const [dx, dz] = [pos.x - w.x, pos.z - w.z];
    const d = Math.hypot(dx, dz);
    if (d < STRIDE) return;
    w.x = pos.x;
    w.z = pos.z;
    w.left = !w.left;
    if (d > 2.5 || airborne) return; // teleported or in the air
    const ground = getWalkableHeight(pos.x, pos.z, pos.y);
    if (Math.abs(pos.y - ground) > 0.25 || isSheltered(pos.x, pos.z, pos.y + 0.5)) return;
    if (waterSignedDistance(pos.x, pos.z) < 0.15 || isOnBridge(pos.x, pos.z)) return;
    const side = w.left ? 0.085 : -0.085;
    const [ux, uz] = [dx / d, dz / d];
    m.compose(new T.Vector3(pos.x + uz * side, ground + 0.02, pos.z - ux * side), q.setFromAxisAngle(up, Math.atan2(-ux, -uz)), one);
    mesh.setMatrixAt(next, m);
    mesh.instanceMatrix.needsUpdate = true;
    born.setX(next, t);
    born.needsUpdate = true;
    next = (next + 1) % MAX;
  }

  return {
    mesh,
    /** @param {{ id: string, position: T.Vector3, airborne?: boolean }[]} people */
    update(t, people) {
      uniforms.uTime.value = t;
      mesh.visible = moodUniforms.uWinter.value > 0.05;
      if (moodUniforms.uWinter.value < 0.6) return void walkers.clear();
      for (const p of people) step(p.id, p.position, !!p.airborne, t);
    },
    clear() {
      born.array.fill(-1e4);
      born.needsUpdate = true;
    }
  };
}
