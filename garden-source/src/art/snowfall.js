import * as T from 'three';
import { moodUniforms } from './materials.js';
import { SHELTER_GLSL, shelterUniforms } from './shelter.js';

/**
 * Snowfall in one Points draw call, moved entirely on the GPU.
 *
 * The flakes live in a box that travels with the camera: a flake leaving one side comes back in on the
 * other, so it snows wherever the player goes. In the Winter mood every flake falls; the other moods
 * keep only a light flurry. Flakes under a roof (see shelter.js) are not drawn.
 */
const BOX = new T.Vector3(44, 18, 44);
const FLURRY = 0.2; // share of the flakes that falls outside the Winter mood

export function createSnowfallSystem(scene, { mobile = false, reduced = false } = {}) {
  const maxFlakes = mobile ? 1900 : 4200;
  let seed = 12252026;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const position = new Float32Array(maxFlakes * 3);
  const flake = new Float32Array(maxFlakes * 4); // size, fall speed, phase, order (0..1)
  for (let i = 0; i < maxFlakes; i++) {
    position.set([rng() * BOX.x, rng() * BOX.y, rng() * BOX.z], i * 3);
    // Mostly fine powder, some fuller flakes, now and then a big soft one
    const roll = rng();
    const size = roll < 0.66 ? 0.5 + rng() * 0.4 : roll < 0.94 ? 0.9 + rng() * 0.6 : 1.6 + rng() * 0.7;
    flake.set([size, 0.55 + size * 0.42 + rng() * 0.35, rng() * Math.PI * 2, rng()], i * 4);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(position, 3));
  geo.setAttribute('aFlake', new T.BufferAttribute(flake, 4));

  const uniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uCalm: { value: reduced ? 1 : 0 },
    uOpacity: { value: 0.9 },
    uWinter: moodUniforms.uWinter,
    ...shelterUniforms
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec4 aFlake;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uCalm;
      uniform float uWinter;
      varying float vAlpha;
      varying vec2 vStar; // six-armed flake: amount, turn
      ${SHELTER_GLSL}
      void main() {
        const vec3 box = vec3(${BOX.toArray().map((v) => v.toFixed(1)).join(', ')});
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = 1.0;
        vAlpha = 0.0;
        if (aFlake.w > mix(${FLURRY.toFixed(2)}, 1.0, uWinter)) return;

        float t = uTime * mix(1.0, 0.25, uCalm);
        float gust = sin(t * 0.21) * 0.6 + sin(t * 0.083 + 1.7) * 0.4;
        vec3 p = position;
        p.y -= t * aFlake.y;
        p.x += t * 0.32 + gust * 1.6 + sin(t * 0.9 + aFlake.z) * 0.32;
        p.z += sin(t * 0.13) * 1.4 + cos(t * 0.7 + aFlake.z * 1.7) * 0.28;
        // Wrap into the box around the camera
        vec3 corner = cameraPosition - box * vec3(0.5, 0.42, 0.5);
        p = corner + mod(p - corner, box);
        if (openSky(p) < 0.5) return;

        vec4 mv = viewMatrix * vec4(p, 1.0);
        float dist = -mv.z;
        gl_Position = projectionMatrix * mv;
        float px = aFlake.x * 62.0 * uPixelRatio / max(0.8, dist);
        gl_PointSize = clamp(px, 1.6, 17.0 * uPixelRatio);
        // The largest flakes show their six arms when they drift close by
        vStar = vec2(step(1.6, aFlake.x) * smoothstep(9.0, 15.0, px / uPixelRatio), aFlake.z + t * 0.4 * sign(sin(aFlake.z)));
        gl_PointSize *= 1.0 + 0.9 * vStar.x;
        // Soft at the edges of the box and right in front of the lens
        vec2 edge = abs(p.xz - cameraPosition.xz) / (box.xz * 0.5);
        vAlpha = smoothstep(0.5, 1.6, dist) * (1.0 - smoothstep(0.72, 1.0, max(edge.x, edge.y)));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vAlpha;
      varying vec2 vStar;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        float shape = smoothstep(0.5, 0.12, d);
        if (vStar.x > 0.01) {
          float a = mod(atan(p.y, p.x) + vStar.y, 1.0472) - 0.5236;
          vec2 q = d * vec2(cos(a), abs(sin(a))) * 2.0; // along one arm, and away from it
          float arm = smoothstep(0.075, 0.03, q.y) * step(q.x, 0.94);
          float twig = smoothstep(0.07, 0.025, abs(q.y - (q.x - 0.48) * 0.9)) * step(0.48, q.x) * step(q.x, 0.74);
          twig = max(twig, smoothstep(0.06, 0.02, abs(q.y - (q.x - 0.2) * 0.9)) * step(0.2, q.x) * step(q.x, 0.4));
          shape = mix(shape, max(arm, twig) * 0.95 + smoothstep(0.5, 0.0, d) * 0.16, vStar.x);
        }
        float alpha = shape * vAlpha * uOpacity;
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(vec3(0.97, 0.985, 1.0), alpha);
      }
    `
  });

  const points = new T.Points(geo, mat);
  points.name = 'Snowfall';
  points.frustumCulled = false;
  points.layers.set(1); // not drawn again in the pond reflection
  scene.add(points);

  return {
    points,
    setQuality(level, pixelRatio = 1) {
      uniforms.uPixelRatio.value = pixelRatio;
      geo.setDrawRange(0, Math.floor(maxFlakes * (level === 'low' ? 0.35 : level === 'medium' ? 0.65 : 1)));
    },
    update(t) {
      uniforms.uTime.value = t;
    }
  };
}
