import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng, windUniforms } from './materials.js';
import {
  HERO_SITES,
  SWAN_LAKE,
  KEEP_OUT_ZONES,
  FOREGROUND_STEPPING_STONES,
  waterSignedDistance,
  pathCorridorSignedDistance,
  getGroundHeight,
  isInsideTeaHouse,
  isOnBridge,
  isOnSwanPier,
  buildingLocalToWorld
} from '../../layout.js';

function createStylizedGrassTuftGeometry() {
  const parts = [];
  // Ground-matched Genshin meadow palette: seamless moss-green base -> sunlit golden-lime tip
  const baseCol = new T.Color('#5a963d');
  const midCol = new T.Color('#80be48');
  const tipCol = new T.Color('#c8f26a');
  const tmp = new T.Color();
  const upNorm = new T.Vector3();

  // 5 delicate curved tapered blades per clump with upward-biased normals
  for (let b = 0; b < 5; b++) {
    const ang = (b / 5) * Math.PI * 2 + 0.28 + (b % 2) * 0.22;
    const w = 0.062;
    const h = 0.19 + (b % 3) * 0.048;
    const lean = 0.10 + (b % 2) * 0.045;
    const rOff = 0.035 + (b % 2) * 0.025;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const ox = cosA * rOff;
    const oz = sinA * rOff;
    const perpX = -sinA;
    const perpZ = cosA;

    const g = new T.BufferGeometry();
    const verts = new Float32Array([
      // bottom-left, bottom-right, mid-left, mid-right, tip
      ox + perpX * -w, 0, oz + perpZ * -w,
      ox + perpX * w, 0, oz + perpZ * w,
      ox + perpX * -w * 0.58 + cosA * lean * 0.42, h * 0.54, oz + perpZ * -w * 0.58 + sinA * lean * 0.42,
      ox + perpX * w * 0.58 + cosA * lean * 0.42, h * 0.54, oz + perpZ * w * 0.58 + sinA * lean * 0.42,
      ox + cosA * lean, h, oz + sinA * lean
    ]);
    const idx = [0, 1, 2, 1, 3, 2, 2, 3, 4];
    g.setAttribute('position', new T.BufferAttribute(verts, 3));
    g.setIndex(idx);
    const nonIdx = g.toNonIndexed();
    g.dispose();

    const pAttr = nonIdx.attributes.position;
    const cols = new Float32Array(pAttr.count * 3);
    const norms = new Float32Array(pAttr.count * 3);
    for (let i = 0; i < pAttr.count; i++) {
      const f = T.MathUtils.clamp(pAttr.getY(i) / h, 0, 1);
      if (f < 0.5) tmp.lerpColors(baseCol, midCol, f * 2);
      else tmp.lerpColors(midCol, tipCol, (f - 0.5) * 2);
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;

      // Upward-biased soft normal (Genshin grass technique so blades blend seamlessly into meadow terrain)
      upNorm.set(cosA * 0.16, 0.96, sinA * 0.16).normalize();
      norms[i * 3] = upNorm.x;
      norms[i * 3 + 1] = upNorm.y;
      norms[i * 3 + 2] = upNorm.z;
    }
    nonIdx.setAttribute('color', new T.BufferAttribute(cols, 3));
    nonIdx.setAttribute('normal', new T.BufferAttribute(norms, 3));
    parts.push(nonIdx);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged;
}

function createWildflowerClusterGeometry() {
  const parts = [];
  // Short stem + 4 small tilted petals forming a crisp painterly meadow flower
  const stem = new T.CylinderGeometry(0.012, 0.016, 0.22, 4, 1);
  stem.translate(0, 0.11, 0);
  const stemNI = stem.toNonIndexed();
  stem.dispose();
  const sPos = stemNI.attributes.position;
  const sCol = new Float32Array(sPos.count * 3);
  for (let i = 0; i < sPos.count; i++) {
    sCol[i * 3] = 0.28;
    sCol[i * 3 + 1] = 0.56;
    sCol[i * 3 + 2] = 0.28;
  }
  stemNI.setAttribute('color', new T.BufferAttribute(sCol, 3));
  parts.push(stemNI);

  const petalBase = new T.CircleGeometry(0.068, 5);
  for (let p = 0; p < 4; p++) {
    const a = (p / 4) * Math.PI * 2;
    const pg = petalBase.clone();
    pg.rotateX(-Math.PI * 0.42);
    pg.rotateY(a);
    pg.translate(Math.cos(a) * 0.045, 0.235, Math.sin(a) * 0.045);
    const pNI = pg.toNonIndexed();
    pg.dispose();
    const pp = pNI.attributes.position;
    const pc = new Float32Array(pp.count * 3);
    for (let i = 0; i < pp.count; i++) {
      pc[i * 3] = 1.0;
      pc[i * 3 + 1] = 1.0;
      pc[i * 3 + 2] = 1.0;
    }
    pNI.setAttribute('color', new T.BufferAttribute(pc, 3));
    parts.push(pNI);
  }
  petalBase.dispose();
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  merged.computeVertexNormals();
  return merged;
}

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

function attachWindSway(mat, cacheKey, amp = 0.22, tipWaveBoost = false) {
  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWindAmp = windUniforms.uWindAmp;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWindAmp;
        varying float vWindGust;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 _instPos = vec3(0.0);
        #ifdef USE_INSTANCING
          _instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #endif
        float _gust = sin(uTime * 1.65 + _instPos.x * 0.22 + _instPos.z * 0.18) * 0.65
                    + cos(uTime * 1.05 - _instPos.x * 0.15 + _instPos.z * 0.29) * 0.35;
        float _hFactor = clamp(position.y * 2.8, 0.0, 1.0);
        vWindGust = max(0.0, _gust) * _hFactor;
        transformed.x += _gust * _hFactor * ${amp.toFixed(3)} * uWindAmp;
        transformed.z += _gust * _hFactor * ${(amp * 0.55).toFixed(3)} * uWindAmp;`
      );
    if (tipWaveBoost) {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying float vWindGust;`
        )
        .replace(
          '#include <normal_fragment_begin>',
          `#include <normal_fragment_begin>
          // Keep grass normals facing upward on BOTH front and back faces (prevents dark backface spikes!)
          normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);`
        )
        .replace(
          '#include <dithering_fragment>',
          `// Sunlit wind-wave highlight sweeping across meadow grass tips (Genshin / BotW feel)
          gl_FragColor.rgb += vec3(0.11, 0.14, 0.04) * vWindGust;
          #include <dithering_fragment>`
        );
    }
  };
}

