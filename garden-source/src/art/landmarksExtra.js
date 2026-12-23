import * as T from 'three';
import { writeMemory } from './memoryText.js';

/**
 * Helper to draw/redraw the dynamic 3D canvas texture for the "48% Unlocked" Progress Board.
 */
export function drawProgressBoardCanvas(ctx, w, h, pct, lockedHit = false) {
  ctx.clearRect(0, 0, w, h);

  // Warm rustic cedar board backdrop with subtle wood grain
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#3a2920');
  bg.addColorStop(1, '#261a14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255, 224, 178, 0.10)';
  ctx.lineWidth = 2;
  for (let y = 18; y < h; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + Math.sin(y * 0.2) * 3);
    ctx.stroke();
  }

  // Painted ivory border frame
  ctx.strokeStyle = '#f2d09b';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  // Header
  ctx.fillStyle = '#f5d292';
  ctx.font = 'bold 26px "DM Sans", sans-serif';
  ctx.textAlign = 'center';
  writeMemory(ctx, '✦ UNLOCKING PROGRESS ✦', w * 0.5, 62);

  // Big percentage figure
  ctx.fillStyle = lockedHit ? '#ffb4c8' : '#fff8ec';
  ctx.font = 'bold 64px "DM Sans", sans-serif';
  writeMemory(ctx, `${pct.toFixed(1)}%`, w * 0.5, 142);

  // Progress Bar Track
  const barX = 48;
  const barY = 172;
  const barW = w - 96;
  const barH = 38;
  ctx.fillStyle = 'rgba(20, 14, 12, 0.72)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 19);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 210, 146, 0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Filled portion
  const fillW = Math.max(18, barW * Math.min(1, pct / 100));
  const fillGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  fillGrad.addColorStop(0, '#f48fb1');
  fillGrad.addColorStop(0.6, '#f6c086');
  fillGrad.addColorStop(1, '#ffe599');
  ctx.fillStyle = fillGrad;
  ctx.beginPath();
  ctx.roundRect(barX + 3, barY + 3, fillW - 6, barH - 6, 16);
  ctx.fill();

  // Footer caption
  ctx.fillStyle = lockedHit ? '#ffd6e2' : '#d8cab8';
  ctx.font = '600 21px "DM Sans", sans-serif';
  writeMemory(ctx, lockedHit ? '🔒 Capped at 48.0% for now!' : 'Tap board to unlock +0.5%', w * 0.5, 250);
}

/**
 * Helper to create a stylized glowing 3D hand silhouette (palm + 5 tapered fingers + wrist)
 */
function buildStylizedHand(scale, mat) {
  const hand = new T.Group();
  const palm = new T.Mesh(new T.BoxGeometry(0.24, 0.045, 0.26), mat);
  palm.position.set(0, 0, 0);
  hand.add(palm);

  const wrist = new T.Mesh(new T.CylinderGeometry(0.085, 0.095, 0.05, 10), mat);
  wrist.position.set(0, 0, 0.14);
  hand.add(wrist);

  // 4 fingers pointing -Z + thumb splayed slightly
  const fingers = [
    { x: -0.09, z: -0.20, len: 0.18, r: 0.022, rotY: 0.08 },  // pinky
    { x: -0.03, z: -0.23, len: 0.22, r: 0.024, rotY: 0.03 },  // ring
    { x: 0.03, z: -0.245, len: 0.24, r: 0.025, rotY: -0.02 }, // middle
    { x: 0.09, z: -0.22, len: 0.21, r: 0.024, rotY: -0.07 },  // index
    { x: 0.155, z: -0.05, len: 0.15, r: 0.026, rotY: -0.68 }   // thumb
  ];
  fingers.forEach((f) => {
    const seg = new T.Mesh(new T.CapsuleGeometry(f.r, Math.max(0.04, f.len - f.r * 2), 4, 8), mat);
    seg.rotation.x = Math.PI / 2;
    seg.rotation.z = f.rotY;
    seg.position.set(f.x, 0, f.z);
    hand.add(seg);
  });

  hand.scale.setScalar(scale);
  return hand;
}

/**
 * Builds the 7 new bespoke interactive Memory Landmarks (memory-14 through memory-20)
 * matching the warm Korean garden art direction, materials, and low draw-call discipline.
 */
