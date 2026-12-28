import * as T from 'three';
import { createRng } from '../materials.js';

/** A canvas that repeats without a seam: everything painted near an edge is painted again on the other side. */
function tile(w, h, base, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  const wrapped = (draw) => {
    for (const dx of [-w, 0, w]) {
      for (const dy of [-h, 0, h]) {
        c.save();
        c.translate(dx, dy);
        draw(c);
        c.restore();
      }
    }
  };
  paint(wrapped);
  return canvas;
}

/** Pale wood: long soft grain along u, a few darker lines and knots. The colour comes from the vertices. */
function paintWood() {
  const rng = createRng(771);
  return tile(512, 256, '#eee4da', (wrapped) => {
    const line = (y, sway, width, style, from = 0, to = 512) =>
      wrapped((c) => {
        c.strokeStyle = style;
        c.lineWidth = width;
        c.lineCap = 'round';
        c.beginPath();
        for (let x = from; x <= to; x += 16) c.lineTo(x, y + Math.sin((x / 512) * Math.PI * 2 + sway) * 5 + Math.sin((x / 512) * Math.PI * 4 + sway * 2) * 2);
        c.stroke();
      });
    for (let i = 0; i < 26; i++) line(rng() * 256, rng() * 6, 5 + rng() * 14, rng() < 0.5 ? 'rgba(255,250,240,0.20)' : 'rgba(150,104,80,0.10)');
    for (let i = 0; i < 46; i++) {
      const from = Math.floor(rng() * 20) * 16;
      line(rng() * 256, rng() * 6, 0.8 + rng() * 1.8, `rgba(104,62,46,${0.14 + rng() * 0.22})`, from, from + 120 + rng() * 260);
    }
    for (let i = 0; i < 3; i++) {
      const [x, y] = [rng() * 512, rng() * 256];
      for (let r = 11; r > 1; r -= 3) {
        wrapped((c) => {
          c.strokeStyle = 'rgba(96,56,42,0.30)';
          c.lineWidth = 1.6;
          c.beginPath();
          c.ellipse(x, y, r * 1.9, r, 0, 0, Math.PI * 2);
          c.stroke();
        });
      }
    }
  });
}

/** Barely visible brush dabs, so that no surface is one flat colour. */
function paintDabs() {
  const rng = createRng(352);
  return tile(256, 256, '#efedec', (wrapped) => {
    for (let i = 0; i < 260; i++) {
      const [x, y, r, turn] = [rng() * 256, rng() * 256, 7 + rng() * 24, rng() * Math.PI];
      const style = rng() < 0.52 ? `rgba(255,253,250,${0.08 + rng() * 0.2})` : `rgba(120,104,130,${0.03 + rng() * 0.08})`;
      wrapped((c) => {
        c.fillStyle = style;
        c.beginPath();
        c.ellipse(x, y, r, r * (0.3 + 0.3 * Math.abs(Math.sin(i))), turn, 0, Math.PI * 2);
        c.fill();
      });
    }
  });
}

/**
 * Three surfaces for all props: wood, matte paint and cloth, and glazed china or metal. Colours are painted on the
 * vertices, so each place needs no more than three draw calls whatever stands there. They also carry
 * the lake buildings, whose pieces fall apart in the ruined world (tagShard).
 */
export function createPropMaterials({ applyStylizedShader }, aniso = 4) {
  const texture = (canvas, color = true) => {
    const t = new T.CanvasTexture(canvas);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = aniso;
    if (color) t.colorSpace = T.SRGBColorSpace;
    return t;
  };
  const grain = paintWood();
  const dabs = texture(paintDabs());
  const make = (options, look) => {
    const m = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0, ...options });
    applyStylizedShader(m, { rimStrength: 0.1, coolShadowLift: 0.1, ...look });
    return m;
  };
  return {
    wood: make({ map: texture(grain), bumpMap: texture(grain, false), bumpScale: 0.5, roughness: 0.66 }, { shatter: true }),
    paint: make({ map: dabs, roughness: 0.86 }, { shatter: true }),
    shine: make({ map: dabs, roughness: 0.24, metalness: 0.06 }, { rimStrength: 0.18, shatter: true }),
    fur: make({ map: dabs, roughness: 0.95 }, { rimStrength: 0.04, winter: { cover: 0.3, minY: 0.8, patchy: 0.8 } })
  };
}
