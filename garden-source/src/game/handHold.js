// ============================================================================
// WALKING HAND IN HAND — a quiet interaction with no HUD entry (key 7).
//
// Networked like an attachment, not like two people trying to stay close:
//  • One player LEADS and walks normally. The other is LED: on *both* screens they are drawn at
//    the leader's side (leader transform + fixed offset), facing the same way, so latency can
//    never pull the hands apart or tug the leader backwards.
//  • Whoever starts walking while the pair stands still takes the lead (hhLead event).
//  • The inner arms reach for each other; arm height and the side gap are corrected every frame
//    from the real hand-bone positions, so the hands meet whatever the two characters' sizes.
//  • It cannot be released for the first 7 seconds; after that 7 lets go.
// ============================================================================
import * as T from 'three';

const LOCK_SECONDS = 7;
const START_RANGE = 2.6;
const BASE_GAP = 0.6;

export function createHandHold({ player, net, fx, getPartner, getAvatarApi, isBlocked, getWalkable, inVehicle }) {
  let holding = false;
  let lockUntil = 0;
  let mySide = 'R'; // which of MY hands is held
  let leader = false;
  let attach = 0; // 0 → 1 while the led player eases into place
  let gap = BASE_GAP;
  let raiseMe = 0.42;
  let raiseThem = 0.42;
  let leaderSpeed = 0; // smoothed speed of whoever leads (drives the led avatar's walk cycle)
  let leaderIdle = 0;
  let lastLX = 0;
  let lastLZ = 0;
  let lastOwnX = 0;
  let lastOwnZ = 0;
  let handGap = 0;
  const hA = new T.Vector3();
  const hB = new T.Vector3();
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
    raiseMe = raiseThem = 0.42;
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

    // make the two hands actually meet: correct arm height (each toward the midpoint) and the side gap
    if (me?.getHandWorld && partner.avatar.getHandWorld) {
      me.getHandWorld(mySide, hA);
      partner.avatar.getHandWorld(other(mySide), hB);
      const midY = (hA.y + hB.y) / 2;
      raiseMe = T.MathUtils.clamp(raiseMe + (midY - hA.y) * dt * 3.2, 0.12, 0.95);
      raiseThem = T.MathUtils.clamp(raiseThem + (midY - hB.y) * dt * 3.2, 0.12, 0.95);
      // signed overlap along the axis between the two bodies (+ = hands have not reached each other yet)
      const ax = them.position.x - player.position.x;
      const az = them.position.z - player.position.z;
      const al = Math.max(0.01, Math.hypot(ax, az));
      const apart = ((hB.x - hA.x) * ax + (hB.z - hA.z) * az) / al;
      if (attach >= 1 && !s.tucked) gap = T.MathUtils.clamp(gap - apart * dt * 2.2, 0.36, 0.86);
      else if (s.tucked) gap += (BASE_GAP - gap) * Math.min(1, dt * 2);
      handGap = hA.distanceTo(hB);
    }
    me?.setHandHold?.(mySide, raiseMe);
    partner.avatar.setHandHold?.(other(mySide), raiseThem);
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
      return { leader, mySide, gap: +gap.toFixed(2), handGap: +handGap.toFixed(3), raiseMe: +raiseMe.toFixed(2), raiseThem: +raiseThem.toFixed(2) };
    }
  };
}