export function buildExtraMemoryLandmark({ g, memory, lib, x, y, z, animated, addVirtualLight, fairyLights }) {
  const { materials } = lib;

  switch (memory.assetReference) {
    // ------------------------------------------------------------------------
    // 14. THE DEC 17 BENCH (Cozy Wooden Bench + Hidden ATM Card + Warm Lantern)
    // ------------------------------------------------------------------------
    case 'dec17-bench': {
      const benchGroup = new T.Group();
      benchGroup.rotation.y = 0.42;
      g.add(benchGroup);

      const ironMat = new T.MeshStandardMaterial({ color: '#2b2c32', roughness: 0.55, metalness: 0.45 });
      const cedarMat = materials.woodMat;
      const darkWood = materials.woodDarkMat;

      // Cast-iron side frames & legs
      for (const sx of [-0.82, 0.82]) {
        const legFront = new T.Mesh(new T.BoxGeometry(0.07, 0.46, 0.07), ironMat);
        legFront.position.set(sx, 0.23, 0.24);
        legFront.castShadow = true;
        benchGroup.add(legFront);

        const legBack = new T.Mesh(new T.BoxGeometry(0.07, 0.92, 0.07), ironMat);
        legBack.position.set(sx, 0.46, -0.24);
        legBack.rotation.x = -0.14;
        legBack.castShadow = true;
        benchGroup.add(legBack);

        const arm = new T.Mesh(new T.BoxGeometry(0.08, 0.06, 0.58), darkWood);
        arm.position.set(sx, 0.64, 0.0);
        benchGroup.add(arm);
      }

      // Cozy slatted cedar seat & gently reclined backrest
      for (let i = 0; i < 4; i++) {
        const slat = new T.Mesh(new T.BoxGeometry(1.88, 0.055, 0.11), cedarMat);
        slat.position.set(0, 0.46, -0.17 + i * 0.125);
        slat.castShadow = true;
        slat.receiveShadow = true;
        benchGroup.add(slat);
      }
      for (let i = 0; i < 3; i++) {
        const backSlat = new T.Mesh(new T.BoxGeometry(1.88, 0.10, 0.045), cedarMat);
        backSlat.position.set(0, 0.63 + i * 0.135, -0.25 - i * 0.02);
        backSlat.rotation.x = -0.15;
        backSlat.castShadow = true;
        benchGroup.add(backSlat);
      }

      // Stylized Bank / ATM Card tucked slightly peeking out underneath the front-right of the bench!
      const cardGroup = new T.Group();
      cardGroup.position.set(0.42, 0.055, 0.28);
      cardGroup.rotation.y = -0.35;
      benchGroup.add(cardGroup);

      const cardMat = new T.MeshStandardMaterial({
        color: '#2962c8',
        emissive: '#4d94ff',
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.35
      });
      const cardMesh = new T.Mesh(new T.BoxGeometry(0.24, 0.016, 0.155), cardMat);
      cardGroup.add(cardMesh);
      const chipMat = new T.MeshStandardMaterial({
        color: '#f7d372',
        emissive: '#ffcf5c',
        emissiveIntensity: 0.55,
        metalness: 0.72,
        roughness: 0.22
      });
      const chip = new T.Mesh(new T.BoxGeometry(0.05, 0.019, 0.042), chipMat);
      chip.position.set(-0.055, 0.002, 0.01);
      cardGroup.add(chip);
      const stripe = new T.Mesh(new T.BoxGeometry(0.22, 0.018, 0.026), new T.MeshStandardMaterial({ color: '#e2ecff', roughness: 0.3 }));
      stripe.position.set(0, 0.002, -0.042);
      cardGroup.add(stripe);

      // Gentle glowing highlight halo around the hidden card
      const cardHaloMat = new T.MeshBasicMaterial({
        color: '#ffe099',
        transparent: true,
        opacity: 0.38,
        depthWrite: false
      });
      const cardHalo = new T.Mesh(new T.RingGeometry(0.14, 0.24, 20), cardHaloMat);
      cardHalo.rotation.x = -Math.PI / 2;
      cardHalo.position.set(0, -0.02, 0);
      cardGroup.add(cardHalo);

      // Soft warm garden lantern resting right beside the left end of the bench
      const lanternBase = new T.Mesh(new T.CylinderGeometry(0.14, 0.18, 0.12, 8), materials.stoneDarkMat);
      lanternBase.position.set(-1.18, 0.08, 0.16);
      benchGroup.add(lanternBase);
      const lanternCoreMat = new T.MeshStandardMaterial({
        color: '#fff4d8',
        emissive: '#ffbe64',
        emissiveIntensity: 1.4,
        roughness: 0.24
      });
      const lanternCore = new T.Mesh(new T.CylinderGeometry(0.10, 0.10, 0.28, 8), lanternCoreMat);
      lanternCore.position.set(-1.18, 0.28, 0.16);
      benchGroup.add(lanternCore);
      const lanternCap = new T.Mesh(new T.ConeGeometry(0.19, 0.14, 6), materials.roofMat);
      lanternCap.position.set(-1.18, 0.48, 0.16);
      benchGroup.add(lanternCap);

      const benchLight = addVirtualLight(-0.8, 0.65, 0.3, '#ffd28e', 2.1, 6.8, 1.7);
      fairyLights.push({ x: x - 0.9, y: y + 0.55, z: z + 0.3, size: 0.42, phase: 0.8 });

      animated.dec17Bench = {
        cardGroup,
        cardMat,
        cardHalo,
        cardHaloMat,
        lanternCoreMat,
        light: benchLight,
        baseZ: 0.28,
        pulseTimer: 0
      };
      return true;
    }

    // ------------------------------------------------------------------------
    // 15. PIANO HANDS (Glowing Pedestal + Carved Piano Keys + Two Glowing Hands)
    // ------------------------------------------------------------------------
    case 'piano-hands': {
      const pedGroup = new T.Group();
      pedGroup.rotation.y = 0.28;
      g.add(pedGroup);

      // Carved stone & warm wood pedestal
      const stoneBase = new T.Mesh(new T.CylinderGeometry(0.56, 0.68, 0.26, 8), materials.stoneMat);
      stoneBase.position.y = 0.13;
      stoneBase.castShadow = true;
      stoneBase.receiveShadow = true;
      pedGroup.add(stoneBase);

      const column = new T.Mesh(new T.CylinderGeometry(0.34, 0.42, 0.72, 8), materials.woodDarkMat);
      column.position.y = 0.60;
      column.castShadow = true;
      pedGroup.add(column);

      const tabletop = new T.Mesh(new T.BoxGeometry(1.12, 0.10, 0.76), materials.woodMat);
      tabletop.position.y = 1.00;
      tabletop.castShadow = true;
      tabletop.receiveShadow = true;
      pedGroup.add(tabletop);

      // Two stylized, softly glowing floating hands + crisp matte black-and-white piano key strip inside handsPivot!
      const handsPivot = new T.Group();
      handsPivot.position.set(0, 1.06, 0.0);
      pedGroup.add(handsPivot);

      // Tiny carved piano-key strip (kept inside handsPivot so jet-black ebony keys never wash out in static color-bake!)
      const ivoryMat = new T.MeshStandardMaterial({ color: '#f7f1e6', roughness: 0.42 });
      const ebonyMat = new T.MeshStandardMaterial({ color: '#14141a', roughness: 0.88, metalness: 0.02 });
      for (let k = 0; k < 10; k++) {
        const kx = -0.405 + k * 0.09;
        const wk = new T.Mesh(new T.BoxGeometry(0.082, 0.026, 0.20), ivoryMat);
        wk.position.set(kx, 0.0, 0.20);
        handsPivot.add(wk);
        if (![2, 6, 9].includes(k)) {
          const bk = new T.Mesh(new T.BoxGeometry(0.048, 0.046, 0.125), ebonyMat);
          bk.position.set(kx + 0.045, 0.016, 0.155);
          handsPivot.add(bk);
        }
      }

      const bigHandMat = new T.MeshStandardMaterial({
        color: '#f0c482',
        emissive: '#d6903e',
        emissiveIntensity: 0.36,
        transparent: true,
        opacity: 0.90,
        roughness: 0.38
      });
      const smallHandMat = new T.MeshStandardMaterial({
        color: '#f6a8c6',
        emissive: '#d66896',
        emissiveIntensity: 0.42,
        transparent: true,
        opacity: 0.92,
        roughness: 0.36
      });

      const bigHand = buildStylizedHand(1.12, bigHandMat);
      bigHand.position.set(-0.20, 0.18, -0.06);
      handsPivot.add(bigHand);

      const smallHand = buildStylizedHand(0.84, smallHandMat);
      smallHand.position.set(0.22, 0.26, -0.04);
      handsPivot.add(smallHand);

      // Subtle floating musical-note / starlight sparkle motes
      const noteMat = new T.MeshBasicMaterial({ color: '#ffe8a8', transparent: true, opacity: 0.85 });
      const noteMotes = [];
      for (let i = 0; i < 6; i++) {
        const n = new T.Mesh(new T.OctahedronGeometry(0.036, 0), noteMat);
        const ang = (i / 6) * Math.PI * 2;
        const bx = Math.cos(ang) * 0.42;
        const bz = Math.sin(ang) * 0.28;
        const by = 1.38 + (i % 3) * 0.14;
        n.position.set(bx, by, bz);
        pedGroup.add(n);
        noteMotes.push({ mesh: n, bx, by, bz, phase: i * 1.1 });
      }

      const handLight = addVirtualLight(0, 1.55, 0.15, '#ffd4b8', 1.35, 5.8, 1.8);
      animated.pianoHands = {
        handsPivot,
        bigHand,
        smallHand,
        bigHandMat,
        smallHandMat,
        noteMotes,
        light: handLight,
        alignTimer: 0
      };
      return true;
    }

    // ------------------------------------------------------------------------
    // 16. THE 5:07 PURPLE BUS STOP (Rich Purple Shuttle Sign · 5:07 & JA-ELA)
    // ------------------------------------------------------------------------
    case 'purple-bus-stop': {
      const stopBase = new T.Mesh(new T.CylinderGeometry(0.42, 0.52, 0.18, 12), materials.stoneMat);
      stopBase.position.y = 0.09;
      stopBase.castShadow = true;
      stopBase.receiveShadow = true;
      g.add(stopBase);

      // Swaying pivot for playful bounce when clicked!
      const swayPivot = new T.Group();
      swayPivot.position.y = 0.16;
      g.add(swayPivot);

      const purpleMat = new T.MeshStandardMaterial({
        color: '#6e3ba6',
        emissive: '#3e1d68',
        emissiveIntensity: 0.28,
        roughness: 0.38,
        metalness: 0.25
      });
      const purpleTrimMat = new T.MeshStandardMaterial({
        color: '#c9a6ff',
        emissive: '#8f5ce6',
        emissiveIntensity: 0.35,
        roughness: 0.36
      });

      // Slender purple steel sign post
      const pole = new T.Mesh(new T.CylinderGeometry(0.055, 0.065, 2.58, 10), purpleMat);
      pole.position.y = 1.29;
      pole.castShadow = true;
      swayPivot.add(pole);

      // Decorative cozy purple finial & halo glow raised well clear of the "SHUTTLE STOP" badge!
      const topOrb = new T.Mesh(new T.SphereGeometry(0.095, 12, 10), purpleTrimMat);
      topOrb.position.y = 2.66;
      swayPivot.add(topOrb);

      const haloMat = new T.MeshBasicMaterial({
        color: '#c89bff',
        transparent: true,
        opacity: 0.34,
        depthWrite: false
      });
      const halo = new T.Mesh(new T.TorusGeometry(0.22, 0.018, 8, 24), haloMat);
      halo.position.y = 2.66;
      halo.rotation.x = Math.PI * 0.42;
      swayPivot.add(halo);

      // Crisp Canvas Signboard Plaque ("5:07" & "JA-ELA")
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 384;
      const ctx = canvas.getContext('2d');
      const grad = ctx.createLinearGradient(0, 0, 0, 384);
      grad.addColorStop(0, '#5a2e94');
      grad.addColorStop(1, '#371864');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 384);
      ctx.strokeStyle = '#e5ceff';
      ctx.lineWidth = 14;
      ctx.strokeRect(18, 18, 476, 348);

      // Bus badge pill
      ctx.fillStyle = '#e8d4ff';
      ctx.beginPath();
      ctx.roundRect(136, 44, 240, 44, 22);
      ctx.fill();
      ctx.fillStyle = '#3b1969';
      ctx.font = 'bold 24px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SHUTTLE STOP', 256, 74);

      // Big glowing 5:07
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 124px "DM Sans", sans-serif';
      writeMemory(ctx, '5:07', 256, 224);

      // JA-ELA destination bar
      ctx.fillStyle = '#f5d292';
      ctx.font = 'bold 54px "DM Sans", sans-serif';
      writeMemory(ctx, 'JA-ELA', 256, 306);

      const signTex = new T.CanvasTexture(canvas);
      signTex.colorSpace = T.SRGBColorSpace;
      const signFrontMat = new T.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: '#b584ff',
        emissiveIntensity: 0.42,
        roughness: 0.32
      });

      const plaqueFrame = new T.Mesh(new T.BoxGeometry(0.96, 0.72, 0.08), purpleMat);
      plaqueFrame.position.set(0.08, 1.88, 0);
      plaqueFrame.rotation.y = 0.65;
      plaqueFrame.castShadow = true;
      swayPivot.add(plaqueFrame);

      const plaqueFaceF = new T.Mesh(new T.PlaneGeometry(0.88, 0.64), signFrontMat);
      plaqueFaceF.position.set(0, 0, 0.044);
      plaqueFrame.add(plaqueFaceF);
      const plaqueFaceB = new T.Mesh(new T.PlaneGeometry(0.88, 0.64), signFrontMat);
      plaqueFaceB.position.set(0, 0, -0.044);
      plaqueFaceB.rotation.y = Math.PI;
      plaqueFrame.add(plaqueFaceB);

      // Cozy stylized mini waiting bench beside the sign (slatted cedar seat + 4 dark legs + purple side rails)
      const waitBench = new T.Group();
      waitBench.position.set(-0.68, 0.04, 0.32);
      waitBench.rotation.y = 0.58;
      g.add(waitBench);
      for (const lx of [-0.30, 0.30]) {
        for (const lz of [-0.13, 0.13]) {
          const bLeg = new T.Mesh(new T.CylinderGeometry(0.022, 0.025, 0.34, 6), purpleMat);
          bLeg.position.set(lx, 0.17, lz);
          waitBench.add(bLeg);
        }
      }
      for (let s = -1; s <= 1; s++) {
        const bSlat = new T.Mesh(new T.BoxGeometry(0.74, 0.036, 0.085), materials.woodMat);
        bSlat.position.set(0, 0.35, s * 0.105);
        bSlat.castShadow = true;
        waitBench.add(bSlat);
      }

      const busLight = addVirtualLight(0.1, 2.65, 0.1, '#c89bff', 1.35, 6.8, 1.7);
      fairyLights.push({ x: x + 0.1, y: y + 2.55, z: z + 0.1, size: 0.48, phase: 1.9 });

      animated.purpleBusStop = {
        swayPivot,
        halo,
        haloMat,
        light: busLight,
        swayTimer: 0
      };
      return true;
    }

    // ------------------------------------------------------------------------
    // 17. THE RED PANDA CORNER (Cute Procedural Red Panda Under Cherry Blossoms)
    // ------------------------------------------------------------------------
    case 'red-panda-corner': {
      // Soft mossy stone cushion pad under a low overarching cherry blossom tree framing the Red Panda!
      const cushion = new T.Mesh(new T.CylinderGeometry(0.76, 0.88, 0.12, 14), materials.stoneMat);
      cushion.position.y = 0.06;
      cushion.receiveShadow = true;
      g.add(cushion);

      // Graceful bonsai-scale weeping Cherry Blossom tree arching right behind & over the Red Panda!
      const trunkCurve = new T.CatmullRomCurve3([
        new T.Vector3(-0.78, 0.0, -0.72),
        new T.Vector3(-0.62, 1.05, -0.58),
        new T.Vector3(-0.22, 1.88, -0.26),
        new T.Vector3(0.28, 2.25, 0.12)
      ]);
      const miniTrunk = new T.Mesh(new T.TubeGeometry(trunkCurve, 12, 0.11, 7, false), materials.barkMat || materials.woodDarkMat);
      miniTrunk.castShadow = true;
      g.add(miniTrunk);
      const canopyMat1 = new T.MeshStandardMaterial({ color: '#f7bed4', roughness: 0.86 });
      const canopyMat2 = new T.MeshStandardMaterial({ color: '#fce0ec', roughness: 0.86 });
      const canopyClusters = [
        [-0.35, 1.98, -0.34, 0.72, canopyMat1],
        [0.18, 2.28, 0.06, 0.78, canopyMat2],
        [0.58, 2.02, 0.26, 0.58, canopyMat1],
        [-0.74, 1.72, -0.56, 0.54, canopyMat2],
        [-0.08, 2.46, -0.18, 0.62, canopyMat1]
      ];
      canopyClusters.forEach(([cx, cy, cz, cr, cmat]) => {
        const puff = new T.Mesh(new T.IcosahedronGeometry(cr, 1), cmat);
        puff.position.set(cx, cy, cz);
        puff.scale.set(1.18, 0.74, 1.12);
        puff.castShadow = true;
        g.add(puff);
      });

      const pandaRoot = new T.Group();
      pandaRoot.position.set(0, 0.12, 0);
      pandaRoot.rotation.y = 0.58;
      g.add(pandaRoot);

      const rustMat = new T.MeshStandardMaterial({ color: '#c84f22', roughness: 0.92, metalness: 0.0 });
      const rustLightMat = new T.MeshStandardMaterial({ color: '#dc6632', roughness: 0.92, metalness: 0.0 });
      const creamMat = new T.MeshStandardMaterial({ color: '#f5e8d6', roughness: 0.90, metalness: 0.0 });
      const darkFurMat = new T.MeshStandardMaterial({ color: '#2b1c18', roughness: 0.92, metalness: 0.0 });
      const eyeMat = new T.MeshStandardMaterial({ color: '#141114', roughness: 0.12, metalness: 0.25 });
      const shineMat = new T.MeshBasicMaterial({ color: '#ffffff' });

      const bodyGroup = new T.Group();
      pandaRoot.add(bodyGroup);

      // Plump seated torso
      const torso = new T.Mesh(new T.SphereGeometry(0.32, 16, 14), rustMat);
      torso.scale.set(0.98, 1.08, 0.92);
      torso.position.set(0, 0.30, 0);
      torso.castShadow = true;
      bodyGroup.add(torso);

      // Dark brown belly patch
      const belly = new T.Mesh(new T.SphereGeometry(0.24, 12, 10), darkFurMat);
      belly.scale.set(0.95, 0.95, 0.65);
      belly.position.set(0, 0.26, 0.14);
      bodyGroup.add(belly);

      // Cute dark brown paws (2 front sitting paws + 2 plump hind paws)
      for (const sx of [-1, 1]) {
        const hind = new T.Mesh(new T.SphereGeometry(0.11, 10, 8), darkFurMat);
        hind.scale.set(0.92, 0.65, 1.35);
        hind.position.set(sx * 0.21, 0.07, 0.18);
        bodyGroup.add(hind);

        const front = new T.Mesh(new T.CapsuleGeometry(0.068, 0.14, 4, 8), darkFurMat);
        front.position.set(sx * 0.17, 0.27, 0.22);
        front.rotation.x = 0.45;
        front.rotation.z = sx * -0.18;
        bodyGroup.add(front);
      }

      // Rounded Red Panda Head with iconic cream facial markings!
      const headGroup = new T.Group();
      headGroup.position.set(0, 0.66, 0.06);
      bodyGroup.add(headGroup);

      const head = new T.Mesh(new T.SphereGeometry(0.25, 16, 14), rustLightMat);
      head.scale.set(1.08, 0.94, 0.98);
      head.castShadow = true;
      headGroup.add(head);

      // Cream muzzle + cheeks + cute eyebrow dots
      const muzzle = new T.Mesh(new T.SphereGeometry(0.11, 12, 10), creamMat);
      muzzle.scale.set(1.15, 0.85, 0.95);
      muzzle.position.set(0, -0.05, 0.19);
      headGroup.add(muzzle);

      const nose = new T.Mesh(new T.SphereGeometry(0.036, 8, 8), eyeMat);
      nose.position.set(0, -0.025, 0.285);
      headGroup.add(nose);

      for (const sx of [-1, 1]) {
        // Cream cheek fluffs
        const cheek = new T.Mesh(new T.SphereGeometry(0.095, 10, 8), creamMat);
        cheek.scale.set(1.15, 0.82, 0.72);
        cheek.position.set(sx * 0.14, -0.06, 0.15);
        headGroup.add(cheek);

        // Cream eyebrow dot
        const brow = new T.Mesh(new T.SphereGeometry(0.038, 8, 8), creamMat);
        brow.position.set(sx * 0.085, 0.095, 0.21);
        headGroup.add(brow);

        // Glossy eyes + tiny white sparkle
        const eye = new T.Mesh(new T.SphereGeometry(0.036, 10, 8), eyeMat);
        eye.position.set(sx * 0.095, 0.025, 0.22);
        headGroup.add(eye);
        const catchLight = new T.Mesh(new T.SphereGeometry(0.013, 6, 6), shineMat);
        catchLight.position.set(sx * 0.088 + 0.01, 0.036, 0.248);
        headGroup.add(catchLight);

        // Fluffy triangular ears (rust outer + cream inner rim)
        const earOuter = new T.Mesh(new T.ConeGeometry(0.09, 0.16, 8), creamMat);
        earOuter.position.set(sx * 0.18, 0.19, -0.02);
        earOuter.rotation.z = sx * -0.42;
        headGroup.add(earOuter);
        const earBack = new T.Mesh(new T.ConeGeometry(0.068, 0.13, 8), rustMat);
        earBack.position.set(sx * 0.185, 0.185, -0.04);
        earBack.rotation.z = sx * -0.42;
        headGroup.add(earBack);
      }

      // Plush Multi-Ringed Fluffy Tail curled playfully out behind/beside!
      const tailPivot = new T.Group();
      tailPivot.position.set(0.04, 0.16, -0.22);
      pandaRoot.add(tailPivot);

      const tailSegs = 6;
      for (let i = 0; i < tailSegs; i++) {
        const u = i / (tailSegs - 1);
        const r = 0.095 + Math.sin(u * Math.PI) * 0.045;
        const mat = i === tailSegs - 1 ? darkFurMat : i % 2 === 0 ? rustLightMat : creamMat;
        const seg = new T.Mesh(new T.SphereGeometry(r, 10, 8), mat);
        seg.position.set(Math.sin(u * 1.45) * 0.24, 0.02 + u * 0.06, -u * 0.44);
        seg.scale.set(1.05, 0.92, 1.15);
        seg.castShadow = true;
        tailPivot.add(seg);
      }

      // Burst sparkles/blossom petals triggered when clicked!
      const burstPetals = [];
      const petalMat = new T.MeshBasicMaterial({ color: '#ffb8d4', side: T.DoubleSide, transparent: true, opacity: 0.0 });
      const petalGeo = new T.CircleGeometry(0.065, 5);
      for (let i = 0; i < 12; i++) {
        const pm = new T.Mesh(petalGeo, petalMat.clone());
        pm.position.set(0, 0.55, 0);
        g.add(pm);
        const ang = (i / 12) * Math.PI * 2;
        burstPetals.push({
          mesh: pm,
          vx: Math.cos(ang) * (0.9 + (i % 3) * 0.35),
          vy: 1.4 + (i % 4) * 0.32,
          vz: Math.sin(ang) * (0.9 + (i % 3) * 0.35)
        });
      }

      addVirtualLight(0, 1.45, -0.55, '#ffd4b8', 0.85, 5.2, 1.9);
      animated.redPanda = {
        pandaRoot,
        bodyGroup,
        headGroup,
        tailPivot,
        burstPetals,
        bounceTimer: 0
      };
      return true;
    }

    // ------------------------------------------------------------------------
    // 18. THE "48% UNLOCKED" PROGRESS BOARD (Rustic Wooden Signboard + Live Canvas)
    // ------------------------------------------------------------------------
    case 'progress-board-48': {
      const boardGroup = new T.Group();
      boardGroup.rotation.y = 0.08;
      g.add(boardGroup);

      // Twin cedar posts + charming mini shingle overhang roof
      for (const sx of [-0.72, 0.72]) {
        const post = new T.Mesh(new T.CylinderGeometry(0.065, 0.078, 1.98, 8), materials.woodDarkMat);
        post.position.set(sx, 0.99, 0);
        post.castShadow = true;
        boardGroup.add(post);

        const baseStone = new T.Mesh(new T.CylinderGeometry(0.13, 0.17, 0.16, 8), materials.stoneDarkMat);
        baseStone.position.set(sx, 0.08, 0);
        boardGroup.add(baseStone);
      }

      const roof = new T.Mesh(new T.BoxGeometry(1.92, 0.10, 0.56), materials.roofMat);
      roof.position.set(0, 1.98, 0);
      roof.rotation.x = 0.08;
      roof.castShadow = true;
      boardGroup.add(roof);

      // Wooden frame backing
      const boardFrame = new T.Mesh(new T.BoxGeometry(1.58, 0.98, 0.09), materials.woodMat);
      boardFrame.position.set(0, 1.32, 0);
      boardFrame.castShadow = true;
      boardGroup.add(boardFrame);

      // Dynamic Canvas Texture (redraws live as player clicks Unlock +0.5%!)
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 300;
      const ctx = canvas.getContext('2d');
      drawProgressBoardCanvas(ctx, 512, 300, 45.0, false);
      const tex = new T.CanvasTexture(canvas);
      tex.colorSpace = T.SRGBColorSpace;
      const boardFaceMat = new T.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: '#ffe6c4',
        emissiveIntensity: 0.25,
        roughness: 0.45
      });

      const faceF = new T.Mesh(new T.PlaneGeometry(1.46, 0.86), boardFaceMat);
      faceF.position.set(0, 1.32, 0.052);
      boardGroup.add(faceF);
      const faceB = new T.Mesh(new T.PlaneGeometry(1.46, 0.86), boardFaceMat);
      faceB.position.set(0, 1.32, -0.052);
      faceB.rotation.y = Math.PI;
      boardGroup.add(faceB);

      addVirtualLight(0, 1.6, 0.55, '#ffe0b5', 2.0, 6.2, 1.7);
      animated.progressBoard = {
        boardGroup,
        faceF,
        faceB,
        canvas,
        ctx,
        tex,
        pct: 45.0,
        lockedHit: false,
        shakeTimer: 0,
        redraw(pct, lockedHit = false) {
          this.pct = pct;
          this.lockedHit = lockedHit;
          drawProgressBoardCanvas(this.ctx, 512, 300, pct, lockedHit);
          this.tex.needsUpdate = true;
        }
      };
      return true;
    }

    // ------------------------------------------------------------------------
    // 19. DECEMBER 10 · THE LATE SHUTTLE WALK (Twilight Bench + Glowing Pocket-Watch Clock + Starlight Lantern)
    // ------------------------------------------------------------------------
    case 'dec10-shuttle-walk': {
      const walkGroup = new T.Group();
      walkGroup.rotation.y = -0.34;
      g.add(walkGroup);

      // Cozy two-seater cedar bench silhouette on dark wrought legs (echoing sitting side-by-side before the walk!)
      const ironMat = new T.MeshStandardMaterial({ color: '#2a2b32', roughness: 0.58, metalness: 0.42 });
      for (const sx of [-0.62, 0.62]) {
        const legF = new T.Mesh(new T.BoxGeometry(0.06, 0.42, 0.06), ironMat);
        legF.position.set(sx, 0.21, 0.20);
        walkGroup.add(legF);
        const legB = new T.Mesh(new T.BoxGeometry(0.06, 0.80, 0.06), ironMat);
        legB.position.set(sx, 0.40, -0.20);
        legB.rotation.x = -0.14;
        walkGroup.add(legB);
      }
      for (let i = 0; i < 3; i++) {
        const seat = new T.Mesh(new T.BoxGeometry(1.42, 0.05, 0.11), materials.woodMat);
        seat.position.set(0, 0.43, -0.12 + i * 0.12);
        seat.castShadow = true;
        walkGroup.add(seat);
      }
      for (let i = 0; i < 2; i++) {
        const back = new T.Mesh(new T.BoxGeometry(1.42, 0.10, 0.045), materials.woodMat);
        back.position.set(0, 0.60 + i * 0.13, -0.22 - i * 0.02);
        back.rotation.x = -0.14;
        back.castShadow = true;
        walkGroup.add(back);
      }

      // Evening Twilight Lamppost beside the bench carrying a crisp "DEC 10 · EXTRA TIME" plaque & glowing golden pocket-watch clock!
      const post = new T.Mesh(new T.CylinderGeometry(0.048, 0.062, 2.05, 10), ironMat);
      post.position.set(0.95, 1.02, -0.12);
      post.castShadow = true;
      walkGroup.add(post);

      const arm = new T.Mesh(new T.TorusGeometry(0.24, 0.024, 8, 16, Math.PI), ironMat);
      arm.position.set(0.71, 2.02, -0.12);
      walkGroup.add(arm);

      // Hanging Golden Starlight Clock (representing the late shuttle & extra minutes!)
      const clockPivot = new T.Group();
      clockPivot.position.set(0.47, 1.82, -0.12);
      walkGroup.add(clockPivot);

      const goldRimMat = new T.MeshStandardMaterial({
        color: '#dfba62',
        emissive: '#8a621c',
        emissiveIntensity: 0.16,
        metalness: 0.55,
        roughness: 0.38
      });
      const clockRim = new T.Mesh(new T.TorusGeometry(0.24, 0.032, 10, 24), goldRimMat);
      clockPivot.add(clockRim);

      // High-contrast twilight midnight-indigo pocket-watch dial so "DEC 10 · EXTRA TIME" & golden hands never bloom out!
      const dialCanvas = document.createElement('canvas');
      dialCanvas.width = 256;
      dialCanvas.height = 256;
      const dctx = dialCanvas.getContext('2d');
      dctx.fillStyle = '#1c223c';
      dctx.beginPath();
      dctx.arc(128, 128, 122, 0, Math.PI * 2);
      dctx.fill();
      dctx.strokeStyle = '#f2cf84';
      dctx.lineWidth = 8;
      dctx.stroke();
      for (let h = 0; h < 12; h++) {
        const a = (h / 12) * Math.PI * 2;
        dctx.beginPath();
        dctx.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92);
        dctx.lineTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110);
        dctx.strokeStyle = h % 3 === 0 ? '#ffe49e' : '#a8b8dc';
        dctx.lineWidth = h % 3 === 0 ? 6 : 3;
        dctx.stroke();
      }
      dctx.fillStyle = '#ffe6a8';
      dctx.font = 'bold 30px "DM Sans", sans-serif';
      dctx.textAlign = 'center';
      writeMemory(dctx, 'DEC 10', 128, 88);
      dctx.fillStyle = '#d4e2ff';
      dctx.font = 'bold 21px "DM Sans", sans-serif';
      writeMemory(dctx, 'EXTRA TIME', 128, 192);
      // Golden clock hands paused gently around 5:15
      dctx.strokeStyle = '#ffd978';
      dctx.lineCap = 'round';
      dctx.lineWidth = 8;
      dctx.beginPath();
      dctx.moveTo(128, 128);
      dctx.lineTo(158, 166);
      dctx.stroke();
      dctx.strokeStyle = '#ffffff';
      dctx.lineWidth = 5;
      dctx.beginPath();
      dctx.moveTo(128, 128);
      dctx.lineTo(194, 128);
      dctx.stroke();

      const dialTex = new T.CanvasTexture(dialCanvas);
      dialTex.colorSpace = T.SRGBColorSpace;
      const dialMat = new T.MeshStandardMaterial({
        map: dialTex,
        emissiveMap: dialTex,
        emissive: '#ffffff',
        emissiveIntensity: 0.14,
        roughness: 0.68
      });
      const dialF = new T.Mesh(new T.CircleGeometry(0.22, 24), dialMat);
      dialF.position.z = 0.022;
      clockPivot.add(dialF);
      const dialB = new T.Mesh(new T.CircleGeometry(0.22, 24), dialMat);
      dialB.position.z = -0.022;
      dialB.rotation.y = Math.PI;
      clockPivot.add(dialB);

      // Orbiting twilight starlight motes around the lamppost
      const starMotes = [];
      const starColors = ['#ffe9a8', '#ffd4e6', '#d6eaff', '#e8d4ff'];
      for (let i = 0; i < 6; i++) {
        const sm = new T.Mesh(
          new T.OctahedronGeometry(0.036, 0),
          new T.MeshBasicMaterial({ color: starColors[i % starColors.length], transparent: true, opacity: 0.82 })
        );
        walkGroup.add(sm);
        starMotes.push({
          mesh: sm,
          ang: (i / 6) * Math.PI * 2,
          rad: 0.45 + (i % 2) * 0.14,
          baseY: 1.42 + (i % 3) * 0.20
        });
      }

      const walkLight = addVirtualLight(0.95, 1.55, 0.35, '#ffd99e', 0.95, 6.0, 1.8);
      fairyLights.push({ x: x + 0.85, y: y + 2.28, z: z - 0.1, size: 0.34, phase: 2.2 });

      animated.dec10Walk = {
        clockPivot,
        goldRimMat,
        starMotes,
        light: walkLight,
        pulseTimer: 0
      };
      return true;
    }

    default:
      return false;
  }
}
