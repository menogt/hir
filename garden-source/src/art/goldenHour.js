import * as T from 'three';

/**
 * Golden Hour: a natural late-afternoon light for the whole garden.
 * Clear Morning is the same light with a cool palette (coolUniform).
 * One low sun; long shadows; air that turns gold toward the sun; a sky with lit clouds that also
 * lights the scene. The sky is drawn once on the graphics chip, so a frame costs no more than in the other moods.
 */

// Where the sun stands: low (about 21 degrees) and ahead to the left of the main walk, so trees glow from behind
export const GOLDEN_SUN = new T.Vector3(-0.54, 0.36, -0.76).normalize();

/** 0..1 while a natural mood shows (Golden Hour or Clear Morning). */
export const goldenUniform = { value: 0 };
/** 0 = golden evening colours, 1 = cool morning colours. */
export const coolUniform = { value: 0 };

// Plain objects on purpose: three.js copies vectors and colours for every material, but passes these by reference,
// so one write per frame reaches every material that has fog.
const sunView = { x: 0, y: 0, z: -1, w: 0 }; // the sun in view space, and the strength of the glow
const WARM_GLOW = [1.15, 0.6, 0.22];
const COOL_GLOW = [0.42, 0.36, 0.34];
const sunGlow = { x: 1.15, y: 0.6, z: 0.22 };

/** Fog that warms toward the sun. With strength 0 it is the ordinary fog, to the last bit. Call before any material compiles. */
export function installSunHaze() {
  const chunk = T.ShaderChunk;
  if (chunk.fog_pars_fragment.includes('uSunView')) return;
  chunk.fog_pars_vertex = chunk.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying vec3 vFogView;');
  chunk.fog_vertex = chunk.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z;\n\tvFogView = mvPosition.xyz;');
  chunk.fog_pars_fragment = chunk.fog_pars_fragment.replace(
    'varying float vFogDepth;',
    'varying float vFogDepth;\n\tvarying vec3 vFogView;\n\tuniform vec4 uSunView;\n\tuniform vec3 uSunGlow;'
  );
  chunk.fog_fragment = chunk.fog_fragment.replace(
    'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
    `vec3 airColor = fogColor;
	if ( uSunView.w > 0.001 ) {
		float toSun = max( dot( normalize( vFogView ), uSunView.xyz ), 0.0 );
		airColor += uSunGlow * ( toSun * toSun * toSun * toSun ) * uSunView.w;
	}
	gl_FragColor.rgb = mix( gl_FragColor.rgb, airColor, fogFactor );`
  );
  for (const lib of Object.values(T.ShaderLib)) {
    if (!lib.uniforms?.fogColor) continue;
    lib.uniforms.uSunView = { value: sunView };
    lib.uniforms.uSunGlow = { value: sunGlow };
  }
}

const v = new T.Vector3();
/** Once per frame, after the camera has moved. */
export function updateSunHaze(camera) {
  sunView.w = goldenUniform.value;
  if (sunView.w < 0.001) return;
  v.copy(GOLDEN_SUN).transformDirection(camera.matrixWorldInverse);
  sunView.x = v.x;
  sunView.y = v.y;
  sunView.z = v.z;
  ['x', 'y', 'z'].forEach((k, i) => (sunGlow[k] = WARM_GLOW[i] + (COOL_GLOW[i] - WARM_GLOW[i]) * coolUniform.value));
}

const SUN_GLSL = `vec3(${GOLDEN_SUN.toArray().map((n) => n.toFixed(5)).join(', ')})`;

/** Colour of the open sky by direction, shared by the painted sky, the water and the far mountains. */
export const GOLDEN_SKY_GLSL = /* glsl */ `
  uniform float uCool;
  vec3 goldenAir(vec3 d) {
    float up = max(d.y, 0.0);
    float s = max(dot(d, ${SUN_GLSL}), 0.0);
    float side = max(dot(normalize(d.xz + 1e-5), normalize(${SUN_GLSL}.xz)), 0.0);
    vec3 horizon = mix(vec3(0.66, 0.47, 0.41), vec3(1.30, 0.64, 0.25), side * side);
    horizon = mix(horizon, mix(vec3(0.38, 0.50, 0.76), vec3(0.80, 0.70, 0.82), side * side), uCool);
    vec3 zenith = mix(vec3(0.13, 0.24, 0.44), vec3(0.24, 0.30, 0.42), side * 0.6);
    zenith = mix(zenith, vec3(0.075, 0.17, 0.43), uCool);
    vec3 middle = mix(mix(vec3(0.40, 0.42, 0.50), vec3(0.74, 0.55, 0.43), side * side), mix(vec3(0.19, 0.35, 0.70), vec3(0.36, 0.45, 0.76), side * side), uCool);
    vec3 c = mix(horizon, middle, smoothstep(0.0, 0.30, up));
    c = mix(c, zenith, smoothstep(0.12, 0.75, up));
    return c + mix(vec3(1.0, 0.48, 0.16), vec3(0.62, 0.52, 0.50), uCool) * (pow(s, 8.0) * 0.26 + pow(s, 60.0) * 0.50);
  }`;

