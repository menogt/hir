import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng, tagShard } from './materials.js';
import { createKit, turned } from './props/kit.js';
import { CREST, GIWA_COLUMNS, GIWA_ROWS, createTiledRoof, geometryFrom, merge, sweepRidge } from './roof.js';

const LITE_RIB = [0, 0.3, 0.5, 0.7];
const CONCAVE = 0.4; // the same slope as createPalaceRoofGeometry
const FLARE = 0.14;
const SAME_BUILDING = 6; // roofs whose middles are closer than this belong together
const CELL = 30; // galleries and wall tops are grouped in squares of this size
const NEAR = 62; // tiles and rafters are drawn up to this far from a building, its plain outline beyond

/** Curled ornament for the ends of a main ridge, its back at +x. */
function ridgeEnd(size, thick) {
  const s = new T.Shape();
  s.moveTo(-0.34, -0.3);
  s.lineTo(0.3, -0.3);
  s.quadraticCurveTo(0.46, 0.2, 0.3, 0.62);
  s.quadraticCurveTo(0.16, 0.98, -0.2, 0.9);
  s.quadraticCurveTo(-0.42, 0.82, -0.36, 0.62);
  s.quadraticCurveTo(-0.2, 0.76, -0.08, 0.62);
  s.quadraticCurveTo(0.02, 0.44, -0.2, 0.36);
  s.lineTo(-0.4, 0.3);
  s.closePath();
  return new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, -thick / 2).scale(size, size, 1);
}

/** One roof in its own space: the tiles, and everything below and on top of them as vertex-coloured trim. */
function detailedRoof({ halfW, halfD, width, depth, y: eaveY, height, lift, ridgeHalf }, wood) {
  const large = halfW > 5;
  const grand = height > 2.2 && ridgeHalf > 2;
  const plaster = grand ? 0.34 : 0; // height of the white band under the ridge tiles
  const parts = createTiledRoof({
    width: halfW * 2,
    depth: halfD * 2,
    height: height - eaveY,
    ridgeLen: ridgeHalf * 2,
    lift,
    flare: FLARE,
    pitch: large ? 0.42 : 0.32,
    rowLen: large ? 0.42 : 0.36,
    eaveY,
    concave: CONCAVE,
    ridgeY: plaster,
    inner: { w: width / 2 - 0.35, d: depth / 2 - 0.35, y: 0.05 },
    rafterStep: large ? 0.62 : 0.5,
    lite: LITE_RIB
  });

  const kit = createKit(createRng(631));
  kit.add('wood', parts.soffit, '#8a4038', { shade: false });
  kit.add('wood', parts.rafters, '#5f9482', { shade: false });
  kit.add('wood', parts.rafterEnds, '#efd9a4', { shade: false });
  if (grand) {
    const L = ridgeHalf + 0.1;
    const s = new T.Shape();
    s.moveTo(-L, -0.3);
    s.lineTo(L, -0.3);
    for (let i = 0; i <= 12; i++) {
      const t = 1 - i / 6;
      s.lineTo(t * L, plaster + 0.03 + 0.2 * Math.abs(t) ** 5);
    }
    s.closePath();
    kit.add('wood', new T.ExtrudeGeometry(s, { depth: 0.54, bevelEnabled: false }).translate(0, 0, -0.27), '#e4dccd', { at: [0, height, 0], shade: false });
    const size = height > 3 ? 1.15 : 0.9;
    for (const sx of [-1, 1]) kit.add('wood', ridgeEnd(size, 0.34), '#66707c', { at: [sx * (ridgeHalf + 0.06), height + 0.24, 0], rot: [0, sx > 0 ? 0 : Math.PI, 0], top: '#8b96a0' });

    // Little guardians walking down the corner ridges
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const v = 0.95 - i * (0.55 / halfD);
          const push = FLARE * v ** 4;
          const top = eaveY + (height - eaveY) * ((1 - CONCAVE) * (1 - v) + CONCAVE * (1 - v) ** 2) + lift * v ** 3;
          const place = { at: [sx * (ridgeHalf + (halfW - ridgeHalf) * v + push), top + 0.24, sz * (halfD * v + push)], rot: [0, Math.atan2(sx, sz), 0], scale: i ? 1 : 1.3, shade: false };
          kit.add('wood', turned([[0.09, 0], [0.11, 0.1], [0.05, 0.2], [0.075, 0.27], [0.05, 0.34], [0, 0.36]], 6, { sharp: true }), '#6d5a52', place);
        }
      }
    }
  }
  const [trim] = kit.build(new T.Group(), { wood });
  return { tiles: parts.tiles, trim: trim.geometry };
}

