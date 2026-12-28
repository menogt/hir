import * as T from 'three';

/**
 * Wood that grows like wood.
 *
 * growSkeleton: "space colonisation" - points are scattered where the crown should be, and twigs creep
 * toward the nearest ones, forking on the way. Thickness follows from what each branch has to carry.
 * addWood: turns that skeleton into smooth, tapering tubes whose side branches start inside their parent.
 */

const TAU = Math.PI * 2;

/**
 * trunk: Vector3[] from the ground to the first fork
 * clouds: [{ c: Vector3, rx, ry }] flattened balls that the crown should fill
 * Returns nodes in growth order: { p, parent, kids: number[], r }
 */
export function growSkeleton({
  rng,
  trunk,
  clouds,
  points = 420,
  step = 0.2,
  influence = 2.6,
  kill = 0.42,
  momentum = 0.55, // how strongly a twig keeps its direction
  lift = 0.08, // + reaches for the light, - droops
  wander = 0.16, // small random turns
  growFrom = 0.6, // share of the trunk that stays free of branches
  trunkRadius = 0.3,
  tipRadius = 0.011,
  pipe = 2.35, // lower = thick limbs, higher = slender ones
  smooth = 3
}) {
  const nodes = [];
  const curve = new T.CatmullRomCurve3(trunk, false, 'centripetal');
  const trunkNodes = Math.max(3, Math.round(curve.getLength() / step));
  for (let i = 0; i <= trunkNodes; i++) nodes.push({ p: curve.getPointAt(i / trunkNodes), parent: i - 1, kids: [], r: 0 });
  for (let i = 1; i <= trunkNodes; i++) nodes[i - 1].kids.push(i);
  const firstGrower = Math.floor(trunkNodes * growFrom);

  const volume = clouds.reduce((s, c) => s + c.rx * c.rx * c.ry, 0);
  const goals = [];
  for (const c of clouds) {
    const n = Math.max(6, Math.round((points * c.rx * c.rx * c.ry) / volume));
    for (let i = 0; i < n; i++) {
      const a = rng() * TAU;
      const y = rng() * 2 - 1;
      const s = Math.sqrt(1 - y * y);
      const r = Math.pow(rng(), 0.42); // more of them near the outside
      goals.push({ p: new T.Vector3(c.c.x + Math.cos(a) * s * r * c.rx, c.c.y + y * r * c.ry, c.c.z + Math.sin(a) * s * r * c.rx), near: -1, d: Infinity });
    }
  }

  const look = (from) => {
    for (const g of goals) {
      for (let i = from; i < nodes.length; i++) {
        const d = g.p.distanceToSquared(nodes[i].p);
        if (d < g.d) {
          g.d = d;
          g.near = i;
        }
      }
    }
    for (let i = goals.length - 1; i >= 0; i--) if (goals[i].d < kill * kill) goals.splice(i, 1);
  };
  look(firstGrower);

  const pull = new T.Vector3();
  const dir = new T.Vector3();
  const reach = influence * influence;
  for (let round = 0; round < 90 && goals.length; round++) {
    const wanted = new Map();
    let any = false;
    for (const g of goals) {
      if (g.d > reach && round > 4) continue;
      any = true;
      if (!wanted.has(g.near)) wanted.set(g.near, new T.Vector3());
      wanted.get(g.near).add(pull.subVectors(g.p, nodes[g.near].p).normalize());
    }
    if (!any) break;
    const before = nodes.length;
    for (const [i, sum] of wanted) {
      const node = nodes[i];
      dir.copy(sum).normalize();
      if (node.parent >= 0) dir.addScaledVector(pull.subVectors(node.p, nodes[node.parent].p).normalize(), momentum);
      dir.x += (rng() - 0.5) * 2 * wander;
      dir.y += (rng() - 0.5) * 2 * wander + lift;
      dir.z += (rng() - 0.5) * 2 * wander;
      dir.normalize();
      const p = node.p.clone().addScaledVector(dir, step);
      if (node.kids.length > 2 || node.kids.some((k) => nodes[k].p.distanceToSquared(p) < step * step * 0.3)) continue;
      node.kids.push(nodes.length);
      nodes.push({ p, parent: i, kids: [], r: 0 });
    }
    if (nodes.length === before) break;
    look(before);
  }

  // Thickness, from the tips down
  for (let i = nodes.length - 1; i >= 0; i--) {
    const n = nodes[i];
    n.r = n.kids.length ? Math.pow(n.kids.reduce((s, k) => s + Math.pow(nodes[k].r, pipe), 0), 1 / pipe) + 0.00035 : tipRadius;
  }
  const grow = (trunkRadius - tipRadius) / Math.max(1e-4, nodes[0].r - tipRadius);
  for (const n of nodes) n.r = tipRadius + (n.r - tipRadius) * grow;
  // The free trunk tapers gently instead of staying a pipe
  for (let i = 0; i <= trunkNodes; i++) nodes[i].r = Math.max(nodes[i].r, trunkRadius * (1 - 0.34 * (i / trunkNodes)) * (i <= firstGrower ? 1 : 0));

  for (const n of nodes) n.kids.sort((a, b) => nodes[b].r - nodes[a].r);
  for (let s = 0; s < smooth; s++) {
    const old = nodes.map((n) => n.p.clone());
    nodes.forEach((n, i) => {
      if (i <= 1 || !n.kids.length) return;
      n.p.lerp(pull.addVectors(old[n.parent], old[n.kids[0]]).multiplyScalar(0.5), 0.5);
    });
  }
  return nodes;
}

