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
    uVibrance: { value: 0.42 },
    uSaturation: { value: 1.08 },
    uContrast: { value: 0.16 },
    uShadowTint: { value: new T.Color(0.52, 0.44, 0.80) },
    uHighlightTint: { value: new T.Color(1.0, 0.82, 0.55) },
    uSplitStrength: { value: 0.11 },
    uSharpen: { value: 0.32 },
    uVignette: { value: 0.32 },
    uLift: { value: 0.012 }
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
    varying vec2 vUv;

    float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

    void main() {
      vec2 px = 1.0 / uResolution;
      vec4 src = texture2D(tDiffuse, vUv);
      vec3 c = src.rgb;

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

      // Soft painterly vignette, slightly warm-violet in the corners
      vec2 d = vUv - 0.5;
      d.x *= uResolution.x / uResolution.y * 0.72;
      float vig = smoothstep(0.25, 0.95, length(d));
      c = mix(c, c * vec3(0.62, 0.55, 0.72), vig * uVignette);

      gl_FragColor = vec4(clamp(c, 0.0, 1.0), src.a);
    }`
};

export function createPainterlyGradePass() {
  const pass = new ShaderPass(PainterlyGradeShader);
  pass.setResolution = (w, h, pr) => {
    pass.uniforms.uResolution.value.set(Math.max(1, w * pr), Math.max(1, h * pr));
  };
  return pass;
}