function isGrassAllowed(x, z) {
  if (waterSignedDistance(x, z) < 0.42) return false;
  if (pathCorridorSignedDistance(x, z) < 0.30) return false;
  if (isOnBridge(x, z, 0.9, 0.9) || isOnSwanPier(x, z, 0.9, 0.9)) return false;
  if (isInsideTeaHouse(x, z)) return false;

  // Exclude Tea House veranda/steps, Jeongja deck, Balloon Pad deck, and Memory stone pockets
  if (Math.hypot(x - HERO_SITES.teaHouse.x, z - HERO_SITES.teaHouse.z) < 5.05) return false;
  if (Math.hypot(x - HERO_SITES.jeongja.x, z - HERO_SITES.jeongja.z) < 3.45) return false;
  if (HERO_SITES.balloonPad && Math.hypot(x - HERO_SITES.balloonPad.x, z - HERO_SITES.balloonPad.z) < 4.05) return false;

  for (let i = 0; i < FOREGROUND_STEPPING_STONES.length; i++) {
    const st = FOREGROUND_STEPPING_STONES[i];
    if (Math.hypot(x - st.x, z - st.z) < 0.85) return false;
  }
  for (let i = 0; i < KEEP_OUT_ZONES.length; i++) {
    const kz = KEEP_OUT_ZONES[i];
    if (kz.kind === 'memory' || kz.kind === 'discovery') {
      if (Math.hypot(x - kz.x, z - kz.z) < 1.85) return false;
    }
  }
  return true;
}

