// ============================================================================
// GAME ORCHESTRATOR — wires abilities, combat, collectibles, co-op puzzles,
// hangout RPG activities, progression, HUD and two-player Firebase networking.
// ============================================================================
import * as T from 'three';
import { cataclysmUniforms } from '../art/materials.js';
import { createNet, makeRoomCode, normalizeRoomCode, onlineAvailable, watchGlobalWorldState, setGlobalWorldState } from './net.js';
import { createAbilities, UMBRELLA_COLORS, STAMINA_MAX } from './abilities.js';
import { createCombat } from './combat.js';
import { createCollectibles, LETTER_NOTES } from './collect.js';
import { createCoop } from './coop.js';
import { createProgress } from './progress.js';
import { createHud } from './hud.js';
import { createFx } from './fx.js';
import { createRemotePlayer } from './remote.js';
import { createHangout } from './hangout.js';
import { createSwanBoat } from './swanBoat.js';
import { createHotBalloon } from './hotBalloon.js';
import { createSecretFireworks } from './secretFireworks.js';
import { createMoonIsland } from './moonIsland.js';
import { createChristmas, isFestivalActive } from './christmas.js';
import { createHandHold } from './handHold.js';
import { createFlowerCrowns } from './flowerCrown.js';
import { ROLES, roleInfo } from './roles.js';
import { createSnowman } from './snowman.js';
import { createTeaCeremony } from './teaCeremony.js';
import { createHideSeek } from './hideSeek.js';
import { createConstellations } from './constellations.js';
import { createActivities } from './activities/index.js';
import { createVoiceChat } from './voiceChat.js';
import { SHARED_ROOMS, activeProfile } from '../profile.js';

