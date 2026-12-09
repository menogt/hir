// ============================================================================
// WALKING HAND IN HAND — a quiet interaction with no HUD entry. Either player presses 7 while
// standing close; both avatars reach out and stay linked. It cannot be released for the first
// 7 seconds; after that 7 lets go. Whoever walks leads, the other is drawn along beside them.
// ============================================================================
const LOCK_SECONDS = 7;
const START_RANGE = 2.4;
const SIDE_GAP = 0.62;
const MAX_GAP = 0.95;

export function createHandHold({ player, net, fx, getPartner, getAvatarApi, isBlocked, inVehicle }) {
  let holding = false;
  let lockUntil = 0;
  let mySide = 'R';
  let leader = false;
  let lastPX = 0;
  let lastPZ = 0;
  let partnerSpeed = 0;
  const now = () => performance.now() / 1000;

  function start(side, iLead, announce) {
    const partner = getPartner();
    if (!partner) return;
    holding = true;
    lockUntil = now() + LOCK_SECONDS;
    mySide = side === 'L' ? 'L' : 'R';
    leader = iLead;
    lastPX = partner.position.x;
    lastPZ = partner.position.z;
    getAvatarApi()?.setHandHold?.(mySide);
    partner.avatar?.setHandHold?.(mySide === 'R' ? 'L' : 'R');
    if (announce) net.sendEvent('hh', { on: true, side: mySide === 'R' ? 'L' : 'R' });
    fx.burst((player.position.x + partner.position.x) / 2, player.position.y + 0.75, (player.position.z + partner.position.z) / 2, {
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
    getAvatarApi()?.setHandHold?.(null);
    getPartner()?.avatar?.setHandHold?.(null);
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
    // which of my hands is nearer to them? (character right = (-cos ry, sin ry))
    const ry = player.rotation.y;
    const side = dx * -Math.cos(ry) + dz * Math.sin(ry) >= 0 ? 'R' : 'L';
    start(side, true, true);
    return true;
  }

  function handleNetEvent(type, p) {
    if (type !== 'hh') return false;
    if (p.on) start(p.side, false, false);
    else stop(false);
    return true;
  }

  function update(dt, localSpeed) {
    if (!holding) return;
    const partner = getPartner();
    if (!partner || !partner.avatar?.player?.visible) {
      stop(false);
      return;
    }
    const px = partner.position.x;
    const pz = partner.position.z;
    partnerSpeed += (Math.hypot(px - lastPX, pz - lastPZ) / Math.max(dt, 1e-3) - partnerSpeed) * Math.min(1, dt * 8);
    lastPX = px;
    lastPZ = pz;
    let dx = px - player.position.x;
    let dz = pz - player.position.z;
    let d = Math.hypot(dx, dz);
    // boarding a vehicle or being whisked far away breaks the link, even inside the lock
    if (inVehicle() || d > 7) {
      stop(true);
      return;
    }
    const iMove = localSpeed > 0.4;
    if (iMove) leader = true;
    else if (partnerSpeed > 0.5) leader = false;

    if (iMove) {
      // free to walk, but never further than an arm's reach
      if (d > MAX_GAP) {
        const pull = (d - MAX_GAP) / d;
        const nx = player.position.x + dx * pull;
        const nz = player.position.z + dz * pull;
        if (!isBlocked(nx, nz)) {
          player.position.x = nx;
          player.position.z = nz;
        }
      }
      return;
    }
    if (leader || getAvatarApi()?.activeEmote === 'sit') return;
    // follower: settle beside the leader, facing the same way
    const ry = partner.avatar.player.rotation.y;
    const sgn = mySide === 'R' ? -1 : 1; // holding with my right hand → I stand on their left
    const tx = px + -Math.cos(ry) * SIDE_GAP * sgn;
    const tz = pz + Math.sin(ry) * SIDE_GAP * sgn;
    dx = tx - player.position.x;
    dz = tz - player.position.z;
    d = Math.hypot(dx, dz);
    if (d > 0.05) {
      const step = Math.min(d, (2.2 + d * 4) * dt);
      const nx = player.position.x + (dx / d) * step;
      const nz = player.position.z + (dz / d) * step;
      if (!isBlocked(nx, nz)) {
        player.position.x = nx;
        player.position.z = nz;
      }
    }
    const dyaw = Math.atan2(Math.sin(ry - player.rotation.y), Math.cos(ry - player.rotation.y));
    player.rotation.y += dyaw * Math.min(1, dt * 8);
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
    }
  };
}
