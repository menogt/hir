// ============================================================================
// GAME FX — pooled particle bursts (1 draw call), glowing projectiles, floating text
// ============================================================================
import * as T from 'three';

const MAX_PARTICLES = 700;

export function createFx(scene, camera, { glowTex } = {}) {
  // ---------------------------------------------------------------- particles
  const pos = new Float32Array(MAX_PARTICLES * 3);
  const col = new Float32Array(MAX_PARTICLES * 3);
  const size = new Float32Array(MAX_PARTICLES);
  const vel = new Float32Array(MAX_PARTICLES * 3);
  const life = new Float32Array(MAX_PARTICLES);
  const maxLife = new Float32Array(MAX_PARTICLES);
  const grav = new Float32Array(MAX_PARTICLES);
  const baseSize = new Float32Array(MAX_PARTICLES);
  let cursor = 0;
  for (let i = 0; i < MAX_PARTICLES; i++) pos[i * 3 + 1] = -999;

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new T.BufferAttribute(size, 1));
  const mat = new T.ShaderMaterial({
    uniforms: { uScale: { value: innerHeight * 0.5 }, uMap: { value: glowTex || null }, uHasMap: { value: glowTex ? 1 : 0 } },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute vec3 color;
      varying vec3 vCol;
      uniform float uScale;
      void main() {
        vCol = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uScale / max(0.1, -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vCol;
      uniform sampler2D uMap;
      uniform float uHasMap;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        // (smoothstep needs edge0 < edge1 — reversed edges are undefined and render squares on some GPUs)
        float a = uHasMap > 0.5 ? texture2D(uMap, gl_PointCoord).a : 1.0 - smoothstep(0.0, 0.5, d);
        a *= 1.0 - smoothstep(0.15, 0.5, d);
        if (a < 0.01) discard;
        gl_FragColor = vec4(vCol * a, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending
  });
  const points = new T.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  scene.add(points);
  addEventListener('resize', () => (mat.uniforms.uScale.value = innerHeight * 0.5));

  const tmpC = new T.Color();
  function emit(x, y, z, vx, vy, vz, color, s, l, g) {
    const i = cursor;
    cursor = (cursor + 1) % MAX_PARTICLES;
    pos.set([x, y, z], i * 3);
    vel.set([vx, vy, vz], i * 3);
    tmpC.set(color);
    col.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
    baseSize[i] = s;
    size[i] = s;
    life[i] = l;
    maxLife[i] = l;
    grav[i] = g;
  }

  /**
   * Radial burst. opts: { count, colors[], speed, up, life, size, gravity, spread (0..1 vertical) }
   */
  function burst(x, y, z, opts = {}) {
    const {
      count = 24,
      colors = ['#ffd6e8'],
      speed = 3,
      up = 1.5,
      life: l = 0.9,
      size: s = 0.22,
      gravity = 3,
      spread = 0.6
    } = opts;
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2;
      const e = (Math.random() - 0.3) * spread;
      const sp = speed * (0.4 + Math.random() * 0.6);
      emit(
        x,
        y,
        z,
        Math.cos(a) * sp * Math.cos(e),
        up * (0.4 + Math.random()) + Math.sin(e) * sp,
        Math.sin(a) * sp * Math.cos(e),
        colors[k % colors.length],
        s * (0.6 + Math.random() * 0.8),
        l * (0.6 + Math.random() * 0.6),
        gravity
      );
    }
  }

  /** Cone of particles (dirX/dirZ normalized), used for gusts. */
  function cone(x, y, z, dirX, dirZ, opts = {}) {
    const { count = 40, colors = ['#ffc2dc'], range = 4.5, halfAngle = 0.9, life: l = 0.6, size: s = 0.2 } = opts;
    const base = Math.atan2(dirX, dirZ);
    for (let k = 0; k < count; k++) {
      const a = base + (Math.random() - 0.5) * 2 * halfAngle;
      const sp = (range / l) * (0.5 + Math.random() * 0.5);
      emit(x, y + Math.random() * 0.5, z, Math.sin(a) * sp, (Math.random() - 0.3) * 1.2, Math.cos(a) * sp, colors[k % colors.length], s * (0.7 + Math.random() * 0.6), l, 0.5);
    }
  }

  /** Swirling ring around a point (storms, updraft pops). */
  function ring(x, y, z, radius, opts = {}) {
    const { count = 60, colors = ['#ffd1e6'], life: l = 1.1, size: s = 0.24, up = 2.2 } = opts;
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2;
      const r = radius * (0.6 + Math.random() * 0.4);
      emit(x + Math.cos(a) * r, y + Math.random() * 0.4, z + Math.sin(a) * r, -Math.sin(a) * 3.2 - Math.cos(a) * 0.6, up * (0.5 + Math.random()), Math.cos(a) * 3.2 - Math.sin(a) * 0.6, colors[k % colors.length], s, l * (0.7 + Math.random() * 0.5), 0.8);
    }
  }

  // ---------------------------------------------------------------- projectiles
  const projectiles = [];
  const projGeo = new T.SphereGeometry(0.13, 12, 8);
  /**
   * opts: { color, speed, range, onHit(x,y,z) -> bool consumed, onEnd(x,y,z), size, trail }
   */
  function projectile(x, y, z, dirX, dirZ, opts = {}) {
    const { color = '#ffd27a', speed = 13, range = 10, size: s = 1, trail = [color], test = null, onEnd = null, arc = 0 } = opts;
    const m = new T.Mesh(projGeo, new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false, blending: T.AdditiveBlending }));
    m.scale.setScalar(s);
    m.position.set(x, y, z);
    scene.add(m);
    projectiles.push({ m, dx: dirX, dz: dirZ, speed, left: range, trail, test, onEnd, vy: arc, done: false });
  }

  // ---------------------------------------------------------------- floating text
  const layer = document.createElement('div');
  layer.className = 'fx-text-layer';
  document.body.appendChild(layer);
  const texts = [];
  const v3 = new T.Vector3();
  function floatText(x, y, z, text, cls = '') {
    const el = document.createElement('div');
    el.className = 'fx-float ' + cls;
    el.textContent = text;
    layer.appendChild(el);
    texts.push({ el, x, y, z, t: 0 });
    if (texts.length > 24) {
      const old = texts.shift();
      old.el.remove();
    }
  }

  function update(dt) {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      const o = i * 3;
      if (life[i] <= 0) {
        pos[o + 1] = -999;
        size[i] = 0;
        continue;
      }
      vel[o + 1] -= grav[i] * dt;
      const drag = Math.exp(-dt * 1.6);
      vel[o] *= drag;
      vel[o + 2] *= drag;
      pos[o] += vel[o] * dt;
      pos[o + 1] += vel[o + 1] * dt;
      pos[o + 2] += vel[o + 2] * dt;
      const k = life[i] / maxLife[i];
      size[i] = baseSize[i] * Math.min(1, k * 2.2);
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;

    for (const p of projectiles) {
      if (p.done) continue;
      const step = p.speed * dt;
      p.m.position.x += p.dx * step;
      p.m.position.z += p.dz * step;
      if (p.vy) {
        p.m.position.y += p.vy * dt;
        p.vy -= 9 * dt;
      }
      p.left -= step;
      if (Math.random() < 0.9) {
        emit(p.m.position.x, p.m.position.y, p.m.position.z, (Math.random() - 0.5) * 0.6, (Math.random() - 0.2) * 0.6, (Math.random() - 0.5) * 0.6, p.trail[Math.floor(Math.random() * p.trail.length)], 0.16, 0.4, 0.2);
      }
      const hit = p.test ? p.test(p.m.position) : false;
      if (hit || p.left <= 0) {
        p.done = true;
        p.onEnd?.(p.m.position.x, p.m.position.y, p.m.position.z, !!hit);
        scene.remove(p.m);
        p.m.material.dispose();
      }
    }
    for (let i = projectiles.length - 1; i >= 0; i--) if (projectiles[i].done) projectiles.splice(i, 1);

    for (let i = texts.length - 1; i >= 0; i--) {
      const tx = texts[i];
      tx.t += dt;
      v3.set(tx.x, tx.y + tx.t * 0.9, tx.z).project(camera);
      if (tx.t > 1.1 || v3.z > 1) {
        tx.el.remove();
        texts.splice(i, 1);
        continue;
      }
      tx.el.style.transform = `translate(-50%, -50%) translate(${(v3.x * 0.5 + 0.5) * innerWidth}px, ${(-v3.y * 0.5 + 0.5) * innerHeight}px)`;
      tx.el.style.opacity = String(Math.min(1, (1.1 - tx.t) * 3));
    }
  }

  return { burst, cone, ring, projectile, floatText, update, points };
}
