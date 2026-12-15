import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createProceduralPBRTextures } from './proceduralTextures.js';

export const PALETTE = {
  blossomDeep: '#D98DA9',
  blossomMid: '#F1B3C8',
  blossomPale: '#F6D6DD',
  warmIvory: '#F2E5C9',
  amberCore: '#F5C987',
  lanternGlow: '#FFD9A0',
  giwaDark: '#343A40',
  giwaMid: '#4A525A',
  dancheongSage: '#4F7965',
  dancheongVermilion: '#B44B3E',
  graniteLight: '#8A8D8F',
  graniteDark: '#6E7376',
  twilightBlue: '#6C7D96',
  shadowBlue: '#556882',
  lavenderDusk: '#9E93B0',
  barkBrown: '#4B3834',
  grassMuted: '#6E8465',
  fogColor: '#E5ECF3',
  pondDeep: '#30413A'
};

export const windUniforms = {
  uTime: { value: 0 },
  uWindAmp: { value: 1.0 }
};

export function createRng(initialSeed = 78) {
  let seed = initialSeed >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function createMaterialLibrary(renderer) {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 4);
  const proc = createProceduralPBRTextures(maxAniso);

  /**
   * Unified Albion Online Stylized Painterly Shader Compositor (onBeforeCompile).
   * Combines without ever overwriting hooks:
   *  1) Optional GPU wind sway (sakura & evergreen crowns)
   *  2) Optional top-normal powdery winter snow dusting
   *  3) Albion stylized soft-wrapped lighting: cool slate-lavender shadow lift + warm upward bounce + subtle Fresnel silhouette rim light
   */
  function applyStylizedShader(
    material,
    {
      snow = null,
      wind = null,
      rimStrength = 0.16,
      rimColor = [0.84, 0.91, 1.0],
      coolShadowLift = 0.12
    } = {}
  ) {
    const key = `albion-s${snow ? `${snow.strength}-${snow.minY}` : 0}-w${wind ? `${wind.amp}-${wind.speed}` : 0}-r${rimStrength}-c${coolShadowLift}`;
    material.customProgramCacheKey = () => key;
    material.onBeforeCompile = (shader) => {
      if (wind) {
        shader.uniforms.uTime = windUniforms.uTime;
        shader.uniforms.uWindAmp = windUniforms.uWindAmp;
      }

      const vDecls =
        (wind ? `uniform float uTime;\nuniform float uWindAmp;\n` : '') +
        `varying vec3 vAlbWorldPos;\nvarying vec3 vAlbWorldNormal;\n`;
      shader.vertexShader = vDecls + shader.vertexShader;

      if (wind) {
        const wExpr = wind.usePosY
          ? `clamp(position.y, 0.0, 1.0)`
          : `max(0.0, uv.y - ${(wind.heightStart || 0).toFixed(2)})`;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float wFactor = ${wExpr};
          vec4 wvp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wvp = instanceMatrix * wvp;
          #endif
          float wPhase = wvp.x * 0.45 + wvp.z * 0.38;
          transformed.x += sin(uTime * ${wind.speed.toFixed(2)} + wPhase) * ${wind.amp.toFixed(3)} * wFactor * uWindAmp;
          transformed.z += cos(uTime * ${(wind.speed * 0.83).toFixed(2)} + wPhase * 1.3) * ${(wind.amp * 0.7).toFixed(3)} * wFactor * uWindAmp;`
        );
      }

      shader.vertexShader = shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 albWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          albWp = instanceMatrix * albWp;
        #endif
        albWp = modelMatrix * albWp;
        vAlbWorldPos = albWp.xyz;
        vec3 albWn = objectNormal;
        #ifdef USE_INSTANCING
          albWn = mat3(instanceMatrix) * albWn;
        #endif
        vAlbWorldNormal = normalize(mat3(modelMatrix) * albWn);`
      );

      shader.fragmentShader =
        `varying vec3 vAlbWorldPos;\nvarying vec3 vAlbWorldNormal;\n` + shader.fragmentShader;

      if (snow) {
        const ns = snow.noiseScale || 0.9;
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float upMask = smoothstep(${snow.minY.toFixed(2)}, 0.96, vAlbWorldNormal.y);
          float frostNoise = 0.56
            + 0.27 * sin(vAlbWorldPos.x * ${ns.toFixed(2)} + cos(vAlbWorldPos.z * ${(ns * 1.15).toFixed(2)}))
            + 0.17 * cos(vAlbWorldPos.z * ${(ns * 1.9).toFixed(2)} - vAlbWorldPos.x * ${(ns * 0.7).toFixed(2)});
          float snowAmt = clamp(upMask * clamp(frostNoise, 0.26, 1.0) * ${snow.strength.toFixed(2)}, 0.0, ${snow.strength.toFixed(2)});
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.94, 0.97, 1.0), snowAmt);`
        );
      }

      // Genshin / Studio Ghibli stylized cel-shaded luminance wrap + warm-key / saturated-lavender shadow lift + crisp Fresnel rim
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `vec3 albN = normalize(vAlbWorldNormal);
        vec3 albV = normalize(cameraPosition - vAlbWorldPos);
        // Double-sided alpha cards: use the visible face's normal so back faces don't glow
        albN = gl_FrontFacing ? albN : -albN;
        float albFres = pow(1.0 - clamp(dot(albN, albV), 0.0, 1.0), 2.8);
        float albUp = clamp(albN.y * 0.5 + 0.5, 0.0, 1.0);
        // Soft-stepped Genshin cel luminance band: lifts sunlit key side into warm painterliness & keeps shadows vibrant
        float albLum = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float celBand = smoothstep(0.14, 0.24, albLum) * 0.10 + smoothstep(0.42, 0.56, albLum) * 0.06;
        gl_FragColor.rgb *= mix(vec3(0.95, 0.96, 1.05), vec3(1.07, 1.04, 0.97), smoothstep(0.16, 0.36, albLum));
        gl_FragColor.rgb += gl_FragColor.rgb * celBand;
        // Lift dark undersides subtly toward cool alpine lavender-blue (never muddy black)
        vec3 coolTint = vec3(0.42, 0.42, 0.78);
        float shadowFactor = (1.0 - albUp) * ${(coolShadowLift * 1.55).toFixed(3)};
        gl_FragColor.rgb = mix(gl_FragColor.rgb, max(gl_FragColor.rgb, coolTint * 0.48), shadowFactor);
        // Painted violet-blue shadow pooling in deep shade
        float albShade = 1.0 - smoothstep(0.01, 0.11, albLum);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.86, 0.90, 1.24) + vec3(0.010, 0.008, 0.026), albShade * 0.22);
        // Crisp anime silhouette rim: cool sky rim on top-facing edges, warm golden sunlight on sides
        vec3 albRimSky = vec3(${rimColor[0].toFixed(2)}, ${rimColor[1].toFixed(2)}, ${rimColor[2].toFixed(2)});
        vec3 albRimSun = vec3(1.0, 0.84, 0.58);
        vec3 albRim = mix(albRimSun, albRimSky, albUp * albUp);
        gl_FragColor.rgb += albRim * albFres * ${(rimStrength * 1.85).toFixed(3)} * (0.45 + 0.55 * albUp);
        #include <dithering_fragment>`
      );
    };
  }

  // Procedural 512×512 Hand-Painted PBR Textures (zero external image downloads)
  const grassTex = proc.grassColor;
  const soilTex = proc.gravelColor;
  const terrainNormal = proc.grassBump;
  const blossomTex = proc.sakuraCardTex;
  const lilyPadTex = proc.lilyPadTex;
  const shojiTex = proc.hanjiColor;
  const waterNormal = proc.graniteBump;
  const skyTex = proc.skyTex;

  const barkMat = new T.MeshStandardMaterial({
    map: proc.barkColor,
    bumpMap: proc.barkBump,
    bumpScale: 0.042,
    roughnessMap: proc.barkRough,
    roughness: 0.88,
    metalness: 0.0,
    emissive: new T.Color('#3a2216'),
    emissiveIntensity: 0.42
  });
  applyStylizedShader(barkMat, { rimStrength: 0.16, coolShadowLift: 0.14 });

  const stoneMat = new T.MeshStandardMaterial({
    map: proc.graniteColor,
    bumpMap: proc.graniteBump,
    bumpScale: 0.044,
    roughnessMap: proc.graniteRough,
    roughness: 0.88,
    metalness: 0.02
  });
  applyStylizedShader(stoneMat, {
    snow: { strength: 0.25, minY: 0.68, noiseScale: 1.15 },
    rimStrength: 0.18,
    coolShadowLift: 0.14
  });

  // Smooth sculpted mossy river-granite boulder material (NO flat-shaded low-poly triangles!)
  const boulderMat = new T.MeshStandardMaterial({
    bumpMap: proc.flagstoneBump,
    bumpScale: 0.032,
    roughness: 0.88,
    metalness: 0.02,
    vertexColors: true
  });
  applyStylizedShader(boulderMat, {
    snow: { strength: 0.10, minY: 0.84, noiseScale: 1.25 },
    rimStrength: 0.22,
    coolShadowLift: 0.16
  });

  // Hand-painted natural weathered granite flagstone for entrance stepping stones (zero brick grid!)
  const flagstoneMat = new T.MeshStandardMaterial({
    map: proc.flagstoneColor,
    bumpMap: proc.flagstoneBump,
    bumpScale: 0.036,
    roughness: 0.88,
    metalness: 0.02
  });
  applyStylizedShader(flagstoneMat, {
    rimStrength: 0.16,
    coolShadowLift: 0.12
  });

  const stoneDarkMat = new T.MeshStandardMaterial({
    color: '#7c828b',
    map: proc.graniteColor,
    bumpMap: proc.graniteBump,
    bumpScale: 0.046,
    roughnessMap: proc.graniteRough,
    roughness: 0.90,
    metalness: 0.02
  });
  applyStylizedShader(stoneDarkMat, {
    snow: { strength: 0.34, minY: 0.60, noiseScale: 1.2 },
    rimStrength: 0.18,
    coolShadowLift: 0.16
  });

  const gravelMat = new T.MeshStandardMaterial({
    map: proc.gravelColor,
    bumpMap: proc.gravelBump,
    bumpScale: 0.028,
    roughnessMap: proc.gravelRough,
    roughness: 0.94,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });

  const groundMat = new T.MeshStandardMaterial({
    map: proc.grassColor,
    bumpMap: proc.grassBump,
    bumpScale: 0.022,
    roughnessMap: proc.grassRough,
    roughness: 0.95,
    metalness: 0.0,
    vertexColors: true
  });
  applyStylizedShader(groundMat, {
    snow: { strength: 0.12, minY: 0.86, noiseScale: 0.42 },
    rimStrength: 0.04,
    coolShadowLift: 0.08
  });

  const woodMat = new T.MeshStandardMaterial({
    color: '#c2a28c',
    map: proc.timberColor,
    bumpMap: proc.timberBump,
    bumpScale: 0.036,
    roughnessMap: proc.timberRough,
    roughness: 0.78,
    metalness: 0.02
  });
  applyStylizedShader(woodMat, { rimStrength: 0.16, coolShadowLift: 0.12 });

  const woodDarkMat = new T.MeshStandardMaterial({
    color: '#8c6652',
    map: proc.timberColor,
    bumpMap: proc.timberBump,
    bumpScale: 0.04,
    roughnessMap: proc.timberRough,
    roughness: 0.82,
    metalness: 0.02
  });
  applyStylizedShader(woodDarkMat, { rimStrength: 0.18, coolShadowLift: 0.15 });

  const roofTileMat = new T.MeshStandardMaterial({
    color: '#9ba8b8',
    map: proc.giwaColor,
    bumpMap: proc.giwaBump,
    bumpScale: 0.092,
    roughnessMap: proc.giwaRough,
    roughness: 0.68,
    metalness: 0.10,
    side: T.DoubleSide
  });
  applyStylizedShader(roofTileMat, {
    snow: { strength: 0.26, minY: 0.66, noiseScale: 1.05 },
    rimStrength: 0.20,
    coolShadowLift: 0.12
  });

  // Warm ivory Korean hanji lattice sliding doors (for lakeside tea house)
  const hanjiMat = new T.MeshStandardMaterial({
    map: proc.hanjiColor,
    bumpMap: proc.hanjiBump,
    bumpScale: 0.025,
    emissiveMap: proc.hanjiEmissive,
    emissive: new T.Color('#ffd9a0'),
    emissiveIntensity: 0.48,
    roughness: 0.80,
    metalness: 0.0
  });

  // Warm glowing hanji core for granite stone lanterns
  const shojiMat = new T.MeshStandardMaterial({
    color: '#fff2d8',
    emissive: new T.Color('#ffd9a0'),
    emissiveIntensity: 1.62,
    roughness: 0.52
  });

  // Bleed-safe painterly sakura blossom-cluster alpha card (alphaTest: 0.45 + GPU wind + warm-pink rim)
  const sakuraCardMat = new T.MeshStandardMaterial({
    map: proc.sakuraCardTex,
    alphaTest: 0.45,
    side: T.DoubleSide,
    roughness: 0.80,
    metalness: 0.0,
    emissive: new T.Color('#b46b89'),
    emissiveIntensity: 0.22
  });
  applyStylizedShader(sakuraCardMat, {
    wind: { heightStart: 0.12, amp: 0.055, speed: 1.35 },
    rimStrength: 0.20,
    rimColor: [1.0, 0.90, 0.95],
    coolShadowLift: 0.12
  });
  const blossomCardMat = sakuraCardMat;

  // Stylized Genshin/Korean pine alpha card (rich jade-spruce shade + sunlit sage rim, never flat black!)
  const evergreenMat = new T.MeshStandardMaterial({
    map: proc.evergreenCardTex,
    alphaTest: 0.44,
    side: T.DoubleSide,
    roughness: 0.84,
    metalness: 0.0,
    emissive: new T.Color('#1f5440'),
    emissiveIntensity: 0.24
  });
  applyStylizedShader(evergreenMat, {
    wind: { heightStart: 0.15, amp: 0.032, speed: 1.1 },
    rimStrength: 0.22,
    rimColor: [0.78, 0.96, 0.86],
    coolShadowLift: 0.14
  });

  const shrubLeafCardMat = new T.MeshStandardMaterial({
    map: proc.shrubLeafCardTex,
    alphaTest: 0.44,
    side: T.DoubleSide,
    roughness: 0.84,
    metalness: 0.0,
    emissive: new T.Color('#23542e'),
    emissiveIntensity: 0.14
  });
  applyStylizedShader(shrubLeafCardMat, {
    wind: { heightStart: 0.10, amp: 0.036, speed: 1.45 },
    rimStrength: 0.24,
    rimColor: [0.90, 1.0, 0.78],
    coolShadowLift: 0.14
  });

  const grassCardMat = evergreenMat;
  const shrubCardMat = shrubLeafCardMat;

  const foliage3DMat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.86,
    metalness: 0.0
  });
  const shrubMat = new T.MeshStandardMaterial({
    vertexColors: true,
    bumpMap: proc.grassBump,
    bumpScale: 0.018,
    roughness: 0.86,
    metalness: 0.0
  });
  applyStylizedShader(shrubMat, {
    snow: { strength: 0.12, minY: 0.80, noiseScale: 1.45 },
    rimStrength: 0.22,
    rimColor: [0.88, 0.98, 0.82],
    coolShadowLift: 0.16
  });

  // Smooth sphericalized-normal sakura canopy clouds (vertex gradient × per-instance pink tint)
  const blossomClumpMat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.0,
    emissive: new T.Color('#bd688d'),
    emissiveIntensity: 0.25
  });
  applyStylizedShader(blossomClumpMat, {
    wind: { usePosY: true, amp: 0.03, speed: 1.35 },
    snow: { strength: 0.14, minY: 0.82, noiseScale: 1.6 },
    rimStrength: 0.2,
    rimColor: [1.0, 0.9, 0.95],
    coolShadowLift: 0.1
  });

  const dancheongSageMat = new T.MeshStandardMaterial({
    color: PALETTE.dancheongSage,
    roughness: 0.78,
    metalness: 0.02
  });

  const dancheongVermilionMat = new T.MeshStandardMaterial({
    color: PALETTE.dancheongVermilion,
    roughness: 0.76,
    metalness: 0.02
  });

  // Joseon Royal Palace Stylized Materials (all cel-shaded to match the garden!)
  const bakseokMat = new T.MeshStandardMaterial({
    map: proc.bakseokColor,
    bumpMap: proc.bakseokBump,
    bumpScale: 0.032,
    roughness: 0.92,
    metalness: 0.02
  });
  applyStylizedShader(bakseokMat, { rimStrength: 0.08, coolShadowLift: 0.10 });

  const vermilionPillarMat = new T.MeshStandardMaterial({
    color: '#b83c30',
    map: proc.timberColor,
    bumpMap: proc.timberBump,
    bumpScale: 0.028,
    roughness: 0.72,
    metalness: 0.04
  });
  applyStylizedShader(vermilionPillarMat, { rimStrength: 0.20, coolShadowLift: 0.14 });

  const dancheongBeamMat = new T.MeshStandardMaterial({
    map: proc.dancheongColor,
    roughness: 0.74,
    metalness: 0.04
  });
  applyStylizedShader(dancheongBeamMat, { rimStrength: 0.18, coolShadowLift: 0.14 });

  const kkotdamMat = new T.MeshStandardMaterial({
    map: proc.kkotdamColor,
    bumpMap: proc.kkotdamBump,
    bumpScale: 0.045,
    roughness: 0.88,
    metalness: 0.02
  });
  applyStylizedShader(kkotdamMat, {
    snow: { strength: 0.16, minY: 0.78, noiseScale: 1.2 },
    rimStrength: 0.16,
    coolShadowLift: 0.14
  });

  const palacePlasterMat = new T.MeshStandardMaterial({
    map: proc.palacePlasterColor,
    roughness: 0.90,
    metalness: 0.0
  });
  applyStylizedShader(palacePlasterMat, { rimStrength: 0.14, coolShadowLift: 0.12 });

  // Soft warm Hanji lattice for large palace walls & gatehouse (avoids twilight bloom blow-out!)
  const palaceHanjiMat = new T.MeshStandardMaterial({
    map: proc.hanjiColor,
    bumpMap: proc.hanjiBump,
    bumpScale: 0.024,
    emissiveMap: proc.hanjiEmissive,
    emissive: new T.Color('#ffd394'),
    emissiveIntensity: 0.22,
    roughness: 0.84,
    metalness: 0.0
  });

  const irworobongdoMat = new T.MeshStandardMaterial({
    map: proc.irworobongdoTex,
    emissiveMap: proc.irworobongdoTex,
    emissive: new T.Color('#ffdca8'),
    emissiveIntensity: 0.22,
    roughness: 0.65,
    metalness: 0.08
  });

  const palaceBronzeMat = new T.MeshStandardMaterial({
    color: '#4c5e56',
    roughness: 0.42,
    metalness: 0.72
  });
  applyStylizedShader(palaceBronzeMat, { rimStrength: 0.24, coolShadowLift: 0.12 });

  const ropeMat = new T.MeshStandardMaterial({
    color: '#a68f6c',
    roughness: 0.94,
    metalness: 0.0
  });

  // Unified vertex-colored material for globally batched solid-colored static props & landmarks
  const bakedPropsMat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.76,
    metalness: 0.06
  });
  applyStylizedShader(bakedPropsMat, {
    snow: { strength: 0.16, minY: 0.80, noiseScale: 1.6 },
    rimStrength: 0.16,
    coolShadowLift: 0.14
  });

  const lilyPadMat = new T.MeshStandardMaterial({
    map: lilyPadTex,
    alphaTest: 0.4,
    side: T.DoubleSide,
    roughness: 0.72,
    metalness: 0.02
  });

  const linenMat = new T.MeshStandardMaterial({
    color: '#efe6d8',
    roughness: 0.92,
    side: T.DoubleSide
  });

  const photoArtTex = proc.hanjiColor;
  const cinemaArtTex = proc.giwaColor;
  const welcomeSignTex = proc.timberColor;

  const ceramicMat = new T.MeshPhysicalMaterial({
    color: '#f3ebe1',
    roughness: 0.2,
    metalness: 0.04,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14
  });

  const darkMetalMat = new T.MeshStandardMaterial({
    color: '#2c2938',
    roughness: 0.36,
    metalness: 0.76
  });

  const brassMat = new T.MeshPhysicalMaterial({
    color: '#e6c17a',
    roughness: 0.24,
    metalness: 0.88,
    clearcoat: 0.35,
    clearcoatRoughness: 0.2
  });

  const glassMat = new T.MeshPhysicalMaterial({
    color: '#ece6fa',
    roughness: 0.08,
    metalness: 0.08,
    clearcoat: 1.0,
    envMapIntensity: 1.6,
    transparent: true,
    opacity: 0.44
  });

  // Soft radial glow texture for lantern halos, fireflies & moon aura
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 128;
  const gctx = glowCanvas.getContext('2d');
  const grad = gctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 240, 200, 1)');
  grad.addColorStop(0.18, 'rgba(255, 214, 150, 0.65)');
  grad.addColorStop(0.5, 'rgba(255, 185, 115, 0.14)');
  grad.addColorStop(1, 'rgba(255, 185, 115, 0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 128, 128);
  const glowTex = new T.CanvasTexture(glowCanvas);
  glowTex.colorSpace = T.SRGBColorSpace;

  // Soft contact shadow decal texture
  const shadCanvas = document.createElement('canvas');
  shadCanvas.width = shadCanvas.height = 64;
  const sctx = shadCanvas.getContext('2d');
  const sg = sctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  sg.addColorStop(0, 'rgba(18, 22, 34, 0.55)');
  sg.addColorStop(0.55, 'rgba(18, 22, 34, 0.22)');
  sg.addColorStop(1, 'rgba(18, 22, 34, 0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 64, 64);
  const contactShadowTex = new T.CanvasTexture(shadCanvas);

  const contactShadowMat = new T.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2
  });

  // Procedural story-specific high-DPI textures (non-invented, crisp details)
  // 1. Memory 02: Intentional non-face assignment photo placeholder card
  const phCanvas = document.createElement('canvas');
  phCanvas.width = 512;
  phCanvas.height = 384;
  const pctx = phCanvas.getContext('2d');
  const pGrad = pctx.createLinearGradient(0, 0, 0, 384);
  pGrad.addColorStop(0, '#f6efe4');
  pGrad.addColorStop(1, '#e7dccb');
  pctx.fillStyle = pGrad;
  pctx.fillRect(0, 0, 512, 384);
  // Subtle mat border & photo corners
  pctx.strokeStyle = '#9a826b';
  pctx.lineWidth = 4;
  pctx.strokeRect(24, 24, 464, 336);
  pctx.strokeStyle = '#c5ad93';
  pctx.lineWidth = 2;
  pctx.setLineDash([8, 6]);
  pctx.strokeRect(42, 42, 428, 300);
  pctx.setLineDash([]);
  // Photo mounting corners
  pctx.fillStyle = '#6f5542';
  for (const [cx, cy, dx, dy] of [
    [36, 36, 1, 1],
    [476, 36, -1, 1],
    [36, 348, 1, -1],
    [476, 348, -1, -1]
  ]) {
    pctx.beginPath();
    pctx.moveTo(cx, cy);
    pctx.lineTo(cx + dx * 28, cy);
    pctx.lineTo(cx, cy + dy * 28);
    pctx.closePath();
    pctx.fill();
  }
  // Sustainability leaf emblem in center (no fictional faces!)
  pctx.save();
  pctx.translate(256, 142);
  pctx.fillStyle = 'rgba(105, 138, 102, 0.18)';
  pctx.beginPath();
  pctx.arc(0, 0, 54, 0, Math.PI * 2);
  pctx.fill();
  pctx.strokeStyle = '#5c7f59';
  pctx.lineWidth = 4;
  pctx.fillStyle = '#7ea37a';
  pctx.beginPath();
  pctx.moveTo(0, 34);
  pctx.bezierCurveTo(-36, 18, -38, -24, 0, -40);
  pctx.bezierCurveTo(38, -24, 36, 18, 0, 34);
  pctx.fill();
  pctx.stroke();
  pctx.beginPath();
  pctx.moveTo(0, 36);
  pctx.lineTo(0, -28);
  pctx.stroke();
  pctx.restore();
  // Typography
  pctx.fillStyle = '#4e3c30';
  pctx.textAlign = 'center';
  pctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  pctx.fillText('JULY 27, 2026 · UNIVERSITY', 256, 232);
  pctx.font = 'italic 600 28px "Cormorant Garamond", Georgia, serif';
  pctx.fillText('Sustainability Group Photo', 256, 268);
  pctx.fillStyle = '#7d6858';
  pctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
  pctx.fillText('[ Reserved for Real Group Photograph ]', 256, 304);
  const assignmentPlaceholderTex = new T.CanvasTexture(phCanvas);
  assignmentPlaceholderTex.colorSpace = T.SRGBColorSpace;

  // 2. Memory 03 & 08: University exam paper / lecture notes sheet
  const exCanvas = document.createElement('canvas');
  exCanvas.width = 256;
  exCanvas.height = 340;
  const exCtx = exCanvas.getContext('2d');
  exCtx.fillStyle = '#f8f3ea';
  exCtx.fillRect(0, 0, 256, 340);
  exCtx.fillStyle = '#3d4c63';
  exCtx.fillRect(20, 22, 140, 10);
  exCtx.fillStyle = '#7b8ba1';
  exCtx.fillRect(20, 40, 95, 6);
  exCtx.strokeStyle = '#c4baa8';
  exCtx.lineWidth = 2;
  exCtx.strokeRect(18, 16, 220, 308);
  for (let y = 68; y < 300; y += 18) {
    exCtx.strokeStyle = 'rgba(130, 148, 170, 0.45)';
    exCtx.beginPath();
    exCtx.moveTo(28, y);
    exCtx.lineTo(226, y);
    exCtx.stroke();
    if (y % 36 === 0) {
      exCtx.fillStyle = 'rgba(70, 82, 98, 0.65)';
      exCtx.fillRect(32, y - 9, 110 + ((y * 13) % 65), 4);
    }
  }
  // Subtle exam checkmark / box in corner
  exCtx.strokeStyle = '#c45b5b';
  exCtx.lineWidth = 3;
  exCtx.strokeRect(184, 24, 42, 32);
  exCtx.beginPath();
  exCtx.moveTo(193, 40);
  exCtx.lineTo(202, 48);
  exCtx.lineTo(218, 30);
  exCtx.stroke();
  const examSheetTex = new T.CanvasTexture(exCanvas);
  examSheetTex.colorSpace = T.SRGBColorSpace;

  // 3. Memory 04 & 10: Smartphone lock/notification screen (simple "Hi", no invented chat log)
  const phoneCanvas = document.createElement('canvas');
  phoneCanvas.width = 256;
  phoneCanvas.height = 512;
  const phCtx = phoneCanvas.getContext('2d');
  const scrGrad = phCtx.createLinearGradient(0, 0, 0, 512);
  scrGrad.addColorStop(0, '#1d2438');
  scrGrad.addColorStop(0.5, '#2b334d');
  scrGrad.addColorStop(1, '#3b2d44');
  phCtx.fillStyle = scrGrad;
  phCtx.fillRect(0, 0, 256, 512);
  // Clock indicator
  phCtx.fillStyle = 'rgba(255, 246, 235, 0.9)';
  phCtx.textAlign = 'center';
  phCtx.font = '300 54px "Plus Jakarta Sans", sans-serif';
  phCtx.fillText('18:42', 128, 128);
  // Warm notification card ("Hi") — high contrast against bloom
  phCtx.fillStyle = 'rgba(34, 28, 44, 0.92)';
  phCtx.strokeStyle = '#e8b878';
  phCtx.lineWidth = 4;
  phCtx.beginPath();
  phCtx.roundRect(22, 200, 212, 92, 18);
  phCtx.fill();
  phCtx.stroke();
  phCtx.fillStyle = '#e8b878';
  phCtx.textAlign = 'left';
  phCtx.font = '700 16px "Plus Jakarta Sans", sans-serif';
  phCtx.fillText('NEW MESSAGE', 42, 234);
  phCtx.fillStyle = '#fff5e6';
  phCtx.font = '700 30px "Plus Jakarta Sans", sans-serif';
  phCtx.fillText('“Hi”', 42, 272);
  const phoneLockTex = new T.CanvasTexture(phoneCanvas);
  phoneLockTex.colorSpace = T.SRGBColorSpace;

  // 4. Memory 07: Choir & organ sheet music notation
  const smCanvas = document.createElement('canvas');
  smCanvas.width = 512;
  smCanvas.height = 340;
  const smCtx = smCanvas.getContext('2d');
  smCtx.fillStyle = '#f7f0e2';
  smCtx.fillRect(0, 0, 512, 340);
  // Center book fold shadow
  const foldG = smCtx.createLinearGradient(236, 0, 276, 0);
  foldG.addColorStop(0, 'rgba(90,70,50,0)');
  foldG.addColorStop(0.5, 'rgba(90,70,50,0.28)');
  foldG.addColorStop(1, 'rgba(90,70,50,0)');
  smCtx.fillStyle = foldG;
  smCtx.fillRect(236, 0, 40, 340);
  // Staff lines & notes on both pages
  smCtx.strokeStyle = '#5c4d3d';
  smCtx.fillStyle = '#3b2f25';
  for (const pageX of [28, 278]) {
    smCtx.fillRect(pageX + 45, 24, 110, 7);
    for (let staff = 0; staff < 4; staff++) {
      const sy = 58 + staff * 66;
      smCtx.lineWidth = 1.5;
      for (let l = 0; l < 5; l++) {
        smCtx.beginPath();
        smCtx.moveTo(pageX, sy + l * 7);
        smCtx.lineTo(pageX + 204, sy + l * 7);
        smCtx.stroke();
      }
      // Measure bars & musical notes
      for (let n = 0; n < 7; n++) {
        const nx = pageX + 18 + n * 26;
        const ny = sy + ((n * 11 + staff * 7) % 4) * 7;
        smCtx.beginPath();
        smCtx.ellipse(nx, ny, 5, 3.8, -0.3, 0, Math.PI * 2);
        smCtx.fill();
        smCtx.lineWidth = 2;
        smCtx.beginPath();
        smCtx.moveTo(nx + 4, ny);
        smCtx.lineTo(nx + 4, ny - 20);
        smCtx.stroke();
      }
    }
  }
  const sheetMusicTex = new T.CanvasTexture(smCanvas);
  sheetMusicTex.colorSpace = T.SRGBColorSpace;

  // 5. Memory 09: Library study room whiteboard (teasing note)
  const wbCanvas = document.createElement('canvas');
  wbCanvas.width = 512;
  wbCanvas.height = 320;
  const wbCtx = wbCanvas.getContext('2d');
  wbCtx.fillStyle = '#f7f9fc';
  wbCtx.fillRect(0, 0, 512, 320);
  // Subtle dry-erase smudge & grid wireframe diagram on left
  wbCtx.strokeStyle = 'rgba(70, 105, 155, 0.35)';
  wbCtx.lineWidth = 3;
  wbCtx.strokeRect(28, 36, 130, 90);
  wbCtx.beginPath();
  wbCtx.moveTo(28, 60);
  wbCtx.lineTo(158, 60);
  wbCtx.stroke();
  wbCtx.strokeRect(40, 72, 46, 40);
  wbCtx.strokeRect(96, 72, 50, 40);
  // Prominent marker writing
  wbCtx.save();
  wbCtx.translate(275, 165);
  wbCtx.rotate(-0.04);
  wbCtx.fillStyle = '#24477a';
  wbCtx.textAlign = 'center';
  wbCtx.font = '700 42px "Comic Sans MS", "Segoe Print", "Plus Jakarta Sans", cursive, sans-serif';
  wbCtx.fillText('web project!!', 0, 0);
  // Marker underline flourish
  wbCtx.strokeStyle = '#c84b6b';
  wbCtx.lineWidth = 5;
  wbCtx.lineCap = 'round';
  wbCtx.beginPath();
  wbCtx.moveTo(-165, 22);
  wbCtx.quadraticCurveTo(0, 34, 168, 16);
  wbCtx.stroke();
  wbCtx.restore();
  // Small corner note "Web Project — Study Room"
  wbCtx.fillStyle = '#53687e';
  wbCtx.font = '600 16px "Plus Jakarta Sans", sans-serif';
  wbCtx.fillText('Web Project · Study Room 02', 32, 282);
  const whiteboardTex = new T.CanvasTexture(wbCanvas);
  whiteboardTex.colorSpace = T.SRGBColorSpace;

  // 6. Memory 09: Laptop web-project screen
  const wpCanvas = document.createElement('canvas');
  wpCanvas.width = 256;
  wpCanvas.height = 160;
  const wpCtx = wpCanvas.getContext('2d');
  wpCtx.fillStyle = '#1b2230';
  wpCtx.fillRect(0, 0, 256, 160);
  wpCtx.fillStyle = '#273144';
  wpCtx.fillRect(0, 0, 56, 160);
  wpCtx.fillStyle = '#f2ede4';
  wpCtx.fillRect(68, 16, 172, 128);
  wpCtx.fillStyle = '#6b94b8';
  wpCtx.fillRect(76, 24, 156, 26);
  wpCtx.fillStyle = '#d8b4a0';
  wpCtx.fillRect(76, 58, 74, 68);
  wpCtx.fillStyle = '#9bb89e';
  wpCtx.fillRect(158, 58, 74, 68);
  const webProjectScreenTex = new T.CanvasTexture(wpCanvas);
  webProjectScreenTex.colorSpace = T.SRGBColorSpace;

  // 7. Memory 10: Atmospheric late-night movie screen (origami yellow paper boat & warm crimson-amber reflection, no copyrighted film art)
  const mvCanvas = document.createElement('canvas');
  mvCanvas.width = 512;
  mvCanvas.height = 320;
  const mvCtx = mvCanvas.getContext('2d');
  const mvGrad = mvCtx.createLinearGradient(0, 0, 0, 320);
  mvGrad.addColorStop(0, '#0d101d');
  mvGrad.addColorStop(0.58, '#1a1b2f');
  mvGrad.addColorStop(1, '#261824');
  mvCtx.fillStyle = mvGrad;
  mvCtx.fillRect(0, 0, 512, 320);
  // Subtle crimson-amber streetlight reflection on dark rain puddle
  const refGrad = mvCtx.createRadialGradient(256, 220, 8, 256, 220, 145);
  refGrad.addColorStop(0, 'rgba(235, 92, 75, 0.52)');
  refGrad.addColorStop(0.5, 'rgba(245, 162, 92, 0.22)');
  refGrad.addColorStop(1, 'rgba(20, 18, 30, 0)');
  mvCtx.fillStyle = refGrad;
  mvCtx.fillRect(0, 120, 512, 200);
  // Rain streaks
  mvCtx.strokeStyle = 'rgba(185, 205, 235, 0.22)';
  mvCtx.lineWidth = 1.5;
  for (let i = 0; i < 42; i++) {
    const rx = (i * 47) % 500;
    const ry = (i * 29) % 240;
    mvCtx.beginPath();
    mvCtx.moveTo(rx, ry);
    mvCtx.lineTo(rx - 8, ry + 26);
    mvCtx.stroke();
  }
  // Yellow paper origami boat silhouette floating at center
  mvCtx.save();
  mvCtx.translate(256, 208);
  mvCtx.fillStyle = '#f2c14e';
  mvCtx.beginPath();
  mvCtx.moveTo(-48, 0);
  mvCtx.lineTo(48, 0);
  mvCtx.lineTo(32, 20);
  mvCtx.lineTo(-32, 20);
  mvCtx.closePath();
  mvCtx.fill();
  mvCtx.fillStyle = '#ffd972';
  mvCtx.beginPath();
  mvCtx.moveTo(0, -34);
  mvCtx.lineTo(24, 0);
  mvCtx.lineTo(-24, 0);
  mvCtx.closePath();
  mvCtx.fill();
  mvCtx.restore();
  const movieScreenTex = new T.CanvasTexture(mvCanvas);
  movieScreenTex.colorSpace = T.SRGBColorSpace;

  // 7b. Memory 11: Warm nostalgic pastel scrapbook placeholder for "Her Little Childhood Self" (no invented faces)
  const chCanvas = document.createElement('canvas');
  chCanvas.width = 512;
  chCanvas.height = 384;
  const chCtx = chCanvas.getContext('2d');
  const chGrad = chCtx.createLinearGradient(0, 0, 512, 384);
  chGrad.addColorStop(0, '#fff7ef');
  chGrad.addColorStop(0.55, '#fde9ee');
  chGrad.addColorStop(1, '#fce6da');
  chCtx.fillStyle = chGrad;
  chCtx.fillRect(0, 0, 512, 384);
  // Delicate pastel pink scrapbook frame & stitched inner border
  chCtx.strokeStyle = '#e7a9bd';
  chCtx.lineWidth = 6;
  chCtx.strokeRect(20, 20, 472, 344);
  chCtx.strokeStyle = '#f2c3cf';
  chCtx.lineWidth = 2;
  chCtx.setLineDash([7, 6]);
  chCtx.strokeRect(36, 36, 440, 312);
  chCtx.setLineDash([]);
  // Tiny pastel daisies in the corners
  const drawDaisy = (dx, dy, r) => {
    chCtx.save();
    chCtx.translate(dx, dy);
    chCtx.fillStyle = '#ffffff';
    for (let p = 0; p < 7; p++) {
      chCtx.save();
      chCtx.rotate((p / 7) * Math.PI * 2);
      chCtx.beginPath();
      chCtx.ellipse(0, -r * 0.72, r * 0.34, r * 0.56, 0, 0, Math.PI * 2);
      chCtx.fill();
      chCtx.restore();
    }
    chCtx.fillStyle = '#f7d07a';
    chCtx.beginPath();
    chCtx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
    chCtx.fill();
    chCtx.restore();
  };
  drawDaisy(64, 66, 15);
  drawDaisy(448, 66, 14);
  drawDaisy(64, 318, 14);
  drawDaisy(448, 318, 15);
  // Central cute daisy emblem & typography
  drawDaisy(256, 140, 30);
  chCtx.fillStyle = '#6e4e58';
  chCtx.textAlign = 'center';
  chCtx.font = 'italic 600 30px "Cormorant Garamond", Georgia, serif';
  chCtx.fillText('Her Little Childhood Self', 256, 224);
  chCtx.fillStyle = '#9c7883';
  chCtx.font = '500 16px "DM Sans", sans-serif';
  chCtx.fillText('Preschool Photograph Placeholder', 256, 260);
  chCtx.fillStyle = '#b98f9b';
  chCtx.font = '500 14px "DM Sans", sans-serif';
  chCtx.fillText('✿  warm cream · blush pink · soft peach  ✿', 256, 298);
  const childhoodPhotoTex = new T.CanvasTexture(chCanvas);
  childhoodPhotoTex.colorSpace = T.SRGBColorSpace;

  // 8. Authentic cherry blossom petal texture (ported from a-flurry-of-cherry-blossoms/script.js)
  const cpCanvas = document.createElement('canvas');
  cpCanvas.width = cpCanvas.height = 128;
  const cpCtx = cpCanvas.getContext('2d');
  cpCtx.save();
  cpCtx.translate(64, 68);
  const cpGrad = cpCtx.createRadialGradient(0, 34, 2, 0, 12, 68);
  cpGrad.addColorStop(0, 'hsl(330, 72%, 66%)');
  cpGrad.addColorStop(0.28, 'hsl(330, 62%, 78%)');
  cpGrad.addColorStop(1, 'hsl(330, 48%, 92%)');
  cpCtx.fillStyle = cpGrad;
  cpCtx.strokeStyle = 'hsl(330, 45%, 82%)';
  cpCtx.lineWidth = 1.5;
  cpCtx.beginPath();
  cpCtx.moveTo(0, 38);
  cpCtx.bezierCurveTo(-56, 18, -10, -56, 0, -18);
  cpCtx.bezierCurveTo(10, -56, 56, 18, 0, 38);
  cpCtx.fill();
  cpCtx.stroke();
  cpCtx.strokeStyle = 'rgba(205, 115, 152, 0.42)';
  cpCtx.lineWidth = 1.2;
  for (let i = -4; i < 4; i++) {
    cpCtx.beginPath();
    cpCtx.moveTo(0, 38);
    cpCtx.quadraticCurveTo(i * 11, 8, i * 3.8, -22 + Math.abs(i) * 2);
    cpCtx.stroke();
  }
  cpCtx.restore();
  const cherryPetalTex = new T.CanvasTexture(cpCanvas);
  cherryPetalTex.colorSpace = T.SRGBColorSpace;

  const cherryPetalMat = new T.MeshStandardMaterial({
    map: cherryPetalTex,
    alphaTest: 0.25,
    side: T.DoubleSide,
    roughness: 0.56,
    metalness: 0.0,
    emissive: new T.Color('#6b3048'),
    emissiveIntensity: 0.25
  });

  // 9. Luminous veined sakura-lotus petal texture for the Hero Blooming Flower at the shrine
  const lpCanvas = document.createElement('canvas');
  lpCanvas.width = 256;
  lpCanvas.height = 512;
  const lpCtx = lpCanvas.getContext('2d');
  const lpGrad = lpCtx.createLinearGradient(0, 512, 0, 0);
  lpGrad.addColorStop(0.0, '#7c4594'); // rich amethyst-plum base
  lpGrad.addColorStop(0.28, '#c972b2'); // rose-orchid mid
  lpGrad.addColorStop(0.68, '#f6bdd6'); // sakura pink upper
  lpGrad.addColorStop(1.0, '#fff4fa'); // luminous pearl tip
  lpCtx.fillStyle = lpGrad;
  lpCtx.fillRect(0, 0, 256, 512);
  // Delicate botanical veins radiating from petal base
  lpCtx.strokeStyle = 'rgba(255, 240, 250, 0.34)';
  lpCtx.lineWidth = 2.2;
  for (let i = -5; i <= 5; i++) {
    lpCtx.beginPath();
    lpCtx.moveTo(128, 512);
    lpCtx.quadraticCurveTo(128 + i * 26, 280, 128 + i * 19, 36 + Math.abs(i) * 14);
    lpCtx.stroke();
  }
  // Subtle golden inner luminescence at the base
  const lpBaseGlow = lpCtx.createRadialGradient(128, 505, 8, 128, 490, 130);
  lpBaseGlow.addColorStop(0, 'rgba(255, 224, 152, 0.72)');
  lpBaseGlow.addColorStop(1, 'rgba(255, 224, 152, 0)');
  lpCtx.fillStyle = lpBaseGlow;
  lpCtx.fillRect(0, 340, 256, 172);
  const lotusPetalTex = new T.CanvasTexture(lpCanvas);
  lotusPetalTex.colorSpace = T.SRGBColorSpace;

  const lotusPetalMat = new T.MeshPhysicalMaterial({
    map: lotusPetalTex,
    emissiveMap: lotusPetalTex,
    emissive: new T.Color('#c87ae6'),
    emissiveIntensity: 0.42,
    roughness: 0.34,
    metalness: 0.04,
    clearcoat: 0.45,
    clearcoatRoughness: 0.28,
    sheen: 0.85,
    sheenColor: new T.Color('#ffd6ee'),
    side: T.DoubleSide
  });

  // 10. Iridescent gossamer wing texture for the Player Firefly Spirit
  const wgCanvas = document.createElement('canvas');
  wgCanvas.width = 256;
  wgCanvas.height = 128;
  const wgCtx = wgCanvas.getContext('2d');
  const wgGrad = wgCtx.createLinearGradient(0, 64, 256, 64);
  wgGrad.addColorStop(0, 'rgba(255, 242, 214, 0.92)');
  wgGrad.addColorStop(0.45, 'rgba(242, 198, 248, 0.78)');
  wgGrad.addColorStop(1, 'rgba(196, 158, 255, 0.56)');
  wgCtx.fillStyle = wgGrad;
  wgCtx.fillRect(0, 0, 256, 128);
  wgCtx.strokeStyle = 'rgba(255, 246, 225, 0.62)';
  wgCtx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    wgCtx.beginPath();
    wgCtx.moveTo(0, 64);
    wgCtx.quadraticCurveTo(110, 22 + i * 17, 248, 16 + i * 19);
    wgCtx.stroke();
  }
  const gossamerWingTex = new T.CanvasTexture(wgCanvas);
  gossamerWingTex.colorSpace = T.SRGBColorSpace;

  const gossamerWingMat = new T.MeshPhysicalMaterial({
    map: gossamerWingTex,
    emissive: new T.Color('#d8a6ff'),
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.1,
    clearcoat: 0.7,
    transparent: true,
    opacity: 0.84,
    side: T.DoubleSide
  });

  // 11. Warm glowing paper material for floating Sky Wish Lanterns
  const skyLanternMat = new T.MeshStandardMaterial({
    color: '#ffe6c4',
    emissive: new T.Color('#ffaa66'),
    emissiveIntensity: 1.45,
    roughness: 0.6,
    transparent: true,
    opacity: 0.92,
    side: T.DoubleSide
  });

  return {
    textures: {
      grassTex,
      soilTex,
      terrainNormal,
      waterNormal,
      skyTex,
      photoArtTex,
      cinemaArtTex,
      welcomeSignTex,
      glowTex,
      blossomTex,
      shrubLeafCardTex: proc.shrubLeafCardTex,
      grassTuftCardTex: proc.grassTuftCardTex,
      cherryPetalTex,
      lotusPetalTex,
      gossamerWingTex,
      assignmentPlaceholderTex,
      examSheetTex,
      phoneLockTex,
      sheetMusicTex,
      whiteboardTex,
      webProjectScreenTex,
      movieScreenTex,
      childhoodPhotoTex
    },
    materials: {
      barkMat,
      stoneMat,
      flagstoneMat,
      boulderMat,
      stoneDarkMat,
      gravelMat,
      groundMat,
      woodMat,
      woodDarkMat,
      roofTileMat,
      hanjiMat,
      shojiMat,
      sakuraCardMat,
      blossomCardMat,
      evergreenMat,
      grassCardMat,
      shrubCardMat,
      shrubMat,
      blossomClumpMat,
      foliage3DMat,
      dancheongSageMat,
      dancheongVermilionMat,
      bakseokMat,
      vermilionPillarMat,
      dancheongBeamMat,
      kkotdamMat,
      palacePlasterMat,
      palaceHanjiMat,
      irworobongdoMat,
      palaceBronzeMat,
      ropeMat,
      bakedPropsMat,
      cherryPetalMat,
      lotusPetalMat,
      gossamerWingMat,
      skyLanternMat,
      lilyPadMat,
      linenMat,
      ceramicMat,
      darkMetalMat,
      brassMat,
      glassMat,
      contactShadowMat
    }
  };
}

