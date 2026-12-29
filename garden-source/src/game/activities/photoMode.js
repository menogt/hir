// ============================================================================
// PHOTO MODE — at the photo stand (E) or from the journal anywhere. Turn the camera round, choose a pose,
// a look and a frame, and take a picture; a friend nearby gets the same countdown.
// Pictures never leave this computer: they can be saved as a file, the last few stay in this browser's
// album, and the newest one stands on the easel of the photo stand.
// ============================================================================
import * as T from 'three';
import { STATION_LAYOUT } from '../../../layout.js';
import { createPanel, store } from './panel.js';

const POSES = [['none', '🧍 Stand'], ['wave', '👋 Wave'], ['cheer', '✨ Cheer'], ['laugh', '😄 Laugh'], ['dance', '🎶 Dance'], ['bow', '🙇 Bow'], ['sit', '🍵 Sit']];
const LOOKS = [['As it is', 'none'], ['Warm', 'saturate(1.12) sepia(.16) contrast(1.03) brightness(1.03)'], ['Old film', 'sepia(.42) contrast(.94) saturate(.86) brightness(1.05)'], ['Dreamy', 'brightness(1.09) saturate(1.16) contrast(.9)'], ['Ink', 'grayscale(1) contrast(1.12)']];
const FRAMES = [['Instant photo', 1], ['Blossoms', 4 / 3], ['Hanging scroll', 3 / 4], ['Film strip', 16 / 10], ['No frame', 16 / 9]];
const KEEP = 6;

function petal(g, x, y, r, color, heart = '#eabb5c') {
  g.fillStyle = color;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + x;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.38, a, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = heart;
  g.beginPath();
  g.arc(x, y, r * 0.2, 0, Math.PI * 2);
  g.fill();
}

/** Cuts the picture out of `source` in the frame's shape and paints the frame around it. */
export function compose(source, frame, look, width = 1200) {
  const ratio = FRAMES[frame][1];
  const pad = frame === 0 ? [0.055, 0.055, 0.2] : frame === 1 ? [0.045, 0.045, 0.045] : frame === 2 ? [0.075, 0.13, 0.13] : frame === 3 ? [0.02, 0.1, 0.1] : [0, 0, 0];
  const w = Math.round(width * (1 - pad[0] * 2));
  const h = Math.round(w / ratio);
  const [px, py] = [Math.round(width * pad[0]), Math.round(width * pad[1])];
  const out = document.createElement('canvas');
  out.width = width;
  out.height = h + py + Math.round(width * pad[2]);
  const g = out.getContext('2d');
  const H = out.height;
  g.fillStyle = ['#fffaf2', '#fff1f2', '#e9d8b4', '#17151a', '#000000'][frame];
  g.fillRect(0, 0, width, H);
  if (frame === 2) {
    // silk mounting with a gold line and wooden rollers
    g.fillStyle = '#6f8f86';
    g.fillRect(width * 0.02, 0, width * 0.96, H);
    g.strokeStyle = '#e0b25c';
    g.lineWidth = width * 0.006;
    g.strokeRect(px - width * 0.018, py - width * 0.018, w + width * 0.036, h + width * 0.036);
    g.fillStyle = '#5a3529';
    for (const y of [0, H - width * 0.036]) g.fillRect(0, y, width, width * 0.036);
  }
  const s = Math.min(source.width / ratio, source.height);
  const [sw, sh] = [s * ratio, s];
  g.save();
  g.filter = LOOKS[look][1]; // browsers without canvas filters just leave the picture as it is
  g.drawImage(source, (source.width - sw) / 2, (source.height - sh) / 2, sw, sh, px, py, w, h);
  g.restore();
  const day = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  const write = (text, x, y, size, color, font = "'Cormorant Garamond', Georgia, serif") => {
    g.fillStyle = color;
    g.font = `${size}px ${font}`;
    g.textAlign = 'center';
    g.fillText(text, x, y);
  };
  if (frame === 0) write(`A Little Place · ${day}`, width / 2, h + py + width * 0.12, width * 0.046, '#6b5560');
  if (frame === 1) {
    g.strokeStyle = '#e8a3b5';
    g.lineWidth = width * 0.006;
    g.strokeRect(px, py, w, h);
    for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + w, py + h, -1, -1]]) {
      for (let i = 0; i < 9; i++) {
        const along = i * width * 0.034;
        const wob = Math.sin(i * 2.3) * width * 0.012;
        petal(g, cx + dx * along, cy + dy * wob, width * (0.031 - i * 0.0018), ['#f7b7c8', '#ffd9e2', '#f191aa'][i % 3]);
        if (i) petal(g, cx + dx * wob, cy + dy * along, width * (0.031 - i * 0.0018), ['#ffd9e2', '#f191aa', '#f7b7c8'][i % 3]);
      }
    }
  }
  if (frame === 2) write(day, width / 2, h + py + width * 0.075, width * 0.034, '#f4ead6');
  if (frame === 3) {
    g.fillStyle = '#f2ece2';
    for (let x = width * 0.03; x < width; x += width * 0.062) for (const y of [width * 0.03, H - width * 0.066]) g.fillRect(x, y, width * 0.032, width * 0.036);
  }
  return out;
}

