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
 * 6. Stylized Hand-Painted Inazuma Cherry Bark (1024×1024 dark plum-chestnut bark + crisp lenticels + moss flecks)
 */
function buildCherryBarkMaps(aniso) {
  const rng = makeRng(606);
  const S = 1024;
  const [cCol, ctxC] = makeCanvas(S);
  const [cBmp, ctxB] = makeCanvas(S);
  const [cRgh, ctxR] = makeCanvas(S);

  ctxC.fillStyle = '#482d2d';
  ctxC.fillRect(0, 0, S, S);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, S, S);
  ctxR.fillStyle = '#d4d4d4';
  ctxR.fillRect(0, 0, S, S);

  // Sculpted painterly bark plates & deep plum-umber furrows
  for (let i = 0; i < 90; i++) {
    const x = rng() * S;
    const w = 16 + rng() * 34;
    const dark = rng() > 0.45;
    ctxC.strokeStyle = dark ? 'rgba(24,13,18,0.52)' : 'rgba(104,70,66,0.38)';
    ctxC.lineWidth = w;
    ctxC.beginPath();
    ctxC.moveTo(x, 0);
    ctxC.bezierCurveTo(x + (rng() - 0.5) * 52, S * 0.33, x + (rng() - 0.5) * 52, S * 0.66, x, S);
    ctxC.stroke();

    ctxB.strokeStyle = dark ? 'rgba(38,38,38,0.55)' : 'rgba(205,205,205,0.50)';
    ctxB.lineWidth = w * 0.85;
    ctxB.beginPath();
    ctxB.moveTo(x, 0);
    ctxB.bezierCurveTo(x + (rng() - 0.5) * 44, S * 0.33, x + (rng() - 0.5) * 44, S * 0.66, x, S);
    ctxB.stroke();
  }

  // Signature horizontal cherry-bark lenticels (warm rose-tan) & subtle moss flecks
  for (let i = 0; i < 320; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const len = 32 + rng() * 76;
    const h = 5 + rng() * 7;
    ctxC.fillStyle = rng() > 0.22 ? 'rgba(154,116,104,0.46)' : 'rgba(84,126,74,0.38)';
    ctxC.beginPath();
    ctxC.roundRect(x, y, len, h, 3);
    ctxC.fill();
  }

  return {
    barkColor: toTex(cCol, { srgb: true, repeat: [1, 3], aniso }),
    barkBump: toTex(cBmp, { srgb: false, repeat: [1, 3], aniso }),
    barkRough: toTex(cRgh, { srgb: false, repeat: [1, 3], aniso })
  };
}

/**
 * 7. Hand-Painted 1024×1024 Genshin-Style Meadow Ground (rich painterly brushwork, moss & sunlight dapple)
 */
function buildMossyGrassMaps(aniso) {
  const rng = makeRng(707);
  const S = 1024;
  const [cCol, ctxC] = makeCanvas(S);
  const [cBmp, ctxB] = makeCanvas(S);
  const [cRgh, ctxR] = makeCanvas(S);

  ctxC.fillStyle = '#86b864';
  ctxC.fillRect(0, 0, S, S);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, S, S);
  ctxR.fillStyle = '#e6e6e6';
  ctxR.fillRect(0, 0, S, S);

  // Broad painterly meadow patches (warm sunlit chartreuse vs cool emerald-teal shade)
  for (let i = 0; i < 240; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const rx = 42 + rng() * 98;
    const ry = 28 + rng() * 68;
    const pick = rng();
    ctxC.fillStyle =
      pick < 0.34
        ? 'rgba(48, 114, 82, 0.28)'    // cool forest-emerald shade
        : pick < 0.72
          ? 'rgba(188, 222, 96, 0.30)' // warm sunlit golden-lime meadow
          : 'rgba(98, 152, 82, 0.24)';
    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        if (x + ox + rx < 0 || x + ox - rx > S || y + oy + ry < 0 || y + oy - ry > S) continue;
        ctxC.beginPath();
        ctxC.ellipse(x + ox, y + oy, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
        ctxC.fill();
      }
    }
  }

  // Crisp painterly grass stroke tufts & clover accents
  for (let i = 0; i < 1400; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const blades = 3 + (i % 2);
    const pick = rng();
    ctxC.strokeStyle =
      pick > 0.55
        ? 'rgba(186, 224, 112, 0.48)'
        : pick > 0.22
          ? 'rgba(72, 128, 68, 0.42)'
          : 'rgba(46, 94, 62, 0.38)';
    ctxC.lineWidth = 3.2;
    ctxC.lineCap = 'round';
    for (let b = 0; b < blades; b++) {
      const ox = (b - 1) * 5.5;
      const h = 11 + rng() * 14;
      const lean = (b - 1) * 5 + (rng() - 0.5) * 4;
      ctxC.beginPath();
      ctxC.moveTo(x + ox, y);
      ctxC.quadraticCurveTo(x + ox + lean * 0.5, y - h * 0.6, x + ox + lean, y - h);
      ctxC.stroke();
    }
    const bv = pick > 0.5 ? 176 : 92;
    ctxB.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    ctxB.fillRect(x - 5, y - 8, 10, 8);
  }

  return {
    grassColor: toTex(cCol, { srgb: true, repeat: [14, 14], aniso }),
    grassBump: toTex(cBmp, { srgb: false, repeat: [14, 14], aniso }),
    grassRough: toTex(cRgh, { srgb: false, repeat: [14, 14], aniso })
  };
}

