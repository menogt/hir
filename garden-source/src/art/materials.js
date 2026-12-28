import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createProceduralPBRTextures } from './proceduralTextures.js';
import { SHELTER_GLSL, shelterUniforms } from './shelter.js';
import { writeMemory } from './memoryText.js';
import { coolUniform, goldenUniform } from './goldenHour.js';

import { surface, cineUniforms, addCineSurface } from './cineSurface.js';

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

// 0..1 while a mood is showing. uAfternoon blends in its painted sky and mountain colours;
// uWinter lays snow over the world and brings out the Christmas decorations (winterDecor.js);
// uGolden trades the painted shading for plain sunlight (goldenHour.js)
export const moodUniforms = {
  uAfternoon: { value: 0.0 },
  uWinter: { value: 0.0 },
  uGolden: goldenUniform,
  uCool: coolUniform
};

export const cataclysmUniforms = {
  uCataclysm: { value: 0.0 },
  uCataclysmTime: { value: 0.0 },
  uEpicenter: { value: new T.Vector3(0, 0, 60) }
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
   *  3) Optional `foliage`: opens camera-facing leaf cards (see foliageGeometry.js), wraps sunlight softly
   *     around the canopy and lets it glow through when the sun is behind the leaves
   *  4) Optional `moss` (grows on upward faces), `groundLit` (grass blades take the lawn's light on both
   *     sides) and `ragged` (path edges break up into the grass, driven by the aEdge attribute)
   *  5) `winter` (on unless false): snow lies on faces that look at the open sky while the Winter mood shows.
   *     { cover, minY, patchy } or { frost: [r, g, b, amount], cover } for leaves, which also turn pale all over
   *  6) Albion stylized soft-wrapped lighting: cool slate-lavender shadow lift + warm upward bounce + subtle Fresnel silhouette rim light
   */
  function applyStylizedShader(
    material,
    {
      snow = null,
      wind = null,
      rimStrength = 0.16,
      rimColor = [0.84, 0.91, 1.0],
      coolShadowLift = 0.12,
      shatter = false,
      groundCracks = false,
      foliageBurn = false,
      foliage = null,
      moss = null,
      groundLit = false,
      ragged = false,
      winter = {}
    } = {}
  ) {
    const snowCover = winter && { cover: 0.94, minY: 0.45, patchy: 0.25, frost: null, shrink: 0, ...winter };
    const key = `wi${snowCover ? Object.values(snowCover).join('/') : 0}-albion-s${snow ? `${snow.strength}-${snow.minY}` : 0}-w${wind ? `${wind.amp}-${wind.speed}` : 0}-r${rimStrength}-c${coolShadowLift}-sh${shatter ? 1 : 0}-gc${groundCracks ? 1 : 0}-fb${foliageBurn ? 1 : 0}-fo${foliage ? `${foliage.wrap}-${foliage.backlight}-${foliage.backColor.join()}` : 0}-m${moss ? `${moss.minY}-${moss.strength}` : 0}-gl${groundLit ? 1 : 0}-rg${ragged ? 1 : 0}`;
    material.userData.stylized = true;
    // Very High has a second shader for the same material (cineSurface.js)
    material.customProgramCacheKey = () => (surface.cinematic ? `${key}|cine${JSON.stringify(material.userData.cine || {})}` : key);
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, cineUniforms);
      if (wind) {
        shader.uniforms.uTime = windUniforms.uTime;
        shader.uniforms.uWindAmp = windUniforms.uWindAmp;
      }
      shader.uniforms.uCataclysm = cataclysmUniforms.uCataclysm;
      shader.uniforms.uCataclysmTime = cataclysmUniforms.uCataclysmTime;
      shader.uniforms.uEpicenter = cataclysmUniforms.uEpicenter;
      shader.uniforms.uGolden = moodUniforms.uGolden;
      if (snowCover) {
        shader.uniforms.uWinter = moodUniforms.uWinter;
        Object.assign(shader.uniforms, shelterUniforms);
      }

      const vDecls =
        (wind ? `uniform float uTime;\nuniform float uWindAmp;\n` : '') +
        `uniform float uCataclysm;\nuniform float uCataclysmTime;\nuniform vec3 uEpicenter;\n` +
        (snowCover ? `uniform float uWinter;\nvarying float vOpenSky;\n${SHELTER_GLSL}` : '') +
        (foliage ? `attribute vec3 aCard;\n` : '') +
        (ragged ? `attribute float aEdge;\nvarying float vEdge;\n` : '') +
        (shatter ? `attribute vec3 aShardCenter;\nattribute vec4 aShardSeed;\nvarying float vShardDamage;\n` : '') +
        `varying vec3 vAlbWorldPos;\nvarying vec3 vAlbWorldNormal;\n`;
      shader.vertexShader = vDecls + shader.vertexShader;

      let beginVertInject = `#include <begin_vertex>\n`;
      if (wind) {
        const wExpr = wind.usePosY
          ? `clamp(position.y, 0.0, 1.0)`
          : `max(0.0, uv.y - ${(wind.heightStart || 0).toFixed(2)})`;
        beginVertInject += `
          float wFactor = ${wExpr};
          vec4 wvp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wvp = instanceMatrix * wvp;
          #endif
          float wPhase = wvp.x * 0.45 + wvp.z * 0.38;
          float stormMul = 1.0 + uCataclysm * 3.4;
          transformed.x += sin(uTime * ${wind.speed.toFixed(2)} + wPhase) * ${wind.amp.toFixed(3)} * wFactor * uWindAmp * stormMul;
          transformed.z += cos(uTime * ${(wind.speed * 0.83).toFixed(2)} + wPhase * 1.3) * ${(wind.amp * 0.7).toFixed(3)} * wFactor * uWindAmp * stormMul;`;
      }
      if (snowCover?.shrink) {
        beginVertInject += `
          transformed.y *= 1.0 - ${snowCover.shrink.toFixed(2)} * uWinter; // blades bent under the snow`;
      }
      if (foliageBurn) {
        beginVertInject += `
          if (uCataclysm > 0.001) {
            float fSeed = sin(position.x * 3.7 + position.z * 4.1) * 0.5 + 0.5;
            float fDrop = uCataclysm * uCataclysm;
            transformed.y -= fDrop * (0.45 + 0.55 * fSeed);
            transformed.x += sin(uCataclysmTime * 7.5 + position.y * 2.0 + fSeed * 12.0) * 0.14 * uCataclysm;
            transformed.z += cos(uCataclysmTime * 6.8 + position.x * 2.0 + fSeed * 9.0) * 0.14 * uCataclysm;
          }`;
      }
      if (shatter) {
        beginVertInject += `
          vShardDamage = 0.0;
          if (uCataclysm > 0.001) {
            float hasShard = step(0.001, dot(aShardCenter, aShardCenter) + aShardSeed.w);
            if (hasShard > 0.5) {
              float sDist = length(aShardCenter.xz - uEpicenter.xz);
              float waveStart = clamp(sDist * 0.0018 + aShardSeed.w * 0.12, 0.0, 0.22);
              float p = smoothstep(waveStart, waveStart + 0.34, uCataclysm);
              vShardDamage = p;
              float hW = clamp((aShardCenter.y - 0.35) / 5.4, 0.08, 1.25);
              // Keep ground-level floor/courtyard slabs & garden paving flush so they never tilt over the player's feet or hover!
              float upperMask = smoothstep(0.48, 1.30, aShardCenter.y);

              // Violent seismic pre-fracture shudder
              float tremor = sin(clamp(p * 2.4, 0.0, 1.0) * 3.14159) * (0.04 + 0.16 * hW) * upperMask;
              vec3 jitter = vec3(
                sin(uCataclysmTime * 42.0 + aShardSeed.x * 61.0),
                cos(uCataclysmTime * 47.0 + aShardSeed.y * 53.0) * 0.45,
                sin(uCataclysmTime * 39.0 + aShardSeed.z * 47.0)
              ) * tremor;

              // Controlled structural collapse rotation (10-32 deg) on elevated walls, pillars & roofs only!
              vec3 rel = transformed - aShardCenter;
              vec3 rotAxis = normalize(vec3(aShardSeed.x - 0.5, (aShardSeed.z - 0.5) * 0.35, aShardSeed.y - 0.5) + vec3(0.001));
              float rotAng = p * (0.10 + 0.42 * hW) * upperMask * (aShardSeed.x > 0.5 ? 1.0 : -1.0);
              float ca = cos(rotAng);
              float sa = sin(rotAng);
              rel = rel * ca + cross(rotAxis, rel) * sa + rotAxis * dot(rotAxis, rel) * (1.0 - ca);

              // Localized masonry fracture heave & caved-in roof collapse (no floating abstract wedges!)
              vec2 radXZ = aShardCenter.xz - uEpicenter.xz;
              float radLen = max(0.5, length(radXZ));
              vec2 blastDir = normalize(radXZ / radLen + vec2(aShardSeed.x - 0.5, aShardSeed.y - 0.5) * 1.1);
              float blastHoriz = p * (0.16 + 0.82 * hW * (0.4 + 0.6 * aShardSeed.z)) * upperMask;
              float blastUp = sin(p * 3.14159) * (0.28 + 0.95 * hW * aShardSeed.y) * upperMask;
              float collapseDrop = min(aShardCenter.y * 0.42, (0.20 + 1.55 * hW) * p * p) * upperMask;

              transformed = aShardCenter + rel + jitter + vec3(blastDir.x * blastHoriz, blastUp - collapseDrop, blastDir.y * blastHoriz);
              transformed.y = max(transformed.y, -0.25);
            }
          }`;
      }
      if (beginVertInject !== `#include <begin_vertex>\n`) {
        shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', beginVertInject);
      }

      if (foliage) {
        shader.vertexShader = shader.vertexShader.replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          float cardSwing = sin(uTime * 1.6 + aCard.z * 6.2832 + wPhase) * 0.09 * uWindAmp;
          vec2 cardOff = vec2(aCard.x - aCard.y * cardSwing, aCard.y + aCard.x * cardSwing);
          // Hanging strands (below their own origin) swing more the lower they reach
          cardOff.x += max(0.0, -position.y - 0.1) * cardSwing;
          #ifdef USE_INSTANCING
            cardOff *= length(instanceMatrix[0].xyz);
          #endif
          mvPosition.xy += cardOff;
          gl_Position = projectionMatrix * mvPosition;`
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
        ${snowCover ? 'vOpenSky = uWinter > 0.001 ? openSky(vAlbWorldPos) : 1.0;' : ''}
        ${ragged ? 'vEdge = aEdge;' : ''}
        vec3 albWn = objectNormal;
        #ifdef USE_INSTANCING
          albWn = mat3(instanceMatrix) * albWn;
        #endif
        vAlbWorldNormal = normalize(mat3(modelMatrix) * albWn);`
      );

      const voronoiHelper = groundCracks
        ? `
        vec2 catHash2(vec2 p) {
          p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
          return fract(sin(p) * 43758.5453);
        }
        float catVoronoiEdge(vec2 x) {
          vec2 n = floor(x);
          vec2 f = fract(x);
          float md1 = 8.0;
          float md2 = 8.0;
          for (int j = -1; j <= 1; j++) {
            for (int i = -1; i <= 1; i++) {
              vec2 g = vec2(float(i), float(j));
              vec2 o = catHash2(n + g);
              vec2 r = g + o - f;
              float d = dot(r, r);
              if (d < md1) { md2 = md1; md1 = d; }
              else if (d < md2) { md2 = d; }
            }
          }
          return sqrt(md2) - sqrt(md1);
        }
      `
        : '';

      shader.fragmentShader =
        `uniform float uCataclysm;\nuniform float uCataclysmTime;\nuniform vec3 uEpicenter;\nuniform float uGolden;\n` +
        (shatter ? `varying float vShardDamage;\n` : '') +
        `varying vec3 vAlbWorldPos;\nvarying vec3 vAlbWorldNormal;\n` +
        (ragged ? `varying float vEdge;\n` : '') +
        (snowCover ? `uniform float uWinter;\nvarying float vOpenSky;\n` : '') +
        (ragged || moss || snowCover
          ? `float softHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
          float softNoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(softHash(i), softHash(i + vec2(1.0, 0.0)), f.x), mix(softHash(i + vec2(0.0, 1.0)), softHash(i + vec2(1.0, 1.0)), f.x), f.y);
          }\n`
          : '') +
        voronoiHelper +
        shader.fragmentShader;

      // Added first, so that it ends up last: snow covers moss, damp soil and painted detail alike
      if (snowCover) {
        const [fr, fg, fb, fAmount] = snowCover.frost || [1, 1, 1, 0];
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          if (uWinter > 0.001) {
            vec2 wUv = vAlbWorldPos.xz + vAlbWorldPos.y * 0.35;
            float wSoft = softNoise(wUv * 0.55) * 0.6 + softNoise(wUv * 2.3) * 0.4;
            float wGrain = softNoise(wUv * 9.0);
            float wDetail = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
            ${fAmount ? `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${fr}, ${fg}, ${fb}) * (0.55 + wDetail * 0.75), ${fAmount.toFixed(2)} * uWinter);` : ''}
            float wUp = normalize(vAlbWorldNormal).y + (wGrain - 0.5) * 0.22 + (wSoft - 0.5) * 0.18;
            float wLie = smoothstep(${snowCover.minY.toFixed(2)}, ${(snowCover.minY + 0.22).toFixed(2)}, wUp);
            // Trodden or wind-swept spots let the ground through
            wLie *= 1.0 - ${snowCover.patchy.toFixed(2)} * smoothstep(0.42, 0.72, wSoft * 0.75 + wGrain * 0.25);
            // The first snow settles in patches, then closes up
            wLie *= smoothstep(0.0, 0.45, uWinter * 1.45 - wSoft * 0.9) * vOpenSky;
            // The royal way through the palace is kept swept: drifts only creep in from its sides
            if (vAlbWorldPos.z > 50.0 && vAlbWorldPos.y < 0.9) {
              float wSide = abs(vAlbWorldPos.x) + (wSoft - 0.5) * 4.5 + (wGrain - 0.5) * 0.9;
              wLie *= 1.0 - 0.9 * (1.0 - smoothstep(2.6, 4.4, wSide)) * smoothstep(0.30, 0.42, wSoft * 0.8 + wGrain * 0.2);
            }
            vec3 wSnow = mix(vec3(0.60, 0.68, 0.82), vec3(0.82, 0.86, 0.91), 0.35 + 0.65 * wSoft) * (0.93 + 0.1 * wGrain);
            diffuseColor.rgb = mix(diffuseColor.rgb, wSnow, wLie * ${snowCover.cover.toFixed(2)});
          }`
        );
      }
      if (ragged) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float edgeNoise = softNoise(vAlbWorldPos.xz * 2.1) * 0.62 + softNoise(vAlbWorldPos.xz * 6.7) * 0.38;
          float edgeAt = vEdge + (edgeNoise - 0.5) * 0.85;
          if (vEdge < 0.98 && edgeAt < 0.26) discard;
          // Damp, mossy soil where gravel thins out into the lawn
          float edgeSoil = (1.0 - smoothstep(0.26, 0.85, edgeAt)) * (1.0 - smoothstep(0.80, 1.0, vEdge));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.52, 0.56, 0.30), edgeSoil * 0.85);
          // Wet pebbles just above the pond's water line (y = -0.14); paths lie higher and stay dry
          float wet = 1.0 - smoothstep(-0.12, 0.0, vAlbWorldPos.y + (edgeNoise - 0.5) * 0.07);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.46, 0.50, 0.50), wet);`
        );
      }
      if (moss) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec2 mossUv = vAlbWorldPos.xz + vAlbWorldPos.y * 0.7;
          float mossNoise = softNoise(mossUv * 3.4) * 0.6 + softNoise(mossUv * 11.0) * 0.4;
          float mossAmt = smoothstep(${moss.minY.toFixed(2)}, ${(moss.minY + 0.16).toFixed(2)}, normalize(vAlbWorldNormal).y + (mossNoise - 0.5) * 0.62) * ${moss.strength.toFixed(2)};
          vec3 mossCol = mix(vec3(0.105, 0.175, 0.035), vec3(0.30, 0.40, 0.085), mossNoise);
          diffuseColor.rgb = mix(diffuseColor.rgb, mossCol, mossAmt);`
        );
      }
      if (groundLit) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\n  normal = normalize(vNormal);'
        );
      }
      if (snow) {
        const ns = snow.noiseScale || 0.9;
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float upMask = smoothstep(${snow.minY.toFixed(2)}, 0.96, vAlbWorldNormal.y);
          float frostNoise = 0.56
            + 0.27 * sin(vAlbWorldPos.x * ${ns.toFixed(2)} + cos(vAlbWorldPos.z * ${(ns * 1.15).toFixed(2)}))
            + 0.17 * cos(vAlbWorldPos.z * ${(ns * 1.9).toFixed(2)} - vAlbWorldPos.x * ${(ns * 0.7).toFixed(2)});
          float snowAmt = clamp(upMask * clamp(frostNoise, 0.26, 1.0) * ${snow.strength.toFixed(2)}, 0.0, ${snow.strength.toFixed(2)}) * (1.0 - uCataclysm);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.94, 0.97, 1.0), snowAmt);`
        );
      }

      if (foliage) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          #if NUM_DIR_LIGHTS > 0
          {
            vec3 folL = directionalLights[0].direction;
            vec3 folV = normalize(vViewPosition);
            float folNL = dot(normal, folL);
            // Soft wrap: light rolls around the canopy instead of cutting off at a hard line
            float folWrap = folNL * 0.5 + 0.5;
            folWrap = folWrap * folWrap - max(folNL, 0.0);
            // Backlight: petals and needles glow when you look through them toward the sun
            float folThrough = pow(clamp(dot(-folV, folL) * 0.6 + 0.4, 0.0, 1.0), 3.0) * (1.0 - 0.55 * abs(dot(normal, folV)));
            reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * RECIPROCAL_PI
              * (folWrap * ${foliage.wrap.toFixed(2)} + folThrough * (1.0 + 0.7 * uGolden) * ${foliage.backlight.toFixed(2)} * vec3(${foliage.backColor.map((v) => v.toFixed(2)).join(', ')}))
              * (1.0 - uCataclysm);
          }
          #endif
          // Sky light that Standard materials get from the environment map
          reflectedLight.indirectDiffuse += diffuseColor.rgb * mix(vec3(0.17, 0.17, 0.20), vec3(0.27, 0.27, 0.33), normalize(vAlbWorldNormal).y * 0.5 + 0.5) * (1.0 - uCataclysm);`
        );
      }

      // Genshin / Studio Ghibli stylized cel-shaded luminance wrap + Authentic Dark Charcoal Charring & Angular Tectonic Cracks!
      const cataclysmFrag = `
        if (uCataclysm > 0.001) {
          float cAmt = clamp(uCataclysm, 0.0, 1.0);
          float cDist = length(vAlbWorldPos.xz - uEpicenter.xz);
          float localC = smoothstep(clamp(cDist * 0.0024, 0.0, 0.32), clamp(cDist * 0.0024 + 0.34, 0.34, 1.0), cAmt);
          ${shatter ? `localC = max(localC, vShardDamage);` : ''}

          // Heavy realistic charcoal-soot charring (dark readable burnt silhouettes against roaring firelight!)
          float sootA = 0.5 + 0.5 * sin(vAlbWorldPos.x * 0.42 + cos(vAlbWorldPos.z * 0.48 + vAlbWorldPos.y * 0.65));
          float sootB = 0.5 + 0.5 * cos(vAlbWorldPos.z * 1.15 - vAlbWorldPos.x * 0.95 + vAlbWorldPos.y * 1.3);
          float sootVar = sootA * 0.65 + sootB * 0.35;
          float lumNow = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
          vec3 charredCol = mix(vec3(0.035, 0.028, 0.028), vec3(0.16, 0.11, 0.085), clamp(lumNow * 0.95 + sootVar * 0.22, 0.0, 1.0));
          ${
            foliageBurn
              ? `charredCol = mix(vec3(0.025, 0.02, 0.02), vec3(0.11, 0.055, 0.04), clamp(lumNow * 0.7 + sootVar * 0.28, 0.0, 1.0));`
              : ''
          }
          gl_FragColor.rgb = mix(gl_FragColor.rgb, charredCol, localC * ${foliageBurn ? '0.96' : '0.88'});

          ${
            groundCracks
              ? `
          // GROUND ONLY: Sharp angular Voronoi cellular tectonic fault cracks (refined hierarchy so obsidian ponds pop!)
          vec2 warp = vec2(sin(vAlbWorldPos.z * 0.18), cos(vAlbWorldPos.x * 0.16)) * 0.65;
          float edgeBig = catVoronoiEdge((vAlbWorldPos.xz + warp) * 0.12);
          float edgeFine = catVoronoiEdge((vAlbWorldPos.xz - warp * 0.5) * 0.32);
          float faultZone = smoothstep(0.38, 0.78, 0.5 + 0.5 * sin(vAlbWorldPos.x * 0.09 + cos(vAlbWorldPos.z * 0.08) * 1.8));
          float fissureMask = (1.0 - smoothstep(0.008, 0.048, edgeBig)) * (0.35 + 0.65 * faultZone)
                            + (1.0 - smoothstep(0.006, 0.032, edgeFine)) * 0.42 * faultZone;
          float scorchRim = (1.0 - smoothstep(0.03, 0.18, edgeBig)) * localC;
          gl_FragColor.rgb *= (1.0 - scorchRim * 0.68);
          float pulse = 0.80 + 0.20 * sin(uCataclysmTime * 3.6 + vAlbWorldPos.x * 0.22 + vAlbWorldPos.z * 0.19);
          float lava = clamp(fissureMask, 0.0, 1.0) * localC * pulse;
          vec3 lavaCol = mix(vec3(0.85, 0.12, 0.015), vec3(1.38, 0.58, 0.10), smoothstep(0.35, 0.92, lava));
          gl_FragColor.rgb += lavaCol * lava * 0.88;
              `
              : foliageBurn
                ? `
          // Sparse glowing smoldering ember tips on blackened burnt cherry & pine branches
          float pulse = 0.75 + 0.25 * sin(uCataclysmTime * 4.5 + vAlbWorldPos.x * 0.6 + vAlbWorldPos.z * 0.5);
          float emberTip = smoothstep(0.76, 0.96, sootVar) * localC * pulse;
          gl_FragColor.rgb += vec3(1.25, 0.30, 0.04) * emberTip * 0.85;
                `
                : `
          // Buildings: NO spaghetti lines! Just hot smoldering scorched embers at lower heat zones & warm firelight rim
          float pulse = 0.80 + 0.20 * sin(uCataclysmTime * 5.0 + vAlbWorldPos.x * 0.4 + vAlbWorldPos.y * 0.6);
          float heatBase = smoothstep(3.8, 0.2, vAlbWorldPos.y) * smoothstep(0.58, 0.92, sootVar) * localC * pulse;
          gl_FragColor.rgb += vec3(1.05, 0.24, 0.03) * heatBase * 0.55;
                `
          }

          // Subtle fiery orange rim bounce from surrounding flames
          gl_FragColor.rgb += vec3(0.95, 0.26, 0.05) * albFres * localC * 0.28;
        }`;

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `vec3 albN = normalize(vAlbWorldNormal);
        vec3 albV = normalize(cameraPosition - vAlbWorldPos);
        // Double-sided alpha cards: use the visible face's normal so back faces don't glow
        ${groundLit ? '' : 'albN = gl_FrontFacing ? albN : -albN;'}
        float albFres = pow(1.0 - clamp(dot(albN, albV), 0.0, 1.0), 2.8);
        float albUp = clamp(albN.y * 0.5 + 0.5, 0.0, 1.0);
        // Soft-stepped Genshin cel luminance band: lifts sunlit key side into warm painterliness & keeps shadows vibrant
        // Golden Hour shows plain sunlight: the painted bands, violet shadows and rims below step back
        float painted = 1.0 - uGolden;
        float albLum = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float celBand = (smoothstep(0.14, 0.24, albLum) * 0.10 + smoothstep(0.42, 0.56, albLum) * 0.06) * painted;
        gl_FragColor.rgb *= mix(vec3(1.0), mix(vec3(0.95, 0.96, 1.05), vec3(1.07, 1.04, 0.97), smoothstep(0.16, 0.36, albLum)), painted);
        gl_FragColor.rgb += gl_FragColor.rgb * celBand;
        // Lift dark undersides subtly toward cool alpine lavender-blue (never muddy black)
        vec3 coolTint = vec3(0.42, 0.42, 0.78);
        float shadowFactor = (1.0 - albUp) * ${(coolShadowLift * 1.55).toFixed(3)} * (1.0 - uCataclysm) * painted${snowCover ? ' * (1.0 - 0.7 * uWinter)' : ''};
        gl_FragColor.rgb = mix(gl_FragColor.rgb, max(gl_FragColor.rgb, coolTint * 0.48), shadowFactor);
        // Painted violet-blue shadow pooling in deep shade
        float albShade = 1.0 - smoothstep(0.01, 0.11, albLum);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.86, 0.90, 1.24) + vec3(0.010, 0.008, 0.026), albShade * 0.22 * (1.0 - uCataclysm) * painted);
        // Crisp anime silhouette rim: cool sky rim on top-facing edges, warm golden sunlight on sides
        vec3 albRimSky = vec3(${rimColor[0].toFixed(2)}, ${rimColor[1].toFixed(2)}, ${rimColor[2].toFixed(2)});
        vec3 albRimSun = vec3(1.0, 0.84, 0.58);
        vec3 albRim = mix(albRimSun, albRimSky, albUp * albUp);
        gl_FragColor.rgb += albRim * albFres * ${(rimStrength * 1.85).toFixed(3)} * (0.45 + 0.55 * albUp) * (1.0 - uCataclysm * 0.85) * (1.0 - 0.88 * uGolden);
        ${cataclysmFrag}
        #include <dithering_fragment>`
      );
      if (surface.cinematic) addCineSurface(shader, material.userData.cine, { rimStrength, winter: !!snowCover });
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
    bumpScale: 0.048,
    roughnessMap: proc.barkRough,
    roughness: 0.90,
    metalness: 0.0,
    emissive: new T.Color('#3a2216'),
    emissiveIntensity: 0.55
  });
  applyStylizedShader(barkMat, { rimStrength: 0.16, coolShadowLift: 0.14, foliageBurn: true, winter: { cover: 0.85, minY: 0.4 } });

  // Trees tint the bark per vertex: grey-brown sakura, red-brown pine, mossy roots
  const treeBarkMat = new T.MeshStandardMaterial({
    map: proc.treeBarkColor,
    bumpMap: proc.treeBarkBump,
    bumpScale: 0.35,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0
  });
  applyStylizedShader(treeBarkMat, { rimStrength: 0.10, coolShadowLift: 0.06, foliageBurn: true, winter: { cover: 0.88, minY: 0.35 } });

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
    coolShadowLift: 0.14,
    shatter: true
  });

  // Weathered granite boulders: brushed stone skin, bevelled shape, moss on whatever faces the sky
  const boulderMat = new T.MeshStandardMaterial({
    map: proc.rockColor,
    bumpMap: proc.rockBump,
    bumpScale: 0.6,
    roughness: 0.92,
    metalness: 0.0,
    vertexColors: true
  });
  applyStylizedShader(boulderMat, {
    snow: { strength: 0.10, minY: 0.84, noiseScale: 1.25 },
    moss: { minY: 0.78, strength: 0.95 },
    rimStrength: 0.08,
    coolShadowLift: 0.10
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
    coolShadowLift: 0.16,
    shatter: true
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
  applyStylizedShader(gravelMat, { rimStrength: 0.04, coolShadowLift: 0.08, groundCracks: true, ragged: true, winter: { cover: 0.62, minY: 0.3, patchy: 1 } });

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
    coolShadowLift: 0.08,
    groundCracks: true,
    winter: { cover: 0.98, minY: 0.1, patchy: 0.08 }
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
  applyStylizedShader(woodMat, { rimStrength: 0.16, coolShadowLift: 0.12, shatter: true });

  const woodDarkMat = new T.MeshStandardMaterial({
    color: '#8c6652',
    map: proc.timberColor,
    bumpMap: proc.timberBump,
    bumpScale: 0.04,
    roughnessMap: proc.timberRough,
    roughness: 0.82,
    metalness: 0.02
  });
  applyStylizedShader(woodDarkMat, { rimStrength: 0.18, coolShadowLift: 0.15, shatter: true });

  const roofTileMat = new T.MeshStandardMaterial({
    color: '#8b93a4',
    map: proc.giwaColor,
    bumpMap: proc.giwaBump,
    bumpScale: 0.092,
    roughnessMap: proc.giwaRough,
    roughness: 0.68,
    metalness: 0.10,
    side: T.DoubleSide
  });
  applyStylizedShader(roofTileMat, {
    snow: { strength: 0.14, minY: 0.78, noiseScale: 1.05 },
    rimStrength: 0.10,
    coolShadowLift: 0.12,
    shatter: true
  });

  // Deep Joseon charcoal-slate Giwa roof ceramic tiles for the Royal Palace complex (crisp dark silhouette!)
  const palaceRoofMat = new T.MeshStandardMaterial({
    color: '#626a78',
    map: proc.giwaColor,
    bumpMap: proc.giwaBump,
    bumpScale: 0.135,
    roughnessMap: proc.giwaRough,
    roughness: 0.72,
    metalness: 0.14,
    side: T.DoubleSide
  });
  applyStylizedShader(palaceRoofMat, {
    rimStrength: 0.14,
    coolShadowLift: 0.16,
    shatter: true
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
  applyStylizedShader(hanjiMat, { rimStrength: 0.12, coolShadowLift: 0.08, shatter: true, winter: false });

  // Warm glowing hanji core for granite stone lanterns
  const shojiMat = new T.MeshStandardMaterial({
    color: '#fff2d8',
    emissive: new T.Color('#ffd9a0'),
    emissiveIntensity: 1.62,
    roughness: 0.52
  });
  applyStylizedShader(shojiMat, { rimStrength: 0.10, coolShadowLift: 0.06, shatter: true, winter: false });

  // Bleed-safe painterly sakura blossom-cluster alpha card (restored from pre-today 8b540c8)
  const sakuraCardMat = new T.MeshStandardMaterial({
    map: proc.sakuraCardTex,
    alphaTest: 0.45,
    side: T.DoubleSide,
    roughness: 0.82,
    metalness: 0.0,
    emissive: new T.Color('#9c5d78'),
    emissiveIntensity: 0.16
  });
  applyStylizedShader(sakuraCardMat, {
    wind: { heightStart: 0.12, amp: 0.055, speed: 1.35 },
    rimStrength: 0.20,
    rimColor: [1.0, 0.90, 0.95],
    coolShadowLift: 0.12,
    foliageBurn: true
  });
  const blossomCardMat = sakuraCardMat;

  // Volumetric tree canopies: puffs of camera-facing cards (see foliageGeometry.js)
  // Lambert, not Standard: canopies cover a lot of screen, and petals have no shine to pay for
  const sakuraCanopyMat = new T.MeshLambertMaterial({
    map: proc.blossomAtlasTex,
    alphaTest: 0.4,
    vertexColors: true
  });
  applyStylizedShader(sakuraCanopyMat, {
    wind: { usePosY: true, amp: 0.045, speed: 1.2 },
    rimStrength: 0.05,
    rimColor: [1.0, 0.90, 0.95],
    coolShadowLift: 0.05,
    foliageBurn: true,
    foliage: { wrap: 0.8, backlight: 0.9, backColor: [1.0, 0.80, 0.84] },
    winter: { frost: [0.95, 0.74, 0.86, 0.22], cover: 0.5, minY: 0.62, patchy: 0.6 } // the blossom keeps its pink
  });
  const pineCanopyMat = new T.MeshLambertMaterial({
    map: proc.pineAtlasTex,
    alphaTest: 0.4,
    vertexColors: true
  });
  applyStylizedShader(pineCanopyMat, {
    wind: { usePosY: true, amp: 0.025, speed: 1.0 },
    rimStrength: 0.04,
    rimColor: [0.86, 0.94, 0.80],
    coolShadowLift: 0.05,
    foliageBurn: true,
    foliage: { wrap: 0.9, backlight: 0.45, backColor: [0.95, 1.0, 0.62] },
    winter: { frost: [0.42, 0.60, 0.55, 0.35], cover: 0.92, minY: 0.62, patchy: 0.15 }
  });

  const foliage3DMat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.86,
    metalness: 0.0
  });
  const shrubMat = new T.MeshLambertMaterial({
    map: proc.shrubAtlasTex,
    alphaTest: 0.4,
    vertexColors: true
  });
  applyStylizedShader(shrubMat, {
    wind: { usePosY: true, amp: 0.02, speed: 1.3 },
    rimStrength: 0.04,
    rimColor: [0.88, 0.96, 0.80],
    coolShadowLift: 0.05,
    foliageBurn: true,
    foliage: { wrap: 0.8, backlight: 0.5, backColor: [0.95, 1.0, 0.6] },
    winter: { frost: [0.50, 0.62, 0.56, 0.35], cover: 0.94, minY: 0.45, patchy: 0.1 }
  });

  // Grass blades and wildflowers: plain triangles lit like the lawn they grow from
  const grassMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  applyStylizedShader(grassMat, {
    wind: { usePosY: true, amp: 0.16, speed: 1.7 },
    rimStrength: 0.0,
    coolShadowLift: 0.03,
    foliageBurn: true,
    groundLit: true,
    winter: { frost: [0.80, 0.84, 0.80, 0.6], cover: 0.35, minY: 0.2, shrink: 0.4 }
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
  applyStylizedShader(bakseokMat, { rimStrength: 0.08, coolShadowLift: 0.10, groundCracks: true, winter: { cover: 0.86, minY: 0.3, patchy: 0.92 } });

  const vermilionPillarMat = new T.MeshStandardMaterial({
    color: '#b83c30',
    map: proc.timberColor,
    bumpMap: proc.timberBump,
    bumpScale: 0.028,
    roughness: 0.72,
    metalness: 0.04
  });
  applyStylizedShader(vermilionPillarMat, { rimStrength: 0.20, coolShadowLift: 0.14, shatter: true });

  const dancheongBeamMat = new T.MeshStandardMaterial({
    map: proc.dancheongColor,
    roughness: 0.74,
    metalness: 0.04
  });
  applyStylizedShader(dancheongBeamMat, { rimStrength: 0.18, coolShadowLift: 0.14, shatter: true });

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
    coolShadowLift: 0.14,
    shatter: true
  });

  const palacePlasterMat = new T.MeshStandardMaterial({
    map: proc.palacePlasterColor,
    roughness: 0.90,
    metalness: 0.0
  });
  applyStylizedShader(palacePlasterMat, { rimStrength: 0.14, coolShadowLift: 0.12, shatter: true });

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
  applyStylizedShader(palaceHanjiMat, { rimStrength: 0.12, coolShadowLift: 0.08, shatter: true, winter: false });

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
  applyStylizedShader(palaceBronzeMat, { rimStrength: 0.24, coolShadowLift: 0.12, shatter: true });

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
    coolShadowLift: 0.14,
    shatter: true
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
  writeMemory(pctx, 'JULY 27, 2026 · UNIVERSITY', 256, 232);
  pctx.font = 'italic 600 28px "Cormorant Garamond", Georgia, serif';
  writeMemory(pctx, 'Sustainability Group Photo', 256, 268);
  pctx.fillStyle = '#7d6858';
  pctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
  writeMemory(pctx, '[ Reserved for Real Group Photograph ]', 256, 304);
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
  writeMemory(phCtx, '18:42', 128, 128);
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
  writeMemory(phCtx, 'NEW MESSAGE', 42, 234);
  phCtx.fillStyle = '#fff5e6';
  phCtx.font = '700 30px "Plus Jakarta Sans", sans-serif';
  writeMemory(phCtx, '“Hi”', 42, 272);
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
  writeMemory(wbCtx, 'web project!!', 0, 0);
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
  writeMemory(wbCtx, 'Web Project · Study Room 02', 32, 282);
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
  writeMemory(chCtx, 'Her Little Childhood Self', 256, 224);
  chCtx.fillStyle = '#9c7883';
  chCtx.font = '500 16px "DM Sans", sans-serif';
  writeMemory(chCtx, 'Preschool Photograph Placeholder', 256, 260);
  chCtx.fillStyle = '#b98f9b';
  chCtx.font = '500 14px "DM Sans", sans-serif';
  writeMemory(chCtx, '✿  warm cream · blush pink · soft peach  ✿', 256, 298);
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


  // Very High only: how each surface answers the light (cineSurface.js)
  const looks = [
    [stoneMat, { wetEdge: 1, gloss: 0.9 }],
    [stoneDarkMat, { wetEdge: 1, gloss: 0.88 }],
    [boulderMat, { wetEdge: 1 }],
    [flagstoneMat, { wetEdge: 1, damp: 0.62 }],
    [bakseokMat, { damp: 0.9 }],
    [woodMat, { gloss: 0.72 }],
    [woodDarkMat, { gloss: 0.62 }],
    [vermilionPillarMat, { gloss: 0.6 }],
    [dancheongBeamMat, { gloss: 0.8 }],
    [roofTileMat, { gloss: 0.62 }],
    [palaceRoofMat, { gloss: 0.6 }],
    [hanjiMat, { glow: 1 }],
    [palaceHanjiMat, { glow: 1 }],
    [shojiMat, { glow: 1 }],
    [skyLanternMat, { glow: 1 }],
    [grassMat, { leaf: 1.1 }]
  ];
  for (const [m, look] of looks) m.userData.cine = look;
  const relief = [
    [stoneMat, 0.75], [stoneDarkMat, 0.8], [boulderMat, 0.7], [flagstoneMat, 0.85], [bakseokMat, 0.8], [kkotdamMat, 0.9], [gravelMat, 1.0],
    [groundMat, 0.6], [barkMat, 1.0], [treeBarkMat, 1.2], [woodMat, 0.7], [woodDarkMat, 0.75], [vermilionPillarMat, 0.5],
    [roofTileMat, 1.1], [palaceRoofMat, 1.15], [hanjiMat, 0.5], [palaceHanjiMat, 0.5]
  ];

  return {
    relief,
    applyStylizedShader,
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
      skyAfternoonTex: proc.skyAfternoonTex,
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
      palaceRoofMat,
      hanjiMat,
      shojiMat,
      sakuraCardMat,
      treeBarkMat,
      sakuraCanopyMat,
      pineCanopyMat,
      blossomCardMat,
      shrubMat,
      grassMat,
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
    materials.palaceRoofMat,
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

      // Tag every individual merged architectural piece with its own world centroid & chaos seed
      // so the Cataclysm GPU shader can crack, blast, rotate, and collapse every single roof/wall/pillar independently!
      g.computeBoundingBox();
      const bb = g.boundingBox;
      const scx = (bb.min.x + bb.max.x) * 0.5;
      const scy = (bb.min.y + bb.max.y) * 0.5;
      const scz = (bb.min.z + bb.max.z) * 0.5;
      const vCount = g.attributes.position.count;
      const shardCenterArr = new Float32Array(vCount * 3);
      const shardSeedArr = new Float32Array(vCount * 4);
      const h1 = Math.abs(Math.sin(scx * 12.9898 + scy * 78.233 + scz * 37.719) * 43758.5453) % 1;
      const h2 = Math.abs(Math.sin(scx * 93.9898 + scy * 17.133 + scz * 61.217) * 24634.6345) % 1;
      const h3 = Math.abs(Math.sin(scx * 41.321 + scy * 59.811 + scz * 19.473) * 19283.7465) % 1;
      const waveDelay = Math.min(1.0, h1 * 0.55 + Math.max(0, Math.min(1, scy / 10.0)) * 0.45);
      for (let i = 0; i < vCount; i++) {
        shardCenterArr[i * 3] = scx;
        shardCenterArr[i * 3 + 1] = scy;
        shardCenterArr[i * 3 + 2] = scz;
        shardSeedArr[i * 4] = h1;
        shardSeedArr[i * 4 + 1] = h2;
        shardSeedArr[i * 4 + 2] = h3;
        shardSeedArr[i * 4 + 3] = waveDelay;
      }
      g.setAttribute('aShardCenter', new T.BufferAttribute(shardCenterArr, 3));
      g.setAttribute('aShardSeed', new T.BufferAttribute(shardSeedArr, 4));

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
