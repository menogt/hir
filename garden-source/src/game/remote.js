// ============================================================================
// PARTNER AVATAR — spawns the other player's character, custom name tag, speech bubble & emotes
// ============================================================================
import * as T from 'three';
import { buildUmbrella, UMBRELLA_COLORS } from './abilities.js';
import { getStickerById } from './chatStickers.js';

/**
 * factories: { girl(scene) => avatarApi, boy(scene) => avatarApi }
 */
export function createRemotePlayer(scene, camera, factories, role, { reduced = false, name = '' } = {}) {
  const avatar = (factories[role] || factories.girl)(scene);
  const root = avatar.player;
  root.traverse((o) => o.layers.set(1));
  const umbrella = buildUmbrella(UMBRELLA_COLORS[0]);
  umbrella.scale.setScalar(0.01);
  umbrella.visible = false;
  umbrella.position.set(0.12, 1.05, 0);
  umbrella.traverse((o) => o.layers.set(1));
  root.add(umbrella);

  let partnerName = (name || '').trim();

  const tag = document.createElement('div');
  tag.className = 'partner-tag';
  document.body.appendChild(tag);

  const bubble = document.createElement('div');
  bubble.className = 'rpg-chat-bubble';
  bubble.hidden = true;
  document.body.appendChild(bubble);
  let bubbleTimer = 0;

  function renderNameTag() {
    const label = partnerName || (role === 'boy' ? 'Prince' : 'Traveler');
    tag.textContent = '';
    const star = document.createElement('span');
    star.textContent = '✦ ';
    tag.appendChild(star);
    tag.appendChild(document.createTextNode(label));
  }
  renderNameTag();

  const target = { x: 0, y: 0, z: 0, ry: 0, speed: 0, flags: 0 };
  let hasState = false;
  let animSpeedOverride = null; // set while this avatar is being led (hand in hand)
  let tagHidden = false; // hide & seek: no floating name to give them away
  let hidden = false; // hide & seek: standing there disguised as something else
  const v = new T.Vector3();

  return {
    role,
    avatar,
    get name() {
      return partnerName || (role === 'boy' ? 'Prince' : 'Traveler');
    },
    get position() {
      return root.position;
    },
    get flags() {
      return target.flags;
    },
    setName(n) {
      partnerName = String(n || '').trim().slice(0, 20);
      renderNameTag();
    },
    showBubble(text, duration = 7.5) {
      const clean = String(text || '').trim().slice(0, 140);
      if (!clean) return;
      bubble.classList.remove('sticker-bubble');
      bubble.textContent = clean;
      bubble.hidden = false;
      bubbleTimer = duration;
    },
    showSticker(stickerId, duration = 6.5) {
      const st = getStickerById(stickerId);
      if (!st) return;
      bubble.classList.add('sticker-bubble');
      bubble.innerHTML = `<span class="chat-sticker-wrap" style="width:74px;height:74px">${st.svg}<span class="chat-sticker-cap">${st.label}</span></span>`;
      bubble.hidden = false;
      bubbleTimer = duration;
    },
    setEmote(id, style = null) {
      if (style) avatar.setSitStyle?.(style);
      avatar.setEmote?.(id, undefined, style);
    },
    setAnimSpeedOverride(speed) {
      animSpeedOverride = typeof speed === 'number' ? speed : null;
    },
    setTagHidden(on) {
      tagHidden = !!on;
    },
    setHidden(on) {
      hidden = !!on;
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
        bubble.hidden = true;
        return;
      }
      root.visible = !hidden;
      const k = 1 - Math.exp(-dt * 12);
      root.position.x += (target.x - root.position.x) * k;
      root.position.y += (target.y - root.position.y) * k;
      root.position.z += (target.z - root.position.z) * k;
      const diff = Math.atan2(Math.sin(target.ry - root.rotation.y), Math.cos(target.ry - root.rotation.y));
      root.rotation.y += diff * Math.min(1, dt * 12);
      const airborne = target.flags & 1;
      avatar.updateAvatar(dt, t, animSpeedOverride !== null ? animSpeedOverride : airborne ? 0 : target.speed, reduced);
      const gl = target.flags & 2 ? 1 : 0.01;
      const s = T.MathUtils.lerp(umbrella.scale.x, gl, 1 - Math.exp(-dt * 12));
      umbrella.scale.setScalar(s);
      umbrella.visible = s > 0.05;
      umbrella.rotation.y += dt * 1.4;

      if (bubbleTimer > 0) {
        bubbleTimer -= dt;
        if (bubbleTimer <= 0) bubble.hidden = true;
      }

      v.set(root.position.x, root.position.y + 1.82, root.position.z).project(camera);
      if (tagHidden || hidden || v.z > 1 || Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2) {
        tag.style.display = 'none';
        if (bubbleTimer > 0) bubble.style.display = 'none';
      } else {
        const sx = (v.x * 0.5 + 0.5) * innerWidth;
        const sy = (-v.y * 0.5 + 0.5) * innerHeight;
        tag.style.display = '';
        tag.style.transform = `translate(-50%, -100%) translate(${sx}px, ${sy}px)`;
        if (bubbleTimer > 0 && !bubble.hidden) {
          bubble.style.display = '';
          bubble.style.transform = `translate(-50%, -100%) translate(${sx}px, ${sy - 28}px)`;
        }
      }
    },
    dispose() {
      tag.remove();
      bubble.remove();
      scene.remove(root);
      root.traverse((o) => {
        if (o.isMesh) o.geometry?.dispose();
      });
    }
  };
}
