import * as T from 'three';

/**
 * 100% Procedural 512×512 Hand-Painted Stylized PBR Map Generator
 * Inspired by Albion Online / Airborn Studios stylized MMORPG environment art:
 * - Low-frequency painterly brushwork & bold readable shapes (no noisy photographic static)
 * - Baked crevice Ambient Occlusion (cool slate/indigo) + warm sunlit bevel highlights
 * - Strong top-to-bottom painterly color gradients on foliage & roof tiles
 */

function makeRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d')];
}

function toTex(canvas, { srgb = true, repeat = [1, 1], clamp = false, aniso = 4 } = {}) {
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  tex.wrapS = clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping;
  tex.wrapT = clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = aniso;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 1. Hand-Painted Stylized Cut-Stone Masonry (Albion-style beveled stone blocks + cool crevice AO)
 */
function buildGraniteMaps(aniso) {
  const rng = makeRng(101);
  const [cCol, ctxC] = makeCanvas(512);
  const [cBmp, ctxB] = makeCanvas(512);
  const [cRgh, ctxR] = makeCanvas(512);

  // Cool slate-blue mortar crevices (classic Albion painted AO)
  ctxC.fillStyle = '#474f5c';
  ctxC.fillRect(0, 0, 512, 512);
  ctxB.fillStyle = '#242424';
  ctxB.fillRect(0, 0, 512, 512);
  ctxR.fillStyle = '#e8e8e8';
  ctxR.fillRect(0, 0, 512, 512);

  const rows = 5;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const cols = r % 2 === 0 ? 4 : 3;
    const cw = 512 / cols;
    const offset = r % 2 === 0 ? 0 : cw * 0.45;
    for (let c = -1; c <= cols; c++) {
      const bx = c * cw + offset + 5;
      const by = r * rh + 5;
      const bw = cw - 10;
      const bh = rh - 10;
      const tone = Math.floor((rng() - 0.5) * 18);

      // Painterly top-to-bottom gradient on each chiseled stone block
      const g = ctxC.createLinearGradient(bx, by, bx, by + bh);
      g.addColorStop(0.0, `rgb(${164 + tone},${168 + tone},${172 + tone})`); // sunlit warm-cool bevel top
      g.addColorStop(0.22, `rgb(${144 + tone},${148 + tone},${154 + tone})`);
      g.addColorStop(0.82, `rgb(${118 + tone},${124 + tone},${134 + tone})`); // cool slate lower face
      g.addColorStop(1.0, `rgb(${92 + tone},${98 + tone},${110 + tone})`);   // painted crevice AO base

      ctxC.fillStyle = g;
      ctxC.beginPath();
      ctxC.roundRect(bx, by, bw, bh, 9);
      ctxC.fill();

      // Broad painterly chisel facets inside stone block
      ctxC.fillStyle = 'rgba(255, 252, 244, 0.14)';
      ctxC.beginPath();
      ctxC.moveTo(bx + 6, by + 4);
      ctxC.lineTo(bx + bw - 8, by + 4);
      ctxC.lineTo(bx + bw * 0.65, by + bh * 0.36);
      ctxC.lineTo(bx + 8, by + bh * 0.28);
      ctxC.closePath();
      ctxC.fill();

      // Subtle crisp rim highlight along top-left bevel
      ctxC.strokeStyle = 'rgba(244, 246, 250, 0.36)';
      ctxC.lineWidth = 2.5;
      ctxC.beginPath();
      ctxC.moveTo(bx + 10, by + 3);
      ctxC.lineTo(bx + bw - 10, by + 3);
      ctxC.stroke();

      // Occasional painterly moss touch tucked in bottom corner
      if (rng() < 0.32) {
        ctxC.fillStyle = 'rgba(98, 128, 84, 0.36)';
        ctxC.beginPath();
        ctxC.ellipse(bx + bw * (0.25 + rng() * 0.5), by + bh - 6, 18 + rng() * 14, 7 + rng() * 5, 0, 0, Math.PI * 2);
        ctxC.fill();
      }

      // Clean beveled bump block
      const bg = ctxB.createLinearGradient(bx, by, bx, by + bh);
      bg.addColorStop(0, '#f0f0f0');
      bg.addColorStop(0.5, '#c4c4c4');
      bg.addColorStop(1, '#848484');
      ctxB.fillStyle = bg;
      ctxB.beginPath();
      ctxB.roundRect(bx + 2, by + 2, bw - 4, bh - 4, 8);
      ctxB.fill();

      ctxR.fillStyle = `rgb(${198 + Math.floor(rng() * 24)},${198 + Math.floor(rng() * 24)},${198 + Math.floor(rng() * 24)})`;
      ctxR.beginPath();
      ctxR.roundRect(bx + 2, by + 2, bw - 4, bh - 4, 8);
      ctxR.fill();
    }
  }

  return {
    graniteColor: toTex(cCol, { srgb: true, repeat: [1.5, 1.5], aniso }),
    graniteBump: toTex(cBmp, { srgb: false, repeat: [1.5, 1.5], aniso }),
    graniteRough: toTex(cRgh, { srgb: false, repeat: [1.5, 1.5], aniso })
  };
}

/**
 * 2. Hand-Painted Stylized Warm Garden Gravel & Cobble Path (low-noise painterly readability)
 */
function buildGravelMaps(aniso) {
  const rng = makeRng(202);
  const [cCol, ctxC] = makeCanvas(512);
  const [cBmp, ctxB] = makeCanvas(512);
  const [cRgh, ctxR] = makeCanvas(512);

  // Warm comfortable Albion sunlit sandy-stone base (zero white glare!)
  ctxC.fillStyle = '#c5baaa';
  ctxC.fillRect(0, 0, 512, 512);
  ctxB.fillStyle = '#888888';
  ctxB.fillRect(0, 0, 512, 512);
  ctxR.fillStyle = '#e0e0e0';
  ctxR.fillRect(0, 0, 512, 512);

  // Broad painterly sand brush dabs (Albion clean path rhythm)
  for (let i = 0; i < 140; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const rx = 20 + rng() * 44;
    const ry = 12 + rng() * 28;
    const warm = rng() > 0.45;
    ctxC.fillStyle = warm ? 'rgba(218,208,192,0.28)' : 'rgba(164,154,140,0.24)';
    ctxC.beginPath();
    ctxC.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
    ctxC.fill();
  }

  // Stylized hand-painted rounded flagstones & soft pebbles (readable, never noisy static)
  for (let i = 0; i < 480; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const rx = 4.5 + rng() * 9.5;
    const ry = 3.2 + rng() * 6.8;
    const rot = rng() * Math.PI;
    const pick = rng();
    const col = pick < 0.3 ? '#aba090' : pick < 0.68 ? '#cfc5b5' : '#bdb3a2';

    ctxC.save();
    ctxC.translate(x, y);
    ctxC.rotate(rot);
    // Soft painted underside AO
    ctxC.fillStyle = 'rgba(92,86,78,0.30)';
    ctxC.beginPath();
    ctxC.ellipse(1, 2, rx, ry, 0, 0, Math.PI * 2);
    ctxC.fill();
    // Pebble body
    ctxC.fillStyle = col;
    ctxC.beginPath();
    ctxC.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctxC.fill();
    // Sunlit top rim
    ctxC.fillStyle = 'rgba(244,238,226,0.32)';
    ctxC.beginPath();
    ctxC.ellipse(-rx * 0.15, -ry * 0.2, rx * 0.55, ry * 0.4, 0, 0, Math.PI * 2);
    ctxC.fill();
    ctxC.restore();

    const bv = Math.floor(135 + pick * 95);
    ctxB.fillStyle = `rgb(${bv},${bv},${bv})`;
    ctxB.beginPath();
    ctxB.ellipse(x, y, rx * 0.85, ry * 0.85, rot, 0, Math.PI * 2);
    ctxB.fill();
  }

  return {
    gravelColor: toTex(cCol, { srgb: true, repeat: [1, 1], aniso }),
    gravelBump: toTex(cBmp, { srgb: false, repeat: [1, 1], aniso }),
    gravelRough: toTex(cRgh, { srgb: false, repeat: [1, 1], aniso })
  };
}

/**
 * 3. Hand-Painted Chunky Albion / Hanok Timber Planks (broad grain strokes + beveled dark seams)
 */
