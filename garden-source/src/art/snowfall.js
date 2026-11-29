import * as T from 'three';

/**
 * Global Reusable Christmas Snowfall & Winter Sparkle System (1 single THREE.Points draw call).
 * - Multi-depth, multi-size soft white snowflakes with natural organic wind drift
 * - Occasional tiny sparkling snow crystals glinting softly in winter light
 * - Pure GPU vertex motion (zero per-frame JS array overhead, smooth on mobile & Intel iGPU)
 * - Rendered on Layer 1 (skipped by planar Reflector, behind UI cards, zero pointer blocking)
 * - Respects prefers-reduced-motion accessibility preferences
 */
export function createSnowfallSystem(scene, { mobile = false, reduced = false } = {}) {
  const maxFlakes = mobile ? 560 : 1150;
  const areaX = 48.0;
  const areaZ = 52.0;
  const centerZ = -3.0;
  const height = 16.5;

  // Deterministic PRNG for even spatial distribution
  let seed = 12252026;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const positions = new Float32Array(maxFlakes * 3);
  const sizes = new Float32Array(maxFlakes);
  const speeds = new Float32Array(maxFlakes);
  const phases = new Float32Array(maxFlakes);
  const sparkles = new Float32Array(maxFlakes);

  for (let i = 0; i < maxFlakes; i++) {
    positions[i * 3] = (rng() - 0.5) * areaX;
    positions[i * 3 + 1] = rng() * height;
    positions[i * 3 + 2] = centerZ + (rng() - 0.5) * areaZ;

    // Varied snowflake sizes (mostly delicate fine flakes + occasional softer medium flakes)
    const sizeRoll = rng();
    sizes[i] = sizeRoll < 0.72 ? 0.52 + rng() * 0.42 : 0.94 + rng() * 0.55;
    // Natural varied fall speeds (slower for tiny flakes, gently faster for fuller flakes)
    speeds[i] = 0.42 + (sizes[i] - 0.5) * 0.42 + rng() * 0.26;
    phases[i] = rng() * Math.PI * 2;
    // ~14% of particles carry an occasional delicate winter crystal sparkle
    sparkles[i] = rng() < 0.14 ? 1.0 : 0.0;
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(positions, 3));
  geo.setAttribute('aSize', new T.BufferAttribute(sizes, 1));
  geo.setAttribute('aSpeed', new T.BufferAttribute(speeds, 1));
  geo.setAttribute('aPhase', new T.BufferAttribute(phases, 1));
  geo.setAttribute('aSparkle', new T.BufferAttribute(sparkles, 1));
  // Explicit bounding sphere covering the full garden so frustum culling never clips snow
  geo.boundingSphere = new T.Sphere(new T.Vector3(0, height * 0.5, centerZ), 42);

  const uniforms = {
    uTime: { value: 0 },
    uHeight: { value: height },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uReduced: { value: reduced ? 1.0 : 0.0 },
    uOpacity: { value: 0.86 }
  };

  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.NormalBlending,
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aSpeed;
      attribute float aPhase;
      attribute float aSparkle;

      uniform float uTime;
      uniform float uHeight;
      uniform float uPixelRatio;
      uniform float uReduced;

      varying float vAlpha;
      varying float vSparkle;
      varying float vTwinkle;

      void main() {
        vec3 p = position;
        float t = uTime * (1.0 - uReduced);

        // Continuous seamless vertical fall wrapping across the garden height
        float yFall = mod(p.y - t * aSpeed, uHeight);
        p.y = yFall + 0.08;

        // Subtle multi-layered natural wind sway (never mechanically straight)
        float windSlow = sin(t * 0.36 + aPhase + p.y * 0.22) * 0.65;
        float windGust = cos(t * 0.72 + aPhase * 1.7 - p.z * 0.09) * 0.28;
        float breezeDrift = sin(t * 0.21 + p.x * 0.08) * 0.35;
        p.x += windSlow + windGust;
        p.z += breezeDrift + sin(t * 0.52 + aPhase * 1.3) * 0.26;

        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        float dist = max(1.2, -mvPosition.z);

        // Soft fade-in at top & fade-out just above ground/pond + gentle far-distance attenuation
        float topFade = smoothstep(uHeight, uHeight - 2.2, p.y);
        float botFade = smoothstep(0.08, 0.85, p.y);
        float distFade = smoothstep(46.0, 12.0, dist) * smoothstep(0.9, 2.6, dist);

        // Occasional delicate sparkle twinkle pulse
        float tw = pow(max(0.0, sin(t * 2.4 + aPhase * 5.3)), 8.0);
        vSparkle = aSparkle;
        vTwinkle = tw;
        vAlpha = topFade * botFade * distFade * (0.62 + 0.38 * aSize * 0.7);

        float sparkleBoost = 1.0 + aSparkle * tw * 0.65;
        gl_PointSize = clamp((aSize * 4.5 * sparkleBoost) * uPixelRatio * (26.0 / dist), 2.4, 14.5);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying float vAlpha;
      varying float vSparkle;
      varying float vTwinkle;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;

        // Soft powdery snowflake disc with luminous snow-white core
        float disc = smoothstep(0.5, 0.06, d);
        disc = pow(disc, 1.15);

        // Occasional tiny 4-point winter crystal sparkle glint
        float crossGlint = exp(-abs(uv.x) * 16.0) * exp(-abs(uv.y) * 5.0)
                         + exp(-abs(uv.y) * 16.0) * exp(-abs(uv.x) * 5.0);
        float glint = vSparkle * vTwinkle * clamp(crossGlint, 0.0, 1.0);

        vec3 snowCol = mix(vec3(0.95, 0.98, 1.0), vec3(1.0, 0.99, 0.95), 0.3 + glint * 0.7);
        float alpha = clamp((disc * 0.94 + glint * 0.75) * vAlpha * uOpacity, 0.0, 0.96);
        if (alpha < 0.02) discard;

        gl_FragColor = vec4(snowCol, alpha);
      }
    `
  });

  const points = new T.Points(geo, mat);
  points.name = 'GlobalChristmasSnowfall';
  points.frustumCulled = false;
  // Layer 1: visible to main camera, skipped by planar Reflector for crisp performance
  points.layers.set(1);
  scene.add(points);

  function setQuality(level, pixelRatio = 1) {
    uniforms.uPixelRatio.value = pixelRatio;
    if (level === 'low') {
      geo.setDrawRange(0, Math.floor(maxFlakes * (mobile ? 0.42 : 0.28)));
      uniforms.uOpacity.value = 0.78;
    } else if (level === 'medium') {
      geo.setDrawRange(0, Math.floor(maxFlakes * (mobile ? 0.72 : 0.58)));
      uniforms.uOpacity.value = 0.86;
    } else {
      geo.setDrawRange(0, maxFlakes);
      uniforms.uOpacity.value = 0.92;
    }
  }

  setQuality(mobile ? 'medium' : 'high', Math.min(window.devicePixelRatio || 1, 2));

  return {
    points,
    uniforms,
    setQuality,
    setReduced(isReduced) {
      uniforms.uReduced.value = isReduced ? 1.0 : 0.0;
    },
    update(t) {
      uniforms.uTime.value = t;
    }
  };
}
