import * as T from 'three';

/**
 * Surfaces of the Very High preset: relief from normal maps, broken-up roughness, damp stone, light through
 * petals and paper. Each surface material has a second shader for this; the other presets never run any of it.
 */

/** Which set of surface shaders is compiled and shown right now. */
export const surface = { cinematic: false };

export const cineUniforms = {
  uCineSun: { value: new T.Vector3(0, 1, 0) }, // toward the sun, world space
  uCineSunColor: { value: new T.Color(1, 1, 1) },
  uCineSky: { value: new T.Color(0.5, 0.6, 0.8) },
  uCineGlow: { value: 1 }, // how strongly paper doors and lanterns shine: little by day, a lot at dusk
  uCineTime: { value: 0 },
  uCineWaves: { value: null } // r = caustic light net, gb = slope of the wavelets
};

/** Slope of the water surface, used by the water itself and by the ray-marched reflections, so both agree. */
export const CINE_WAVE_GLSL = /* glsl */ `
  vec2 cineWave(sampler2D waves, vec2 p, float t) {
    vec2 a = texture2D(waves, p * 0.115 + vec2(0.013, 0.008) * t).gb - 0.5;
    vec2 b = texture2D(waves, p.yx * 0.27 - vec2(0.011, 0.019) * t).bg - 0.5;
    return a * 0.62 + b * 0.38;
  }`;

const NOISE = /* glsl */ `
  float cineHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float cineNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(cineHash(i), cineHash(i + vec2(1.0, 0.0)), f.x), mix(cineHash(i + vec2(0.0, 1.0)), cineHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }`;

/**
 * Adds the Very High response to a surface shader that already has the shared painterly edits.
 * look: { damp: 0..1 patches that mirror their surroundings, wetEdge: shiny at the water line,
 *         gloss: roughness multiplier, glow: lamp-lit paper, leaf: thin blades that let the sun through }
 */
