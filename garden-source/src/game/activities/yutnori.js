// ============================================================================
// YUTNORI — the Korean New Year board game, on the straw mat by the east path.
// Throw four sticks: 1 flat side up = do (1), 2 = gae (2), 3 = geol (3), 4 = yut (4), none = mo (5).
// The marked stick alone = back-do (one step back). Yut, mo and catching a piece give another throw.
// Landing exactly on a corner or the middle opens the short cut. First to bring all pieces home wins.
// Alone you play against the little garden spirit. In a room whoever's turn it is plays on their own
// screen and sends the new state, so nothing can get out of step.
// ============================================================================
import * as T from 'three';
import { STATION_LAYOUT, YUT_TURN } from '../../../layout.js';
import { createRng, worldIsRuined } from '../../art/materials.js';
import { ball, createKit, turned } from '../../art/props/kit.js';
import { YUT_BOARD } from '../../art/props/activityPlaces.js';
import { pack, unpack, createPanel } from './panel.js';

const THROWS = { '-1': ['Back-do', 'one step back'], 1: ['Do', '1 step'], 2: ['Gae', '2 steps'], 3: ['Geol', '3 steps'], 4: ['Yut!', '4 steps and throw again'], 5: ['Mo!', '5 steps and throw again'] };
const SIDES = [
  { name: 'red', color: '#d9485a', light: '#f39aa5' },
  { name: 'blue', color: '#3d6fb5', light: '#9cc0ec' }
];

// ---------------------------------------------------------------------------- the board (pure rules, no drawing)
/** Points in the unit square, y down. 0 is home (bottom right); the outer ring runs up the right side first. */
export const NODES = (() => {
  const n = [];
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const corners = [[1, 1], [1, 0], [0, 0], [0, 1]];
  for (let c = 0; c < 4; c++) for (let i = 0; i < 5; i++) n.push(lerp(corners[c], corners[(c + 1) % 4], i / 5));
  n.push(lerp(corners[1], corners[3], 1 / 6), lerp(corners[1], corners[3], 2 / 6), [0.5, 0.5], lerp(corners[1], corners[3], 4 / 6), lerp(corners[1], corners[3], 5 / 6));
  n.push(lerp(corners[2], corners[0], 1 / 6), lerp(corners[2], corners[0], 2 / 6), lerp(corners[2], corners[0], 4 / 6), lerp(corners[2], corners[0], 5 / 6));
  return n;
})();
const upTo = (k) => Array.from({ length: k }, (_, i) => i + 1);
const ROUTES = [
  [...upTo(19), 0],
  [...upTo(5), 20, 21, 22, 23, 24, 15, 16, 17, 18, 19, 0],
  [...upTo(10), 25, 26, 22, 27, 28, 0],
  [...upTo(5), 20, 21, 22, 27, 28, 0]
];
/** A piece: r route, i place on it (-1 not started), out: home and finished. */
export const nodeOf = (p) => (p.out || p.i < 0 ? -1 : ROUTES[p.r][p.i]);
export function step(p, n) {
  if (p.out || (n < 0 && p.i < 0)) return null;
  let { r, i } = p;
  i += n;
  if (i < 0) return { r: 0, i: ROUTES[0].length - 1, out: false }; // back from the first point: standing at home
  if (i >= ROUTES[r].length) return { r, i: 0, out: true };
  const node = ROUTES[r][i];
  if (r === 0 && node === 5) r = 1;
  else if (r === 0 && node === 10) r = 2;
  else if (r === 1 && node === 22) r = 3;
  return { r, i, out: false };
}
/** Moves piece k of `side` by n (its stack moves along) and returns { pieces, caught }, or null when it cannot. */
export function move(pieces, side, k, n) {
  const from = pieces[side][k];
  const to = step(from, n);
  if (!to) return null;
  const at = nodeOf(from);
  const next = pieces.map((list) => list.map((p) => ({ ...p })));
  next[side].forEach((p, j) => {
    if (j === k || (at >= 0 && nodeOf(from) === nodeOf(p))) next[side][j] = { ...to };
  });
  const land = nodeOf(to);
  let caught = 0;
  if (land >= 0) {
    next[1 - side].forEach((p, j) => {
      if (nodeOf(p) !== land) return;
      caught += 1;
      next[1 - side][j] = { r: 0, i: -1, out: false };
    });
  }
  return { pieces: next, caught };
}
/** Pieces that may move by n; of a stack, and of those still waiting, only the first. */
export function choices(pieces, side, n) {
  const seen = new Set();
  return pieces[side].flatMap((p, k) => {
    if (!step(p, n)) return [];
    const key = nodeOf(p);
    if (seen.has(key)) return [];
    seen.add(key);
    return [k];
  });
}
export function throwSticks(random = Math.random) {
  const flat = [0, 1, 2, 3].map(() => random() < 0.5);
  const n = flat.filter(Boolean).length;
  return { flat, value: n === 0 ? 5 : n === 1 && flat[0] ? -1 : n };
}
const toGo = (p) => (p.out ? 0 : ROUTES[p.r].length - p.i);
/** What the spirit does: catch, bring home, take short cuts, stack; otherwise run with the last one. */
export function think(pieces, side, pending) {
  let best = null;
  pending.forEach((n, at) => choices(pieces, side, n).forEach((k) => {
    const res = move(pieces, side, k, n);
    const p = res.pieces[side][k];
    const node = nodeOf(p);
    const danger = node < 0 ? 0 : pieces[1 - side].filter((q) => !q.out && [1, 2, 3].some((m) => nodeOf(step(q, m) || q) === node)).length;
    const mates = node < 0 ? 0 : res.pieces[side].filter((q) => nodeOf(q) === node).length - 1;
    const score = res.caught * 7 + (p.out ? 5 : 0) + (toGo(pieces[side][k]) - toGo(p)) * 0.4 + mates * 1.2 - danger * 1.6 + (p.r !== pieces[side][k].r ? 2 : 0);
    if (!best || score > best.score) best = { score, at, k };
  }));
  return best;
}