export function createPhotoMode({ camera, lib, fx, net, player, getPartner, getPartnerName, getYaw, triggerEmote, setCameraOverride, capture, progress, toast, chime, releasePointer }) {
  const { x: cx, z: cz } = STATION_LAYOUT['photo-stand'];
  const album = store('garden_album_v1', []);
  const albumPanel = createPanel('tall');
  const layer = document.createElement('div');
  layer.hidden = true;
  layer.className = 'photo-layer';
  layer.innerHTML = `
    <div class="photo-shape"></div>
    <div class="photo-count" aria-live="assertive"></div>
    <div class="photo-help">Drag to turn, wheel or pinch for distance, arrow keys up and down for height</div>
    <div class="photo-bar"></div>`;
  const style = document.createElement('style');
  style.textContent = `
    .photo-layer { position: fixed; inset: 0; z-index: 48; cursor: grab; touch-action: none; font-family: 'DM Sans', system-ui, sans-serif; color: #fff7ea; }
    .photo-shape { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); border: 2px solid rgba(255, 246, 226, .85); border-radius: 6px; box-shadow: 0 0 0 200vmax rgba(10, 12, 18, .3); pointer-events: none; }
    .photo-count { position: absolute; left: 50%; top: 38%; transform: translate(-50%, -50%); font: 600 92px 'Cormorant Garamond', serif; text-shadow: 0 4px 24px rgba(0, 0, 0, .6); pointer-events: none; }
    .photo-help { position: absolute; left: 50%; top: 14px; transform: translateX(-50%); font-size: 12px; opacity: .85; text-shadow: 0 1px 6px #000; pointer-events: none; text-align: center; width: 90vw; }
    .photo-bar { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); width: min(820px, calc(100vw - 20px)); display: grid; gap: 6px; padding: 10px 12px; border-radius: 16px; background: rgba(22, 26, 36, .88); border: 1px solid rgba(242, 229, 201, .28); cursor: default; }
    .photo-row { display: flex; flex-wrap: wrap; gap: 5px; justify-content: center; }
    .photo-row .act-btn { min-height: 32px; padding: 4px 10px; font-size: 12px; }
    .photo-row .act-btn.main { min-height: 40px; padding: 8px 20px; font-size: 14px; }
    .photo-flash { position: fixed; inset: 0; z-index: 60; background: #fff; pointer-events: none; animation: photoFlash .5s ease-out forwards; }
    @keyframes photoFlash { from { opacity: .85; } to { opacity: 0; } }
    .photo-print { display: block; max-width: 100%; max-height: 52vh; margin: 0 auto 10px; border-radius: 6px; box-shadow: 0 10px 28px rgba(0, 0, 0, .45); }
    .photo-thumb { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 8px; cursor: pointer; border: 0; padding: 0; background: none; }
    body.photo-mode header, body.photo-mode #hotbar, body.photo-mode #hint, body.photo-mode #interact, body.photo-mode #joystick, body.photo-mode #gameHud, body.photo-mode #status,
    body.photo-mode .partner-tag, body.photo-mode .minimap-wrap, body.photo-mode .rpg-crest, body.photo-mode .quest-tracker, body.photo-mode #rpgChatBox { visibility: hidden !important; }
    @media (min-width: 900px) and (min-aspect-ratio: 5/4) { .photo-bar { left: auto; right: 16px; bottom: 50%; transform: translateY(50%); width: 252px; gap: 11px; } }
    @media (max-width: 720px) { .photo-help { display: none; } .photo-row .act-btn { padding: 4px 7px; font-size: 11px; } }
    @media (prefers-reduced-motion: reduce) { .photo-flash { animation-duration: .01s; } }`;
  document.head.appendChild(style);
  document.body.appendChild(layer);
  const [shape, countEl, , bar] = layer.children;

  let open = false;
  let orbit = { yaw: 0, pitch: 0.12, dist: 3.4, lift: 0 };
  let pose = 0;
  let look = 0;
  let frame = 0;
  let count = 0; // seconds left before the picture
  let friendCount = 0;
  const aim = new T.Vector3();
  const near = (x, z) => Math.hypot(x - cx, z - cz) < 2.7;
  const together = () => {
    const p = getPartner();
    return p?.avatar.player.visible && p.position.distanceTo(player.position) < 5 ? p : null;
  };

  function enter() {
    open = true;
    releasePointer?.();
    orbit = { yaw: getYaw() + 0.25, pitch: 0.1, dist: together() ? 4.2 : 3.3, lift: 0 };
    layer.hidden = false;
    document.body.classList.add('photo-mode');
    player.rotation.y = orbit.yaw; // turn to the camera
    draw();
    place(1);
    chime?.([659.25, 880]);
  }
  function leave() {
    if (!open) return;
    open = false;
    count = 0;
    countEl.textContent = '';
    layer.hidden = true;
    document.body.classList.remove('photo-mode');
    setCameraOverride?.(null);
    if (pose) triggerEmote('stop');
    pose = 0;
  }
  function row(items, current, pickOne) {
    const el = document.createElement('div');
    el.className = 'photo-row';
    items.forEach(([label], i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'act-btn';
      b.textContent = label;
      b.setAttribute('aria-pressed', String(i === current));
      b.onclick = () => {
        pickOne(i);
        draw();
      };
      el.appendChild(b);
    });
    return el;
  }
  function draw() {
    const actions = document.createElement('div');
    actions.className = 'photo-row';
    const button = (label, key, run, main) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `act-btn${main ? ' main' : ''}`;
      b.innerHTML = `${label}<kbd>${key}</kbd>`;
      b.onclick = run;
      actions.appendChild(b);
    };
    button('Take the picture', 'E', shoot, true);
    button('Album', 'Q', openAlbum);
    button('Turn to the camera', 'F', faceCamera);
    button('Leave', 'Esc', leave);
    bar.replaceChildren(
      row(POSES.map(([, l]) => [l]), pose, strike),
      row(LOOKS, look, (i) => (look = i)),
      row(FRAMES, frame, (i) => (frame = i)),
      actions
    );
    sizeShape();
  }
  function sizeShape() {
    const ratio = FRAMES[frame][1];
    const h = Math.min(innerHeight, innerWidth / ratio);
    shape.style.height = `${Math.round(h - 6)}px`;
    shape.style.width = `${Math.round(h * ratio - 6)}px`;
    layer.style.backdropFilter = LOOKS[look][1] === 'none' ? '' : LOOKS[look][1];
  }
  function strike(i) {
    pose = i;
    triggerEmote(i ? POSES[i][0] : 'stop');
  }
  function faceCamera() {
    player.rotation.y = orbit.yaw;
  }
  function shoot() {
    if (count > 0) return;
    count = 3;
    if (POSES[pose][0] !== 'none' && POSES[pose][0] !== 'sit') triggerEmote(POSES[pose][0]); // fresh start, so it is in full swing at the click
    if (together()) net.sendEvent('photo', {});
  }
  function click() {
    countEl.textContent = '';
    const shot = capture();
    flash();
    if (!shot) return void toast?.('Could not take the picture in this browser', 2600);
    const pic = compose(shot, frame, look);
    const small = compose(shot, frame, look, 460).toDataURL('image/jpeg', 0.82);
    album.value.unshift({ d: small, t: Date.now() });
    album.value.length = Math.min(KEEP, album.value.length);
    while (!album.save() && album.value.length > 1) album.value.pop(); // storage is full: keep fewer
    easel(shot);
    const friend = together();
    progress.addXp(friend ? 14 : 8, 'Photo');
    progress.track('photo');
    show(pic, friend ? `You and ${getPartnerName()}` : 'A picture to keep');
  }
  function flash() {
    const f = document.createElement('div');
    f.className = 'photo-flash';
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 600);
    chime?.([1174.66]);
  }
  function save(canvasOrUrl) {
    const url = typeof canvasOrUrl === 'string' ? canvasOrUrl : canvasOrUrl.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `garden-photo-${new Date().toISOString().slice(0, 10)}.${url.startsWith('data:image/png') ? 'png' : 'jpg'}`;
    a.click();
    toast?.('📷 Saved to your downloads', 2400);
  }
  function show(pic, title) {
    layer.style.pointerEvents = 'none';
    albumPanel.el.style.zIndex = '55';
    albumPanel.show(title);
    albumPanel.text('Only you have this picture. Save it if you want to share it.');
    const img = new Image();
    img.className = 'photo-print';
    img.alt = 'Your garden photo';
    img.src = typeof pic === 'string' ? pic : pic.toDataURL('image/jpeg', 0.9);
    albumPanel.view.replaceChildren(img);
    albumPanel.setButtons([
      { label: 'Save', code: 'KeyE', main: true, run: () => save(pic) },
      { label: 'Album', code: 'KeyQ', run: openAlbum },
      { label: open ? 'Take another' : 'Close', code: 'Escape', run: closeCard }
    ]);
  }
  function closeCard() {
    albumPanel.hide();
    layer.style.pointerEvents = '';
  }
  function openAlbum() {
    releasePointer?.();
    layer.style.pointerEvents = 'none';
    albumPanel.el.style.zIndex = '55';
    albumPanel.show('Your photo album');
    const list = album.value.filter((p) => typeof p?.d === 'string' && p.d.startsWith('data:image/'));
    albumPanel.text(list.length ? `The last ${KEEP} pictures stay here, in this browser only.` : 'No pictures yet. The photo stand is a good place to begin.');
    const grid = document.createElement('div');
    grid.className = 'act-grid';
    list.forEach((p) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'photo-thumb';
      const img = new Image();
      img.src = p.d;
      img.alt = `Photo from ${new Date(p.t).toLocaleDateString()}`;
      img.className = 'photo-thumb';
      b.appendChild(img);
      b.onclick = () => show(p.d, new Date(p.t).toLocaleDateString());
      grid.appendChild(b);
    });
    albumPanel.view.replaceChildren(grid);
    albumPanel.setButtons([{ label: 'Close', code: 'Escape', main: true, run: closeCard }]);
  }

  // the newest picture stands on the easel
  function easel(source) {
    const tex = lib.textures.gardenPictureTex;
    const c = tex?.image;
    if (!c?.getContext) return;
    const ratio = c.width / c.height;
    const [w, h] = [source.width || source.naturalWidth, source.height || source.naturalHeight];
    const s = Math.min(w / ratio, h);
    c.getContext('2d').drawImage(source, (w - s * ratio) / 2, (h - s) / 2, s * ratio, s, 0, 0, c.width, c.height);
    tex.needsUpdate = true;
  }
  if (album.value[0]?.d?.startsWith?.('data:image/')) {
    const img = new Image();
    img.onload = () => easel(img);
    img.src = album.value[0].d;
  }

  // ---------------------------------------------------------------- turning the camera
  const fingers = new Map();
  let pinch = 0;
  layer.addEventListener('pointerdown', (e) => {
    if (bar.contains(e.target)) return;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    layer.setPointerCapture?.(e.pointerId);
  });
  layer.addEventListener('pointermove', (e) => {
    const last = fingers.get(e.pointerId);
    if (!last) return;
    if (fingers.size === 1) {
      orbit.yaw -= (e.clientX - last[0]) * 0.007;
      orbit.pitch = T.MathUtils.clamp(orbit.pitch + (e.clientY - last[1]) * 0.005, -0.25, 1.1);
    }
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 2) {
      const [a, b] = [...fingers.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) orbit.dist = T.MathUtils.clamp(orbit.dist * (pinch / d), 1.5, 9);
      pinch = d;
    }
  });
  const up = (e) => {
    fingers.delete(e.pointerId);
    pinch = 0;
  };
  layer.addEventListener('pointerup', up);
  layer.addEventListener('pointercancel', up);
  layer.addEventListener('wheel', (e) => {
    orbit.dist = T.MathUtils.clamp(orbit.dist * (1 + Math.sign(e.deltaY) * 0.08), 1.5, 9);
  }, { passive: true });
  addEventListener('resize', () => open && sizeShape());

  function place() {
    const p = together();
    aim.copy(player.position);
    if (p) aim.lerp(p.position, 0.5);
    const c = Math.cos(orbit.pitch);
    const pos = [aim.x + Math.sin(orbit.yaw) * orbit.dist * c, Math.max(aim.y + 0.25, aim.y + 0.78 + orbit.lift + Math.sin(orbit.pitch) * orbit.dist), aim.z + Math.cos(orbit.yaw) * orbit.dist * c];
    setCameraOverride?.(pos, [aim.x, aim.y + 0.78 + orbit.lift, aim.z]);
  }

  return {
    id: 'photo',
    prompt: (x, z) => (!open && near(x, z) ? '📷 Take a photo' : null),
    interact(x, z) {
      if (open) {
        if (!albumPanel.open) shoot();
        return true;
      }
      if (!near(x, z)) return false;
      enter();
      return true;
    },
    onKeyDown(e) {
      if (albumPanel.press(e.code)) return true;
      if (!open) return false;
      if (albumPanel.open) return true;
      const move = { ArrowLeft: ['yaw', -0.12], ArrowRight: ['yaw', 0.12], ArrowUp: ['lift', 0.08], ArrowDown: ['lift', -0.08] }[e.code];
      if (move) orbit[move[0]] = move[0] === 'lift' ? T.MathUtils.clamp(orbit.lift + move[1], -0.4, 0.9) : orbit.yaw + move[1];
      else if (e.repeat) return true;
      else if (e.code === 'KeyE' || e.code === 'Enter') shoot();
      else if (e.code === 'Escape') leave();
      else if (e.code === 'KeyQ') openAlbum();
      else if (e.code === 'KeyF') faceCamera();
      else if (/^Digit[1-7]$/.test(e.code)) {
        strike(Number(e.code.slice(5)) - 1);
        draw();
      }
      return true;
    },
    handleNetEvent(type) {
      if (type !== 'photo') return false;
      friendCount = 3;
      toast?.(`📷 ${getPartnerName()} is taking a photo of you two — strike a pose! (1–6)`, 3000);
      return true;
    },
    update(dt) {
      if (friendCount > 0) {
        const before = Math.ceil(friendCount);
        friendCount -= dt;
        if (Math.ceil(friendCount) !== before) chime?.([friendCount > 0 ? 880 : 1174.66]);
        if (friendCount <= 0) {
          progress.addXp(8, 'Photo together');
          progress.track('photo');
        }
      }
      if (!open) return;
      place();
      if (count > 0) {
        const before = Math.ceil(count);
        count -= dt;
        if (count <= 0) click();
        else {
          countEl.textContent = String(Math.ceil(count));
          if (Math.ceil(count) !== before) chime?.([880]);
        }
      }
    },
    open: enter,
    openAlbum,
    stop: leave,
    get active() {
      return open;
    },
    get modal() {
      return open || albumPanel.open;
    },
    posing: false,
    status: () => (album.value.length ? `${album.value.length} in your album. Poses, looks and frames` : 'Poses, looks and frames, at the photo stand or right here'),
    debug: { compose, get orbit() { return orbit; } }
  };
}
