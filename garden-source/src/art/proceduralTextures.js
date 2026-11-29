import * as T from 'three';

/**
 * 100% Procedural 512×512 CanvasTexture PBR Map Generator for the Traditional Korean Spring Garden.
 * Generates color, bump, and roughness maps with zero external image dependencies.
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
 * 1. Weathered Korean Granite (512×512 color + bump + roughness)
 * Palette: #8A8D8F / #6E7376 with feldspar speckles, hairline veins & subtle spring moss flecks.
 */
function buildGraniteMaps(aniso) {
  const rng = makeRng(101);
  const [cCol, ctxC] = makeCanvas(512);
  const [cBmp, ctxB] = makeCanvas(512);
  const [cRgh, ctxR] = makeCanvas(512);

  ctxC.fillStyle = '#84888a';
  ctxC.fillRect(0, 0, 512, 512);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, 512, 512);
  ctxR.fillStyle = '#d4d4d4';
  ctxR.fillRect(0, 0, 512, 512);

  // Broad mineral blotches
  for (let i = 0; i < 420; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const r = 10 + rng() * 34;
    const v = 108 + Math.floor(rng() * 48);
    const warm = rng() > 0.72 ? 5 : 0;
    ctxC.fillStyle = `rgba(${v + warm},${v + 2},${v + 3},0.16)`;
    ctxC.beginPath();
    ctxC.arc(x, y, r, 0, Math.PI * 2);
    ctxC.fill();

    const bv = 95 + Math.floor(rng() * 70);
    ctxB.fillStyle = `rgba(${bv},${bv},${bv},0.18)`;
    ctxB.beginPath();
    ctxB.arc(x, y, r * 0.85, 0, Math.PI * 2);
    ctxB.fill();
  }

  // Fine Korean granite feldspar & mica crystals
  for (let i = 0; i < 5600; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const sz = 1 + rng() * 2.6;
    const t = rng();
    if (t < 0.38) ctxC.fillStyle = 'rgba(58,61,64,0.42)';
    else if (t < 0.78) ctxC.fillStyle = 'rgba(182,185,184,0.36)';
    else ctxC.fillStyle = 'rgba(112,124,104,0.22)'; // subtle moss-lichen grain
    ctxC.fillRect(x, y, sz, sz);

    const b = t < 0.4 ? 85 : 175;
    ctxB.fillStyle = `rgba(${b},${b},${b},0.34)`;
    ctxB.fillRect(x, y, sz, sz);
  }

  // Subtle carved stone fissures
  for (let i = 0; i < 24; i++) {
    let x = rng() * 512;
    let y = rng() * 512;
    ctxC.strokeStyle = 'rgba(56,60,62,0.28)';
    ctxB.strokeStyle = 'rgba(40,40,40,0.45)';
    ctxR.strokeStyle = 'rgba(245,245,245,0.45)';
    ctxC.lineWidth = ctxB.lineWidth = 1.2 + rng() * 1.4;
    ctxC.beginPath();
    ctxB.beginPath();
    ctxR.beginPath();
    ctxC.moveTo(x, y);
    ctxB.moveTo(x, y);
    ctxR.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (rng() - 0.5) * 44;
      y += (rng() - 0.5) * 44;
      ctxC.lineTo(x, y);
      ctxB.lineTo(x, y);
      ctxR.lineTo(x, y);
    }
    ctxC.stroke();
    ctxB.stroke();
    ctxR.stroke();
  }

  return {
    graniteColor: toTex(cCol, { srgb: true, repeat: [1.5, 1.5], aniso }),
    graniteBump: toTex(cBmp, { srgb: false, repeat: [1.5, 1.5], aniso }),
    graniteRough: toTex(cRgh, { srgb: false, repeat: [1.5, 1.5], aniso })
  };
}

/**
 * 2. Pale Spring Gravel (512×512 color + bump + roughness)
 * Matches the bright pale warm-grey garden gravel walkways in the reference photo.
 */
