import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { createRng } from './materials.js';
import { WATER_LEVEL, pondSignedDistance } from '../../layout.js';

/**
 * Centered Reflecting Pond at (0, 0) spanning the north & south lobes under the arched stone bridge.
 *  - HIGH preset: Three.js planar Reflector blended with subtle ripple Fresnel overlay so the
 *    arched stone bridge, central pier, cherry blossoms, tea house, and stone lanterns reflect clearly.
 *  - LOW / MEDIUM presets: Lightweight sky-and-blossom reflection Fresnel ripple shader (1 draw call).
 */
export function buildReflectivePond(scene, lib) {
  const rng = createRng(2026);
  const { textures, materials } = lib;
  const pondGroup = new T.Group();
  scene.add(pondGroup);

  const waterW = 14.5;
  const waterD = 25.5;
  const waterGeo = new T.PlaneGeometry(waterW, waterD);

  // 1. Planar Reflector for HIGH preset (true mirror reflections of bridge, cherry blossoms, clouds & tea house)
  const reflector = new Reflector(waterGeo, {
    clipBias: 0.003,
    textureWidth: 512,
    textureHeight: 512,
    color: 0xc2d8eb
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.set(0, WATER_LEVEL, -0.5);
  pondGroup.add(reflector);

  // Subtle translucent normal-ripple Fresnel surface film sitting 0.004 units above the Reflector
  const rippleOverlayMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uSkyTop: { value: new T.Color('#3e84cf') },
      uSkyHorizon: { value: new T.Color('#8bc0eb') },
      uWaterTint: { value: new T.Color('#1d3b42') },
      uBlossomTint: { value: new T.Color('#f1c8d5') }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uWaterTint;
      uniform vec3 uBlossomTint;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        // Very gentle spring breeze micro-ripples so the mirror reflection stays crisp like glass
        float r1 = sin(vWorldPos.x * 2.4 + uTime * 0.85 + cos(vWorldPos.z * 1.9 - uTime * 0.6));
        float r2 = cos(vWorldPos.z * 3.1 - uTime * 0.7 + sin(vWorldPos.x * 2.1));
        vec3 n = normalize(vec3((r1 + r2) * 0.014, 1.0, (r1 - r2) * 0.014));

        float ndotv = clamp(dot(n, viewDir), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 3.2);
        vec3 skyMix = mix(uWaterTint, mix(uSkyHorizon, uSkyTop, 0.45), 0.35 + fresnel * 0.55);
        // Subtle sunlit ripple glint
        float glint = smoothstep(0.92, 1.0, (r1 * r2) * 0.5 + 0.5) * 0.14;
        vec3 col = skyMix + uBlossomTint * 0.06 + vec3(glint);
        // Keep alpha low (~0.16..0.28) so the planar Reflector below shines through crisply
        float alpha = mix(0.16, 0.30, fresnel);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
  const rippleOverlay = new T.Mesh(waterGeo, rippleOverlayMat);
  rippleOverlay.rotation.x = -Math.PI / 2;
  rippleOverlay.position.set(0, WATER_LEVEL + 0.004, -0.5);
  rippleOverlay.layers.set(1);
  pondGroup.add(rippleOverlay);

  // 2. Lightweight Sky-Reflection Ripple Shader for LOW & MEDIUM presets (1 draw call, 0 extra passes)
  const fallbackMat = new T.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSkyTop: { value: new T.Color('#3a7fc9') },
      uSkyHorizon: { value: new T.Color('#8ec3ec') },
      uDeepWater: { value: new T.Color('#1d3a42') },
      uBlossomRefl: { value: new T.Color('#ecc6d4') },
      uMode: { value: 1.0 } // 0 = LOW sky gradient, 1 = MEDIUM Fresnel ripple
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uDeepWater;
      uniform vec3 uBlossomRefl;
      uniform float uMode;
      varying vec3 vWorldPos;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float w1 = sin(vWorldPos.x * 2.2 + uTime * 0.9) * cos(vWorldPos.z * 2.6 - uTime * 0.7);
        float w2 = sin((vWorldPos.x + vWorldPos.z) * 1.7 + uTime * 0.55);
        vec3 n = normalize(vec3(w1 * 0.035 * uMode, 1.0, w2 * 0.035 * uMode));

        float ndotv = clamp(dot(n, viewDir), 0.0, 1.0);
        float fresnel = mix(0.28, 0.92, pow(1.0 - ndotv, 2.4));
        float skyGrad = clamp((vWorldPos.z + 12.0) / 24.0, 0.0, 1.0);
        vec3 skyRefl = mix(uSkyHorizon, uSkyTop, skyGrad * 0.65);

        // Soft reflected cherry blossom cloud hint in the middle-north mirror zone
        float blossomBand = smoothstep(5.2, 0.5, abs(vWorldPos.z + 1.5)) * smoothstep(5.5, 0.8, abs(vWorldPos.x));
        skyRefl = mix(skyRefl, uBlossomRefl, blossomBand * 0.24);

        vec3 col = mix(uDeepWater, skyRefl, fresnel);
        col += vec3(0.05) * smoothstep(0.65, 1.0, w1 * 0.5 + 0.5) * uMode;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const waterFallback = new T.Mesh(waterGeo, fallbackMat);
  waterFallback.rotation.x = -Math.PI / 2;
  waterFallback.position.set(0, WATER_LEVEL, -0.5);
  waterFallback.visible = false;
  pondGroup.add(waterFallback);

  // 3. Quiet floating cherry-blossom petals & a few shoreline lily pads (2 InstancedMeshes)
  const dummy = new T.Object3D();
  const padGeo = new T.PlaneGeometry(0.46, 0.46);
  padGeo.rotateX(-Math.PI / 2);
  const padSpots = [];
  for (let i = 0; i < 18; i++) {
    const px = (rng() - 0.5) * 8.5;
    const pz = -10.5 + rng() * 19.5;
    const d = pondSignedDistance(px, pz);
    // Cluster lily pads near quiet shoreline coves, leaving the center bridge reflection crystal-clear
    if (d < -0.45 && d > -1.75 && Math.abs(pz) > 1.8) {
      padSpots.push([px, pz, 0.78 + rng() * 0.45]);
    }
  }
  const padInst = new T.InstancedMesh(padGeo, materials.lilyPadMat, Math.max(1, padSpots.length));
  padSpots.forEach(([px, pz, ps], i) => {
    dummy.position.set(px, WATER_LEVEL + 0.012, pz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.setScalar(ps);
    dummy.updateMatrix();
    padInst.setMatrixAt(i, dummy.matrix);
  });
  padInst.count = padSpots.length;
  padInst.layers.set(1);
  pondGroup.add(padInst);

  // Sparse floating pink sakura petals resting on water margins
  const floatPetalGeo = new T.PlaneGeometry(0.11, 0.11);
  floatPetalGeo.rotateX(-Math.PI / 2);
  const floatSpots = [];
  for (let i = 0; i < 64; i++) {
    const fx = (rng() - 0.5) * 9.5;
    const fz = -11.0 + rng() * 20.5;
    if (pondSignedDistance(fx, fz) < -0.35) {
      floatSpots.push([fx, fz, 0.75 + rng() * 0.65, rng() * Math.PI * 2]);
    }
  }
  const floatPetals = new T.InstancedMesh(floatPetalGeo, materials.cherryPetalMat, Math.max(1, floatSpots.length));
  floatSpots.forEach(([fx, fz, sc, rot], i) => {
    dummy.position.set(fx, WATER_LEVEL + 0.014, fz);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    floatPetals.setMatrixAt(i, dummy.matrix);
  });
  floatPetals.count = floatSpots.length;
  floatPetals.layers.set(1);
  pondGroup.add(floatPetals);

  // Subtle concentric ripples when falling petals touch the water (1 InstancedMesh)
  const rippleCount = 10;
  const rippleGeo = new T.RingGeometry(0.15, 0.185, 20);
  rippleGeo.rotateX(-Math.PI / 2);
  const rippleMat = new T.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.22,
    depthWrite: false
  });
  const rippleInst = new T.InstancedMesh(rippleGeo, rippleMat, rippleCount);
  const ripples = Array.from({ length: rippleCount }, () => ({
    x: (rng() - 0.5) * 4.5,
    z: (rng() - 0.5) * 14.0,
    phase: rng(),
    speed: 0.22 + rng() * 0.1,
    maxScale: 1.25 + rng() * 1.1
  }));
  rippleInst.layers.set(1);
  pondGroup.add(rippleInst);
  let nextRippleIdx = 0;
  let curTime = 0;

  return {
    reflector,
    rippleOverlay,
    waterFallback,
    setWaterMode(preset) {
      const isHigh = preset === 'high';
      const isLow = preset === 'low';
      reflector.visible = isHigh;
      rippleOverlay.visible = isHigh;
      waterFallback.visible = !isHigh;
      fallbackMat.uniforms.uMode.value = isLow ? 0.0 : 1.0;
      padInst.visible = !isLow;
      floatPetals.visible = !isLow;
      rippleInst.visible = !isLow;
    },
    setReflectiveEnabled(enabled) {
      this.setWaterMode(enabled ? 'high' : 'medium');
    },
    setSkyPalette(skyTop, skyHorizon) {
      rippleOverlayMat.uniforms.uSkyTop.value.copy(skyTop);
      rippleOverlayMat.uniforms.uSkyHorizon.value.copy(skyHorizon);
      fallbackMat.uniforms.uSkyTop.value.copy(skyTop);
      fallbackMat.uniforms.uSkyHorizon.value.copy(skyHorizon);
    },
    spawnRipple(rx, rz) {
      const rp = ripples[nextRippleIdx];
      nextRippleIdx = (nextRippleIdx + 1) % rippleCount;
      rp.x = rx;
      rp.z = rz;
      rp.phase = (-(curTime * rp.speed) % 1 + 1) % 1;
    },
    update(dt, t) {
      curTime = t;
      rippleOverlayMat.uniforms.uTime.value = t;
      fallbackMat.uniforms.uTime.value = t;
      for (let i = 0; i < rippleCount; i++) {
        const rp = ripples[i];
        const life = (t * rp.speed + rp.phase) % 1;
        const sc = 0.22 + life * rp.maxScale;
        dummy.position.set(rp.x, WATER_LEVEL + 0.015, rp.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(sc, 1, sc);
        dummy.updateMatrix();
        rippleInst.setMatrixAt(i, dummy.matrix);
      }
      rippleInst.instanceMatrix.needsUpdate = true;
    }
  };
}
