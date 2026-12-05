// ============================================================================
// GAME ORCHESTRATOR — wires abilities, combat, collectibles, co-op puzzles, progression,
// HUD and two-player networking into the existing garden.
// ============================================================================
import * as T from 'three';
import { createNet, makeRoomCode, normalizeRoomCode, onlineAvailable } from './net.js';
import { createAbilities, UMBRELLA_COLORS, STAMINA_MAX } from './abilities.js';
import { createCombat, KITS } from './combat.js';
import { createCollectibles, LETTER_NOTES } from './collect.js';
import { createCoop } from './coop.js';
import { createProgress } from './progress.js';
import { createHud } from './hud.js';
import { createFx } from './fx.js';
import { createRemotePlayer } from './remote.js';

/**
 * ctx (from main.js):
 *  scene, camera, player, keys, lib, textures, reduced, mobile,
 *  getGround(x,z), getWalkable(x,z), isFree(x,z), findFree(x,z,r), isBlocked(x,z),
 *  heroSites, getYaw(), getAvatarApi(), setLocalRole(role), avatarFactories {girl,boy},
 *  onKnockback(vx,vz), spawnSkyLantern(x,y,z), toast(text,ms), banner(sub,title), chime(freqs),
 *  closeOtherPanels(), getWardrobe()
 */