function buildGravelMaps(aniso) {
  const rng = makeRng(202);
  const [cCol, ctxC] = makeCanvas(512);
  const [cBmp, ctxB] = makeCanvas(512);
  const [cRgh, ctxR] = makeCanvas(512);

  ctxC.fillStyle = '#d7d1c6';
  ctxC.fillRect(0, 0, 512, 512);
  ctxB.fillStyle = '#787878';
  ctxB.fillRect(0, 0, 512, 512);
  ctxR.fillStyle = '#dcdcdc';
  ctxR.fillRect(0, 0, 512, 512);

  // Soft foot-worn sand undulations
  for (let i = 0; i < 180; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const r = 16 + rng() * 38;
    const v = 186 + Math.floor(rng() * 32);
    ctxC.fillStyle = `rgba(${v},${v - 5},${v - 13},0.16)`;
    ctxC.beginPath();
    ctxC.arc(x, y, r, 0, Math.PI * 2);
    ctxC.fill();
  }

  // Dense fine compacted garden gravel pebbles
  for (let i = 0; i < 7200; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const rx = 1.4 + rng() * 3.4;
    const ry = 1.1 + rng() * 2.5;
    const rot = rng() * Math.PI;
    const shade = rng();
    let col;
    if (shade < 0.25) col = '#9c968d';
    else if (shade < 0.62) col = '#ccc6bc';
    else if (shade < 0.88) col = '#dfd9cf';
    else col = '#b2aa9e';

    ctxC.save();
    ctxC.translate(x, y);
    ctxC.rotate(rot);
    ctxC.fillStyle = col;
    ctxC.beginPath();
    ctxC.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctxC.fill();
    ctxC.restore();

    const bv = Math.floor(110 + shade * 125);
    ctxB.fillStyle = `rgb(${bv},${bv},${bv})`;
    ctxB.fillRect(x - rx * 0.5, y - ry * 0.5, rx, ry);

    const rv = Math.floor(190 + rng() * 55);
    ctxR.fillStyle = `rgb(${rv},${rv},${rv})`;
    ctxR.fillRect(x, y, rx, ry);
  }

  return {
    gravelColor: toTex(cCol, { srgb: true, repeat: [1, 1], aniso }),
    gravelBump: toTex(cBmp, { srgb: false, repeat: [1, 1], aniso }),
    gravelRough: toTex(cRgh, { srgb: false, repeat: [1, 1], aniso })
  };
}

/**
 * 3. Dark Aged Hanok Timber (512×512 color + bump + roughness)
 * Palette: #4B3834 aged Korean cedar/pine grain & mortise plank seams.
 */
function buildTimberMaps(aniso) {
  const rng = makeRng(303);
  const [cCol, ctxC] = makeCanvas(512);
  const [cBmp, ctxB] = makeCanvas(512);
  const [cRgh, ctxR] = makeCanvas(512);

  ctxC.fillStyle = '#4c3934';
  ctxC.fillRect(0, 0, 512, 512);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, 512, 512);
  ctxR.fillStyle = '#b4b4b4';
  ctxR.fillRect(0, 0, 512, 512);

  // Plank panels
  const planks = 6;
  const pw = 512 / planks;
  for (let p = 0; p < planks; p++) {
    const px = p * pw;
    const tone = (rng() - 0.5) * 18;
    ctxC.fillStyle = `rgb(${76 + tone},${57 + tone * 0.8},${52 + tone * 0.7})`;
    ctxC.fillRect(px, 0, pw, 512);

    // Fine vertical wood fibers
    for (let f = 0; f < 95; f++) {
      const fx = px + rng() * pw;
      const w = 0.8 + rng() * 2.2;
      const dark = rng() > 0.45;
      ctxC.fillStyle = dark ? 'rgba(34,22,19,0.22)' : 'rgba(116,92,80,0.16)';
      ctxC.fillRect(fx, 0, w, 512);
      const b = dark ? 92 : 158;
      ctxB.fillStyle = `rgba(${b},${b},${b},0.28)`;
      ctxB.fillRect(fx, 0, w, 512);
    }

    // Plank seam groove
    ctxC.fillStyle = 'rgba(20,12,10,0.55)';
    ctxC.fillRect(px, 0, 2.5, 512);
    ctxB.fillStyle = 'rgb(28,28,28)';
    ctxB.fillRect(px, 0, 3, 512);
    ctxR.fillStyle = 'rgb(235,235,235)';
    ctxR.fillRect(px, 0, 3, 512);
  }

  return {
    timberColor: toTex(cCol, { srgb: true, repeat: [1.5, 1.5], aniso }),
    timberBump: toTex(cBmp, { srgb: false, repeat: [1.5, 1.5], aniso }),
    timberRough: toTex(cRgh, { srgb: false, repeat: [1.5, 1.5], aniso })
  };
}