function buildTimberMaps(aniso) {
  const rng = makeRng(303);
  const [cCol, ctxC] = makeCanvas(512);
  const [cBmp, ctxB] = makeCanvas(512);
  const [cRgh, ctxR] = makeCanvas(512);

  ctxC.fillStyle = '#76553f';
  ctxC.fillRect(0, 0, 512, 512);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, 512, 512);
  ctxR.fillStyle = '#c4c4c4';
  ctxR.fillRect(0, 0, 512, 512);

  const planks = 5;
  const pw = 512 / planks;
  for (let p = 0; p < planks; p++) {
    const px = p * pw;
    const tone = (rng() - 0.5) * 18;
    const pg = ctxC.createLinearGradient(px, 0, px + pw, 0);
    pg.addColorStop(0.0, `rgb(${92 + tone},${64 + tone * 0.7},${48 + tone * 0.6})`);
    pg.addColorStop(0.18, `rgb(${148 + tone},${106 + tone * 0.8},${78 + tone * 0.7})`); // warm painted edge bevel
    pg.addColorStop(0.55, `rgb(${126 + tone},${90 + tone * 0.8},${66 + tone * 0.7})`);
    pg.addColorStop(0.92, `rgb(${102 + tone},${72 + tone * 0.7},${54 + tone * 0.6})`);
    pg.addColorStop(1.0, `rgb(${64 + tone},${42 + tone * 0.6},${34 + tone * 0.6})`);
    ctxC.fillStyle = pg;
    ctxC.fillRect(px, 0, pw, 512);

    // Broad stylized painterly wood-grain ribbons
    for (let f = 0; f < 16; f++) {
      const fx = px + 8 + rng() * (pw - 16);
      const w = 3.5 + rng() * 6.5;
      const dark = rng() > 0.45;
      ctxC.strokeStyle = dark ? 'rgba(34,21,18,0.26)' : 'rgba(148,112,92,0.22)';
      ctxC.lineWidth = w;
      ctxC.beginPath();
      ctxC.moveTo(fx, 0);
      ctxC.bezierCurveTo(fx + (rng() - 0.5) * 14, 170, fx + (rng() - 0.5) * 14, 340, fx, 512);
      ctxC.stroke();

      ctxB.strokeStyle = dark ? 'rgba(72,72,72,0.34)' : 'rgba(182,182,182,0.34)';
      ctxB.lineWidth = w * 0.8;
      ctxB.beginPath();
      ctxB.moveTo(fx, 0);
      ctxB.bezierCurveTo(fx + (rng() - 0.5) * 10, 170, fx + (rng() - 0.5) * 10, 340, fx, 512);
      ctxB.stroke();
    }

    // Crisp dark chamfered plank groove + warm left highlight
    ctxC.fillStyle = 'rgba(20,12,12,0.72)';
    ctxC.fillRect(px, 0, 4.5, 512);
    ctxC.fillStyle = 'rgba(166,132,108,0.28)';
    ctxC.fillRect(px + 5, 0, 3, 512);

    ctxB.fillStyle = 'rgb(24,24,24)';
    ctxB.fillRect(px, 0, 5, 512);
    ctxB.fillStyle = 'rgb(212,212,212)';
    ctxB.fillRect(px + 5, 0, 4, 512);
  }

  return {
    timberColor: toTex(cCol, { srgb: true, repeat: [1.5, 1.5], aniso }),
    timberBump: toTex(cBmp, { srgb: false, repeat: [1.5, 1.5], aniso }),
    timberRough: toTex(cRgh, { srgb: false, repeat: [1.5, 1.5], aniso })
  };
}

/**
 * 4. Crisp High-Contrast Sculpted Korean Giwa Roof Tiles (1024×1024)
 */
function buildGiwaMaps(aniso) {
  const rng = makeRng(404);
  const S = 1024;
  const [cCol, ctxC] = makeCanvas(S);
  const [cBmp, ctxB] = makeCanvas(S);
  const [cRgh, ctxR] = makeCanvas(S);

  const cols = 10;
  const rows = 10;
  const cw = S / cols;
  const rh = S / rows;

  for (let c = 0; c < cols; c++) {
    const x0 = c * cw;
    const gCol = ctxC.createLinearGradient(x0, 0, x0 + cw, 0);
    gCol.addColorStop(0.0, '#1a2230');   // deep indigo-charcoal groove AO
    gCol.addColorStop(0.22, '#6c7f98');  // crisp sunlit curved giwa tile ridge
    gCol.addColorStop(0.40, '#445266');
    gCol.addColorStop(0.72, '#242d3d');  // concave trough shadow
    gCol.addColorStop(0.90, '#55667c');
    gCol.addColorStop(1.0, '#18202c');
    ctxC.fillStyle = gCol;
    ctxC.fillRect(x0, 0, cw + 1, S);

    const gBmp = ctxB.createLinearGradient(x0, 0, x0 + cw, 0);
    gBmp.addColorStop(0.0, '#282828');
    gBmp.addColorStop(0.24, '#ffffff');
    gBmp.addColorStop(0.46, '#909090');
    gBmp.addColorStop(0.76, '#242424');
    gBmp.addColorStop(1.0, '#585858');
    ctxB.fillStyle = gBmp;
    ctxB.fillRect(x0, 0, cw + 1, S);

    ctxR.fillStyle = '#a8a8a8';
    ctxR.fillRect(x0, 0, cw + 1, S);
  }

  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    ctxC.fillStyle = 'rgba(12, 16, 26, 0.76)';
    ctxC.fillRect(0, y, S, 12);
    ctxC.fillStyle = 'rgba(190, 210, 236, 0.36)';
    ctxC.fillRect(0, y + 12, S, 7);
    ctxB.fillStyle = '#141414';
    ctxB.fillRect(0, y, S, 12);
    ctxB.fillStyle = '#f0f0f0';
    ctxB.fillRect(0, y + 12, S, 7);
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tint = rng() > 0.5 ? 'rgba(145,172,205,0.11)' : 'rgba(20,26,38,0.14)';
      ctxC.fillStyle = tint;
      ctxC.fillRect(c * cw, r * rh, cw, rh);
    }
  }

  return {
    giwaColor: toTex(cCol, { srgb: true, repeat: [3.6, 2.4], aniso }),
    giwaBump: toTex(cBmp, { srgb: false, repeat: [3.6, 2.4], aniso }),
    giwaRough: toTex(cRgh, { srgb: false, repeat: [3.6, 2.4], aniso })
  };
}

/**
 * 5. Warm Ivory Hanji Lattice Screens (hand-painted warm paper glow + crisp dark wood changsal grid)
 */
function buildHanjiMaps(aniso) {
  const rng = makeRng(505);
  const [cCol, ctxC] = makeCanvas(512);
  const [cBmp, ctxB] = makeCanvas(512);
  const [cEmi, ctxE] = makeCanvas(512);

  const hg = ctxC.createLinearGradient(0, 0, 0, 512);
  hg.addColorStop(0.0, '#fbf1dc');
  hg.addColorStop(0.75, '#f2e0be');
  hg.addColorStop(1.0, '#e2ca9f');
  ctxC.fillStyle = hg;
  ctxC.fillRect(0, 0, 512, 512);

  ctxB.fillStyle = '#707070';
  ctxB.fillRect(0, 0, 512, 512);
  ctxE.fillStyle = '#f0d5a0';
  ctxE.fillRect(0, 0, 512, 512);

  // Soft painterly warm backlight glow in center of paper panes
  const glow = ctxC.createRadialGradient(256, 200, 12, 256, 200, 220);
  glow.addColorStop(0, 'rgba(255,250,234,0.48)');
  glow.addColorStop(1, 'rgba(235,205,160,0.08)');
  ctxC.fillStyle = glow;
  ctxC.fillRect(0, 0, 512, 392);

  // Subtle paper fibers
  for (let i = 0; i < 420; i++) {
    const x = rng() * 512;
    const y = rng() * 390;
    const len = 10 + rng() * 24;
    const a = rng() * Math.PI * 2;
    ctxC.strokeStyle = 'rgba(255,252,244,0.28)';
    ctxC.lineWidth = 1.2;
    ctxC.beginPath();
    ctxC.moveTo(x, y);
    ctxC.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctxC.stroke();
  }

  const drawBar = (x, y, w, h) => {
    ctxC.fillStyle = '#47332e';
    ctxC.fillRect(x, y, w, h);
    ctxC.fillStyle = 'rgba(138,104,88,0.32)';
    ctxC.fillRect(x + 1, y + 1, Math.max(2, w - 2), 2);
    ctxB.fillStyle = '#f0f0f0';
    ctxB.fillRect(x, y, w, h);
    ctxE.fillStyle = '#18110e';
    ctxE.fillRect(x, y, w, h);
  };

  drawBar(0, 0, 512, 24);
  drawBar(0, 488, 512, 24);
  drawBar(0, 0, 24, 512);
  drawBar(488, 0, 24, 512);
  drawBar(0, 388, 512, 124);

  const vCols = 6;
  for (let c = 1; c < vCols; c++) {
    drawBar(Math.round((c / vCols) * 512) - 5, 16, 10, 376);
  }
  const hRows = 7;
  for (let r = 1; r < hRows; r++) {
    drawBar(16, Math.round((r / hRows) * 388) - 4, 480, 8);
  }

  return {
    hanjiColor: toTex(cCol, { srgb: true, repeat: [2, 1], aniso }),
    hanjiBump: toTex(cBmp, { srgb: false, repeat: [2, 1], aniso }),
    hanjiEmissive: toTex(cEmi, { srgb: true, repeat: [2, 1], aniso })
  };
}

/**
 * 6. Stylized Hand-Painted Cherry Bark (restored from pre-today 8b540c8)
 */
function buildCherryBarkMaps(aniso) {
  const rng = makeRng(606);
  const [cCol, ctxC] = makeCanvas(512);
  const [cBmp, ctxB] = makeCanvas(512);
  const [cRgh, ctxR] = makeCanvas(512);

  ctxC.fillStyle = '#6b4a3c';
  ctxC.fillRect(0, 0, 512, 512);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, 512, 512);
  ctxR.fillStyle = '#d4d4d4';
  ctxR.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 44; i++) {
    const x = rng() * 512;
    const w = 10 + rng() * 22;
    const dark = rng() > 0.48;
    ctxC.strokeStyle = dark ? 'rgba(34,23,23,0.42)' : 'rgba(118,92,80,0.34)';
    ctxC.lineWidth = w;
    ctxC.beginPath();
    ctxC.moveTo(x, 0);
    ctxC.bezierCurveTo(x + (rng() - 0.5) * 28, 170, x + (rng() - 0.5) * 28, 340, x, 512);
    ctxC.stroke();

    ctxB.strokeStyle = dark ? 'rgba(48,48,48,0.45)' : 'rgba(192,192,192,0.45)';
    ctxB.lineWidth = w * 0.85;
    ctxB.beginPath();
    ctxB.moveTo(x, 0);
    ctxB.bezierCurveTo(x + (rng() - 0.5) * 24, 170, x + (rng() - 0.5) * 24, 340, x, 512);
    ctxB.stroke();
  }

  for (let i = 0; i < 160; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const len = 18 + rng() * 44;
    const h = 3 + rng() * 4.5;
    ctxC.fillStyle = rng() > 0.25 ? 'rgba(142,114,98,0.42)' : 'rgba(92,118,78,0.32)';
    ctxC.beginPath();
    ctxC.roundRect(x, y, len, h, 2);
    ctxC.fill();
  }

  return {
    barkColor: toTex(cCol, { srgb: true, repeat: [1, 3], aniso }),
    barkBump: toTex(cBmp, { srgb: false, repeat: [1, 3], aniso }),
    barkRough: toTex(cRgh, { srgb: false, repeat: [1, 3], aniso })
  };
}