/** Splits the skeleton into long runs: each follows its thickest child, the others branch off. */
function runs(nodes) {
  const out = [];
  const stack = [[-1, 0]];
  while (stack.length) {
    const [from, start] = stack.pop();
    const run = from >= 0 ? [from] : [];
    let i = start;
    while (i !== undefined) {
      run.push(i);
      const kids = nodes[i].kids;
      for (let k = 1; k < kids.length; k++) stack.push([i, kids[k]]);
      i = kids[0];
    }
    out.push(run);
  }
  return out;
}

export function createWood() {
  return { position: [], normal: [], uv: [], color: [], index: [] };
}

/**
 * One tapering tube through points with radii.
 * shape(t, theta) multiplies the radius, paint(p, n, r, out) colours it.
 */
export function addTube(wood, pts, radii, { paint, shape = null, barkWidth = 0.55, barkLength = 0.9, minSides = 3, maxSides = 11, detail = 1 }) {
  if (pts.length < 2) return;
  const curve = new T.CatmullRomCurve3(pts, false, 'centripetal');
  const spans = pts.length - 1;
  // Rings where the wood needs them: often on thin, bending parts, seldom on long straight ones
  const at = [0];
  let walked = 0;
  for (let i = 0; i < spans; i++) {
    const len = pts[i].distanceTo(pts[i + 1]);
    const gap = Math.max(0.16, radii[i] * (shape ? 0.75 : 1.4)) / detail;
    walked += len;
    if (walked >= gap || i === spans - 1) {
      const cuts = Math.max(1, Math.floor(len / gap));
      for (let c = 1; c <= cuts; c++) at.push((i + c / cuts) / spans);
      walked = 0;
    }
  }
  const big = Math.max(...radii);
  const sides = Math.round(T.MathUtils.clamp(3 + big * 34 * detail, minSides, maxSides));
  const uTurns = Math.max(1, Math.round((TAU * big) / barkWidth));
  const base = wood.position.length / 3;
  const stride = sides + 1;
  const p = new T.Vector3();
  const prev = new T.Vector3();
  const tan = new T.Vector3();
  const nor = new T.Vector3();
  const bin = new T.Vector3();
  const n = new T.Vector3();
  const c = new T.Color();
  let along = 0;
  curve.getTangent(0, tan);
  nor.set(Math.abs(tan.y) > 0.9 ? 1 : 0, Math.abs(tan.y) > 0.9 ? 0 : 1, 0);
  nor.addScaledVector(tan, -nor.dot(tan)).normalize();

  at.forEach((t, i) => {
    curve.getPoint(t, p);
    curve.getTangent(t, tan);
    nor.addScaledVector(tan, -nor.dot(tan)).normalize();
    bin.crossVectors(tan, nor);
    if (i) along += p.distanceTo(prev);
    prev.copy(p);
    const f = t * spans;
    const k = Math.min(spans - 1, Math.floor(f));
    const r = T.MathUtils.lerp(radii[k], radii[k + 1], f - k);
    for (let j = 0; j <= sides; j++) {
      const th = ((j % sides) / sides) * TAU;
      n.set(0, 0, 0).addScaledVector(nor, Math.cos(th)).addScaledVector(bin, Math.sin(th));
      const rr = r * (shape ? shape(t, th, p) : 1);
      wood.position.push(p.x + n.x * rr, p.y + n.y * rr, p.z + n.z * rr);
      wood.normal.push(n.x, n.y, n.z);
      wood.uv.push((j / sides) * uTurns, along / barkLength);
      paint(p, n, r, c);
      wood.color.push(c.r, c.g, c.b);
    }
    if (i) {
      for (let j = 0; j < sides; j++) {
        const a = base + (i - 1) * stride + j;
        const b = a + stride;
        wood.index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  });

  if (shape) weldNormals(wood, base, at.length, stride);
}

/** Real surface normals for tubes with a sculpted outline (trunk flare, flutes). */
function weldNormals(wood, base, rings, stride) {
  const P = (i, j) => new T.Vector3().fromArray(wood.position, (base + i * stride + j) * 3);
  const sides = stride - 1;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j <= sides; j++) {
      const j0 = (j - 1 + sides) % sides;
      const j1 = (j + 1) % sides;
      const du = P(i, j1).sub(P(i, j0));
      const dv = P(Math.min(rings - 1, i + 1), j).sub(P(Math.max(0, i - 1), j));
      du.cross(dv).normalize().toArray(wood.normal, (base + i * stride + j) * 3);
    }
  }
}