/**
 * 4. Fluted Charcoal-Slate Korean Giwa Roof Tiles (512×512 color + bump + roughness)
 * Palette: #343A40 to #4A525A concave amkiwa / convex sukiwa ribs + overlapping courses.
 */
function buildGiwaMaps(aniso) {
  const rng = makeRng(404);
  const [cCol, ctxC] = makeCanvas(512);
  const [cBmp, ctxB] = makeCanvas(512);
  const [cRgh, ctxR] = makeCanvas(512);

  const cols = 12;
  const rows = 10;
  const cw = 512 / cols;
  const rh = 512 / rows;

  // Vertical concave-convex giwa flutes
  for (let c = 0; c < cols; c++) {
    const x0 = c * cw;
    const gCol = ctxC.createLinearGradient(x0, 0, x0 + cw, 0);
    gCol.addColorStop(0.0, '#2d3238');
    gCol.addColorStop(0.22, '#4c545d');
    gCol.addColorStop(0.42, '#3a4148');
    gCol.addColorStop(0.76, '#30363c');
    gCol.addColorStop(0.92, '#464e56');
    gCol.addColorStop(1.0, '#2b3035');
    ctxC.fillStyle = gCol;
    ctxC.fillRect(x0, 0, cw + 1, 512);

    const gBmp = ctxB.createLinearGradient(x0, 0, x0 + cw, 0);
    gBmp.addColorStop(0.0, '#555555');
    gBmp.addColorStop(0.24, '#eeeeee'); // convex sukiwa ridge
    gBmp.addColorStop(0.44, '#888888');
    gBmp.addColorStop(0.75, '#424242'); // concave amkiwa trough
    gBmp.addColorStop(1.0, '#686868');
    ctxB.fillStyle = gBmp;
    ctxB.fillRect(x0, 0, cw + 1, 512);

    const gRgh = ctxR.createLinearGradient(x0, 0, x0 + cw, 0);
    gRgh.addColorStop(0.0, '#b8b8b8');
    gRgh.addColorStop(0.24, '#929292');
    gRgh.addColorStop(0.75, '#c8c8c8');
    gRgh.addColorStop(1.0, '#b0b0b0');
    ctxR.fillStyle = gRgh;
    ctxR.fillRect(x0, 0, cw + 1, 512);
  }

  // Horizontal overlapping tile courses & subtle weathering
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    ctxC.fillStyle = 'rgba(18,21,24,0.48)';
    ctxC.fillRect(0, y, 512, 4);
    ctxC.fillStyle = 'rgba(130,140,148,0.16)';
    ctxC.fillRect(0, y + 4, 512, 3);
    ctxB.fillStyle = '#242424';
    ctxB.fillRect(0, y, 512, 4);
    ctxB.fillStyle = '#d4d4d4';
    ctxB.fillRect(0, y + 4, 512, 3);
  }

  for (let i = 0; i < 1800; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const v = 54 + Math.floor(rng() * 38);
    ctxC.fillStyle = `rgba(${v},${v + 4},${v + 8},0.16)`;
    ctxC.fillRect(x, y, 2 + rng() * 3, 2 + rng() * 3);
  }

  return {
    giwaColor: toTex(cCol, { srgb: true, repeat: [3.2, 2.2], aniso }),
    giwaBump: toTex(cBmp, { srgb: false, repeat: [3.2, 2.2], aniso }),
    giwaRough: toTex(cRgh, { srgb: false, repeat: [3.2, 2.2], aniso })
  };
}

