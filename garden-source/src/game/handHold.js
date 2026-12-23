// ============================================================================
// WALKING HAND IN HAND — a quiet interaction with no HUD entry (key 7).
//
// Networked like an attachment, not like two people trying to stay close:
//  • One player LEADS and walks normally. The other is LED: on *both* screens they are placed
//    relative to the leader, so latency can never pull the hands apart or tug the leader back.
//  • The led player's place is an angle and a distance around the leader. Both change smoothly,
//    so turning, walls and narrow paths never make anyone jump.
//  • When the leader turns round, the led player does not swing about them: they both turn on the
//    spot and take each other's other hand.
//  • Whoever starts walking while the pair stands still takes the lead (hhLead event).
//  • The held arms are posed with two-bone IK onto one shared clasp point, a little in front of
//    the hips between the two bodies. The pair walks in step, so the clasp swings like one arm.
//  • It cannot be released for the first 7 seconds; after that 7 lets go.
// ============================================================================
import * as T from 'three';

const LOCK_SECONDS = 7;
const START_RANGE = 2.6;
const BASE_GAP = 0.7;
const CLOSE_GAP = 0.56;
const SWAP_AT = -0.35; // the leader has turned about 110° away from the held side: change hands
const HAND_TWIST = -1.57; // palm roll around the finger axis so the two palms face each other (tuned visually)
const HAND_LAYER = 0.022; // how far the front hand sits ahead of the back one

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (dt, rate) => 1 - Math.exp(-dt * rate);

