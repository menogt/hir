import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { WARDROBE_OUTFITS, WARDROBE_HEADBANDS, loadSavedWardrobe } from './characterGirl.js';
import { cataclysmUniforms } from './materials.js';

const GIRL_MODEL_URL = './assets/models/hanbok_girl.glb';
const PRINCE_MODEL_URL = './assets/models/korean_prince.glb';

const gltfCache = new Map();
function loadCachedGltf(url) {
  if (!gltfCache.has(url)) {
    const p = new GLTFLoader().loadAsync(url).catch((err) => {
      gltfCache.delete(url);
      throw err;
    });
    gltfCache.set(url, p);
  }
  return gltfCache.get(url);
}

/** Fetches the model everyone starts with, but holds the page up for at most `patience` ms */
export function loadFirstCharacter(patience) {
  const model = loadCachedGltf(GIRL_MODEL_URL).catch(() => {}); // asked for again when the character is built
  return Promise.race([model, new Promise((done) => setTimeout(done, patience))]);
}

// Pre-allocated scratch vector for world hand position queries (zero per-frame GC!)
const _handWorldTmp = new T.Vector3();

let _contactShadowTex = null;
function getContactShadowTexture() {
  if (_contactShadowTex) return _contactShadowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0.0, 'rgba(16, 20, 38, 0.78)');
  grad.addColorStop(0.5, 'rgba(16, 20, 38, 0.42)');
  grad.addColorStop(1.0, 'rgba(16, 20, 38, 0.0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  _contactShadowTex = new T.CanvasTexture(c);
  _contactShadowTex.colorSpace = T.SRGBColorSpace;
  return _contactShadowTex;
}

/**
 * Enhances painted Hanbok / Royal Gonryongpo PBR material with soft anime rim light,
 * animated facial expressions (blinking, gentle eye glance, joyful curved ^ ^ eyes & cheek blush),
 * and optional blue-fabric-only hue recoloring for live Wardrobe switching.
 */