/**
 * 5. Warm Ivory Hanji Lattice Screens (512×512 color + bump + emissive)
 * Traditional Korean changsal wooden lattice framing fibrous warm #F2E5C9 hanji paper.
 */
function buildHanjiMaps(aniso) {
  const rng = makeRng(505);
  const [cCol, ctxC] = makeCanvas(512);
  const [cBmp, ctxB] = makeCanvas(512);
  const [cEmi, ctxE] = makeCanvas(512);

  // Warm fibrous ivory hanji paper backdrop
  ctxC.fillStyle = '#f2e6ce';
  ctxC.fillRect(0, 0, 512, 512);
  ctxB.fillStyle = '#707070';
  ctxB.fillRect(0, 0, 512, 512);
  ctxE.fillStyle = '#e8cf9f';
  ctxE.fillRect(0, 0, 512, 512);

  // Subtle mulberry paper fibers
  for (let i = 0; i < 1200; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const len = 8 + rng() * 24;
    const a = rng() * Math.PI * 2;
    ctxC.strokeStyle = rng() > 0.5 ? 'rgba(255,250,240,0.34)' : 'rgba(206,188,158,0.22)';
    ctxC.lineWidth = 0.8 + rng() * 0.9;
    ctxC.beginPath();
    ctxC.moveTo(x, y);
    ctxC.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctxC.stroke();
  }

  // Traditional Korean changsal timber lattice grid
  const drawBar = (x, y, w, h) => {
    ctxC.fillStyle = '#47342f';
    ctxC.fillRect(x, y, w, h);
    ctxB.fillStyle = '#ececec';
    ctxB.fillRect(x, y, w, h);
    ctxE.fillStyle = '#18110e'; // wood muntins block interior backlight cleanly
    ctxE.fillRect(x, y, w, h);
  };

  // Outer frame stiles & lower solid kick panel
  drawBar(0, 0, 512, 22);
  drawBar(0, 490, 512, 22);
  drawBar(0, 0, 22, 512);
  drawBar(490, 0, 22, 512);
  drawBar(0, 392, 512, 120); // traditional dark wood kick panel at base of sliding door

  // Fine inner lattice muntins (4 columns × 6 rows)
  const vCols = 6;
  for (let c = 1; c < vCols; c++) {
    const x = Math.round((c / vCols) * 512) - 4;
    drawBar(x, 16, 8, 380);
  }
  const hRows = 8;
  for (let r = 1; r < hRows; r++) {
    const y = Math.round((r / hRows) * 392) - 3;
    drawBar(16, y, 480, 6);
  }

  return {
    hanjiColor: toTex(cCol, { srgb: true, repeat: [2, 1], aniso }),
    hanjiBump: toTex(cBmp, { srgb: false, repeat: [2, 1], aniso }),
    hanjiEmissive: toTex(cEmi, { srgb: true, repeat: [2, 1], aniso })
  };
}

/**
 * 6. Dark Gnarled Cherry Bark (512×512 color + bump + roughness)
 * Deep reddish-charcoal cherry bark with authentic horizontal lenticels & faint mossy flecks.
 */
function buildCherryBarkMaps(aniso) {
  const rng = makeRng(606);
  const [cCol, ctxC] = makeCanvas(512);
  const [cBmp, ctxB] = makeCanvas(512);
  const [cRgh, ctxR] = makeCanvas(512);

  ctxC.fillStyle = '#41312e';
  ctxC.fillRect(0, 0, 512, 512);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, 512, 512);
  ctxR.fillStyle = '#d4d4d4';
  ctxR.fillRect(0, 0, 512, 512);

  // Vertical bark furrows
  for (let i = 0; i < 160; i++) {
    const x = rng() * 512;
    const w = 2 + rng() * 8;
    const dark = rng() > 0.4;
    ctxC.fillStyle = dark ? 'rgba(26,18,17,0.34)' : 'rgba(92,74,66,0.22)';
    ctxC.fillRect(x, 0, w, 512);
    const bv = dark ? 52 : 168;
    ctxB.fillStyle = `rgba(${bv},${bv},${bv},0.34)`;
    ctxB.fillRect(x, 0, w, 512);
  }

  // Characteristic horizontal cherry bark lenticel bands
  for (let i = 0; i < 420; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const len = 14 + rng() * 44;
    const h = 1.5 + rng() * 3.0;
    ctxC.fillStyle = rng() > 0.3 ? 'rgba(118,96,86,0.36)' : 'rgba(84,104,72,0.22)'; // mossy hint
    ctxC.fillRect(x, y, len, h);
    ctxB.fillStyle = 'rgba(205,205,205,0.42)';
    ctxB.fillRect(x, y, len, h);
  }

  return {
    barkColor: toTex(cCol, { srgb: true, repeat: [1, 3], aniso }),
    barkBump: toTex(cBmp, { srgb: false, repeat: [1, 3], aniso }),
    barkRough: toTex(cRgh, { srgb: false, repeat: [1, 3], aniso })
  };
}

