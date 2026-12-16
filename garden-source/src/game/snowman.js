// ============================================================================
// BUILD A SNOWMAN (Winter Festival) — roll snowballs from the snow drifts, push them to the
// building spot and stack three. Then dress him together: hat, scarf and face are shared, so
// each of you sees the other's changes live. Finished, he waves whenever someone walks up.
// ============================================================================
import * as T from 'three';
import { cataclysmUniforms } from '../art/materials.js';

const TARGET_R = [0.62, 0.46, 0.32]; // base, body, head
const HATS = ['None', 'Top hat', 'Gat', 'Beanie'];
const SCARVES = ['#c8323d', '#2f8a57', '#3b6fcf', '#d9a63a', '#e27aa6'];
const FACES = ['Smile', 'Surprised', 'Sleepy'];

export function createSnowman({ scene, fx, net, player, getPartner, getPartnerName, findFree, getWalkable, progress, toast, banner, chime, year, onRefreshHud }) {
  const KEY = `hir_snowman_${year}`;
  const st = { parts: 0, hat: 1, scarf: 0, face: 0, ts: 0 };
  try {
    Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch {
    // fresh snow
  }
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
    } catch {
      // storage unavailable
    }
  };

  const site = findFree(23.4, 4.6, 1.1);
  const siteY = getWalkable(site.x, site.z);
  const drifts = [findFree(site.x + 4.2, site.z + 1.8, 0.9), findFree(site.x - 1.2, site.z - 4.4, 0.9)];
  const colliders = [{ x: site.x, z: site.z, r: 0.55 }];

  const snowMat = new T.MeshStandardMaterial({ color: '#f3f7fb', roughness: 0.92 });
  const coalMat = new T.MeshStandardMaterial({ color: '#22201f', roughness: 0.8 });
  const carrotMat = new T.MeshStandardMaterial({ color: '#f08a2c', roughness: 0.7 });
  const stickMat = new T.MeshStandardMaterial({ color: '#5a4030', roughness: 0.9 });
  const hatMat = new T.MeshStandardMaterial({ color: '#1d1c22', roughness: 0.6 });
  const beanieMat = new T.MeshStandardMaterial({ color: '#c8323d', roughness: 0.85 });
  const scarfMat = new T.MeshStandardMaterial({ color: SCARVES[0], roughness: 0.85 });
  const ballGeo = new T.IcosahedronGeometry(1, 2);

  // drifts (where snowballs start) + building ring
  const moundGeo = new T.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const driftMeshes = [];
  drifts.forEach((d, i) => {
    const y = getWalkable(d.x, d.z);
    for (let k = 0; k < 3; k++) {
      const m = new T.Mesh(moundGeo, snowMat);
      m.position.set(d.x + Math.cos(k * 2.1 + i) * 0.45, y, d.z + Math.sin(k * 2.1 + i) * 0.45);
      const sx = 0.75 - k * 0.12;
      const sy = 0.32 - k * 0.05;
      const sz = 0.6 - k * 0.08;
      m.scale.set(sx, sy, sz);
      m.userData._origScale = [sx, sy, sz];
      m.rotation.y = k + i;
      m.receiveShadow = true;
      scene.add(m);
      driftMeshes.push(m);
    }
  });
  const snowOrigCol = new T.Color('#f3f7fb');
  const snowCharCol = new T.Color('#181214');
  const coalRedEmissive = new T.Color('#ff1006');
  const coalZeroEmissive = new T.Color('#000000');
  const ringMarkMat = new T.MeshBasicMaterial({ color: '#cfe9ff', transparent: true, opacity: 0.5, depthWrite: false });
  const ringMark = new T.Mesh(new T.RingGeometry(0.78, 0.9, 32), ringMarkMat);
  ringMark.rotation.x = -Math.PI / 2;
  ringMark.position.set(site.x, siteY + 0.03, site.z);
  ringMark.layers.set(1);
  scene.add(ringMark);

  // Creepy melted blackened snowman ash corpse with glowing blood-red coal eyes (only visible during Cataclysm!)
  const ashCorpse = new T.Group();
  ashCorpse.position.set(site.x, siteY, site.z);
  ashCorpse.rotation.y = Math.atan2(-5.2 - site.x, 16.6 - site.z);
  ashCorpse.visible = false;
  const ashMat = new T.MeshStandardMaterial({ color: '#140f12', roughness: 0.96 });
  const redCoalEyeMat = new T.MeshStandardMaterial({
    color: '#1a0202',
    emissive: new T.Color('#ff1408'),
    emissiveIntensity: 3.4,
    roughness: 0.4
  });
  const puddle = new T.Mesh(new T.CylinderGeometry(1.18, 1.35, 0.14, 14), ashMat);
  puddle.position.y = 0.06;
  ashCorpse.add(puddle);
  const slumpedHead = new T.Mesh(ballGeo, ashMat);
  slumpedHead.scale.set(0.46, 0.30, 0.44);
  slumpedHead.position.set(0, 0.24, 0.08);
  ashCorpse.add(slumpedHead);
  for (const s of [-1, 1]) {
    const cEye = new T.Mesh(new T.SphereGeometry(0.068, 8, 6), redCoalEyeMat);
    cEye.position.set(s * 0.16, 0.34, 0.44);
    ashCorpse.add(cEye);
  }
  const deadArm = new T.Mesh(new T.CylinderGeometry(0.025, 0.036, 0.95, 6), stickMat);
  deadArm.position.set(0.55, 0.28, -0.05);
  deadArm.rotation.z = -1.12;
  deadArm.rotation.x = 0.25;
  ashCorpse.add(deadArm);
  scene.add(ashCorpse);

  // the snowman (all parts & accessories built once, toggled by state)
  const man = new T.Group();
  man.position.set(site.x, siteY, site.z);
  man.rotation.y = Math.atan2(-5.2 - site.x, 16.6 - site.z); // faces the garden entrance
  scene.add(man);
  const yBase = TARGET_R[0] * 0.92;
  const yBody = yBase + TARGET_R[0] * 0.78 + TARGET_R[1] * 0.72;
  const yHead = yBody + TARGET_R[1] * 0.74 + TARGET_R[2] * 0.72;
  const balls = [
    [TARGET_R[0], yBase],
    [TARGET_R[1], yBody],
    [TARGET_R[2], yHead]
  ].map(([r, y]) => {
    const m = new T.Mesh(ballGeo, snowMat);
    m.scale.set(r, r * 0.94, r);
    m.position.y = y;
    m.castShadow = true;
    man.add(m);
    return m;
  });
  const headGroup = new T.Group();
  headGroup.position.y = yHead;
  man.add(headGroup);
  const R = TARGET_R[2];
  const dotGeo = new T.SphereGeometry(0.032, 6, 5);
  const onFace = (ax, ay, geo = dotGeo, mat = coalMat) => {
    const m = new T.Mesh(geo, mat);
    m.position.set(Math.sin(ax) * Math.cos(ay) * R, Math.sin(ay) * R, Math.cos(ax) * Math.cos(ay) * R);
    return m;
  };
  const nose = new T.Mesh(new T.ConeGeometry(0.04, 0.2, 7), carrotMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.0, R + 0.08);
  headGroup.add(nose);
  const faces = FACES.map((_, fi) => {
    const g = new T.Group();
    if (fi === 2) {
      // sleepy: flat closed eyes
      for (const s of [-1, 1]) {
        const e = onFace(s * 0.36, 0.3, new T.BoxGeometry(0.09, 0.016, 0.02));
        e.lookAt(0, 0, 0);
        g.add(e);
      }
    } else {
      for (const s of [-1, 1]) {
        const e = onFace(s * 0.36, 0.32);
        if (fi === 1) e.scale.setScalar(1.45);
        g.add(e);
      }
    }
    if (fi === 1) {
      const o = onFace(0, -0.42, new T.TorusGeometry(0.04, 0.014, 5, 10));
      o.lookAt(0, 0, 0);
      g.add(o);
    } else {
      for (let k = -2; k <= 2; k++) g.add(onFace(k * 0.17, -0.34 - (fi === 0 ? (2 - Math.abs(k)) * 0.07 : 0), new T.SphereGeometry(0.022, 5, 4)));
    }
    headGroup.add(g);
    return g;
  });
  // hats
  const topHat = new T.Group();
  const brim = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.03, 16), hatMat);
  const crown = new T.Mesh(new T.CylinderGeometry(0.19, 0.2, 0.3, 14), hatMat);
  crown.position.y = 0.16;
  const band = new T.Mesh(new T.CylinderGeometry(0.205, 0.205, 0.06, 14), beanieMat);
  band.position.y = 0.05;
  topHat.add(brim, crown, band);
  const gat = new T.Group();
  const gatBrim = new T.Mesh(new T.CylinderGeometry(0.46, 0.46, 0.014, 22), new T.MeshStandardMaterial({ color: '#17161b', roughness: 0.5, transparent: true, opacity: 0.86 }));
  const gatTop = new T.Mesh(new T.CylinderGeometry(0.13, 0.17, 0.2, 12), hatMat);
  gatTop.position.y = 0.1;
  gat.add(gatBrim, gatTop);
  const beanie = new T.Group();
  const dome = new T.Mesh(new T.SphereGeometry(0.27, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), beanieMat);
  const pom = new T.Mesh(new T.SphereGeometry(0.07, 8, 6), snowMat);
  pom.position.y = 0.29;
  beanie.add(dome, pom);
  beanie.position.y = -0.08;
  const hats = [null, topHat, gat, beanie];
  hats.forEach((h) => {
    if (!h) return;
    h.position.y += R * 0.86;
    h.rotation.z = 0.08;
    headGroup.add(h);
  });
  // scarf + arms
  const scarf = new T.Group();
  const wrap = new T.Mesh(new T.TorusGeometry(0.27, 0.07, 7, 16), scarfMat);
  wrap.rotation.x = Math.PI / 2;
  const tail = new T.Mesh(new T.BoxGeometry(0.12, 0.34, 0.05), scarfMat);
  tail.position.set(0.14, -0.18, 0.24);
  tail.rotation.z = 0.2;
  scarf.add(wrap, tail);
  scarf.position.y = yHead - R * 0.82;
  man.add(scarf);
  const armGeo = new T.CylinderGeometry(0.018, 0.026, 0.62, 5);
  armGeo.translate(0, 0.31, 0);
  const arms = [-1, 1].map((s) => {
    const pivot = new T.Group();
    pivot.position.set(s * TARGET_R[1] * 0.8, yBody + 0.08, 0);
    pivot.rotation.z = -s * 1.05;
    const a = new T.Mesh(armGeo, stickMat);
    pivot.add(a);
    const twig = new T.Mesh(new T.CylinderGeometry(0.01, 0.014, 0.16, 4), stickMat);
    twig.position.set(0.04, 0.5, 0);
    twig.rotation.z = -0.7;
    pivot.add(twig);
    man.add(pivot);
    return pivot;
  });
  const buttons = [0.16, -0.06].map((dy) => {
    const b = new T.Mesh(dotGeo, coalMat);
    b.position.set(0, yBody + dy, TARGET_R[1] * 0.93 * Math.cos(dy * 1.6));
    man.add(b);
    return b;
  });
  man.traverse((o) => o.layers.set(1));

  function refresh() {
    balls.forEach((b, i) => (b.visible = st.parts > i));
    const done = st.parts >= 3;
    headGroup.visible = done;
    scarf.visible = done;
    arms.forEach((a) => (a.visible = st.parts >= 2));
    buttons.forEach((b) => (b.visible = st.parts >= 2));
    faces.forEach((f, i) => (f.visible = i === st.face));
    hats.forEach((h, i) => h && (h.visible = i === st.hat));
    scarfMat.color.set(SCARVES[st.scarf % SCARVES.length]);
    ringMark.visible = !done;
  }
  refresh();

  // ---------------------------------------------------------------- rolling snowballs
  function makeBall() {
    const m = new T.Mesh(ballGeo, snowMat);
    m.visible = false;
    m.castShadow = true;
    m.layers.set(1);
    scene.add(m);
    return m;
  }
  const myBall = makeBall();
  const theirBall = makeBall();
  let rolling = false;
  let ballR = 0;
  let theirR = 0;
  let lastX = 0;
  let lastZ = 0;
  let sendTimer = 0;
  let celebrated = st.parts >= 3;
  let waveT = 0;
  let wasNear = false;

  // ---------------------------------------------------------------- dress-up panel
  const panel = document.createElement('div');
  panel.hidden = true;
  panel.style.cssText =
    'position:fixed;left:50%;bottom:118px;transform:translateX(-50%);z-index:46;display:flex;gap:8px;padding:10px 12px;border-radius:14px;border:1px solid rgba(242,229,201,.28);background:rgba(22,26,36,.9);backdrop-filter:blur(12px);box-shadow:0 14px 34px rgba(8,12,20,.5)';
  panel.innerHTML =
    '<button class="adv-btn ghost" data-k="hat" type="button"></button><button class="adv-btn ghost" data-k="scarf" type="button"></button><button class="adv-btn ghost" data-k="face" type="button"></button><button class="adv-btn" data-k="done" type="button">Done</button>';
  document.body.appendChild(panel);
  const labelPanel = () => {
    panel.querySelector('[data-k="hat"]').textContent = `🎩 Hat: ${HATS[st.hat]}`;
    panel.querySelector('[data-k="scarf"]').innerHTML = `🧣 Scarf <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${SCARVES[st.scarf]};vertical-align:middle"></span>`;
    panel.querySelector('[data-k="face"]').textContent = `🙂 Face: ${FACES[st.face]}`;
  };
  panel.addEventListener('click', (e) => {
    const k = e.target.closest('button')?.dataset.k;
    if (!k) return;
    if (k === 'done') {
      panel.hidden = true;
      return;
    }
    if (k === 'hat') st.hat = (st.hat + 1) % HATS.length;
    if (k === 'scarf') st.scarf = (st.scarf + 1) % SCARVES.length;
    if (k === 'face') st.face = (st.face + 1) % FACES.length;
    st.ts = Date.now();
    save();
    refresh();
    labelPanel();
    share();
    chime?.([880]);
    fx.burst(site.x, siteY + yHead, site.z, { count: 10, colors: ['#ffffff', '#cfe9ff'], speed: 1, up: 1, life: 0.6, size: 0.12 });
  });

  function share() {
    net?.sendShared?.('snowman', { parts: st.parts, hat: st.hat, scarf: st.scarf, face: st.face, ts: st.ts });
    onRefreshHud?.();
  }
  function applyShared(v) {
    if (!v || typeof v.parts !== 'number') return;
    const hadMore = st.parts > v.parts;
    st.parts = Math.max(st.parts, Math.min(3, v.parts | 0));
    if ((v.ts || 0) >= (st.ts || 0)) {
      st.hat = Math.abs(v.hat | 0) % HATS.length;
      st.scarf = Math.abs(v.scarf | 0) % SCARVES.length;
      st.face = Math.abs(v.face | 0) % FACES.length;
      st.ts = v.ts || 0;
    }
    save();
    refresh();
    if (!panel.hidden) labelPanel();
    finishIfDone(false);
    if (hadMore) share();
    onRefreshHud?.();
  }
  function finishIfDone(local) {
    if (celebrated || st.parts < 3) return;
    celebrated = true;
    banner?.('⛄ SNOWMAN BUILT ⛄', 'Now dress him up together — press E beside him');
    chime?.([523.25, 659.25, 783.99, 1046.5]);
    fx.ring(site.x, siteY + 0.3, site.z, 1.8, { colors: ['#ffffff', '#cfe9ff', '#ffd27a'], count: 90 });
    if (local) progress.addXp(40, 'Snowman');
    waveT = 2.4;
  }

  const dist = (x, z, o) => Math.hypot(x - o.x, z - o.z);
  function prompt(px, pz) {
    if (cataclysmUniforms.uCataclysm.value > 0.2) return null;
    if (rolling) {
      const need = TARGET_R[Math.min(2, st.parts)];
      if (st.parts >= 3) return null;
      if (dist(px, pz, site) < 2.0) return ballR >= need * 0.85 ? '⛄ Stack your snowball' : '⛄ Too small — roll it around some more';
      return ballR >= need * 0.85 ? '⛄ Big enough! Push it to the glowing ring' : `⛄ Rolling… ${Math.round(Math.min(1, ballR / need) * 100)}% — keep walking`;
    }
    if (st.parts < 3 && drifts.some((d) => dist(px, pz, d) < 1.7)) return `⛄ Roll a snowball (${st.parts}/3 stacked)`;
    if (dist(px, pz, site) < 2.2) return st.parts >= 3 ? '⛄ Dress the snowman' : `⛄ Snowman spot — bring ${3 - st.parts} more snowball${3 - st.parts > 1 ? 's' : ''} from the drifts`;
    return null;
  }
  function interact(px, pz) {
    if (cataclysmUniforms.uCataclysm.value > 0.2) return false;
    if (rolling) {
      if (dist(px, pz, site) >= 2.0) return false;
      const need = TARGET_R[Math.min(2, st.parts)];
      if (ballR < need * 0.85) {
        toast?.('⛄ That one is too small — roll it further first', 2400);
        return true;
      }
      rolling = false;
      myBall.visible = false;
      net.sendEvent('snowRoll', { r: 0 });
      st.parts = Math.min(3, st.parts + 1);
      st.ts = st.ts || Date.now();
      save();
      refresh();
      fx.burst(site.x, siteY + 0.8, site.z, { count: 40, colors: ['#ffffff', '#e4f1ff'], speed: 2, up: 2, life: 0.9, size: 0.18 });
      chime?.([392, 523.25]);
      progress.addXp(10, 'Snowball');
      if (st.parts < 3) toast?.(`⛄ Stacked! ${3 - st.parts} more to go`, 2600);
      share();
      finishIfDone(true);
      return true;
    }
    if (st.parts < 3 && drifts.some((d) => dist(px, pz, d) < 1.7)) {
      rolling = true;
      ballR = 0.16;
      lastX = px;
      lastZ = pz;
      chime?.([329.63]);
      toast?.('⛄ Walk around to roll it bigger, then push it to the glowing ring', 3200);
      return true;
    }
    if (dist(px, pz, site) < 2.2 && st.parts >= 3) {
      labelPanel();
      panel.hidden = !panel.hidden;
      return true;
    }
    return false;
  }
  function handleNetEvent(type, p) {
    if (type !== 'snowRoll') return false;
    theirR = Math.max(0, Math.min(0.8, Number(p.r) || 0));
    return true;
  }

  function placeBall(mesh, r, x, y, z, ry, spin) {
    mesh.visible = r > 0.01;
    if (!mesh.visible) return;
    mesh.scale.setScalar(r);
    mesh.position.set(x + Math.sin(ry) * (r + 0.32), y + r * 0.95, z + Math.cos(ry) * (r + 0.32));
    mesh.rotation.x = spin;
    mesh.rotation.y = ry;
  }

  function update(dt, t) {
    const cat = cataclysmUniforms.uCataclysm.value;
    // Melt & char the Snowman into a blackened ash slush puddle with glowing blood-red coal eyes during Cataclysm!
    snowMat.color.copy(snowOrigCol).lerp(snowCharCol, cat * 0.94);
    coalMat.emissive.copy(coalZeroEmissive).lerp(coalRedEmissive, cat);
    coalMat.emissiveIntensity = cat * 2.4;
    man.scale.set(1 + cat * 0.65, Math.max(0.14, 1 - cat * 0.86), 1 + cat * 0.65);
    man.rotation.z = cat * 0.48;
    for (let i = 0; i < driftMeshes.length; i++) {
      const dm = driftMeshes[i];
      const [sx, sy, sz] = dm.userData._origScale;
      dm.scale.set(sx * (1 + cat * 0.25), Math.max(0.02, sy * (1 - cat * 0.92)), sz * (1 + cat * 0.25));
    }
    if (cat > 0.18) {
      ringMark.visible = false;
      ashCorpse.visible = true;
      ashCorpse.scale.setScalar(Math.min(1, (cat - 0.18) / 0.35));
      myBall.visible = false;
      theirBall.visible = false;
      rolling = false;
      if (!panel.hidden) panel.hidden = true;
      return;
    }
    ashCorpse.visible = false;
    ringMark.visible = st.parts < 3;

    const px = player.position.x;
    const pz = player.position.z;
    if (rolling) {
      const moved = Math.hypot(px - lastX, pz - lastZ);
      lastX = px;
      lastZ = pz;
      if (moved > 9 || st.parts >= 3) {
        // teleported away / someone finished him: drop the ball
        rolling = false;
        net.sendEvent('snowRoll', { r: 0 });
      } else {
        const need = TARGET_R[Math.min(2, st.parts)];
        ballR = Math.min(need * 1.08, ballR + moved * 0.03);
        sendTimer -= dt;
        if (sendTimer <= 0) {
          sendTimer = 0.4;
          net.sendEvent('snowRoll', { r: Number(ballR.toFixed(2)) });
        }
      }
    }
    placeBall(myBall, rolling ? ballR : 0, px, player.position.y, pz, player.rotation.y, t * 3);
    const partner = getPartner();
    if (partner?.avatar?.player?.visible) placeBall(theirBall, theirR, partner.position.x, partner.position.y, partner.position.z, partner.avatar.player.rotation.y, t * 3);
    else theirBall.visible = false;

    ringMarkMat.opacity = 0.35 + 0.2 * Math.sin(t * 2.4);
    // he waves when someone walks up
    const near = dist(px, pz, site) < 4.2;
    if (near && !wasNear && st.parts >= 3 && waveT <= 0) {
      waveT = 2.2;
      chime?.([783.99, 1046.5]);
    }
    wasNear = near;
    if (waveT > 0) {
      waveT -= dt;
      arms[1].rotation.z = -0.35 + Math.sin(t * 9) * 0.35;
      headGroup.rotation.z = Math.sin(t * 4.5) * 0.06;
    } else {
      arms[1].rotation.z += (-1.05 - arms[1].rotation.z) * Math.min(1, dt * 5);
      headGroup.rotation.z *= 0.9;
    }
    if (!panel.hidden && !near) panel.hidden = true;
  }

  return {
    colliders,
    site,
    drifts,
    prompt,
    interact,
    handleNetEvent,
    applyShared,
    onPeerJoin: share,
    update,
    get rolling() {
      return rolling;
    },
    status() {
      return { parts: st.parts, done: st.parts >= 3 };
    }
  };
}