/** All branches of a skeleton. Twigs thinner than minRadius stay hidden in the leaves. */
export function addWood(wood, nodes, { minRadius = 0.012, trunkShape = null, ...opts }) {
  for (const run of runs(nodes)) {
    let end = run.length;
    while (end > 2 && nodes[run[end - 1]].r < minRadius) end--;
    const part = run.slice(0, end);
    const own = nodes[part[Math.min(1, part.length - 1)]].r;
    if (own < minRadius) continue;
    const isTrunk = run[0] === 0;
    const radii = part.map((i) => nodes[i].r);
    if (!isTrunk) {
      // A collar where the branch leaves its parent, never thicker than the parent itself
      radii[0] = Math.min(nodes[part[0]].r * 0.92, own * 1.4);
      if (radii.length > 2) radii[1] = own * 1.08;
    }
    addTube(wood, part.map((i) => nodes[i].p), radii, { ...opts, shape: isTrunk ? trunkShape : null });
  }
}

/** Surface roots: leave the trunk foot, snake over the ground and dive into it. */
export function addRoots(wood, { rng, foot, radius, count = 6, reach = 1.25, paint, ...opts }) {
  const turn = rng() * TAU;
  for (let i = 0; i < count; i++) {
    const a = turn + ((i + (rng() - 0.5) * 0.5) / count) * TAU;
    const len = reach * (0.7 + rng() * 0.6);
    const bend = (rng() - 0.5) * 1.1;
    const pts = [];
    const radii = [];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      const d = radius * 0.25 + t * len;
      const ang = a + bend * t * t + Math.sin(t * 5 + i) * 0.1;
      const h = 0.3 * Math.exp(-t * 6) + 0.03 * Math.sin(t * Math.PI) - 0.34 * t * t; // deep enough to stay buried on a slope
      pts.push(new T.Vector3(foot.x + Math.cos(ang) * d, foot.y + h, foot.z + Math.sin(ang) * d));
      radii.push(radius * T.MathUtils.lerp(0.4, 0.04, Math.pow(t, 0.5)));
    }
    addTube(wood, pts, radii, { paint, ...opts, maxSides: 7 });
  }
}

export function woodGeometry(wood) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(wood.position, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(wood.normal, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(wood.uv, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(wood.color, 3));
  g.setIndex(wood.index);
  return g;
}
