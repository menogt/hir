import * as T from 'three';
import { createRng, cataclysmUniforms } from './materials.js';
import { HERO_SITES, SWAN_LAKE, getGroundHeight, buildingLocalToWorld } from '../../layout.js';

function makeRadialGlowTexture(innerRgba, midRgba, outerRgba) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0.0, innerRgba);
  grad.addColorStop(0.45, midRgba);
  grad.addColorStop(1.0, outerRgba);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/**
 * Pure lighting & atmospheric effects (volumetric-style sunbeams/moonlight shafts,
 * warm Tea House doorway glow pool, and GPU-animated golden pollen / twilight fireflies).
 * Leaves the pre-today garden ground completely clean without extra 3D grass meshes.
 */
export function buildGardenAtmosphere(scene) {
  const rng = createRng(912);

  // 1. Soft Volumetric-Style Sunbeams / Moonlight Shafts (1 shared ShaderMaterial)
  const beamMat = new T.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new T.Color('#ffe4ab') },
      uOpacity: { value: 0.10 }
    },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float edgeFade = pow(abs(dot(normalize(vWorldNormal), viewDir)), 1.55);
        float vertFade = smoothstep(0.0, 0.30, vUv.y) * smoothstep(1.0, 0.42, vUv.y);
        float shimmer = 0.85 + 0.15 * sin(uTime * 0.65 + vUv.x * 12.56 + vWorldPos.x * 0.2);
        float alpha = edgeFade * vertFade * shimmer * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });

  const sunbeamGroup = new T.Group();
  const beamGeo = new T.CylinderGeometry(0.65, 2.35, 13.5, 14, 1, true);
  const beamAnchors = [
    [0.0, 0.0],
    [HERO_SITES.teaHouse.x + 2.8, HERO_SITES.teaHouse.z + 1.2],
    [HERO_SITES.jeongja.x - 1.5, HERO_SITES.jeongja.z + 1.4],
    [HERO_SITES.blossomGrove.x, HERO_SITES.blossomGrove.z + 1.5],
    [SWAN_LAKE.pierX1 + 1.2, SWAN_LAKE.pierZ],
    [SWAN_LAKE.islandX, SWAN_LAKE.islandZ],
    [0.0, 128.0],
    [0.0, 96.0],
    [0.0, 58.0],
    [0.0, 42.0],
    [-47.5, 53.0],
    [46.5, 54.5]
  ];
  beamAnchors.forEach(([bx, bz]) => {
    const m = new T.Mesh(beamGeo, beamMat);
    const by = getGroundHeight(bx, bz);
    m.position.set(bx + 1.4, by + 5.8, bz + 0.6);
    m.rotation.set(0.14, 0, -0.26);
    sunbeamGroup.add(m);
  });
  scene.add(sunbeamGroup);

  // 2. Warm Tea House (Chajip) Doorway Glow Pool spilling across front veranda & steps
  const thDoorWorld = buildingLocalToWorld(3.15, 0, HERO_SITES.teaHouse);
  const thBaseY = getGroundHeight(HERO_SITES.teaHouse.x, HERO_SITES.teaHouse.z);
  const spillMat = new T.MeshBasicMaterial({
    map: makeRadialGlowTexture('rgba(255, 218, 145, 0.72)', 'rgba(255, 188, 102, 0.30)', 'rgba(255, 170, 85, 0.0)'),
    transparent: true,
    opacity: 0.30,
    blending: T.AdditiveBlending,
    depthWrite: false
  });
  const teaSpillMesh = new T.Mesh(new T.PlaneGeometry(3.8, 3.2), spillMat);
  teaSpillMesh.rotation.x = -Math.PI / 2;
  teaSpillMesh.position.set(thDoorWorld.x, thBaseY + 0.805, thDoorWorld.z);
  scene.add(teaSpillMesh);

  // 3. GPU-Animated Ambient Golden Pollen / Twilight Fireflies (1 Points draw call, 0 CPU loop!)
  const moteCount = 150;
  const motePos = new Float32Array(moteCount * 3);
  const moteSeed = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const mx = -62 + rng() * 124;
    const mz = -22 + rng() * 158;
    const my = Math.max(0.2, getGroundHeight(mx, mz)) + 0.55 + rng() * 3.4;
    motePos[i * 3] = mx;
    motePos[i * 3 + 1] = my;
    motePos[i * 3 + 2] = mz;
    moteSeed[i] = rng() * 100.0;
  }
  const moteGeo = new T.BufferGeometry();
  moteGeo.setAttribute('position', new T.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aSeed', new T.BufferAttribute(moteSeed, 1));
  const moteMat = new T.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new T.Color('#ffe9a6') },
      uOpacity: { value: 0.65 },
      uSize: { value: 18.0 }
    },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uSize;
      varying float vPulse;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.38 + aSeed) * 0.85;
        p.y += sin(uTime * 0.62 + aSeed * 1.7) * 0.35;
        p.z += cos(uTime * 0.34 + aSeed * 1.3) * 0.85;
        vPulse = 0.45 + 0.55 * sin(uTime * 1.9 + aSeed * 2.1);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uSize / max(1.0, -mv.z), 2.0, 14.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vPulse;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = smoothstep(0.5, 0.05, d);
        gl_FragColor = vec4(uColor, glow * glow * vPulse * uOpacity);
      }
    `
  });
  const motePoints = new T.Points(moteGeo, moteMat);
  motePoints.frustumCulled = false;
  scene.add(motePoints);

  const cBeamDay = new T.Color('#fff1cc');
  const cBeamGold = new T.Color('#ffd18c');
  const cBeamTwil = new T.Color('#b8d2ff');
  const cMoteDay = new T.Color('#fff0ba');
  const cMoteTwil = new T.Color('#ffe08c');

  let qualityMode = 'high';

  return {
    sunbeamGroup,
    teaSpillMesh,
    motePoints,
    setQuality(level) {
      qualityMode = level;
      const show = level !== 'low';
      sunbeamGroup.visible = show;
      motePoints.visible = show;
    },
    update(t, moodKey, lightScale = 1.0) {
      const cat = cataclysmUniforms.uCataclysm.value;
      const natural = moodKey === 'sunset' || moodKey === 'morning';
      const showAtmo = qualityMode !== 'low' && cat <= 0.15;
      sunbeamGroup.visible = showAtmo && qualityMode !== 'very_high' && !(natural && beamMat.uniforms.uOpacity.value < 0.004); // the air itself glows instead; Very High marches real beams
      motePoints.visible = showAtmo;
      teaSpillMesh.visible = cat <= 0.15;
      if (!showAtmo) return;

      beamMat.uniforms.uTime.value = t;
      moteMat.uniforms.uTime.value = t;

      const targetBeamCol = moodKey === 'twilight' ? cBeamTwil : moodKey === 'golden' ? cBeamGold : cBeamDay;
      beamMat.uniforms.uColor.value.lerp(targetBeamCol, 0.06);
      const qMul = qualityMode === 'medium' ? 0.65 : 1.0;
      const targetBeamOp = (natural ? 0 : moodKey === 'golden' ? 0.12 : moodKey === 'twilight' ? 0.09 : 0.075) * qMul;
      beamMat.uniforms.uOpacity.value = T.MathUtils.lerp(beamMat.uniforms.uOpacity.value, targetBeamOp, 0.06);

      const targetMoteCol = moodKey === 'twilight' ? cMoteTwil : cMoteDay;
      moteMat.uniforms.uColor.value.lerp(targetMoteCol, 0.06);
      const targetMoteOp = (moodKey === 'twilight' ? 0.92 : moodKey === 'golden' ? 0.72 : 0.45) * qMul;
      moteMat.uniforms.uOpacity.value = T.MathUtils.lerp(moteMat.uniforms.uOpacity.value, targetMoteOp, 0.06);

      const targetSpill = moodKey === 'twilight' ? 0.68 : moodKey === 'golden' ? 0.46 : 0.22;
      spillMat.opacity = T.MathUtils.lerp(spillMat.opacity, targetSpill * Math.min(1.2, lightScale), 0.08);
    }
  };
}