export function createGame(ctx) {
  const { scene, camera, player, keys } = ctx;
  const progress = createProgress({
    onXp: (amount) => {
      fx.floatText(player.position.x, player.position.y + 2.1, player.position.z, `+${amount} XP`, 'fx-xp');
      refreshHud();
    },
    onLevelUp: (level, unlocks) => {
      ctx.banner('BLOOM LEVEL UP', `Bloom Level ${level}${unlocks.length ? ` · ${unlocks[0].name} umbrella` : ''}`);
      ctx.chime([523.25, 659.25, 783.99, 1046.5]);
      fx.ring(player.position.x, player.position.y + 0.2, player.position.z, 1.6, { colors: ['#f5d292', '#ffd6e8', '#c99eff'], count: 80 });
    },
    onDailyDone: (task) => ctx.toast(`✦ Daily task done: ${task.text}`, 3200),
    onAllDailies: () => ctx.banner('ALL DAILY TASKS DONE', 'See you tomorrow, little garden'),
    onQuestStep: (step, done) => {
      ctx.chime([440, 554.37, 659.25, 880]);
      if (done) finaleCelebration();
      else ctx.toast(`♡ Quest step complete! Next: ${progress.currentQuest().title}`, 3800);
      refreshHud();
    }
  });
  let role = progress.state.role || 'girl';
  if (role !== 'girl') ctx.setLocalRole(role);

  const fx = createFx(scene, camera, { glowTex: null });
  fx.points.layers.set(1);

  // ------------------------------------------------------------ world sites
  const updraftSites = [
    { ...ctx.findFree(14.5, -3.5, 1.6), height: 7.5 },
    { ...ctx.findFree(-15.5, 9.5, 1.6), height: 7 },
    { ...ctx.findFree(5.5, -17.5, 1.6), height: 8 }
  ];
  const patches = [
    { ...ctx.findFree(18, 4, 2), r: 4.5, max: 3 },
    { ...ctx.findFree(-18.5, -2, 2), r: 4.5, max: 3 }
  ];

  const abilities = createAbilities({
    scene,
    player,
    keys,
    getGround: ctx.getWalkable,
    updraftSites,
    onJump: () => ctx.chime([660]),
    onUpdraft: () => {
      progress.track('updraft');
      fx.ring(player.position.x, player.position.y, player.position.z, 1.2, { colors: ['#ffd9ec', '#ffffff'], count: 40 });
    },
    sprintHeld: () => sprintHeld,
    jumpHeld: () => false
  });
  abilities.updraftObjects.forEach((o) => o.layers.set(1));
  {
    const def = UMBRELLA_COLORS.find((u) => u.id === progress.state.umbrella) || UMBRELLA_COLORS[0];
    abilities.setUmbrellaColor(def);
  }

  // ------------------------------------------------------------ partner
  let remote = null;
  let partnerId = null;

  function players() {
    const list = [{ id: net.myId || 'me', x: player.position.x, y: player.position.y, z: player.position.z, local: true }];
    if (remote && remote.avatar.player.visible) {
      const p = remote.position;
      list.push({ id: partnerId, x: p.x, y: p.y, z: p.z, local: false });
    }
    return list;
  }
  const isGuest = () => net.connected && !net.isHost && !!partnerId;
  const isOnline = () => net.connected && !!partnerId;

  // ------------------------------------------------------------ combat
  const combat = createCombat({
    scene,
    fx,
    getGround: ctx.getGround,
    patches,
    getPlayers: players,
    onLocalHit: (nx, nz) => playerHit(nx, nz),
    onRemoteHit: (id, nx, nz) => net.sendEvent('hitYou', { nx, nz }),
    onKill: (s, byLocal) => {
      rewardKill(s.x, s.z);
      net.sendEvent('kill', { x: s.x, z: s.z });
    },
    onReaction: (x, y, z) => {
      celebrateReaction(x, y, z);
      net.sendEvent('reaction', { x, y, z });
    },
    net: {
      isGuest,
      isOnline,
      sendDamage: (id, dmg, el, knock) => net.sendEvent('dmg', { id, dmg, el, knock }),
      sendFx: (f) => net.sendEvent('fx', f),
      sendSnapshot: (arr) => net.sendShared('sprites', arr)
    }
  });
  [combat.meshes.bodies, combat.meshes.faces, combat.meshes.knots].forEach((m) => m.layers.set(1));

  function playerHit(nx, nz) {
    ctx.onKnockback(nx * 5, nz * 5);
    abilities.knockback(14);
    hud.frostHit();
    ctx.chime([196, 174.61]);
  }
  function rewardKill(x, z) {
    progress.addXp(12, 'Snow Sprite');
    progress.track('sprites');
    progress.bumpStat('sprites');
  }
  function celebrateReaction(x, y, z) {
    fx.burst(x, y, z, { count: 90, colors: ['#ffb3d6', '#ffd27a', '#fff6c8', '#ff8fbd'], speed: 5, up: 3, life: 1.4, size: 0.32 });
    fx.ring(x, y - 0.3, z, 2.4, { colors: ['#ffd27a', '#ffb3d6'], count: 70 });
    ctx.banner('✦ FIREFLY BLOOM ✦', 'Petals and lantern light, together');
    ctx.chime([523.25, 783.99, 1046.5]);
    progress.addXp(20, 'Firefly Bloom');
    progress.track('reaction');
    progress.bumpStat('reactions');
  }

  // ------------------------------------------------------------ collectibles
  const collect = createCollectibles({
    scene,
    fx,
    getGround: ctx.getGround,
    isFree: ctx.isFree,
    updrafts: abilities.updrafts,
    getState: () => progress.collectedState(),
    onCollect: (kind, id, local) => {
      if (kind === 'mote') {
        progress.markMote(id);
        progress.addXp(5, 'Blossom Mote');
        progress.track('motes');
        ctx.chime([880 + Math.random() * 120]);
      } else if (kind === 'crystal') {
        progress.markCrystal(id);
        progress.addXp(30, 'Frost Crystal');
        progress.questEvent('crystal');
        ctx.banner('FROST CRYSTAL', local ? 'Caught mid-air ✦' : 'Your partner caught one ✦');
        ctx.chime([987.77, 1318.5]);
      } else if (kind === 'letter') {
        progress.markLetter(id);
        progress.addXp(40, 'Lost Letter');
        ctx.banner('LOST LETTER', LETTER_NOTES[id % LETTER_NOTES.length]);
        ctx.chime([523.25, 659.25, 783.99]);
      }
      if (local) net.sendEvent('collect', { kind, id });
      refreshHud();
    }
  });

  // ------------------------------------------------------------ co-op puzzles
  const coop = createCoop({
    scene,
    fx,
    lib: ctx.lib,
    getGround: ctx.getGround,
    findFree: ctx.findFree,
    getPlayers: players,
    isAuthority: () => !isGuest(),
    isCoop: () => !!partnerId,
    toast: (t) => ctx.toast(t, 3400),
    net: { send: (type, p) => net.sendEvent(type, p) },
    onSolved: (kind, info, local) => {
      progress.track('puzzle');
      progress.bumpStat('puzzles');
      if (kind === 'stones') {
        progress.questEvent('stones');
        progress.addXp(60, 'Twin Stones');
        ctx.banner('TWIN STONES AWAKEN', 'A starlight chest rises between them');
      } else {
        progress.questEvent('lanterns');
        progress.addXp(35, 'Paired Lanterns');
        ctx.banner('PAIRED LANTERNS', info.all ? 'Every pair glows tonight ♡' : 'One more pair shines');
      }
      ctx.chime([392, 523.25, 659.25, 783.99]);
      if (local && kind === 'lanternPair') net.sendEvent('solved', { kind, info });
    }
  });
  coop.objects.forEach((o) => o.traverse?.((q) => q.layers.set(1)));

  // ------------------------------------------------------------ networking
  const room = { code: null, partner: false, mode: null, error: '', prefill: '', online: onlineAvailable() };
  let myShrineWishAt = -99;
  let partnerShrineWishAt = -99;

  const net = createNet({
    onStatus: () => refreshHud(),
    onPeerJoin: ({ id, role: pr }) => {
      if (partnerId && partnerId !== id && remote) return;
      partnerId = id;
      remote?.dispose();
      remote = createRemotePlayer(scene, camera, ctx.avatarFactories, pr || 'girl', { reduced: ctx.reduced });
      room.partner = true;
      sendHello();
      ctx.toast('♡ Your partner stepped into the garden', 3600);
      ctx.chime([523.25, 659.25, 783.99, 1046.5]);
      progress.questEvent('meet');
      refreshHud();
    },
    onPeerLeave: (id) => {
      if (id !== partnerId) return;
      remote?.dispose();
      remote = null;
      partnerId = null;
      room.partner = false;
      combat.adoptMirror();
      ctx.toast('Your partner left the garden for now', 3200);
      refreshHud();
    },
    onPeerState: (id, s) => {
      if (id === partnerId && remote) remote.setState(s);
    },
    onShared: (key, v) => {
      if (key === 'sprites' && isGuest()) combat.applySnapshot(v || []);
    },
    onEvent: (type, p, from) => handleEvent(type, p || {}, from)
  });

  function sendHello() {
    net.sendEvent('hello', { role, wardrobe: ctx.getWardrobe(), umbrella: progress.state.umbrella });
  }

  function handleEvent(type, p, from) {
    const now = performance.now() / 1000;
    switch (type) {
      case 'hello':
        if (remote && p.role && p.role !== remote.role) {
          remote.dispose();
          remote = createRemotePlayer(scene, camera, ctx.avatarFactories, p.role, { reduced: ctx.reduced });
        }
        remote?.setWardrobe(p.wardrobe);
        remote?.setUmbrella(p.umbrella);
        break;
      case 'wardrobe':
        remote?.setWardrobe(p);
        break;
      case 'umbrella':
        remote?.setUmbrella(p.id);
        break;
      case 'fx':
        combat.cast(p.role, p.which, { x: p.x, y: p.y, z: p.z }, { x: p.dx, z: p.dz }, now, { remote: true });
        break;
      case 'dmg':
        if (!isGuest()) combat.applyDamage(p.id, p.dmg, p.el, false, now, p.knock);
        break;
      case 'kill':
        rewardKill(p.x, p.z);
        break;
      case 'reaction':
        celebrateReaction(p.x, p.y, p.z);
        break;
      case 'hitYou':
        playerHit(p.nx, p.nz);
        break;
      case 'collect':
        collect.remotePickup(p.kind, p.id);
        break;
      case 'lanternLit':
        coop.lightLantern(p.i, from, now, false);
        break;
      case 'solved':
        coop.remoteSolved(p.kind, p.info || {});
        break;
      case 'shrineWish':
        partnerShrineWishAt = now;
        if (now - myShrineWishAt < 8) triggerFinale(true);
        else ctx.toast('🏮 Your partner released a lantern at the shrine — join them!', 4200);
        break;
      case 'finale':
        triggerFinale(false);
        break;
      default:
        break;
    }
  }

  let finaleDone = false;
  function triggerFinale(announce) {
    if (finaleDone) return;
    finaleDone = true;
    if (announce) net.sendEvent('finale', {});
    progress.questEvent('finale');
    const s = ctx.heroSites.blossomGrove;
    for (let i = 0; i < 10; i++) {
      setTimeout(() => {
        const a = Math.random() * Math.PI * 2;
        const r = 1.5 + Math.random() * 3.5;
        ctx.spawnSkyLantern(s.x + Math.cos(a) * r, ctx.getGround(s.x, s.z) + 1, s.z + Math.sin(a) * r);
      }, i * 260);
    }
    fx.ring(s.x, ctx.getGround(s.x, s.z) + 0.3, s.z, 4, { colors: ['#ffd27a', '#ffb3d6', '#fff6c8'], count: 140, size: 0.34, up: 3.2 });
    ctx.banner('✦ TOGETHER ✦', 'Two lanterns, one wish');
    setTimeout(() => (finaleDone = false), 15000);
  }

  function finaleCelebration() {
    ctx.banner('A GARDEN FOR TWO', 'Quest complete ♡ The Aurora Silk umbrella is yours');
    const aurora = UMBRELLA_COLORS.find((u) => u.id === 'aurora');
    if (aurora) {
      progress.setUmbrella('aurora');
      abilities.setUmbrellaColor(aurora);
      net.sendEvent('umbrella', { id: 'aurora' });
    }
  }

  // ------------------------------------------------------------ HUD
  const hud = createHud({
    onOpen: () => ctx.closeOtherPanels(),
    onJump: () => abilities.requestJump(),
    onSkill: (which) => castLocal(which),
    onRole: (r) => setRole(r),
    onCreate: async () => {
      hud.setError('');
      try {
        const code = makeRoomCode();
        await net.connect(code, { role }, { create: true });
        room.code = net.roomCode;
        room.mode = net.mode;
        history.replaceState(null, '', `${location.pathname}?room=${room.code}`);
      } catch (e) {
        hud.setError(e.message || 'Could not create the room');
      }
      refreshHud();
    },
    onJoin: async (raw) => {
      const code = normalizeRoomCode(raw);
      if (code.length !== 5) {
        hud.setError('Room codes have 5 letters/numbers');
        return;
      }
      hud.setError('');
      try {
        await net.connect(code, { role }, { create: false });
        room.code = net.roomCode;
        room.mode = net.mode;
        history.replaceState(null, '', `${location.pathname}?room=${room.code}`);
      } catch (e) {
        hud.setError(e.message || 'Could not join that room');
      }
      refreshHud();
    },
    onLeave: async () => {
      await net.disconnect();
      room.code = null;
      room.partner = false;
      partnerId = null;
      remote?.dispose();
      remote = null;
      history.replaceState(null, '', location.pathname);
      refreshHud();
    },
    onUmbrella: (id) => {
      const def = UMBRELLA_COLORS.find((u) => u.id === id);
      if (!def || progress.state.level < def.level) return;
      progress.setUmbrella(id);
      abilities.setUmbrellaColor(def);
      net.sendEvent('umbrella', { id });
      refreshHud();
    }
  });

  function setRole(r) {
    if (r === role) return;
    role = r;
    progress.setRole(r);
    ctx.setLocalRole(r);
    const def = UMBRELLA_COLORS.find((u) => u.id === progress.state.umbrella) || UMBRELLA_COLORS[0];
    abilities.setUmbrellaColor(def);
    sendHello();
    refreshHud();
  }

  function refreshHud() {
    hud.setData({ role, progress: progress.state, quest: progress.currentQuest(), room, counts: collect.counts() });
  }

  // join from ?room=CODE links
  const urlRoom = normalizeRoomCode(new URLSearchParams(location.search).get('room'));
  if (urlRoom.length === 5) room.prefill = urlRoom;

  function castLocal(which) {
    const yaw = ctx.getYaw();
    const facing = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    const ok = combat.cast(role, which, player.position, facing, performance.now() / 1000);
    if (ok) {
      if (which !== 'basic') progress.track('skills');
      // turn to face the attack direction
      player.rotation.y = Math.atan2(facing.x, facing.z);
      if (which === 'burst') ctx.chime([392, 523.25, 783.99]);
      else if (which === 'skill') ctx.chime([523.25, 659.25]);
    }
    return ok;
  }

  let sprintHeld = false;
  refreshHud();

  const v3 = new T.Vector3();
  let hudTimer = 0;

  return {
    debug: { coop, combat, collect, patches, updraftSites, isGuest },
    abilities,
    combat,
    progress,
    hud,
    net,
    get role() {
      return role;
    },
    get partner() {
      return remote;
    },
    /** keyboard: return true if the game consumed the key */
    onKeyDown(e) {
      if (e.code === 'Space') {
        abilities.requestJump();
        return true;
      }
      if (e.code === 'KeyQ') return castLocal('skill'), true;
      if (e.code === 'KeyR') return castLocal('burst'), true;
      if (e.code === 'KeyX') return castLocal('basic'), true;
      if (e.code === 'KeyB') {
        hud.toggleAdventure();
        if (room.prefill && !room.code) hud.openAdventure('together');
        return true;
      }
      return false;
    },
    tapAttack() {
      return castLocal('basic');
    },
    /** E pressed: puzzle lanterns first */
    interact() {
      return coop.tryInteract(player.position.x, player.position.z, net.myId || 'me', performance.now() / 1000);
    },
    interactPrompt() {
      return coop.nearLantern(player.position.x, player.position.z) ? 'Light the paired lantern' : null;
    },
    onWishLantern(x, z) {
      progress.track('lantern');
      const s = ctx.heroSites.blossomGrove;
      if (Math.hypot(x - s.x, z - s.z) < 7 && partnerId) {
        const now = performance.now() / 1000;
        myShrineWishAt = now;
        net.sendEvent('shrineWish', {});
        if (now - partnerShrineWishAt < 8) triggerFinale(true);
        else ctx.toast('🏮 Lantern released — your partner has a few seconds to release theirs!', 4200);
      }
    },
    onFeedKoi() {
      progress.track('koi');
    },
    onWardrobeChanged() {
      net.sendEvent('wardrobe', ctx.getWardrobe());
    },
    openTogetherIfInvited() {
      if (room.prefill && !room.code) hud.openAdventure('together');
    },
    speedMul(moving) {
      return abilities.speedMul(moving);
    },
    updateVertical(dt, t, groundY) {
      return abilities.update(dt, t, groundY);
    },
    update(dt, t, localSpeed) {
      fx.update(dt);
      combat.update(dt, t);
      coop.update(dt, t);
      collect.update(dt, t, player.position.x, player.position.y, player.position.z);
      remote?.update(dt, t);
      if (net.connected) {
        net.sendState([
          +player.position.x.toFixed(2),
          +player.position.y.toFixed(2),
          +player.position.z.toFixed(2),
          +player.rotation.y.toFixed(2),
          +localSpeed.toFixed(2),
          abilities.flags()
        ]);
      }
      // HUD: stamina ring beside the character
      v3.set(player.position.x, player.position.y + 1.25, player.position.z).project(camera);
      const sx = (v3.x * 0.5 + 0.5) * innerWidth + 46;
      const sy = (-v3.y * 0.5 + 0.5) * innerHeight;
      hud.setStamina(abilities.stamina, STAMINA_MAX, sx, sy, abilities.stamina < STAMINA_MAX - 0.5);
      hudTimer -= dt;
      if (hudTimer <= 0) {
        hudTimer = 0.1;
        hud.setCooldowns(combat.cooldowns);
      }
    }
  };
}