export function addContactShadow(parent, mat, radius = 0.8, y = 0.015) {
  const s = new T.Mesh(new T.PlaneGeometry(radius * 2, radius * 2), mat);
  s.rotation.x = -Math.PI / 2;
  s.position.y = y;
  parent.add(s);
  return s;
}

/**
 * Merges static non-instanced child meshes inside `root` by shared material so
 * detailed multi-part props render in minimal draw calls while keeping dynamic
 * meshes, sprites, and lights untouched.
 */
export function batchStaticGroup(root, skipObjects = []) {
  const skip = new Set(skipObjects);
  root.updateMatrixWorld(true);
  const invRoot = root.matrixWorld.clone().invert();
  const buckets = new Map();
  const toRemove = [];

  root.traverse((obj) => {
    if (!obj.isMesh || obj.isInstancedMesh || Array.isArray(obj.material)) return;
    let cur = obj;
    while (cur && cur !== root) {
      if (skip.has(cur)) return;
      cur = cur.parent;
    }
    if (skip.has(obj)) return;

    const relMat = new T.Matrix4().multiplyMatrices(invRoot, obj.matrixWorld);
    let g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    const keepColor = Boolean(obj.material.vertexColors);
    for (const key of Object.keys(g.attributes)) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv' && !(keepColor && key === 'color')) {
        g.deleteAttribute(key);
      }
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new T.BufferAttribute(new Float32Array(count * 2), 2));
    }
    g.clearGroups();
    g.applyMatrix4(relMat);

    const bucket = buckets.get(obj.material) || {
      geos: [],
      castShadow: false,
      receiveShadow: false
    };
    bucket.geos.push(g);
    bucket.castShadow = bucket.castShadow || obj.castShadow;
    bucket.receiveShadow = bucket.receiveShadow || obj.receiveShadow;
    buckets.set(obj.material, bucket);
    toRemove.push(obj);
  });

  for (const obj of toRemove) {
    obj.parent?.remove(obj);
  }

  for (const [mat, bucket] of buckets.entries()) {
    if (!bucket.geos.length) continue;
    const merged = mergeGeometries(bucket.geos, false);
    bucket.geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const m = new T.Mesh(merged, mat);
    m.castShadow = bucket.castShadow;
    m.receiveShadow = bucket.receiveShadow;
    root.add(m);
  }
}

