// ============================================================================
// WALKING HAND IN HAND — a quiet interaction with no HUD entry (key 7).
//
// Networked like an attachment, not like two people trying to stay close:
//  • One player LEADS and walks normally. The other is LED: on *both* screens they are drawn at
//    the leader's side (leader transform + fixed offset), facing the same way, so latency can
//    never pull the hands apart or tug the leader backwards.
//  • Whoever starts walking while the pair stands still takes the lead (hhLead event).
//  • The held arms are posed with two-bone IK onto one shared clasp point, a little in front of
//    the hips between the two bodies; the arms hang and angle in toward each other, elbows soft
//    and pointing back, one hand wrapped just in front of the other — like real hand-holding.
//    Spacing is planned from both characters' measured shoulders and arm lengths.
//  • It cannot be released for the first 7 seconds; after that 7 lets go.
// ============================================================================
import * as T from 'three';

// Toggle to true anytime to re-enable walking hand-in-hand (key 7)
export const HAND_HOLD_ENABLED = false;

const LOCK_SECONDS = 7;
const START_RANGE = 2.6;
const BASE_GAP = 0.6;
const HAND_TWIST = -1.57; // palm roll around the finger axis so the two palms face each other (tuned visually)
const HAND_LAYER = 0.022; // how far the front hand sits ahead of the back one

