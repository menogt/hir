import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { WARDROBE_OUTFITS, WARDROBE_HEADBANDS, loadSavedWardrobe } from './characterGirl.js';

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

// Pre-allocated scratch vector for world hand position queries (zero per-frame GC!)
const _handWorldTmp = new T.Vector3();

/**
 * Enhances painted Hanbok / Royal Gonryongpo PBR material with soft anime rim light
 * and optional blue-fabric-only hue recoloring for live Wardrobe switching (keeps
 * porcelain skin, eyes, gold dragon emblems, white blossoms, red ribbons, and dark hair untouched!).
 */
function enhanceRiggedMaterial(origMat, cacheKey) {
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
    uFabricMix: { value: 0.0 }
  };

  mat.customProgramCacheKey = () => cacheKey;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFabricTint = uniforms.uFabricTint;
    shader.uniforms.uFabricMix = uniforms.uFabricMix;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uFabricTint;
        uniform float uFabricMix;`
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
        }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          vec3 vd = normalize(vViewPosition);
          float facing = clamp(dot(normal, vd), 0.0, 1.0);
          float fres = pow(1.0 - facing, 2.8);
          totalEmissiveRadiance += vec3(1.0, 0.90, 0.84) * fres * 0.15 * (0.45 + 0.55 * diffuseColor.rgb);
        }`
      );
  };

  mat.userData.hanbokUniforms = uniforms;
  return mat;
}

/**
 * Shared 17-bone Rigged Chibi Avatar Factory for both Hanbok Girl & Korean Prince.
 * Supports smooth walking/running, breathing idle, sitting anywhere, and synced RPG emotes
 * ('wave', 'cheer', 'dance', 'laugh', 'sparkler', 'sit') with zero per-frame allocations!
 */