function enhanceRiggedMaterial(origMat, cacheKey, faceSpec, isPrince = false, skirtPools = 0) {
  const mat = origMat.clone();
  if (mat.map) {
    mat.map.colorSpace = T.SRGBColorSpace;
    mat.map.anisotropy = 4;
    mat.map.needsUpdate = true;
  }
  mat.roughness = 0.78;
  mat.metalness = 0.03;
  mat.emissiveMap = mat.map || null;
  mat.emissive = new T.Color('#ffffff');
  mat.emissiveIntensity = 0.15;

  const uniforms = {
    uFabricTint: { value: new T.Color('#6c96cf') },
    uFabricMix: { value: 0.0 },
    uEyeParams: { value: new T.Vector4(faceSpec.eyeX, faceSpec.eyeY, faceSpec.eyeRx, faceSpec.eyeRy) },
    uEyeMinZ: { value: faceSpec.eyeMinZ },
    uSkinCol: { value: new T.Color(faceSpec.skinCol) },
    uLashCol: { value: new T.Color(faceSpec.lashCol) },
    uBlushCol: { value: new T.Color(faceSpec.blushCol) },
    uBlink: { value: 0.0 },
    uHappy: { value: 0.0 },
    uRelax: { value: 0.0 },
    uGlance: { value: new T.Vector2(0, 0) },
    uCataclysm: cataclysmUniforms.uCataclysm,
    uCataclysmTime: cataclysmUniforms.uCataclysmTime,
    uIsPrince: { value: isPrince ? 1.0 : 0.0 },
    uPrinceChairSit: { value: 0.0 },
    uPrinceFloorSit: { value: 0.0 },
    uSkirtPool: { value: 0.0 }
  };

  mat.customProgramCacheKey = () => `${cacheKey}-v8-${isPrince ? 'p' : 'g'}${skirtPools ? '-pool' : ''}`;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    if (skirtPools) {
      // Sitting on the floor: the skirt sinks with her and spreads out in a circle, further in front over the knees
      shader.vertexShader = 'uniform float uSkirtPool;\nattribute float aCloth;\n' + shader.vertexShader.replace(
        '#include <skinning_vertex>',
        `#include <skinning_vertex>
        float pool = uSkirtPool * min(aCloth, 1.0) * smoothstep(0.0, 0.12, 0.92 - position.y);
        if (pool > 0.001) {
          float low = position.y - ${skirtPools.toFixed(3)};
          float over = max(0.0, 0.05 - low);
          float around = atan(position.x, position.z);
          vec3 spread = position;
          spread.y = max(low, 0.05 * exp(-over * 11.0) + 0.012 + 0.012 * sin(around * 9.0) * smoothstep(0.02, 0.15, over));
          spread.xz += normalize(position.xz) * (over * 0.85 + 0.05 * smoothstep(0.9, 0.4, position.y));
          spread.z += 0.11 * smoothstep(0.85, 0.3, position.y) * smoothstep(-0.05, 0.3, position.z);
          if (aCloth > 1.1) spread.y = max(0.006, spread.y - 0.012);
          if (aCloth > 1.5) spread = vec3(spread.x * 0.8, 0.004, spread.z * 0.8);
          transformed = mix(transformed, spread, pool);
        }`
      );
    }

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBindPos;
        uniform float uIsPrince;
        uniform float uPrinceChairSit;
        uniform float uPrinceFloorSit;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBindPos = position;
        // PRINCE-ONLY PROPORTIONAL WAIST-HINGE SIT BEND (Princess untouched!):
        // Moves the upper/lower body bend up to his golden belt (y = 0.70) instead of his low ankle bone (y = 0.36)!
        if (uIsPrince > 0.5 && (uPrinceChairSit > 0.002 || uPrinceFloorSit > 0.002)) {
          float armW = 0.0;
          #ifdef USE_SKINNING
            if (skinIndex.x >= 4.5 && skinIndex.x <= 10.5) armW += skinWeight.x;
            if (skinIndex.y >= 4.5 && skinIndex.y <= 10.5) armW += skinWeight.y;
            if (skinIndex.z >= 4.5 && skinIndex.z <= 10.5) armW += skinWeight.z;
            if (skinIndex.w >= 4.5 && skinIndex.w <= 10.5) armW += skinWeight.w;
          #endif
          float bodyMask = 1.0 - smoothstep(0.05, 0.35, armW);
          float hipY = 0.70;
          float kneeY = 0.36;
          if (position.y < hipY && bodyMask > 0.01) {
            float dHip = hipY - position.y;
            float hipSmooth = smoothstep(0.0, 0.14, dHip);

            // 1) Chair / Royal Throne 90-deg L-bend: horizontal thighs from belt (0.70->0.36), vertical shins & shoes below knee (0.36->0.00)
            if (uPrinceChairSit > 0.002) {
              float dThigh = min(dHip, hipY - kneeY);
              float dShin = max(0.0, kneeY - position.y);
              float uThigh = dThigh / (hipY - kneeY);
              float k = uPrinceChairSit * bodyMask * hipSmooth;
              vec3 chairPos = transformed;
              chairPos.y = hipY - dThigh * 0.12 - dShin * 0.96;
              chairPos.z += dThigh * 0.92 + dShin * 0.14;
              chairPos.x += sign(position.x) * smoothstep(0.02, 0.12, abs(position.x)) * uThigh * 0.038;
              transformed = mix(transformed, chairPos, k);
            }

            // 2) Proper Korean Royal Knee Sit (Jeongjwa / Seiza): thighs angle down-forward onto knees on the cushion,
            //    shins & feet fold neatly BACKWARD tucked right underneath his seat (never sticking straight out behind!)
            if (uPrinceFloorSit > 0.002) {
              float dThigh = min(dHip, hipY - kneeY);
              float dShin = max(0.0, kneeY - position.y);
              float uThigh = dThigh / (hipY - kneeY);
              float k = uPrinceFloorSit * bodyMask * hipSmooth;
              vec3 kneePos = transformed;
              // Upper leg & robe lap slope down-forward to bent knees resting on the front of the cushion (+Z = +0.21, y = 0.44)
              kneePos.y = hipY - dThigh * 0.76 - dShin * 0.16;
              // Shins & shoes tuck cleanly back underneath his seat (from knee z=+0.21 back to z=-0.10 directly under hips!)
              kneePos.z += dThigh * 0.62 - dShin * 0.88;
              kneePos.x += sign(position.x) * smoothstep(0.02, 0.12, abs(position.x)) * uThigh * 0.035;
              transformed = mix(transformed, kneePos, k);
            }
          }
        }`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBindPos;
        uniform vec3 uFabricTint;
        uniform float uFabricMix;
        uniform vec4 uEyeParams;
        uniform float uEyeMinZ;
        uniform vec3 uSkinCol;
        uniform vec3 uLashCol;
        uniform vec3 uBlushCol;
        uniform float uBlink;
        uniform float uHappy;
        uniform float uRelax;
        uniform vec2 uGlance;
        uniform float uCataclysm;
        uniform float uCataclysmTime;
        uniform float uIsPrince;
        float _eyeCoverFactor = 0.0;
        float _zombieEyeGlow = 0.0;
        float _corruptVeinGlow = 0.0;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        if (uFabricMix > 0.01) {
          float blueDom = diffuseColor.b - max(diffuseColor.r, diffuseColor.g * 0.92);
          float luma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          float fabricMask = smoothstep(0.055, 0.145, blueDom) * (1.0 - smoothstep(0.68, 0.85, luma));
          vec3 recolored = uFabricTint * clamp(luma * 1.52, 0.20, 1.18);
          diffuseColor.rgb = mix(diffuseColor.rgb, recolored, fabricMask * uFabricMix);
        }
        float zAmt = uIsPrince * uCataclysm;
        if (vBindPos.z > uEyeMinZ) {
          vec2 eyeLocal = vec2((abs(vBindPos.x) - uEyeParams.x) / uEyeParams.z, (vBindPos.y - uEyeParams.y) / uEyeParams.w);
          float eyeDist = length(eyeLocal);

          // Soft warm cheek blush below outer eyes during happy expressions (disabled when undead!)
          if (uHappy > 0.01 && zAmt < 0.25) {
            vec2 blushD = vec2((abs(vBindPos.x) - (uEyeParams.x + 0.014)) / 0.036, (vBindPos.y - (uEyeParams.y - 0.044)) / 0.022);
            float blush = exp(-dot(blushD, blushD) * 1.65) * 0.30 * uHappy * (1.0 - zAmt * 4.0);
            diffuseColor.rgb = mix(diffuseColor.rgb, uBlushCol, blush);
          }

          if (eyeDist < 1.30 && zAmt < 0.5) {
            float eyeMask = 1.0 - smoothstep(0.96, 1.24, eyeDist);

            // Subtle alive eye catchlight sparkle when awake
            if (uBlink < 0.35 && uHappy < 0.35) {
              float lumaEye = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
              float darkEye = (1.0 - smoothstep(0.18, 0.45, lumaEye)) * eyeMask;
              vec2 hlOffset = vec2(-0.16, 0.16) + uGlance * 0.18;
              float hl = exp(-dot(eyeLocal - hlOffset, eyeLocal - hlOffset) * 18.0) * darkEye * 0.48 * (1.0 - uBlink * 2.5);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.99, 0.97), clamp(hl, 0.0, 0.65));
            }

            // Natural blink / relaxed eyelid drop
            float lid = clamp(max(uBlink, uRelax * 0.44), 0.0, 1.0);
            if (lid > 0.03) {
              float lidY = mix(1.08, -0.95, lid) - 0.16 * eyeLocal.x * eyeLocal.x;
              float lidMask = smoothstep(lidY - 0.16, lidY + 0.06, eyeLocal.y) * eyeMask;
              float lashBand = exp(-pow((eyeLocal.y - lidY) / 0.15, 2.0)) * eyeMask * smoothstep(0.95, 0.62, abs(eyeLocal.x));
              vec3 closedEye = mix(uSkinCol, uLashCol, lashBand * 0.92 * smoothstep(0.04, 0.22, lid));
              diffuseColor.rgb = mix(diffuseColor.rgb, closedEye, lidMask);
              _eyeCoverFactor = max(_eyeCoverFactor, lidMask * (1.0 - lashBand * 0.85));
            }

            // Joyful anime ^ ^ curved smiling eyes (seamless skin + crisp upturned crescent)
            if (uHappy > 0.02) {
              float arcY = 0.14 - 0.58 * eyeLocal.x * eyeLocal.x;
              float arcLine = (1.0 - smoothstep(0.13, 0.25, abs(eyeLocal.y - arcY))) * smoothstep(0.86, 0.52, abs(eyeLocal.x));
              vec3 happyEye = mix(uSkinCol, uLashCol, arcLine * 0.96);
              float happyAlpha = clamp(uHappy * eyeMask, 0.0, 1.0);
              diffuseColor.rgb = mix(diffuseColor.rgb, happyEye, happyAlpha);
              _eyeCoverFactor = max(_eyeCoverFactor, happyAlpha * (1.0 - arcLine * 0.9));
            }
          }

          // CORRUPTED UNDEAD PRINCE: Hollow pitch-black sockets, bruised dark tear streaks & piercing glowing red zombie pupils!
          if (zAmt > 0.01) {
            float socketBruise = (1.0 - smoothstep(0.92, 1.78, eyeDist)) * zAmt;
            float tearStreak = smoothstep(0.42, 0.0, abs(eyeLocal.x)) * smoothstep(0.0, -0.5, eyeLocal.y) * smoothstep(-3.4, -0.8, eyeLocal.y) * zAmt;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.04, 0.02, 0.04), clamp(socketBruise * 0.82 + tearStreak * 0.65, 0.0, 0.92));

            float hollowMask = (1.0 - smoothstep(0.82, 1.16, eyeDist)) * zAmt;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.015, 0.008, 0.015), hollowMask);
            float pupil = (1.0 - smoothstep(0.14, 0.42, eyeDist)) * zAmt;
            _zombieEyeGlow = max(_zombieEyeGlow, pupil);
            _eyeCoverFactor = max(_eyeCoverFactor, hollowMask);
          }
        }

        // CORRUPTED UNDEAD PRINCE BODY: Pale necrotic green-grey zombie flesh, sharp dark rotting veins, blackened funeral robes & flowing cursed dark aura!
        float _isZombieSkin = 0.0;
        if (zAmt > 0.01) {
          float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          // Detect skin regions (face & hands) vs dark royal robes
          float isSkin = smoothstep(0.42, 0.68, lum) * smoothstep(0.02, 0.12, diffuseColor.r - diffuseColor.b);
          _isZombieSkin = isSkin * zAmt;
          float rotNoise = 0.5 + 0.5 * sin(vBindPos.x * 38.0 + cos(vBindPos.y * 30.0 + vBindPos.z * 34.0));
          float veinLine = 1.0 - smoothstep(0.0, 0.16, abs(sin(vBindPos.x * 32.0 + vBindPos.y * 23.0 + sin(vBindPos.z * 26.0) * 1.6)));
          float fineVein = 1.0 - smoothstep(0.0, 0.12, abs(cos(vBindPos.x * 48.0 - vBindPos.y * 34.0 + vBindPos.z * 28.0)));
          float veins = clamp(veinLine * 0.85 + fineVein * 0.45, 0.0, 1.0);
          // Pale sickly necrotic cadaver green-grey flesh with crisp dark rotting veins
          vec3 corpseSkin = mix(vec3(0.28, 0.35, 0.24), vec3(0.54, 0.62, 0.46), clamp(lum * 1.15 - rotNoise * 0.22, 0.0, 1.0));
          corpseSkin = mix(corpseSkin, vec3(0.05, 0.03, 0.06), veins * 0.82);
          // Charred funeral-black tattered robes stained with dark crimson
          vec3 darkRobe = mix(vec3(0.025, 0.018, 0.038), vec3(0.14, 0.04, 0.06), clamp(lum * 0.90 + rotNoise * 0.18, 0.0, 1.0));
          vec3 undeadCol = mix(darkRobe, corpseSkin, isSkin);
          // Flowing dark cursed aura energy coursing upward across his tattered robes (kept off face so veins stay razor-sharp!)
          float flow = sin(vBindPos.y * 15.0 - uCataclysmTime * 6.2 + vBindPos.x * 11.0 + cos(vBindPos.z * 13.0));
          float auraStreak = (1.0 - smoothstep(0.0, 0.16, abs(flow))) * smoothstep(0.22, 0.92, rotNoise);
          _corruptVeinGlow = auraStreak * zAmt * (1.0 - isSkin * 0.78);
          diffuseColor.rgb = mix(diffuseColor.rgb, undeadCol, zAmt * 0.95);
        }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (_eyeCoverFactor > 0.01) {
          totalEmissiveRadiance = mix(totalEmissiveRadiance, uSkinCol * 0.15 * (1.0 - uIsPrince * uCataclysm), _eyeCoverFactor);
        }
        if (_zombieEyeGlow > 0.01) {
          // Piercing glowing blood-red zombie pupils!
          totalEmissiveRadiance += vec3(3.4, 0.05, 0.025) * _zombieEyeGlow;
        }
        if (_corruptVeinGlow > 0.01) {
          // Pulsing dark-violet & blood-crimson cursed energy flowing through his body!
          float pulse = 0.72 + 0.28 * sin(uCataclysmTime * 5.4 + vBindPos.y * 8.0);
          totalEmissiveRadiance += mix(vec3(0.55, 0.04, 0.78), vec3(1.18, 0.08, 0.05), pulse) * _corruptVeinGlow * 0.88;
        }
        {
          vec3 vd = normalize(vViewPosition);
          float facing = clamp(dot(normal, vd), 0.0, 1.0);
          float fres = pow(1.0 - facing, 2.8);
          float zAmt = uIsPrince * uCataclysm;
          vec3 normalRim = vec3(1.0, 0.90, 0.84) * fres * 0.15 * (0.45 + 0.55 * diffuseColor.rgb);
          // Keep purple/crimson dark aura rim intense on robes, subtle ghostly green-ash on face so necrotic skin & veins read crisply!
          vec3 robeRim = mix(vec3(0.45, 0.04, 0.68), vec3(1.15, 0.08, 0.05), 0.5 + 0.5 * sin(uCataclysmTime * 4.2 + vBindPos.y * 6.0)) * fres * 0.92;
          vec3 skinRim = vec3(0.28, 0.36, 0.24) * fres * 0.38;
          vec3 darkRim = mix(robeRim, skinRim, _isZombieSkin);
          totalEmissiveRadiance = mix(totalEmissiveRadiance + normalRim, totalEmissiveRadiance * 0.28 + darkRim, zAmt);
        }`
      );
  };

  mat.userData.hanbokUniforms = uniforms;
  return mat;
}

// Bow emote: 0.55 s down, hold, rise by 2.3 s
export const BOW_SECONDS = 2.6;
const BOW_POSE = { upperY: -0.42, foreY: -1.05, foreZ: 0.22, handY: -0.2, handZ: 0.12 };
const smooth01 = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
function bowCurve(et) {
  if (et < 0.55) return smooth01(et / 0.55);
  if (et < 1.55) return 1;
  return 1 - smooth01((et - 1.55) / 0.75);
}

/**
 * Shared 17-bone Rigged Chibi Avatar Factory for Hanbok Girl, Korean Prince and the characters modelled in code.
 * The body comes from `modelUrl`, or from `buildModel()` returning a group with the same bones; `animateExtras`
 * then moves whatever that model adds (ribbons, tassels, a fan).
 * Supports smooth walking/running, breathing idle, sitting anywhere, and synced RPG emotes
 * ('wave', 'cheer', 'dance', 'laugh', 'sparkler', 'sit', 'bow') with zero per-frame allocations!
 */
