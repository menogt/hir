import * as T from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { cineUniforms, CINE_WAVE_GLSL } from './cineSurface.js';

/**
 * Light of the Very High preset, traced on the picture itself (a browser has no access to ray-tracing hardware):
 *  1. the scene, drawn a little smaller and shifted by a part of a pixel each frame
 *  2. half size: ambient occlusion with one bounce of coloured light, and short shadow rays toward the sun
 *  3. quarter size: sunlight and mist marched through the real shadow map
 *  4. everything put together, with reflection rays for water and damp stone
 *  5. frames gathered over time: smooth edges, no grain, full resolution
 */

const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const COMMON = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tScene;
  uniform sampler2D tDepth;
  uniform mat4 uProj;
  uniform mat4 uProjInv;
  uniform mat4 uViewInv;
  uniform vec2 uRange; // near, far
  uniform float uFrame;
  vec3 viewPos(vec2 uv, float d) { vec4 c = uProjInv * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0); return c.xyz / c.w; }
  float eyeZ(float d) { return uRange.x * uRange.y / (uRange.y - d * (uRange.y - uRange.x)); }
  // Noise whose error is spread evenly, moved on every frame so the gathering step can average it away
  float grain(vec2 p) { return fract(52.9829189 * fract(dot(p + 5.588238 * uFrame, vec2(0.06711056, 0.00583715)))); }