/**
 * 7. Hand-Painted Albion Stylized Meadow Grass (restored from pre-today 8b540c8)
 */
function buildMossyGrassMaps(aniso) {
  const rng = makeRng(707);
  const [cCol, ctxC] = makeCanvas(512);
  const [cBmp, ctxB] = makeCanvas(512);
  const [cRgh, ctxR] = makeCanvas(512);

  ctxC.fillStyle = '#9cc078';
  ctxC.fillRect(0, 0, 512, 512);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, 512, 512);
  ctxR.fillStyle = '#e6e6e6';
  ctxR.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 140; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const rx = 24 + rng() * 54;
    const ry = 18 + rng() * 38;
    const pick = rng();
    ctxC.fillStyle =
      pick < 0.34
        ? 'rgba(62, 120, 92, 0.26)'
        : pick < 0.70
          ? 'rgba(196, 214, 104, 0.28)'
          : 'rgba(110, 144, 96, 0.22)';
    ctxC.beginPath();
    ctxC.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
    ctxC.fill();
  }

  for (let i = 0; i < 520; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const blades = 3;
    const light = rng() > 0.45;
    ctxC.strokeStyle = light ? 'rgba(168, 194, 130, 0.42)' : 'rgba(66, 96, 68, 0.38)';
    ctxC.lineWidth = 2.6;
    ctxC.lineCap = 'round';
    for (let b = 0; b < blades; b++) {
      const ox = (b - 1) * 4;
      const h = 8 + rng() * 10;
      const lean = (b - 1) * 4 + (rng() - 0.5) * 3;
      ctxC.beginPath();
      ctxC.moveTo(x + ox, y);
      ctxC.quadraticCurveTo(x + ox + lean * 0.5, y - h * 0.6, x + ox + lean, y - h);
      ctxC.stroke();
    }
    const bv = light ? 172 : 96;
    ctxB.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    ctxB.fillRect(x - 4, y - 6, 8, 6);
  }

  return {
    grassColor: toTex(cCol, { srgb: true, repeat: [14, 14], aniso }),
    grassBump: toTex(cBmp, { srgb: false, repeat: [14, 14], aniso }),
    grassRough: toTex(cRgh, { srgb: false, repeat: [14, 14], aniso })
  };
}

/**
 * 8. Bleed-Safe Hand-Painted Sakura Blossom Cluster Alpha Card (restored from pre-today 8b540c8)
 */