/**
 * Globally merges static architecture, bridge, lanterns, rope fences, and all 10 Memory Trail
 * static props across the entire scene:
 *  - Primary textured PBR materials merge 1:1 across all structures (6–7 draw calls total)
 *  - All solid-colored non-textured static meshes (dancheong trim, rope, brass, ceramic, and
 *    every colored prop across the 10 Memory Trail landmarks) bake their material color into
 *    vertex colors and merge into ONE single bakedPropsMat draw call!
 *  - Dynamic/animated meshes (flame, phone screen, photo easel art, movie motes, sprites) are skipped.
 */
export function globalBatchStaticScene(scene, roots, lib, skipObjects = []) {
  const { materials } = lib;
  const skip = new Set(skipObjects.filter(Boolean));
  const primaryTextured = new Set([
    materials.stoneMat,
    materials.stoneDarkMat,
    materials.woodMat,
    materials.woodDarkMat,
    materials.roofTileMat,
    materials.hanjiMat,
    materials.shojiMat,
    materials.bakseokMat,
    materials.vermilionPillarMat,
    materials.dancheongBeamMat,
    materials.kkotdamMat,
    materials.palacePlasterMat,
    materials.palaceHanjiMat,
    materials.palaceBronzeMat
  ]);

  const texturedBuckets = new Map();
  const bakedGeos = [];
  let bakedCast = false;
  let bakedRecv = false;
  const toRemove = [];
  const tmpColor = new T.Color();

  roots.filter(Boolean).forEach((root) => {
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      let cur = obj;
      while (cur) {
        if (skip.has(cur)) return;
        cur = cur.parent;
      }

      // Remove redundant per-landmark glow sprites (unified glowPoints handles lantern glow cleanly)
      if (obj.isSprite) {
        toRemove.push(obj);
        return;
      }

      if (!obj.isMesh || obj.isInstancedMesh || Array.isArray(obj.material)) return;

      const mat = obj.material;
      // Drop per-prop contact shadow decals from landmarks (PCF shadows ground everything cleanly)
      if (mat === materials.contactShadowMat) {
        toRemove.push(obj);
        return;
      }

      // Keep custom story-art textured display panels (whiteboard, movie screen, photo easel, sheet music)
      // on Layer 1 so the main camera sees them crisply while the planar Reflector skips tiny faraway screens!
      if (mat.map && !primaryTextured.has(mat)) {
        obj.layers.set(1);
        return;
      }

      let g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
      for (const key of Object.keys(g.attributes)) {
        if (key !== 'position' && key !== 'normal' && key !== 'uv' && key !== 'color') {
          g.deleteAttribute(key);
        }
      }
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) {
        g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      }
      g.clearGroups();
      g.applyMatrix4(obj.matrixWorld);

      if (primaryTextured.has(mat)) {
        g.deleteAttribute('color');
        const b = texturedBuckets.get(mat) || { geos: [], castShadow: false, receiveShadow: false };
        b.geos.push(g);
        b.castShadow = b.castShadow || obj.castShadow;
        b.receiveShadow = b.receiveShadow || obj.receiveShadow;
        texturedBuckets.set(mat, b);
      } else {
        // Bake solid material color into vertex colors for 1 unified draw call
        const count = g.attributes.position.count;
        if (!g.attributes.color) {
          tmpColor.copy(mat.color || new T.Color('#d8d2c8'));
          if (mat.emissive && mat.emissiveIntensity > 0) {
            tmpColor.lerp(mat.emissive, Math.min(0.45, mat.emissiveIntensity * 0.25));
          }
          const cols = new Float32Array(count * 3);
          for (let i = 0; i < count; i++) {
            cols[i * 3] = tmpColor.r;
            cols[i * 3 + 1] = tmpColor.g;
            cols[i * 3 + 2] = tmpColor.b;
          }
          g.setAttribute('color', new T.BufferAttribute(cols, 3));
        }
        bakedGeos.push(g);
        bakedCast = bakedCast || obj.castShadow;
        bakedRecv = bakedRecv || obj.receiveShadow;
      }
      toRemove.push(obj);
    });
  });

  for (const obj of toRemove) {
    obj.parent?.remove(obj);
  }

  const batchRoot = new T.Group();
  batchRoot.name = 'GlobalStaticBatch';
  for (const [mat, b] of texturedBuckets.entries()) {
    if (!b.geos.length) continue;
    const merged = mergeGeometries(b.geos, false);
    b.geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const m = new T.Mesh(merged, mat);
    m.castShadow = b.castShadow;
    m.receiveShadow = b.receiveShadow;
    batchRoot.add(m);
  }
  if (bakedGeos.length) {
    const mergedBaked = mergeGeometries(bakedGeos, false);
    bakedGeos.forEach((g) => g.dispose());
    if (mergedBaked) {
      const m = new T.Mesh(mergedBaked, materials.bakedPropsMat);
      m.castShadow = bakedCast;
      m.receiveShadow = bakedRecv;
      batchRoot.add(m);
    }
  }
  scene.add(batchRoot);
  return batchRoot;
}