const SKY_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  ${GOLDEN_SKY_GLSL}
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 6; i++) { s += a * noise(p); p = mat2(1.62, 1.18, -1.18, 1.62) * p + 7.3; a *= 0.49; }
    return s;
  }
  float cloud(vec2 p) {
    vec2 bend = vec2(fbm(p * 0.8 + 3.1), fbm(p * 0.8 + 19.7)) - 0.5;
    float big = noise(p * 0.42 + 11.0);
    return smoothstep(0.45, 0.80, fbm(p * 1.25 + bend * 1.1) + (big - 0.5) * 0.42);
  }
  void main() {
    float az = (vUv.x - 0.5) * 6.2831853, el = (vUv.y - 0.5) * 3.14159265;
    vec3 d = vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
    vec3 sun = ${SUN_GLSL};
    vec3 c = goldenAir(d);
    if (d.y > 0.0) {
      // Clouds lie in a flat layer, so they draw together toward the horizon as real ones do
      vec2 p = d.xz / (d.y + 0.16) * 1.15;
      float a = cloud(p);
      vec2 toSun = normalize(sun.xz) * 0.16;
      float thick = cloud(p + toSun) * 0.6 + cloud(p + toSun * 2.4) * 0.4;
      float s = max(dot(d, sun), 0.0);
      float lit = exp(-thick * 1.9) * (1.0 - 0.35 * a);
      vec3 shade = mix(vec3(0.33, 0.29, 0.37), vec3(0.60, 0.34, 0.26), s * s);
      shade = mix(shade, mix(vec3(0.27, 0.33, 0.52), vec3(0.50, 0.46, 0.60), s * s), uCool);
      vec3 body = mix(shade, mix(vec3(1.40, 0.84, 0.50), vec3(1.12, 1.00, 1.02), uCool), lit);
      body += mix(vec3(1.3, 0.72, 0.34), vec3(0.9, 0.78, 0.72), uCool) * pow(s, 14.0) * (1.0 - a) * 0.9; // bright rims around the sun
      float veil = smoothstep(0.42, 0.95, fbm(vec2(p.x * 0.5 + p.y * 0.9, p.y * 0.22 - p.x * 0.12) * 2.2 + 40.0)) * 0.22;
      float far = smoothstep(0.015, 0.20, d.y); // far clouds sink into the haze
      c = mix(c, mix(vec3(0.92, 0.70, 0.56), vec3(0.74, 0.78, 0.92), uCool), veil * far * (1.0 - 0.5 * uCool));
      c = mix(c, body, a * (0.93 - 0.18 * uCool) * far);
    } else {
      c = mix(c, mix(vec3(0.20, 0.17, 0.12), vec3(0.15, 0.18, 0.19), uCool), smoothstep(0.0, -0.25, d.y)); // lit ground, for light from below
    }
    gl_FragColor = vec4(c, 1.0);
  }`;

/** Draws the sky and the light it gives, once per palette. */
export function createGoldenSky(renderer, cool = false) {
  const target = (w) => {
    const rt = new T.WebGLRenderTarget(w, w / 2, { type: T.HalfFloatType, depthBuffer: false });
    rt.texture.wrapS = T.RepeatWrapping;
    rt.texture.mapping = T.EquirectangularReflectionMapping;
    return rt;
  };
  const sky = target(2048);
  const small = target(1024); // gives an environment of the same size as the other moods', so no material recompiles
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { uCool: { value: cool ? 1 : 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: SKY_FRAGMENT
    })
  );
  quad.frustumCulled = false;
  const before = renderer.getRenderTarget();
  const autoShadow = renderer.shadowMap.needsUpdate;
  renderer.shadowMap.needsUpdate = false;
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  for (const rt of [sky, small]) {
    renderer.setRenderTarget(rt);
    renderer.render(quad, flat);
  }
  renderer.setRenderTarget(before);
  const pmrem = new T.PMREMGenerator(renderer);
  const environment = pmrem.fromEquirectangular(small.texture).texture;
  pmrem.dispose();
  small.dispose();
  renderer.shadowMap.needsUpdate = autoShadow;
  quad.geometry.dispose();
  quad.material.dispose();
  return { texture: sky.texture, environment };
}