export function addCineSurface(shader, look = {}, { rimStrength = 0.16, winter = false } = {}) {
  let f = shader.fragmentShader;
  f = `uniform vec3 uCineSun;\nuniform vec3 uCineSunColor;\nuniform vec3 uCineSky;\nuniform float uCineGlow;\n${NOISE}\n` + f;

  if (!f.includes('#include <roughnessmap_fragment>')) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n    const float cineMirror = 0.0;');
  f = f.replace(
    '#include <roughnessmap_fragment>',
    `#include <roughnessmap_fragment>
    float cineMirror = 0.0;
    {
      vec2 cp = vAlbWorldPos.xz + vAlbWorldPos.y * vec2(0.71, 0.43);
      float fine = cineNoise(cp * 7.3) * 0.6 + cineNoise(cp * 19.0) * 0.4;
      float broad = cineNoise(cp * 0.42) * 0.65 + cineNoise(cp * 1.35) * 0.35;
      roughnessFactor = clamp(roughnessFactor * ${(look.gloss ?? 1).toFixed(2)} * (0.72 + 0.5 * fine), 0.06, 1.0);
      float up = smoothstep(0.80, 0.97, vAlbWorldNormal.y);
      ${look.wetEdge ? `
      // Stone that the water keeps wetting: dark and glossy up to a hand's width above the surface
      float wetLine = 1.0 - smoothstep(-0.10, 0.10 + 0.16 * broad, vAlbWorldPos.y);
      roughnessFactor = mix(roughnessFactor, 0.10 + 0.08 * fine, wetLine);
      diffuseColor.rgb *= mix(1.0, 0.55, wetLine);` : ''}
      ${look.damp ? `
      // Paving that dries in patches
      float damp = smoothstep(0.40, 0.66, broad + (fine - 0.5) * 0.10) * up * ${look.damp.toFixed(2)};
      ${winter ? 'damp *= 1.0 - 0.75 * uWinter;' : ''}
      roughnessFactor = mix(roughnessFactor, 0.20 + 0.16 * fine, damp);
      diffuseColor.rgb *= mix(1.0, 0.66, damp);
      vec3 toEye = normalize(cameraPosition - vAlbWorldPos);
      cineMirror = damp * (0.06 + 0.94 * pow(1.0 - clamp(toEye.y, 0.0, 1.0), 4.0)) * (1.0 - uCataclysm);` : ''}
    }`
  );
  if (look.glow) f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n    totalEmissiveRadiance *= uCineGlow;');
  if (look.leaf) {
    f = f.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      {
        float through = pow(clamp(dot(-normalize(cameraPosition - vAlbWorldPos), uCineSun) * 0.55 + 0.45, 0.0, 1.0), 3.0);
        reflectedLight.directDiffuse += uCineSunColor * diffuseColor.rgb * RECIPROCAL_PI * through * ${look.leaf.toFixed(2)} * vec3(1.0, 1.05, 0.55) * (1.0 - uCataclysm);
      }`
    );
  }
  // Petals and needles: more of the sun shining through, less of the even light that flattens a crown
  f = f.replace('folThrough * (1.0 + 0.7 * uGolden)', 'folThrough * (1.75 + 0.35 * uGolden)');
  f = f.replace('reflectedLight.indirectDiffuse += diffuseColor.rgb * mix(', 'reflectedLight.indirectDiffuse += 0.62 * diffuseColor.rgb * mix(');
  // How much a pixel mirrors travels in the unused alpha channel, for the reflection rays
  f = f.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n    #ifdef OPAQUE\n      gl_FragColor.a = 1.0 - cineMirror;\n    #endif');
  // Plain light instead of painted light: only a trace of the painted bands stays
  f = f.replace('float painted = 1.0 - uGolden;', 'float painted = 0.14 * (1.0 - uGolden);');
  f = f.replace(
    /gl_FragColor\.rgb \+= albRim \* albFres[^\n]*\n/,
    `{
          float edge = pow(1.0 - clamp(dot(albN, albV), 0.0, 1.0), 4.0);
          float sunSide = clamp(dot(albN, uCineSun) * 0.6 + 0.4, 0.0, 1.0);
          vec3 rimLight = uCineSky * (0.25 + 0.75 * albUp) * 0.55 + uCineSunColor * sunSide * sunSide * 0.16;
          gl_FragColor.rgb += rimLight * edge * ${(rimStrength * 2.2).toFixed(3)} * (0.35 + 0.65 * diffuseColor.rgb) * (1.0 - uCataclysm);
        }\n`
  );
  shader.fragmentShader = f;
}

const QUAD_VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** Draws a small tileable texture once on the graphics chip. */
function bake(renderer, size, uniforms, fragmentShader, options = {}) {
  const target = new T.WebGLRenderTarget(size, size, {
    depthBuffer: false,
    wrapS: T.RepeatWrapping,
    wrapT: T.RepeatWrapping,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
    ...options
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms, vertexShader: QUAD_VERTEX, fragmentShader, depthTest: false, depthWrite: false }));
  quad.frustumCulled = false;
  const before = renderer.getRenderTarget();
  const shadows = renderer.shadowMap.needsUpdate;
  renderer.shadowMap.needsUpdate = false;
  renderer.setRenderTarget(target);
  renderer.render(quad, new T.OrthographicCamera(-1, 1, 1, -1, 0, 1));
  renderer.setRenderTarget(before);
  renderer.shadowMap.needsUpdate = shadows;
  quad.geometry.dispose();
  quad.material.dispose();
  return target.texture;
}

/** Tileable net of light (cell borders) and wavelet slopes, so the water needs no loops per pixel. */
export function bakeWaves(renderer) {
  return bake(
    renderer,
    512,
    {},
    /* glsl */ `
    varying vec2 vUv;
    vec2 h2(vec2 p, float n) { p = mod(p, n); p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
    float net(vec2 uv, float n) {
      vec2 x = uv * n;
      x += 0.16 * vec2(sin(uv.y * 6.28318 * 3.0), cos(uv.x * 6.28318 * 3.0));
      vec2 c = floor(x), f = fract(x);
      float a = 8.0, b = 8.0;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 r = g + h2(c + g, n) - f;
        float d = dot(r, r);
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
      return pow(1.0 - clamp(sqrt(b) - sqrt(a), 0.0, 1.0), 7.0);
    }
    float v1(vec2 p, float n) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
      return mix(mix(h2(i, n).x, h2(i + vec2(1, 0), n).x, f.x), mix(h2(i + vec2(0, 1), n).x, h2(i + vec2(1, 1), n).x, f.x), f.y);
    }
    float waves(vec2 uv) { return v1(uv * 5.0, 5.0) * 0.5 + v1(uv * 11.0 + 3.0, 11.0) * 0.28 + v1(uv * 23.0 + 9.0, 23.0) * 0.14 + v1(uv * 47.0, 47.0) * 0.08; }
    void main() {
      float light = net(vUv, 7.0) * 0.75 + net(vUv + 0.37, 13.0) * 0.35;
      float e = 1.0 / 512.0, h = waves(vUv);
      vec2 slope = vec2(waves(vUv + vec2(e, 0.0)) - h, waves(vUv + vec2(0.0, e)) - h) / e;
      gl_FragColor = vec4(clamp(light, 0.0, 1.0), clamp(slope * 0.085 + 0.5, 0.0, 1.0), 1.0);
    }`,
    { anisotropy: 4 }
  );
}

/** Seamless normal map from a height map (Sobel filter; the neighbours wrap around the edges). */
function normalMapFrom(renderer, height, aniso) {
  const size = Math.min(1024, height.image?.width || 512);
  const source = height.clone(); // same picture, but never transformed
  source.wrapS = source.wrapT = T.RepeatWrapping;
  source.needsUpdate = true;
  const tex = bake(
    renderer,
    size,
    { h: { value: source }, px: { value: 1 / size } },
    /* glsl */ `
    uniform sampler2D h; uniform float px; varying vec2 vUv;
    float at(float x, float y) { return texture2D(h, vUv + vec2(x, y) * px).r; }
    void main() {
      float l = at(-1., 1.) + 2. * at(-1., 0.) + at(-1., -1.), r = at(1., 1.) + 2. * at(1., 0.) + at(1., -1.);
      float d = at(-1., -1.) + 2. * at(0., -1.) + at(1., -1.), u = at(-1., 1.) + 2. * at(0., 1.) + at(1., 1.);
      gl_FragColor = vec4(normalize(vec3((l - r) * 1.6, (d - u) * 1.6, 1.0)) * 0.5 + 0.5, 1.0);
    }`,
    { anisotropy: aniso }
  );
  source.dispose();
  for (const k of ['wrapS', 'wrapT', 'rotation', 'channel', 'matrixAutoUpdate']) tex[k] = height[k];
  for (const k of ['repeat', 'offset', 'center']) tex[k].copy(height[k]);
  return tex;
}

/**
 * Relief for the materials that so far only had a height map.
 * `apply(true)` shows the normal maps, `apply(false)` puts the original height maps back.
 * strengths: [[material, strength]]
 */
export function createRelief(renderer, strengths) {
  const made = new Map();
  let entries = null;
  return {
    apply(on) {
      if (!entries) {
        if (!on) return;
        const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 4);
        entries = strengths
          .filter(([m]) => m?.bumpMap)
          .map(([m, strength]) => {
            if (!made.has(m.bumpMap)) made.set(m.bumpMap, normalMapFrom(renderer, m.bumpMap, aniso));
            return { m, bump: m.bumpMap, normal: made.get(m.bumpMap), strength };
          });
      }
      for (const { m, bump, normal, strength } of entries) {
        m.bumpMap = on ? null : bump;
        m.normalMap = on ? normal : null;
        if (on) m.normalScale.setScalar(strength);
      }
    }
  };
}