export function createHandHold({ player, net, fx, getPartner, getAvatarApi, isBlocked, getWalkable, isBusy }) {
  let holding = false;
  let lockUntil = 0;
  let mySide = 'R'; // which of MY hands is held
  let leader = false;
  let leaderSpeed = 0; // smoothed walking speed of whoever leads (drives the led avatar's walk cycle)
  let leaderIdle = 0;
  let announcedSide = null; // the hand the leader's game says I am holding with
  let swapWait = 0;
  let lastOwnX = 0;
  let lastOwnZ = 0;
  let handGap = 0;
  // the led player's place around the leader, and their own heading and height
  const led = { angle: 0, radius: BASE_GAP, ry: 0, y: 0, gap: BASE_GAP, spot: 0, betterFor: 0 };
  let claspDrop = null; // clasp height below the pair's shoulders, smoothed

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

  /** angle (atan2(x, z)) pointing to a character's own right or left hand side */
  const sideAngle = (ry, side) => ry + (side === 'R' ? -Math.PI / 2 : Math.PI / 2);
  const leaderSide = () => (leader ? mySide : other(mySide));

  /** take the current positions as the starting point, so nothing moves on the first frame */
  function anchor(partner) {
    const lead = leader ? player : partner.avatar.player;
    const follow = leader ? partner.avatar.player : player;
    const dx = follow.position.x - lead.position.x;
    const dz = follow.position.z - lead.position.z;
    led.radius = Math.hypot(dx, dz);
    led.angle = led.radius > 0.05 ? Math.atan2(dx, dz) : sideAngle(lead.rotation.y, leaderSide());
    led.ry = follow.rotation.y;
    led.y = follow.position.y;
    led.spot = 0;
    led.betterFor = 0;
    lastOwnX = player.position.x;
    lastOwnZ = player.position.z;
    swapWait = 0;
  }

  function start(side, iLead, announce) {
    const partner = getPartner();
    if (!partner) return;
    holding = true;
    lockUntil = now() + LOCK_SECONDS;
    mySide = side === 'L' ? 'L' : 'R';
    leader = iLead;
    led.gap = BASE_GAP;
    leaderSpeed = 0;
    leaderIdle = 0;
    announcedSide = null;
    claspDrop = null;
    anchor(partner);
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
    partner?.setSmoothing?.(0);
    // never leave the led player standing somewhere they could not have walked to
    if (!leader && partner && !isBusy() && isBlocked(player.position.x, player.position.z)) {
      player.position.x = partner.position.x;
      player.position.z = partner.position.z;
      player.position.y = getWalkable(player.position.x, player.position.z, partner.position.y);
    }
    if (announce) net.sendEvent('hh', { on: false });
  }

  const sitting = (partner) => getAvatarApi()?.activeEmote === 'sit' || partner.avatar.activeEmote === 'sit';

  /** key 7 */
  function toggle() {
    const partner = getPartner();
    if (!partner) return false;
    if (holding) {
      if (now() >= lockUntil) stop(true);
      return true;
    }
    if (isBusy() || sitting(partner)) return false;
    const dx = partner.position.x - player.position.x;
    const dz = partner.position.z - player.position.z;
    if (Math.hypot(dx, dz) > START_RANGE || Math.abs(partner.position.y - player.position.y) > 1.2) return false;
    // take the hand on the side they are standing (character right = (-cos ry, sin ry))
    const ry = player.rotation.y;
    start(dx * -Math.cos(ry) + dz * Math.sin(ry) >= 0 ? 'R' : 'L', true, true);
    return true;
  }

  /** both did the same thing at the same moment: the lower id wins, so both screens agree */
  const iWinTies = (from) => String(net.myId || '') < String(from || '');

  function handleNetEvent(type, p, from) {
    if (type === 'hh') {
      if (!p.on) stop(false);
      else if (!(holding && leader && iWinTies(from))) start(p.side, false, false);
      return true;
    }
    if (type === 'hhLead') {
      if (!holding) return true;
      if (leader && leaderSpeed > 0.5 && iWinTies(from)) {
        net.sendEvent('hhLead', {});
      } else if (leader) {
        leader = false;
        leaderIdle = 0;
        announcedSide = null;
        const partner = getPartner();
        if (partner) anchor(partner);
      }
      return true;
    }
    if (type === 'hhSide') {
      announcedSide = p.side === 'L' ? 'L' : 'R';
      return true;
    }
    return false;
  }

  // Where the led player may walk, best first: beside the leader, closer, diagonally behind, in single file
  const SPOTS = [
    { back: 0, dist: () => led.gap },
    { back: 0, dist: () => CLOSE_GAP },
    { back: 0.75, dist: () => 0.68 },
    { back: Math.PI / 2, dist: () => 0.72 },
    { back: Math.PI / 2, dist: () => 0.34 }
  ];
  function spotAngle(spot, ry) {
    const side = sideAngle(ry, leaderSide());
    return side + wrap(ry + Math.PI - side) * (spot.back / (Math.PI / 2));
  }
  function pickSpot(dt, lx, lz, ry) {
    const free = SPOTS.findIndex((spot) => {
      const a = spotAngle(spot, ry);
      const d = spot.dist();
      return !isBlocked(lx + Math.sin(a) * d, lz + Math.cos(a) * d);
    });
    const best = free < 0 ? SPOTS.length - 1 : free;
    // step aside at once, but come back only when the better place stays free for a moment
    led.betterFor = best < led.spot ? led.betterFor + dt : 0;
    if (best > led.spot || led.betterFor > 0.3) {
      led.spot = best;
      led.betterFor = 0;
    }
    return SPOTS[led.spot];
  }

  /** move the led player's place around the leader a little toward where it should be */
  function placeLed(dt, lead, follow, walkCycle) {
    const lx = lead.position.x;
    const lz = lead.position.z;
    const ry = lead.rotation.y;
    // the leader's game decides when they change hands; the led one follows as the turn arrives here
    const facing = Math.cos(led.angle - sideAngle(ry, leaderSide()));
    if (leader) {
      if (facing < SWAP_AT) {
        mySide = other(mySide);
        net.sendEvent('hhSide', { side: other(mySide) });
      }
    } else if (announcedSide && announcedSide !== mySide) {
      swapWait += dt;
      if (facing < 0.1 || swapWait > 0.35) {
        mySide = announcedSide;
        swapWait = 0;
      }
    } else {
      swapWait = 0;
    }
    const spot = pickSpot(dt, lx, lz, ry);
    const turn = wrap(spotAngle(spot, ry) - led.angle) * ease(dt, 8);
    led.angle += T.MathUtils.clamp(turn, -5 * dt, 5 * dt);
    const pull = (spot.dist() - led.radius) * ease(dt, 7);
    led.radius += T.MathUtils.clamp(pull, -4 * dt, 4 * dt);
    led.ry += wrap(ry - led.ry) * ease(dt, 10);
    const x = lx + Math.sin(led.angle) * led.radius;
    const z = lz + Math.cos(led.angle) * led.radius;
    const ground = getWalkable(x, z, lead.position.y);
    led.y = Math.abs(ground - led.y) > 1 ? ground : led.y + (ground - led.y) * ease(dt, 14);
    follow.position.set(x, led.y, z);
    follow.rotation.y = led.ry;
    // fall into step with the leader
    if (walkCycle.lead && walkCycle.follow && typeof walkCycle.lead.walkPhase === 'number') {
      walkCycle.follow.walkPhase += wrap(walkCycle.lead.walkPhase - walkCycle.follow.walkPhase) * ease(dt, 5);
    }
  }

  function update(dt, localSpeed, moveIntent) {
    if (!holding) return;
    const partner = getPartner();
    const me = getAvatarApi();
    if (!partner || !partner.avatar?.player?.visible) {
      stop(false);
      return;
    }
    if (isBusy() || sitting(partner)) {
      stop(true);
      return;
    }
    const them = partner.avatar.player;

    if (leader) {
      // fast travel breaks the link instead of dragging them across the map
      if (Math.hypot(player.position.x - lastOwnX, player.position.z - lastOwnZ) > 6) {
        stop(true);
        return;
      }
      lastOwnX = player.position.x;
      lastOwnZ = player.position.z;
      leaderSpeed += (localSpeed - leaderSpeed) * ease(dt, 10);
      placeLed(dt, player, them, { lead: me, follow: partner.avatar });
      partner.setAnimSpeedOverride?.(leaderSpeed > 0.5 ? Math.max(2.2, leaderSpeed) : 0);
      partner.setSmoothing?.(0);
    } else {
      leaderSpeed += (partner.netSpeed - leaderSpeed) * ease(dt, 10);
      placeLed(dt, them, player, { lead: partner.avatar, follow: me });
      partner.setAnimSpeedOverride?.(null);
      partner.setSmoothing?.(0.2); // the leader's updates arrive unevenly and our own view rides on them
      // standing still together: whoever steps off first leads
      leaderIdle = partner.netSpeed < 0.35 ? leaderIdle + dt : 0;
      if (moveIntent && leaderIdle > 0.2) {
        // step off from a spot that can actually be walked from
        if (isBlocked(player.position.x, player.position.z)) {
          player.position.x = them.position.x;
          player.position.z = them.position.z;
        }
        leader = true;
        leaderIdle = 0;
        announcedSide = null;
        anchor(partner);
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
    const lenA = me.getArmInfo(sideMe, shA);
    const lenB = partner.avatar.getArmInfo(sideThem, shB);
    if (!lenA || !lenB) return;
    // still walking up to each other: reach out only once the hands can meet
    const inReach = Math.hypot(shB.x - shA.x, shB.z - shA.z) < (lenA + lenB) * 1.25;
    me.setHandHold?.(inReach ? sideMe : null);
    partner.avatar.setHandHold?.(inReach ? sideThem : null);
    if (!inReach) return;

    // facing direction shared by the pair (leader's heading) and the line across the pair
    const ry = leader ? player.rotation.y : them.rotation.y;
    fwd.set(Math.sin(ry), 0, Math.cos(ry));
    across.set(shB.x - shA.x, 0, shB.z - shA.z);
    const span = Math.max(0.01, across.length());
    across.multiplyScalar(1 / span);

    // spacing that lets both arms hang at a gentle angle (≈ 25–30° off vertical), never so close the bodies clip
    if (led.spot === 0) {
      const wA = Math.hypot(shA.x - player.position.x, shA.z - player.position.z);
      const wB = Math.hypot(shB.x - them.position.x, shB.z - them.position.z);
      const want = T.MathUtils.clamp(wA + wB + 0.5 * (lenA + lenB), 0.65, 0.95);
      led.gap += (want - led.gap) * ease(dt, 1.5);
    }

    // clasp point: between the inner shoulders, a little forward, swinging with the pair's steps
    const lead = leader ? me : partner.avatar;
    const swing = Math.sin(lead.walkPhase || 0) * 0.07 * Math.min(1, leaderSpeed / 2);
    clasp.addVectors(shA, shB).multiplyScalar(0.5);
    const shoulderY = clasp.y;
    clasp.x += fwd.x * (0.07 + swing);
    clasp.z += fwd.z * (0.07 + swing);
    // the highest point both arms can reach comfortably (≈ 92 % straight) sets the height
    const hA2 = Math.hypot(clasp.x - shA.x, clasp.z - shA.z);
    const hB2 = Math.hypot(clasp.x - shB.x, clasp.z - shB.z);
    const dropA = Math.sqrt(Math.max(0, (0.92 * lenA) ** 2 - hA2 * hA2));
    const dropB = Math.sqrt(Math.max(0, (0.92 * lenB) ** 2 - hB2 * hB2));
    const drop = shoulderY - Math.max(shA.y - dropA, shB.y - dropB);
    claspDrop = claspDrop === null ? drop : claspDrop + (drop - claspDrop) * ease(dt, 12);
    clasp.y = shoulderY - claspDrop;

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
      return { leader, mySide, spot: led.spot, gap: +led.radius.toFixed(2), handGap: +handGap.toFixed(3), clasp: clasp.toArray().map((v) => +v.toFixed(3)) };
    }
  };
}