export function createRiggedCharacterAvatar(scene, {
  modelUrl,
  shaderKey,
  armRelaxZ = 0.44,
  sitDropY = 0.34,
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

  let currentWardrobe = loadWardrobeFn();
  let riggedRoot = null;
  let skinnedMesh = null;
  let charMat = null;
  let bones = {};
  let rest = { pelvisY: 0.76, lFootY: -0.30, rFootY: -0.30 };

  // Emote & Sitting state
  let activeEmote = null; // { id: 'wave'|'cheer'|'dance'|'laugh'|'sparkler'|'sit', timer: number, elapsed: number, persistent: boolean }
  let sitBlend = 0;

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

  loadCachedGltf(modelUrl)
    .then((gltf) => {
      const clone = SkeletonUtils.clone(gltf.scene);
      riggedRoot = clone;

      const boneMap = {};
      clone.traverse((obj) => {
        obj.layers.set(1);
        if (obj.isBone) boneMap[obj.name] = obj;
        if (obj.isSkinnedMesh) {
          skinnedMesh = obj;
          if (obj.geometry) obj.geometry = obj.geometry.clone();
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false;
          if (obj.material) {
            charMat = enhanceRiggedMaterial(obj.material, shaderKey);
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

      avatarHolder.add(clone);
      applyTintToMaterial();
      updateAvatar(0.016, 0, 0, false);
    })
    .catch((err) => {
      console.error(`Failed to load ${modelUrl}:`, err);
    });

  let walkPhase = 0;
  let smoothSpeed = 0;

  function setEmote(id, duration = 3.2) {
    if (!id || id === 'stop') {
      activeEmote = null;
      return;
    }
    if (id === 'sit') {
      // Toggle sitting if already sitting!
      if (activeEmote?.id === 'sit') {
        activeEmote = null;
      } else {
        activeEmote = { id: 'sit', timer: 999999, elapsed: 0, persistent: true };
      }
      return;
    }
    const persistent = id === 'sparkler';
    activeEmote = { id, timer: persistent ? 12.0 : duration, elapsed: 0, persistent };
  }

  function getRightHandWorldPos(outVec = _handWorldTmp) {
    if (bones.RightHand) {
      bones.RightHand.updateWorldMatrix(true, false);
      return outVec.setFromMatrixPosition(bones.RightHand.matrixWorld);
    }
    return outVec.set(player.position.x - 0.28, player.position.y + 0.95, player.position.z + 0.25);
  }

  function updateAvatar(dt, time, speed, reducedMotion = false) {
    if (!riggedRoot || !bones.Pelvis) return;

    // Moving cancels sitting or non-sparkler emotes smoothly
    if (speed > 0.35 && activeEmote && activeEmote.id !== 'sparkler') {
      activeEmote = null;
    }
    if (activeEmote) {
      activeEmote.elapsed += dt;
      activeEmote.timer -= dt;
      if (activeEmote.timer <= 0) activeEmote = null;
    }

    const isSitting = activeEmote?.id === 'sit' && speed <= 0.35;
    sitBlend = T.MathUtils.lerp(sitBlend, isSitting ? 1 : 0, 1 - Math.exp(-dt * 9));

    const targetNorm = T.MathUtils.clamp(speed / 3.2, 0, 1);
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

    // 1. BASE WALK + IDLE POSE
    Pelvis.position.y =
      rest.pelvisY -
      sitBlend * sitDropY +
      doubleStep * 0.038 * smoothSpeed +
      breath * 0.008 * (1 - smoothSpeed);
    Pelvis.rotation.z = s * 0.048 * smoothSpeed + Math.sin(time * 1.1) * 0.012 * idleW;
    Pelvis.rotation.y = s * 0.085 * smoothSpeed;
    Pelvis.rotation.x = -sitBlend * 0.08;

    if (Spine) {
      Spine.rotation.x = 0.075 * smoothSpeed + breath * 0.016 * (1 - smoothSpeed) + sitBlend * 0.06;
      Spine.rotation.y = -s * 0.105 * smoothSpeed;
      Spine.rotation.z = -s * 0.028 * smoothSpeed;
    }
    if (Neck) {
      Neck.rotation.x = -0.025 * smoothSpeed;
      Neck.rotation.y = Math.sin(time * 0.65) * 0.06 * (1 - smoothSpeed);
    }
    if (Head) {
      Head.rotation.x = -0.045 * smoothSpeed + Math.sin(time * 1.45) * 0.028 * (1 - smoothSpeed) - doubleStep * 0.02 * smoothSpeed;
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

    // Legs & Feet (including peaceful forward-bent seated legs!)
    const legSwing = 0.64 * smoothSpeed;
    const liftL = Math.max(0, c) * 0.036 * smoothSpeed;
    const liftR = Math.max(0, -c) * 0.036 * smoothSpeed;

    if (LeftThigh) {
      LeftThigh.rotation.x = -s * legSwing * (1 - sitBlend) - sitBlend * 1.18;
      LeftThigh.rotation.z = -0.02 * smoothSpeed + sitBlend * 0.08;
    }
    if (LeftFoot) {
      LeftFoot.rotation.x = (-s * 0.18 + c * 0.28) * smoothSpeed * (1 - sitBlend) + sitBlend * 0.35;
      LeftFoot.position.y = rest.lFootY + liftL * (1 - sitBlend);
    }
    if (RightThigh) {
      RightThigh.rotation.x = s * legSwing * (1 - sitBlend) - sitBlend * 1.18;
      RightThigh.rotation.z = 0.02 * smoothSpeed - sitBlend * 0.08;
    }
    if (RightFoot) {
      RightFoot.rotation.x = (s * 0.18 - c * 0.28) * smoothSpeed * (1 - sitBlend) + sitBlend * 0.35;
      RightFoot.position.y = rest.rFootY + liftR * (1 - sitBlend);
    }

    const breeze = Math.sin(time * 2.1) * 0.025 + Math.cos(time * 1.3) * 0.015;
    if (SkirtFront) {
      SkirtFront.rotation.x = -0.03 - smoothSpeed * 0.14 - doubleStep * 0.075 * smoothSpeed + breeze * 0.6 - sitBlend * 0.42;
      SkirtFront.rotation.z = -s * 0.055 * smoothSpeed + breeze;
    }
    if (SkirtBack) {
      SkirtBack.rotation.x = 0.03 + smoothSpeed * 0.18 + doubleStep * 0.085 * smoothSpeed - breeze * 0.5 + sitBlend * 0.16;
      SkirtBack.rotation.z = -s * 0.055 * smoothSpeed + breeze * 0.8;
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
      } else if (eid === 'sparkler' && RightUpperArm && RightForearm && RightHand) {
        const sw = Math.sin(et * 2.6) * 0.14;
        RightUpperArm.rotation.z = T.MathUtils.lerp(RightUpperArm.rotation.z, 0.05, env);
        RightUpperArm.rotation.y = T.MathUtils.lerp(RightUpperArm.rotation.y, 0.56 + sw, env);
        RightForearm.rotation.y = T.MathUtils.lerp(RightForearm.rotation.y, 0.35 + sw * 0.6, env);
        RightHand.rotation.z = T.MathUtils.lerp(RightHand.rotation.z, -0.15 + Math.cos(et * 3.4) * 0.12, env);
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
    get activeEmote() {
      return activeEmote?.id || null;
    },
    getRightHandWorldPos
  };
}

export function buildHanbokGirlAvatar(scene) {
  return createRiggedCharacterAvatar(scene, {
    modelUrl: GIRL_MODEL_URL,
    shaderKey: 'hanbok-girl-pbr-v2',
    armRelaxZ: 0.44,
    sitDropY: 0.34,
    outfits: WARDROBE_OUTFITS,
    headbands: WARDROBE_HEADBANDS,
    storageKey: 'hir_garden_wardrobe_v2',
    loadWardrobeFn: loadSavedWardrobe
  });
}

export function buildKoreanPrinceAvatar(scene, boyOutfits, loadBoyWardrobeFn) {
  return createRiggedCharacterAvatar(scene, {
    modelUrl: PRINCE_MODEL_URL,
    shaderKey: 'korean-prince-pbr-v2',
    armRelaxZ: 0.38,
    sitDropY: 0.33,
    outfits: boyOutfits,
    headbands: null,
    storageKey: 'hir_garden_wardrobe_prince_v1',
    loadWardrobeFn: loadBoyWardrobeFn
  });
}
