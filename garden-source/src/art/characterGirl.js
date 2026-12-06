import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildHanbokGirlAvatar } from './hanbokGirlAvatar.js';

/**
 * Generates a crisp 512×512 hand-painted Albion / stylized anime portrait texture
 * mapped cleanly onto the front (+Z) hemisphere of the sculpted head mesh.
 * SphereGeometry UV mapping:
 *  - u = 0.25 -> +X, u = 0.50 -> -Z (back), u = 0.75 -> -X, u = 0.0 / 1.0 -> +Z?
 * Wait: In Three.js SphereGeometry:
 *   x = -cos(phi) * sin(theta), z = sin(phi) * sin(theta) where phi = u * 2*PI.
 *   At u = 0.25 (phi = PI/2): x = 0, z = +1 (EXACT +Z FRONT!)
 *   At u = 0.50 (phi = PI):   x = +1, z = 0
 *   At u = 0.75 (phi = 3PI/2): x = 0, z = -1 (BACK)
 *   At v = 0.50 (canvas y = 256): equator (y = 0)
 * So centering the painted face at canvas x = 128 (u = 0.25), y = 256 (v = 0.50)
 * aligns it with mathematical precision onto +Z (forward)!
 */
export function buildCharacterFaceTexture(style = 'girl') {
  const boy = style === 'boy';
  const c = document.createElement('canvas');
  // 2:1 equirectangular canvas gives exact 1:1 isotropic pixels around the 3D head sphere
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Warm healthy golden-peach skin base (never pale/washed-out!)
  const skinGrad = ctx.createLinearGradient(0, 100, 0, 410);
  skinGrad.addColorStop(0.0, '#eab99c');
  skinGrad.addColorStop(0.36, '#f6ceb4');
  skinGrad.addColorStop(0.75, '#f2c3a7');
  skinGrad.addColorStop(1.0, '#dca58a');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, 1024, 512);

  // Face center aligned to Three.js SphereGeometry +Z forward (u = 0.25 -> x = 256)
  const fx = 256;
  const fy = 266;

  // Soft warm forehead/cheek sunlit glow
  const faceGlow = ctx.createRadialGradient(fx, fy - 6, 16, fx, fy, 130);
  faceGlow.addColorStop(0, 'rgba(255, 236, 220, 0.44)');
  faceGlow.addColorStop(1, 'rgba(255, 236, 220, 0)');
  ctx.fillStyle = faceGlow;
  ctx.beginPath();
  ctx.arc(fx, fy, 130, 0, Math.PI * 2);
  ctx.fill();

  // Warm rosy winter-spring cheek blush ovals right under the outer eyes
  for (const side of [-1, 1]) {
    const bx = fx + side * 74;
    const by = fy + 28;
    const blush = ctx.createRadialGradient(bx, by, 4, bx, by, 38);
    blush.addColorStop(0, boy ? 'rgba(232, 128, 128, 0.24)' : 'rgba(235, 118, 138, 0.50)');
    blush.addColorStop(0.55, boy ? 'rgba(236, 146, 146, 0.1)' : 'rgba(240, 140, 156, 0.22)');
    blush.addColorStop(1, 'rgba(240, 140, 156, 0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.ellipse(bx, by, 38, 21, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute soft anime blush highlight sheen
    if (!boy) {
      ctx.fillStyle = 'rgba(255, 240, 238, 0.42)';
      ctx.beginPath();
      ctx.ellipse(bx + side * 6, by - 4, 8, 3.5, side * -0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Large, expressive Albion/anime stylized almond eyes (2.1x richer, luminous & readable!)
  for (const side of [-1, 1]) {
    const ex = fx + side * 56;
    const ey = fy - 4;

    // Soft upper eyelid fold
    ctx.strokeStyle = 'rgba(136, 84, 72, 0.62)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(ex, boy ? ey + 2 : ey - 3, 30, Math.PI * 1.16, Math.PI * 1.84);
    ctx.stroke();

    // Sclera (bright warm ivory)
    ctx.fillStyle = '#fff9f5';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 27.5, boy ? 17.5 : 22.5, side * -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Soft lavender-slate top shadow across sclera
    ctx.fillStyle = 'rgba(116, 108, 148, 0.24)';
    ctx.beginPath();
    ctx.ellipse(ex, boy ? ey - 9 : ey - 12, boy ? 24 : 26, boy ? 7 : 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rich deep-espresso to warm golden-chestnut iris
    const ix = ex - side * 2.5;
    const irisGrad = ctx.createLinearGradient(ix, ey - 19, ix, ey + 20);
    irisGrad.addColorStop(0.0, '#1a0f11');
    irisGrad.addColorStop(0.42, '#3a201f');
    irisGrad.addColorStop(0.76, '#7a4536');
    irisGrad.addColorStop(1.0, '#b87a59');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    if (boy) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(ex, ey, 27.5, 17.5, side * -0.05, 0, Math.PI * 2);
      ctx.clip();
      ctx.beginPath();
    }
    ctx.ellipse(ix, ey + 1.5, 19.0, 20.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Deep glossy pupil
    ctx.fillStyle = '#120a0b';
    ctx.beginPath();
    ctx.ellipse(ix, ey + 1.5, 9.2, 10.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Luminous warm amber lower crescent bounce light inside iris
    ctx.fillStyle = 'rgba(246, 194, 146, 0.62)';
    ctx.beginPath();
    ctx.ellipse(ix, ey + 13.5, 10.5, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp sparkling double white catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ix - 7.2, ey - 7.0, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ix + 7.4, ey + 7.2, 3.1, 0, Math.PI * 2);
    ctx.fill();
    if (boy) ctx.restore();

    // Bold expressive upper eyelash curve with cute outer wing
    ctx.strokeStyle = '#201314';
    ctx.lineWidth = boy ? 5.6 : 7.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - side * 27.5, ey - 2.0);
    ctx.quadraticCurveTo(ex, boy ? ey - 22.5 : ey - 27.5, ex + side * 29.0, ey - (boy ? 3.5 : 6.5));
    ctx.stroke();

    // Fluttering outer corner lashes
    if (!boy) {
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(ex + side * 24.0, ey - 9.5);
      ctx.lineTo(ex + side * 34.0, ey - 15.0);
      ctx.stroke();
    }

    // Soft lower lash line
    ctx.strokeStyle = 'rgba(66, 42, 40, 0.52)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(ex - side * 14.0, ey + 21.0);
    ctx.quadraticCurveTo(ex, ey + 24.0, ex + side * 18.0, ey + 18.5);
    ctx.stroke();

    // Expressive gentle dark-brown eyebrows
    ctx.strokeStyle = boy ? '#2c1b18' : '#382320';
    ctx.lineWidth = boy ? 8.6 : 5.4;
    ctx.beginPath();
    if (boy) {
      // thicker, straighter brows set a little lower
      ctx.moveTo(ex - side * 26.0, ey - 31.0);
      ctx.quadraticCurveTo(ex + side * 2.0, ey - 36.0, ex + side * 29.0, ey - 32.5);
    } else {
      ctx.moveTo(ex - side * 25.0, ey - 37.5);
      ctx.quadraticCurveTo(ex + side * 2.0, ey - 46.5, ex + side * 27.5, ey - 35.0);
    }
    ctx.stroke();
  }

  // Delicate tiny sculpted nose shadow & highlight
  ctx.fillStyle = 'rgba(176, 114, 96, 0.48)';
  ctx.beginPath();
  ctx.ellipse(fx + 2.8, fy + 24, 5.2, 2.8, 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 242, 232, 0.78)';
  ctx.beginPath();
  ctx.arc(fx - 1.5, fy + 20, 3.8, 0, Math.PI * 2);
  ctx.fill();

  // Sweet warm smile with soft rosy coral lip tint
  if (!boy) {
    ctx.fillStyle = 'rgba(226, 122, 136, 0.50)';
    ctx.beginPath();
    ctx.ellipse(fx, fy + 53.5, 16.5, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = boy ? '#8a4e4e' : '#964e56';
  ctx.lineWidth = boy ? 3.8 : 4.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (boy) {
    // small relaxed half-smile
    ctx.moveTo(fx - 15.0, fy + 48.0);
    ctx.quadraticCurveTo(fx + 2.0, fy + 55.0, fx + 17.0, fy + 46.0);
  } else {
    ctx.moveTo(fx - 22.0, fy + 45.0);
    ctx.quadraticCurveTo(fx, fy + 58.0, fx + 22.0, fy + 45.0);
  }
  ctx.stroke();

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// Surface types baked per vertex so one draw call can still shade hair, fur, knit, leather & metal differently
export const MAT = { fabric: 0, skin: 1, hair: 2, fur: 3, knit: 4, leather: 5, metal: 6, satin: 7 };

/**
 * Displace a geometry along its normals with layered position-based noise → plush, fluffy faux-fur
 * (position-keyed, so seams stay closed even after the geometry is de-indexed).
 */
export function fluffify(geo, amount, freq = 90) {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * freq + Math.sin(z * freq * 0.7)) * Math.sin(y * freq * 1.3 + 1.7) * 0.55 +
      Math.sin((x + z) * freq * 2.1 + y * freq * 0.6) * 0.3 +
      Math.sin(z * freq * 3.3 - x * freq * 1.1) * 0.15;
    const d = (0.5 + 0.5 * n) * amount;
    pos.setXYZ(i, x + nrm.getX(i) * d, y + nrm.getY(i) * d, z + nrm.getZ(i) * d);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to create a curved, softly tapered sculpted hair lock along a 3D spline.
 */
export function createHairLockGeo(points, rStart, rEnd, flatZ = 0.52, tubSegs = 9, radSegs = 7) {
  const curve = new T.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubSegs, false);
  const positions = [];
  const indices = [];
  const v = new T.Vector3();
  const n = new T.Vector3();

  for (let i = 0; i <= tubSegs; i++) {
    const t = i / tubSegs;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    // Smooth tapered ribbon profile (full at root/mid, pointed elegant tip)
    const r = T.MathUtils.lerp(rStart, rEnd, Math.pow(t, 1.15));
    for (let j = 0; j <= radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a) * flatZ;
      n.set(0, 0, 0).addScaledVector(N, cos).addScaledVector(B, sin);
      v.copy(p).addScaledVector(n, r);
      positions.push(v.x, v.y, v.z);
    }
  }
  const stride = radSegs + 1;
  for (let i = 0; i < tubSegs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export const WARDROBE_OUTFITS = [
  {
    id: 'royal-hanbok',
    name: 'Sky Blue Hanbok',
    swatch: '#6c96cf',
    skirtTint: null,
    coatTop: '#fcf9f9',
    coatBot: '#eef0f8',
    coatShadow: '#d8dced',
    furTop: '#fdf7ee',
    furBot: '#e3d6c4',
    scarfTop: '#d57876',
    scarfBot: '#b65454',
    skirtTop: '#78a4e1',
    skirtBot: '#547cb8',
    belt: '#c65050',
    bootTop: '#9c3635',
    bootBot: '#6b2525'
  },
  {
    id: 'pastel-hanbok',
    name: 'Sakura Rose Hanbok',
    swatch: '#f0a6be',
    skirtTint: '#e895b4',
    coatTop: '#fff7ee',
    coatBot: '#f1e4d4',
    coatShadow: '#e0cfc0',
    furTop: '#f9d8e4',
    furBot: '#e8b3c7',
    scarfTop: '#f4b5cb',
    scarfBot: '#d88ea8',
    skirtTop: '#ec9db9',
    skirtBot: '#cf7c9b',
    belt: '#d96f8f',
    bootTop: '#efe4d6',
    bootBot: '#d4c4b0'
  },
  {
    id: 'snowy-sage',
    name: 'Jade Spring Hanbok',
    swatch: '#8bc4a8',
    skirtTint: '#79b89c',
    coatTop: '#f6f2e8',
    coatBot: '#dfd7c6',
    coatShadow: '#c7bea9',
    furTop: '#ffffff',
    furBot: '#e5e2db',
    scarfTop: '#a4c2a2',
    scarfBot: '#7c9c7c',
    skirtTop: '#4c6654',
    skirtBot: '#354b3d',
    belt: '#5d4a3c',
    bootTop: '#523b2f',
    bootBot: '#36261e'
  },
  {
    id: 'lavender-dusk',
    name: 'Lavender Twilight Hanbok',
    swatch: '#b8a6e2',
    skirtTint: '#a692da',
    coatTop: '#cdc2e8',
    coatBot: '#a99bc9',
    coatShadow: '#8e80b2',
    furTop: '#f9efe6',
    furBot: '#e4d5c8',
    scarfTop: '#f7d8c6',
    scarfBot: '#ddb7a4',
    skirtTop: '#3e3954',
    skirtBot: '#29253b',
    belt: '#5e4c78',
    bootTop: '#403445',
    bootBot: '#2a222f'
  }
];

export const WARDROBE_HEADBANDS = [
  { id: 'sakura-pink', name: 'Royal Blossom', swatch: '#d86666', bandTop: '#f3a4be', bandBot: '#e47fa0', bowTop: '#fff0f6', bowBot: '#fbe0ea' },
  { id: 'cream-pearl', name: 'Warm Cream', swatch: '#f5ebd8', bandTop: '#fffbf2', bandBot: '#e8dbc3', bowTop: '#ffffff', bowBot: '#f2e6d0' },
  { id: 'mint-sage', name: 'Garden Sage', swatch: '#8ab896', bandTop: '#a8d1b2', bandBot: '#7ba688', bowTop: '#eaf7ec', bowBot: '#cde6d2' },
  { id: 'golden-star', name: 'Golden Ribbon', swatch: '#ebc476', bandTop: '#f7db98', bandBot: '#dfa954', bowTop: '#fff7de', bowBot: '#f2d99d' }
];

const WARDROBE_KEY = 'hir_garden_wardrobe_v2';

export function loadSavedWardrobe() {
  try {
    const raw = localStorage.getItem(WARDROBE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { outfitId: 'royal-hanbok', headbandId: 'sakura-pink' };
}

/**
 * Per-surface stylized shading for the single skinned avatar mesh (driven by the aMat vertex attribute):
 *  hair  → fine strand streaks + soft anime "halo" sheen band
 *  fur   → fluffy speckled pile, lighter fuzzy edges
 *  knit  → ribbed chevron knit stitches
 *  fabric→ faint woven twill so the coat doesn't read as smooth clay
 *  leather / satin / metal → their own roughness & metalness (brass buttons actually glint)
 *  all   → soft warm rim light so she separates from the garden
 */
export function applyCharacterSurfaceShader(material) {
  material.customProgramCacheKey = () => 'girl-surface-v1';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aMat;
        varying float vMat;
        varying vec3 vObj;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vMat = aMat;
        vObj = position;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vMat;
        varying vec3 vObj;
        float gHash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float gNoise(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(gHash(i), gHash(i + vec3(1, 0, 0)), f.x), mix(gHash(i + vec3(0, 1, 0)), gHash(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(gHash(i + vec3(0, 0, 1)), gHash(i + vec3(1, 0, 1)), f.x), mix(gHash(i + vec3(0, 1, 1)), gHash(i + vec3(1, 1, 1)), f.x), f.y),
            f.z);
        }
        bool isMat(float id) { return abs(vMat - id) < 0.5; }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float gDetail = 1.0;
        if (isMat(2.0)) {
          // hair: strands flow downward, so streak across the horizontal angle
          float ang = atan(vObj.x, vObj.z);
          float strands = 0.5 + 0.5 * sin(ang * 150.0 + gNoise(vObj * 60.0) * 6.0);
          float clumps = gNoise(vec3(ang * 9.0, vObj.y * 4.0, 0.0));
          gDetail = 0.8 + 0.14 * strands + 0.12 * clumps;
        } else if (isMat(3.0)) {
          float n1 = gNoise(vObj * 420.0);
          float n2 = gNoise(vObj * 160.0);
          gDetail = 0.82 + 0.16 * n1 + 0.1 * n2;
        } else if (isMat(4.0)) {
          float rib = abs(sin(vObj.y * 260.0 + abs(sin(atan(vObj.x, vObj.z) * 40.0)) * 2.2));
          gDetail = 0.86 + 0.16 * rib + 0.05 * gNoise(vObj * 300.0);
        } else if (isMat(0.0)) {
          float twill = sin((vObj.x + vObj.y + vObj.z) * 900.0) * 0.5 + 0.5;
          gDetail = 0.965 + 0.035 * twill + 0.04 * (gNoise(vObj * 40.0) - 0.5);
          float ang = atan(vObj.x, vObj.z);
          // coat body (torso band): stitched princess seams front & back + soft drape folds below the waist
          if (vObj.y > 0.67 && vObj.y < 1.16 && length(vObj.xz) > 0.12) {
            float seam = min(min(abs(ang - 0.62), abs(ang + 0.62)), min(abs(abs(ang) - 2.35), abs(abs(ang) - 1.57)));
            gDetail *= 1.0 - 0.16 * (1.0 - smoothstep(0.0, 0.03, seam));
            float stitch = step(0.5, fract(vObj.y * 120.0));
            gDetail *= 1.0 + 0.1 * (1.0 - smoothstep(0.03, 0.05, seam)) * smoothstep(0.03, 0.035, seam) * stitch;
            float below = smoothstep(0.9, 0.75, vObj.y);
            gDetail *= 1.0 - below * 0.09 * (0.5 + 0.5 * sin(ang * 9.0 + sin(ang * 3.0) * 1.5));
          }
        } else if (isMat(5.0)) {
          gDetail = 0.9 + 0.12 * gNoise(vObj * 120.0);
        }
        diffuseColor.rgb *= gDetail;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (isMat(2.0)) roughnessFactor = 0.5;
        else if (isMat(3.0) || isMat(4.0)) roughnessFactor = 0.97;
        else if (isMat(5.0)) roughnessFactor = 0.42;
        else if (isMat(6.0)) roughnessFactor = 0.26;
        else if (isMat(7.0)) roughnessFactor = 0.38;
        else if (isMat(1.0)) roughnessFactor = 0.62;
        else roughnessFactor = 0.82;`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = isMat(6.0) ? 0.9 : 0.0;`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          vec3 vd = normalize(vViewPosition);
          float facing = clamp(dot(normal, vd), 0.0, 1.0);
          float fres = pow(1.0 - facing, 3.0);
          // warm rim light (stronger on hair & fur silhouettes)
          float rimK = isMat(2.0) ? 0.2 : (isMat(3.0) ? 0.34 : 0.16);
          totalEmissiveRadiance += vec3(1.0, 0.86, 0.78) * fres * rimK * (0.6 + 0.4 * diffuseColor.rgb);
          if (isMat(2.0)) {
            // anime halo sheen: a broken band across the upper hair, facing the viewer
            float band = exp(-pow((normal.y - 0.5) * 6.0, 2.0)) * smoothstep(0.25, 0.7, facing);
            float broken = 0.55 + 0.45 * sin(atan(vObj.x, vObj.z) * 70.0 + gNoise(vObj * 50.0) * 4.0);
            float upper = smoothstep(1.28, 1.42, vObj.y);
            totalEmissiveRadiance += vec3(0.62, 0.48, 0.5) * band * broken * upper * 0.22;
          }
          if (isMat(3.0)) {
            // fuzzy fur: brighter, softer at grazing angles
            totalEmissiveRadiance += diffuseColor.rgb * fres * 0.25;
          }
          if (isMat(1.0)) {
            // subtle warm subsurface glow for skin
            totalEmissiveRadiance += diffuseColor.rgb * vec3(0.12, 0.05, 0.04);
          }
        }`
      );
  };
}

/**
 * Builds a highly detailed, expressive, articulated Albion-style cozy winter-spring Girl
 * playable character using a real 11-bone THREE.SkinnedMesh + 1024×512 hand-painted face mesh
 * so all 100+ sculpted geometric details render in JUST 2 DRAW CALLS TOTAL!
 */
export function buildDetailedGirlAvatar(scene) {
  return buildHanbokGirlAvatar(scene);
}

/**
 * Legacy procedural girl builder kept as reference fallback.
 */
function buildProceduralGirlAvatarLegacy(scene) {
  const player = new T.Group();
  scene.add(player);

  // ============================================================================
  // 1. 11-BONE SKELETON RIG (Bind-pose feet cleanly planted at y = 0.00!)
  // ============================================================================
  const rootBone = new T.Bone();
  rootBone.position.set(0, 0, 0);

  const pelvisBone = new T.Bone();
  pelvisBone.position.set(0, 0.72, 0);
  rootBone.add(pelvisBone);

  const torsoBone = new T.Bone();
  torsoBone.position.set(0, 0.22, 0); // world y = 0.94
  pelvisBone.add(torsoBone);

  const headBone = new T.Bone();
  headBone.position.set(0, 0.26, 0); // world y = 1.20
  torsoBone.add(headBone);

  const hairBackBone = new T.Bone();
  hairBackBone.position.set(0, 0.14, -0.10); // world y = 1.34, z = -0.10
  headBone.add(hairBackBone);

  const scarfTailBone = new T.Bone();
  scarfTailBone.position.set(0, 0.19, -0.10); // world y = 1.13, z = -0.10
  torsoBone.add(scarfTailBone);

  const leftLegBone = new T.Bone();
  leftLegBone.position.set(0.088, -0.02, 0); // world x = +0.088, y = 0.70
  pelvisBone.add(leftLegBone);

  const rightLegBone = new T.Bone();
  rightLegBone.position.set(-0.088, -0.02, 0); // world x = -0.088, y = 0.70
  pelvisBone.add(rightLegBone);

  const leftArmBone = new T.Bone();
  leftArmBone.position.set(0.168, 0.19, 0); // world x = +0.168, y = 1.13
  torsoBone.add(leftArmBone);

  const rightArmBone = new T.Bone();
  rightArmBone.position.set(-0.168, 0.19, 0); // world x = -0.168, y = 1.13
  torsoBone.add(rightArmBone);

  const skirtBone = new T.Bone();
  skirtBone.position.set(0, -0.02, 0); // world y = 0.70
  pelvisBone.add(skirtBone);

  const bones = [
    rootBone,      // 0
    pelvisBone,    // 1
    torsoBone,     // 2
    headBone,      // 3
    hairBackBone,  // 4
    scarfTailBone, // 5
    leftLegBone,   // 6
    rightLegBone,  // 7
    leftArmBone,   // 8
    rightArmBone,  // 9
    skirtBone      // 10
  ];

  // ============================================================================
  // 2. GEOMETRY PART BUILDER (vertex-colored + smoothly weighted to bones + wardrobe slots!)
  // ============================================================================
  const parts = [];
  const partColorSlots = []; // stores { start, count, slot, tYArr, shadeArr } for instant zero-draw-call wardrobe swaps!
  let vertexCursor = 0;
  const tmpCol = new T.Color();
  const cTopTmp = new T.Color();
  const cBotTmp = new T.Color();

  /**
   * Adds a BufferGeometry part into the unified SkinnedMesh with Albion vertical AO gradient
   * and flexible bone skinning (either rigid single-bone or smooth per-vertex blend!).
   */
  function addPart(
    rawGeo,
    { color, colorTop = null, colorBot = null, bone = 2, weightFn = null, aoStrength = 0.16, slot = null, mat = null }
  ) {
    const g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
    rawGeo.dispose();
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    }
    if (!g.attributes.normal) g.computeVertexNormals();

    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const count = pos.count;
    const colors = new Float32Array(count * 3);
    const skinIndices = new Uint16Array(count * 4);
    const skinWeights = new Float32Array(count * 4);
    const tYArr = slot ? new Float32Array(count) : null;
    const shadeArr = slot ? new Float32Array(count) : null;

    // Find vertical bounds for subtle painterly top-to-bottom shading
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < count; i++) {
      const py = pos.getY(i);
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    const spanY = Math.max(0.001, maxY - minY);

    cBotTmp.set(colorBot || color);
    cTopTmp.set(colorTop || color);

    for (let i = 0; i < count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const ny = norm.getY(i);
      const tY = T.MathUtils.clamp((py - minY) / spanY, 0, 1);

      if (colorTop || colorBot) {
        tmpCol.lerpColors(cBotTmp, cTopTmp, tY);
      } else {
        tmpCol.set(color);
      }
      // Subtle stylized Albion directional shading (brighter top planes, richer shadow undersides)
      const lightShade = 1.0 - aoStrength * (1.0 - (ny * 0.5 + 0.5)) * 0.85 + ny * 0.06;
      colors[i * 3] = T.MathUtils.clamp(tmpCol.r * lightShade, 0, 1);
      colors[i * 3 + 1] = T.MathUtils.clamp(tmpCol.g * lightShade, 0, 1);
      colors[i * 3 + 2] = T.MathUtils.clamp(tmpCol.b * lightShade, 0, 1);
      if (slot) {
        tYArr[i] = tY;
        shadeArr[i] = lightShade;
      }

      if (weightFn) {
        const w = weightFn(px, py, pz);
        skinIndices[i * 4] = w.b0;
        skinIndices[i * 4 + 1] = w.b1 ?? 0;
        skinIndices[i * 4 + 2] = 0;
        skinIndices[i * 4 + 3] = 0;
        skinWeights[i * 4] = w.w0;
        skinWeights[i * 4 + 1] = w.w1 ?? 0;
        skinWeights[i * 4 + 2] = 0;
        skinWeights[i * 4 + 3] = 0;
      } else {
        skinIndices[i * 4] = bone;
        skinWeights[i * 4] = 1.0;
      }
    }

    if (slot) {
      partColorSlots.push({ start: vertexCursor, count, slot, tYArr, shadeArr });
    }
    vertexCursor += count;

    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    // Surface type: explicit, else inferred from the wardrobe slot / palette
    let matId = mat;
    if (matId === null) {
      if (slot === 'fur') matId = MAT.fur;
      else if (slot === 'scarf') matId = MAT.knit;
      else if (slot === 'boot' || slot === 'belt') matId = MAT.leather;
      else if (slot === 'headband' || slot === 'bow') matId = MAT.satin;
      else if (color === COL.brass) matId = MAT.metal;
      else if (colorTop === COL.skinTop || color === COL.sole) matId = color === COL.sole ? MAT.leather : MAT.skin;
      else if (colorTop === COL.hairTop || colorTop === COL.hairMid) matId = MAT.hair;
      else matId = MAT.fabric;
    }
    g.setAttribute('aMat', new T.BufferAttribute(new Float32Array(count).fill(matId), 1));
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(skinIndices, 4));
    g.setAttribute('skinWeight', new T.Float32BufferAttribute(skinWeights, 4));
    parts.push(g);
  }

  // Palette (Cozy Albion-style winter-spring pastel blush, warm cream fur/scarf, plum skirt, dark espresso hair)
  const COL = {
    coatTop: '#f3c4d3',
    coatBot: '#d998ae',
    coatShadow: '#c7839b',
    furTop: '#fdf7ee',
    furBot: '#e3d6c4',
    scarfTop: '#fcf5e9',
    scarfBot: '#dfd1be',
    skirtTop: '#4c415e',
    skirtBot: '#342c44',
    tights: '#3b3345',
    bootTop: '#5e3c30',
    bootBot: '#3d241d',
    sole: '#241613',
    belt: '#734555',
    brass: '#ebbf6d',
    skinTop: '#fae0ce',
    skinBot: '#e8bfa8',
    hairTop: '#6e4636',
    hairMid: '#4a2f28',
    hairBot: '#2e1c1a',
    headband: '#e47fa0',
    bowCream: '#fbe0ea',
    pearl: '#fffaf5'
  };

  // ============================================================================
  // 3. ARTICULATED LEGS & WINTER BOOTS (leftLegBone = 6, rightLegBone = 7)
  // ============================================================================
  for (const side of [1, -1]) {
    const legBone = side > 0 ? 6 : 7;
    const lx = side * 0.088;

    // Cozy charcoal-plum thigh & calf tights (y = 0.28 .. 0.72)
    const legGeo = new T.CylinderGeometry(0.056, 0.044, 0.44, 20, 4);
    legGeo.translate(lx, 0.50, 0);
    addPart(legGeo, {
      colorTop: '#473e54',
      colorBot: COL.tights,
      weightFn: (_, py) => {
        const hipBlend = T.MathUtils.smoothstep(py, 0.62, 0.72);
        return { b0: legBone, w0: 1 - hipBlend * 0.45, b1: 1, w1: hipBlend * 0.45 };
      }
    });

    // Sculpted dark leather winter boot shaft (y = 0.05 .. 0.31)
    const bootShaft = new T.CylinderGeometry(0.056, 0.048, 0.25, 20, 3);
    bootShaft.translate(lx, 0.175, 0.005);
    addPart(bootShaft, { colorTop: COL.bootTop, colorBot: COL.bootBot, bone: legBone, slot: 'boot' });

    // Plush cream faux-fur boot cuff collar (y = 0.295)
    const bootCuff = fluffify(new T.TorusGeometry(0.054, 0.020, 10, 32), 0.009, 160);
    bootCuff.rotateX(Math.PI / 2);
    bootCuff.translate(lx, 0.298, 0.005);
    addPart(bootCuff, { colorTop: COL.furTop, colorBot: COL.furBot, bone: legBone, slot: 'fur' });

    // Rounded boot vamp / toe box extending forward (+Z)
    const toeBox = new T.SphereGeometry(0.054, 18, 12);
    toeBox.scale(0.95, 0.72, 1.55);
    toeBox.translate(lx, 0.058, 0.052);
    addPart(toeBox, { colorTop: COL.bootTop, colorBot: COL.bootBot, bone: legBone, slot: 'boot' });

    // Chunky Albion boot sole & heel seated cleanly at y = 0.00!
    const soleGeo = new T.BoxGeometry(0.098, 0.032, 0.185);
    soleGeo.translate(lx, 0.016, 0.034);
    addPart(soleGeo, { color: COL.sole, bone: legBone });

    // Cute brass lace studs up the boot front
    for (let k = 0; k < 3; k++) {
      const lace = new T.CapsuleGeometry(0.006, 0.026, 3, 8);
      lace.rotateZ(Math.PI / 2);
      lace.translate(lx, 0.12 + k * 0.048, 0.054);
      addPart(lace, { color: COL.brass, bone: legBone, aoStrength: 0.05 });
    }
  }

  // ============================================================================
  // 4. PLEATED SKIRT & FLARED PASTEL BLUSH WINTER COAT
  // ============================================================================
  // 16-pleat sculpted flared plum-navy skirt (y = 0.54 .. 0.78)
  const skirtGeo = new T.CylinderGeometry(0.145, 0.245, 0.25, 64, 4, false);
  {
    const sp = skirtGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) {
      const x = sp.getX(i);
      const y = sp.getY(i);
      const z = sp.getZ(i);
      const a = Math.atan2(z, x);
      const t = (0.125 - y) / 0.25; // 0 top -> 1 hem
      const pleat = 1.0 + Math.sin(a * 16) * (0.015 + t * 0.045);
      sp.setXYZ(i, x * pleat, y, z * pleat);
    }
    skirtGeo.computeVertexNormals();
  }
  skirtGeo.translate(0, 0.665, 0);
  addPart(skirtGeo, {
    colorTop: COL.skirtTop,
    colorBot: COL.skirtBot,
    slot: 'skirt',
    weightFn: (_, py) => {
      const f = T.MathUtils.smoothstep(py, 0.56, 0.76);
      return { b0: 10, w0: 1 - f * 0.6, b1: 1, w1: f * 0.6 };
    }
  });

  // Sculpted hourglass A-line pastel-blush winter coat body (LatheGeometry, y = 0.66 .. 1.18)
  const coatProfile = [
    new T.Vector2(0.228, 0.665), // flared lower coat hem
    new T.Vector2(0.195, 0.76),  // hip flare
    new T.Vector2(0.142, 0.89),  // tailored waist
    new T.Vector2(0.168, 1.03),  // gentle chest/bust contour
    new T.Vector2(0.162, 1.14),  // shoulders
    new T.Vector2(0.085, 1.185)  // collar base
  ];
  const coatGeo = new T.LatheGeometry(coatProfile, 40);
  // Gently shape oval torso (slightly narrower front-to-back than left-to-right for natural feminine silhouette)
  {
    const cp = coatGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i);
      const y = cp.getY(i);
      const z = cp.getZ(i);
      const chest = y > 0.96 && y < 1.11 && z > 0 ? 1.06 : 0.84;
      cp.setXYZ(i, x * 1.04, y, z * chest);
    }
    coatGeo.computeVertexNormals();
  }
  addPart(coatGeo, {
    colorTop: COL.coatTop,
    colorBot: COL.coatBot,
    slot: 'coat',
    weightFn: (_, py) => {
      if (py >= 0.90) {
        const up = T.MathUtils.smoothstep(py, 0.90, 1.02);
        return { b0: 2, w0: up, b1: 1, w1: 1 - up };
      }
      const hem = T.MathUtils.smoothstep(py, 0.66, 0.86);
      return { b0: 10, w0: 1 - hem, b1: 1, w1: hem };
    }
  });

  // Fluffy cream faux-fur lower coat hem band (y = 0.668)
  const hemFur = fluffify(new T.TorusGeometry(0.215, 0.026, 10, 64), 0.011, 120);
  hemFur.rotateX(Math.PI / 2);
  hemFur.scale(1.04, 1.0, 0.84);
  hemFur.translate(0, 0.668, 0);
  addPart(hemFur, { colorTop: COL.furTop, colorBot: COL.furBot, bone: 10, slot: 'fur' });

  // Vertical cream fur center coat placket contoured cleanly over chest & skirt (zero clipping!)
  const placketUpper = fluffify(new T.CapsuleGeometry(0.026, 0.23, 4, 12), 0.006, 170);
  placketUpper.scale(1.05, 1, 0.5);
  placketUpper.rotateX(-0.08);
  placketUpper.translate(0, 1.03, 0.168);
  addPart(placketUpper, { colorTop: COL.furTop, colorBot: COL.furBot, bone: 2, slot: 'fur' });

  const placketLower = fluffify(new T.CapsuleGeometry(0.027, 0.2, 4, 12), 0.006, 170);
  placketLower.scale(1.05, 1, 0.5);
  placketLower.rotateX(-0.24);
  placketLower.translate(0, 0.785, 0.172);
  addPart(placketLower, { colorTop: COL.furTop, colorBot: COL.furBot, bone: 10, slot: 'fur' });

  // Tailored rose-leather waist belt + gold buckle (y = 0.895)
  const belt = new T.TorusGeometry(0.152, 0.021, 10, 48);
  belt.rotateX(Math.PI / 2);
  belt.scale(1.04, 1.15, 0.90);
  belt.translate(0, 0.895, 0);
  addPart(belt, { color: COL.belt, bone: 1, slot: 'belt' });

  const buckle = new T.TorusGeometry(0.022, 0.0065, 6, 4);
  buckle.rotateZ(Math.PI / 4);
  buckle.scale(1.25, 1.0, 1.0);
  buckle.translate(0, 0.895, 0.158);
  addPart(buckle, { color: COL.brass, bone: 1, aoStrength: 0.04 });

  // Double-breasted brass coat buttons resting cleanly proud on the blush coat chest
  const btnRows = [
    [0.955, 0.158],
    [1.022, 0.174],
    [1.088, 0.168]
  ];
  for (const [by, bz] of btnRows) {
    for (const side of [-1, 1]) {
      const btn = new T.SphereGeometry(0.0155, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
      btn.scale(1, 0.55, 1);
      btn.rotateX(Math.PI / 2);
      btn.translate(side * 0.058, by, bz);
      addPart(btn, { color: COL.brass, bone: 2, aoStrength: 0.04 });
    }
  }

  // Two cozy coat side pockets with cream fur flaps
  for (const side of [-1, 1]) {
    const flap = fluffify(new T.CapsuleGeometry(0.0105, 0.058, 4, 10), 0.0035, 220);
    flap.rotateZ(Math.PI / 2);
    flap.scale(1, 1, 0.75);
    flap.rotateY(side * 0.5);
    flap.translate(side * 0.150, 0.80, 0.142);
    addPart(flap, { colorTop: COL.furTop, colorBot: COL.furBot, bone: 10, slot: 'fur' });
  }

  // ============================================================================
  // 5. COZY KNIT CREAM SCARF & SWAYING SCARF TAILS (torsoBone + scarfTailBone)
  // ============================================================================
  const scarfWrap1 = new T.TorusGeometry(0.118, 0.042, 14, 40);
  scarfWrap1.rotateX(Math.PI / 2);
  scarfWrap1.scale(1.06, 0.92, 0.98);
  scarfWrap1.translate(0, 1.168, 0.005);
  addPart(scarfWrap1, { colorTop: COL.scarfTop, colorBot: COL.scarfBot, bone: 2, slot: 'scarf' });

  const scarfWrap2 = new T.TorusGeometry(0.106, 0.036, 14, 40);
  scarfWrap2.rotateX(Math.PI / 2 + 0.08);
  scarfWrap2.scale(1.04, 0.90, 0.96);
  scarfWrap2.translate(0, 1.202, 0.008);
  addPart(scarfWrap2, { colorTop: COL.scarfTop, colorBot: COL.scarfBot, bone: 2, slot: 'scarf' });

  // Soft front scarf knot tucked over left collarbone
  const scarfKnot = new T.SphereGeometry(0.042, 16, 12);
  scarfKnot.scale(1.15, 0.88, 0.95);
  scarfKnot.translate(0.062, 1.155, 0.135);
  addPart(scarfKnot, { colorTop: COL.scarfTop, colorBot: COL.scarfBot, bone: 2, slot: 'scarf' });

  // Short front scarf end resting cleanly proud over chest
  const scarfFrontEnd = createHairLockGeo(
    [
      new T.Vector3(0.064, 1.148, 0.15),
      new T.Vector3(0.076, 1.06, 0.178),
      new T.Vector3(0.082, 0.975, 0.18)
    ],
    0.034,
    0.038,
    0.24,
    10,
    12
  );
  addPart(scarfFrontEnd, { colorTop: COL.scarfTop, colorBot: COL.scarfBot, bone: 2, slot: 'scarf' });
  for (let k = 0; k < 5; k++) {
    const fx = 0.082 + (k - 2) * 0.0145;
    const tassel = new T.CylinderGeometry(0.0045, 0.0022, 0.04, 5);
    tassel.translate(fx, 0.952 - (k % 2) * 0.004, 0.181);
    addPart(tassel, { colorTop: COL.scarfTop, colorBot: COL.scarfBot, bone: 2, slot: 'scarf', aoStrength: 0.05 });
  }

  // Flowing back scarf tail swaying dynamically on scarfTailBone (bone 5!)
  const scarfBackTail = createHairLockGeo(
    [
      new T.Vector3(-0.045, 1.155, -0.105),
      new T.Vector3(-0.068, 1.02, -0.155),
      new T.Vector3(-0.088, 0.88, -0.195),
      new T.Vector3(-0.102, 0.78, -0.220)
    ],
    0.042,
    0.050,
    0.30,
    8,
    6
  );
  addPart(scarfBackTail, {
    colorTop: COL.scarfTop,
    colorBot: COL.scarfBot,
    slot: 'scarf',
    weightFn: (_, py) => {
      const sway = T.MathUtils.smoothstep(1.15 - py, 0.02, 0.28);
      return { b0: 5, w0: sway, b1: 2, w1: 1 - sway };
    }
  });

  // ============================================================================
  // 6. ARTICULATED ARMS, COAT SLEEVES, FUR CUFFS & HANDS (bones 8 & 9)
  // ============================================================================
  for (const side of [1, -1]) {
    const armBone = side > 0 ? 8 : 9;
    const sx = side * 0.172;
    const armTilt = side * 0.12;

    // Rounded coat shoulder cap
    const shoulder = new T.SphereGeometry(0.056, 18, 12);
    shoulder.translate(sx, 1.125, 0);
    addPart(shoulder, { colorTop: COL.coatTop, colorBot: COL.coatBot, bone: armBone, slot: 'coat' });

    // Slightly flared pastel-blush winter coat sleeve
    const sleeve = new T.CylinderGeometry(0.046, 0.056, 0.34, 18, 4);
    sleeve.rotateZ(armTilt);
    sleeve.translate(sx + side * 0.026, 0.955, 0.008);
    addPart(sleeve, { colorTop: COL.coatTop, colorBot: COL.coatBot, bone: armBone, slot: 'coat' });

    // Plush cream faux-fur wrist cuff
    const cuff = fluffify(new T.TorusGeometry(0.054, 0.019, 10, 28), 0.008, 170);
    cuff.rotateX(Math.PI / 2);
    cuff.rotateZ(armTilt);
    cuff.translate(sx + side * 0.048, 0.785, 0.014);
    addPart(cuff, { colorTop: COL.furTop, colorBot: COL.furBot, bone: armBone, slot: 'fur' });

    // Warm peach sculpted hand + thumb
    const hand = new T.SphereGeometry(0.036, 16, 12);
    hand.scale(0.85, 1.25, 0.78);
    hand.translate(sx + side * 0.054, 0.735, 0.018);
    // cozy knit mittens matching the scarf (follow wardrobe scarf colour)
    addPart(hand, { colorTop: COL.scarfTop, colorBot: COL.scarfBot, bone: armBone, slot: 'scarf' });

    const thumb = new T.SphereGeometry(0.015, 10, 8);
    thumb.scale(0.8, 1.35, 0.8);
    thumb.translate(sx + side * 0.034, 0.742, 0.036);
    addPart(thumb, { colorTop: COL.scarfTop, colorBot: COL.scarfBot, bone: armBone, slot: 'scarf' });
  }

  // ============================================================================
  // 7. NECK, EARS, LAYERED FLOWING LONG DARK HAIR & PINK HEADBAND (bones 3 & 4)
  // ============================================================================
  // Smooth neck column connecting collar cleanly into the head
  const neck = new T.CylinderGeometry(0.048, 0.054, 0.13, 18);
  neck.translate(0, 1.225, 0);
  addPart(neck, { colorTop: COL.skinTop, colorBot: COL.skinBot, bone: 3 });

  // Delicate sculpted ears tucked beside the side locks
  for (const side of [-1, 1]) {
    const ear = new T.SphereGeometry(0.028, 8, 6);
    ear.scale(0.55, 1.15, 0.85);
    ear.translate(side * 0.138, 1.345, -0.005);
    addPart(ear, { colorTop: COL.skinTop, colorBot: COL.skinBot, bone: 3 });
  }

  // Full sculpted dark espresso hair crown cap tilted BACK cleanly above her eyebrows
  const hairCap = new T.SphereGeometry(0.148, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.50);
  hairCap.scale(1.02, 1.04, 1.05);
  hairCap.rotateX(-0.44);
  hairCap.translate(0, 1.360, -0.012);
  addPart(hairCap, { colorTop: COL.hairTop, colorBot: COL.hairMid, bone: 3 });

  // Soft back skull hair cushion connecting crown seamlessly into the flowing back curtain
  const hairOcciput = new T.SphereGeometry(0.144, 28, 18);
  hairOcciput.scale(1.04, 1.05, 0.92);
  hairOcciput.translate(0, 1.340, -0.048);
  addPart(hairOcciput, { colorTop: COL.hairMid, colorBot: COL.hairBot, bone: 3 });

  // Lush parted wispy front bangs framing cleanly right above her expressive eyebrows!
  const bangSpecs = [
    // [xStart, xEnd, yEnd, zPeak, rStart]
    [-0.006, -0.040, 1.384, 0.152, 0.03],
    [0.008, 0.044, 1.386, 0.152, 0.031],
    [-0.030, -0.074, 1.376, 0.146, 0.029],
    [0.032, 0.078, 1.374, 0.146, 0.029],
    [-0.058, -0.104, 1.366, 0.136, 0.028],
    [0.060, 0.108, 1.364, 0.136, 0.028],
    [-0.088, -0.130, 1.346, 0.114, 0.026],
    [0.090, 0.134, 1.344, 0.114, 0.026],
    [0.0, 0.012, 1.392, 0.154, 0.024],
    [-0.018, -0.02, 1.404, 0.155, 0.02],
    [0.022, 0.03, 1.402, 0.155, 0.02]
  ];
  bangSpecs.forEach(([x0, x1, y1, zp, rs]) => {
    const bang = createHairLockGeo(
      [
        new T.Vector3(x0 * 0.5, 1.488, 0.048),
        new T.Vector3((x0 + x1) * 0.52, 1.452, zp),
        new T.Vector3(x1, y1, zp - 0.012)
      ],
      rs,
      0.0015,
      0.36,
      10,
      8
    );
    addPart(bang, { colorTop: COL.hairTop, colorBot: COL.hairMid, bone: 3 });
  });

  // Twin graceful face-framing cheek locks hugging closer to her jawline
  for (const side of [-1, 1]) {
    const sideLock = createHairLockGeo(
      [
        new T.Vector3(side * 0.110, 1.448, 0.030),
        new T.Vector3(side * 0.144, 1.342, 0.052),
        new T.Vector3(side * 0.144, 1.225, 0.068),
        new T.Vector3(side * 0.132, 1.115, 0.082)
      ],
      0.034,
      0.002,
      0.5,
      12,
      8
    );
    addPart(sideLock, { colorTop: COL.hairTop, colorBot: COL.hairBot, bone: 3 });
    // thin wispy strand peeling off each cheek lock
    const wisp = createHairLockGeo(
      [
        new T.Vector3(side * 0.118, 1.43, 0.05),
        new T.Vector3(side * 0.132, 1.33, 0.085),
        new T.Vector3(side * 0.124, 1.22, 0.094)
      ],
      0.014,
      0.0012,
      0.5,
      10,
      6
    );
    addPart(wisp, { colorTop: COL.hairTop, colorBot: COL.hairBot, bone: 3 });
  }

  // Lush, cohesive sculpted silky back-hair curtain cape (ZERO vertical spaghetti gaps!)
  // In Three.js CylinderGeometry, theta = PI is -Z (exact back of head!)
  const curtainGeo = new T.CylinderGeometry(0.152, 0.205, 0.5, 40, 10, false, Math.PI * 0.56, Math.PI * 0.88);
  {
    const cp = curtainGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      let x = cp.getX(i);
      let y = cp.getY(i); // +0.26 top .. -0.26 bottom
      let z = cp.getZ(i);
      const t = T.MathUtils.clamp((0.26 - y) / 0.52, 0, 1); // 0 top .. 1 hem
      const ang = Math.atan2(x, -z); // -1.3 .. +1.3 across back
      // Gentle natural silk hair-wave ripples + graceful U-shaped layered hem drop in center
      const wave = 1.0 + Math.sin(ang * 7.0) * 0.038 * t + Math.sin(t * Math.PI) * 0.04;
      const uHemDrop = Math.cos(ang * 1.15) * 0.075 * t + Math.pow(Math.abs(Math.sin(ang * 5.5)), 1.5) * 0.06 * t * t;
      // Soft backward cascade away from coat back
      const zBack = -0.025 - t * 0.055;
      cp.setXYZ(i, x * wave, y - uHemDrop, z * wave + zBack);
    }
    curtainGeo.computeVertexNormals();
  }
  curtainGeo.translate(0, 1.15, -0.02);
  addPart(curtainGeo, {
    colorTop: COL.hairMid,
    colorBot: COL.hairBot,
    weightFn: (_, py) => {
      const sway = T.MathUtils.smoothstep(1.36 - py, 0.02, 0.34);
      return { b0: 4, w0: sway, b1: 3, w1: 1 - sway };
    }
  });

  // 7 soft overlapping sculpted outer wavy hair locks layered over the silk curtain for rich 3D depth!
  const outerLockCount = 13;
  for (let i = 0; i < outerLockCount; i++) {
    const u = (i / (outerLockCount - 1)) * 2 - 1;
    const inner = i % 2 === 1; // alternate locks sit slightly deeper and shorter → layered, staggered tips
    const arch = Math.cos(u * Math.PI * 0.42);
    const xTop = u * 0.135;
    const xMid = u * 0.195;
    const xBot = u * 0.215;
    const zTop = -0.065 - arch * 0.090;
    const zMid = -0.125 - arch * 0.088;
    const zBot = -0.158 - arch * 0.076;
    const lenDrop = 0.46 + arch * 0.13 + (inner ? -0.05 : 0.03) + Math.sin(i * 2.3) * 0.02;
    const zIn = inner ? 0.012 : 0;

    const tress = createHairLockGeo(
      [
        new T.Vector3(xTop, 1.42, zTop + zIn),
        new T.Vector3(xMid * 0.94, 1.25, zMid + zIn),
        new T.Vector3(xMid + Math.sin(i * 1.7) * 0.008, 1.07, zMid - 0.024 + zIn),
        new T.Vector3(xBot + Math.sin(i * 2.9) * 0.014, 1.40 - lenDrop, zBot + zIn)
      ],
      inner ? 0.044 : 0.05,
      0.0025,
      0.36,
      14,
      8
    );
    addPart(tress, {
      colorTop: COL.hairTop,
      colorBot: COL.hairBot,
      weightFn: (_, py) => {
        const sway = T.MathUtils.smoothstep(1.36 - py, 0.02, 0.34);
        return { b0: 4, w0: sway, b1: 3, w1: 1 - sway };
      }
    });
  }

  // Signature Pastel-Pink Satin Headband + dainty side bow & pearl stud (nod to Memory 01!)
  const headband = new T.TorusGeometry(0.154, 0.017, 12, 48, Math.PI * 1.14);
  headband.rotateZ(-Math.PI * 0.07);
  headband.rotateX(0.18);
  headband.translate(0, 1.366, 0.025);
  addPart(headband, { colorTop: '#f3a4be', colorBot: COL.headband, bone: 3, aoStrength: 0.08, slot: 'headband' });

  // Cute ribbon bow perched on the upper-left side of her headband
  for (const bSide of [-1, 1]) {
    const loop = new T.ConeGeometry(0.032, 0.058, 14);
    loop.scale(1.0, 1.0, 0.48);
    loop.rotateZ(bSide * (Math.PI / 2) - 0.55);
    loop.rotateX(0.18);
    loop.translate(0.112 + bSide * 0.024, 1.476 - bSide * 0.014, 0.052);
    addPart(loop, { colorTop: '#fff0f6', colorBot: COL.bowCream, bone: 3, aoStrength: 0.06, slot: 'bow' });
  }
  const bowPearl = new T.SphereGeometry(0.016, 14, 10);
  bowPearl.translate(0.112, 1.476, 0.060);
  addPart(bowPearl, { color: COL.pearl, bone: 3, aoStrength: 0.02 });

  // ============================================================================
  // 8. MERGE INTO 1 SINGLE SKINNED MESH + 1 HAND-PAINTED FACE MESH (= 2 DRAWS TOTAL!)
  // ============================================================================
  const mergedBodyGeo = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());

  const bodyMat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.74,
    metalness: 0.04
  });
  applyCharacterSurfaceShader(bodyMat);

  const skinnedMesh = new T.SkinnedMesh(mergedBodyGeo, bodyMat);
  skinnedMesh.castShadow = true;
  skinnedMesh.receiveShadow = true;
  skinnedMesh.frustumCulled = false;

  skinnedMesh.add(rootBone);
  const skeleton = new T.Skeleton(bones);
  rootBone.updateMatrixWorld(true);
  skinnedMesh.bind(skeleton);
  player.add(skinnedMesh);

  // Sculpted refined stylized head mesh with crisp 1024×512 hand-painted face texture (child of headBone!)
  const headGeo = new T.SphereGeometry(0.135, 28, 22);
  {
    const hp = headGeo.attributes.position;
    for (let i = 0; i < hp.count; i++) {
      let x = hp.getX(i);
      let y = hp.getY(i);
      let z = hp.getZ(i);
      // Graceful anime/Albion jawline & soft chin taper on the lower face
      if (y < -0.02) {
        const chinT = T.MathUtils.clamp((-0.02 - y) / 0.12, 0, 1);
        x *= 1.0 - chinT * 0.28;
        z *= 1.0 - chinT * 0.12;
        if (z > 0.03) y -= chinT * 0.012;
      }
      hp.setXYZ(i, x * 0.97, y * 1.04, z * 0.98);
    }
    headGeo.computeVertexNormals();
  }
  const faceTex = buildCharacterFaceTexture('girl');
  const faceMat = new T.MeshStandardMaterial({
    map: faceTex,
    emissiveMap: faceTex,
    emissive: new T.Color('#ffffff'),
    emissiveIntensity: 0.12,
    roughness: 0.64,
    metalness: 0.0
  });
  const faceMesh = new T.Mesh(headGeo, faceMat);
  faceMesh.position.set(0, 0.148, 0.002); // world y = 1.20 + 0.148 = 1.348
  faceMesh.castShadow = true;
  faceMesh.receiveShadow = true;
  headBone.add(faceMesh);

  // ============================================================================
  // 9. EXPRESSIVE PROCEDURAL ANIMATION CONTROLLER (walk, idle, breathe, hair/scarf sway)
  // ============================================================================
  let walkPhase = 0;
  let smoothSpeed = 0;

  function updateAvatar(dt, time, speed, reducedMotion = false) {
    const targetNorm = T.MathUtils.clamp(speed / 3.4, 0, 1);
    smoothSpeed = T.MathUtils.lerp(smoothSpeed, targetNorm, 1 - Math.exp(-dt * 10));

    if (reducedMotion) {
      pelvisBone.position.y = 0.72;
      torsoBone.rotation.set(0, 0, 0);
      headBone.rotation.set(0, 0, 0);
      leftLegBone.rotation.set(0, 0, 0);
      rightLegBone.rotation.set(0, 0, 0);
      leftArmBone.rotation.set(0, 0, 0);
      rightArmBone.rotation.set(0, 0, 0);
      hairBackBone.rotation.set(0, 0, 0);
      scarfTailBone.rotation.set(0, 0, 0);
      skirtBone.rotation.set(0, 0, 0);
      return;
    }

    // Advance stride phase proportional to actual walking velocity
    walkPhase += dt * (2.6 + smoothSpeed * 7.8);
    const s = Math.sin(walkPhase);
    const c = Math.cos(walkPhase);
    const doubleStep = Math.abs(Math.sin(walkPhase));

    // 1. Pelvis natural walk bounce & gentle hip sway
    const idleBreath = Math.sin(time * 2.2) * 0.008;
    pelvisBone.position.y = 0.72 + doubleStep * 0.032 * smoothSpeed + idleBreath * (1 - smoothSpeed);
    pelvisBone.rotation.z = s * 0.045 * smoothSpeed;
    pelvisBone.rotation.y = s * 0.065 * smoothSpeed;

    // 2. Legs opposing stride swing
    const legAmp = 0.56 * smoothSpeed;
    leftLegBone.rotation.x = s * legAmp;
    rightLegBone.rotation.x = -s * legAmp;

    // 3. Arms counter-phase natural swing + relaxed idle sway
    const armAmp = 0.44 * smoothSpeed;
    leftArmBone.rotation.x = -s * armAmp + Math.sin(time * 1.6) * 0.03 * (1 - smoothSpeed);
    rightArmBone.rotation.x = s * armAmp - Math.sin(time * 1.6) * 0.03 * (1 - smoothSpeed);
    leftArmBone.rotation.z = 0.04 + smoothSpeed * 0.05;
    rightArmBone.rotation.z = -0.04 - smoothSpeed * 0.05;

    // 4. Torso gentle forward walk lean + counter-twist
    torsoBone.rotation.x = 0.08 * smoothSpeed + Math.sin(time * 2.2) * 0.018 * (1 - smoothSpeed);
    torsoBone.rotation.y = -s * 0.075 * smoothSpeed;

    // 5. Head keeps gaze level while walking + gentle curious idle look-around
    headBone.rotation.x = -0.04 * smoothSpeed + Math.sin(time * 1.5) * 0.03 * (1 - smoothSpeed);
    headBone.rotation.y = Math.sin(time * 0.75) * 0.12 * (1 - smoothSpeed);
    headBone.rotation.z = Math.cos(time * 0.9) * 0.035 * (1 - smoothSpeed);

    // 6. Flowing long back hair & cream scarf tail breeze + walk lag sway!
    const breeze = Math.sin(time * 2.3) * 0.045 + Math.cos(time * 1.4) * 0.025;
    hairBackBone.rotation.x = 0.05 + smoothSpeed * 0.24 + doubleStep * 0.08 * smoothSpeed + Math.abs(breeze) * 0.4;
    hairBackBone.rotation.z = breeze + c * 0.06 * smoothSpeed;

    scarfTailBone.rotation.x = 0.08 + smoothSpeed * 0.34 + doubleStep * 0.11 * smoothSpeed;
    scarfTailBone.rotation.z = breeze * 1.4 - s * 0.09 * smoothSpeed;

    // 7. Pleated skirt subtle flutter on each step
    skirtBone.rotation.x = -0.02 + smoothSpeed * 0.06 + c * 0.04 * smoothSpeed;
    skirtBone.rotation.z = -s * 0.04 * smoothSpeed;
  }

  // Instant zero-draw-call live wardrobe switcher (updates SkinnedMesh vertex colors in <0.5ms!)
  let currentWardrobe = loadSavedWardrobe();
  function applyWardrobe(outfitId = currentWardrobe.outfitId, headbandId = currentWardrobe.headbandId, persist = true) {
    const outfit = WARDROBE_OUTFITS.find((o) => o.id === outfitId) || WARDROBE_OUTFITS[0];
    const hb = WARDROBE_HEADBANDS.find((h) => h.id === headbandId) || WARDROBE_HEADBANDS[0];
    currentWardrobe = { outfitId: outfit.id, headbandId: hb.id };
    if (persist) {
      try {
        localStorage.setItem(WARDROBE_KEY, JSON.stringify(currentWardrobe));
      } catch {}
    }

    const colorAttr = mergedBodyGeo.attributes.color;
    const slotPalettes = {
      coat: [outfit.coatBot, outfit.coatTop],
      coatShadow: [outfit.coatShadow, outfit.coatShadow],
      fur: [outfit.furBot, outfit.furTop],
      scarf: [outfit.scarfBot, outfit.scarfTop],
      skirt: [outfit.skirtBot, outfit.skirtTop],
      belt: [outfit.belt, outfit.belt],
      boot: [outfit.bootBot, outfit.bootTop],
      headband: [hb.bandBot, hb.bandTop],
      bow: [hb.bowBot, hb.bowTop]
    };

    for (let s = 0; s < partColorSlots.length; s++) {
      const seg = partColorSlots[s];
      const pal = slotPalettes[seg.slot];
      if (!pal) continue;
      cBotTmp.set(pal[0]);
      cTopTmp.set(pal[1]);
      for (let i = 0; i < seg.count; i++) {
        tmpCol.lerpColors(cBotTmp, cTopTmp, seg.tYArr[i]);
        const sh = seg.shadeArr[i];
        colorAttr.setXYZ(
          seg.start + i,
          T.MathUtils.clamp(tmpCol.r * sh, 0, 1),
          T.MathUtils.clamp(tmpCol.g * sh, 0, 1),
          T.MathUtils.clamp(tmpCol.b * sh, 0, 1)
        );
      }
    }
    colorAttr.needsUpdate = true;
    return currentWardrobe;
  }
  applyWardrobe(currentWardrobe.outfitId, currentWardrobe.headbandId, false);

  return {
    player,
    body: skinnedMesh,
    wings: [],
    aura: null,
    starRing: null,
    updateAvatar,
    applyWardrobe,
    getWardrobe: () => ({ ...currentWardrobe })
  };
}