`;

const LIGHT_FRAGMENT = /* glsl */ `
  ${COMMON}
  uniform vec2 uTexel;
  uniform vec3 uSunView;
  uniform float uSunAmount;
  #define TAPS 11
  void main() {
    float d = texture2D(tDepth, vUv).r;
    if (d >= 0.99999) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
    vec3 P = viewPos(vUv, d);
    float dist = -P.z;
    if (dist > 90.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
    vec2 ex = vec2(uTexel.x, 0.0), ey = vec2(0.0, uTexel.y);
    vec3 r = viewPos(vUv + ex, texture2D(tDepth, vUv + ex).r) - P, l = P - viewPos(vUv - ex, texture2D(tDepth, vUv - ex).r);
    vec3 u = viewPos(vUv + ey, texture2D(tDepth, vUv + ey).r) - P, b = P - viewPos(vUv - ey, texture2D(tDepth, vUv - ey).r);
    vec3 N = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b));

    float n = grain(gl_FragCoord.xy);
    float n2 = fract(n * 7.13 + 0.37);
    float reach = 1.7;
    float radius = clamp(reach * uProj[1][1] * 0.5 / dist, 0.012, 0.30);
    float aspect = uProj[1][1] / uProj[0][0];
    float shut = 0.0;
    vec3 bounce = vec3(0.0);
    for (int i = 0; i < TAPS; i++) {
      float k = (float(i) + n) / float(TAPS);
      float a = (float(i) + n2) * 2.399963;
      vec2 at = vUv + vec2(cos(a) / aspect, sin(a)) * radius * k * k; // many short rays for crevices, a few long ones
      float dq = texture2D(tDepth, at).r;
      if (dq >= 0.99999) continue;
      vec3 v = viewPos(at, dq) - P;
      float len2 = dot(v, v);
      float len = sqrt(len2) + 1e-4;
      float facing = max(dot(N, v) / len - 0.10, 0.0);
      float w = facing / (1.0 + len2 * 0.85) * step(len, reach * 2.2);
      shut += w;
      bounce += min(texture2D(tScene, at).rgb, vec3(3.0)) * w;
    }
    float open = clamp(1.0 - shut * 2.5 / float(TAPS), 0.0, 1.0);
    open *= open;

    // A short ray toward the sun finds the small shadows a shadow map misses: grass, pebbles, rails
    float blocked = 0.0;
    float slope = dot(N, uSunView);
    if (uSunAmount > 0.01 && dist < 45.0 && slope > 0.0) {
      float len = 0.28 + 0.022 * dist;
      vec3 from = P + N * (0.012 + 0.0016 * dist);
      for (int i = 0; i < 9; i++) {
        vec3 q = from + uSunView * len * ((float(i) + n) / 9.0);
        vec4 c = uProj * vec4(q, 1.0);
        vec2 at = c.xy / c.w * 0.5 + 0.5;
        float behind = -q.z - eyeZ(texture2D(tDepth, at).r);
        if (behind > 0.012 + 0.0012 * dist && behind < 0.30 + 0.01 * dist) { blocked = 1.0 - float(i) / 11.0; break; }
      }
      blocked *= uSunAmount * (1.0 - smoothstep(28.0, 45.0, dist));
    }
    float far = smoothstep(45.0, 90.0, dist);
    gl_FragColor = vec4(bounce * 2.6 / float(TAPS) * (1.0 - far), mix(open * (1.0 - 0.60 * blocked), 1.0, far));
  }`;

const AIR_FRAGMENT = /* glsl */ `
  ${COMMON}
  #include <packing>
  uniform sampler2D tShadow;
  uniform mat4 uShadowMatrix;
  uniform float uShadowOn;
  uniform vec3 uSunWorld;
  uniform vec3 uSunLight;
  uniform vec3 uSkyLight;
  uniform vec3 uAir; // even haze, mist near the ground, how fast the mist thins out upward
  uniform sampler2D tWaves;
  uniform float uTime;
  #define STEPS 18
  void main() {
    float d = texture2D(tDepth, vUv).r;
    vec3 eye = uViewInv[3].xyz;
    vec3 ray = (uViewInv * vec4(viewPos(vUv, d), 1.0)).xyz - eye;
    float len = length(ray);
    ray /= len;
    len = min(len, 85.0);
    float toSun = dot(ray, uSunWorld);
    float phase = 0.10 + 0.52 / pow(1.42 - 1.18 * toSun, 1.5) * 0.36;
    float n = grain(gl_FragCoord.xy);
    vec3 light = vec3(0.0);
    float depth = 0.0, before = 0.0;
    for (int i = 0; i < STEPS; i++) {
      float k = (float(i) + n) / float(STEPS);
      float t = len * k * (0.35 + 0.65 * k);
      float dt = t - before;
      before = t;
      vec3 p = eye + ray * t;
      float low = exp(-max(p.y + 0.15, 0.0) * uAir.z);
      float drift = texture2D(tWaves, p.xz * 0.013 + vec2(0.0016, 0.0009) * uTime).g * 2.0 - 0.25;
      float dens = (uAir.x + uAir.y * low * clamp(drift, 0.0, 1.6)) * dt;
      float lit = 1.0;
      if (uShadowOn > 0.5) {
        vec4 s = uShadowMatrix * vec4(p, 1.0);
        s.xyz /= s.w;
        if (s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0 && s.z < 1.0) lit = step(s.z - 0.002, unpackRGBAToDepth(texture2D(tShadow, s.xy)));
      }
      light += exp(-depth) * dens * (uSunLight * phase * lit + uSkyLight);
      depth += dens;
    }
    gl_FragColor = vec4(light, exp(-depth));
  }`;

const JOIN_FRAGMENT = /* glsl */ `
  ${COMMON}
  uniform sampler2D tLight;
  uniform sampler2D tAir;
  uniform vec2 uLightTexel;
  uniform vec2 uAirTexel;
  uniform mat4 uView;
  uniform sampler2D tWaves;
  uniform float uTime;
  uniform float uBounce;
  uniform float uWaterY;
  ${CINE_WAVE_GLSL}

  // Small pictures laid over the large one without bleeding across edges
  vec4 fit(sampler2D tex, vec2 texel, float z) {
    vec4 sum = vec4(0.0);
    float total = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 at = vUv + (vec2(float(i / 2), mod(float(i), 2.0)) * 2.0 - 1.0) * texel; // four soft samples cover one full tile of the grain
      float w = 1.0 / (0.02 + abs(eyeZ(texture2D(tDepth, at).r) - z) / z);
      sum += texture2D(tex, at) * w;
      total += w;
    }
    return sum / total;
  }

  vec4 trace(vec3 P, vec3 R, float n) {
    float len = min(75.0, R.z > 0.0 ? (-uRange.x * 1.5 - P.z) / R.z : 75.0);
    vec3 E = P + R * len;
    vec4 a = uProj * vec4(P, 1.0), b = uProj * vec4(E, 1.0);
    vec3 s0 = vec3(a.xy / a.w * 0.5 + 0.5, 1.0 / a.w), s1 = vec3(b.xy / b.w * 0.5 + 0.5, 1.0 / b.w);
    // Stop at the edge of the picture, so that no step is spent outside
    vec2 way = s1.xy - s0.xy;
    way += vec2(1e-6);
    vec2 room = (step(0.0, way) - s0.xy) / way;
    float cut = clamp(min(abs(room.x), abs(room.y)), 0.0, 1.0);
    s1 = mix(s0, s1, cut);
    float last = 0.0;
    for (int i = 0; i < 26; i++) {
      float k = (float(i) + 0.4 + 0.6 * n) / 26.0;
      k *= 0.30 + 0.70 * k;
      vec3 s = mix(s0, s1, k);
      float z = 1.0 / s.z;
      float over = z - eyeZ(texture2D(tDepth, s.xy).r);
      if (over > 0.0) {
        float lo = last, hi = k;
        for (int j = 0; j < 4; j++) {
          float mid = 0.5 * (lo + hi);
          vec3 m = mix(s0, s1, mid);
          if (1.0 / m.z > eyeZ(texture2D(tDepth, m.xy).r)) hi = mid; else lo = mid;
        }
        s = mix(s0, s1, hi);
        float dHit = texture2D(tDepth, s.xy).r;
        float gap = 1.0 / s.z - eyeZ(dHit);
        if (dHit < 0.99999 && gap < 0.35 + 0.05 / s.z) {
          vec2 rim = smoothstep(vec2(0.0), vec2(0.07), s.xy) * smoothstep(vec2(0.0), vec2(0.07), 1.0 - s.xy);
          return vec4(min(texture2D(tScene, s.xy).rgb, vec3(6.0)), rim.x * rim.y);
        }
      }
      last = k;
    }
    return vec4(0.0);
  }

  void main() {
    vec4 src = texture2D(tScene, vUv);
    vec3 col = src.rgb;
    float d = texture2D(tDepth, vUv).r;
    if (d < 0.99999) {
      float z = eyeZ(d);
      float mirror = clamp(1.0 - src.a, 0.0, 1.0);
      vec4 light = fit(tLight, uLightTexel, z);
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float ao = mix(light.a, 1.0, max(smoothstep(1.0, 2.6, lum), mirror)); // lamps are not darkened, nor is water
      col *= mix(vec3(ao), vec3(1.0), ao * (1.0 - ao) * 0.9 * clamp(col / (lum + 0.05), 0.0, 1.0));
      col += light.rgb * uBounce * (col / (lum + 0.12)) * (1.0 - mirror);
      if (mirror > 0.015) {
        vec3 P = viewPos(vUv, d);
        vec3 W = (uViewInv * vec4(P, 1.0)).xyz;
        float n = grain(gl_FragCoord.xy + 17.0);
        bool water = W.y < uWaterY + 0.03;
        vec2 slope = water ? cineWave(tWaves, W.xz, uTime) * (0.20 / (1.0 + z * 0.012)) : (vec2(n, fract(n * 9.7 + 0.31)) - 0.5) * 0.045;
        vec3 R = reflect(normalize(W - uViewInv[3].xyz), normalize(vec3(slope.x, 1.0, slope.y)));
        R.y = max(R.y, 0.01);
        vec4 hit = trace(P + mat3(uView) * vec3(0.0, 0.02, 0.0), mat3(uView) * R, n);
        col = mix(col, hit.rgb, hit.a * mirror);
      }
    }
    vec4 air = fit(tAir, uAirTexel, eyeZ(d));
    gl_FragColor = vec4(max(col * air.a + air.rgb, 0.0), 1.0);
  }`;

const GATHER_FRAGMENT = /* glsl */ `
  ${COMMON}
  uniform sampler2D tNow;
  uniform sampler2D tPast;
  uniform vec2 uNowSize;
  uniform vec2 uPastSize;
  uniform vec2 uShift;
  uniform mat4 uPastFromNow;
  uniform float uFresh;
  uniform float uMoving;
  // Bright pixels are weighed down, otherwise single sparks would crawl
  vec3 tame(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
  vec3 wild(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 0.004); }
  vec3 past(vec2 uv) {
    vec2 p = uv * uPastSize, c = floor(p - 0.5) + 0.5, f = p - c;
    vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
    vec2 w12 = w1 + w2, c0 = (c - 1.0) / uPastSize, c3 = (c + 2.0) / uPastSize, c12 = (c + w2 / w12) / uPastSize;
    vec4 s = vec4(tame(texture2D(tPast, vec2(c12.x, c0.y)).rgb), 1.0) * w12.x * w0.y + vec4(tame(texture2D(tPast, vec2(c0.x, c12.y)).rgb), 1.0) * w0.x * w12.y
      + vec4(tame(texture2D(tPast, c12).rgb), 1.0) * w12.x * w12.y + vec4(tame(texture2D(tPast, vec2(c3.x, c12.y)).rgb), 1.0) * w3.x * w12.y + vec4(tame(texture2D(tPast, vec2(c12.x, c3.y)).rgb), 1.0) * w12.x * w3.y;
    return max(s.rgb / s.a, 0.0);
  }
  void main() {
    // This frame was drawn shifted by uShift pixels: look for the samples where they really are
    vec2 here = vUv * uNowSize - uShift;
    vec2 base = floor(here) + 0.5;
    vec3 sum = vec3(0.0), m1 = vec3(0.0), m2 = vec3(0.0);
    float total = 0.0, best = 0.0, nearest = 1.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 at = base + vec2(float(x), float(y));
      vec2 uv = at / uNowSize;
      vec3 c = tame(texture2D(tNow, uv).rgb);
      vec2 o = at - here;
      float w = exp(-2.3 * dot(o, o));
      sum += c * w; total += w; best = max(best, w);
      m1 += c; m2 += c * c;
      if (x * y != 0 || x + y == 0) nearest = min(nearest, texture2D(tDepth, uv).r);
    }
    vec3 now = sum / total;
    m1 /= 9.0;
    vec3 dev = sqrt(max(m2 / 9.0 - m1 * m1, 0.0)) * 1.25;
    vec4 p = uPastFromNow * vec4(vec3(vUv, nearest) * 2.0 - 1.0, 1.0);
    vec2 was = p.xy / p.w * 0.5 + 0.5;
    float fresh = uFresh;
    if (was.x < 0.0 || was.y < 0.0 || was.x > 1.0 || was.y > 1.0) fresh = 1.0;
    vec3 old = clamp(past(was), m1 - dev, m1 + dev);
    float speed = length((was - vUv) * uPastSize);
    float k = mix(0.07, 0.16, clamp(speed * 0.25, 0.0, 1.0)) * (0.35 + 0.9 * best);
    if (eyeZ(nearest) < 7.0) k = max(k, 0.32 * uMoving); // the player walks with the camera
    gl_FragColor = vec4(wild(mix(old, now, max(clamp(k, 0.03, 0.5), fresh))), 1.0);
  }`;

const COPY_FRAGMENT = 'varying vec2 vUv; uniform sampler2D tNow; void main() { gl_FragColor = texture2D(tNow, vUv); }';

const halton = (i, b) => {
  let f = 1;
  let r = 0;
  for (; i > 0; i = Math.floor(i / b)) r += (f /= b) * (i % b);
  return r;
};

export class CinematicPass extends Pass {
  constructor(scene, camera, sun, { waterLevel = 0, scale = 0.8 } = {}) {
    super();
    Object.assign(this, { scene, camera, sun, scale, frame: 0, fresh: true, width: 1, height: 1 });
    const m4 = () => ({ value: new T.Matrix4() });
    const shared = {
      tScene: { value: null },
      tDepth: { value: null },
      uProj: m4(),
      uProjInv: m4(),
      uView: { value: camera.matrixWorldInverse },
      uViewInv: { value: camera.matrixWorld },
      uRange: { value: new T.Vector2(camera.near, camera.far) },
      uFrame: { value: 0 },
      uTime: cineUniforms.uCineTime,
      tWaves: cineUniforms.uCineWaves
    };
    const v2 = () => ({ value: new T.Vector2() });
    const make = (fragmentShader, uniforms) =>
      new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...shared, ...uniforms }, depthTest: false, depthWrite: false, blending: T.NoBlending });
    this.shared = shared;
    this.lightMat = make(LIGHT_FRAGMENT, { uTexel: v2(), uSunView: { value: new T.Vector3() }, uSunAmount: { value: 1 } });
    this.airMat = make(AIR_FRAGMENT, {
      tShadow: { value: null },
      uShadowMatrix: { value: sun.shadow.matrix },
      uShadowOn: { value: 0 },
      uSunWorld: cineUniforms.uCineSun,
      uSunLight: { value: new T.Color() },
      uSkyLight: { value: new T.Color() },
      uAir: { value: new T.Vector3(0.002, 0.02, 0.8) }
    });
    this.joinMat = make(JOIN_FRAGMENT, { tLight: { value: null }, tAir: { value: null }, uLightTexel: v2(), uAirTexel: v2(), uBounce: { value: 0.6 }, uWaterY: { value: waterLevel } });
    this.gatherMat = make(GATHER_FRAGMENT, { tNow: { value: null }, tPast: { value: null }, uNowSize: v2(), uPastSize: v2(), uShift: v2(), uPastFromNow: m4(), uFresh: { value: 1 }, uMoving: { value: 0 } });
    this.copyMat = make(COPY_FRAGMENT, { tNow: this.gatherMat.uniforms.tNow });
    this.quad = new FullScreenQuad();
    this.viewProj = new T.Matrix4();
    this.pastViewProj = new T.Matrix4();
    this.pastEye = new T.Vector3();
    this.enabled = false;
  }

  /** The pictures it works on exist only while the preset is chosen. */
  setSize(w, h) {
    this.width = Math.max(1, Math.round(w));
    this.height = Math.max(1, Math.round(h));
    if (this.targets) this.allocate();
  }
  setEnabled(on) {
    if (on === this.enabled) return;
    this.enabled = on;
    if (on) this.allocate();
    else this.release();
  }
  release() {
    if (!this.targets) return;
    this.targets.scene.depthTexture.dispose();
    Object.values(this.targets).forEach((t) => t.dispose());
    this.targets = null;
  }
  allocate() {
    this.release();
    const w = Math.max(8, Math.round(this.width * this.scale));
    const h = Math.max(8, Math.round(this.height * this.scale));
    const picture = (pw, ph, extra = {}) => new T.WebGLRenderTarget(Math.max(2, pw), Math.max(2, ph), { type: T.HalfFloatType, depthBuffer: false, ...extra });
    this.targets = {
      scene: picture(w, h, { depthBuffer: true, depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType) }),
      light: picture(w >> 1, h >> 1),
      air: picture(w >> 2, h >> 2),
      join: picture(w, h),
      a: picture(this.width, this.height),
      b: picture(this.width, this.height)
    };
    const t = this.targets;
    this.shared.tScene.value = t.scene.texture;
    this.shared.tDepth.value = t.scene.depthTexture;
    this.lightMat.uniforms.uTexel.value.set(1 / w, 1 / h);
    const join = this.joinMat.uniforms;
    join.tLight.value = t.light.texture;
    join.tAir.value = t.air.texture;
    join.uLightTexel.value.set(1 / t.light.width, 1 / t.light.height);
    join.uAirTexel.value.set(1 / t.air.width, 1 / t.air.height);
    this.gatherMat.uniforms.uNowSize.value.set(w, h);
    this.gatherMat.uniforms.uPastSize.value.set(this.width, this.height);
    this.fresh = true;
  }

  draw(renderer, material, target) {
    renderer.setRenderTarget(target);
    this.quad.material = material;
    this.quad.render(renderer);
  }

  render(renderer, writeBuffer) {
    const { camera, targets: t, shared } = this;
    const w = t.scene.width;
    const h = t.scene.height;
    camera.updateMatrixWorld();
    this.viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);

    // 1. The scene, shifted by less than a pixel
    this.frame = (this.frame + 1) % 1024;
    const i = (this.frame % 12) + 1;
    const jx = halton(i, 2) - 0.5;
    const jy = halton(i, 3) - 0.5;
    camera.setViewOffset(w, h, jx, jy, w, h);
    renderer.setRenderTarget(t.scene);
    renderer.clear();
    renderer.render(this.scene, camera);
    shared.uProj.value.copy(camera.projectionMatrix);
    shared.uProjInv.value.copy(camera.projectionMatrixInverse);
    shared.uFrame.value = this.frame % 64;
    camera.clearViewOffset();

    // 2.-4. Light, air, and both laid over the scene
    this.lightMat.uniforms.uSunView.value.copy(cineUniforms.uCineSun.value).transformDirection(camera.matrixWorldInverse);
    this.draw(renderer, this.lightMat, t.light);
    const map = this.sun.castShadow && this.sun.shadow.map;
    this.airMat.uniforms.uShadowOn.value = map ? 1 : 0;
    this.airMat.uniforms.tShadow.value = map ? map.texture : null;
    this.draw(renderer, this.airMat, t.air);
    this.draw(renderer, this.joinMat, t.join);

    // 5. Gathered with the frames before
    const g = this.gatherMat.uniforms;
    g.tNow.value = t.join.texture;
    g.tPast.value = t.a.texture;
    g.uShift.value.set(jx, -jy);
    g.uPastFromNow.value.copy(this.viewProj).invert().premultiply(this.pastViewProj);
    const eye = camera.matrixWorld.elements;
    const moved = Math.hypot(eye[12] - this.pastEye.x, eye[13] - this.pastEye.y, eye[14] - this.pastEye.z);
    g.uMoving.value = Math.min(1, moved * 40);
    g.uFresh.value = this.fresh || moved > 4 ? 1 : 0;
    this.fresh = false;
    this.draw(renderer, this.gatherMat, t.b);
    this.pastViewProj.copy(this.viewProj);
    this.pastEye.set(eye[12], eye[13], eye[14]);
    g.tNow.value = t.b.texture;
    this.draw(renderer, this.copyMat, this.renderToScreen ? null : writeBuffer);
    [t.a, t.b] = [t.b, t.a];
  }
}
