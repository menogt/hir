// ============================================================================
// PARTNER AVATAR — spawns the other player's character and smooths their network state
// ============================================================================
import * as T from 'three';
import { buildUmbrella, UMBRELLA_COLORS } from './abilities.js';

/**
 * factories: { girl(scene) => avatarApi, boy(scene) => avatarApi }
 */
export function createRemotePlayer(scene, camera, factories, role, { reduced = false } = {}) {
  const avatar = (factories[role] || factories.girl)(scene);
  const root = avatar.player;
  root.traverse((o) => o.layers.set(1));
  const umbrella = buildUmbrella(UMBRELLA_COLORS[0]);
  umbrella.scale.setScalar(0.01);
  umbrella.visible = false;
  umbrella.position.set(0.12, 1.05, 0);
  umbrella.traverse((o) => o.layers.set(1));
  root.add(umbrella);

  const tag = document.createElement('div');
  tag.className = 'partner-tag';
  tag.innerHTML = `<span>♡</span> ${role === 'boy' ? 'Him' : 'Her'}`;
  document.body.appendChild(tag);

  const target = { x: 0, y: 0, z: 0, ry: 0, speed: 0, flags: 0 };
  let hasState = false;
  const v = new T.Vector3();

  return {
    role,
    avatar,
    get position() {
      return root.position;
    },
    get flags() {
      return target.flags;
    },
    setState(s) {
      const [x, y, z, ry, speed, flags] = s;
      target.x = x;
      target.y = y;
      target.z = z;
      target.ry = ry;
      target.speed = speed;
      target.flags = flags | 0;
      if (!hasState) {
        root.position.set(x, y, z);
        root.rotation.y = ry;
        hasState = true;
      }
    },
    setWardrobe(w) {
      if (!w) return;
      avatar.applyWardrobe?.(w.outfitId, w.headbandId, false);
    },
    setUmbrella(id) {
      const def = UMBRELLA_COLORS.find((u) => u.id === id);
      if (def) umbrella.userData.setColor(def);
    },
    update(dt, t) {
      if (!hasState) {
        root.visible = false;
        tag.style.display = 'none';
        return;
      }
      root.visible = true;
      const k = 1 - Math.exp(-dt * 12);
      root.position.x += (target.x - root.position.x) * k;
      root.position.y += (target.y - root.position.y) * k;
      root.position.z += (target.z - root.position.z) * k;
      const diff = Math.atan2(Math.sin(target.ry - root.rotation.y), Math.cos(target.ry - root.rotation.y));
      root.rotation.y += diff * Math.min(1, dt * 12);
      const airborne = target.flags & 1;
      avatar.updateAvatar(dt, t, airborne ? 0 : target.speed, reduced);
      const gl = target.flags & 2 ? 1 : 0.01;
      const s = T.MathUtils.lerp(umbrella.scale.x, gl, 1 - Math.exp(-dt * 12));
      umbrella.scale.setScalar(s);
      umbrella.visible = s > 0.05;
      umbrella.rotation.y += dt * 1.4;

      v.set(root.position.x, root.position.y + 1.85, root.position.z).project(camera);
      if (v.z > 1 || Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2) {
        tag.style.display = 'none';
      } else {
        tag.style.display = '';
        tag.style.transform = `translate(-50%, -100%) translate(${(v.x * 0.5 + 0.5) * innerWidth}px, ${(-v.y * 0.5 + 0.5) * innerHeight}px)`;
      }
    },
    dispose() {
      tag.remove();
      scene.remove(root);
      root.traverse((o) => {
        if (o.isMesh) o.geometry?.dispose();
      });
    }
  };
}