export function buildGardenAtmosphere(scene) {
  const rng = createRng(912);
  const dummy = new T.Object3D();

  // 1. Lush Genshin-style Wind-Swaying 3D Meadow Grass (1 InstancedMesh, organic meadow drifts)
  const grassSpots = [];
  const maxGrassTarget = 4200;
  // Seed ~150 organic meadow drift centers so grass forms lush carpets instead of sparse dots
  const driftCenters = [];
  for (let d = 0; d < 240 && driftCenters.length < 150; d++) {
    const cx = -24.5 + rng() * 76.0;
    const cz = -22.5 + rng() * 42.0;
    if (isGrassAllowed(cx, cz)) driftCenters.push([cx, cz, 1.4 + rng() * 2.6]);
  }
  // 70% clustered meadow drifts, 30% broad field fill
  const clusterQuota = Math.floor(maxGrassTarget * 0.70);
  for (let attempt = 0; attempt < 11000 && grassSpots.length < clusterQuota && driftCenters.length > 0; attempt++) {
    const c = driftCenters[Math.floor(rng() * driftCenters.length)];
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * c[2];
    const x = c[0] + Math.cos(a) * r;
    const z = c[1] + Math.sin(a) * r;
    if (!isGrassAllowed(x, z)) continue;
    const y = getGroundHeight(x, z);
    grassSpots.push([x, y - 0.025, z, 0.85 + rng() * 0.65, rng() * Math.PI * 2, 0.90 + rng() * 0.20]);
  }
  for (let attempt = 0; attempt < 8000 && grassSpots.length < maxGrassTarget; attempt++) {
    const x = -25.5 + rng() * 79.0;
    const z = -23.5 + rng() * 44.0;
    if (!isGrassAllowed(x, z)) continue;
    const y = getGroundHeight(x, z);
    grassSpots.push([x, y - 0.025, z, 0.78 + rng() * 0.62, rng() * Math.PI * 2, 0.90 + rng() * 0.20]);
  }

  const grassGeo = createStylizedGrassTuftGeometry();
  const grassMat = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide
  });
  attachWindSway(grassMat, 'genshin-grass-sway-v2', 0.16, true);
  const grassInst = new T.InstancedMesh(grassGeo, grassMat, Math.max(1, grassSpots.length));
  grassInst.castShadow = false;
  grassInst.receiveShadow = true;
  grassInst.frustumCulled = false;
  const cTmp = new T.Color();
  grassSpots.forEach(([x, y, z, sc, rot, shade], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(sc * 1.12, sc * (0.88 + (i % 5) * 0.07), sc * 1.12);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
    cTmp.setRGB(shade * 0.98, shade * 1.03, shade * 0.94);
    grassInst.setColorAt(i, cTmp);
  });
  grassInst.count = grassSpots.length;
  scene.add(grassInst);

  // 2. Wind-Swaying Meadow Wildflowers (1 InstancedMesh)
  const flowerPalette = [
    new T.Color('#ffd0e4'), // soft sakura pink
    new T.Color('#fff2b8'), // warm buttercream
    new T.Color('#cfe4ff'), // sky periwinkle
    new T.Color('#fff9f0')  // pearl white
  ];
  const flowerSpots = [];
  const maxFlowersTarget = 360;
  for (let attempt = 0; attempt < 3200 && flowerSpots.length < maxFlowersTarget; attempt++) {
    const x = -24.5 + rng() * 77.0;
    const z = -22.5 + rng() * 42.0;
    if (!isGrassAllowed(x, z)) continue;
    const y = getGroundHeight(x, z);
    flowerSpots.push([x, y - 0.01, z, 0.82 + rng() * 0.55, rng() * Math.PI * 2, Math.floor(rng() * flowerPalette.length)]);
  }
  const flowerGeo = createWildflowerClusterGeometry();
  const flowerMat = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide
  });
  attachWindSway(flowerMat, 'stylized-flower-sway-v1', 0.14);
  const flowerInst = new T.InstancedMesh(flowerGeo, flowerMat, Math.max(1, flowerSpots.length));
  flowerInst.castShadow = false;
  flowerInst.receiveShadow = false;
  flowerInst.frustumCulled = false;
  flowerSpots.forEach(([x, y, z, sc, rot, colIdx], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(i, dummy.matrix);
    flowerInst.setColorAt(i, flowerPalette[colIdx]);
  });
  flowerInst.count = flowerSpots.length;
  scene.add(flowerInst);

  // 3. Soft Volumetric-Style Sunbeams / Moonlight Shafts (1 shared ShaderMaterial)
  const beamMat = new T.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new T.Color('#ffe4ab') },
      uOpacity: { value: 0.14 }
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
    [SWAN_LAKE.islandX, SWAN_LAKE.islandZ]
  ];
  beamAnchors.forEach(([bx, bz]) => {
    const m = new T.Mesh(beamGeo, beamMat);
    const by = getGroundHeight(bx, bz);
    m.position.set(bx + 1.4, by + 5.8, bz + 0.6);
    m.rotation.set(0.14, 0, -0.26);
    sunbeamGroup.add(m);
  });
  scene.add(sunbeamGroup);

  // 4. Warm Tea House (Chajip) Doorway Glow Pool spilling across front veranda & steps
  const thDoorWorld = buildingLocalToWorld(3.15, 0, HERO_SITES.teaHouse);
  const thBaseY = getGroundHeight(HERO_SITES.teaHouse.x, HERO_SITES.teaHouse.z);
  const spillMat = new T.MeshBasicMaterial({
    map: makeRadialGlowTexture('rgba(255, 218, 145, 0.72)', 'rgba(255, 188, 102, 0.30)', 'rgba(255, 170, 85, 0.0)'),
    transparent: true,
    opacity: 0.35,
    blending: T.AdditiveBlending,
    depthWrite: false
  });
  const teaSpillMesh = new T.Mesh(new T.PlaneGeometry(3.8, 3.2), spillMat);
  teaSpillMesh.rotation.x = -Math.PI / 2;
  teaSpillMesh.position.set(thDoorWorld.x, thBaseY + 0.805, thDoorWorld.z);
  scene.add(teaSpillMesh);

  // 5. GPU-Animated Ambient Golden Pollen / Twilight Fireflies (1 Points draw call, 0 CPU loop!)
  const moteCount = 110;
  const motePos = new Float32Array(moteCount * 3);
  const moteSeed = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const mx = -24 + rng() * 76;
    const mz = -22 + rng() * 40;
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
    grassInst,
    flowerInst,
    sunbeamGroup,
    teaSpillMesh,
    motePoints,
    setQuality(level) {
      qualityMode = level;
      if (level === 'low') {
        grassInst.visible = false;
        grassInst.count = 0;
        flowerInst.visible = false;
        flowerInst.count = 0;
        sunbeamGroup.visible = false;
        motePoints.visible = false;
      } else if (level === 'medium') {
        grassInst.visible = true;
        grassInst.count = Math.floor(grassSpots.length * 0.5);
        flowerInst.visible = true;
        flowerInst.count = Math.floor(flowerSpots.length * 0.5);
        sunbeamGroup.visible = true;
        motePoints.visible = true;
      } else {
        grassInst.visible = true;
        grassInst.count = grassSpots.length;
        flowerInst.visible = true;
        flowerInst.count = flowerSpots.length;
        sunbeamGroup.visible = true;
        motePoints.visible = true;
      }
    },
    update(t, moodKey, lightScale = 1.0) {
      beamMat.uniforms.uTime.value = t;
      moteMat.uniforms.uTime.value = t;

      const targetBeamCol = moodKey === 'twilight' ? cBeamTwil : moodKey === 'golden' ? cBeamGold : cBeamDay;
      beamMat.uniforms.uColor.value.lerp(targetBeamCol, 0.06);
      const qMul = qualityMode === 'medium' ? 0.65 : 1.0;
      const targetBeamOp = (moodKey === 'golden' ? 0.12 : moodKey === 'twilight' ? 0.09 : 0.075) * qMul;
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
