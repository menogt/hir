import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { WARDROBE_OUTFITS, WARDROBE_HEADBANDS, loadSavedWardrobe } from './characterGirl.js';

const MODEL_URL = './assets/models/hanbok_girl.glb';

let cachedGltfPromise = null;
function loadHanbokGltf() {
  if (!cachedGltfPromise) {
    const loader = new GLTFLoader();
    cachedGltfPromise = loader.loadAsync(MODEL_URL).catch((err) => {
      cachedGltfPromise = null;
      throw err;
    });
  }
  return cachedGltfPromise;
}

/**
 * Enhances the painted Hanbok material with soft anime rim lighting and an optional
 * skirt-only hue tint so the player's Wardrobe switcher works seamlessly while keeping
 * her face, hair, white jeogori, red goreum ribbon, and white skirt blossoms 100% pure!
 */
function enhanceHanbokMaterial(origMat) {
  const mat = origMat.clone();
  if (mat.map) {
    mat.map.colorSpace = T.SRGBColorSpace;
    mat.map.anisotropy = 4;
    mat.map.needsUpdate = true;
  }
  mat.roughness = 0.78;
  mat.metalness = 0.02;
  // Soft self-lit warmth keeps her pastel face & Hanbok luminous in both sunlit day and lantern twilight
  mat.emissiveMap = mat.map || null;
  mat.emissive = new T.Color('#ffffff');
  mat.emissiveIntensity = 0.16;

  const uniforms = {
    uSkirtTint: { value: new T.Color('#6c96cf') },
    uSkirtMix: { value: 0.0 }
  };

  mat.customProgramCacheKey = () => 'hanbok-girl-pbr-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSkirtTint = uniforms.uSkirtTint;
    shader.uniforms.uSkirtMix = uniforms.uSkirtMix;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSkirtTint;
        uniform float uSkirtMix;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        if (uSkirtMix > 0.01) {
          // Detect the periwinkle-blue chima pixels (blue clearly higher than red, low-to-mid luminance)
          // while leaving white blossoms, porcelain face, white jeogori, dark hair, and red ribbon untouched!
          float blueDom = diffuseColor.b - max(diffuseColor.r, diffuseColor.g * 0.92);
          float luma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          float skirtMask = smoothstep(0.055, 0.145, blueDom) * (1.0 - smoothstep(0.68, 0.85, luma));
          vec3 recolored = uSkirtTint * clamp(luma * 1.48, 0.22, 1.15);
          diffuseColor.rgb = mix(diffuseColor.rgb, recolored, skirtMask * uSkirtMix);
        }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          vec3 vd = normalize(vViewPosition);
          float facing = clamp(dot(normal, vd), 0.0, 1.0);
          float fres = pow(1.0 - facing, 2.8);
          totalEmissiveRadiance += vec3(1.0, 0.90, 0.84) * fres * 0.16 * (0.45 + 0.55 * diffuseColor.rgb);
        }`
      );
  };

  mat.userData.hanbokUniforms = uniforms;
  return mat;
}

/**
 * Builds the custom painted & 17-bone rigged Korean Hanbok Girl avatar from hanbok_girl.glb.
 * Returns the exact same synchronous public API expected by main.js, landmarks.js, and remote.js:
 *   { player, body, wings, aura, starRing, updateAvatar, applyWardrobe, getWardrobe }
 */
export function buildHanbokGirlAvatar(scene) {
  const player = new T.Group();
  scene.add(player);

  // Persistent child group so main.js's setLocalRole() and remote.js's layer setup always track it cleanly
  const avatarHolder = new T.Group();
  avatarHolder.name = 'HanbokGirlHolder';
  player.add(avatarHolder);

  let currentWardrobe = loadSavedWardrobe();
  let riggedRoot = null;
  let skinnedMesh = null;
  let hanbokMat = null;
  let bones = {};
  let rest = {};

  function applyTintToMaterial() {
    if (!hanbokMat?.userData?.hanbokUniforms) return;
    const outfit = WARDROBE_OUTFITS.find((o) => o.id === currentWardrobe.outfitId) || WARDROBE_OUTFITS[0];
    const u = hanbokMat.userData.hanbokUniforms;
    if (outfit.skirtTint) {
      u.uSkirtTint.value.set(outfit.skirtTint);
      u.uSkirtMix.value = 0.88;
    } else {
      u.uSkirtMix.value = 0.0;
    }
  }

  // Load & mount the painted 17-bone rigged GLB asynchronously
  loadHanbokGltf()
    .then((gltf) => {
      const clone = SkeletonUtils.clone(gltf.scene);
      riggedRoot = clone;

      const boneMap = {};
      clone.traverse((obj) => {
        obj.layers.set(1);
        if (obj.isBone) {
          boneMap[obj.name] = obj;
        }
        if (obj.isSkinnedMesh) {
          skinnedMesh = obj;
          if (obj.geometry) obj.geometry = obj.geometry.clone();
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false;
          if (obj.material) {
            hanbokMat = enhanceHanbokMaterial(obj.material);
            obj.material = hanbokMat;
          }
        }
      });

      bones = boneMap;
      rest = {
        pelvisY: bones.Pelvis ? bones.Pelvis.position.y : 0.78,
        lFootY: bones.LeftFoot ? bones.LeftFoot.position.y : -0.305,
        rFootY: bones.RightFoot ? bones.RightFoot.position.y : -0.305
      };

      avatarHolder.add(clone);
      applyTintToMaterial();
      // Apply initial relaxed idle pose immediately so there is never an A-pose flash
      updateAvatar(0.016, 0, 0, false);
    })
    .catch((err) => {
      console.error('Failed to load hanbok_girl.glb:', err);
    });

  // ============================================================================
  // EXPRESSIVE 17-BONE ANIMATION CONTROLLER
  // Drives arms, forearms, hands/wrists, thighs, feet/shoes, flowing chima skirt,
  // spine, neck, head, and pelvis with fluid counter-phase walking & idle gestures!
  // ============================================================================
  let walkPhase = 0;
  let smoothSpeed = 0;

  // Bind pose is A-pose (~37 deg out). These relax angles lower her arms smoothly beside the Hanbok skirt.
  const ARM_RELAX_Z = 0.44;

  function updateAvatar(dt, time, speed, reducedMotion = false) {
    if (!riggedRoot || !bones.Pelvis) return;

    const targetNorm = T.MathUtils.clamp(speed / 3.2, 0, 1);
    smoothSpeed = T.MathUtils.lerp(smoothSpeed, targetNorm, 1 - Math.exp(-dt * 11));
    const idleW = 1 - smoothSpeed;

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

    if (reducedMotion) {
      Pelvis.position.y = rest.pelvisY;
      Pelvis.rotation.set(0, 0, 0);
      Spine?.rotation.set(0, 0, 0);
      Neck?.rotation.set(0, 0, 0);
      Head?.rotation.set(0, 0, 0);
      LeftUpperArm?.rotation.set(0, -0.06, -ARM_RELAX_Z);
      LeftForearm?.rotation.set(0, -0.14, 0.06);
      LeftHand?.rotation.set(0, -0.06, 0.08);
      RightUpperArm?.rotation.set(0, 0.06, ARM_RELAX_Z);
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

    // Advance stride phase proportional to actual walking/running velocity
    walkPhase += dt * (2.4 + smoothSpeed * 8.4);
    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);
    const doubleStep = Math.abs(s);

    // 1. PELVIS — lively double-step walk bounce, graceful hip sway & gentle breathing
    const breath = Math.sin(time * 2.15);
    Pelvis.position.y = rest.pelvisY + doubleStep * 0.038 * smoothSpeed + breath * 0.008 * idleW;
    Pelvis.rotation.z = s * 0.048 * smoothSpeed + Math.sin(time * 1.1) * 0.012 * idleW;
    Pelvis.rotation.y = s * 0.085 * smoothSpeed;

    // 2. SPINE — forward walk lean, counter-twist against hips & soft breathing
    if (Spine) {
      Spine.rotation.x = 0.075 * smoothSpeed + breath * 0.016 * idleW;
      Spine.rotation.y = -s * 0.105 * smoothSpeed;
      Spine.rotation.z = -s * 0.028 * smoothSpeed;
    }

    // 3. NECK & HEAD — keeps gaze steady while walking + cute curious idle tilt & glance
    if (Neck) {
      Neck.rotation.x = -0.025 * smoothSpeed;
      Neck.rotation.y = Math.sin(time * 0.65) * 0.06 * idleW;
    }
    if (Head) {
      Head.rotation.x = -0.045 * smoothSpeed + Math.sin(time * 1.45) * 0.028 * idleW - doubleStep * 0.02 * smoothSpeed;
      Head.rotation.y = Math.sin(time * 0.72) * 0.13 * idleW + s * 0.03 * smoothSpeed;
      Head.rotation.z = Math.cos(time * 0.92) * 0.045 * idleW - s * 0.025 * smoothSpeed;
    }

    // 4. LEFT & RIGHT ARMS, FOREARMS & HANDS
    // Right-hand rule notes (character faces +Z, Left=+X, Right=-X):
    //   LeftUpperArm:  rotation.z < 0 lowers arm; rotation.y < 0 swings FORWARD (+Z)
    //   RightUpperArm: rotation.z > 0 lowers arm; rotation.y > 0 swings FORWARD (+Z)
    const idleArmBreath = Math.sin(time * 2.15 - 0.5) * 0.038 * idleW;
    const idleSway = Math.sin(time * 1.55) * 0.055 * idleW;
    // Periodic cute gentle hand wave / flutter when idling peacefully
    const waveCycle = (time % 9.5);
    const waveEnv =
      idleW *
      T.MathUtils.smoothstep(waveCycle, 6.2, 6.75) *
      (1 - T.MathUtils.smoothstep(waveCycle, 8.2, 8.85));
    const waveOsc = Math.sin(time * 6.8);

    // Counter-phase arm swing: when s > 0 (Left leg swings forward), Right arm swings forward & Left arm swings back
    const armSwing = 0.54 * smoothSpeed;
    const armLiftWalk = 0.10 * smoothSpeed + doubleStep * 0.06 * smoothSpeed;

    if (LeftUpperArm) {
      LeftUpperArm.rotation.z = -ARM_RELAX_Z + armLiftWalk + idleArmBreath + Math.max(0, -s) * 0.07 * smoothSpeed;
      LeftUpperArm.rotation.y = s * armSwing - 0.08 * idleW + idleSway;
      LeftUpperArm.rotation.x = -s * 0.12 * smoothSpeed;
    }
    if (LeftForearm) {
      // Natural elbow bend increases smoothly as the left arm swings forward (-s > 0)
      const fwdBendL = Math.max(0, -s) * 0.44 * smoothSpeed;
      LeftForearm.rotation.y = -0.18 - fwdBendL - 0.05 * idleW + Math.sin(time * 1.9) * 0.04 * idleW;
      LeftForearm.rotation.z = 0.08 + fwdBendL * 0.18;
      LeftForearm.rotation.x = -0.05 * smoothSpeed;
    }
    if (LeftHand) {
      // Silky trailing wrist/hand wave & follow-through on stride
      LeftHand.rotation.y = -0.06 - c * 0.24 * smoothSpeed + Math.sin(time * 2.4) * 0.09 * idleW;
      LeftHand.rotation.z = 0.10 + s * 0.14 * smoothSpeed + Math.cos(time * 2.1) * 0.08 * idleW;
      LeftHand.rotation.x = c * 0.10 * smoothSpeed;
    }

    if (RightUpperArm) {
      // Right arm does counter-phase walk swing + occasional adorable idle greeting wave!
      RightUpperArm.rotation.z =
        ARM_RELAX_Z - armLiftWalk - idleArmBreath - Math.max(0, s) * 0.07 * smoothSpeed - waveEnv * 0.56;
      RightUpperArm.rotation.y = s * armSwing + 0.08 * idleW - idleSway + waveEnv * 0.34;
      RightUpperArm.rotation.x = s * 0.12 * smoothSpeed - waveEnv * 0.18;
    }
    if (RightForearm) {
      const fwdBendR = Math.max(0, s) * 0.44 * smoothSpeed;
      RightForearm.rotation.y =
        0.18 + fwdBendR + 0.05 * idleW - Math.sin(time * 1.9 + 0.7) * 0.04 * idleW + waveEnv * (0.38 + waveOsc * 0.14);
      RightForearm.rotation.z = -0.08 - fwdBendR * 0.18 - waveEnv * (0.28 + waveOsc * 0.16);
      RightForearm.rotation.x = -0.05 * smoothSpeed;
    }
    if (RightHand) {
      RightHand.rotation.y =
        0.06 - c * 0.24 * smoothSpeed - Math.sin(time * 2.4 + 0.5) * 0.09 * idleW + waveEnv * waveOsc * 0.28;
      RightHand.rotation.z =
        -0.10 + s * 0.14 * smoothSpeed - Math.cos(time * 2.1) * 0.08 * idleW - waveEnv * (0.14 + waveOsc * 0.22);
      RightHand.rotation.x = -c * 0.10 * smoothSpeed;
    }

    // 5. LEFT & RIGHT LEGS AND FEET (clear stepping stride + ankle heel-strike & toe push-off!)
    // Since legs hang along -Y, negative rotation.x swings a leg FORWARD (+Z)!
    const legSwing = 0.64 * smoothSpeed;
    const liftL = Math.max(0, c) * 0.036 * smoothSpeed;
    const liftR = Math.max(0, -c) * 0.036 * smoothSpeed;

    if (LeftThigh) {
      LeftThigh.rotation.x = -s * legSwing;
      LeftThigh.rotation.z = -0.02 * smoothSpeed;
    }
    if (LeftFoot) {
      // Heel strike when swinging forward (toes lift slightly), toe point on push-off
      LeftFoot.rotation.x = (-s * 0.18 + c * 0.28) * smoothSpeed;
      LeftFoot.position.y = rest.lFootY + liftL;
    }

    if (RightThigh) {
      RightThigh.rotation.x = s * legSwing;
      RightThigh.rotation.z = 0.02 * smoothSpeed;
    }
    if (RightFoot) {
      RightFoot.rotation.x = (s * 0.18 - c * 0.28) * smoothSpeed;
      RightFoot.position.y = rest.rFootY + liftR;
    }

    // 6. FLOWING CHIMA SKIRT (graceful breeze & stride flutter so red shoes step clearly below!)
    const breeze = Math.sin(time * 2.1) * 0.025 + Math.cos(time * 1.3) * 0.015;
    if (SkirtFront) {
      SkirtFront.rotation.x = -0.03 - smoothSpeed * 0.14 - doubleStep * 0.075 * smoothSpeed + breeze * 0.6;
      SkirtFront.rotation.z = -s * 0.055 * smoothSpeed + breeze;
    }
    if (SkirtBack) {
      SkirtBack.rotation.x = 0.03 + smoothSpeed * 0.18 + doubleStep * 0.085 * smoothSpeed - breeze * 0.5;
      SkirtBack.rotation.z = -s * 0.055 * smoothSpeed + breeze * 0.8;
    }
  }

  function applyWardrobe(outfitId = currentWardrobe.outfitId, headbandId = currentWardrobe.headbandId, persist = true) {
    const outfit = WARDROBE_OUTFITS.find((o) => o.id === outfitId) || WARDROBE_OUTFITS[0];
    const hb = WARDROBE_HEADBANDS.find((h) => h.id === headbandId) || WARDROBE_HEADBANDS[0];
    currentWardrobe = { outfitId: outfit.id, headbandId: hb.id };
    if (persist) {
      try {
        localStorage.setItem('hir_garden_wardrobe_v2', JSON.stringify(currentWardrobe));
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
    getWardrobe: () => ({ ...currentWardrobe })
  };
}