function buildSakuraAlphaCard(aniso) {
  const rng = makeRng(808);
  const [rgbCanvas, rgbCtx] = makeCanvas(512);
  const [maskCanvas, maskCtx] = makeCanvas(512);

  rgbCtx.fillStyle = '#F2C0D0';
  rgbCtx.fillRect(0, 0, 512, 512);
  maskCtx.clearRect(0, 0, 512, 512);

  function drawFivePetalBlossom(cx, cy, r, rot, baseColor, rimColor) {
    for (const [ctx, isMask] of [[rgbCtx, false], [maskCtx, true]]) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      for (let p = 0; p < 5; p++) {
        ctx.save();
        ctx.rotate((p / 5) * Math.PI * 2);
        if (isMask) {
          ctx.fillStyle = '#ffffff';
        } else {
          const g = ctx.createRadialGradient(0, r * 0.22, r * 0.1, 0, r * 0.55, r * 0.9);
          g.addColorStop(0, baseColor);
          g.addColorStop(1, rimColor);
          ctx.fillStyle = g;
        }
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-r * 0.52, r * 0.28, -r * 0.45, r * 0.92, -r * 0.08, r * 0.98);
        ctx.lineTo(0, r * 0.84);
        ctx.lineTo(r * 0.08, r * 0.98);
        ctx.bezierCurveTo(r * 0.45, r * 0.92, r * 0.52, r * 0.28, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      if (!isMask) {
        ctx.fillStyle = '#c46c92';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde6ab';
        for (let s = 0; s < 5; s++) {
          const sa = (s / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(Math.cos(sa) * r * 0.2, Math.sin(sa) * r * 0.2, Math.max(1.4, r * 0.055), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  for (let i = 0; i < 40; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.65) * 182;
    const cx = 256 + Math.cos(a) * rad;
    const cy = 276 + Math.sin(a) * rad * 0.86;
    drawFivePetalBlossom(cx, cy, 28 + rng() * 18, rng() * Math.PI * 2, '#C780A2', '#E29EB9');
  }
  for (let i = 0; i < 52; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.72) * 172;
    const cx = 256 + Math.cos(a) * rad;
    const cy = 248 + Math.sin(a) * rad * 0.88;
    drawFivePetalBlossom(cx, cy, 24 + rng() * 16, rng() * Math.PI * 2, '#ECA4C0', '#F7D2DF');
  }
  for (let i = 0; i < 38; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.76) * 142;
    const cx = 256 + Math.cos(a) * rad;
    const cy = 212 + Math.sin(a) * rad * 0.78;
    drawFivePetalBlossom(cx, cy, 19 + rng() * 14, rng() * Math.PI * 2, '#F9DCE5', '#FFF7FA');
  }

  const [outCanvas, outCtx] = makeCanvas(512);
  const rgbData = rgbCtx.getImageData(0, 0, 512, 512);
  const maskData = maskCtx.getImageData(0, 0, 512, 512);
  const outImg = outCtx.createImageData(512, 512);
  for (let i = 0; i < rgbData.data.length; i += 4) {
    outImg.data[i] = rgbData.data[i];
    outImg.data[i + 1] = rgbData.data[i + 1];
    outImg.data[i + 2] = rgbData.data[i + 2];
    outImg.data[i + 3] = maskData.data[i + 3];
  }
  outCtx.putImageData(outImg, 0, 0);

  return toTex(outCanvas, { srgb: true, clamp: true, aniso });
}

/**
 * Alpha-card atlas from a painted canvas. Clear pixels are given `bleed`'s colour so mipmaps never
 * pull in dark or white fringes (a canvas texture would drop that colour, a DataTexture keeps it).
 * Row 0 of the canvas is v = 0.
 */
function atlasTex(ctx, size, bleed, aniso) {
  const img = ctx.getImageData(0, 0, size, size);
  const d = new Uint8Array(img.data.buffer.slice(0));
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 24) {
      d[i] = bleed[0];
      d[i + 1] = bleed[1];
      d[i + 2] = bleed[2];
    }
  }
  const tex = new T.DataTexture(d, size, size, T.RGBAFormat);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
  tex.anisotropy = Math.min(4, aniso);
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Sakura canopy atlas: three blossom clusters, one hanging strand and one opaque patch (canopy core).
 * Painted almost white: the canopy geometry supplies the pink.
 */
function buildBlossomAtlas(aniso) {
  const rng = makeRng(4207);
  const [, ctx] = makeCanvas(512);

  function flower(x, y, r, tone) {
    const rot = rng() * Math.PI * 2;
    const squash = 0.72 + rng() * 0.28;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rng() * Math.PI);
    ctx.scale(1, squash);
    ctx.rotate(rot);
    for (let p = 0; p < 5; p++) {
      ctx.save();
      ctx.rotate((p / 5) * Math.PI * 2);
      const lift = tone * (0.95 + rng() * 0.09);
      const px = (v) => Math.min(255, Math.round(v * lift));
      const g = ctx.createLinearGradient(0, 0, 0, r);
      g.addColorStop(0, `rgb(${px(236)},${px(204)},${px(222)})`);
      g.addColorStop(0.45, `rgb(${px(250)},${px(236)},${px(246)})`);
      g.addColorStop(1, `rgb(${px(255)},${px(252)},${px(255)})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-r * 0.62, r * 0.3, -r * 0.5, r * 0.98, -r * 0.1, r);
      ctx.lineTo(0, r * 0.86);
      ctx.lineTo(r * 0.1, r);
      ctx.bezierCurveTo(r * 0.5, r * 0.98, r * 0.62, r * 0.3, 0, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(186,120,164,0.30)';
      ctx.lineWidth = Math.max(1, r * 0.05);
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(208,120,164,0.7)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,226,170,0.9)';
    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2 + 0.6;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24, Math.max(1, r * 0.05), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (const [tx, ty] of [[0, 0], [256, 0], [0, 256]]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(tx + 2, ty + 2, 252, 252);
    ctx.clip();
    for (const [count, spread, tone] of [[16, 98, 0.86], [14, 94, 0.94], [10, 78, 1.0]]) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + rng() * 0.8;
        const rad = Math.sqrt((i + 0.6) / count) * spread;
        flower(tx + 128 + Math.cos(a * 2.4) * rad, ty + 128 + Math.sin(a * 2.4) * rad, 24 + rng() * 9, tone);
      }
    }
    ctx.restore();
  }

  // Hanging strand (128 x 256): full at the top, single small blossoms at the tip
  for (let i = 0; i < 58; i++) {
    const t = i / 57;
    const w = 44 * (1 - t * 0.8);
    flower(320 + (rng() - 0.5) * 2 * w, 276 + t * 216, 19 - t * 8, 0.86 + rng() * 0.14);
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(388, 256, 124, 256);
  return atlasTex(ctx, 512, [246, 218, 226], aniso);
}

/** Shrub atlas: three sprays of broad leaves (light values), two azalea blooms and an opaque patch. */
function buildShrubAtlas(aniso) {
  const rng = makeRng(7331);
  const [, ctx] = makeCanvas(512);
  function leaf(x, y, len, ang, tone) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    const w = len * (0.36 + rng() * 0.1);
    const v = (k) => Math.min(255, Math.round(k * tone));
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, `rgb(${v(150)},${v(158)},${v(146)})`);
    g.addColorStop(1, `rgb(${v(244)},${v(250)},${v(226)})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.25, -w, len * 0.75, -w * 0.85, len, 0);
    ctx.bezierCurveTo(len * 0.75, w * 0.85, len * 0.25, w, 0, 0);
    ctx.fill();
    // Shaded lower half and a pale midrib
    ctx.fillStyle = 'rgba(40,60,40,0.16)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.25, w, len * 0.75, w * 0.85, len, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,236,0.4)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(len * 0.08, 0);
    ctx.lineTo(len * 0.9, 0);
    ctx.stroke();
    ctx.restore();
  }
  for (const [tx, ty] of [[0, 0], [256, 0], [0, 256]]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(tx + 2, ty + 2, 252, 252);
    ctx.clip();
    for (const [count, spread, tone] of [[34, 74, 0.62], [28, 62, 0.82], [18, 42, 1.0]]) {
      for (let i = 0; i < count; i++) {
        const a = i * 2.4 + rng() * 0.6;
        const d = Math.sqrt((i + 0.5) / count) * spread;
        leaf(tx + 128 + Math.cos(a) * d, ty + 128 + Math.sin(a) * d, 40 + rng() * 16, a + (rng() - 0.5) * 1.1, tone);
      }
    }
    ctx.restore();
  }
  // Azaleas: broad ruffled petals, deeper throat
  for (const [bx, by, turn] of [[320, 320, 0.2], [320, 448, 0.9]]) {
    for (let p = 0; p < 5; p++) {
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(turn + (p / 5) * Math.PI * 2);
      const g = ctx.createLinearGradient(0, 0, 0, 58);
      g.addColorStop(0, 'rgb(206,72,120)');
      g.addColorStop(0.35, 'rgb(240,146,178)');
      g.addColorStop(1, 'rgb(255,206,220)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-42, 16, -30, 60, -8, 57);
      ctx.quadraticCurveTo(0, 51, 8, 58);
      ctx.bezierCurveTo(32, 60, 40, 16, 0, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(190,80,124,0.4)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(255,238,214,0.95)';
    ctx.lineWidth = 2.4;
    for (let s = 0; s < 5; s++) {
      const a = turn + s * 1.25 + 0.5;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a) * 20, by + Math.sin(a) * 20);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(388, 256, 124, 256);
  return atlasTex(ctx, 512, [170, 178, 160], aniso);
}

/** Boulder skin: soft brushed granite with a few long cracks, painted as light values. Tiles. */
function buildRockMaps(aniso) {
  const rng = makeRng(8087);
  const [cCol, ctxC] = makeCanvas(512);
  const [cBmp, ctxB] = makeCanvas(512);
  ctxC.fillStyle = '#d6d4d2';
  ctxC.fillRect(0, 0, 512, 512);
  ctxB.fillStyle = '#909090';
  ctxB.fillRect(0, 0, 512, 512);
  const tiled = (x, y, reach, draw) => {
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
      if (x + ox > -reach && x + ox < 512 + reach && y + oy > -reach && y + oy < 512 + reach) draw(x + ox, y + oy);
    }
  };
  for (let i = 0; i < 260; i++) {
    const rx = 16 + rng() * 52;
    const ry = 6 + rng() * 16;
    const rot = -0.7 + (rng() - 0.5) * 0.7;
    const light = rng() > 0.48;
    const cool = rng() > 0.5;
    const col = light ? 'rgba(248,244,236,0.20)' : cool ? 'rgba(140,146,162,0.20)' : 'rgba(158,148,138,0.20)';
    tiled(rng() * 512, rng() * 512, rx, (x, y) => {
      ctxC.fillStyle = col;
      ctxC.beginPath();
      ctxC.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
      ctxC.fill();
      ctxB.fillStyle = light ? 'rgba(210,210,210,0.16)' : 'rgba(80,80,80,0.16)';
      ctxB.beginPath();
      ctxB.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
      ctxB.fill();
    });
  }
  for (let i = 0; i < 9; i++) {
    const pts = [];
    let a = rng() * 6.28;
    let px = 0;
    let py = 0;
    for (let k = 0; k < 7; k++) {
      pts.push([px, py]);
      a += (rng() - 0.5) * 1.1;
      px += Math.cos(a) * (18 + rng() * 26);
      py += Math.sin(a) * (18 + rng() * 26);
    }
    tiled(rng() * 512, rng() * 512, 260, (x, y) => {
      for (const [ctx, col, w, off] of [[ctxC, 'rgba(255,252,244,0.5)', 2.6, 2.2], [ctxC, 'rgba(84,82,94,0.55)', 2.4, 0], [ctxB, 'rgba(10,10,10,0.8)', 4, 0]]) {
        ctx.strokeStyle = col;
        ctx.lineWidth = w;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        pts.forEach(([qx, qy], k) => (k ? ctx.lineTo(x + qx + off, y + qy + off) : ctx.moveTo(x + qx + off, y + qy + off)));
        ctx.stroke();
      }
    });
  }
  return { rockColor: toTex(cCol, { srgb: true, aniso }), rockBump: toTex(cBmp, { srgb: false, aniso }) };
}

/** Korean pine atlas: three fans of long needles plus an opaque patch, painted as light values. */
function buildPineAtlas(aniso) {
  const rng = makeRng(5113);
  const [, ctx] = makeCanvas(512);
  function fan(x, y, len, tone) {
    const needles = 34;
    for (let i = 0; i < needles; i++) {
      // Mostly up and out, a few drooping
      const a = -Math.PI / 2 + ((i / (needles - 1)) * 2 - 1) * 2.05 + (rng() - 0.5) * 0.12;
      const l = len * (0.78 + rng() * 0.3) * (1 - Math.abs(a + Math.PI / 2) * 0.12);
      const ex = x + Math.cos(a) * l;
      const ey = y + Math.sin(a) * l;
      const nx = -Math.sin(a) * 2.5;
      const ny = Math.cos(a) * 2.5;
      const g = ctx.createLinearGradient(x, y, ex, ey);
      const v0 = Math.round(118 * tone);
      const v1 = Math.round(Math.min(255, 250 * tone * (0.9 + rng() * 0.14)));
      g.addColorStop(0, `rgb(${v0},${v0},${v0})`);
      g.addColorStop(1, `rgb(${v1},${v1},${Math.round(v1 * 0.94)})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - nx, y - ny);
      ctx.lineTo(x + nx, y + ny);
      ctx.lineTo(ex + nx * 0.3, ey + ny * 0.3);
      ctx.lineTo(ex - nx * 0.3, ey - ny * 0.3);
      ctx.fill();
    }
  }
  for (const [tx, ty] of [[0, 0], [256, 0], [0, 256]]) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(tx + 2, ty + 2, 252, 252);
    ctx.clip();
    for (const [count, spread, tone, yy] of [[7, 74, 0.66, 150], [6, 62, 0.84, 158], [4, 44, 1.0, 172]]) {
      for (let i = 0; i < count; i++) {
        const u = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
        fan(tx + 128 + u * spread + (rng() - 0.5) * 14, ty + yy + Math.abs(u) * 14 + (rng() - 0.5) * 34, 66 + rng() * 16, tone);
      }
    }
    ctx.restore();
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(388, 256, 124, 256);
  return atlasTex(ctx, 512, [150, 150, 142], aniso);
}

/**
 * Tree bark: long interlocking plates with dark furrows, painted as light values (the trunk's
 * vertex colours tint it). Tiles in both directions.
 */
function buildTreeBarkMaps(aniso) {
  const rng = makeRng(6121);
  const [cCol, ctxC] = makeCanvas(512);
  const [cBmp, ctxB] = makeCanvas(512);
  ctxC.fillStyle = '#a29a95';
  ctxC.fillRect(0, 0, 512, 512);
  ctxB.fillStyle = '#1c1c1c';
  ctxB.fillRect(0, 0, 512, 512);
  const cols = 7;
  const cw = 512 / cols;
  for (let c = 0; c < cols; c++) {
    let y = -rng() * 120;
    while (y < 512) {
      const h = 90 + rng() * 130;
      const w = cw * (0.70 + rng() * 0.22);
      const x = c * cw + (cw - w) / 2 + (rng() - 0.5) * 10;
      const v = 196 + rng() * 40;
      const bend = (rng() - 0.5) * 22;
      for (const oy of [0, -512, 512]) {
        for (const ox of [0, -512, 512]) {
          const X = x + ox;
          const Y = y + oy;
          if (X > 520 || X + w < -8 || Y > 520 || Y + h < -8) continue;
          for (const [ctx, bump] of [[ctxC, false], [ctxB, true]]) {
            const g = ctx.createLinearGradient(X, 0, X + w, 0);
            const s = (k) => {
              const q = Math.round(bump ? k * 225 : v * (0.76 + k * 0.28));
              return bump ? `rgb(${q},${q},${q})` : `rgb(${q},${Math.round(q * 0.975)},${Math.round(q * 0.95)})`;
            };
            g.addColorStop(0, s(0.35));
            g.addColorStop(0.28, s(1));
            g.addColorStop(0.7, s(0.85));
            g.addColorStop(1, s(0.2));
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(X + w * 0.5, Y);
            ctx.bezierCurveTo(X + w * 1.1, Y + h * 0.15, X + w + bend, Y + h * 0.8, X + w * 0.5 + bend * 0.4, Y + h - 5);
            ctx.bezierCurveTo(X + bend, Y + h * 0.8, X - w * 0.1, Y + h * 0.15, X + w * 0.5, Y);
            ctx.fill();
          }
        }
      }
      y += h * 0.86;
    }
  }
  return {
    treeBarkColor: toTex(cCol, { srgb: true, aniso }),
    treeBarkBump: toTex(cBmp, { srgb: false, aniso })
  };
}

/**
 * 10. Rich Hand-Painted Albion Online Stylized Azure Sky Dome with Sculpted Cumulus Clouds (1024×512)
 */
function buildSpringSkyTexture(aniso) {
  const rng = makeRng(1111);
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Crisp, comfortable Albion cerulean-to-azure gradient (zero glaring whiteout!)
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#1c5aa3');   // deep rich Albion cerulean zenith
  grad.addColorStop(0.18, '#3074c2');  // vibrant royal azure upper sky
  grad.addColorStop(0.35, '#559bdd');  // clear spring highland blue
  grad.addColorStop(0.46, '#84bee9');  // soft sunlit lower sky
  grad.addColorStop(0.515, '#b8d7ec'); // gentle crisp alpine horizon
  grad.addColorStop(0.58, '#88acc8');  // cool reflection ground transition
  grad.addColorStop(1.0, '#4f6d88');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft warm golden sun aura tucked in the upper-right sky (comfortably warm, never blinding!)
  const sunX = 760;
  const sunY = 148;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 175);
  sunGlow.addColorStop(0.0, 'rgba(255, 246, 214, 0.85)');
  sunGlow.addColorStop(0.22, 'rgba(255, 232, 184, 0.42)');
  sunGlow.addColorStop(0.58, 'rgba(242, 224, 198, 0.14)');
  sunGlow.addColorStop(1.0, 'rgba(255, 240, 210, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(sunX - 180, sunY - 180, 360, 360);

  // Delicate high-altitude stylized wind-swept cirrus ribbons
  for (let i = 0; i < 14; i++) {
    const cx = rng() * 1024;
    const cy = 62 + rng() * 78;
    const rx = 55 + rng() * 95;
    const ry = 4 + rng() * 8;
    for (const wx of [cx - 1024, cx, cx + 1024]) {
      const cg = ctx.createRadialGradient(wx, cy, 2, wx, cy, rx);
      cg.addColorStop(0, 'rgba(232, 244, 255, 0.28)');
      cg.addColorStop(0.65, 'rgba(216, 234, 250, 0.10)');
      cg.addColorStop(1, 'rgba(216, 234, 250, 0)');
      ctx.save();
      ctx.translate(wx, cy);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Hand-painted Albion Online stylized cumulus clouds:
  // sculpted billowing puffs with cool periwinkle flat undersides & warm cream sunlit crowns!
  function drawStylizedCloud(cx, cy, width, height, scale = 1.0) {
    const puffCount = 5 + Math.floor(rng() * 3);
    const puffs = [];
    for (let p = 0; p < puffCount; p++) {
      const u = puffCount === 1 ? 0 : (p / (puffCount - 1)) * 2 - 1; // -1..1
      const arch = Math.cos(u * Math.PI * 0.48);
      const px = u * width * 0.44 + (rng() - 0.5) * width * 0.08;
      const py = -arch * height * 0.34 + (rng() - 0.5) * height * 0.12;
      const r = (height * (0.34 + arch * 0.28) + rng() * 6) * scale;
      puffs.push({ px, py, r });
    }

    for (const ox of [-1024, 0, 1024]) {
      const bx = cx + ox;
      if (bx + width < -60 || bx - width > 1084) continue;

      // 1. Flat cool periwinkle-blue shaded cloud base (classic Albion / Ghibli cloud volume!)
      ctx.fillStyle = 'rgba(118, 152, 198, 0.72)';
      ctx.beginPath();
      ctx.ellipse(bx, cy + height * 0.14, width * 0.48, height * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const pf of puffs) {
        ctx.beginPath();
        ctx.arc(bx + pf.px, cy + pf.py + pf.r * 0.20, pf.r * 0.96, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Crisp mid-tone cloud body
      ctx.fillStyle = 'rgba(222, 236, 249, 0.88)';
      ctx.beginPath();
      ctx.ellipse(bx, cy + height * 0.06, width * 0.45, height * 0.19, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const pf of puffs) {
        ctx.beginPath();
        ctx.arc(bx + pf.px, cy + pf.py + pf.r * 0.04, pf.r * 0.92, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Warm sunlit cream-ivory upper crown puffs
      ctx.fillStyle = 'rgba(255, 250, 240, 0.94)';
      for (const pf of puffs) {
        ctx.beginPath();
        ctx.arc(bx + pf.px - pf.r * 0.08, cy + pf.py - pf.r * 0.12, pf.r * 0.74, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Curated ring of sculpted clouds framing the mountain vista & horizon cleanly
  const heroClouds = [
    [120, 185, 130, 44, 1.0],
    [295, 150, 155, 52, 1.05],
    [475, 196, 120, 38, 0.95],
    [635, 162, 145, 48, 1.0],
    [835, 188, 135, 42, 0.98],
    [970, 155, 150, 48, 1.02],
    [210, 224, 95, 28, 0.85],
    [545, 226, 105, 30, 0.88],
    [740, 222, 92, 26, 0.84],
    [385, 118, 110, 34, 0.90],
    [885, 122, 115, 36, 0.92]
  ];
  heroClouds.forEach(([cx, cy, w, h, sc]) => drawStylizedCloud(cx, cy, w, h, sc));

  // Subtle horizontal wrap-safe cloud-bank glow right above the distant horizon
  const horBand = ctx.createLinearGradient(0, 225, 0, 270);
  horBand.addColorStop(0, 'rgba(182, 214, 240, 0)');
  horBand.addColorStop(0.55, 'rgba(196, 222, 242, 0.24)');
  horBand.addColorStop(1, 'rgba(164, 196, 224, 0)');
  ctx.fillStyle = horBand;
  ctx.fillRect(0, 225, 1024, 45);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.ClampToEdgeWrapping;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Afternoon sky: painted lavender-to-peach dome with heaped cream clouds (Afternoon mood only).
 */
function buildAfternoonSkyTexture() {
  const rng = makeRng(2207);
  const W = 2048;
  const H = 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Blue-lavender overhead melting into a peach horizon (row 512)
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.0, '#5668a6');
  grad.addColorStop(0.2, '#7178b4');
  grad.addColorStop(0.33, '#9187bd');
  grad.addColorStop(0.42, '#b898bb');
  grad.addColorStop(0.475, '#d9abb0');
  grad.addColorStop(0.505, '#e6c0ab');
  grad.addColorStop(0.56, '#a899ab');
  grad.addColorStop(1.0, '#7b7a86');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Value noise that wraps around the dome
  const lattice = new Float32Array(256 * 256);
  for (let i = 0; i < lattice.length; i++) lattice[i] = rng();
  function noise(x, y, period) {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    let fx = x - x0;
    let fy = y - y0;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const xa = ((x0 % period) + period) % period;
    const xb = (xa + 1) % period;
    const ya = (y0 & 255) * 256;
    const yb = ((y0 + 1) & 255) * 256;
    const top = lattice[ya + xa] + (lattice[ya + xb] - lattice[ya + xa]) * fx;
    const low = lattice[yb + xa] + (lattice[yb + xb] - lattice[yb + xa]) * fx;
    return top + (low - top) * fy;
  }
  // Rounded, cauliflower-like bumps: 1 at the crown of each billow, creases between them
  const billow = (x, y, period) => Math.sqrt(Math.abs(noise(x, y, period) * 2 - 1));

  // Heaped cumulus banks: [centre x, flat base y, half width, height]
  const banks = [];
  for (let i = 0; i < 10; i++) banks.push([(i + rng() * 0.6) * (W / 10), 474 + rng() * 14, 90 + rng() * 80, 26 + rng() * 22]);
  for (let i = 0; i < 8; i++) banks.push([(i + 0.2 + rng() * 0.6) * (W / 8), 428 + rng() * 30, 90 + rng() * 80, 58 + rng() * 48]);
  for (let i = 0; i < 4; i++) banks.push([(i + rng() * 0.8) * (W / 4), 322 + rng() * 40, 110 + rng() * 90, 36 + rng() * 24]);

  const Y0 = 200;
  const rows = 300;
  const density = new Float32Array(W * rows);
  for (const [cx, base, hw, h] of banks) {
    const reach = hw * 1.25;
    const skew = (rng() - 0.5) * 0.7;
    const crownAt = rng() * 6.28;
    for (let y = Math.max(0, Math.floor(base - h * 1.5 - Y0)); y < Math.min(rows, base + 16 - Y0); y++) {
      const up = (base - (y + Y0)) / h; // 0 at the flat base, 1 at the crown
      for (let dx = -Math.floor(reach); dx <= reach; dx++) {
        const u = dx / hw;
        const dome = (1 - u * u) * (0.72 + 0.28 * Math.sin(u * 4.5 + crownAt) + skew * u);
        const col = (((Math.floor(cx) + dx) % W) + W) % W;
        const row = y + Y0;
        const belly = (noise(col / 32, 9.5, 64) - 0.5) * 0.3;
        let d = up >= belly ? dome - up : dome - up + (up - belly) * 5;
        if (d < -0.6) continue;
        // Bend the noise so its grid never shows
        const px = col + (noise(col / 32, row / 30, 64) - 0.5) * 17;
        const py = row + (noise(col / 32 + 19, row / 30, 64) - 0.5) * 15;
        d += (billow(px / 32, py / 27, 64) - 0.58) * 0.80 + (billow(px / 16 + 7, py / 14, 128) - 0.58) * 0.42 + (billow(px / 8 + 3, py / 7.5, 256) - 0.55) * 0.16;
        const k = y * W + col;
        if (d > density[k]) density[k] = d;
      }
    }
  }
  const img = ctx.getImageData(0, Y0, W, rows);
  const shade = [128, 112, 168];
  const body = [190, 154, 180];
  const crown = [242, 212, 190];
  const step = (e0, e1, v) => {
    const t = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < W; x++) {
      const d = density[y * W + x];
      if (d <= 0.02) continue;
      // Less cloud toward the upper right means this spot faces the sun
      const near = density[Math.max(0, y - 5) * W + ((x + 4) % W)];
      const far = density[Math.max(0, y - 15) * W + ((x + 11) % W)];
      const lit = 0.40 + (d - near) * 0.85 + (d - far) * 0.55;
      const a0 = step(0.02, 0.2, d) * 0.96;
      const w1 = step(0.12, 0.5, lit);
      const w2 = step(0.48, 0.92, lit);
      const k = (y * W + x) * 4;
      for (let c3 = 0; c3 < 3; c3++) {
        let v = shade[c3] + (body[c3] - shade[c3]) * w1;
        v += (crown[c3] - v) * w2;
        img.data[k + c3] += (v - img.data[k + c3]) * a0;
      }
    }
  }
  ctx.putImageData(img, 0, Y0);

  // Warm haze over the horizon
  const haze = ctx.createLinearGradient(0, 430, 0, 540);
  haze.addColorStop(0, 'rgba(236,200,182,0)');
  haze.addColorStop(0.7, 'rgba(236,202,182,0.45)');
  haze.addColorStop(1, 'rgba(220,186,182,0.2)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 430, W, 110);

  return toTex(c, { srgb: true, aniso: 1 });
}

/**
 * 11. Stylized Painterly Waterlily Pad Texture (256×256)
 */
function buildLilyPadTexture(aniso) {
  const [c, ctx] = makeCanvas(256);
  ctx.clearRect(0, 0, 256, 256);
  ctx.save();
  ctx.translate(128, 128);
  const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 114);
  g.addColorStop(0, '#6a8e58');
  g.addColorStop(0.72, '#4c7042');
  g.addColorStop(1, '#324f32');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 112, 0.22, Math.PI * 2 - 0.22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(164,198,134,0.44)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    const a = 0.4 + (i / 8) * (Math.PI * 2 - 0.8);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 100, Math.sin(a) * 100);
    ctx.stroke();
  }
  ctx.restore();
  return toTex(c, { srgb: true, clamp: true, aniso });
}

/**
 * 12. Bleed-Safe Hand-Painted Genshin Leaf-Cluster Alpha Card for Shrubs & Bushes (512×512)
 * Crisp overlapping anime leaves: deep emerald underside -> lush leaf green -> golden-lime sunlit tips + tiny blossoms!
 */
function buildShrubLeafAlphaCard(aniso) {
  const rng = makeRng(1212);
  const [rgbCanvas, rgbCtx] = makeCanvas(512);
  const [maskCanvas, maskCtx] = makeCanvas(512);

  rgbCtx.fillStyle = '#3d8842';
  rgbCtx.fillRect(0, 0, 512, 512);
  maskCtx.clearRect(0, 0, 512, 512);

  function drawLeaf(cx, cy, len, wid, rot, baseCol, tipCol) {
    for (const [ctx, isMask] of [[rgbCtx, false], [maskCtx, true]]) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      if (isMask) {
        ctx.fillStyle = '#ffffff';
      } else {
        const g = ctx.createLinearGradient(0, 0, len, 0);
        g.addColorStop(0, baseCol);
        g.addColorStop(1, tipCol);
        ctx.fillStyle = g;
      }
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(len * 0.45, -wid, len, 0);
      ctx.quadraticCurveTo(len * 0.45, wid, 0, 0);
      ctx.closePath();
      ctx.fill();
      if (!isMask) {
        ctx.strokeStyle = 'rgba(225, 252, 165, 0.25)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(len * 0.1, 0);
        ctx.lineTo(len * 0.82, 0);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Layer 1: deep shaded emerald-teal inner leaves
  for (let i = 0; i < 62; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.62) * 165;
    drawLeaf(256 + Math.cos(a) * rad, 276 + Math.sin(a) * rad * 0.85, 58 + rng() * 34, 24 + rng() * 14, a + (rng() - 0.5) * 0.8, '#1a4c36', '#2d7244');
  }
  // Layer 2: rich mid-green foliage body
  for (let i = 0; i < 72; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.72) * 162;
    drawLeaf(256 + Math.cos(a) * rad, 250 + Math.sin(a) * rad * 0.86, 52 + rng() * 30, 21 + rng() * 12, a + (rng() - 0.5) * 0.9, '#2e7a3e', '#65b44a');
  }
  // Layer 3: bright sunlit golden-lime crown leaves
  for (let i = 0; i < 48; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.76) * 138;
    drawLeaf(256 + Math.cos(a) * rad, 214 + Math.sin(a) * rad * 0.78, 44 + rng() * 24, 18 + rng() * 10, a + (rng() - 0.5) * 0.9, '#6db84b', '#bce866');
  }
  // Tiny painterly bush blossoms tucked into the sunlit crown
  const dotCols = ['#ffd2e4', '#fff5d6', '#ffe4f0'];
  for (let i = 0; i < 10; i++) {
    const a = rng() * Math.PI * 2;
    const rad = rng() * 130;
    const bx = 256 + Math.cos(a) * rad;
    const by = 220 + Math.sin(a) * rad * 0.75;
    rgbCtx.fillStyle = dotCols[i % dotCols.length];
    maskCtx.fillStyle = '#ffffff';
    for (const ctx of [rgbCtx, maskCtx]) {
      ctx.beginPath();
      ctx.arc(bx, by, 7 + rng() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const [outCanvas, outCtx] = makeCanvas(512);
  const rgbData = rgbCtx.getImageData(0, 0, 512, 512);
  const maskData = maskCtx.getImageData(0, 0, 512, 512);
  const outImg = outCtx.createImageData(512, 512);
  for (let i = 0; i < rgbData.data.length; i += 4) {
    outImg.data[i] = rgbData.data[i];
    outImg.data[i + 1] = rgbData.data[i + 1];
    outImg.data[i + 2] = rgbData.data[i + 2];
    outImg.data[i + 3] = maskData.data[i + 3];
  }
  outCtx.putImageData(outImg, 0, 0);
  return toTex(outCanvas, { srgb: true, clamp: true, aniso });
}

/**
 * 13. Bleed-Safe Hand-Painted Genshin Grass & Fern Tuft Alpha Card (512×512)
 * Delicate overlapping arching grass blades & wildflower stems (replaces blocky triangle blades!)
 */
function buildGrassTuftAlphaCard(aniso) {
  const rng = makeRng(1313);
  const [rgbCanvas, rgbCtx] = makeCanvas(512);
  const [maskCanvas, maskCtx] = makeCanvas(512);

  rgbCtx.fillStyle = '#74b246';
  rgbCtx.fillRect(0, 0, 512, 512);
  maskCtx.clearRect(0, 0, 512, 512);

  const bladeCount = 22;
  for (let i = 0; i < bladeCount; i++) {
    const u = i / (bladeCount - 1);
    const bx = 88 + u * 336 + (rng() - 0.5) * 28;
    const by = 512;
    const h = 210 + Math.sin(u * Math.PI) * 190 + rng() * 75;
    const lean = (u - 0.5) * 165 + (rng() - 0.5) * 58;
    const baseW = 14 + rng() * 10;

    for (const [ctx, isMask] of [[rgbCtx, false], [maskCtx, true]]) {
      if (isMask) {
        ctx.fillStyle = '#ffffff';
      } else {
        const g = ctx.createLinearGradient(bx, by, bx + lean, by - h);
        g.addColorStop(0.0, '#4f8e3a');  // terrain-matched moss base
        g.addColorStop(0.42, '#72b644'); // lush emerald mid-blade
        g.addColorStop(0.82, '#a8e058'); // sunlit chartreuse upper blade
        g.addColorStop(1.0, '#d8f87c');  // crisp golden-lime tip
        ctx.fillStyle = g;
      }
      ctx.beginPath();
      ctx.moveTo(bx - baseW * 0.5, by);
      ctx.quadraticCurveTo(bx + lean * 0.36 - baseW * 0.25, by - h * 0.58, bx + lean, by - h);
      ctx.quadraticCurveTo(bx + lean * 0.36 + baseW * 0.32, by - h * 0.54, bx + baseW * 0.5, by);
      ctx.closePath();
      ctx.fill();
    }
  }

  const [outCanvas, outCtx] = makeCanvas(512);
  const rgbData = rgbCtx.getImageData(0, 0, 512, 512);
  const maskData = maskCtx.getImageData(0, 0, 512, 512);
  const outImg = outCtx.createImageData(512, 512);
  for (let i = 0; i < rgbData.data.length; i += 4) {
    outImg.data[i] = rgbData.data[i];
    outImg.data[i + 1] = rgbData.data[i + 1];
    outImg.data[i + 2] = rgbData.data[i + 2];
    outImg.data[i + 3] = maskData.data[i + 3];
  }
  outCtx.putImageData(outImg, 0, 0);
  return toTex(outCanvas, { srgb: true, clamp: true, aniso });
}

/**
 * 14. Hand-Painted Natural Weathered Granite Flagstone Texture for Stepping Stones (512×512, zero brick grid!)
 */
function buildFlagstoneMaps(aniso) {
  const rng = makeRng(1414);
  const [cCol, ctxC] = makeCanvas(512);
  const [cBmp, ctxB] = makeCanvas(512);

  // Warm-cool natural weathered granite slab base
  const bg = ctxC.createRadialGradient(240, 220, 24, 256, 256, 320);
  bg.addColorStop(0.0, '#c8ccd2');
  bg.addColorStop(0.55, '#a8aeb8');
  bg.addColorStop(1.0, '#7c8492');
  ctxC.fillStyle = bg;
  ctxC.fillRect(0, 0, 512, 512);

  ctxB.fillStyle = '#909090';
  ctxB.fillRect(0, 0, 512, 512);

  // Broad painterly granite mineral dabs
  for (let i = 0; i < 160; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const rx = 14 + rng() * 38;
    const ry = 10 + rng() * 26;
    const light = rng() > 0.48;
    ctxC.fillStyle = light ? 'rgba(232,236,242,0.22)' : 'rgba(72,80,96,0.20)';
    ctxC.beginPath();
    ctxC.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
    ctxC.fill();

    ctxB.fillStyle = light ? 'rgba(185,185,185,0.25)' : 'rgba(85,85,85,0.25)';
    ctxB.beginPath();
    ctxB.ellipse(x, y, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
    ctxB.fill();
  }

  // Subtle organic moss hints near outer edges
  for (let i = 0; i < 28; i++) {
    const a = rng() * Math.PI * 2;
    const rad = 165 + rng() * 85;
    ctxC.fillStyle = 'rgba(86, 128, 72, 0.28)';
    ctxC.beginPath();
    ctxC.ellipse(256 + Math.cos(a) * rad, 256 + Math.sin(a) * rad, 18 + rng() * 18, 10 + rng() * 12, a, 0, Math.PI * 2);
    ctxC.fill();
  }

  return {
    flagstoneColor: toTex(cCol, { srgb: true, clamp: true, aniso }),
    flagstoneBump: toTex(cBmp, { srgb: false, clamp: true, aniso })
  };
}

/**
 * 15. Joseon Palace Bakseok (박석) Courtyard Granite Flagstones (1024×1024)
 */
function buildBakseokMaps(aniso) {
  const rng = makeRng(1515);
  const S = 1024;
  const [cCol, ctxC] = makeCanvas(S);
  const [cBmp, ctxB] = makeCanvas(S);

  // Cool dusty granite mortar bed
  ctxC.fillStyle = '#6c7078';
  ctxC.fillRect(0, 0, S, S);
  ctxB.fillStyle = '#363636';
  ctxB.fillRect(0, 0, S, S);

  const rows = 8;
  const rh = S / rows;
  for (let r = 0; r < rows; r++) {
    const cols = r % 2 === 0 ? 6 : 5;
    const cw = S / cols;
    const off = r % 2 === 0 ? 0 : cw * 0.42;
    for (let c = -1; c <= cols; c++) {
      const bx = c * cw + off + 6;
      const by = r * rh + 6;
      const bw = cw - 12;
      const bh = rh - 12;
      const tone = Math.floor((rng() - 0.5) * 24);
      const warm = rng() > 0.5 ? 6 : -4;
      const g = ctxC.createLinearGradient(bx, by, bx + bw * 0.3, by + bh);
      g.addColorStop(0.0, `rgb(${182 + tone + warm},${178 + tone},${170 + tone - warm})`);
      g.addColorStop(0.6, `rgb(${164 + tone + warm},${162 + tone},${156 + tone - warm})`);
      g.addColorStop(1.0, `rgb(${140 + tone},${140 + tone},${138 + tone})`);
      ctxC.fillStyle = g;
      ctxC.beginPath();
      ctxC.roundRect(bx, by, bw, bh, 6);
      ctxC.fill();

      // Rough matte chisel dabs
      for (let d = 0; d < 6; d++) {
        ctxC.fillStyle = rng() > 0.5 ? 'rgba(245,240,232,0.14)' : 'rgba(84,88,96,0.14)';
        ctxC.beginPath();
        ctxC.ellipse(bx + rng() * bw, by + rng() * bh, 12 + rng() * 20, 6 + rng() * 12, rng() * Math.PI, 0, Math.PI * 2);
        ctxC.fill();
      }
      ctxC.strokeStyle = 'rgba(240,236,228,0.28)';
      ctxC.lineWidth = 2.5;
      ctxC.beginPath();
      ctxC.moveTo(bx + 8, by + 3);
      ctxC.lineTo(bx + bw - 8, by + 3);
      ctxC.stroke();

      const bv = 165 + Math.floor(rng() * 55);
      ctxB.fillStyle = `rgb(${bv},${bv},${bv})`;
      ctxB.beginPath();
      ctxB.roundRect(bx + 2, by + 2, bw - 4, bh - 4, 5);
      ctxB.fill();
    }
  }

  return {
    bakseokColor: toTex(cCol, { srgb: true, repeat: [9, 9], aniso }),
    bakseokBump: toTex(cBmp, { srgb: false, repeat: [9, 9], aniso })
  };
}

/**
 * 16. Dancheong (단청) painted beams (2048×256): two beam spans side by side. Each has a lotus and
 * chevron motif (meoricho) at both ends and a plain sage middle, in muted sage-jade and vermilion.
 * Painted narrow on purpose: a span is about 6.5 times as long as it is high.
 */
function buildDancheongTexture(aniso) {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 256;
  const ctx = c.getContext('2d');
  const SAGE = '#4F7965';
  const SAGE_LIGHT = '#86a890';
  const VERMILION = '#B44B3E';
  const OCHRE = '#c9a262';
  const INDIGO = '#33465f';
  const CREAM = '#e6dcc6';
  const H = 256;
  const squash = 1024 / (6.5 * H);

  ctx.fillStyle = SAGE;
  ctx.fillRect(0, 0, 2048, H);

  const disc = (r, col) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const endMotif = () => {
    // Nested chevron waves (hwi), widest first, reaching toward the middle of the beam
    [[404, CREAM], [394, VERMILION], [352, CREAM], [342, OCHRE], [306, CREAM], [296, INDIGO], [256, CREAM], [246, SAGE_LIGHT]].forEach(([x, col]) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(x - 70, 0);
      ctx.quadraticCurveTo(x - 62, H * 0.24, x, H * 0.5);
      ctx.quadraticCurveTo(x - 62, H * 0.76, x - 70, H);
      ctx.lineTo(0, H);
      ctx.fill();
    });
    // Lotus rosette
    ctx.save();
    ctx.translate(118, H * 0.5);
    disc(96, CREAM);
    disc(90, INDIGO);
    for (let p = 0; p < 8; p++) {
      ctx.save();
      ctx.rotate((p / 8) * Math.PI * 2);
      for (const [rx, ry, col] of [[30, 38, CREAM], [26, 34, VERMILION], [14, 20, '#d98a72']]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(0, -48, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    disc(28, CREAM);
    disc(23, SAGE);
    disc(11, OCHRE);
    ctx.restore();
    // Binding stripes against the post
    [[0, 10, INDIGO], [10, 14, VERMILION], [24, 5, CREAM]].forEach(([x, w, col]) => {
      ctx.fillStyle = col;
      ctx.fillRect(x, 0, w, H);
    });
  };
  for (const x0 of [0, 1024]) {
    for (const dir of [1, -1]) {
      ctx.save();
      ctx.translate(dir > 0 ? x0 : x0 + 1024, 0);
      ctx.scale(dir * squash, 1);
      endMotif();
      ctx.restore();
    }
  }
  // Thin borders along the top and bottom edges
  [[0, 14, VERMILION], [14, 5, CREAM], [H - 19, 5, CREAM], [H - 14, 14, VERMILION]].forEach(([y, h, col]) => {
    ctx.fillStyle = col;
    ctx.fillRect(0, y, 2048, h);
  });

  return toTex(c, { srgb: true, repeat: [2, 1], aniso });
}

/**
 * 17. Joseon Palace Kkotdam (꽃담 — Royal Flower Wall) Terracotta & Granite Patterned Texture (1024×512)
 */
function buildKkotdamMaps(aniso) {
  const cCol = document.createElement('canvas');
  cCol.width = 1024;
  cCol.height = 512;
  const ctxC = cCol.getContext('2d');

  const cBmp = document.createElement('canvas');
  cBmp.width = 1024;
  cBmp.height = 512;
  const ctxB = cBmp.getContext('2d');

  // Lower cut-granite foundation plinth (bottom 26%)
  ctxC.fillStyle = '#8b8f96';
  ctxC.fillRect(0, 380, 1024, 132);
  ctxB.fillStyle = '#b0b0b0';
  ctxB.fillRect(0, 380, 1024, 132);
  ctxC.strokeStyle = '#535862';
  ctxC.lineWidth = 5;
  for (let x = 0; x < 1024; x += 128) {
    ctxC.strokeRect(x + 2, 384, 124, 124);
  }

  // Warm orange-terracotta Joseon palace brick panel (middle 60%)
  ctxC.fillStyle = '#c47c5a';
  ctxC.fillRect(0, 72, 1024, 308);
  ctxB.fillStyle = '#909090';
  ctxB.fillRect(0, 72, 1024, 308);

  // Subtle grey-clay brick courses
  ctxC.strokeStyle = 'rgba(72, 56, 48, 0.32)';
  ctxC.lineWidth = 2;
  for (let y = 72; y < 380; y += 22) {
    ctxC.beginPath();
    ctxC.moveTo(0, y);
    ctxC.lineTo(1024, y);
    ctxC.stroke();
  }

  // Upper dark charcoal brick frieze
  ctxC.fillStyle = '#474c54';
  ctxC.fillRect(0, 0, 1024, 72);
  ctxB.fillStyle = '#c8c8c8';
  ctxB.fillRect(0, 0, 1024, 72);
  ctxC.strokeStyle = '#d4c6b0';
  ctxC.lineWidth = 4;
  ctxC.strokeRect(0, 58, 1024, 10);

  // 3 Framed Jagyeongjeon-style inlaid floral medallions (plum blossom, bamboo, geometric lattice)
  for (let p = 0; p < 3; p++) {
    const px = 42 + p * 332;
    const py = 104;
    const pw = 276;
    const ph = 244;

    // Cream lime border + dark grey tile frame
    ctxC.fillStyle = '#e7dcc8';
    ctxC.fillRect(px, py, pw, ph);
    ctxC.strokeStyle = '#4f545c';
    ctxC.lineWidth = 10;
    ctxC.strokeRect(px + 6, py + 6, pw - 12, ph - 12);

    ctxB.strokeStyle = '#ececec';
    ctxB.lineWidth = 12;
    ctxB.strokeRect(px + 6, py + 6, pw - 12, ph - 12);

    // Inner terracotta field with stylized gold-cream plum blossom & bamboo motif
    ctxC.fillStyle = '#b6684a';
    ctxC.fillRect(px + 20, py + 20, pw - 40, ph - 40);

    const mcx = px + pw * 0.5;
    const mcy = py + ph * 0.5;
    // Geometric octagonal medallion
    ctxC.strokeStyle = '#efe2ca';
    ctxC.lineWidth = 5;
    ctxC.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
      const rx = mcx + Math.cos(a) * 86;
      const ry = mcy + Math.sin(a) * 74;
      if (k === 0) ctxC.moveTo(rx, ry);
      else ctxC.lineTo(rx, ry);
    }
    ctxC.closePath();
    ctxC.stroke();

    // Stylized 5-petal auspicious plum blossom in center
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
      ctxC.fillStyle = '#f6e7d4';
      ctxC.beginPath();
      ctxC.arc(mcx + Math.cos(a) * 28, mcy + Math.sin(a) * 28, 17, 0, Math.PI * 2);
      ctxC.fill();
    }
    ctxC.fillStyle = '#e4b85e';
    ctxC.beginPath();
    ctxC.arc(mcx, mcy, 12, 0, Math.PI * 2);
    ctxC.fill();
  }

  return {
    kkotdamColor: toTex(cCol, { srgb: true, repeat: [2, 1], aniso }),
    kkotdamBump: toTex(cBmp, { srgb: false, repeat: [2, 1], aniso })
  };
}

/**
 * 18. Warm Ivory Korean Palace Lime Plaster & Stone Wainscot (512×512)
 */
function buildPalacePlasterTexture(aniso) {
  const rng = makeRng(1818);
  const [c, ctx] = makeCanvas(512);
  ctx.fillStyle = '#ece5d8';
  ctx.fillRect(0, 0, 512, 360);
  // Subtle hand-troweled plaster texture
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,252,246,0.22)' : 'rgba(186,174,158,0.16)';
    ctx.beginPath();
    ctx.ellipse(rng() * 512, rng() * 355, 22 + rng() * 38, 12 + rng() * 24, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cut granite lower wainscot
  ctx.fillStyle = '#8b8f96';
  ctx.fillRect(0, 360, 512, 152);
  ctx.strokeStyle = '#5a606a';
  ctx.lineWidth = 4;
  for (let x = 0; x < 512; x += 128) ctx.strokeRect(x + 2, 364, 124, 144);
  return toTex(c, { srgb: true, repeat: [2, 1], aniso });
}

/**
 * 19. Iconic Korean Royal Screen — Irworobongdo (일월오봉도 · Sun, Moon & Five Peaks, 1024×512)
 * Placed behind the Royal Dais inside Jeongjeon Throne Hall!
 */
function buildIrworobongdoTexture(aniso) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Deep royal indigo-midnight silk ground
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0.0, '#162848');
  bg.addColorStop(0.58, '#1e3960');
  bg.addColorStop(1.0, '#132440');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Crimson Sun (right) & Luminous Ivory Full Moon (left)
  ctx.fillStyle = '#f8f2e2';
  ctx.beginPath();
  ctx.arc(245, 118, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d93d32';
  ctx.beginPath();
  ctx.arc(779, 118, 44, 0, Math.PI * 2);
  ctx.fill();

  // Five Iconic Stylized Cobalt & Malachite Peaks (Obong)
  const peaks = [
    [135, 360, 165, 220, '#2a6c7a', '#48a484'],
    [325, 360, 185, 280, '#235c7c', '#3c8e82'],
    [512, 360, 225, 330, '#1d4d7c', '#469e7c'],
    [699, 360, 185, 280, '#235c7c', '#3c8e82'],
    [889, 360, 165, 220, '#2a6c7a', '#48a484']
  ];
  peaks.forEach(([px, baseY, halfW, h, cDark, cLight]) => {
    const pg = ctx.createLinearGradient(px, baseY - h, px, baseY);
    pg.addColorStop(0.0, cLight);
    pg.addColorStop(0.6, cDark);
    pg.addColorStop(1.0, '#16344c');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(px - halfW, baseY);
    ctx.quadraticCurveTo(px - halfW * 0.35, baseY - h * 0.92, px, baseY - h);
    ctx.quadraticCurveTo(px + halfW * 0.35, baseY - h * 0.92, px + halfW, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(242, 214, 140, 0.45)';
    ctx.lineWidth = 3;
    ctx.stroke();
  });

  // Cascading silver-white twin waterfalls
  ctx.strokeStyle = 'rgba(240, 248, 255, 0.85)';
  ctx.lineWidth = 8;
  for (const wx of [396, 628]) {
    ctx.beginPath();
    ctx.moveTo(wx, 235);
    ctx.quadraticCurveTo(wx + 8, 305, wx, 372);
    ctx.stroke();
  }

  // Stylized rolling turquoise & pearl-white royal sea waves along lower band
  ctx.fillStyle = '#1b4a68';
  ctx.fillRect(0, 362, 1024, 150);
  for (let row = 0; row < 3; row++) {
    const wy = 385 + row * 42;
    ctx.strokeStyle = row === 0 ? '#eef7ff' : '#8fd0e4';
    ctx.lineWidth = 4;
    for (let x = -20; x < 1060; x += 68) {
      ctx.beginPath();
      ctx.arc(x + (row % 2) * 34, wy, 34, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }
  }

  // Stylized red-bark Korean pine trees framing left and right foreground
  for (const side of [-1, 1]) {
    const tx = side < 0 ? 110 : 914;
    ctx.strokeStyle = '#a83c2c';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(tx, 468);
    ctx.quadraticCurveTo(tx - side * 24, 345, tx - side * 10, 240);
    ctx.stroke();
    ctx.fillStyle = '#2d8458';
    for (const [ox, oy, rx, ry] of [
      [-side * 12, 232, 64, 24],
      [-side * 36, 272, 54, 20],
      [side * 16, 266, 48, 18]
    ]) {
      ctx.beginPath();
      ctx.ellipse(tx + ox, oy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#88d688';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  // Gold-silk folding-screen panel dividers (8 panels)
  ctx.strokeStyle = '#d4aa52';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 1016, 504);
  ctx.lineWidth = 2.5;
  for (let i = 1; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo((i / 8) * 1024, 0);
    ctx.lineTo((i / 8) * 1024, 512);
    ctx.stroke();
  }

  return toTex(c, { srgb: true, clamp: true, aniso });
}

export function createProceduralPBRTextures(aniso = 4) {
  const granite = buildGraniteMaps(aniso);
  const flagstone = buildFlagstoneMaps(aniso);
  const bakseok = buildBakseokMaps(aniso);
  const kkotdam = buildKkotdamMaps(aniso);
  const dancheongColor = buildDancheongTexture(aniso);
  const palacePlasterColor = buildPalacePlasterTexture(aniso);
  const irworobongdoTex = buildIrworobongdoTexture(aniso);
  const gravel = buildGravelMaps(aniso);
  const timber = buildTimberMaps(aniso);
  const giwa = buildGiwaMaps(aniso);
  const hanji = buildHanjiMaps(aniso);
  const bark = buildCherryBarkMaps(aniso);
  const grass = buildMossyGrassMaps(aniso);
  const sakuraCardTex = buildSakuraAlphaCard(aniso);
  const blossomAtlasTex = buildBlossomAtlas(aniso);
  const pineAtlasTex = buildPineAtlas(aniso);
  const treeBark = buildTreeBarkMaps(aniso);
  const shrubAtlasTex = buildShrubAtlas(aniso);
  const rock = buildRockMaps(aniso);
  const shrubLeafCardTex = buildShrubLeafAlphaCard(aniso);
  const grassTuftCardTex = buildGrassTuftAlphaCard(aniso);
  const skyTex = buildSpringSkyTexture(aniso);
  const lilyPadTex = buildLilyPadTexture(aniso);

  return {
    ...granite,
    ...flagstone,
    ...bakseok,
    ...kkotdam,
    dancheongColor,
    palacePlasterColor,
    irworobongdoTex,
    ...gravel,
    ...timber,
    ...giwa,
    ...hanji,
    ...bark,
    ...grass,
    skyAfternoonTex: buildAfternoonSkyTexture(),
    sakuraCardTex,
    blossomAtlasTex,
    pineAtlasTex,
    ...treeBark,
    shrubAtlasTex,
    ...rock,
    shrubLeafCardTex,
    grassTuftCardTex,
    skyTex,
    lilyPadTex
  };
}