/**
 * 7. Soft Mossy Spring Grass (512×512 color + bump + roughness)
 * Palette: #6E8465, #829675, #4E644C velvet spring moss & fine grass dapples.
 */
function buildMossyGrassMaps(aniso) {
  const rng = makeRng(707);
  const [cCol, ctxC] = makeCanvas(512);
  const [cBmp, ctxB] = makeCanvas(512);
  const [cRgh, ctxR] = makeCanvas(512);

  ctxC.fillStyle = '#738866';
  ctxC.fillRect(0, 0, 512, 512);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, 512, 512);
  ctxR.fillStyle = '#e0e0e0';
  ctxR.fillRect(0, 0, 512, 512);

  // Soft mossy cushion dapples
  for (let i = 0; i < 360; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const r = 12 + rng() * 36;
    const pick = rng();
    ctxC.fillStyle =
      pick < 0.34
        ? 'rgba(78,100,76,0.22)'
        : pick < 0.68
          ? 'rgba(130,150,117,0.22)'
          : 'rgba(110,132,101,0.22)';
    ctxC.beginPath();
    ctxC.arc(x, y, r, 0, Math.PI * 2);
    ctxC.fill();
  }

  // Fine velvety spring grass tufts
  for (let i = 0; i < 6500; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const h = 3 + rng() * 7;
    const dx = (rng() - 0.5) * 3;
    ctxC.strokeStyle = rng() > 0.45 ? 'rgba(148,168,128,0.34)' : 'rgba(62,82,58,0.34)';
    ctxC.lineWidth = 1.2;
    ctxC.beginPath();
    ctxC.moveTo(x, y);
    ctxC.lineTo(x + dx, y - h);
    ctxC.stroke();

    const bv = rng() > 0.5 ? 165 : 95;
    ctxB.fillStyle = `rgba(${bv},${bv},${bv},0.3)`;
    ctxB.fillRect(x, y, 2, 3);
  }

  return {
    grassColor: toTex(cCol, { srgb: true, repeat: [18, 18], aniso }),
    grassBump: toTex(cBmp, { srgb: false, repeat: [18, 18], aniso }),
    grassRough: toTex(cRgh, { srgb: false, repeat: [18, 18], aniso })
  };
}

/**
 * 8. Bleed-Safe Transparent Sakura Blossom-Cluster Alpha Card (512×512)
 * Palette: #F6D6DD / #F1B3C8 / #D98DA9.
 * Uses solid pink RGB bleed beneath the alpha mask so alphaTest: 0.45 NEVER shows dark edges!
 */
