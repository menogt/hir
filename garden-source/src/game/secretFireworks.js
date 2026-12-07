import * as T from 'three';

const FONT_5X7 = {
  I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....']
};

function makeFireworkTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.26, 'rgba(255, 245, 224, 0.92)');
  grad.addColorStop(0.58, 'rgba(255, 185, 210, 0.38)');
  grad.addColorStop(1.0, 'rgba(255, 185, 210, 0.0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

const MAX_PARTICLES = 1500;

export function createSecretFireworks({ scene, setMoodByKey, spawnSkyLantern, chime }) {
  const positions = new Float32Array(MAX_PARTICLES * 3);
  const colors = new Float32Array(MAX_PARTICLES * 3);
  const vx = new Float32Array(MAX_PARTICLES);
  const vy = new Float32Array(MAX_PARTICLES);
  const vz = new Float32Array(MAX_PARTICLES);
  const baseR = new Float32Array(MAX_PARTICLES);
  const baseG = new Float32Array(MAX_PARTICLES);
  const baseB = new Float32Array(MAX_PARTICLES);
  const life = new Float32Array(MAX_PARTICLES);
  const maxLife = new Float32Array(MAX_PARTICLES);
  const mode = new Uint8Array(MAX_PARTICLES); // 0=inactive, 1=burst, 2=skytext/heart, 3=rocket
  const phase = new Float32Array(MAX_PARTICLES);

  for (let i = 0; i < MAX_PARTICLES; i++) {
    positions[i * 3 + 1] = -999;
  }

  const geo = new T.BufferGeometry();
  const posAttr = new T.BufferAttribute(positions, 3);
  const colAttr = new T.BufferAttribute(colors, 3);
  posAttr.setUsage(T.DynamicDrawUsage);
  colAttr.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', colAttr);

  const mat = new T.PointsMaterial({
    size: 0.85,
    map: makeFireworkTexture(),
    vertexColors: true,
    transparent: true,
    opacity: 0.96,
    blending: T.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true
  });

  const points = new T.Points(geo, mat);
  points.frustumCulled = false;
  points.layers.enable(0);
  points.layers.enable(1);
  scene.add(points);

  let cursor = 0;
  let activeCount = 0;
  const scheduledWaves = [];

  function allocSlot() {
    const idx = cursor;
    cursor = (cursor + 1) % MAX_PARTICLES;
    return idx;
  }

  function spawnParticle(px, py, pz, velX, velY, velZ, r, g, b, dur, pMode) {
    const i = allocSlot();
    positions[i * 3] = px;
    positions[i * 3 + 1] = py;
    positions[i * 3 + 2] = pz;
    vx[i] = velX;
    vy[i] = velY;
    vz[i] = velZ;
    baseR[i] = colors[i * 3] = r;
    baseG[i] = colors[i * 3 + 1] = g;
    baseB[i] = colors[i * 3 + 2] = b;
    life[i] = dur;
    maxLife[i] = dur;
    mode[i] = pMode;
    phase[i] = (i * 1.37) % (Math.PI * 2);
    activeCount++;
  }

  function spawnChrysanthemum(cx, cy, cz, radius, count, paletteRgb) {
    for (let k = 0; k < count; k++) {
      const u = (k + 0.5) / count;
      const phi = Math.acos(1 - 2 * u);
      const theta = Math.PI * (1 + Math.sqrt(5)) * k;
      const dirX = Math.sin(phi) * Math.cos(theta);
      const dirY = Math.cos(phi);
      const dirZ = Math.sin(phi) * Math.sin(theta);
      const spd = radius * (0.72 + ((k % 5) * 0.08));
      const [r, g, b] = paletteRgb[k % paletteRgb.length];
      spawnParticle(cx, cy, cz, dirX * spd, dirY * spd + 1.2, dirZ * spd, r, g, b, 2.8 + (k % 4) * 0.25, 1);
    }
  }

  // Computes right & center anchor so sky-writing is always right-way-round facing the viewer
  function computeBillboardAnchor(opts) {
    if (typeof opts.anchorX === 'number' && typeof opts.rightX === 'number') {
      return {
        anchorX: opts.anchorX,
        anchorY: opts.anchorY,
        anchorZ: opts.anchorZ,
        rightX: opts.rightX,
        rightZ: opts.rightZ
      };
    }
    let fwdX = typeof opts.fwdX === 'number' ? opts.fwdX : 0;
    let fwdZ = typeof opts.fwdZ === 'number' ? opts.fwdZ : -1;
    const fLen = Math.hypot(fwdX, fwdZ);
    if (fLen < 0.01) {
      fwdX = 0;
      fwdZ = -1;
    } else {
      fwdX /= fLen;
      fwdZ /= fLen;
    }
    const anchorX = (opts.viewerX ?? 0) + fwdX * 30.0;
    const anchorY = Math.max(16.2, (opts.viewerY ?? 0) + 12.2);
    const anchorZ = (opts.viewerZ ?? 0) + fwdZ * 30.0;
    // Viewer right vector = forward x up = (-fwdZ, 0, fwdX)
    const rightX = -fwdZ;
    const rightZ = fwdX;
    return { anchorX, anchorY, anchorZ, rightX, rightZ };
  }

  function spawnTextRow(word, centerX, centerY, centerZ, rightX, rightZ, dotStep, rowRgb, dur) {
    const chars = word.split('');
    const charW = 5;
    const gap = 2;
    const totalCols = chars.length * charW + (chars.length - 1) * gap;
    const startCol = -(totalCols - 1) * 0.5;
    const [r, g, b] = rowRgb;

    for (let ci = 0; ci < chars.length; ci++) {
      const glyph = FONT_5X7[chars[ci]] || FONT_5X7[' '];
      const colOffset = startCol + ci * (charW + gap);
      for (let row = 0; row < 7; row++) {
        const line = glyph[row];
        const py = centerY + (3 - row) * dotStep;
        for (let col = 0; col < 5; col++) {
          if (line[col] !== '#') continue;
          const u = (colOffset + col) * dotStep;
          const tx = centerX + rightX * u;
          const tz = centerZ + rightZ * u;
          // Start condensed near center and pop outward cleanly into target sky coordinate
          const startX = centerX + (tx - centerX) * 0.15;
          const startY = centerY + (py - centerY) * 0.15;
          const startZ = centerZ + (tz - centerZ) * 0.15;
          spawnParticle(
            startX,
            startY,
            startZ,
            (tx - startX) * 1.45,
            (py - startY) * 1.45,
            (tz - startZ) * 1.45,
            r,
            g,
            b,
            dur,
            2
          );
        }
      }
    }
  }

  function spawnHeartOutline(centerX, centerY, centerZ, rightX, rightZ, scaleX, scaleY, dur) {
    const count = 88;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(a), 3);
      const hy = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
      const u = (hx / 16) * scaleX;
      const py = centerY + (hy / 16) * scaleY;
      const tx = centerX + rightX * u;
      const tz = centerZ + rightZ * u;
      const startX = centerX + (tx - centerX) * 0.12;
      const startY = centerY + (py - centerY) * 0.12;
      const startZ = centerZ + (tz - centerZ) * 0.12;
      const pink = i % 2 === 0;
      spawnParticle(
        startX,
        startY,
        startZ,
        (tx - startX) * 1.45,
        (py - startY) * 1.45,
        (tz - startZ) * 1.45,
        pink ? 1.0 : 1.0,
        pink ? 0.45 : 0.78,
        pink ? 0.68 : 0.42,
        dur,
        2
      );
    }
  }

  function launchIlyShow(opts) {
    setMoodByKey?.('twilight', true);
    chime?.([523.25, 659.25, 783.99, 1046.5]);

    const anchor = computeBillboardAnchor(opts);

    const pal1 = [
      [1.0, 0.84, 0.45],
      [1.0, 0.56, 0.72],
      [1.0, 0.96, 0.88]
    ];
    const pal2 = [
      [0.62, 0.90, 1.0],
      [1.0, 0.65, 0.82],
      [1.0, 0.88, 0.52]
    ];

    // Wave 1 (immediate): flanking festive bursts + glowing `"I LOVE YOU"` sky message + rose-gold heart
    spawnChrysanthemum(
      anchor.anchorX - anchor.rightX * 13.5,
      anchor.anchorY + 2.5,
      anchor.anchorZ - anchor.rightZ * 13.5,
      4.5,
      70,
      pal1
    );
    spawnChrysanthemum(
      anchor.anchorX + anchor.rightX * 13.5,
      anchor.anchorY + 2.5,
      anchor.anchorZ + anchor.rightZ * 13.5,
      4.5,
      70,
      pal2
    );

    // Stacked crystal-clear `"I LOVE"` above `"YOU"` framed inside a radiant rose-gold Heart
    spawnTextRow('I LOVE', anchor.anchorX, anchor.anchorY + 2.2, anchor.anchorZ, anchor.rightX, anchor.rightZ, 0.52, [1.0, 0.92, 0.66], 18.0);
    spawnTextRow('YOU', anchor.anchorX, anchor.anchorY - 2.4, anchor.anchorZ, anchor.rightX, anchor.rightZ, 0.52, [1.0, 0.68, 0.82], 18.0);
    spawnHeartOutline(anchor.anchorX, anchor.anchorY + 0.1, anchor.anchorZ, anchor.rightX, anchor.rightZ, 13.8, 9.4, 18.0);

    // Encore waves
    scheduledWaves.push({
      timer: 1.4,
      fn: () => {
        chime?.([587.33, 739.99, 880, 1174.66]);
        spawnChrysanthemum(
          anchor.anchorX - anchor.rightX * 15.0,
          anchor.anchorY - 4.0,
          anchor.anchorZ - anchor.rightZ * 15.0,
          4.2,
          65,
          pal2
        );
        spawnChrysanthemum(
          anchor.anchorX + anchor.rightX * 15.0,
          anchor.anchorY - 4.0,
          anchor.anchorZ + anchor.rightZ * 15.0,
          4.2,
          65,
          pal1
        );
      }
    });
    scheduledWaves.push({
      timer: 3.1,
      fn: () => {
        chime?.([659.25, 830.61, 987.77, 1318.5]);
        spawnChrysanthemum(anchor.anchorX, anchor.anchorY + 10.5, anchor.anchorZ, 5.2, 80, pal1);
      }
    });
  }

  function trigger(kind, opts = {}) {
    if (kind === 'ily') {
      launchIlyShow(opts);
      return;
    }
    if (kind === 'petals') {
      chime?.([523.25, 659.25, 783.99]);
      const cx = opts.viewerX ?? 0;
      const cy = opts.viewerY ?? 0.5;
      const cz = opts.viewerZ ?? 0;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const rx = cx + Math.cos(a) * (3.2 + (i % 3));
        const rz = cz + Math.sin(a) * (3.2 + (i % 3));
        spawnSkyLantern?.(rx, cy + 0.8 + (i % 3) * 0.4, rz);
      }
      spawnChrysanthemum(cx, cy + 7.5, cz - 6.0, 3.6, 85, [
        [1.0, 0.72, 0.86],
        [1.0, 0.90, 0.65]
      ]);
      return;
    }
    if (kind === 'constellation') {
      setMoodByKey?.('twilight', true);
      chime?.([440, 554.37, 659.25, 880]);
      const anchor = computeBillboardAnchor(opts);
      spawnHeartOutline(anchor.anchorX, anchor.anchorY + 1.2, anchor.anchorZ, anchor.rightX, anchor.rightZ, 12.0, 9.0, 22.0);
    }
  }

  function update(dt, t) {
    for (let w = scheduledWaves.length - 1; w >= 0; w--) {
      scheduledWaves[w].timer -= dt;
      if (scheduledWaves[w].timer <= 0) {
        const fn = scheduledWaves[w].fn;
        scheduledWaves.splice(w, 1);
        fn();
      }
    }

    if (activeCount <= 0) return;

    let remaining = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (mode[i] === 0) continue;
      life[i] -= dt;
      if (life[i] <= 0) {
        mode[i] = 0;
        positions[i * 3 + 1] = -999;
        colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = 0;
        continue;
      }
      remaining++;
      const age = maxLife[i] - life[i];
      const idx3 = i * 3;
      if (mode[i] === 2) {
        // Expand into crisp sky-writing / heart over first 0.7s, then hover & twinkle gently
        if (age < 0.7) {
          positions[idx3] += vx[i] * dt;
          positions[idx3 + 1] += vy[i] * dt;
          positions[idx3 + 2] += vz[i] * dt;
        } else {
          positions[idx3 + 1] -= 0.04 * dt;
        }
        const twinkle = 0.78 + Math.sin(t * 7.5 + phase[i]) * 0.22;
        const fade = life[i] < 2.6 ? life[i] / 2.6 : 1.0;
        const amp = twinkle * fade;
        colors[idx3] = baseR[i] * amp;
        colors[idx3 + 1] = baseG[i] * amp;
        colors[idx3 + 2] = baseB[i] * amp;
      } else {
        // Chrysanthemum burst physics
        const drag = Math.exp(-dt * 1.45);
        vx[i] *= drag;
        vy[i] = vy[i] * drag - 1.55 * dt;
        vz[i] *= drag;
        positions[idx3] += vx[i] * dt;
        positions[idx3 + 1] += vy[i] * dt;
        positions[idx3 + 2] += vz[i] * dt;
        const fade = Math.min(1, life[i] / (maxLife[i] * 0.55));
        const twinkle = 0.8 + Math.sin(t * 11 + phase[i]) * 0.2;
        colors[idx3] = baseR[i] * fade * twinkle;
        colors[idx3 + 1] = baseG[i] * fade * twinkle;
        colors[idx3 + 2] = baseB[i] * fade * twinkle;
      }
    }
    activeCount = remaining;
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }

  return {
    trigger,
    computeBillboardAnchor,
    update,
    get isActive() {
      return activeCount > 0;
    }
  };
}