// ---------------------------------------------------------------------------- drawing
function drawBoard(g, size, { pieces = null, marks = [], labels = false } = {}) {
  const pad = size * 0.09;
  const P = (n) => [pad + NODES[n][0] * (size - pad * 2), pad + NODES[n][1] * (size - pad * 2)];
  g.clearRect(0, 0, size, size);
  g.fillStyle = '#f4e3c0';
  g.fillRect(0, 0, size, size);
  g.strokeStyle = '#8c3b46';
  g.lineWidth = size * 0.014;
  g.strokeRect(size * 0.018, size * 0.018, size * 0.964, size * 0.964);
  g.lineWidth = size * 0.005;
  g.strokeRect(size * 0.034, size * 0.034, size * 0.932, size * 0.932);
  g.lineWidth = size * 0.007;
  g.strokeStyle = 'rgba(110, 66, 48, .65)';
  for (const [a, b] of [[0, 5], [5, 10], [10, 15], [15, 0], [5, 15], [10, 0]]) {
    g.beginPath();
    g.moveTo(...P(a));
    g.lineTo(...P(b));
    g.stroke();
  }
  NODES.forEach((_, n) => {
    const [x, y] = P(n);
    const big = [0, 5, 10, 15, 22].includes(n);
    const r = size * (big ? 0.052 : 0.03);
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = big ? '#fff6e2' : '#fffaf0';
    g.fill();
    g.lineWidth = size * 0.007;
    g.strokeStyle = big ? '#8c3b46' : '#a9785a';
    g.stroke();
    if (big) {
      g.beginPath();
      g.arc(x, y, r * 0.62, 0, Math.PI * 2);
      g.strokeStyle = '#d9a24a';
      g.stroke();
    }
  });
  if (labels) {
    g.fillStyle = '#8c3b46';
    g.font = `600 ${size * 0.028}px 'DM Sans', sans-serif`;
    g.textAlign = 'center';
    const [x, y] = P(0);
    g.fillText('HOME', x, y + size * 0.01);
  }
  for (const n of marks) {
    const [x, y] = P(n);
    g.beginPath();
    g.arc(x, y, size * 0.066, 0, Math.PI * 2);
    g.lineWidth = size * 0.015;
    g.strokeStyle = '#e8a02c';
    g.stroke();
  }
  if (!pieces) return;
  pieces.forEach((list, side) => {
    const at = new Map();
    list.forEach((p, k) => nodeOf(p) >= 0 && at.set(nodeOf(p), [...(at.get(nodeOf(p)) || []), k]));
    for (const [n, ks] of at) {
      const [x, y] = P(n);
      g.beginPath();
      g.arc(x, y, size * 0.044, 0, Math.PI * 2);
      g.fillStyle = SIDES[side].color;
      g.fill();
      g.lineWidth = size * 0.009;
      g.strokeStyle = '#fff8ee';
      g.stroke();
      g.fillStyle = '#ffffff';
      g.font = `700 ${size * 0.05}px 'DM Sans', sans-serif`;
      g.textAlign = 'center';
      g.fillText(ks.length > 1 ? `×${ks.length}` : String(ks[0] + 1), x, y + size * 0.018);
    }
  });
}