/** All pieces of one roof share one middle, so that they fall together in the ruined world. */
function followShard(g, leader) {
  for (const [name, size] of [['aShardCenter', 3], ['aShardSeed', 4]]) {
    const from = leader.attributes[name].array;
    const to = new Float32Array(g.attributes.position.count * size);
    for (let i = 0; i < to.length; i++) to[i] = from[i % size];
    g.setAttribute(name, new T.BufferAttribute(to, size));
  }
  return g;
}

/** Rows of tiles for the top of a tilted slab (a gallery roof or the top of a wall), ending in round eave tiles. */
function slabTiles({ side, along, w, t, len }) {
  const pitch = len / Math.max(1, Math.round(len / (w > 1 ? 0.42 : 0.34)));
  const ribH = pitch * 0.24;
  const place = (out, y, l) => (along === 'z' ? [side * out, y, l] : [l, y, side * out]);
  const position = [];
  const uv = [];
  const index = [];
  const columns = Math.round(len / pitch);
  for (let k = 0; k < columns; k++) {
    for (const s of k === columns - 1 ? [...LITE_RIB, 1] : LITE_RIB) {
      const q = Math.abs(s - 0.5) / 0.22;
      const y = t / 2 + 0.006 + (q < 1 ? ribH * Math.sqrt(1 - q * q) : 0);
      const l = (k + s) * pitch - len / 2;
      const u = (k + s - 0.5 + CREST) / GIWA_COLUMNS;
      const n = position.length / 3;
      for (const end of [-1, 1]) {
        position.push(...place(end * (w / 2 + 0.012), y, l));
        uv.push(u, (end * w) / 2 / (0.42 * GIWA_ROWS));
      }
      if (n) index.push(...((along === 'z') === side > 0 ? [n - 2, n, n - 1, n, n + 1, n - 1] : [n - 2, n - 1, n, n, n - 1, n + 1]));
    }
  }
  const parts = [geometryFrom(position, uv, index)];
  for (let k = 0; k < columns; k++) {
    const face = new T.CircleGeometry(pitch * 0.27, 7);
    const fuv = face.attributes.uv;
    for (let i = 0; i < fuv.count; i++) fuv.setXY(i, (i ? 0.6 : CREST) / GIWA_COLUMNS, 0.5 / GIWA_ROWS);
    if (along === 'z') face.rotateY((side * Math.PI) / 2);
    else if (side < 0) face.rotateY(Math.PI);
    parts.push(face.translate(...place(w / 2 + 0.024, t / 2 + 0.01, (k + 0.5) * pitch - len / 2)));
  }
  return merge(parts);
}

/** Tiles covering a straight ridge beam. */
function ridgeTiles({ along, w, h, len }) {
  const end = (s) => (along === 'z' ? new T.Vector3(0, h / 2 - 0.04, s * len * 0.5) : new T.Vector3(s * len * 0.5, h / 2 - 0.04, 0));
  return sweepRidge([end(-1), end(1)], w + 0.1, 0.17, 0.42).toNonIndexed();
}

/** Rafters with pale ends below a gallery roof. */
function slabRafters({ side, w, t, len }, wood) {
  const kit = createKit(createRng(97));
  const n = Math.round(len / 0.6);
  for (let i = 0; i < n; i++) {
    const l = ((i + 0.5) / n - 0.5) * len;
    kit.add('wood', new T.BoxGeometry(w - 0.12, 0.1, 0.1), '#5f9482', { at: [side * 0.02, -t / 2 - 0.045, l], shade: false });
    kit.add('wood', new T.PlaneGeometry(0.11, 0.11).rotateY((side * Math.PI) / 2), '#efd9a4', { at: [side * (w / 2 - 0.036), -t / 2 - 0.045, l], shade: false });
  }
  return kit.build(new T.Group(), { wood })[0].geometry;
}