export function createHandHold({ player, net, fx, getPartner, getAvatarApi, isBlocked, getWalkable, inVehicle }) {
  let holding = false;
  let lockUntil = 0;
  let mySide = 'R'; // which of MY hands is held
  let leader = false;
  let attach = 0; // 0 → 1 while the led player eases into place
  let gap = BASE_GAP;
  let swingPhase = 0;
  let leaderSpeed = 0; // smoothed speed of whoever leads (drives the led avatar's walk cycle)
  let leaderIdle = 0;
  let lastLX = 0;
  let lastLZ = 0;
  let lastOwnX = 0;
  let lastOwnZ = 0;
  let handGap = 0;
  const hA = new T.Vector3();
  const hB = new T.Vector3();
  const shA = new T.Vector3();
  const shB = new T.Vector3();
  const clasp = new T.Vector3();
  const tgt = new T.Vector3();
  const pole = new T.Vector3();
  const fwd = new T.Vector3();
  const across = new T.Vector3();
  const now = () => performance.now() / 1000;
  const other = (side) => (side === 'R' ? 'L' : 'R');

  function start(side, iLead, announce) {
    const partner = getPartner();
    if (!partner) return;
    holding = true;
    lockUntil = now() + LOCK_SECONDS;
    mySide = side === 'L' ? 'L' : 'R';
    leader = iLead;
    attach = 0;
    gap = BASE_GAP;
    leaderSpeed = 0;
    leaderIdle = 0;
    lastOwnX = player.position.x;
    lastOwnZ = player.position.z;
    lastLX = partner.position.x;
    lastLZ = partner.position.z;
    if (announce) net.sendEvent('hh', { on: true, side: other(mySide) });
    fx.burst((player.position.x + partner.position.x) / 2, player.position.y + 0.8, (player.position.z + partner.position.z) / 2, {
      count: 8,
      colors: ['#ffd9e6', '#fff2c4'],
      speed: 0.7,
      up: 0.9,
      life: 0.8,
      size: 0.11
    });
  }

  function stop(announce) {
    if (!holding) return;
    holding = false;
    const partner = getPartner();
    getAvatarApi()?.setHandHold?.(null);
    partner?.avatar?.setHandHold?.(null);
    partner?.setAnimSpeedOverride?.(null);
    // never leave the led player standing somewhere they could not have walked to
    if (!leader && partner && isBlocked(player.position.x, player.position.z)) {
      player.position.x = partner.position.x;
      player.position.z = partner.position.z;
      player.position.y = getWalkable(player.position.x, player.position.z);
    }
    if (announce) net.sendEvent('hh', { on: false });
  }

  /** key 7 */
  function toggle() {
    if (!HAND_HOLD_ENABLED) return false;
    const partner = getPartner();
    if (!partner) return false;
    if (holding) {
      if (now() >= lockUntil) stop(true);
      return true;
    }
    if (inVehicle()) return false;
    const dx = partner.position.x - player.position.x;
    const dz = partner.position.z - player.position.z;
    if (Math.hypot(dx, dz) > START_RANGE || Math.abs(partner.position.y - player.position.y) > 1.2) return false;
    // take the hand on the side they are standing (character right = (-cos ry, sin ry))
    const ry = player.rotation.y;
    start(dx * -Math.cos(ry) + dz * Math.sin(ry) >= 0 ? 'R' : 'L', true, true);
    return true;
  }

  function handleNetEvent(type, p, from) {
    if (type === 'hh') {
      if (!HAND_HOLD_ENABLED) {
        if (holding) stop(false);
        return true;
      }
      if (p.on) start(p.side, false, false);
      else stop(false);
      return true;
    }
    if (type === 'hhLead') {
      if (!holding) return true;
      // contested (I am walking too): the lower id keeps the lead so both sides agree
      if (leader && leaderSpeed > 0.5 && String(net.myId || '') < String(from || '')) net.sendEvent('hhLead', {});
      else leader = false;
      return true;
    }
    return false;
  }

  /** side-by-side slot of the led player, from the leader's transform */
  function slot(lx, lz, lry, ledSide, out) {
    const sgn = ledSide === 'L' ? 1 : -1; // led holds with their left → they stand on the leader's right
    let x = lx + -Math.cos(lry) * gap * sgn;
    let z = lz + Math.sin(lry) * gap * sgn;
    out.tucked = false;
    if (isBlocked(x, z)) {
      // a wall, the water's edge or the world border on that side: tuck in close behind the
      // shoulder; if even that is blocked, share the leader's own (always walkable) spot
      out.tucked = true;
      x = lx + -Math.cos(lry) * 0.28 * sgn - Math.sin(lry) * 0.5;
      z = lz + Math.sin(lry) * 0.28 * sgn - Math.cos(lry) * 0.5;
      if (isBlocked(x, z)) {
        x = lx - Math.sin(lry) * 0.12;
        z = lz - Math.cos(lry) * 0.12;
        if (isBlocked(x, z)) {
          x = lx;
          z = lz;
        }
      }
    }
    out.x = x;
    out.z = z;
  }
  const s = { x: 0, z: 0, tucked: false };

  function update(dt, localSpeed, moveIntent) {
    if (!holding) return;
    const partner = getPartner();
    const me = getAvatarApi();
    if (!partner || !partner.avatar?.player?.visible) {
      stop(false);
      return;
    }
    if (inVehicle()) {
      stop(true);
      return;
    }
    attach = Math.min(1, attach + dt / 0.45);
    const ease = attach * attach * (3 - 2 * attach);
    const k = attach >= 1 ? 1 : Math.min(1, dt * (4 + ease * 26));
    const them = partner.avatar.player;

    if (leader) {
      // fast travel breaks the link instead of dragging them across the map
      if (Math.hypot(player.position.x - lastOwnX, player.position.z - lastOwnZ) > 6) {
        stop(true);
        return;
      }
      lastOwnX = player.position.x;
      lastOwnZ = player.position.z;
      leaderSpeed += (localSpeed - leaderSpeed) * Math.min(1, dt * 10);
      slot(player.position.x, player.position.z, player.rotation.y, other(mySide), s);
      them.position.x += (s.x - them.position.x) * k;
      them.position.z += (s.z - them.position.z) * k;
      them.position.y = getWalkable(them.position.x, them.position.z);
      them.rotation.y += Math.atan2(Math.sin(player.rotation.y - them.rotation.y), Math.cos(player.rotation.y - them.rotation.y)) * k;
      partner.setAnimSpeedOverride?.(leaderSpeed);
    } else {
      const lx = them.position.x;
      const lz = them.position.z;
      const sp = Math.hypot(lx - lastLX, lz - lastLZ) / Math.max(dt, 1e-3);
      lastLX = lx;
      lastLZ = lz;
      leaderSpeed += (Math.min(sp, 8) - leaderSpeed) * Math.min(1, dt * 6);
      slot(lx, lz, them.rotation.y, mySide, s);
      player.position.x += (s.x - player.position.x) * k;
      player.position.z += (s.z - player.position.z) * k;
      player.position.y = getWalkable(player.position.x, player.position.z);
      player.rotation.y += Math.atan2(Math.sin(them.rotation.y - player.rotation.y), Math.cos(them.rotation.y - player.rotation.y)) * k;
      partner.setAnimSpeedOverride?.(null);
      // standing still together: whoever steps off first leads
      leaderIdle = leaderSpeed < 0.35 ? leaderIdle + dt : 0;
      if (moveIntent && leaderIdle > 0.3 && attach >= 1) {
        // step off from a spot that can actually be walked from
        if (isBlocked(player.position.x, player.position.z)) {
          player.position.x = lx;
          player.position.z = lz;
        }
        leader = true;
        leaderIdle = 0;
        lastOwnX = player.position.x;
        lastOwnZ = player.position.z;
        net.sendEvent('hhLead', {});
      }
    }

    poseHands(dt, me, partner, them);
  }

  /**
   * Plan the clasp point from both characters' real shoulders and solve both held arms onto it.
   * Runs every frame after both bodies are placed, on both clients (each poses both avatars).
   */
  function poseHands(dt, me, partner, them) {
    if (!me?.solveHandHold || !partner.avatar.solveHandHold) return;
    const sideMe = mySide;
    const sideThem = other(mySide);
    me.setHandHold?.(sideMe);
    partner.avatar.setHandHold?.(sideThem);
    const lenA = me.getArmInfo(sideMe, shA);
    const lenB = partner.avatar.getArmInfo(sideThem, shB);
    if (!lenA || !lenB) return;

    // facing direction shared by the pair (leader's heading) and the line across the pair
    const ry = leader ? player.rotation.y : them.rotation.y;
    fwd.set(Math.sin(ry), 0, Math.cos(ry));
    across.set(shB.x - shA.x, 0, shB.z - shA.z);
    const span = Math.max(0.01, across.length());
    across.multiplyScalar(1 / span);

    // spacing that lets both arms hang at a gentle angle (≈ 25–30° off vertical), never so close the bodies clip
    if (attach >= 1 && !s.tucked) {
      const wA = Math.hypot(shA.x - player.position.x, shA.z - player.position.z);
      const wB = Math.hypot(shB.x - them.position.x, shB.z - them.position.z);
      const want = T.MathUtils.clamp(wA + wB + 0.5 * (lenA + lenB), 0.56, 0.95);
      gap += (want - gap) * Math.min(1, dt * 3);
    }

    // clasp point: between the inner shoulders, a little forward, hands swinging gently as they walk
    swingPhase += dt * (3.2 + leaderSpeed * 1.6);
    const swing = Math.sin(swingPhase) * 0.07 * Math.min(1, leaderSpeed / 2);
    clasp.addVectors(shA, shB).multiplyScalar(0.5);
    clasp.x += fwd.x * (0.07 + swing);
    clasp.z += fwd.z * (0.07 + swing);
    // the highest point both arms can reach comfortably (≈ 92 % straight) sets the height
    const hA2 = Math.hypot(clasp.x - shA.x, clasp.z - shA.z);
    const hB2 = Math.hypot(clasp.x - shB.x, clasp.z - shB.z);
    const dropA = Math.sqrt(Math.max(0, (0.92 * lenA) ** 2 - hA2 * hA2));
    const dropB = Math.sqrt(Math.max(0, (0.92 * lenB) ** 2 - hB2 * hB2));
    clasp.y = Math.max(shA.y - dropA, shB.y - dropB);

    // the wrists sit either side of the clasp point; one hand wraps just in front of the other
    const handLenA = lenA * 0.22;
    const handLenB = lenB * 0.22;
    const frontA = sideMe === 'R' ? 1 : -1; // the right hand of the pair takes the front, as in the reference
    solveOne(me, shA, lenA, 1, handLenA, frontA, sideMe); // `across` points from my shoulder to theirs
    solveOne(partner.avatar, shB, lenB, -1, handLenB, -frontA, sideThem);

    // measured result (for tests): distance between the two wrists
    me.getHandWorld(sideMe, hA);
    partner.avatar.getHandWorld(sideThem, hB);
    handGap = hA.distanceTo(hB);
  }

  const fingers = new T.Vector3();
  function solveOne(avatar, shoulder, len, toPartner, handLen, front, side) {
    // wrist: half a hand back from the clasp point toward its own body, so the two palms overlap there
    tgt.copy(clasp);
    tgt.x -= across.x * toPartner * handLen * 0.3;
    tgt.z -= across.z * toPartner * handLen * 0.3;
    // one hand wraps just in front of the other
    tgt.x += fwd.x * front * HAND_LAYER;
    tgt.z += fwd.z * front * HAND_LAYER;
    // elbow points back and a little out, away from the partner
    pole.copy(shoulder);
    pole.x += -fwd.x * len * 0.9 - across.x * toPartner * len * 0.3;
    pole.z += -fwd.z * len * 0.9 - across.z * toPartner * len * 0.3;
    pole.y -= len * 0.35;
    // fingers reach across toward the partner, angled down and slightly forward
    fingers.set(across.x * toPartner * 0.78 + fwd.x * 0.12, -0.6, across.z * toPartner * 0.78 + fwd.z * 0.12).normalize();
    const twist = HAND_TWIST * (side === 'L' ? -1 : 1);
    avatar.solveHandHold(tgt, pole, fingers, twist);
  }

  return {
    toggle,
    handleNetEvent,
    update,
    release: () => stop(true),
    get holding() {
      return holding;
    },
    get locked() {
      return holding && now() < lockUntil;
    },
    /** true while this player is being led: their own movement input is ignored */
    get led() {
      return holding && !leader;
    },
    /** walk-cycle speed for the led player's avatar */
    get ledSpeed() {
      return leaderSpeed;
    },
    get debug() {
      return { leader, mySide, gap: +gap.toFixed(2), handGap: +handGap.toFixed(3), clasp: clasp.toArray().map((v) => +v.toFixed(2)) };
    }
  };
}