function buildSakuraAlphaCard(aniso) {
  const rng = makeRng(808);
  // Render RGB onto a solid pale-pink canvas (bleed-safe), and alpha onto a separate mask canvas, then composite pixels!
  const [rgbCanvas, rgbCtx] = makeCanvas(512);
  const [maskCanvas, maskCtx] = makeCanvas(512);

  rgbCtx.fillStyle = '#F2C0D0'; // bleed-safe sakura fill so mipmaps stay bright pink!
  rgbCtx.fillRect(0, 0, 512, 512);
  maskCtx.clearRect(0, 0, 512, 512);

  // Delicate dark cherry twig hints radiating inside the cluster
  rgbCtx.strokeStyle = '#5a3d3c';
  rgbCtx.lineWidth = 4;
  maskCtx.strokeStyle = '#ffffff';
  maskCtx.lineWidth = 4;
  for (let t = 0; t < 4; t++) {
    const ang = -Math.PI * 0.8 + t * 0.45 + (rng() - 0.5) * 0.2;
    const x2 = 256 + Math.cos(ang) * 145;
    const y2 = 256 + Math.sin(ang) * 145;
    rgbCtx.beginPath();
    rgbCtx.moveTo(256, 290);
    rgbCtx.quadraticCurveTo(256 + Math.cos(ang) * 70, 260 + Math.sin(ang) * 60, x2, y2);
    rgbCtx.stroke();
    maskCtx.beginPath();
    maskCtx.moveTo(256, 290);
    maskCtx.quadraticCurveTo(256 + Math.cos(ang) * 70, 260 + Math.sin(ang) * 60, x2, y2);
    maskCtx.stroke();
  }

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
          const g = ctx.createRadialGradient(0, r * 0.25, r * 0.1, 0, r * 0.55, r * 0.85);
          g.addColorStop(0, baseColor);
          g.addColorStop(1, rimColor);
          ctx.fillStyle = g;
        }
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-r * 0.48, r * 0.28, -r * 0.42, r * 0.92, -r * 0.08, r * 0.96);
        ctx.lineTo(0, r * 0.82); // iconic notched cherry petal tip
        ctx.lineTo(r * 0.08, r * 0.96);
        ctx.bezierCurveTo(r * 0.42, r * 0.92, r * 0.48, r * 0.28, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      if (!isMask) {
        // Soft rose throat & tiny warm golden stamens
        ctx.fillStyle = '#c86f90';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f9e3a8';
        for (let s = 0; s < 5; s++) {
          const sa = (s / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(Math.cos(sa) * r * 0.19, Math.sin(sa) * r * 0.19, Math.max(1.2, r * 0.05), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  // Layer 1: deeper shaded blossoms (#D98DA9 -> #F1B3C8) in the back
  for (let i = 0; i < 42; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.65) * 185;
    const cx = 256 + Math.cos(a) * rad;
    const cy = 256 + Math.sin(a) * rad * 0.92;
    drawFivePetalBlossom(cx, cy, 24 + rng() * 18, rng() * Math.PI * 2, '#D98DA9', '#E9A5BE');
  }
  // Layer 2: mid-pink blossoms (#F1B3C8 -> #F6D6DD)
  for (let i = 0; i < 52; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.72) * 175;
    const cx = 256 + Math.cos(a) * rad;
    const cy = 252 + Math.sin(a) * rad * 0.9;
    drawFivePetalBlossom(cx, cy, 20 + rng() * 16, rng() * Math.PI * 2, '#EBA4BE', '#F6D6DD');
  }
  // Layer 3: bright pale-blush sunlit crown blossoms (#F6D6DD -> #FFF5F8)
  for (let i = 0; i < 36; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.78) * 150;
    const cx = 256 + Math.cos(a) * rad;
    const cy = 240 + Math.sin(a) * rad * 0.85;
    drawFivePetalBlossom(cx, cy, 16 + rng() * 14, rng() * Math.PI * 2, '#F6D6DD', '#FFF4F8');
  }

  // Combine bleed-safe RGB with crisp alpha mask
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
 * 9. Bleed-Safe Dark Evergreen Cypress / Korean Pine Needle Alpha Card (512×512)
 */
function buildEvergreenAlphaCard(aniso) {
  const rng = makeRng(909);
  const [rgbCanvas, rgbCtx] = makeCanvas(512);
  const [maskCanvas, maskCtx] = makeCanvas(512);

  rgbCtx.fillStyle = '#2d4429'; // bleed-safe deep pine green
  rgbCtx.fillRect(0, 0, 512, 512);
  maskCtx.clearRect(0, 0, 512, 512);

  for (let i = 0; i < 240; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.pow(rng(), 0.7) * 175;
    const cx = 256 + Math.cos(a) * rad;
    const cy = 256 + Math.sin(a) * rad;
    const tuftR = 18 + rng() * 24;
    const pick = rng();
    const col = pick < 0.35 ? '#20331e' : pick < 0.72 ? '#314b2c' : '#436039';

    for (let n = 0; n < 7; n++) {
      const na = (n / 7) * Math.PI * 2 + rng() * 0.5;
      const nx = cx + Math.cos(na) * tuftR;
      const ny = cy + Math.sin(na) * tuftR;
      rgbCtx.strokeStyle = col;
      rgbCtx.lineWidth = 4.5 + rng() * 3.5;
      rgbCtx.lineCap = 'round';
      rgbCtx.beginPath();
      rgbCtx.moveTo(cx, cy);
      rgbCtx.lineTo(nx, ny);
      rgbCtx.stroke();

      maskCtx.strokeStyle = '#ffffff';
      maskCtx.lineWidth = 5.5;
      maskCtx.lineCap = 'round';
      maskCtx.beginPath();
      maskCtx.moveTo(cx, cy);
      maskCtx.lineTo(nx, ny);
      maskCtx.stroke();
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
 * 10. Bright, Crisp Soft-Overcast Korean Spring Daylight Sky Dome (512×512)
 */
function buildSpringSkyTexture(aniso) {
  const rng = makeRng(1111);
  const [c, ctx] = makeCanvas(512);

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#a8cae8');   // clear soft spring zenith blue
  grad.addColorStop(0.26, '#c8dff4');  // pale sky blue
  grad.addColorStop(0.46, '#e7eff6');  // luminous soft overcast band
  grad.addColorStop(0.55, '#f4f5f6');  // bright ivory spring horizon mist
  grad.addColorStop(0.70, '#dce4ec');  // subtle below-horizon bounce
  grad.addColorStop(1.0, '#b9c6d4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft painterly spring cirrus & overcast veil clouds
  for (let i = 0; i < 65; i++) {
    const x = rng() * 512;
    const y = 40 + rng() * 225;
    const rx = 38 + rng() * 115;
    const ry = 8 + rng() * 24;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(0, 'rgba(255,255,255,0.38)');
    g.addColorStop(0.55, 'rgba(248,251,255,0.18)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return toTex(c, { srgb: true, clamp: true, aniso });
}

/**
 * 11. Procedural Waterlily Pad Texture (256×256)
 */
function buildLilyPadTexture(aniso) {
  const [c, ctx] = makeCanvas(256);
  ctx.clearRect(0, 0, 256, 256);
  ctx.save();
  ctx.translate(128, 128);
  const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 114);
  g.addColorStop(0, '#5a784c');
  g.addColorStop(0.75, '#46643c');
  g.addColorStop(1, '#37502f');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 112, 0.22, Math.PI * 2 - 0.22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(132,164,110,0.32)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 11; i++) {
    const a = 0.4 + (i / 10) * (Math.PI * 2 - 0.8);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 102, Math.sin(a) * 102);
    ctx.stroke();
  }
  ctx.restore();
  return toTex(c, { srgb: true, clamp: true, aniso });
}

export function createProceduralPBRTextures(aniso = 4) {
  const granite = buildGraniteMaps(aniso);
  const gravel = buildGravelMaps(aniso);
  const timber = buildTimberMaps(aniso);
  const giwa = buildGiwaMaps(aniso);
  const hanji = buildHanjiMaps(aniso);
  const bark = buildCherryBarkMaps(aniso);
  const grass = buildMossyGrassMaps(aniso);
  const sakuraCardTex = buildSakuraAlphaCard(aniso);
  const evergreenCardTex = buildEvergreenAlphaCard(aniso);
  const skyTex = buildSpringSkyTexture(aniso);
  const lilyPadTex = buildLilyPadTexture(aniso);

  return {
    ...granite,
    ...gravel,
    ...timber,
    ...giwa,
    ...hanji,
    ...bark,
    ...grass,
    sakuraCardTex,
    evergreenCardTex,
    skyTex,
    lilyPadTex
  };
}