export function createRiggedCharacterAvatar(scene, {
  modelUrl,
  buildModel = null,
  animateExtras = null,
  skirtPools = 0, // how far this character sinks when sitting on the floor, if the skirt should spread out there
  shaderKey,
  faceSpec,
  isPrince = false,
  armRelaxZ = 0.44,
  sitDropY = 0.34,
  crownSeat = { y: 0.3, scale: 1 }, // where a flower crown rests above the head bone
  outfits,
  headbands = null,
  storageKey,
  loadWardrobeFn
}) {
  const player = new T.Group();
  scene.add(player);

  const avatarHolder = new T.Group();
  avatarHolder.name = 'RiggedAvatarHolder';
  player.add(avatarHolder);

  // Soft grounded contact shadow disc so Prince & Princess always feel grounded on stone, grass, or Tatami floors
  const contactShadow = new T.Mesh(
    new T.CircleGeometry(0.46, 20),
    new T.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.62,
      depthWrite: false
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.018;
  contactShadow.renderOrder = 1;
  player.add(contactShadow);

  // Flowing Dark Abyssal Aura VFX around the Corrupted Undead Prince (0 draw calls when chill!)
  let darkAuraGroup = null;
  let darkAuraMat = null;
  let darkAuraPtsMat = null;
  let darkVoidRing = null;
  if (isPrince) {
    darkAuraGroup = new T.Group();
    darkAuraGroup.visible = false;
    avatarHolder.add(darkAuraGroup);

    // 1. Swirling Pitch-Black & Blood-Violet Shadow-Flame Tendril Shroud enveloping his body
    darkAuraMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: {
        uTime: cataclysmUniforms.uCataclysmTime,
        uIntensity: cataclysmUniforms.uCataclysm
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          float flare = 1.0 + sin(uTime * 4.5 + uv.y * 8.0 + atan(p.z, p.x) * 3.0) * 0.16 * uv.y;
          p.x *= flare;
          p.z *= flare;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uIntensity;
        varying vec2 vUv;
        void main() {
          float ang = vUv.x * 6.28318;
          float n1 = sin(ang * 4.0 + vUv.y * 9.0 - uTime * 5.2) * 0.5 + 0.5;
          float n2 = cos(ang * 7.0 - vUv.y * 13.0 - uTime * 6.8) * 0.5 + 0.5;
          float tendrils = smoothstep(0.32, 0.88, n1 * 0.6 + n2 * 0.4);
          float vFade = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
          float alpha = tendrils * vFade * 0.72 * uIntensity;
          if (alpha < 0.02) discard;
          vec3 pitchBlack = vec3(0.02, 0.008, 0.03);
          vec3 cursedViolet = vec3(0.42, 0.04, 0.58);
          vec3 bloodRed = vec3(0.95, 0.06, 0.05);
          vec3 col = mix(pitchBlack, mix(cursedViolet, bloodRed, n2), smoothstep(0.55, 0.95, tendrils));
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const shroudOuter = new T.Mesh(new T.CylinderGeometry(0.50, 0.30, 1.62, 18, 8, true), darkAuraMat);
    shroudOuter.position.y = 0.82;
    shroudOuter.renderOrder = 4;
    darkAuraGroup.add(shroudOuter);

    // 2. 140-Particle Spiraling Black Shadow Wisps + Glowing Blood-Red & Abyssal-Violet Cursed Sparks!
    const pCount = 140;
    const pPos = new Float32Array(pCount * 3);
    const pSeed = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      const a = (i / pCount) * Math.PI * 2 + (i % 7) * 0.4;
      const rad = 0.22 + (i % 11) * 0.036;
      pPos[i * 3] = Math.cos(a) * rad;
      pPos[i * 3 + 1] = (i / pCount) * 1.65;
      pPos[i * 3 + 2] = Math.sin(a) * rad;
      pSeed[i * 3] = a;
      pSeed[i * 3 + 1] = (i * 0.37) % 1.0;
      pSeed[i * 3 + 2] = i % 3 === 0 ? 1.0 : 0.0; // 1 = glowing crimson/violet spark, 0 = pitch-black smoke wisp
    }
    const pGeo = new T.BufferGeometry();
    pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3));
    pGeo.setAttribute('aSeed', new T.BufferAttribute(pSeed, 3));
    darkAuraPtsMat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: cataclysmUniforms.uCataclysmTime,
        uIntensity: cataclysmUniforms.uCataclysm
      },
      vertexShader: /* glsl */ `
        attribute vec3 aSeed;
        uniform float uTime;
        varying float vSpark;
        varying float vLife;
        void main() {
          vSpark = aSeed.z;
          float life = fract(aSeed.y + uTime * (0.45 + aSeed.z * 0.35));
          vLife = life;
          float ang = aSeed.x + uTime * (2.2 + aSeed.z * 1.4) + life * 3.5;
          float rad = (0.24 + life * 0.34) * (1.0 - life * 0.25);
          vec3 p = vec3(cos(ang) * rad, life * 1.85, sin(ang) * rad);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float sz = vSpark > 0.5 ? 20.0 : 34.0;
          gl_PointSize = clamp(sz / max(0.8, -mv.z), 3.0, 26.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uIntensity;
        varying float vSpark;
        varying float vLife;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float soft = smoothstep(0.5, 0.08, d);
          float fade = smoothstep(0.0, 0.18, vLife) * smoothstep(1.0, 0.25, vLife);
          if (vSpark > 0.5) {
            vec3 c = mix(vec3(0.75, 0.06, 0.95), vec3(1.8, 0.08, 0.06), smoothstep(0.25, 0.85, soft));
            gl_FragColor = vec4(c, soft * fade * uIntensity * 0.95);
          } else {
            gl_FragColor = vec4(vec3(0.025, 0.01, 0.035), soft * fade * uIntensity * 0.82);
          }
        }
      `
    });
    const auraPts = new T.Points(pGeo, darkAuraPtsMat);
    auraPts.frustumCulled = false;
    auraPts.renderOrder = 5;
    darkAuraGroup.add(auraPts);

    // 3. Dark pulsing cursed void pool beneath his feet
    darkVoidRing = new T.Mesh(
      new T.RingGeometry(0.32, 0.72, 24),
      new T.MeshBasicMaterial({ color: '#2a0414', transparent: true, opacity: 0.72, depthWrite: false, side: T.DoubleSide })
    );
    darkVoidRing.rotation.x = -Math.PI / 2;
    darkVoidRing.position.y = 0.07;
    darkAuraGroup.add(darkVoidRing);
  }

  let currentWardrobe = loadWardrobeFn();
  let riggedRoot = null;
  let skinnedMesh = null;
  let charMat = null;
  let bones = {};
  let rest = { pelvisY: 0.76, lFootY: -0.30, rFootY: -0.30 };

  // Emote, Sitting & Facial Expression state
  let activeEmote = null; // { id: 'wave'|'cheer'|'dance'|'laugh'|'sparkler'|'sit', timer: number, elapsed: number, persistent: boolean }
  let vehicleSit = false;
  let sitBlend = 0;
  let blinkTimer = 1.6 + Math.random() * 2.2;
  let blinkPhase = 0; // counts down 0.19s per blink
  let happyBlend = 0;
  let relaxBlend = 0;
  let forcedExpr = null; // { mode: 'happy'|'relax'|'blink', timer: number }

  function applyTintToMaterial() {
    if (!charMat?.userData?.hanbokUniforms) return;
    const outfit = outfits.find((o) => o.id === currentWardrobe.outfitId) || outfits[0];
    const u = charMat.userData.hanbokUniforms;
    const tint = outfit.skirtTint || outfit.robeTint || null;
    if (tint) {
      u.uFabricTint.value.set(tint);
      u.uFabricMix.value = 0.88;
    } else {
      u.uFabricMix.value = 0.0;
    }
  }

  const modelReady = buildModel ? Promise.resolve().then(buildModel) : loadCachedGltf(modelUrl).then((gltf) => SkeletonUtils.clone(gltf.scene));
  const ready = modelReady
    .then((clone) => {
      riggedRoot = clone;

      const boneMap = {};
      clone.traverse((obj) => {
        obj.layers.enable(0);
        obj.layers.enable(1);
        if (obj.isBone) boneMap[obj.name] = obj;
        if (obj.isSkinnedMesh && !obj.userData.ownMaterial) {
          skinnedMesh = obj;
          if (obj.geometry) obj.geometry = obj.geometry.clone();
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false;
          if (obj.material) {
            charMat = enhanceRiggedMaterial(obj.material, shaderKey, faceSpec, isPrince, skirtPools);
            obj.material = charMat;
          }
        }
      });

      bones = boneMap;
      rest = {
        pelvisY: bones.Pelvis ? bones.Pelvis.position.y : 0.76,
        lFootY: bones.LeftFoot ? bones.LeftFoot.position.y : -0.30,
        rFootY: bones.RightFoot ? bones.RightFoot.position.y : -0.30
      };

      // Normalize bind-pose sole height so Prince & Princess feet ALWAYS rest flush atop y=0 (never sunk into floors!)
      clone.updateMatrixWorld(true);
      const bindBox = new T.Box3().setFromObject(clone);
      if (Number.isFinite(bindBox.min.y)) {
        clone.position.y = -bindBox.min.y + 0.014;
      }

      avatarHolder.add(clone);
      applyTintToMaterial();
      updateAvatar(0.016, 0, 0, false);
    })
    .catch((err) => {
      console.error(`Failed to load ${modelUrl || shaderKey}:`, err);
    });

  let walkPhase = 0;
  let smoothSpeed = 0;
  let sitStyle = 'floor'; // 'floor' | 'chair' | 'throne-left' | 'throne-right'
  let chairPoseBlend = 0;
  let thronePoseBlend = 0;

  function setSitStyle(style) {
    if (style === 'chair' || style === 'throne-left' || style === 'throne-right') sitStyle = style;
    else sitStyle = 'floor';
  }

  function setEmote(id, duration = 3.2, style = null) {
    if (!id || id === 'stop') {
      activeEmote = null;
      return;
    }
    if (id === 'sit') {
      if (style) setSitStyle(style);
      else if (activeEmote?.id !== 'sit') setSitStyle('floor');
      // Toggle sitting if already sitting with same style, otherwise switch cleanly into new seat style!
      if (activeEmote?.id === 'sit' && !style) {
        activeEmote = null;
      } else {
        activeEmote = { id: 'sit', timer: 999999, elapsed: 0, persistent: true };
      }
      return;
    }
    const persistent = id === 'sparkler';
    activeEmote = { id, timer: persistent ? 12.0 : id === 'bow' ? BOW_SECONDS : duration, elapsed: 0, persistent };
  }

  function setExpression(mode, duration = 2.4) {
    if (!mode || mode === 'neutral') {
      forcedExpr = null;
      return;
    }
    forcedExpr = { mode, timer: duration };
  }

  // ---------------------------------------------------------------- hand in hand (two-bone IK)
  let handHoldSide = null; // 'L' | 'R' | null — which of this character's hands is held
  // each arm fades in and out on its own, so changing hands or letting go never snaps
  const holdArms = {
    L: { blend: 0, saved: [new T.Quaternion(), new T.Quaternion(), new T.Quaternion()], pose: [new T.Quaternion(), new T.Quaternion(), new T.Quaternion()], touched: false },
    R: { blend: 0, saved: [new T.Quaternion(), new T.Quaternion(), new T.Quaternion()], pose: [new T.Quaternion(), new T.Quaternion(), new T.Quaternion()], touched: false }
  };
  const armBones = (side) =>
    side === 'L' ? [bones.LeftUpperArm, bones.LeftForearm, bones.LeftHand] : [bones.RightUpperArm, bones.RightForearm, bones.RightHand];
  const smooth01 = (v) => v * v * (3 - 2 * v);
  function setHandHold(side) {
    handHoldSide = side === 'L' || side === 'R' ? side : null;
  }
  const ik = {
    s: new T.Vector3(),
    e: new T.Vector3(),
    w: new T.Vector3(),
    dir: new T.Vector3(),
    perp: new T.Vector3(),
    elbow: new T.Vector3(),
    from: new T.Vector3(),
    to: new T.Vector3(),
    q: new T.Quaternion(),
    qw: new T.Quaternion(),
    qp: new T.Quaternion()
  };
  /** rotate `bone` (in world space) so the direction `from` becomes `to` */
  function aimBone(bone, from, to) {
    ik.q.setFromUnitVectors(from.normalize(), to.normalize());
    bone.getWorldQuaternion(ik.qw).premultiply(ik.q);
    bone.parent.getWorldQuaternion(ik.qp).invert();
    bone.quaternion.copy(ik.qp.multiply(ik.qw));
    bone.updateMatrixWorld(true);
  }
  /** shoulder position + arm length, for planning where two characters' hands meet */
  function getArmInfo(side, outShoulder) {
    const [ua, fa, hd] = armBones(side);
    if (!ua || !fa || !hd) return 0;
    hd.updateWorldMatrix(true, false); // this arm and its parents only, not the whole character
    outShoulder.setFromMatrixPosition(ua.matrixWorld);
    ik.e.setFromMatrixPosition(fa.matrixWorld);
    ik.w.setFromMatrixPosition(hd.matrixWorld);
    return outShoulder.distanceTo(ik.e) + ik.e.distanceTo(ik.w);
  }
  /**
   * Final pass, run after both characters are positioned for the frame: bend the held arm so the
   * wrist lands on `target`, the elbow bending toward `pole`, then roll the hand by `twist` around
   * the forearm so the palm turns to meet the other hand.
   */
  function solveHandHold(target, pole, fingerDir = null, twist = 0) {
    if (!handHoldSide) return;
    const arm = holdArms[handHoldSide];
    const chain = armBones(handHoldSide);
    const [ua, fa, hd] = chain;
    if (!ua || !fa || !hd || !ua.parent || !fa.parent || !hd.parent) return;
    chain.forEach((bone, i) => arm.saved[i].copy(bone.quaternion));
    arm.touched = true;
    hd.updateWorldMatrix(true, false);
    ik.s.setFromMatrixPosition(ua.matrixWorld);
    ik.e.setFromMatrixPosition(fa.matrixWorld);
    ik.w.setFromMatrixPosition(hd.matrixWorld);
    const a = ik.s.distanceTo(ik.e);
    const b = ik.e.distanceTo(ik.w);
    ik.dir.subVectors(target, ik.s);
    const d = T.MathUtils.clamp(ik.dir.length(), Math.abs(a - b) + 1e-3, a + b - 1e-3);
    ik.dir.normalize();
    const cosA = T.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
    const sinA = Math.sqrt(1 - cosA * cosA);
    ik.perp.subVectors(pole, ik.s);
    ik.perp.addScaledVector(ik.dir, -ik.perp.dot(ik.dir));
    if (ik.perp.lengthSq() < 1e-8) ik.perp.set(0, -1, 0);
    ik.perp.normalize();
    ik.elbow.copy(ik.s).addScaledVector(ik.dir, a * cosA).addScaledVector(ik.perp, a * sinA);
    // upper arm: point at the elbow
    aimBone(ua, ik.from.subVectors(ik.e, ik.s), ik.to.subVectors(ik.elbow, ik.s));
    // forearm: point at the target
    ik.e.setFromMatrixPosition(fa.matrixWorld);
    ik.w.setFromMatrixPosition(hd.matrixWorld);
    ik.to.copy(ik.s).addScaledVector(ik.dir, d); // reachable point on the target line
    aimBone(fa, ik.from.subVectors(ik.w, ik.e), ik.to.sub(ik.e));
    // hand: keep its natural pose relative to the forearm, rolled so the palm faces the other hand
    hd.updateMatrixWorld(true);
    ik.w.setFromMatrixPosition(hd.matrixWorld);
    ik.e.setFromMatrixPosition(fa.matrixWorld);
    ik.from.subVectors(ik.w, ik.e).normalize(); // the hand continues the forearm in the animated pose
    if (fingerDir) {
      // bend the wrist so the fingers reach across and wrap around the other hand
      aimBone(hd, ik.from, ik.to.copy(fingerDir));
      ik.from.copy(fingerDir).normalize();
    }
    if (twist) {
      ik.q.setFromAxisAngle(ik.from, twist);
      hd.getWorldQuaternion(ik.qw).premultiply(ik.q);
      hd.parent.getWorldQuaternion(ik.qp).invert();
      hd.quaternion.copy(ik.qp.multiply(ik.qw));
    }
    // blend in and out smoothly over the animated pose
    const w = smooth01(arm.blend);
    chain.forEach((bone, i) => {
      arm.pose[i].copy(bone.quaternion);
      if (w < 0.999) bone.quaternion.slerpQuaternions(arm.saved[i], arm.pose[i], w);
    });
    ua.updateMatrixWorld(true);
  }
  /** after the animation pass: move both blends along, and let an arm that was let go sink back */
  function updateHoldArms(dt) {
    for (const side of ['L', 'R']) {
      const arm = holdArms[side];
      const held = handHoldSide === side;
      arm.blend = T.MathUtils.clamp(arm.blend + (held ? dt / 0.35 : -dt / 0.3), 0, 1);
      if (held || arm.blend <= 0) continue;
      const w = smooth01(arm.blend);
      armBones(side).forEach((bone, i) => {
        if (!bone) return;
        arm.saved[i].copy(bone.quaternion);
        bone.quaternion.slerp(arm.pose[i], w);
      });
      arm.touched = true;
    }
  }
  function getHandWorld(side, outVec) {
    const bone = side === 'L' ? bones.LeftHand : bones.RightHand;
    if (!bone) return outVec.set(player.position.x, player.position.y + 0.8, player.position.z);
    bone.updateWorldMatrix(true, false);
    return outVec.setFromMatrixPosition(bone.matrixWorld);
  }
  /** World position (and optionally orientation) of the head bone: used to seat hats / crowns. */
  function getHeadWorld(outPos, outQuat = null) {
    if (bones.Head) {
      bones.Head.updateWorldMatrix(true, false);
      outPos.setFromMatrixPosition(bones.Head.matrixWorld);
      if (outQuat) bones.Head.getWorldQuaternion(outQuat);
      return true;
    }
    outPos.set(player.position.x, player.position.y + 1.2, player.position.z);
    if (outQuat) outQuat.copy(player.quaternion);
    return false;
  }

  let handAskedAt = -10; // something held (a sparkler) follows the right hand while this is recent
  let clock = 0;
  function getRightHandWorldPos(outVec = _handWorldTmp) {
    handAskedAt = clock;
    if (bones.RightHand) {
      bones.RightHand.updateWorldMatrix(true, false);
      return outVec.setFromMatrixPosition(bones.RightHand.matrixWorld);
    }
    return outVec.set(player.position.x - 0.28, player.position.y + 0.95, player.position.z + 0.25);
  }

  function updateAvatar(dt, time, speed, reducedMotion = false) {
    if (!riggedRoot || !bones.Pelvis) return;
    clock += dt;
    // undo last frame's hand-hold IK so the animation below starts from its own pose
    for (const side of ['L', 'R']) {
      const arm = holdArms[side];
      if (!arm.touched) continue;
      armBones(side).forEach((bone, i) => bone?.quaternion.copy(arm.saved[i]));
      arm.touched = false;
    }

    // Animated Eyes & Facial Expression update (automatic blinking + glance + happy/relaxed blend)
    if (forcedExpr) {
      forcedExpr.timer -= dt;
      if (forcedExpr.timer <= 0) forcedExpr = null;
    }
    if (!reducedMotion) {
      if (blinkPhase > 0) {
        blinkPhase = Math.max(0, blinkPhase - dt);
      } else {
        blinkTimer -= dt;
        if (blinkTimer <= 0) {
          blinkPhase = 0.19;
          blinkTimer = Math.random() < 0.18 ? 0.28 : 2.6 + Math.random() * 2.6;
        }
      }
    }
    const eidNow = activeEmote?.id || null;
    const targetHappy = (eidNow === 'laugh' || eidNow === 'cheer' || eidNow === 'wave' || eidNow === 'dance' || forcedExpr?.mode === 'happy') ? 1 : 0;
    const targetRelax = (vehicleSit || eidNow === 'sit' || forcedExpr?.mode === 'relax') ? 1 : 0;
    happyBlend = T.MathUtils.lerp(happyBlend, targetHappy, 1 - Math.exp(-dt * 10));
    relaxBlend = T.MathUtils.lerp(relaxBlend, targetRelax, 1 - Math.exp(-dt * 8));
    if (charMat?.userData?.hanbokUniforms) {
      const u = charMat.userData.hanbokUniforms;
      u.uBlink.value = forcedExpr?.mode === 'blink' ? 1.0 : blinkPhase > 0 ? Math.sin((1 - blinkPhase / 0.19) * Math.PI) : 0.0;
      u.uHappy.value = happyBlend;
      u.uRelax.value = relaxBlend;
      u.uGlance.value.set(Math.sin(time * 0.65) * 0.75, Math.cos(time * 0.42) * 0.35);
    }

    // Moving (after initial 0.12s trigger grace window) cancels sitting or non-sparkler emotes smoothly
    if (!vehicleSit && speed > 0.45 && activeEmote && activeEmote.id !== 'sparkler' && activeEmote.elapsed > 0.12) {
      activeEmote = null;
    }
    if (activeEmote) {
      activeEmote.elapsed += dt;
      activeEmote.timer -= dt;
      if (activeEmote.timer <= 0) activeEmote = null;
    }

    const isSitting = vehicleSit || (activeEmote?.id === 'sit' && speed <= 0.35);
    sitBlend = T.MathUtils.lerp(sitBlend, isSitting ? 1 : 0, 1 - Math.exp(-dt * 9));
    const wantChair = isSitting && (vehicleSit || sitStyle === 'chair') ? 1 : 0;
    const wantThrone = isSitting && !vehicleSit && (sitStyle === 'throne-left' || sitStyle === 'throne-right') ? 1 : 0;
    chairPoseBlend = T.MathUtils.lerp(chairPoseBlend, wantChair, 1 - Math.exp(-dt * 9));
    thronePoseBlend = T.MathUtils.lerp(thronePoseBlend, wantThrone, 1 - Math.exp(-dt * 9));
    const elevatedW = T.MathUtils.clamp(chairPoseBlend + thronePoseBlend, 0, 1);

    // Drive Prince-only proportional waist-hinge sit shader (Princess untouched!)
    if (isPrince && charMat?.userData?.hanbokUniforms) {
      const u = charMat.userData.hanbokUniforms;
      u.uPrinceChairSit.value = elevatedW * sitBlend;
      u.uPrinceFloorSit.value = (1 - elevatedW) * sitBlend;
    }

    const targetNorm = vehicleSit ? 0 : T.MathUtils.clamp(speed / 3.2, 0, 1);
    smoothSpeed = T.MathUtils.lerp(smoothSpeed, targetNorm, 1 - Math.exp(-dt * 11));
    const idleW = (1 - smoothSpeed) * (1 - sitBlend);

    const {
      Pelvis,
      Spine,
      Neck,
      Head,
      LeftUpperArm,
      LeftForearm,
      LeftHand,
      RightUpperArm,
      RightForearm,
      RightHand,
      LeftThigh,
      LeftFoot,
      RightThigh,
      RightFoot,
      SkirtFront,
      SkirtBack
    } = bones;

    // Reset avatarHolder spin (used by dance twirl)
    if (activeEmote?.id !== 'dance') {
      avatarHolder.rotation.y = T.MathUtils.lerp(avatarHolder.rotation.y, 0, 1 - Math.exp(-dt * 10));
    }

    if (reducedMotion && !activeEmote) {
      Pelvis.position.y = rest.pelvisY;
      Pelvis.rotation.set(0, 0, 0);
      Spine?.rotation.set(0, 0, 0);
      Neck?.rotation.set(0, 0, 0);
      Head?.rotation.set(0, 0, 0);
      LeftUpperArm?.rotation.set(0, -0.06, -armRelaxZ);
      LeftForearm?.rotation.set(0, -0.14, 0.06);
      LeftHand?.rotation.set(0, -0.06, 0.08);
      RightUpperArm?.rotation.set(0, 0.06, armRelaxZ);
      RightForearm?.rotation.set(0, 0.14, -0.06);
      RightHand?.rotation.set(0, 0.06, -0.08);
      LeftThigh?.rotation.set(0, 0, 0);
      RightThigh?.rotation.set(0, 0, 0);
      if (LeftFoot) {
        LeftFoot.rotation.set(0, 0, 0);
        LeftFoot.position.y = rest.lFootY;
      }
      if (RightFoot) {
        RightFoot.rotation.set(0, 0, 0);
        RightFoot.position.y = rest.rFootY;
      }
      SkirtFront?.rotation.set(0, 0, 0);
      SkirtBack?.rotation.set(0, 0, 0);
      return;
    }

    walkPhase += dt * (2.4 + smoothSpeed * 8.4);
    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);
    const doubleStep = Math.abs(s);
    const breath = Math.sin(time * 2.15);

    // 1. BASE WALK + IDLE POSE (with distinct Korean Royal Knee Sit vs Chair/Bench Sit vs Regal Royal Throne Sit!)
    // For Prince: chair/throne lap rests at bind y=0.62 (drop ~0.52); Korean royal knee sit rests knees/feet at bind y=0.38 (drop ~0.34)!
    const sitDropAmount = isPrince
      ? sitBlend * (0.34 + elevatedW * 0.18)
      : sitBlend * sitDropY * (1.0 - chairPoseBlend * 0.10 - thronePoseBlend * 0.12);
    Pelvis.position.y =
      rest.pelvisY -
      sitDropAmount +
      doubleStep * 0.038 * smoothSpeed +
      breath * 0.008 * (1 - smoothSpeed);
    Pelvis.rotation.z = s * 0.048 * smoothSpeed + Math.sin(time * 1.1) * 0.012 * idleW;
    Pelvis.rotation.y = s * 0.085 * smoothSpeed;
    Pelvis.rotation.x = isPrince
      ? thronePoseBlend * 0.03
      : -sitBlend * 0.08 * (1 - elevatedW) + thronePoseBlend * 0.03;

    if (Spine) {
      Spine.rotation.x =
        0.075 * smoothSpeed +
        breath * 0.016 * (1 - smoothSpeed) +
        (isPrince ? 0.0 : sitBlend * 0.06 * (1 - elevatedW)) -
        chairPoseBlend * 0.04 -
        thronePoseBlend * (isPrince ? 0.09 : 0.06);
      Spine.rotation.y = -s * 0.105 * smoothSpeed;
      Spine.rotation.z = -s * 0.028 * smoothSpeed;
    }
    if (Neck) {
      Neck.rotation.x = -0.025 * smoothSpeed - thronePoseBlend * (isPrince ? 0.03 : 0.015);
      Neck.rotation.y = Math.sin(time * 0.65) * 0.06 * (1 - smoothSpeed);
    }
    if (Head) {
      Head.rotation.x =
        -0.045 * smoothSpeed +
        Math.sin(time * 1.45) * 0.028 * (1 - smoothSpeed) -
        doubleStep * 0.02 * smoothSpeed -
        thronePoseBlend * (isPrince ? 0.045 : 0.02);
      Head.rotation.y = Math.sin(time * 0.72) * 0.12 * (1 - smoothSpeed) + s * 0.03 * smoothSpeed;
      Head.rotation.z = Math.cos(time * 0.92) * 0.042 * (1 - smoothSpeed) - s * 0.025 * smoothSpeed;
    }

    const idleArmBreath = Math.sin(time * 2.15 - 0.5) * 0.035 * idleW;
    const idleSway = Math.sin(time * 1.55) * 0.05 * idleW;
    const armSwing = 0.54 * smoothSpeed;
    const armLiftWalk = 0.10 * smoothSpeed + doubleStep * 0.06 * smoothSpeed;

    if (LeftUpperArm) {
      LeftUpperArm.rotation.z = -armRelaxZ + armLiftWalk + idleArmBreath + Math.max(0, -s) * 0.07 * smoothSpeed + sitBlend * 0.06;
      LeftUpperArm.rotation.y = s * armSwing - 0.08 * idleW + idleSway - sitBlend * 0.28;
      LeftUpperArm.rotation.x = -s * 0.12 * smoothSpeed;
    }
    if (LeftForearm) {
      const fwdBendL = Math.max(0, -s) * 0.44 * smoothSpeed;
      LeftForearm.rotation.y = -0.18 - fwdBendL - 0.05 * idleW - sitBlend * 0.38;
      LeftForearm.rotation.z = 0.08 + fwdBendL * 0.18 + sitBlend * 0.12;
      LeftForearm.rotation.x = -0.05 * smoothSpeed;
    }
    if (LeftHand) {
      LeftHand.rotation.y = -0.06 - c * 0.24 * smoothSpeed + Math.sin(time * 2.4) * 0.08 * idleW;
      LeftHand.rotation.z = 0.10 + s * 0.14 * smoothSpeed + Math.cos(time * 2.1) * 0.07 * idleW;
      LeftHand.rotation.x = c * 0.10 * smoothSpeed;
    }

    if (RightUpperArm) {
      RightUpperArm.rotation.z = armRelaxZ - armLiftWalk - idleArmBreath - Math.max(0, s) * 0.07 * smoothSpeed - sitBlend * 0.06;
      RightUpperArm.rotation.y = s * armSwing + 0.08 * idleW - idleSway + sitBlend * 0.28;
      RightUpperArm.rotation.x = s * 0.12 * smoothSpeed;
    }
    if (RightForearm) {
      const fwdBendR = Math.max(0, s) * 0.44 * smoothSpeed;
      RightForearm.rotation.y = 0.18 + fwdBendR + 0.05 * idleW + sitBlend * 0.38;
      RightForearm.rotation.z = -0.08 - fwdBendR * 0.18 - sitBlend * 0.12;
      RightForearm.rotation.x = -0.05 * smoothSpeed;
    }
    if (RightHand) {
      RightHand.rotation.y = 0.06 - c * 0.24 * smoothSpeed - Math.sin(time * 2.4 + 0.5) * 0.08 * idleW;
      RightHand.rotation.z = -0.10 + s * 0.14 * smoothSpeed - Math.cos(time * 2.1) * 0.07 * idleW;
      RightHand.rotation.x = -c * 0.10 * smoothSpeed;
    }

    // Legs & Feet (Princess uses bone sit; Prince uses the proportional waist-hinge sit shader so lower bones stay clean!)
    const legSwing = 0.64 * smoothSpeed;
    const liftL = Math.max(0, c) * 0.036 * smoothSpeed;
    const liftR = Math.max(0, -c) * 0.036 * smoothSpeed;
    const boneSit = isPrince ? 0 : sitBlend;

    if (LeftThigh) {
      LeftThigh.rotation.x = -s * legSwing * (1 - sitBlend) - boneSit * 1.18;
      LeftThigh.rotation.z = -0.02 * smoothSpeed + boneSit * 0.08;
    }
    if (LeftFoot) {
      LeftFoot.rotation.x = (-s * 0.18 + c * 0.28) * smoothSpeed * (1 - sitBlend) + boneSit * 0.35;
      LeftFoot.position.y = rest.lFootY + liftL * (1 - sitBlend);
    }
    if (RightThigh) {
      RightThigh.rotation.x = s * legSwing * (1 - sitBlend) - boneSit * 1.18;
      RightThigh.rotation.z = 0.02 * smoothSpeed - boneSit * 0.08;
    }
    if (RightFoot) {
      RightFoot.rotation.x = (s * 0.18 - c * 0.28) * smoothSpeed * (1 - sitBlend) + boneSit * 0.35;
      RightFoot.position.y = rest.rFootY + liftR * (1 - sitBlend);
    }

    const breeze = Math.sin(time * 2.1) * 0.025 + Math.cos(time * 1.3) * 0.015;
    if (SkirtFront) {
      SkirtFront.rotation.x = -0.03 - smoothSpeed * 0.14 - doubleStep * 0.075 * smoothSpeed + breeze * 0.6 - boneSit * 0.42;
      SkirtFront.rotation.z = -s * 0.055 * smoothSpeed + breeze;
    }
    if (SkirtBack) {
      SkirtBack.rotation.x = 0.03 + smoothSpeed * 0.18 + doubleStep * 0.085 * smoothSpeed - breeze * 0.5 + boneSit * 0.16;
      SkirtBack.rotation.z = -s * 0.055 * smoothSpeed + breeze * 0.8;
    }

    // 1B. KOREAN ROYAL KNEE SIT (Floor/Cushion), ELEVATED CHAIR / BENCH & REGAL ROYAL THRONE SIT OVERLAYS
    const kneeSitW = isPrince ? sitBlend * (1 - elevatedW) : 0;
    if (kneeSitW > 0.005) {
      // Poised Joseon prince kneeling etiquette: upright back, hands resting neatly on front knees/thighs!
      if (LeftUpperArm) {
        LeftUpperArm.rotation.z = T.MathUtils.lerp(LeftUpperArm.rotation.z, -0.36, kneeSitW);
        LeftUpperArm.rotation.x = T.MathUtils.lerp(LeftUpperArm.rotation.x, -0.22, kneeSitW);
        LeftUpperArm.rotation.y = T.MathUtils.lerp(LeftUpperArm.rotation.y, -0.20, kneeSitW);
      }
      if (RightUpperArm) {
        RightUpperArm.rotation.z = T.MathUtils.lerp(RightUpperArm.rotation.z, 0.36, kneeSitW);
        RightUpperArm.rotation.x = T.MathUtils.lerp(RightUpperArm.rotation.x, -0.22, kneeSitW);
        RightUpperArm.rotation.y = T.MathUtils.lerp(RightUpperArm.rotation.y, 0.20, kneeSitW);
      }
      if (LeftForearm) {
        LeftForearm.rotation.y = T.MathUtils.lerp(LeftForearm.rotation.y, -0.52, kneeSitW);
        LeftForearm.rotation.x = T.MathUtils.lerp(LeftForearm.rotation.x, 0.14, kneeSitW);
      }
      if (RightForearm) {
        RightForearm.rotation.y = T.MathUtils.lerp(RightForearm.rotation.y, 0.52, kneeSitW);
        RightForearm.rotation.x = T.MathUtils.lerp(RightForearm.rotation.x, 0.14, kneeSitW);
      }
      if (LeftHand) LeftHand.rotation.x = T.MathUtils.lerp(LeftHand.rotation.x, 0.14, kneeSitW);
      if (RightHand) RightHand.rotation.x = T.MathUtils.lerp(RightHand.rotation.x, 0.14, kneeSitW);
    }

    if (chairPoseBlend > 0.005) {
      const cw = chairPoseBlend;
      // Legs angled naturally downward (Princess uses bones; Prince legs are already cleanly bent from belt at y=0.70!)
      if (!isPrince) {
        if (LeftThigh) {
          LeftThigh.rotation.x = T.MathUtils.lerp(LeftThigh.rotation.x, -0.96, cw);
          LeftThigh.rotation.z = T.MathUtils.lerp(LeftThigh.rotation.z, 0.04, cw);
        }
        if (RightThigh) {
          RightThigh.rotation.x = T.MathUtils.lerp(RightThigh.rotation.x, -0.96, cw);
          RightThigh.rotation.z = T.MathUtils.lerp(RightThigh.rotation.z, -0.04, cw);
        }
        if (LeftFoot) LeftFoot.rotation.x = T.MathUtils.lerp(LeftFoot.rotation.x, 0.88, cw);
        if (RightFoot) RightFoot.rotation.x = T.MathUtils.lerp(RightFoot.rotation.x, 0.88, cw);
        if (SkirtFront) SkirtFront.rotation.x = T.MathUtils.lerp(SkirtFront.rotation.x, -0.34, cw);
      }
      // Relaxed upright arms resting hands comfortably down on knees/thighs
      if (LeftUpperArm) {
        LeftUpperArm.rotation.z = T.MathUtils.lerp(LeftUpperArm.rotation.z, isPrince ? -0.38 : -0.40, cw);
        LeftUpperArm.rotation.x = T.MathUtils.lerp(LeftUpperArm.rotation.x, -0.24, cw);
        LeftUpperArm.rotation.y = T.MathUtils.lerp(LeftUpperArm.rotation.y, -0.18, cw);
      }
      if (RightUpperArm) {
        RightUpperArm.rotation.z = T.MathUtils.lerp(RightUpperArm.rotation.z, isPrince ? 0.38 : 0.40, cw);
        RightUpperArm.rotation.x = T.MathUtils.lerp(RightUpperArm.rotation.x, -0.24, cw);
        RightUpperArm.rotation.y = T.MathUtils.lerp(RightUpperArm.rotation.y, 0.18, cw);
      }
      if (LeftForearm) {
        LeftForearm.rotation.y = T.MathUtils.lerp(LeftForearm.rotation.y, -0.44, cw);
        LeftForearm.rotation.x = T.MathUtils.lerp(LeftForearm.rotation.x, 0.14, cw);
      }
      if (RightForearm) {
        RightForearm.rotation.y = T.MathUtils.lerp(RightForearm.rotation.y, 0.44, cw);
        RightForearm.rotation.x = T.MathUtils.lerp(RightForearm.rotation.x, 0.14, cw);
      }
      if (LeftHand) LeftHand.rotation.x = T.MathUtils.lerp(LeftHand.rotation.x, 0.12, cw);
      if (RightHand) RightHand.rotation.x = T.MathUtils.lerp(RightHand.rotation.x, 0.12, cw);
    }

    if (thronePoseBlend > 0.005) {
      const tw = thronePoseBlend;
      const outerRight = sitStyle === 'throne-left'; // facing +Z at x < 0: right arm is beside the carved dragon armrest
      if (!isPrince) {
        if (LeftThigh) {
          LeftThigh.rotation.x = T.MathUtils.lerp(LeftThigh.rotation.x, -0.96, tw);
          LeftThigh.rotation.z = T.MathUtils.lerp(LeftThigh.rotation.z, 0.04, tw);
        }
        if (RightThigh) {
          RightThigh.rotation.x = T.MathUtils.lerp(RightThigh.rotation.x, -0.96, tw);
          RightThigh.rotation.z = T.MathUtils.lerp(RightThigh.rotation.z, -0.04, tw);
        }
        if (LeftFoot) LeftFoot.rotation.x = T.MathUtils.lerp(LeftFoot.rotation.x, 0.84, tw);
        if (RightFoot) RightFoot.rotation.x = T.MathUtils.lerp(RightFoot.rotation.x, 0.84, tw);
        if (SkirtFront) SkirtFront.rotation.x = T.MathUtils.lerp(SkirtFront.rotation.x, -0.34, tw);
      }

      if (isPrince) {
        // Relaxed Sovereign Pose: outer arm resting naturally on the carved golden dragon armrest,
        // inner hand resting calmly down on his horizontal royal lap/knee!
        const armBreath = Math.sin(time * 1.65) * 0.014;
        if (outerRight) {
          if (RightUpperArm) {
            RightUpperArm.rotation.z = T.MathUtils.lerp(RightUpperArm.rotation.z, 0.12 + armBreath, tw);
            RightUpperArm.rotation.x = T.MathUtils.lerp(RightUpperArm.rotation.x, -0.28, tw);
            RightUpperArm.rotation.y = T.MathUtils.lerp(RightUpperArm.rotation.y, 0.10, tw);
          }
          if (RightForearm) {
            RightForearm.rotation.y = T.MathUtils.lerp(RightForearm.rotation.y, 0.38, tw);
            RightForearm.rotation.x = T.MathUtils.lerp(RightForearm.rotation.x, -0.06, tw);
            RightForearm.rotation.z = T.MathUtils.lerp(RightForearm.rotation.z, -0.08, tw);
          }
          if (RightHand) RightHand.rotation.x = T.MathUtils.lerp(RightHand.rotation.x, 0.22, tw);

          if (LeftUpperArm) {
            LeftUpperArm.rotation.z = T.MathUtils.lerp(LeftUpperArm.rotation.z, -0.40 - armBreath, tw);
            LeftUpperArm.rotation.x = T.MathUtils.lerp(LeftUpperArm.rotation.x, -0.26, tw);
            LeftUpperArm.rotation.y = T.MathUtils.lerp(LeftUpperArm.rotation.y, -0.26, tw);
          }
          if (LeftForearm) {
            LeftForearm.rotation.y = T.MathUtils.lerp(LeftForearm.rotation.y, -0.58, tw);
            LeftForearm.rotation.z = T.MathUtils.lerp(LeftForearm.rotation.z, 0.12, tw);
            LeftForearm.rotation.x = T.MathUtils.lerp(LeftForearm.rotation.x, 0.18, tw);
          }
          if (LeftHand) LeftHand.rotation.x = T.MathUtils.lerp(LeftHand.rotation.x, 0.14, tw);
        } else {
          if (LeftUpperArm) {
            LeftUpperArm.rotation.z = T.MathUtils.lerp(LeftUpperArm.rotation.z, -0.12 - armBreath, tw);
            LeftUpperArm.rotation.x = T.MathUtils.lerp(LeftUpperArm.rotation.x, -0.28, tw);
            LeftUpperArm.rotation.y = T.MathUtils.lerp(LeftUpperArm.rotation.y, -0.10, tw);
          }
          if (LeftForearm) {
            LeftForearm.rotation.y = T.MathUtils.lerp(LeftForearm.rotation.y, -0.38, tw);
            LeftForearm.rotation.x = T.MathUtils.lerp(LeftForearm.rotation.x, -0.06, tw);
            LeftForearm.rotation.z = T.MathUtils.lerp(LeftForearm.rotation.z, 0.08, tw);
          }
          if (LeftHand) LeftHand.rotation.x = T.MathUtils.lerp(LeftHand.rotation.x, 0.22, tw);

          if (RightUpperArm) {
            RightUpperArm.rotation.z = T.MathUtils.lerp(RightUpperArm.rotation.z, 0.40 + armBreath, tw);
            RightUpperArm.rotation.x = T.MathUtils.lerp(RightUpperArm.rotation.x, -0.26, tw);
            RightUpperArm.rotation.y = T.MathUtils.lerp(RightUpperArm.rotation.y, 0.26, tw);
          }
          if (RightForearm) {
            RightForearm.rotation.y = T.MathUtils.lerp(RightForearm.rotation.y, 0.58, tw);
            RightForearm.rotation.z = T.MathUtils.lerp(RightForearm.rotation.z, -0.12, tw);
            RightForearm.rotation.x = T.MathUtils.lerp(RightForearm.rotation.x, 0.18, tw);
          }
          if (RightHand) RightHand.rotation.x = T.MathUtils.lerp(RightHand.rotation.x, 0.14, tw);
        }
      } else {
        // Graceful poised Queen/Princess throne pose (hands folded neatly together in lap)
        if (LeftUpperArm) {
          LeftUpperArm.rotation.z = T.MathUtils.lerp(LeftUpperArm.rotation.z, -0.34, tw);
          LeftUpperArm.rotation.x = T.MathUtils.lerp(LeftUpperArm.rotation.x, -0.30, tw);
          LeftUpperArm.rotation.y = T.MathUtils.lerp(LeftUpperArm.rotation.y, -0.34, tw);
        }
        if (RightUpperArm) {
          RightUpperArm.rotation.z = T.MathUtils.lerp(RightUpperArm.rotation.z, 0.34, tw);
          RightUpperArm.rotation.x = T.MathUtils.lerp(RightUpperArm.rotation.x, -0.30, tw);
          RightUpperArm.rotation.y = T.MathUtils.lerp(RightUpperArm.rotation.y, 0.34, tw);
        }
        if (LeftForearm) LeftForearm.rotation.y = T.MathUtils.lerp(LeftForearm.rotation.y, -0.78, tw);
        if (RightForearm) RightForearm.rotation.y = T.MathUtils.lerp(RightForearm.rotation.y, 0.78, tw);
      }
    }

    // 2. EXPRESSIVE EMOTE OVERLAYS
    if (activeEmote && activeEmote.id !== 'sit') {
      const et = activeEmote.elapsed;
      const eid = activeEmote.id;
      const fadeOut = activeEmote.persistent ? 1 : T.MathUtils.clamp(activeEmote.timer / 0.35, 0, 1);
      const env = T.MathUtils.clamp(et / 0.22, 0, 1) * fadeOut;

      if (eid === 'wave' && RightUpperArm && RightForearm && RightHand) {
        const w = Math.sin(et * 8.5);
        RightUpperArm.rotation.z = T.MathUtils.lerp(RightUpperArm.rotation.z, -0.38, env);
        RightUpperArm.rotation.y = T.MathUtils.lerp(RightUpperArm.rotation.y, 0.36, env);
        RightForearm.rotation.z = T.MathUtils.lerp(RightForearm.rotation.z, -0.45 - w * 0.22, env);
        RightForearm.rotation.y = T.MathUtils.lerp(RightForearm.rotation.y, 0.32, env);
        RightHand.rotation.z = T.MathUtils.lerp(RightHand.rotation.z, -0.18 - w * 0.32, env);
        if (Head) Head.rotation.z += 0.11 * env;
      } else if (eid === 'cheer') {
        const hop = Math.abs(Math.sin(et * 6.4));
        Pelvis.position.y += hop * 0.085 * env;
        if (LeftUpperArm) {
          LeftUpperArm.rotation.z = T.MathUtils.lerp(LeftUpperArm.rotation.z, 0.58 + hop * 0.16, env);
          LeftUpperArm.rotation.y = T.MathUtils.lerp(LeftUpperArm.rotation.y, -0.25, env);
        }
        if (RightUpperArm) {
          RightUpperArm.rotation.z = T.MathUtils.lerp(RightUpperArm.rotation.z, -0.58 - hop * 0.16, env);
          RightUpperArm.rotation.y = T.MathUtils.lerp(RightUpperArm.rotation.y, 0.25, env);
        }
        if (LeftForearm) LeftForearm.rotation.z = T.MathUtils.lerp(LeftForearm.rotation.z, 0.32, env);
        if (RightForearm) RightForearm.rotation.z = T.MathUtils.lerp(RightForearm.rotation.z, -0.32, env);
        if (Head) Head.rotation.x -= 0.12 * env;
      } else if (eid === 'dance') {
        const d = Math.sin(et * 5.2);
        const dc = Math.cos(et * 5.2);
        avatarHolder.rotation.y = et * 2.6 * env;
        Pelvis.position.y += Math.abs(d) * 0.045 * env;
        Pelvis.rotation.z += d * 0.09 * env;
        if (LeftUpperArm) {
          LeftUpperArm.rotation.z = T.MathUtils.lerp(LeftUpperArm.rotation.z, 0.12 + d * 0.32, env);
          LeftUpperArm.rotation.y = T.MathUtils.lerp(LeftUpperArm.rotation.y, -0.35 + dc * 0.25, env);
        }
        if (RightUpperArm) {
          RightUpperArm.rotation.z = T.MathUtils.lerp(RightUpperArm.rotation.z, -0.12 + d * 0.32, env);
          RightUpperArm.rotation.y = T.MathUtils.lerp(RightUpperArm.rotation.y, 0.35 + dc * 0.25, env);
        }
        if (LeftHand) LeftHand.rotation.z += dc * 0.35 * env;
        if (RightHand) RightHand.rotation.z += dc * 0.35 * env;
        if (LeftThigh) LeftThigh.rotation.x -= Math.max(0, d) * 0.38 * env;
        if (RightThigh) RightThigh.rotation.x -= Math.max(0, -d) * 0.38 * env;
        if (SkirtFront) SkirtFront.rotation.x -= 0.14 * env;
        if (SkirtBack) SkirtBack.rotation.x += 0.16 * env;
      } else if (eid === 'laugh') {
        const g = Math.sin(et * 12.0);
        if (Spine) Spine.rotation.x += (0.08 + g * 0.035) * env;
        if (Head) {
          Head.rotation.x += (-0.08 + g * 0.05) * env;
          Head.rotation.z += Math.sin(et * 4.5) * 0.08 * env;
        }
        if (LeftUpperArm) {
          LeftUpperArm.rotation.z = T.MathUtils.lerp(LeftUpperArm.rotation.z, -0.22, env);
          LeftUpperArm.rotation.y = T.MathUtils.lerp(LeftUpperArm.rotation.y, -0.58, env);
        }
        if (RightUpperArm) {
          RightUpperArm.rotation.z = T.MathUtils.lerp(RightUpperArm.rotation.z, 0.22, env);
          RightUpperArm.rotation.y = T.MathUtils.lerp(RightUpperArm.rotation.y, 0.58, env);
        }
        if (LeftForearm) LeftForearm.rotation.y = T.MathUtils.lerp(LeftForearm.rotation.y, -0.68, env);
        if (RightForearm) RightForearm.rotation.y = T.MathUtils.lerp(RightForearm.rotation.y, 0.68, env);
      } else if (eid === 'bow') {
        // a polite hanbok bow: hands folded in front (gongsu), bend from the waist, hold, rise
        const k = bowCurve(et);
        const kh = T.MathUtils.clamp(et / 0.35, 0, 1) * T.MathUtils.clamp((BOW_SECONDS - et) / 0.4, 0, 1); // hands fold first, release last
        Pelvis.rotation.x += 0.12 * k;
        Pelvis.position.y -= 0.012 * k;
        if (Spine) Spine.rotation.x += 0.58 * k;
        if (Neck) Neck.rotation.x += 0.1 * k;
        if (Head) {
          Head.rotation.x += 0.16 * k;
          Head.rotation.y *= 1 - k;
          Head.rotation.z *= 1 - k;
        }
        if (LeftUpperArm) {
          LeftUpperArm.rotation.z = T.MathUtils.lerp(LeftUpperArm.rotation.z, -armRelaxZ + 0.1, kh);
          LeftUpperArm.rotation.y = T.MathUtils.lerp(LeftUpperArm.rotation.y, BOW_POSE.upperY, kh);
          LeftUpperArm.rotation.x = T.MathUtils.lerp(LeftUpperArm.rotation.x, 0, kh);
        }
        if (RightUpperArm) {
          RightUpperArm.rotation.z = T.MathUtils.lerp(RightUpperArm.rotation.z, armRelaxZ - 0.1, kh);
          RightUpperArm.rotation.y = T.MathUtils.lerp(RightUpperArm.rotation.y, -BOW_POSE.upperY, kh);
          RightUpperArm.rotation.x = T.MathUtils.lerp(RightUpperArm.rotation.x, 0, kh);
        }
        if (LeftForearm) {
          LeftForearm.rotation.y = T.MathUtils.lerp(LeftForearm.rotation.y, BOW_POSE.foreY, kh);
          LeftForearm.rotation.z = T.MathUtils.lerp(LeftForearm.rotation.z, BOW_POSE.foreZ, kh);
          LeftForearm.rotation.x = T.MathUtils.lerp(LeftForearm.rotation.x, 0, kh);
        }
        if (RightForearm) {
          RightForearm.rotation.y = T.MathUtils.lerp(RightForearm.rotation.y, -BOW_POSE.foreY, kh);
          RightForearm.rotation.z = T.MathUtils.lerp(RightForearm.rotation.z, -BOW_POSE.foreZ, kh);
          RightForearm.rotation.x = T.MathUtils.lerp(RightForearm.rotation.x, 0, kh);
        }
        if (LeftHand) LeftHand.rotation.set(0, T.MathUtils.lerp(LeftHand.rotation.y, BOW_POSE.handY, kh), T.MathUtils.lerp(LeftHand.rotation.z, BOW_POSE.handZ, kh));
        if (RightHand) RightHand.rotation.set(0, T.MathUtils.lerp(RightHand.rotation.y, -BOW_POSE.handY, kh), T.MathUtils.lerp(RightHand.rotation.z, -BOW_POSE.handZ, kh));
        if (SkirtFront) SkirtFront.rotation.x -= 0.1 * k;
        if (SkirtBack) SkirtBack.rotation.x += 0.06 * k;
      } else if (eid === 'sparkler' && RightUpperArm && RightForearm && RightHand) {
        const sw = Math.sin(et * 2.6) * 0.14;
        RightUpperArm.rotation.z = T.MathUtils.lerp(RightUpperArm.rotation.z, 0.05, env);
        RightUpperArm.rotation.y = T.MathUtils.lerp(RightUpperArm.rotation.y, 0.56 + sw, env);
        RightForearm.rotation.y = T.MathUtils.lerp(RightForearm.rotation.y, 0.35 + sw * 0.6, env);
        RightHand.rotation.z = T.MathUtils.lerp(RightHand.rotation.z, -0.15 + Math.cos(et * 3.4) * 0.12, env);
      }
    }

    // hand in hand: the arm itself is posed by solveHandHold() once both characters are placed
    updateHoldArms(dt);

    if (skirtPools && charMat) charMat.userData.hanbokUniforms.uSkirtPool.value = sitBlend * (1 - elevatedW);
    animateExtras?.(bones, {
      dt,
      time,
      walk: s,
      speed: smoothSpeed,
      sit: sitBlend,
      floorSit: sitBlend * (1 - elevatedW),
      emote: activeEmote?.id || null,
      handsFree: !handHoldSide && !vehicleSit && clock - handAskedAt > 0.5
    });

    // CORRUPTED UNDEAD PRINCE: Zombie hunch, outstretched crooked arms, dragging limp, spasmodic head twitches & dark aura!
    if (isPrince) {
      const zAmt = cataclysmUniforms.uCataclysm.value;
      if (darkAuraGroup) {
        darkAuraGroup.visible = zAmt > 0.05;
        if (darkVoidRing) {
          const pulse = 1.0 + Math.sin(time * 4.5) * 0.14;
          darkVoidRing.scale.set(pulse * zAmt, pulse * zAmt, 1);
        }
      }
      if (zAmt > 0.05) {
        // Sudden horror-movie head twitch + crooked undead neck tilt
        const twitch = Math.pow(Math.max(0, Math.sin(time * 2.6 + Math.sin(time * 1.1))), 14.0) * 0.42;
        if (Spine) {
          Spine.rotation.x += 0.34 * zAmt;
          Spine.rotation.z += (0.14 + Math.sin(walkPhase) * 0.09 * smoothSpeed) * zAmt;
        }
        if (Head) {
          Head.rotation.z += (0.26 + twitch) * zAmt;
          Head.rotation.x += (0.12 - twitch * 0.4) * zAmt;
          Head.rotation.y += Math.sin(time * 9.0) * twitch * 0.45 * zAmt;
        }
        // Crooked zombie outstretched & drooping arms (override cute idle arms!)
        if (LeftUpperArm) {
          LeftUpperArm.rotation.x = T.MathUtils.lerp(LeftUpperArm.rotation.x, -0.92 + Math.sin(time * 2.1) * 0.08, zAmt);
          LeftUpperArm.rotation.z = T.MathUtils.lerp(LeftUpperArm.rotation.z, -0.16, zAmt);
        }
        if (RightUpperArm) {
          RightUpperArm.rotation.x = T.MathUtils.lerp(RightUpperArm.rotation.x, -0.78 + Math.cos(time * 1.9) * 0.10, zAmt);
          RightUpperArm.rotation.z = T.MathUtils.lerp(RightUpperArm.rotation.z, 0.22, zAmt);
        }
        if (LeftForearm) LeftForearm.rotation.x = T.MathUtils.lerp(LeftForearm.rotation.x, -0.45, zAmt);
        if (RightForearm) RightForearm.rotation.x = T.MathUtils.lerp(RightForearm.rotation.x, -0.62, zAmt);
        if (LeftHand) LeftHand.rotation.x = T.MathUtils.lerp(LeftHand.rotation.x, 0.55, zAmt);
        if (RightHand) RightHand.rotation.x = T.MathUtils.lerp(RightHand.rotation.x, 0.65, zAmt);
        // Dragging uneven zombie limp on right leg
        if (RightThigh && smoothSpeed > 0.05) {
          RightThigh.rotation.x *= 1.0 - 0.55 * zAmt;
        }
        if (Pelvis) {
          Pelvis.rotation.z += 0.10 * zAmt;
        }
      }
    }
  }

  function applyWardrobe(outfitId = currentWardrobe.outfitId, headbandId = currentWardrobe.headbandId, persist = true) {
    const outfit = outfits.find((o) => o.id === outfitId) || outfits[0];
    const hb = headbands ? headbands.find((h) => h.id === headbandId) || headbands[0] : null;
    currentWardrobe = { outfitId: outfit.id, headbandId: hb ? hb.id : headbandId ?? null };
    if (persist && storageKey) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(currentWardrobe));
      } catch {}
    }
    applyTintToMaterial();
    return currentWardrobe;
  }

  return {
    ready, // the model is in place (or could not be loaded)
    player,
    get body() {
      return skinnedMesh || avatarHolder;
    },
    wings: [],
    aura: null,
    starRing: null,
    updateAvatar,
    applyWardrobe,
    getWardrobe: () => ({ ...currentWardrobe }),
    setEmote,
    setSitStyle,
    setExpression,
    setVehicleSit(on) {
      const next = !!on;
      if (vehicleSit === next) return;
      vehicleSit = next;
      if (!vehicleSit && activeEmote?.id === 'sit') activeEmote = null;
    },
    setShadowVisible(visible) {
      contactShadow.visible = !!visible;
    },
    get activeEmote() {
      return activeEmote?.id || null;
    },
    getRightHandWorldPos,
    getHandWorldPosition: getRightHandWorldPos,
    setHandHold,
    solveHandHold,
    /** walk cycle position, so two people hand in hand can fall into step */
    get walkPhase() {
      return walkPhase;
    },
    set walkPhase(v) {
      walkPhase = v;
    },
    getArmInfo,
    getHandWorld,
    getHeadWorld,
    crownSeat
  };
}