/**
 * 8. Bleed-Safe 1024×1024 Genshin Impact Inazuma Sakura Blossom Cluster Alpha Card
 * High-contrast 4-tier anime painterliness: deep magenta-plum shaded undersides -> vibrant rose -> sunlit ivory-blush petals!
 */
function buildSakuraAlphaCard(aniso) {
  const rng = makeRng(808);
  const S = 1024;
  const [rgbCanvas, rgbCtx] = makeCanvas(S);
  const [maskCanvas, maskCtx] = makeCanvas(S);

  rgbCtx.fillStyle = '#ea8eb6';
  rgbCtx.fillRect(0, 0, S, S);
  maskCtx.clearRect(0, 0, S, S);

  function drawFivePetalBlossom(cx, cy, r, rot, baseColor, rimColor, drawStamen = true) {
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
          const g = ctx.createRadialGradient(0, r * 0.20, r * 0.08, 0, r * 0.58, r * 0.96);
          g.addColorStop(0, baseColor);
          g.addColorStop(1, rimColor);
          ctx.fillStyle = g;
        }
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-r * 0.54, r * 0.28, -r * 0.46, r * 0.94, -r * 0.08, r * 1.0);
        ctx.lineTo(0, r * 0.84);
        ctx.lineTo(r * 0.08, r * 1.0);
        ctx.bezierCurveTo(r * 0.46, r * 0.94, r * 0.54, r * 0.28, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      if (!isMask && drawStamen) {
        ctx.fillStyle = '#9c3664';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe9a8';
        for (let s = 0; s < 5; s++) {
          const sa = (s / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(Math.cos(sa) * r * 0.22, Math.sin(sa) * r * 0.22, Math.max(2.2, r * 0.06), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  // Subtle dark-plum interior twigs peeking through the blossom cluster
  for (let t = 0; t < 6; t++) {
    const a = (t / 6) * Math.PI * 2 + 0.3;
    for (const [ctx, isMask] of [[rgbCtx, false], [maskCtx, true]]) {
      ctx.strokeStyle = isMask ? '#ffffff' : '#4a2534';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(S * 0.5, S * 0.56);
      ctx.quadraticCurveTo(S * 0.5 + Math.cos(a) * 160, S * 0.52 + Math.sin(a) * 120, S * 0.5 + Math.cos(a) * 290, S * 0.5 + Math.sin(a) * 200);
      ctx.stroke();
    }
  }

  // Layer 1 (rich deep magenta-violet shaded underside — creates true Genshin anime depth!)
  for (let i = 0; i < 65; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.65) * 380;
    const cx = S * 0.5 + Math.cos(a) * rad;
    const cy = S * 0.58 + Math.sin(a) * rad * 0.72;
    drawFivePetalBlossom(cx, cy, 46 + rng() * 34, rng() * Math.PI * 2, '#963b6d', '#c45b92', false);
  }
  // Layer 2 (vibrant Inazuma sakura rose body)
  for (let i = 0; i < 82; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.70) * 365;
    const cx = S * 0.5 + Math.cos(a) * rad;
    const cy = S * 0.48 + Math.sin(a) * rad * 0.72;
    drawFivePetalBlossom(cx, cy, 40 + rng() * 28, rng() * Math.PI * 2, '#e274a6', '#f8b4d0', true);
  }
  // Layer 3 (luminous sunlit cream-blush upper crown petals!)
  for (let i = 0; i < 62; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.75) * 315;
    const cx = S * 0.5 + Math.cos(a) * rad;
    const cy = S * 0.38 + Math.sin(a) * rad * 0.62;
    drawFivePetalBlossom(cx, cy, 32 + rng() * 24, rng() * Math.PI * 2, '#f9cde0', '#fff8fb', true);
  }

  const [outCanvas, outCtx] = makeCanvas(S);
  const rgbData = rgbCtx.getImageData(0, 0, S, S);
  const maskData = maskCtx.getImageData(0, 0, S, S);
  const outImg = outCtx.createImageData(S, S);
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
 * 9. Bleed-Safe 1024×1024 Genshin-Style Layered Pine Needle Fan Alpha Card
 * Rich jade-emerald sunlit upper needles -> deep spruce-teal underside (never flat black!)
 */
function buildEvergreenAlphaCard(aniso) {
  const rng = makeRng(909);
  const S = 1024;
  const [rgbCanvas, rgbCtx] = makeCanvas(S);
  const [maskCanvas, maskCtx] = makeCanvas(S);

  rgbCtx.fillStyle = '#2d7052';
  rgbCtx.fillRect(0, 0, S, S);
  maskCtx.clearRect(0, 0, S, S);

  for (let i = 0; i < 240; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.64) * 360;
    const cx = S * 0.5 + Math.cos(a) * rad;
    const cy = S * 0.5 + Math.sin(a) * rad * 0.82;
    const tuftR = 46 + rng() * 48;
    const topBias = 1 - cy / S;
    const col = topBias > 0.62 ? '#72c06e' : topBias > 0.36 ? '#3d8f5c' : '#1e5848';

    for (let n = 0; n < 7; n++) {
      const na = (n / 7) * Math.PI * 2 + rng() * 0.4;
      const nx = cx + Math.cos(na) * tuftR;
      const ny = cy + Math.sin(na) * tuftR;
      rgbCtx.strokeStyle = col;
      rgbCtx.lineWidth = 14 + rng() * 9;
      rgbCtx.lineCap = 'round';
      rgbCtx.beginPath();
      rgbCtx.moveTo(cx, cy);
      rgbCtx.lineTo(nx, ny);
      rgbCtx.stroke();

      maskCtx.strokeStyle = '#ffffff';
      maskCtx.lineWidth = 17;
      maskCtx.lineCap = 'round';
      maskCtx.beginPath();
      maskCtx.moveTo(cx, cy);
      maskCtx.lineTo(nx, ny);
      maskCtx.stroke();
    }
  }

  const [outCanvas, outCtx] = makeCanvas(S);
  const rgbData = rgbCtx.getImageData(0, 0, S, S);
  const maskData = maskCtx.getImageData(0, 0, S, S);
  const outImg = outCtx.createImageData(S, S);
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
 * 16. Authentic Korean Royal Dancheong (단청) Painted Beam & Eave Texture (1024×512)
 * Jade-sage meoricho fields, vermilion & indigo borders, gold-ochre rings, and stylized lotus medallions!
 */
function buildDancheongTexture(aniso) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Rich jade-celadon royal dancheong base (meoricho)
  ctx.fillStyle = '#387664';
  ctx.fillRect(0, 0, 1024, 512);

  // Horizontal decorative stripes (vermilion, gold-ochre, royal indigo, pearl-white)
  const bands = [
    [0, 56, '#9c3228'],
    [56, 18, '#e8c468'],
    [74, 24, '#233b5c'],
    [98, 12, '#f2ead8'],
    [402, 12, '#f2ead8'],
    [414, 24, '#233b5c'],
    [438, 18, '#e8c468'],
    [456, 56, '#9c3228']
  ];
  bands.forEach(([y, h, col]) => {
    ctx.fillStyle = col;
    ctx.fillRect(0, y, 1024, h);
  });

  // Repeating stylized dancheong lotus & cloud-scroll medallions along the beam
  const count = 4;
  const step = 1024 / count;
  for (let i = 0; i < count; i++) {
    const cx = (i + 0.5) * step;
    const cy = 256;

    // Outer royal indigo & vermilion concentric halo
    ctx.fillStyle = '#244064';
    ctx.beginPath();
    ctx.arc(cx, cy, 104, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#f2ead8';
    ctx.lineWidth = 6;
    ctx.stroke();

    // 8 painted lotus petals
    for (let p = 0; p < 8; p++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((p / 8) * Math.PI * 2);
      ctx.fillStyle = p % 2 === 0 ? '#c84638' : '#e48d56';
      ctx.beginPath();
      ctx.ellipse(0, -56, 22, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f7e6b5';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    // Golden-jade lotus heart
    ctx.fillStyle = '#4ea078';
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0c664';
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();

    // Connecting end-cap chevron brackets (meoricho)
    ctx.fillStyle = '#c84638';
    ctx.fillRect(i * step + 6, 134, 24, 244);
    ctx.fillStyle = '#e8c468';
    ctx.fillRect(i * step + 30, 148, 10, 216);
  }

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
  const evergreenCardTex = buildEvergreenAlphaCard(aniso);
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
    sakuraCardTex,
    evergreenCardTex,
    shrubLeafCardTex,
    grassTuftCardTex,
    skyTex,
    lilyPadTex
  };
}