function joined(list, material, cast) {
  const mesh = new T.Mesh(list.length > 1 ? mergeGeometries(list, false) : list[0], material);
  mesh.geometry.computeBoundingSphere();
  mesh.geometry.boundingSphere.radius += 3; // falling pieces leave the outline
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Swaps every plain palace roof under `root` for one with modelled tiles, ridges, rafters and ornaments.
 * Position, outline and slope stay the same. The plain shapes are kept: they are drawn from far away, and the
 * camera is tested against them instead of the many tiles.
 */
export function buildPalaceRoofs(root, { materials, props }) {
  root.updateMatrixWorld(true);
  const plain = [];
  root.traverse((o) => {
    if (o.geometry?.userData.eave) plain.push(o);
  });
  // Galleries and walls keep their slabs and only get tiles on top
  const cells = new Map();
  root.traverse((o) => {
    const { tileSlab, tileRidge } = o.userData;
    if (!tileSlab && !tileRidge) return;
    const leader = tagShard(o.geometry.toNonIndexed().applyMatrix4(o.matrixWorld));
    // Long walls are spread over the squares they pass through
    const { len, along } = tileSlab || tileRidge;
    const pieces = Math.max(1, Math.round(len / CELL));
    for (let i = 0; i < pieces; i++) {
      const shift = ((i + 0.5) / pieces - 0.5) * len;
      const matrix = o.matrixWorld.clone().multiply(new T.Matrix4().makeTranslation(along === 'x' ? shift : 0, 0, along === 'z' ? shift : 0));
      const middle = new T.Vector3().setFromMatrixPosition(matrix);
      const key = `${Math.floor(middle.x / CELL)},${Math.floor(middle.z / CELL)}`;
      if (!cells.has(key)) cells.set(key, { tiles: [], trim: [], x: (Math.floor(middle.x / CELL) + 0.5) * CELL, z: (Math.floor(middle.z / CELL) + 0.5) * CELL });
      const cell = cells.get(key);
      const part = { ...(tileSlab || tileRidge), len: len / pieces };
      cell.tiles.push(followShard((tileSlab ? slabTiles(part) : ridgeTiles(part)).applyMatrix4(matrix), leader));
      if (part.rafters) cell.trim.push(followShard(slabRafters(part, props.wood).applyMatrix4(matrix), leader));
    }
  });

  const buildings = [];
  for (const mesh of plain) {
    const { x, z } = new T.Vector3().setFromMatrixPosition(mesh.matrixWorld);
    let b = buildings.find((o) => Math.hypot(o.x - x, o.z - z) < SAME_BUILDING);
    if (!b) buildings.push((b = { x, z, tiles: [], trim: [], far: [] }));
    const { tiles, trim } = detailedRoof(mesh.geometry.userData.eave, props.wood);
    tagShard(tiles.applyMatrix4(mesh.matrixWorld));
    b.tiles.push(tiles);
    b.trim.push(followShard(trim.applyMatrix4(mesh.matrixWorld), tiles));
    const far = mesh.geometry.toNonIndexed().applyMatrix4(mesh.matrixWorld);
    far.userData = {};
    b.far.push(followShard(far, tiles));
    mesh.removeFromParent();
  }

  const group = new T.Group();
  group.name = 'PalaceRoofs';
  const roofs = buildings.map(({ x, z, tiles, trim, far }) => {
    const near = [joined(tiles, materials.palaceRoofMat, true), joined(trim, props.wood, false)];
    const outline = joined(far, materials.palaceRoofMat, true);
    group.add(...near, outline);
    return { x, z, near, outline };
  });
  for (const { x, z, tiles, trim } of cells.values()) {
    const near = [joined(tiles, materials.palaceRoofMat, false)];
    if (trim.length) near.push(joined(trim, props.wood, false));
    group.add(...near);
    roofs.push({ x, z, near });
  }
  return {
    group,
    occluders: roofs.flatMap((r) => r.outline || []),
    /** Shows the tiles of the buildings around the camera and the plain outlines of the others. */
    update(x, z) {
      for (const r of roofs) {
        const close = Math.hypot(r.x - x, r.z - z) < NEAR;
        for (const m of r.near) m.visible = close;
        if (r.outline) r.outline.visible = !close;
      }
    }
  };
}