export function createGame(ctx) {
  const { scene, camera, player, keys } = ctx;
  const progress = createProgress({
    onXp: (amount) => {
      fx.floatText(player.position.x, player.position.y + 2.1, player.position.z, `+${amount} XP`, 'fx-xp');
      refreshHud();
    },
    onLevelUp: (level, unlocks) => {
      ctx.banner('Level up', `Level ${level}${unlocks.length ? ` and the ${unlocks[0].name} umbrella` : ''}`);
      ctx.chime([523.25, 659.25, 783.99, 1046.5]);
      fx.ring(player.position.x, player.position.y + 0.2, player.position.z, 1.6, { colors: ['#f5d292', '#8be9fd', '#c99eff'], count: 80 });
    },
    onDailyDone: (task) => ctx.toast(`✦ Daily challenge complete: ${task.text}`, 3200),
    onAllDailies: () => ctx.banner('All daily tasks done', '+80 XP'),
    onQuestStep: (step, done) => {
      ctx.chime([440, 554.37, 659.25, 880]);
      if (done) finaleCelebration();
      else ctx.toast(`✦ Quest step complete! Next: ${progress.currentQuest().title}`, 3800);
      refreshHud();
    }
  });
  let role = Object.hasOwn(ROLES, progress.state.role) ? progress.state.role : 'girl';
  if (role !== 'girl') ctx.setLocalRole(role);

  const fx = createFx(scene, camera, { glowTex: null });
  fx.points.layers.set(1);

  const updraftSites = [
    { ...ctx.findFree(14.5, -3.5, 1.6), height: 7.5 },
    { ...ctx.findFree(-15.5, 9.5, 1.6), height: 7 },
    { ...ctx.findFree(5.5, -17.5, 1.6), height: 8 }
  ];
  const patches = [
    { ...ctx.findFree(28.5, 19.5, 2), r: 4.5, max: 3 }, // east meadow, clear of the festival tree
    { ...ctx.findFree(-18.5, -2, 2), r: 4.5, max: 3 }
  ];

  let sprintHeld = false;
  const abilities = createAbilities({
    scene,
    player,
    keys,
    getGround: ctx.getWalkable,
    updraftSites,
    onJump: () => {
      ctx.getAvatarApi?.()?.setEmote?.('stop');
      ctx.chime([660]);
    },
    onUpdraft: () => {
      progress.track('updraft');
      fx.ring(player.position.x, player.position.y, player.position.z, 1.2, { colors: ['#8be9fd', '#ffffff'], count: 40 });
    },
    sprintHeld: () => sprintHeld,
    jumpHeld: () => false
  });
  abilities.updraftObjects.forEach((o) => o.layers.set(1));
  {
    const def = UMBRELLA_COLORS.find((u) => u.id === progress.state.umbrella) || UMBRELLA_COLORS[0];
    abilities.setUmbrellaColor(def);
  }

  let remote = null;
  let partnerId = null;

  function getMyName() {
    return progress.state.playerName || roleInfo(role).name;
  }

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

  const combat = createCombat({
    scene,
    fx,
    getGround: ctx.getGround,
    patches,
    getPlayers: players,
    onLocalHit: (nx, nz) => playerHit(nx, nz),
    onRemoteHit: (id, nx, nz) => net.sendEvent('hitYou', { nx, nz }),
    onKill: (s) => {
      rewardKill(s);
      net.sendEvent('kill', { x: s.x, z: s.z, boss: !!s.boss });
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
    if (swanBoat.isLocalAboard() || hotBalloon.isLocalAboard()) return; // safe while riding
    ctx.onKnockback(nx * 5, nz * 5);
    abilities.knockback(14);
    hud.frostHit();
    ctx.chime([196, 174.61]);
  }
  function rewardKill(s) {
    progress.addXp(s?.boss ? 45 : 12, s?.boss ? 'Frost Sovereign' : 'Snow Sprite');
    progress.track('sprites');
    progress.bumpStat('sprites');
  }
  function celebrateReaction(x, y, z) {
    fx.burst(x, y, z, { count: 90, colors: ['#8be9fd', '#ffd27a', '#fff6c8', '#ffb3d6'], speed: 5, up: 3, life: 1.4, size: 0.32 });
    fx.ring(x, y - 0.3, z, 2.4, { colors: ['#ffd27a', '#8be9fd'], count: 70 });
    ctx.banner('Starlight combo', 'Petal magic & royal lantern light surge!');
    ctx.chime([523.25, 783.99, 1046.5]);
    progress.addXp(20, 'Starlight Combo');
    progress.track('reaction');
    progress.bumpStat('reactions');
  }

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
        progress.addXp(30, 'Sky Crystal');
        progress.questEvent('crystal');
        ctx.banner('Sky crystal', local ? 'Caught in mid-air' : `${remote?.name || 'Party member'} caught one`);
        ctx.chime([987.77, 1318.5]);
      } else if (kind === 'letter') {
        progress.markLetter(id);
        progress.addXp(40, 'Lost Note');
        ctx.banner('Garden note', LETTER_NOTES[id % LETTER_NOTES.length]);
        ctx.chime([523.25, 659.25, 783.99]);
      }
      if (local) net.sendEvent('collect', { kind, id });
      refreshHud();
    }
  });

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
        ctx.banner('Twin stones awaken', 'A starlight chest rises between them!');
      } else {
        progress.questEvent('lanterns');
        progress.addXp(35, 'Paired Lanterns');
        ctx.banner('Paired lanterns', info.all ? 'Every lantern pair shines across the garden' : 'Another lantern pair glows!');
      }
      ctx.chime([392, 523.25, 659.25, 783.99]);
      if (local && kind === 'lanternPair') net.sendEvent('solved', { kind, info });
    }
  });
  coop.objects.forEach((o) => o.traverse?.((q) => q.layers.set(1)));

  const room = { code: null, partner: false, partnerName: '', mode: null, error: '', prefill: '', online: onlineAvailable() };
  let myShrineWishAt = -99;
  let partnerShrineWishAt = -99;

  let backTimer = null;
  const namesById = new Map(); // somebody who comes back has their name at once
  const net = createNet({
    onStatus: () => refreshHud(),
    onPeerJoin: ({ id, role: pr }) => {
      if (partnerId && partnerId !== id && remote) return;
      partnerId = id;
      remote?.dispose();
      remote = createRemotePlayer(scene, camera, ctx.avatarFactories, pr || 'girl', { reduced: ctx.reduced, name: namesById.get(id) });
      room.partner = true;
      room.partnerName = remote.name;
      net.sendEvent('hsCancel', {}); // a round they still think is running
      shareWithPartner();
      ctx.toast('✦ Your friend stepped into the garden!', 3600);
      ctx.chime([523.25, 659.25, 783.99, 1046.5]);
      progress.questEvent('meet');
      refreshHud();
    },
    onPeerBack: () => {
      shareWithPartner();
      hangout.syncChat();
    },
    onBack: () => {
      if (!partnerId) return;
      sendHello();
      // first hear what happened meanwhile, then tell
      clearTimeout(backTimer);
      backTimer = setTimeout(() => {
        if (!partnerId) return;
        shareWithPartner();
        hangout.syncChat();
      }, 1500);
    },
    onLink: (up) => ctx.toast(up ? 'You are back in the room' : 'Your internet dropped. Trying to come back…', up ? 2600 : 6000),
    onPeerLeave: (id) => {
      if (id !== partnerId) return;
      voice?.onPeerLeave();
      swanBoat.setPartnerSeat(-1);
      hotBalloon.setPartnerSeat(-1);
      const who = remote?.name || 'Your friend';
      remote?.dispose();
      remote = null;
      partnerId = null;
      room.partner = false;
      room.partnerName = '';
      combat.adoptMirror();
      activities.onPeerLeave();
      ctx.toast(`${who} left the room for now`, 3200);
      refreshHud();
    },
    onPeerState: (id, s) => {
      if (id === partnerId && remote) remote.setState(s);
    },
    onShared: (key, v) => {
      if (key === 'sprites' && isGuest()) combat.applySnapshot(v || []);
      if (key === 'swanBoat') swanBoat.applyRemoteState(v);
      if (key === 'boatPedal') swanBoat.applyPartnerPedal(v);
      if (key === 'hotBalloon') hotBalloon.applyRemoteState(v);
      if (key === 'campfire') moonIsland.applyShared(v);
      if (key === 'xmas') christmas?.applyShared(v);
      if (key === 'snowman') snowman?.applyShared(v);
      activities.applyShared(key, v);
      if (key === 'chatLog') hangout?.applySharedChat?.(v);
      if (key === 'cataclysm' && v && typeof v.corrupt === 'boolean') {
        lastGlobalCorrupt = v.corrupt;
        ctx.setCataclysm?.(v.corrupt, { instant: false });
      }
    },
    onEvent: (type, p, from) => handleEvent(type, p || {}, from)
  });

  const secretFireworks = createSecretFireworks({
    scene,
    setMoodByKey: ctx.setMoodByKey,
    spawnSkyLantern: ctx.spawnSkyLantern,
    chime: ctx.chime
  });

  function triggerSecretShow(kind, announce = true, anchorOverride = null, text = '') {
    const yaw = ctx.getYaw?.() || 0;
    const anchor =
      anchorOverride ||
      secretFireworks.computeBillboardAnchor({
        viewerX: player.position.x,
        viewerY: player.position.y,
        viewerZ: player.position.z,
        fwdX: -Math.sin(yaw),
        fwdZ: -Math.cos(yaw)
      });
    secretFireworks.trigger(kind, {
      ...anchor,
      viewerX: player.position.x,
      viewerY: player.position.y,
      viewerZ: player.position.z,
      text: String(text || '').slice(0, 40)
    });
    if (announce) {
      net.sendEvent('secretShow', { kind, anchor, text: String(text || '').slice(0, 40) });
    }
    moonIsland.flare();
  }

  // Subscribe EVERY visitor (solo, any room, or DEMEN) to server-wide /serverWorld cataclysm state!
  const urlRuinedOverride = new URLSearchParams(location.search).get('world') === 'ruined';
  let lastGlobalCorrupt = null;
  if (!urlRuinedOverride) {
    watchGlobalWorldState(({ corrupt, initial }) => {
      if (lastGlobalCorrupt === corrupt) return;
      lastGlobalCorrupt = corrupt;
      // Late joiners arriving while the server is already shattered enter the burning ruins immediately;
      // live visitors watch the full dramatic collapse or smooth time-rewind rebuild in real time!
      if (initial && !corrupt) return;
      ctx.setCataclysm?.(corrupt, { instant: initial && corrupt });
    });
  }

  function triggerCataclysm(corrupt, announce = true) {
    const flag = !!corrupt;
    if (flag) activities.stopAll();
    lastGlobalCorrupt = flag;
    ctx.setCataclysm?.(flag);
    if (!announce) return;

    const inDemen = net.roomCode === 'DEMEN' || activeProfile === 'DEMEN';
    if (inDemen) {
      // Broadcast across the ENTIRE server via /serverWorld + DEMEN room shared state!
      net.sendEvent('cataclysm', { corrupt: flag });
      net.sendShared('cataclysm', { corrupt: flag, updatedAt: Date.now() });
      setGlobalWorldState(flag).then((res) => {
        if (res.ok) {
          ctx.toast(
            flag
              ? '🔥 DEMEN Server Cataclysm live — everyone across the entire server sees the shattered world!'
              : '✿ DEMEN Server Restored — everyone across the entire server is back to the peaceful world!',
            5200
          );
        } else {
          ctx.toast(
            '⚠️ Publish updated garden-source/database.rules.json in Firebase Console so /serverWorld syncs outside DEMEN',
            6000
          );
        }
      });
    } else {
      net.sendEvent('cataclysm', { corrupt: flag });
    }
  }

  // Hangout RPG systems (emotes, chat bubbles, Tea & Talk deck, Starfall, Race, Boss Trial)
  const hangout = createHangout({
    scene,
    camera,
    player,
    fx,
    combat,
    progress,
    net,
    initialRoomCode: activeProfile || '',
    getWalkable: ctx.getWalkable,
    findFree: ctx.findFree,
    isGuest,
    hasPartner: () => !!partnerId,
    getPartner: () => remote,
    getPartnerName: () => remote?.name || 'Friend',
    getMyName,
    getAvatarApi: ctx.getAvatarApi,
    banner: ctx.banner,
    toast: ctx.toast,
    chime: ctx.chime,
    onSecretShow: (kind, announce, text) => triggerSecretShow(kind, announce, null, text),
    onCataclysm: (corrupt, announce = true) => triggerCataclysm(corrupt, announce),
    onRefreshHud: () => refreshHud()
  });

  const swanBoat = createSwanBoat({
    scene,
    lib: ctx.lib,
    net,
    onLanternLit: (lantern) => {
      ctx.chime([783.99, 987.77]);
      progress.addXp(10);
      fx.ring(lantern.x, lantern.group.position.y + 0.12, lantern.z, 1.35, {
        colors: ['#ffd670', '#ff9ec9'],
        count: 42
      });
      ctx.toast('Lotus lantern lit, +10', 2600);
    },
    toast: ctx.toast,
    chime: ctx.chime
  });

  const hotBalloon = createHotBalloon({
    scene,
    net,
    toast: ctx.toast,
    chime: ctx.chime,
    isFree: ctx.isFree
  });

  /** E / F in a vehicle: out on the lake or up in the air it first drives itself home and parks. */
  function tryBoardOrLeaveBoat(force = false) {
    if (swanBoat.isLocalAboard() && !force) {
      if (swanBoat.isDocking()) {
        swanBoat.cancelDock();
        ctx.toast('🦢 Back at the pedals — keep cruising!', 2400);
        return true;
      }
      if (swanBoat.requestDock() !== 'now') return true;
    }
    if (swanBoat.isLocalAboard()) {
      const spot = swanBoat.leaveLocal();
      const av = ctx.getAvatarApi?.();
      av?.setVehicleSit?.(false);
      av?.setShadowVisible?.(true);
      if (spot) player.position.set(spot.x, spot.y, spot.z);
      refreshHud();
      return true;
    }
    if (!hotBalloon.isLocalAboard() && swanBoat.canLocalBoard(player.position.x, player.position.z)) {
      if (hideSeek.active) {
        ctx.toast('🙈 No boats during hide & seek!', 2200);
        return true;
      }
      const ok = swanBoat.boardLocal(player.position.x, player.position.z);
      if (ok) {
        ctx.clearSeated?.();
        const av = ctx.getAvatarApi?.();
        av?.setEmote?.('stop');
        av?.setVehicleSit?.(true);
        av?.setShadowVisible?.(false);
        refreshHud();
      }
      return ok;
    }
    return false;
  }

  function tryBoardOrLeaveBalloon(force = false) {
    if (hotBalloon.isLocalAboard() && !force) {
      if (hotBalloon.isReturning()) {
        hotBalloon.cancelLanding();
        ctx.toast('🎈 Back in control — keep flying!', 2400);
        return true;
      }
      if (hotBalloon.requestLanding() !== 'now') return true;
    }
    if (hotBalloon.isLocalAboard()) {
      const spot = hotBalloon.leaveLocal();
      const av = ctx.getAvatarApi?.();
      av?.setShadowVisible?.(true);
      if (spot) player.position.set(spot.x, spot.y, spot.z);
      refreshHud();
      return true;
    }
    if (!swanBoat.isLocalAboard() && hotBalloon.canLocalBoard(player.position.x, player.position.z)) {
      if (hideSeek.active) {
        ctx.toast('🙈 No balloons during hide & seek!', 2200);
        return true;
      }
      const ok = hotBalloon.boardLocal(player.position.x, player.position.z);
      if (ok) {
        ctx.clearSeated?.();
        const av = ctx.getAvatarApi?.();
        av?.setVehicleSit?.(false);
        av?.setEmote?.('stop');
        av?.setShadowVisible?.(false);
        refreshHud();
      }
      return ok;
    }
    return !swanBoat.isLocalAboard() && hotBalloon.callFromPad(player.position.x, player.position.z);
  }
  hotBalloon.setLandHandler(() => tryBoardOrLeaveBalloon());
  hotBalloon.setAutoLandedHandler(() => tryBoardOrLeaveBalloon(true));
  swanBoat.setAutoDockedHandler(() => tryBoardOrLeaveBoat(true));

  const moonIsland = createMoonIsland({
    scene,
    camera,
    lib: ctx.lib,
    fx,
    net,
    player,
    getPartner: () => remote,
    getPartnerName: () => remote?.name || 'Your friend',
    swanBoat,
    progress,
    toast: ctx.toast,
    banner: ctx.banner,
    chime: ctx.chime,
    onRefreshHud: () => refreshHud()
  });

  // Winter Festival (December): tree decorating, ornament hunt, co-op star & gift exchange
  const christmas = isFestivalActive()
    ? createChristmas({
        scene,
        camera,
        lib: ctx.lib,
        fx,
        net,
        player,
        getPartner: () => remote,
        getPartnerName: () => remote?.name || 'your friend',
        getMyName,
        findFree: ctx.findFree,
        progress,
        toast: ctx.toast,
        banner: ctx.banner,
        chime: ctx.chime,
        spawnSkyLantern: ctx.spawnSkyLantern,
        onRefreshHud: () => refreshHud()
      })
    : null;

  const snowman = christmas
    ? createSnowman({
        scene,
        fx,
        net,
        player,
        getPartner: () => remote,
        getPartnerName: () => remote?.name || 'your friend',
        findFree: ctx.findFree,
        getWalkable: ctx.getWalkable,
        progress,
        toast: ctx.toast,
        banner: ctx.banner,
        chime: ctx.chime,
        year: new Date().getMonth() === 0 ? new Date().getFullYear() - 1 : new Date().getFullYear(),
        onRefreshHud: () => refreshHud()
      })
    : null;

  const flowerCrowns = createFlowerCrowns({
    scene,
    fx,
    net,
    player,
    getPartner: () => remote,
    getPartnerName: () => remote?.name || 'your friend',
    getAvatarApi: ctx.getAvatarApi,
    findFree: ctx.findFree,
    getWalkable: ctx.getWalkable,
    progress,
    toast: ctx.toast,
    chime: ctx.chime
  });

  const handHold = createHandHold({
    player,
    net,
    fx,
    getPartner: () => remote,
    getAvatarApi: ctx.getAvatarApi,
    isBlocked: (x, z) => (ctx.isBlocked ? ctx.isBlocked(x, z) : false),
    getWalkable: ctx.getWalkable,
    // riding, or in the middle of something that needs both hands
    isBusy: () =>
      swanBoat.isLocalAboard() ||
      hotBalloon.isLocalAboard() ||
      swanBoat.getPartnerSeat() >= 0 ||
      hotBalloon.getPartnerSeat() >= 0 ||
      hideSeek.active ||
      constellations.active ||
      activities.handsFull
  });

  const tea = createTeaCeremony({
    net,
    fx,
    player,
    getPartner: () => remote,
    getPartnerName: () => remote?.name || 'your friend',
    getSeatedId: () => ctx.getSeatedId?.() || null,
    progress,
    toast: ctx.toast,
    banner: ctx.banner,
    chime: ctx.chime,
    drawTeaCard: (deck) => hangout.drawTeaCard(deck, true)
  });

  const hideSeek = createHideSeek({
    scene,
    lib: ctx.lib,
    getYaw: ctx.getYaw,
    isAirborne: () => abilities.airborne,
    placeAt: (x, z) => ctx.goToSpot(x, z, '', true),
    prepareRound: () => {
      activities.stopAll();
      ctx.prepareRound();
    },
    clearFootprints: ctx.clearFootprints,
    chimeFrom: ctx.chimeFrom,
    net,
    fx,
    player,
    getPartner: () => remote,
    getPartnerName: () => remote?.name || 'your friend',
    progress,
    toast: ctx.toast,
    banner: ctx.banner,
    chime: ctx.chime,
    onRefreshHud: () => refreshHud()
  });

  const constellations = createConstellations({
    scene,
    camera,
    net,
    fx,
    player,
    lib: ctx.lib,
    findFree: ctx.findFree,
    getWalkable: ctx.getWalkable,
    getPartnerName: () => remote?.name || 'your friend',
    getMyName,
    getAvatarApi: ctx.getAvatarApi,
    setCameraOverride: ctx.setCameraOverride,
    setMoodByKey: ctx.setMoodByKey,
    getMoodKey: ctx.getMoodKey,
    progress,
    toast: ctx.toast,
    banner: ctx.banner,
    chime: ctx.chime
  });

  const activities = createActivities({
    scene,
    camera,
    lib: ctx.lib,
    fx,
    net,
    player,
    getWalkable: ctx.getWalkable,
    getPartner: () => remote,
    getPartnerName: () => remote?.name || 'Your friend',
    getAvatarApi: ctx.getAvatarApi,
    getSeatedId: () => ctx.getSeatedId?.() || null,
    getMoodKey: ctx.getMoodKey,
    getYaw: ctx.getYaw,
    triggerEmote: (id) => hangout.triggerEmote(id, true),
    setCameraOverride: ctx.setCameraOverride,
    capture: ctx.capture,
    releasePointer: ctx.releasePointer,
    progress,
    toast: ctx.toast,
    banner: ctx.banner,
    chime: ctx.chime
  });

  /** Lift the boat back to the pier, wherever it is. Anyone aboard keeps their seat. */
  function resetBoat() {
    swanBoat.reset();
    net.sendEvent('boatReset', { seat: swanBoat.getLocalSeat() });
    ctx.toast(swanBoat.isLocalAboard() ? '🦢 The Swan Boat is back at the pier — off you go again!' : '🦢 The Swan Boat is back at the pier', 3200);
    ctx.chime([440, 587.33, 783.99]);
    refreshHud();
  }

  const DOCK_LABEL = { pier: 'the Pier', island: 'Moon Island' };
  /** Call the empty Swan Boat to 'pier' | 'island'; if the partner is aboard, ask them to come instead. */
  function callBoat(where, { quiet = false } = {}) {
    const res = swanBoat.callTo(where);
    const label = DOCK_LABEL[where] || 'the Pier';
    if (res === 'ok') {
      net.sendEvent('boatCall', { where });
      if (!quiet) ctx.toast(`🔔 Ding! The empty Swan Boat is gliding over to ${label}…`, 3200);
    } else if (res === 'here') {
      if (!quiet) ctx.toast(`🦢 The Swan Boat is already waiting at ${label} — press E at the water's edge`, 3000);
    } else if (swanBoat.getPartnerSeat() >= 0 && !swanBoat.isLocalAboard()) {
      net.sendEvent('bellCall', { where });
      if (!quiet) ctx.toast(`🔔 ${remote?.name || 'Your friend'} is on the boat — they heard you're waiting at ${label}`, 3600);
    }
    refreshHud();
    return res;
  }

  /** Everything the partner needs to know: when they come in, and after a connection was down */
  function shareWithPartner() {
    sendHello();
    if (moonIsland.fire.lit) moonIsland.shareFire();
    christmas?.onPeerJoin();
    snowman?.onPeerJoin();
    constellations.onPeerJoin();
    activities.onPeerJoin();
    voice?.onPeerJoin();
    hideSeek.share();
  }

  function sendHello() {
    net.sendEvent('hello', {
      role,
      name: progress.state.playerName || '',
      wardrobe: ctx.getWardrobe(),
      umbrella: progress.state.umbrella,
      // somebody who joins late still sees who is riding
      boatSeat: swanBoat.getLocalSeat(),
      balloonSeat: hotBalloon.getLocalSeat()
    });
  }

  /** the name is known (or changed): show it everywhere */
  function namePartner(name) {
    remote.setName(name);
    room.partnerName = remote.name;
    if (partnerId) namesById.set(partnerId, name);
  }

  function handleEvent(type, p, from) {
    if (moonIsland.handleNetEvent(type, p)) return;
    if (christmas?.handleNetEvent(type, p)) return;
    if (snowman?.handleNetEvent(type, p)) return;
    if (flowerCrowns.handleNetEvent(type, p)) return;
    if (handHold.handleNetEvent(type, p, from)) return;
    if (tea.handleNetEvent(type, p)) return;
    if (hideSeek.handleNetEvent(type, p)) return;
    if (constellations.handleNetEvent(type, p)) return;
    if (activities.handleNetEvent(type, p)) return;
    if (voice.handleNetEvent(type, p, from)) return;
    if (hangout.handleNetEvent(type, p)) {
      if (p?.name && remote) {
        namePartner(p.name);
        refreshHud();
      }
      return;
    }
    const now = performance.now() / 1000;
    switch (type) {
      case 'hello':
        if (remote && p.role && p.role !== remote.role) {
          const prevName = p.name || remote.name;
          remote.dispose();
          remote = createRemotePlayer(scene, camera, ctx.avatarFactories, p.role, { reduced: ctx.reduced, name: prevName });
        }
        if (remote && typeof p.name === 'string') namePartner(p.name);
        remote?.setWardrobe(p.wardrobe);
        remote?.setUmbrella(p.umbrella);
        if (typeof p.boatSeat === 'number') swanBoat.setPartnerSeat(p.boatSeat);
        if (typeof p.balloonSeat === 'number') hotBalloon.setPartnerSeat(p.balloonSeat);
        refreshHud();
        break;
      case 'name':
        if (remote) {
          namePartner(p.name || '');
          refreshHud();
        }
        break;
      case 'wardrobe':
        remote?.setWardrobe(p);
        break;
      case 'umbrella':
        remote?.setUmbrella(p.id);
        break;
      case 'fx':
        combat.cast(roleInfo(p.role).kit, p.which, { x: p.x, y: p.y, z: p.z }, { x: p.dx, z: p.dz }, now, { remote: true });
        break;
      case 'dmg':
        if (!isGuest()) combat.applyDamage(p.id, p.dmg, p.el, false, now, p.knock);
        break;
      case 'kill':
        rewardKill(p);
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
        else ctx.toast(`🏮 ${remote?.name || 'Your friend'} released a lantern at the shrine — press L to join!`, 4200);
        break;
      case 'finale':
        triggerFinale(false);
        break;
      case 'boatBoard':
        swanBoat.setPartnerSeat(p.seat);
        // both took the same seat at once: the player with the larger id gives way
        if (p.seat === swanBoat.getLocalSeat() && String(net.myId || '') > String(from || '')) swanBoat.yieldSeat();
        break;
      case 'boatLeave':
        swanBoat.setPartnerSeat(-1);
        if (typeof p.x === 'number') swanBoat.applyRemoteState(p);
        break;
      case 'boatReset':
        swanBoat.reset();
        if (typeof p.seat === 'number') swanBoat.setPartnerSeat(p.seat);
        net.sendEvent('boatBoard', { seat: swanBoat.getLocalSeat() }); // both agree again on who sits where
        ctx.toast(`🦢 ${remote?.name || 'Your friend'} brought the Swan Boat back to the pier`, 3200);
        refreshHud();
        break;
      case 'boatDockReq':
        swanBoat.onDockRequest(remote?.name || 'Your friend');
        break;
      case 'balloonLandReq':
        hotBalloon.onLandRequest(remote?.name || 'Your friend');
        break;
      case 'balloonBoard':
        hotBalloon.setPartnerSeat(p.seat);
        if (p.seat === hotBalloon.getLocalSeat() && String(net.myId || '') > String(from || '')) hotBalloon.yieldSeat();
        break;
      case 'balloonLeave':
        hotBalloon.setPartnerSeat(-1);
        if (typeof p.x === 'number') hotBalloon.applyRemoteState(p);
        break;
      case 'organ':
        ctx.onPartnerOrganKey?.(p.k, remote?.name || 'Your friend');
        break;
      case 'boatCall':
        swanBoat.cancelAuto(); // the partner's client steers it now
        break;
      case 'bellCall':
        ctx.toast(`🔔 ${remote?.name || 'Your friend'} is ringing the bell at ${DOCK_LABEL[p.where] || 'the Pier'} — sail over to pick them up!`, 4600);
        ctx.chime([392, 783.99, 392]);
        break;
      case 'secretShow':
        if (p?.kind) triggerSecretShow(p.kind, false, p.anchor || null, p.text || '');
        break;
      case 'cataclysm':
        triggerCataclysm(!!p?.corrupt, false);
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
    fx.ring(s.x, ctx.getGround(s.x, s.z) + 0.3, s.z, 4, { colors: ['#ffd27a', '#8be9fd', '#fff6c8'], count: 140, size: 0.34, up: 3.2 });
    ctx.banner('Sky lantern festival', 'Ten golden lanterns rise over the Blossom Grove');
    setTimeout(() => (finaleDone = false), 15000);
  }

  function finaleCelebration() {
    ctx.banner('All tasks done', 'You earned the Aurora Silk umbrella');
    const aurora = UMBRELLA_COLORS.find((u) => u.id === 'aurora');
    if (aurora) {
      progress.setUmbrella('aurora');
      abilities.setUmbrellaColor(aurora);
      net.sendEvent('umbrella', { id: 'aurora' });
    }
  }

  const hud = createHud({
    onOpen: () => ctx.closeOtherPanels(),
    onFresh: () => refreshHud(),
    onJump: () => abilities.requestJump(),
    onSkill: (which) => castLocal(which),
    onRole: (r) => setRole(r),
    onNameChange: (name) => {
      progress.setPlayerName(name);
      net.sendEvent('name', { name: progress.state.playerName });
      refreshHud();
    },
    onDrawTea: (deckKey) => hangout.drawTeaCard(deckKey, true),
    onStartStarfall: () => hangout.startStarfall(),
    onStartRace: () => hangout.startParkourRace(true),
    onStartTrial: () => hangout.startGuardianTrial(true),
    onGoSwanLake: () => ctx.goToSwanPier?.(),
    onGoXmasTree: () => ctx.goToXmasTree?.(),
    onGoSnowman: () => snowman && ctx.goToSpot?.(snowman.site.x - 1.6, snowman.site.z + 1.6, '⛄ Roll snowballs from the snow drifts and stack three on the glowing ring'),
    onHideSeek: (asSeeker) => hideSeek.start(asSeeker),
    onHideSeekArea: (id) => hideSeek.setArea(id),
    onHideSeekStop: () => hideSeek.cancel(),
    onGoActivity: (id) => ctx.goToActivity?.(id),
    onFishBook: () => activities.fishing.openBook(),
    onPhoto: () => (hideSeek.active ? ctx.toast('Finish the round of hide & seek first.', 2600) : activities.photo.open()),
    onAlbum: () => activities.photo.openAlbum(),
    onGoStargaze: () => ctx.goToSpot?.(constellations.spot.x, constellations.spot.z + 1.9, '✦ Press E on the blanket to lie back and draw constellations'),
    onGoTeaTable: () => ctx.goToTeaTable?.(),
    onWriteGift: () => {
      ctx.goToXmasTree?.();
      christmas?.openWriter();
    },
    onCallBoat: () => {
      const dIsland = Math.hypot(player.position.x - swanBoat.docks.island.x, player.position.z - swanBoat.docks.island.z);
      const dPier = Math.hypot(player.position.x - swanBoat.docks.pier.x, player.position.z - swanBoat.docks.pier.z);
      callBoat(dIsland < dPier ? 'island' : 'pier');
    },
    onResetBoat: () => resetBoat(),
    onBoardOrLeaveSwanBoat: () => tryBoardOrLeaveBoat(),
    onGoBalloonPad: () => ctx.goToBalloonPad?.(),
    onBoardOrLeaveBalloon: () => tryBoardOrLeaveBalloon(),
    onToggleSpirit: () => ctx.toggleSpiritFollow?.(),
    onEmote: (id) => hangout.triggerEmote(id, true),
    onCreate: async () => {
      hud.setError('');
      if (activeProfile) {
        location.href = location.pathname; // private rooms belong to the normal save slot
        return;
      }
      try {
        const code = makeRoomCode();
        await net.connect(code, { role }, { create: true });
        room.code = net.roomCode;
        room.mode = net.mode;
        hangout.setRoom(room.code);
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
      // a shared room has its own save slot: reload into it, then join automatically
      if (SHARED_ROOMS.includes(code) && activeProfile !== code) {
        try {
          sessionStorage.setItem('hir_join_name', progress.state.playerName || '');
        } catch {
          // name simply is not carried over
        }
        location.href = `${location.pathname}?room=${code}`;
        return;
      }
      // a normal room is never played from inside a shared room's save slot
      if (activeProfile && code !== activeProfile) {
        location.href = `${location.pathname}?room=${code}`;
        return;
      }
      await joinRoom(code);
    },
    onLeave: async () => {
      voice.leave();
      await net.disconnect();
      room.code = null;
      room.partner = false;
      room.partnerName = '';
      partnerId = null;
      remote?.dispose();
      remote = null;
      hangout.setRoom('');
      if (activeProfile) {
        // back to the normal save slot
        location.href = location.pathname;
        return;
      }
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

  const voice = createVoiceChat({
    net,
    getPartnerId: () => partnerId,
    getPartnerName: () => remote?.name || room.partnerName || '',
    getPartnerPosition: () => remote?.position || null,
    getPartner: () => remote,
    player,
    keys,
    isFlatVolume: () => hideSeek.active,
    setGameAudioDuck: ctx.setGameAudioDuck,
    getGameAudioMasterGain: ctx.getGameAudioMasterGain,
    toast: ctx.toast,
    dock: hud.dock
  });

  function setRole(r) {
    if (r === role || !Object.hasOwn(ROLES, r)) return;
    role = r;
    progress.setRole(r);
    ctx.setLocalRole(r);
    const def = UMBRELLA_COLORS.find((u) => u.id === progress.state.umbrella) || UMBRELLA_COLORS[0];
    abilities.setUmbrellaColor(def);
    sendHello();
    refreshHud();
  }

  function refreshHud() {
    hud.setData({
      role,
      progress: progress.state,
      quest: progress.currentQuest(),
      room,
      counts: collect.counts(),
      chatHistory: hangout.chatHistory,
      spiritFollowing: ctx.isSpiritFollowing?.() || false,
      inSwanBoat: swanBoat.isLocalAboard(),
      inBalloon: hotBalloon.isLocalAboard(),
      boatWhere: swanBoat.whereIs(),
      boatBusy: swanBoat.getPartnerSeat() >= 0,
      campfire: moonIsland.status(),
      festival: christmas?.status() || null,
      snowman: snowman?.status() || null,
      hideSeek: hideSeek.status(),
      constellations: constellations.count,
      activities: activities.status()
    });
    voice?.refresh(room);
  }

  async function joinRoom(code) {
    try {
      await net.connect(code, { role }, { create: false });
      room.code = net.roomCode;
      room.mode = net.mode;
      room.shared = net.isSharedRoom;
      hangout.setRoom(room.code);
      history.replaceState(null, '', `${location.pathname}?room=${room.code}`);
    } catch (e) {
      hud.setError(e.message || 'Could not join that room');
    }
    refreshHud();
  }

  const urlRoom = normalizeRoomCode(new URLSearchParams(location.search).get('room'));
  if (urlRoom.length === 5) room.prefill = urlRoom;
  // opened inside a shared room's save slot: step straight into the room
  if (activeProfile) {
    room.prefill = '';
    try {
      // the name typed when joining wins over the one stored in this room's save
      const typed = sessionStorage.getItem('hir_join_name');
      sessionStorage.removeItem('hir_join_name');
      if (typed) progress.setPlayerName(typed);
    } catch {
      // keep the saved name
    }
    setTimeout(async () => {
      await joinRoom(activeProfile);
      if (room.code) ctx.toast(`✦ Shared room ${activeProfile} — its own save: progress here starts fresh and is kept for next time`, 6000);
      else hud.openAdventure('together');
    }, 1200);
  }

  function castLocal(which) {
    if (which === 'burst' && swanBoat.isLocalAboard() && swanBoat.isStuck()) return resetBoat(), true;
    // no spell-casting from the boat or balloon (Q doubles as "rise" in the balloon)
    if (swanBoat.isLocalAboard() || hotBalloon.isLocalAboard()) return false;
    ctx.getAvatarApi?.()?.setEmote?.('stop');
    const yaw = ctx.getYaw();
    const facing = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    const ok = combat.cast(roleInfo(role).kit, which, player.position, facing, performance.now() / 1000);
    if (ok) {
      if (which !== 'basic') {
        progress.track('skills');
        moonIsland.onSkill(player.position.x, player.position.z, roleInfo(role).kit);
      }
      player.rotation.y = Math.atan2(facing.x, facing.z);
      if (which === 'burst') ctx.chime([392, 523.25, 783.99]);
      else if (which === 'skill') ctx.chime([523.25, 659.25]);
    }
    return ok;
  }

  refreshHud();

  const v3 = new T.Vector3();
  let hudTimer = 0;

  return {
    activities,
    debug: { coop, combat, collect, hangout, swanBoat, hotBalloon, secretFireworks, moonIsland, patches, updraftSites, isGuest },
    moonIsland,
    christmas,
    snowman,
    flowerCrowns,
    handHold,
    tea,
    hideSeek,
    constellations,
    voice,
    callBoat,
    sendOrganKey(k) {
      if (partnerId) net.sendEvent('organ', { k });
    },
    abilities,
    combat,
    hangout,
    swanBoat,
    hotBalloon,
    secretFireworks,
    progress,
    hud,
    net,
    setRole,
    refreshHud,
    isInSwanBoat: () => swanBoat.isLocalAboard(),
    isInHotBalloon: () => hotBalloon.isLocalAboard(),
    isInVehicle: () => swanBoat.isLocalAboard() || hotBalloon.isLocalAboard(),
    // used by fast travel / teleports: step out immediately (the empty vehicle parks itself)
    boardOrLeaveSwanBoat: () => tryBoardOrLeaveBoat(true),
    boardOrLeaveBalloon: () => tryBoardOrLeaveBalloon(true),
    get role() {
      return role;
    },
    get partner() {
      return remote;
    },
    get chatOpen() {
      return hangout.chatOpen;
    },
    /** a full-screen dialog (gift writer / gift card) is open: world interaction is paused */
    /** movement input is ignored (being led hand in hand, or inside a full-screen activity) */
    get inputLocked() {
      return handHold.led || hideSeek.blindfolded || constellations.active || activities.modal;
    },
    /** walk-cycle speed to show while this player is being led, else null */
    get ledSpeed() {
      return handHold.led ? handHold.ledSpeed : null;
    },
    get modalOpen() {
      return !!christmas?.modalOpen || constellations.active || hideSeek.blindfolded || activities.modal;
    },
    /** in the middle of fishing, cooking, a board game…: E belongs to it */
    get activityActive() {
      return activities.active;
    },
    /** no fast travel or tour in the middle of a round */
    get travelLocked() {
      return hideSeek.active;
    },
    onKeyDown(e) {
      if (!hangout.chatOpen && (hideSeek.onKeyDown(e) || activities.onKeyDown(e))) return true;
      if (hangout.onKeyDown(e)) return true;
      if (e.code === 'KeyZ' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && room.code) {
        voice.toggleKey();
        return true;
      }
      if (swanBoat.isLocalAboard()) {
        if (e.code === 'KeyF' && !e.repeat) {
          tryBoardOrLeaveBoat();
          return true;
        }
        if (e.code === 'Tab' && !e.repeat) {
          e.preventDefault();
          swanBoat.swapSeat();
          return true;
        }
      }
      if (hotBalloon.isLocalAboard()) {
        if (e.code === 'KeyF' && !e.repeat) {
          tryBoardOrLeaveBalloon();
          return true;
        }
        if (e.code === 'Tab' && !e.repeat) {
          e.preventDefault();
          hotBalloon.swapSeat();
          return true;
        }
      }
      if (e.code === 'Space') {
        if (swanBoat.isLocalAboard() || hotBalloon.isLocalAboard() || handHold.holding) return true;
        abilities.requestJump();
        return true;
      }
      if (e.code === 'Digit7' && !e.repeat) {
        handHold.toggle();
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
      if (e.code === 'KeyH') {
        ctx.toggleSpiritFollow?.();
        refreshHud();
        return true;
      }
      return false;
    },
    tapAttack() {
      return castLocal('basic');
    },
    interact() {
      if (hideSeek.active) return hideSeek.interact(), true;
      if (cataclysmUniforms.uCataclysm.value > 0.15) return false;
      if (tea.active) return tea.interact();
      if (activities.active) return activities.interact(player.position.x, player.position.z);
      if (tryBoardOrLeaveBoat()) return true;
      if (tryBoardOrLeaveBalloon()) return true;
      if (moonIsland.interact(player.position.x, player.position.z, callBoat)) return true;
      if (flowerCrowns.interact()) return true;
      if (snowman?.interact(player.position.x, player.position.z)) return true;
      if (christmas?.interact(player.position.x, player.position.z)) return true;
      if (coop.tryInteract(player.position.x, player.position.z, net.myId || 'me', performance.now() / 1000)) {
        return true;
      }
      if (tea.interact()) return true;
      if (activities.interact(player.position.x, player.position.z)) return true;
      if (constellations.interact(player.position.x, player.position.z)) return true;
      if (hangout.nearTeaHouse(player.position.x, player.position.z)) {
        hangout.drawTeaCard('icebreakers', true);
        return true;
      }
      return false;
    },
    interactPrompt() {
      if (hideSeek.active) return hideSeek.prompt();
      if (cataclysmUniforms.uCataclysm.value > 0.15) return null;
      if (activities.active) return activities.prompt(player.position.x, player.position.z);
      const boatPrompt = swanBoat.getPrompt(player.position.x, player.position.z);
      if (boatPrompt) return boatPrompt;
      const balloonPrompt = hotBalloon.getPrompt(player.position.x, player.position.z);
      if (balloonPrompt) return balloonPrompt;
      const islandPrompt = moonIsland.prompt(player.position.x, player.position.z);
      if (islandPrompt) return islandPrompt;
      const crownPrompt = flowerCrowns.prompt();
      if (crownPrompt) return crownPrompt;
      const snowPrompt = snowman?.prompt(player.position.x, player.position.z);
      if (snowPrompt) return snowPrompt;
      const xmasPrompt = christmas?.prompt(player.position.x, player.position.z);
      if (xmasPrompt) return xmasPrompt;
      if (coop.nearLantern(player.position.x, player.position.z)) return 'Light the paired lantern';
      const teaPrompt = tea.prompt();
      if (teaPrompt) return teaPrompt;
      if (tea.active) return null;
      const activityPrompt = activities.prompt(player.position.x, player.position.z);
      if (activityPrompt) return activityPrompt;
      const starPrompt = constellations.prompt(player.position.x, player.position.z);
      if (starPrompt) return starPrompt;
      if (hangout.nearTeaHouse(player.position.x, player.position.z)) return '🍵 Draw a Tea & Talk card';
      return null;
    },
    onWishLantern(x, z) {
      progress.track('lantern');
      if (moonIsland.isNearLitFire(x, z)) {
        fx.burst(x, ctx.getGround(x, z) + 1.2, z, { count: 40, colors: ['#ffb35c', '#ffe7a8'], speed: 1.6, up: 2.5, life: 1.2, size: 0.15 });
        ctx.toast('🏮 You lit your wish lantern from the campfire', 2600);
      }
      const s = ctx.heroSites.blossomGrove;
      if (Math.hypot(x - s.x, z - s.z) < 7 && partnerId) {
        const now = performance.now() / 1000;
        myShrineWishAt = now;
        net.sendEvent('shrineWish', {});
        if (now - partnerShrineWishAt < 8) triggerFinale(true);
        else ctx.toast('🏮 Lantern released — send another together within a few seconds!', 4200);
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
    update(dt, t, localSpeed, stickInput) {
      fx.update(dt);
      combat.update(dt, t);
      coop.update(dt, t);
      collect.update(dt, t, player.position.x, player.position.y, player.position.z);
      remote?.update(dt, t);
      voice.update(dt);
      hangout.update(dt, t);

      let boatInput = null;
      if (swanBoat.isLocalAboard() && !hud.adventureOpen && !hangout.chatOpen && !activities.modal) {
        const keyFwd = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
        const keyTurn = Number(keys.has('KeyA') || keys.has('ArrowLeft')) - Number(keys.has('KeyD') || keys.has('ArrowRight'));
        boatInput = {
          throttle: Math.max(-1, Math.min(1, keyFwd - (stickInput?.y || 0))),
          steer: Math.max(-1, Math.min(1, keyTurn - (stickInput?.x || 0))),
          boost: keys.has('ShiftLeft') || keys.has('ShiftRight')
        };
      }
      swanBoat.update(dt, t, boatInput, ctx.pond);

      let flightInput = null;
      if (hotBalloon.isLocalAboard() && !hud.adventureOpen && !hangout.chatOpen && !activities.modal) {
        let inX = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')) + (stickInput?.x || 0);
        let inZ = Number(keys.has('KeyS') || keys.has('ArrowDown')) - Number(keys.has('KeyW') || keys.has('ArrowUp')) + (stickInput?.y || 0);
        const fLen = Math.max(1, Math.hypot(inX, inZ));
        inX /= fLen;
        inZ /= fLen;
        const yaw = ctx.getYaw?.() || 0;
        flightInput = {
          vx: inX * Math.cos(yaw) + inZ * Math.sin(yaw),
          vz: -inX * Math.sin(yaw) + inZ * Math.cos(yaw),
          ascend: keys.has('Space') || keys.has('KeyQ'),
          descend: keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyC')
        };
      }
      hotBalloon.update(dt, t, flightInput);
      moonIsland.update(dt, t);
      christmas?.update(dt, t);
      snowman?.update(dt, t);
      const moveIntent =
        !hud.adventureOpen &&
        !hangout.chatOpen &&
        (keys.has('KeyW') || keys.has('KeyA') || keys.has('KeyS') || keys.has('KeyD') || keys.has('ArrowUp') || keys.has('ArrowDown') || keys.has('ArrowLeft') || keys.has('ArrowRight') || Math.hypot(stickInput?.x || 0, stickInput?.y || 0) > 0.25);
      handHold.update(dt, localSpeed, moveIntent);
      flowerCrowns.update(dt, t); // after both characters are in place, so a crown stays on its head
      tea.update(dt);
      hideSeek.update(dt, localSpeed);
      constellations.update(dt, t);
      activities.update(dt, t);
      secretFireworks.update(dt, t);

      const localAv = ctx.getAvatarApi?.();
      if (swanBoat.isLocalAboard()) {
        const ls = swanBoat.getSeatWorldTransform(swanBoat.getLocalSeat());
        player.position.set(ls.x, ls.y, ls.z);
        player.rotation.y = ls.yaw;
        localAv?.setVehicleSit?.(true);
        localAv?.setShadowVisible?.(false);
      } else if (hotBalloon.isLocalAboard()) {
        const bs = hotBalloon.getSeatWorldTransform(hotBalloon.getLocalSeat());
        player.position.set(bs.x, bs.y, bs.z);
        player.rotation.y = bs.yaw;
        localAv?.setVehicleSit?.(false);
        localAv?.setShadowVisible?.(false);
      } else {
        localAv?.setVehicleSit?.(false);
        localAv?.setShadowVisible?.(true);
      }

      if (remote) {
        if (swanBoat.getPartnerSeat() >= 0) {
          const ps = swanBoat.getSeatWorldTransform(swanBoat.getPartnerSeat());
          remote.position.set(ps.x, ps.y, ps.z);
          remote.avatar.player.rotation.y = ps.yaw;
          remote.avatar?.setVehicleSit?.(true);
          remote.avatar?.setShadowVisible?.(false);
        } else if (hotBalloon.getPartnerSeat() >= 0) {
          const ps = hotBalloon.getSeatWorldTransform(hotBalloon.getPartnerSeat());
          remote.position.set(ps.x, ps.y, ps.z);
          remote.avatar.player.rotation.y = ps.yaw;
          remote.avatar?.setVehicleSit?.(false);
          remote.avatar?.setShadowVisible?.(false);
        } else {
          remote.avatar?.setVehicleSit?.(false);
          remote.avatar?.setShadowVisible?.(true);
        }
      }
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
