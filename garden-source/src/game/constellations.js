// ============================================================================
// CONSTELLATIONS — a stargazing blanket with a little telescope. Sit down (E) and the camera
// tilts up to a field of stars in the real night sky: click one star, then another, to draw
// lines between them. Both players draw into the same sketch live. Name it and save it, and it
// stays in the sky for both of you, visible from the garden whenever night falls.
// ============================================================================
import * as T from 'three';
import { cataclysmUniforms } from '../art/materials.js';

const KEY = 'hir_constellations_v1';
const STAR_COUNT = 46;
const DOME_R = 88; // inside the 125-unit sky dome
const FIELD = { x: 0, y: 0, z: -12, el: 0.64 }; // field centre: north of the garden, above the mountains
const MAX_SAVED = 8;
const MAX_SEGS = 40;
const LINE_COLORS = ['#ffe9a8', '#ffb3d6', '#9fe3ff', '#c9b0ff', '#b9f5c0', '#ffc59a', '#f7f3c8', '#a8c8ff'];

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createConstellations({ scene, camera, net, fx, player, lib, findFree, getWalkable, getPartnerName, getMyName, getAvatarApi, setCameraOverride, setMoodByKey, getMoodKey, progress, toast, banner, chime }) {
  const { materials, textures } = lib;
  const spot = findFree(24.5, -20.5, 1.5);
  const y0 = getWalkable(spot.x, spot.z);
  const colliders = [{ x: spot.x + 1.25, z: spot.z - 0.35, r: 0.2 }];

  // ---------------------------------------------------------------- blanket + telescope
  const prop = new T.Group();
  prop.position.set(spot.x, y0, spot.z);
  const blanketTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        x.fillStyle = (i + j) % 2 ? '#31476e' : '#e9dfc9';
        x.fillRect(i * 16, j * 16, 16, 16);
      }
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.magFilter = T.NearestFilter;
    return tex;
  })();
  const blanket = new T.Mesh(new T.PlaneGeometry(2.3, 1.7), new T.MeshStandardMaterial({ map: blanketTex, roughness: 0.95 }));
  blanket.rotation.x = -Math.PI / 2;
  blanket.position.y = 0.03;
  blanket.receiveShadow = true;
  prop.add(blanket);
  const brass = materials.brassMat || new T.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.6, roughness: 0.4 });
  const dark = materials.woodDarkMat || materials.woodMat;
  const scope = new T.Group();
  scope.position.set(1.25, 0, -0.35);
  for (let i = 0; i < 3; i++) {
    const leg = new T.Mesh(new T.CylinderGeometry(0.018, 0.022, 0.95, 5), dark);
    const a = (i / 3) * Math.PI * 2;
    leg.position.set(Math.cos(a) * 0.17, 0.44, Math.sin(a) * 0.17);
    leg.rotation.z = Math.cos(a) * 0.36;
    leg.rotation.x = -Math.sin(a) * 0.36;
    scope.add(leg);
  }
  const tube = new T.Mesh(new T.CylinderGeometry(0.05, 0.065, 0.78, 10), brass);
  tube.position.y = 0.98;
  tube.rotation.x = -0.95;
  scope.add(tube);
  const lens = new T.Mesh(new T.CylinderGeometry(0.07, 0.07, 0.06, 10), dark);
  lens.position.set(0, 1.2, -0.31);
  lens.rotation.x = -0.95;
  scope.add(lens);
  prop.add(scope);
  scene.add(prop);

  // ---------------------------------------------------------------- the star field on the sky dome (north, above the mountains)
  const rng = seeded(20261224);
  const stars = [];
  let guard = 0;
  while (stars.length < STAR_COUNT && guard++ < 4000) {
    const u = rng() * 2 - 1;
    const v = rng() * 2 - 1;
    if (stars.some((s) => Math.hypot(s.u - u, (s.v - v) * 0.6) < 0.16)) continue;
    const az = u * 0.62;
    const el = FIELD.el + v * 0.3;
    stars.push({
      u,
      v,
      mag: 0.6 + rng() * 0.9,
      pos: new T.Vector3(FIELD.x + DOME_R * Math.cos(el) * Math.sin(az), FIELD.y + DOME_R * Math.sin(el), FIELD.z - DOME_R * Math.cos(el) * Math.cos(az))
    });
  }
  const starPos = new Float32Array(stars.length * 3);
  stars.forEach((s, i) => s.pos.toArray(starPos, i * 3));
  const starGeo = new T.BufferGeometry();
  starGeo.setAttribute('position', new T.BufferAttribute(starPos, 3));
  const starMat = new T.PointsMaterial({ map: textures.glowTex, color: '#fff6dc', size: 3.6, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false });
  const starPts = new T.Points(starGeo, starMat);
  starPts.frustumCulled = false;
  starPts.renderOrder = -2;
  scene.add(starPts);

  // lines: saved constellations + the shared sketch, rebuilt only when something changes
  const MAX_LINE_VERTS = (MAX_SAVED + 1) * MAX_SEGS * 6; // each line is a thin camera-facing ribbon (2 triangles)
  const linePos = new Float32Array(MAX_LINE_VERTS * 3);
  const lineCol = new Float32Array(MAX_LINE_VERTS * 3);
  const lineGeo = new T.BufferGeometry();
  lineGeo.setAttribute('position', new T.BufferAttribute(linePos, 3));
  lineGeo.setAttribute('color', new T.BufferAttribute(lineCol, 3));
  lineGeo.setDrawRange(0, 0);
  const lineMat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false, side: T.DoubleSide });
  const lines = new T.Mesh(lineGeo, lineMat);
  lines.frustumCulled = false;
  lines.renderOrder = -2;
  scene.add(lines);
  [starPts, lines].forEach((o) => o.layers.set(1));

  // ---------------------------------------------------------------- data
  let saved = [];
  try {
    saved = JSON.parse(localStorage.getItem(KEY) || '[]').filter((c) => c && Array.isArray(c.segs));
  } catch {
    saved = [];
  }
  const persist = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      // storage unavailable
    }
  };
  const sketch = []; // [a, b] star index pairs, shared live
  const validSeg = (s) => Array.isArray(s) && s.length === 2 && s[0] !== s[1] && s.every((n) => Number.isInteger(n) && n >= 0 && n < stars.length);
  const sameSeg = (p, q) => (p[0] === q[0] && p[1] === q[1]) || (p[0] === q[1] && p[1] === q[0]);

  const tmpC = new T.Color();
  const segDir = new T.Vector3();
  const toView = new T.Vector3();
  const side = new T.Vector3();
  function rebuildLines() {
    let n = 0;
    const vert = (p, sx, sy, sz, w) => {
      linePos[n * 3] = p.x + sx * w;
      linePos[n * 3 + 1] = p.y + sy * w;
      linePos[n * 3 + 2] = p.z + sz * w;
      tmpC.toArray(lineCol, n * 3);
      n++;
    };
    const put = (segs, color, bright, width) => {
      tmpC.set(color).multiplyScalar(bright);
      for (const [a, b] of segs) {
        if (n + 6 > MAX_LINE_VERTS) return;
        const A = stars[a].pos;
        const B = stars[b].pos;
        // ribbon side = segment direction × direction to the garden, so it faces the viewers
        segDir.subVectors(B, A);
        toView.set((A.x + B.x) / 2 - FIELD.x, (A.y + B.y) / 2 - FIELD.y, (A.z + B.z) / 2 - FIELD.z);
        side.crossVectors(segDir, toView).normalize();
        vert(A, side.x, side.y, side.z, width);
        vert(A, side.x, side.y, side.z, -width);
        vert(B, side.x, side.y, side.z, width);
        vert(B, side.x, side.y, side.z, width);
        vert(A, side.x, side.y, side.z, -width);
        vert(B, side.x, side.y, side.z, -width);
      }
    };
    saved.forEach((c, i) => put(c.segs, LINE_COLORS[i % LINE_COLORS.length], 0.8, 0.17));
    put(sketch, '#ffffff', 1.1, 0.2);
    lineGeo.attributes.position.needsUpdate = true;
    lineGeo.attributes.color.needsUpdate = true;
    lineGeo.setDrawRange(0, n);
  }
  rebuildLines();

  // ---------------------------------------------------------------- stargazing UI
  const ui = document.createElement('div');
  ui.hidden = true;
  ui.style.cssText = 'position:fixed;inset:0;z-index:47;cursor:crosshair;font-family:inherit;color:#f4ead6;touch-action:none';
  ui.innerHTML = `
    <div id="cnRing" style="position:absolute;width:26px;height:26px;margin:-13px 0 0 -13px;border:2px solid rgba(255,233,168,.9);border-radius:50%;pointer-events:none;display:none"></div>
    <div id="cnSel" style="position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px;border:2px dashed rgba(255,255,255,.95);border-radius:50%;pointer-events:none;display:none"></div>
    <div id="cnLabels" style="position:absolute;inset:0;pointer-events:none"></div>
    <div style="position:absolute;left:50%;top:84px;transform:translateX(-50%);padding:8px 16px;border-radius:999px;background:rgba(22,26,36,.82);border:1px solid rgba(242,229,201,.25);font-size:13px;white-space:nowrap;pointer-events:none" id="cnHint"></div>
    <div style="position:absolute;left:50%;bottom:26px;transform:translateX(-50%);display:flex;gap:8px;flex-wrap:wrap;justify-content:center;align-items:center;padding:10px 12px;border-radius:14px;background:rgba(22,26,36,.9);border:1px solid rgba(242,229,201,.28);backdrop-filter:blur(12px);cursor:default;max-width:calc(100vw - 24px)" id="cnBar">
      <button class="adv-btn ghost" id="cnLift" type="button">Lift pen</button>
      <button class="adv-btn ghost" id="cnUndo" type="button">Undo</button>
      <button class="adv-btn ghost" id="cnClear" type="button">Clear</button>
      <input id="cnName" maxlength="24" placeholder="Name your constellation…" style="width:190px;border-radius:10px;border:1px solid rgba(242,229,201,.25);background:rgba(255,255,255,.07);color:#fff;padding:8px 10px;font:inherit;font-size:13px"/>
      <button class="adv-btn" id="cnSave" type="button">Save to the sky</button>
      <button class="adv-btn ghost" id="cnLeave" type="button">Leave</button>
    </div>`;
  document.body.appendChild(ui);
  const ringEl = ui.querySelector('#cnRing');
  const selEl = ui.querySelector('#cnSel');
  const labelsEl = ui.querySelector('#cnLabels');
  const hintEl = ui.querySelector('#cnHint');
  const bar = ui.querySelector('#cnBar');

  let active = false;
  let prevMood = null;
  let pen = -1; // star the next line starts from
  let hover = -1;
  let night = 0;
  const screen = stars.map(() => ({ x: 0, y: 0, on: false }));
  const v = new T.Vector3();

  function project() {
    for (let i = 0; i < stars.length; i++) {
      v.copy(stars[i].pos).project(camera);
      screen[i].on = v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1;
      screen[i].x = (v.x * 0.5 + 0.5) * innerWidth;
      screen[i].y = (-v.y * 0.5 + 0.5) * innerHeight;
    }
  }
  function nearestStar(mx, my, maxPx = 30) {
    let best = -1;
    let bd = maxPx;
    for (let i = 0; i < stars.length; i++) {
      if (!screen[i].on) continue;
      const d = Math.hypot(screen[i].x - mx, screen[i].y - my);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }
  function addSeg(a, b, local) {
    const seg = [a, b];
    if (!validSeg(seg) || sketch.length >= MAX_SEGS || sketch.some((s) => sameSeg(s, seg))) return false;
    sketch.push(seg);
    rebuildLines();
    if (local) net.sendEvent('starSeg', { a, b });
    return true;
  }
  ui.addEventListener('pointermove', (e) => {
    if (bar.contains(e.target)) {
      hover = -1;
      return;
    }
    hover = nearestStar(e.clientX, e.clientY);
  });
  ui.addEventListener('pointerdown', (e) => {
    if (bar.contains(e.target)) return;
    const i = nearestStar(e.clientX, e.clientY, 36);
    if (i < 0) return;
    if (pen >= 0 && pen !== i) {
      if (addSeg(pen, i, true)) chime?.([880 + (sketch.length % 6) * 70]);
      pen = i;
    } else if (pen === i) {
      pen = -1; // tap the same star again to lift the pen
    } else {
      pen = i;
      chime?.([783.99]);
    }
  });
  ui.querySelector('#cnLift').onclick = () => (pen = -1);
  ui.querySelector('#cnUndo').onclick = () => {
    if (!sketch.length) return;
    sketch.pop();
    pen = -1;
    rebuildLines();
    net.sendEvent('starUndo', {});
  };
  ui.querySelector('#cnClear').onclick = () => {
    sketch.length = 0;
    pen = -1;
    rebuildLines();
    net.sendEvent('starClear', {});
  };
  ui.querySelector('#cnLeave').onclick = () => leave();
  ui.querySelector('#cnSave').onclick = () => {
    if (sketch.length < 2) {
      toast?.('✦ Connect at least three stars first', 2400);
      return;
    }
    const name = ui.querySelector('#cnName').value.trim().slice(0, 24) || 'Our Constellation';
    const c = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, name, segs: sketch.map((s) => [s[0], s[1]]), by: getMyName(), ts: Date.now() };
    acceptSaved(c, true);
    net.sendEvent('starSave', c);
    ui.querySelector('#cnName').value = '';
  };
  addEventListener('keydown', (e) => {
    if (active && e.code === 'Escape') leave();
  });

  function acceptSaved(c, local) {
    if (!c || typeof c.id !== 'string' || !Array.isArray(c.segs)) return;
    const segs = c.segs.filter(validSeg).slice(0, MAX_SEGS);
    if (segs.length < 2 || saved.some((s) => s.id === c.id)) return;
    saved.push({ id: c.id.slice(0, 16), name: String(c.name || 'Our Constellation').slice(0, 24), segs, by: String(c.by || '').slice(0, 20), ts: Number(c.ts) || Date.now() });
    saved.sort((p, q) => p.ts - q.ts);
    while (saved.length > MAX_SAVED) saved.shift();
    persist();
    sketch.length = 0;
    pen = -1;
    rebuildLines();
    renderLabels();
    banner?.('✦ A NEW CONSTELLATION ✦', `"${saved[saved.length - 1].name}" now shines in the night sky`);
    chime?.([523.25, 659.25, 783.99, 1046.5, 1318.5]);
    progress.addXp(30, 'Constellation');
    if (local) fx.burst(player.position.x, player.position.y + 1.4, player.position.z, { count: 40, colors: ['#fff6dc', '#ffe9a8', '#9fe3ff'], speed: 1.4, up: 2.4, life: 1.4, size: 0.14 });
  }

  function renderLabels() {
    labelsEl.textContent = '';
    saved.forEach((c, i) => {
      const el = document.createElement('div');
      el.style.cssText = `position:absolute;transform:translate(-50%,-50%);font-size:12px;letter-spacing:.08em;color:${LINE_COLORS[i % LINE_COLORS.length]};text-shadow:0 1px 6px rgba(0,0,0,.8);white-space:nowrap`;
      el.textContent = c.name;
      el.dataset.i = String(i);
      labelsEl.appendChild(el);
    });
  }
  function placeLabels() {
    for (const el of labelsEl.children) {
      const c = saved[Number(el.dataset.i)];
      if (!c) continue;
      let sx = 0;
      let sy = -1e9;
      let n = 0;
      let on = true;
      for (const [a, b] of c.segs) {
        for (const k of [a, b]) {
          if (!screen[k].on) on = false;
          sx += screen[k].x;
          sy = Math.max(sy, screen[k].y);
          n++;
        }
      }
      el.style.display = on ? '' : 'none';
      el.style.left = `${sx / n}px`;
      el.style.top = `${sy + 20}px`;
    }
  }

  function enter() {
    if (active) return;
    active = true;
    prevMood = getMoodKey?.() || null;
    setMoodByKey?.('twilight', true);
    document.exitPointerLock?.();
    player.position.set(spot.x - 0.25, y0, spot.z + 0.2);
    player.rotation.y = Math.PI; // facing north, toward the star field
    getAvatarApi?.()?.setEmote?.('sit');
    // look from just behind the blanket up at the middle of the star field
    setCameraOverride?.(
      [spot.x, y0 + 1.5, spot.z + 3.4],
      [FIELD.x, FIELD.y + DOME_R * Math.sin(FIELD.el), FIELD.z - DOME_R * Math.cos(FIELD.el)]
    );
    pen = -1;
    renderLabels();
    ui.hidden = false;
    chime?.([659.25, 987.77, 1318.5]);
  }
  function leave() {
    if (!active) return;
    active = false;
    ui.hidden = true;
    setCameraOverride?.(null);
    if (prevMood && prevMood !== 'twilight') setMoodByKey?.(prevMood, true);
    getAvatarApi?.()?.setEmote?.('stop');
  }

  function handleNetEvent(type, p) {
    switch (type) {
      case 'starSeg':
        addSeg(p.a | 0, p.b | 0, false);
        return true;
      case 'starUndo':
        sketch.pop();
        rebuildLines();
        return true;
      case 'starClear':
        sketch.length = 0;
        rebuildLines();
        return true;
      case 'starSave':
        acceptSaved(p, false);
        return true;
      case 'starList':
        if (Array.isArray(p.list)) {
          const before = saved.length;
          // quiet merge of constellations made in earlier sessions
          p.list.slice(0, MAX_SAVED).forEach((c) => {
            if (!c || typeof c.id !== 'string' || saved.some((s) => s.id === c.id)) return;
            const segs = (c.segs || []).filter(validSeg).slice(0, MAX_SEGS);
            if (segs.length >= 2) saved.push({ id: c.id.slice(0, 16), name: String(c.name || '').slice(0, 24) || 'Our Constellation', segs, by: String(c.by || '').slice(0, 20), ts: Number(c.ts) || 0 });
          });
          if (saved.length !== before) {
            saved.sort((q, r) => q.ts - r.ts);
            while (saved.length > MAX_SAVED) saved.shift();
            persist();
            rebuildLines();
            if (active) renderLabels();
          }
        }
        return true;
      default:
        return false;
    }
  }

  const near = (px, pz) => Math.hypot(px - spot.x, pz - spot.z) < 2.3;

  function update(dt, t) {
    if (cataclysmUniforms.uCataclysm.value > 0.15) {
      if (active) leave();
      prop.visible = false;
      starPts.visible = false;
      lines.visible = false;
      return;
    }
    prop.visible = true;
    // the star field and saved constellations fade in with the night sky
    const target = active || getMoodKey?.() === 'twilight' ? 1 : 0;
    night += (target - night) * Math.min(1, dt * 1.6);
    starMat.opacity = night * (0.75 + 0.2 * Math.sin(t * 1.3));
    lineMat.opacity = night * (active ? 0.95 : 0.7);
    starPts.visible = lines.visible = night > 0.02;
    if (!active) return;
    project();
    const show = (el, i) => {
      if (i >= 0 && screen[i].on) {
        el.style.display = '';
        el.style.left = `${screen[i].x}px`;
        el.style.top = `${screen[i].y}px`;
      } else el.style.display = 'none';
    };
    show(ringEl, hover);
    show(selEl, pen);
    placeLabels();
    hintEl.textContent =
      pen >= 0
        ? 'Click another star to draw a line · click the same star to lift the pen'
        : sketch.length
        ? `${sketch.length} line${sketch.length > 1 ? 's' : ''} drawn · click a star to continue, then name it and save`
        : `Click a star, then another, to connect them${saved.length ? ` · ${saved.length} constellation${saved.length > 1 ? 's' : ''} in your sky` : ''}`;
  }

  return {
    colliders,
    spot,
    prompt: (px, pz) => (cataclysmUniforms.uCataclysm.value <= 0.15 && !active && near(px, pz) ? '✦ Lie back and draw constellations' : null),
    interact(px, pz) {
      if (cataclysmUniforms.uCataclysm.value > 0.15 || active || !near(px, pz)) return false;
      enter();
      return true;
    },
    handleNetEvent,
    onPeerJoin() {
      if (saved.length) net.sendEvent('starList', { list: saved });
    },
    update,
    leave,
    get active() {
      return active;
    },
    get count() {
      return saved.length;
    },
    get debug() {
      return { saved: saved.map((c) => [c.name, c.segs.length]), sketch: sketch.length, pen, screen: screen.filter((s) => s.on).length };
    },
    // test hook: screen position of a star
    starScreen: (i) => ({ ...screen[i] })
  };
}