/**
 * Tiny stand-ins that use the shaders of the other characters. Compiled behind the entry screen, so that
 * switching character (or a friend arriving as one) does not freeze the game for a second or two.
 */
export function buildAvatarShaderProbe() {
  const group = new T.Group();
  const face = { eyeX: 0, eyeY: 0, eyeRx: 1, eyeRy: 1, eyeMinZ: 0, skinCol: '#fff', lashCol: '#000', blushCol: '#fff' };
  const map = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  map.colorSpace = T.SRGBColorSpace;
  for (const [key, prince, pools, vertexColors] of [['modelled', false, 0.27, true], ['korean-prince-pbr', true, 0, false]]) {
    const geometry = new T.PlaneGeometry(0.01, 0.01);
    const count = geometry.attributes.position.count;
    geometry.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(count * 3).fill(1), 3));
    geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(new Uint16Array(count * 4), 4));
    geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(new Float32Array(count * 4).fill(0.25), 4));
    const mesh = new T.SkinnedMesh(geometry, enhanceRiggedMaterial(new T.MeshStandardMaterial({ map, vertexColors }), key, face, prince, pools));
    const bone = new T.Bone();
    mesh.add(bone);
    mesh.bind(new T.Skeleton([bone]));
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

export function buildHanbokGirlAvatar(scene) {
  return createRiggedCharacterAvatar(scene, {
    modelUrl: GIRL_MODEL_URL,
    shaderKey: 'hanbok-girl-pbr',
    faceSpec: {
      eyeX: 0.091,
      eyeY: 1.203,
      eyeRx: 0.047,
      eyeRy: 0.036,
      eyeMinZ: 0.120,
      skinCol: '#fbecef',
      lashCol: '#241a22',
      blushCol: '#f59eae'
    },
    armRelaxZ: 0.44,
    sitDropY: 0.27,
    outfits: WARDROBE_OUTFITS,
    headbands: WARDROBE_HEADBANDS,
    storageKey: 'hir_garden_wardrobe_v2',
    loadWardrobeFn: loadSavedWardrobe
  });
}

export function buildKoreanPrinceAvatar(scene, boyOutfits, loadBoyWardrobeFn) {
  return createRiggedCharacterAvatar(scene, {
    modelUrl: PRINCE_MODEL_URL,
    shaderKey: 'korean-prince-pbr',
    isPrince: true,
    faceSpec: {
      eyeX: 0.072,
      eyeY: 1.225,
      eyeRx: 0.045,
      eyeRy: 0.034,
      eyeMinZ: 0.105,
      skinCol: '#f2dad0',
      lashCol: '#241a1e',
      blushCol: '#ea988a'
    },
    armRelaxZ: 0.38,
    sitDropY: 0.27,
    outfits: boyOutfits,
    headbands: null,
    storageKey: 'hir_garden_wardrobe_prince_v1',
    loadWardrobeFn: loadBoyWardrobeFn
  });
}