export function createYutnori({ scene, lib, fx, net, player, getWalkable, getPartner, getPartnerName, getSeatedId, setCameraOverride, progress, toast, banner, chime, releasePointer }) {
  const { x: cx, z: cz } = STATION_LAYOUT['yut-mat'];
  const y0 = getWalkable(cx, cz);
  const seatOf = () => ({ 'yut-west': 0, 'yut-east': 1 })[getSeatedId()] ?? -1;
  const panel = createPanel('side');
  const canvas = document.createElement('canvas');
  canvas.className = 'act-canvas';
  canvas.width = canvas.height = 400;
  canvas.style.cssText = 'width:200px;height:200px;border-radius:10px';
  const g2 = canvas.getContext('2d');

  // ---------------------------------------------------------------- board, pieces and sticks on the mat
  const mat = new T.Group();
  mat.position.set(cx, y0, cz);
  mat.rotation.y = YUT_TURN;
  scene.add(mat);
  const paper = document.createElement('canvas');
  paper.width = paper.height = 512;
  drawBoard(paper.getContext('2d'), 512, { labels: true });
  const map = new T.CanvasTexture(paper);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const board = new T.Mesh(new T.PlaneGeometry(YUT_BOARD * 2, YUT_BOARD * 2).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map, roughness: 0.9 }));
  board.position.y = 0.085;
  board.receiveShadow = true;
  mat.add(board);
  const boardAt = (n) => {
    const k = YUT_BOARD * 2 * 0.82;
    return [(NODES[n][0] - 0.5) * k, (NODES[n][1] - 0.5) * k];
  };
  const pieceMeshes = SIDES.map(({ color, light }, side) => Array.from({ length: 4 }, (_, k) => {
    const kit = createKit(createRng(500 + side));
    kit.add('shine', turned([[0, 0], [0.026, 0], [0.028, 0.006], [0.016, 0.016], [0.012, 0.034], [0.019, 0.044], [0.011, 0.056], [0, 0.058]], 14), color, { top: light });
    kit.add('shine', ball(0.006, 8, 6), '#ffe9a8', { at: [0, 0.06, 0] });
    const g = new T.Group();
    kit.build(g, lib.props);
    mat.add(g);
    return { g, x: 0, z: 0, k };
  }));
  const sticks = [0, 1, 2, 3].map((i) => {
    const kit = createKit(createRng(520 + i));
    // half round: bark side up is "round", the pale cut side is "flat"
    const half = new T.CylinderGeometry(0.03, 0.03, 0.34, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2);
    kit.add('wood', half, '#6d4634', { grain: 'z', shade: false });
    kit.add('wood', new T.PlaneGeometry(0.06, 0.34).rotateX(Math.PI / 2), '#ecc995', { grain: 'z', shade: false });
    for (const z of i ? [-0.1, 0, 0.1] : [0]) for (const a of i ? [0.75, -0.75] : [0.78, -0.78]) kit.add('paint', new T.PlaneGeometry(0.036, 0.006).rotateX(Math.PI / 2).rotateY(a), i ? '#a3633f' : '#c4313f', { at: [0, -0.0015, z], shade: false });
    const g = new T.Group();
    kit.build(g, lib.props);
    mat.add(g);
    return { g, from: new T.Vector3(), to: new T.Vector3(), yaw: 0, spin: 1, flat: false };
  });
  const restSticks = () => sticks.forEach((s, i) => {
    s.to.set(-0.16 + i * 0.1, 0.055, 0.82);
    s.yaw = 0.1 * (i - 1.5);
    s.flat = i % 2 === 0;
    s.g.position.copy(s.to);
    s.g.rotation.set(0, s.yaw, s.flat ? Math.PI : 0);
  });
  restSticks();
  mat.traverse((o) => o.layers.set(1));

  // ---------------------------------------------------------------- the game
  let S = null; // { pieces, turn, pending, throws, phase: 'throw'|'move'|'over', winner }
  let me = 0;
  let duo = false;
  let choosing = false;
  let waiting = 0; // time until the next automatic thing (sticks landing, the spirit thinking)
  let toss = null; // { t, value, by }
  let said = '';
  let lastSeat = -1;
  const other = () => (duo ? getPartnerName() : 'The little spirit');
  const waitingFriend = () => {
    const p = getPartner();
    return p?.avatar.player.visible && p.avatar.activeEmote === 'sit' && Math.hypot(p.position.x - cx, p.position.z - cz) < 1.8;
  };
  const tell = () => duo && net.sendEvent('yut', { S: pack(S) });

  function begin(count, withFriend, side, turn = 0) {
    S = { pieces: SIDES.map(() => Array.from({ length: count }, () => ({ r: 0, i: -1, out: false }))), turn, pending: [], throws: 1, phase: 'throw', winner: -1 };
    me = side;
    duo = withFriend;
    choosing = false;
    toss = null;
    waiting = 1.2;
    said = duo ? 'Have fun!' : 'The little spirit floats down to play';
    lookDown();
    releasePointer?.();
    panel.show('Yutnori');
    panel.view.replaceChildren(canvas);
    chime?.([392, 523.25, 659.25]);
    refresh();
  }
  function lookDown() {
    // over the shoulder of whoever sits here, down on the board
    const s = lastSeat === 1 ? 1 : -1;
    const w = (lx, ly, lz) => [cx + lx * Math.cos(YUT_TURN) + lz * Math.sin(YUT_TURN), y0 + ly, cz - lx * Math.sin(YUT_TURN) + lz * Math.cos(YUT_TURN)];
    setCameraOverride?.(w(s * 0.75 + 0.35, 1.95, 1.75), w(0.35, 0.1, 0.1));
  }
  function ask() {
    choosing = true;
    lastSeat = seatOf();
    releasePointer?.();
    const friend = waitingFriend();
    panel.show('Yutnori');
    panel.view.replaceChildren();
    panel.text(friend ? `Play with ${getPartnerName()}: how many pieces each?` : 'Play against the little garden spirit (or ask a friend to sit down): how many pieces each?');
    const go = (count) => {
      const withFriend = waitingFriend();
      begin(count, withFriend, 0);
      if (withFriend) net.sendEvent('yutStart', { count });
    };
    panel.setButtons([
      { label: '2 · quick', code: 'Digit1', main: true, run: () => go(2) },
      { label: '4 · full game', code: 'Digit2', run: () => go(4) },
      { label: 'Not now', code: 'Escape', run: () => stop(false) }
    ]);
  }
  function stop(announce = true) {
    if (!S && !choosing) return;
    if (S && duo && announce) net.sendEvent('yutEnd', {});
    S = null;
    choosing = false;
    toss = null;
    panel.hide();
    setCameraOverride?.(null);
    restSticks();
  }

  function doThrow(by, given = null) {
    const res = given || throwSticks();
    toss = { t: 0, ...res, by };
    sticks.forEach((s, i) => {
      s.from.set((i - 1.5) * 0.05, 0.35, 0.85);
      s.to.set(-0.42 + i * 0.26 + (Math.random() - 0.5) * 0.1, 0.056, 0.78 + (Math.random() - 0.5) * 0.32);
      s.yaw = (Math.random() - 0.5) * 2.2;
      s.spin = 2 + Math.floor(Math.random() * 3);
      s.flat = res.flat[i];
    });
    if (duo && by === me) net.sendEvent('yutThrow', { flat: res.flat, value: res.value });
    chime?.([330, 294]);
    refresh();
  }
  /** the sticks lie still: the thrower counts and passes the state on */
  function landed() {
    const { value, by } = toss;
    toss = null;
    chime?.(value >= 4 ? [523.25, 659.25, 880] : [440]);
    said = `${by === me ? 'You' : other()} threw ${THROWS[value][0]} — ${THROWS[value][1]}`;
    if (duo && by !== me) return refresh();
    S.pending.push(value);
    S.throws -= 1;
    if (value >= 4) S.throws += 1;
    settle();
  }
  /** what comes next: another throw, a move, or the other side */
  function settle() {
    if (S.phase !== 'over') {
      if (S.throws > 0) S.phase = 'throw';
      else {
        S.pending = S.pending.filter((n) => n > 0 || choices(S.pieces, S.turn, n).length);
        if (S.pending.length) S.phase = 'move';
        else {
          S.turn = 1 - S.turn;
          S.throws = 1;
          S.phase = 'throw';
        }
      }
    }
    waiting = 1.0;
    tell();
    refresh();
  }
  function play(at, k) {
    const n = S.pending[at];
    const res = move(S.pieces, S.turn, k, n);
    if (!res) return;
    S.pieces = res.pieces;
    S.pending.splice(at, 1);
    const who = S.turn === me ? 'You' : other();
    if (res.caught) {
      S.throws += 1;
      said = `${who} caught ${res.caught > 1 ? 'a whole stack' : 'a piece'} — throw again!`;
      chime?.([587.33, 783.99, 987.77]);
    } else if (res.pieces[S.turn][k].out) {
      said = `${who} brought ${S.turn === me ? 'a piece' : 'one'} home`;
      chime?.([659.25, 880]);
    } else chime?.([392]);
    if (S.pieces[S.turn].every((p) => p.out)) {
      S.phase = 'over';
      S.winner = S.turn;
    }
    if (S.phase !== 'over') settle();
    else {
      tell();
      over();
    }
  }
  function over() {
    const won = S.winner === me;
    said = won ? 'You won! Well played.' : `${other()} won this time.`;
    banner?.(won ? '✦ YOU WON ✦' : 'GOOD GAME', won ? `All your pieces are home before ${duo ? `${getPartnerName()}'s` : 'the little spirit'}` : `${other()} was a little faster`);
    chime?.(won ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 493.88, 440]);
    fx.burst(cx, y0 + 0.9, cz, { count: 60, colors: ['#ffd27a', '#ffb3d6', '#9cc0ec'], speed: 2, up: 3, life: 1.4, size: 0.15 });
    progress.addXp(won ? 35 : 20, 'Yutnori');
    progress.track('yut');
    refresh();
  }

  let pick = 0; // which of the waiting throws the next move uses
  function refresh() {
    if (!S) return;
    pick = Math.min(pick, Math.max(0, S.pending.length - 1));
    const mine = S.turn === me;
    const can = S.phase === 'move' && mine ? choices(S.pieces, me, S.pending[pick]) : [];
    drawBoard(g2, 400, { pieces: S.pieces, labels: true, marks: can.map((k) => nodeOf(step(S.pieces[me][k], S.pending[pick]))).filter((n) => n >= 0) });
    const home = (side) => S.pieces[side].filter((p) => p.out).length;
    panel.title(`Yutnori · you ${home(me)}, ${duo ? getPartnerName() : 'spirit'} ${home(1 - me)} of ${S.pieces[0].length} home`);
    panel.text(`${said}${S.phase === 'over' ? '' : toss ? '' : mine ? S.phase === 'throw' ? ' · Your throw!' : ' · Choose a piece' : ` · ${other()}'s turn`}`);
    const leave = { label: 'Stand up', code: 'Escape', run: () => stop() };
    if (S.phase === 'over') {
      panel.setButtons([{ label: 'Play again', code: 'KeyE', main: true, run: () => {
        const count = S.pieces[0].length;
        if (duo) net.sendEvent('yutStart', { count });
        begin(count, duo, duo ? 0 : me);
      } }, leave]);
    } else if (toss || !mine) panel.setButtons([leave]);
    else if (S.phase === 'throw') panel.setButtons([{ label: `Throw the sticks${S.throws > 1 ? ` (${S.throws} left)` : ''}`, code: 'KeyE', main: true, run: () => !toss && doThrow(me) }, leave]);
    else {
      panel.setButtons([
        ...(S.pending.length > 1 ? S.pending.map((n, i) => ({ label: `${THROWS[n][0].replace('!', '')} ${n}`, code: `Key${'ZXCVB'[i]}`, on: i === pick, off: !choices(S.pieces, me, n).length, run: () => { pick = i; refresh(); } })) : []),
        ...can.map((k) => {
          const p = S.pieces[me][k];
          const stack = nodeOf(p) >= 0 ? S.pieces[me].filter((q) => nodeOf(q) === nodeOf(p)).length : 1;
          return { label: p.i < 0 ? 'New piece' : stack > 1 ? `Stack of ${stack}` : `Piece ${k + 1}`, code: `Digit${k + 1}`, main: true, run: () => play(pick, k) };
        }),
        ...(can.length ? [] : [{ label: 'Skip this throw', code: 'KeyE', run: () => { S.pending.splice(pick, 1); settle(); } }]),
        leave
      ]);
    }
  }

  const validState = (v) => {
    if (!v || !Array.isArray(v.pieces) || v.pieces.length !== 2 || !Array.isArray(v.pending)) return null;
    const piece = (p) => {
      const r = T.MathUtils.clamp(p?.r | 0, 0, 3);
      return { r, i: T.MathUtils.clamp(p?.i | 0, -1, ROUTES[r].length - 1), out: !!p?.out };
    };
    return {
      pieces: v.pieces.map((l) => (Array.isArray(l) ? l : []).slice(0, 4).map(piece)),
      turn: v.turn ? 1 : 0,
      pending: v.pending.slice(0, 8).filter((n) => Object.hasOwn(THROWS, String(n))),
      throws: T.MathUtils.clamp(v.throws | 0, 0, 9),
      phase: ['throw', 'move', 'over'].includes(v.phase) ? v.phase : 'throw',
      winner: v.winner | 0
    };
  };

  const v = new T.Vector3();
  return {
    id: 'yut',
    prompt() {
      if (S || choosing) return null;
      return seatOf() >= 0 ? (waitingFriend() ? `🎲 Play yutnori with ${getPartnerName()}` : '🎲 Play yutnori') : null;
    },
    interact() {
      if (S || choosing) return panel.press('KeyE') || true;
      if (seatOf() < 0) return false;
      ask();
      return true;
    },
    onKeyDown: (e) => panel.press(e.code),
    handleNetEvent(type, p) {
      switch (type) {
        case 'yutStart':
          if (seatOf() >= 0) {
            lastSeat = seatOf();
            begin(T.MathUtils.clamp(p.count | 0, 2, 4), true, 1);
            toast?.(`🎲 ${getPartnerName()} started a game — they throw first`, 2800);
          } else {
            net.sendEvent('yutEnd', {});
          }
          return true;
        case 'yutThrow':
          if (S && duo && S.turn !== me && Array.isArray(p.flat) && Object.hasOwn(THROWS, String(p.value))) doThrow(1 - me, { flat: [0, 1, 2, 3].map((i) => !!p.flat[i]), value: Number(p.value) });
          return true;
        case 'yut': {
          const next = S && duo && validState(unpack(p.S));
          if (next) {
            const wasOver = S.phase === 'over';
            const before = JSON.stringify(S.pieces);
            S = next;
            if (toss) landedQuietly();
            if (before !== JSON.stringify(S.pieces)) chime?.([392]);
            if (S.phase === 'over' && !wasOver) over();
            else refresh();
          }
          return true;
        }
        case 'yutEnd':
          if (S && duo) {
            stop(false);
            toast?.(`🎲 ${getPartnerName()} left the game`, 2600);
          }
          return true;
        default:
          return false;
      }
    },
    onPeerLeave() {
      if (S && duo) stop(false);
    },
    update(dt, t) {
      mat.visible = !worldIsRuined() && Math.hypot(player.position.x - cx, player.position.z - cz) < 30;
      if (!mat.visible) return;
      if ((S || choosing) && seatOf() < 0) return stop();
      // sticks in the air
      if (toss) {
        toss.t += dt;
        const u = Math.min(1, toss.t / 0.95);
        sticks.forEach((s, i) => {
          const k = Math.min(1, u * (1.12 - i * 0.03));
          s.g.position.lerpVectors(s.from, s.to, k);
          s.g.position.y += Math.sin(k * Math.PI) * (0.62 + i * 0.05);
          const face = s.flat ? Math.PI : 0;
          s.g.rotation.set((1 - k) * s.spin * 2.1, s.yaw * k, face + (1 - k) * s.spin * Math.PI);
          if (k >= 1) s.g.rotation.set(0, s.yaw, face);
        });
        if (toss.t > 1.25) landed();
      } else if (S && !duo && S.turn !== me && S.phase !== 'over') {
        waiting -= dt;
        if (waiting <= 0) {
          if (S.phase === 'throw') doThrow(S.turn);
          else {
            const best = think(S.pieces, S.turn, S.pending);
            if (best) play(best.at, best.k);
            else {
              S.pending = [];
              settle();
            }
          }
        }
      }
      // pieces glide to their points; waiting ones stand beside the board, finished ones on the other side
      pieceMeshes.forEach((list, side) => list.forEach((m, k) => {
        const p = S?.pieces[side][k];
        const n = p ? nodeOf(p) : -1;
        m.g.visible = !S || !!p;
        const s = side === 0 ? -1 : 1;
        let [x, z, y] = [s * 0.63, -0.3 + k * 0.1, 0.052];
        if (p?.out) [x, z] = [s * 0.63, 0.24 + k * 0.08];
        else if (n >= 0) {
          [x, z] = boardAt(n);
          y = 0.086;
          const below = S.pieces[side].slice(0, k).filter((q) => nodeOf(q) === n).length;
          y += below * 0.04;
        }
        const e = 1 - Math.exp(-dt * 7);
        const far = Math.hypot(x - m.x, z - m.z);
        m.x += (x - m.x) * e;
        m.z += (z - m.z) * e;
        m.g.position.set(m.x, y + Math.min(0.12, far * 0.5), m.z);
      }));
    },
    stop,
    get active() {
      return !!S || choosing;
    },
    modal: false,
    posing: false,
    status: () => 'Korean board game for two · sit on the mat by the east path (or play the little spirit)',
    debug: { get S() { return S; }, get toss() { return toss; }, set(next) { S = { ...S, ...next }; refresh(); } }
  };

  function landedQuietly() {
    toss = null;
    sticks.forEach((s) => {
      s.g.position.copy(s.to);
      s.g.rotation.set(0, s.yaw, s.flat ? Math.PI : 0);
    });
  }
}
