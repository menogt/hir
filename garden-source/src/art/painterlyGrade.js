import * as T from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

/**
 * Painterly "fantasy-arena" colour grade, applied after tone mapping (display space).
 *  - vibrance: saturates muted colours more than already-rich ones (lush greens, pinks)
 *  - split toning: violet-teal shadows, warm golden highlights
 *  - gentle filmic S-curve contrast
 *  - edge-aware sharpening so painted textures and silhouettes read crisply
 *  - soft warm vignette that frames the scene
 */
const PainterlyGradeShader = {
  name: 'PainterlyGradeShader',
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new T.Vector2(1, 1) },
    uVibrance: { value: 0.46 },
    uSaturation: { value: 1.10 },
    uContrast: { value: 0.22 },
    uShadowTint: { value: new T.Color(0.44, 0.50, 0.86) },
    uHighlightTint: { value: new T.Color(1.0, 0.90, 0.72) },
    uSplitStrength: { value: 0.13 },
    uSharpen: { value: 0.36 },
    uVignette: { value: 0.22 },
    uLift: { value: 0.008 },
    uShadowGrey: { value: 0.0 }, // Very High: colour drains from deep shade, as on film
    uCataclysm: { value: 0.0 },
    uCataclysmFlash: { value: 0.0 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uVibrance;
    uniform float uSaturation;
    uniform float uContrast;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    uniform float uSplitStrength;
    uniform float uSharpen;
    uniform float uVignette;
    uniform float uLift;
    uniform float uShadowGrey;
    uniform float uCataclysm;
    uniform float uCataclysmFlash;
    varying vec2 vUv;

    float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

    void main() {
      vec2 px = 1.0 / uResolution;
      vec4 src = texture2D(tDiffuse, vUv);
      vec3 c = src.rgb;
      if (uCataclysmFlash > 0.005 || uCataclysm > 0.01) {
        vec2 rad = (vUv - 0.5);
        float caShift = (uCataclysmFlash * 0.011 + uCataclysm * 0.0022) * length(rad);
        float rCh = texture2D(tDiffuse, vUv + rad * caShift).r;
        float bCh = texture2D(tDiffuse, vUv - rad * caShift).b;
        c.r = mix(c.r, rCh, 0.85);
        c.b = mix(c.b, bCh, 0.85);
      }

      // Edge-aware sharpen (cross kernel), clamped so it never rings on bright edges
      if (uSharpen > 0.0) {
        vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb;
        vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb;
        vec3 e = texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb;
        vec3 w = texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb;
        vec3 blur = (n + s + e + w) * 0.25;
        vec3 detail = clamp(c - blur, -0.08, 0.08);
        c += detail * uSharpen * 2.0;
      }

      c = max(c, 0.0);
      float l = luma(c);

      // Vibrance: boost low-saturation pixels most, protect skin-like/rich tones
      float mx = max(c.r, max(c.g, c.b));
      float mn = min(c.r, min(c.g, c.b));
      float sat = mx - mn;
      float vib = 1.0 + uVibrance * (1.0 - sat) * (1.0 - smoothstep(0.85, 1.0, l));
      c = mix(vec3(l), c, vib * uSaturation);
      if (uShadowGrey > 0.0) c = mix(vec3(l), c, 1.0 - uShadowGrey * (1.0 - smoothstep(0.04, 0.42, l)));

      // Split toning: cool violet shadows, warm gold highlights (luminance preserving-ish)
      float shadowW = 1.0 - smoothstep(0.05, 0.55, l);
      float highW = smoothstep(0.45, 1.0, l);
      vec3 shadowTone = c * mix(vec3(1.0), uShadowTint * 1.45, shadowW * uSplitStrength * 2.0);
      c = mix(c, shadowTone, 0.5);
      c = mix(c, c * uHighlightTint * 1.18, highW * uSplitStrength);

      // Gentle S-curve contrast around mid grey
      vec3 sc = c * c * (3.0 - 2.0 * c);
      c = mix(c, clamp(sc, 0.0, 1.0), uContrast);
      c += uLift * uShadowTint;

      // Soft painterly vignette (deepens into scorched blood-ash vignette during cataclysm!)
      vec2 d = vUv - 0.5;
      d.x *= uResolution.x / uResolution.y * 0.72;
      float vig = smoothstep(0.25, 0.95, length(d));
      vec3 vigTint = mix(vec3(0.62, 0.55, 0.72), vec3(0.26, 0.08, 0.06), uCataclysm);
      c = mix(c, c * vigTint, vig * (uVignette + uCataclysm * 0.44));

      if (uCataclysm > 0.001) {
        // Dark-fantasy inferno grade: crushed ash shadows + blazing orange-crimson highlights
        float l2 = luma(c);
        vec3 ashShadow = vec3(0.68, 0.50, 0.48);
        vec3 emberHigh = vec3(1.18, 0.88, 0.70);
        c *= mix(ashShadow, emberHigh, smoothstep(0.12, 0.68, l2));
        c = mix(c, clamp(c * c * (3.0 - 2.0 * c), 0.0, 1.0), uCataclysm * 0.24);
      }
      if (uCataclysmFlash > 0.005) {
        c += vec3(1.0, 0.36, 0.10) * uCataclysmFlash * 0.34;
      }

      gl_FragColor = vec4(clamp(c, 0.0, 1.0), src.a);
    }`
};

export function createPainterlyGradePass() {
  const pass = new ShaderPass(PainterlyGradeShader);
  pass.setResolution = (w, h, pr) => {
    pass.uniforms.uResolution.value.set(Math.max(1, w * pr), Math.max(1, h * pr));
  };
  // 0 = painterly, 1 = close to what a camera would see (Golden Hour)
  const natural = { uVibrance: 0.12, uSaturation: 1.04, uContrast: 0.34, uSplitStrength: 0.03, uVignette: 0.26, uLift: 0.0 };
  const base = Object.fromEntries(Object.keys(natural).map((k) => [k, pass.uniforms[k].value]));
  // Very High: deep blacks, soft highlights, colours close to the light's own
  const cinematic = { uVibrance: 0.20, uSaturation: 1.05, uContrast: 0.40, uSplitStrength: 0.06, uVignette: 0.30, uLift: 0.0 };
  pass.setNatural = (amount, veryHigh = false) => {
    pass.uniforms.uShadowGrey.value = veryHigh ? 0.38 : 0.0;
    for (const k in natural) pass.uniforms[k].value = veryHigh ? cinematic[k] : base[k] + (natural[k] - base[k]) * amount;
  };
  return pass;
}
