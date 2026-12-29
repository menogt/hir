import * as T from 'three';

const nothing = () => {};
const NEAR = 40;
const own = (value) => ({ value, writable: true });
const SHADOW_SIDE = { [T.FrontSide]: T.BackSide, [T.BackSide]: T.FrontSide, [T.DoubleSide]: T.DoubleSide };
const drawable = (o) => o.material && (o.isMesh || o.isPoints || o.isLine || o.isSprite);

/**
 * Lets the garden arrive in two steps. Preparing shaders is most of the loading time on a first visit, and the first
 * view needs only about half of them: those are prepared before the garden opens, the others while the player is
 * already walking, what they look at first and then the nearest.
 *
 * An object whose shader is not ready stays out of the picture (its layers are empty): drawing it would stop the game.
 */
export function createArrival({ renderer, scene, camera, getTarget }) {
  const cores = navigator.hardwareConcurrency || 4;
  const atOnce = Math.max(2, Math.floor(cores / 2));
  const known = new WeakSet();
  const waiting = new Map(); // object -> its layers and the number of kinds it still needs
  const pending = []; // kinds: one per material, instancing and vertex data, which together decide the program
  const running = [];
  const drawn = new Set(); // programs already used in a picture: showing more objects with them costs nothing
  const frustum = new T.Frustum();
  const viewMatrix = new T.Matrix4();
  const eye = new T.Vector3();
  const ball = new T.Sphere();
  let finished;
  const done = new Promise((resolve) => (finished = resolve));
  done.then(() => tiny.dispose());

  function look() {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    eye.setFromMatrixPosition(camera.matrixWorld);
  }
  const isShown = (o) => {
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  };
  /** Lower comes earlier: in view, then around the player, then what the game keeps hidden for now */
  function rank(o) {
    if (!isShown(o)) return 2e6;
    if (!o.frustumCulled) return 0;
    if (o.isSprite) ball.set(ball.center.setFromMatrixPosition(o.matrixWorld), 1);
    else {
      const holder = o.isInstancedMesh || o.isSkinnedMesh ? o : o.geometry;
      if (!holder.boundingSphere) holder.computeBoundingSphere();
      ball.copy(holder.boundingSphere).applyMatrix4(o.matrixWorld);
    }
    const away = Math.max(0, ball.center.distanceTo(eye) - ball.radius);
    return frustum.intersectsSphere(ball) ? away : 1e6 + away;
  }
  const rankOf = (kind) => kind.objects.reduce((best, o) => Math.min(best, rank(o)), Infinity);

  /**
   * Which of these kinds can really be seen from here: a small picture in which each has its own colour. Most of the
   * garden stands in the camera's direction but behind the palace wall. Only solid things are in this picture;
   * for the others (sky, sprites, water) being near and in the camera's direction has to do
   */
  function visibleOf(list) {
    const width = 512;
    const height = Math.max(64, Math.round(width / camera.aspect));
    const target = new T.WebGLRenderTarget(width, height);
    const undo = [];
    const swap = (o, key, value) => {
      const had = Object.hasOwn(o, key);
      const before = o[key];
      undo.push(() => (had ? (o[key] = before) : delete o[key]));
      o[key] = value;
    };
    const solid = (kind) => kind.objects[0].isMesh && !kind.material.transparent && kind.material.visible;
    const flats = new Map(); // material -> a plain one in its own colour, and the kinds that use it
    for (const kind of list) {
      if (!solid(kind)) continue;
      const { material } = kind;
      if (!flats.has(material)) {
        const id = flats.size + 1;
        const color = new T.Color((id & 255) / 255, (id >> 8) / 255, 0);
        flats.set(material, { id, kinds: [], flat: new T.MeshBasicMaterial({ color, side: material.side, fog: false, toneMapped: false }) });
      }
      flats.get(material).kinds.push(kind);
    }
    const seen = new Set();
    const before = renderer.getRenderTarget();
    try {
      swap(scene, 'background', null);
      swap(renderer.shadowMap, 'autoUpdate', false);
      scene.traverse((o) => {
        if (!drawable(o)) return;
        const plain = [o.material].flat().map((m) => flats.get(m)?.flat);
        if (!o.isMesh || !plain.every(Boolean)) return swap(o.layers, 'mask', 0);
        swap(o, 'material', Array.isArray(o.material) ? plain : plain[0]);
        swap(o, 'onBeforeRender', nothing);
        if (o.instanceColor) swap(o, 'instanceColor', null);
      });
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      const pixels = new Uint8Array(width * height * 4);
      renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
      const count = new Map();
      for (let i = 0; i < pixels.length; i += 4) {
        const id = pixels[i] + pixels[i + 1] * 256;
        count.set(id, (count.get(id) || 0) + 1);
      }
      for (const { id, kinds } of flats.values()) if (count.get(id) > 2) kinds.forEach((kind) => seen.add(kind));
    } finally {
      while (undo.length) undo.pop()();
      renderer.setRenderTarget(before);
      target.dispose();
      flats.forEach(({ flat }) => flat.dispose());
    }
    return (kind) => seen.has(kind) || (!solid(kind) && rankOf(kind) < NEAR);
  }

  // three.js draws shadows without fog, but with the same lights
  const shadowScene = Object.create(scene, { fog: own(null), environment: own(null), background: own(null) });
  const only = (o) => ({ traverse: (visit) => visit(o), traverseVisible: nothing });
  /** The program that draws the shadow of an object, set up the way WebGLShadowMap does it */
  function prepareShadow({ material, objects }) {
    const o = objects.find((q) => q.castShadow);
    if (!o || !renderer.shadowMap.enabled) return null;
    const depth = o.customDepthMaterial || new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    depth.side = material.shadowSide ?? SHADOW_SIDE[material.side];
    depth.alphaMap = material.alphaMap;
    depth.alphaTest = material.alphaToCoverage ? 0.5 : material.alphaTest;
    depth.map = material.map;
    renderer.compile(only(Object.create(o, { material: own(depth) })), camera, shadowScene);
    return renderer.properties.get(depth).currentProgram;
  }

  function prepare(kind) {
    const before = renderer.getRenderTarget();
    // Colour space and tone mapping are part of every program: use the target the game draws into
    renderer.setRenderTarget(getTarget());
    try {
      const o = kind.objects[0];
      renderer.compile(only(Object.create(o, { material: own(kind.material) })), camera, scene);
      kind.program = renderer.properties.get(kind.material).currentProgram;
      kind.shadow = prepareShadow(kind);
    } catch {
      // shows up at the first draw instead
    } finally {
      renderer.setRenderTarget(before);
    }
  }
  const isReady = ({ program, shadow }) => (!program || program.isReady()) && (!shadow || shadow.isReady());
  function drawUnseen() {
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(getTarget());
    try {
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(before);
    }
  }
  // A stand-in scene with the garden's lights and one object, drawn into a few pixels
  const tiny = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType });
  const everyLayer = new T.Layers();
  everyLayer.enableAll();
  const stage = Object.create(scene, { children: own([]), matrixWorldAutoUpdate: own(false), onBeforeRender: own(nothing) });
  /** The same for one kind that may be out of view: else the wait would come when the player turns towards it */
  function drawOnce({ objects: [o] }) {
    const actor = { children: own([]), visible: own(true), frustumCulled: own(false), layers: own(everyLayer), onBeforeRender: own(nothing), onAfterRender: own(nothing) };
    if (o.isInstancedMesh) actor.count = own(1);
    stage.children = [Object.create(o, actor)];
    scene.traverseVisible((l) => l.isLight && stage.children.push(l));
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(tiny);
    try {
      renderer.render(stage, camera);
    } catch {
      // the real draw will tell
    } finally {
      renderer.setRenderTarget(before);
      // Back to the garden's own lights at the next draw; the program itself stays
      for (const m of [o.material].flat()) if (m) m.needsUpdate = true;
    }
  }
  function show(kind) {
    drawn.add(kind.program);
    for (const o of kind.objects) {
      const w = waiting.get(o);
      if (!w || --w.left > 0) continue;
      waiting.delete(o);
      if (o.layers.mask === 0) o.layers.mask = w.mask;
    }
  }

  /** Everything in the scene that was not there at the last call, sorted into kinds */
  function collect() {
    const fresh = new Map();
    scene.traverse((o) => {
      if (known.has(o) || !drawable(o)) return;
      known.add(o);
      const shape = `${o.isInstancedMesh ? 1 : 0}${o.instanceColor ? 1 : 0}${o.isSkinnedMesh ? 1 : 0}${o.receiveShadow ? 1 : 0}|${Object.keys(o.geometry?.attributes || {}).sort()}`;
      const mine = new Set([o.material].flat().filter(Boolean));
      for (const material of mine) {
        const key = `${material.uuid}|${shape}`;
        if (!fresh.has(key)) fresh.set(key, { material, objects: [] });
        fresh.get(key).objects.push(o);
      }
      waiting.set(o, { mask: o.layers.mask, left: mine.size });
    });
    return fresh.values();
  }

  return {
    done,
    /**
     * Prepares what the camera sees now and takes the rest out of the picture. `onProgress` gets 0 to 1,
     * `also` holds programs of other passes that have to be ready too, `character` resolves once the player's own
     * model is in the scene. On a slow connection the garden opens without it and the model follows
     */
    async first(onProgress, { also = [], character } = {}) {
      let missing = !!character;
      character?.then(() => (missing = false));
      const patience = performance.now() + 9000;
      const unfinished = also.map((program) => ({ program, objects: [] }));
      const todo = [];
      let all = unfinished.length;
      let expecting;
      do {
        expecting = missing; // read before looking around, so that a character arriving now gets one more round
        // Models that finish downloading meanwhile (the player's own character) belong to the first view too
        scene.updateMatrixWorld();
        look();
        const fresh = [...collect()];
        const isVisible = fresh.length ? visibleOf(fresh) : null;
        for (const kind of fresh) {
          if (isVisible(kind)) todo.push(kind);
          else pending.push(kind);
        }
        all = Math.max(all, todo.length + unfinished.length);
        for (const o of waiting.keys()) o.layers.mask = 0;
        // Only a few on their way at a time: with all of them queued up, the page stands still until the last one
        const known = renderer.info.programs.length;
        while (todo.length && unfinished.length < atOnce + 4 && renderer.info.programs.length < known + 4) {
          const kind = todo.shift();
          prepare(kind);
          unfinished.push(kind);
        }
        renderer.getContext().flush();
        const ready = unfinished.filter(isReady);
        if (ready.length) {
          for (const kind of ready) {
            unfinished.splice(unfinished.indexOf(kind), 1);
            show(kind);
          }
          // Drivers finish a shader only when it is first drawn: doing that here, unseen, runs next to the others
          drawUnseen();
        }
        onProgress(1 - (todo.length + unfinished.length) / all);
        await new Promise((r) => setTimeout(r, ready.length ? 0 : 30));
      } while (todo.length || unfinished.length || (expecting && performance.now() < patience));
      if (!pending.length) finished();
    },
    /** Shows everything at once, ready or not, for when something went wrong */
    skip() {
      pending.length = running.length = 0;
      for (const [o, w] of waiting) if (o.layers.mask === 0) o.layers.mask = w.mask;
      waiting.clear();
      finished();
    },
    /** Call once per frame before drawing, once the garden has opened: new objects wait for their shader too */
    update() {
      if (!pending.length && !running.length) return;
      for (const kind of collect()) {
        pending.push(kind);
        for (const o of kind.objects) o.layers.mask = 0;
      }
      // At most one new program per frame, drawn or requested: its first draw also uploads its textures
      let fresh = false;
      for (let i = running.length - 1; i >= 0; i--) {
        const kind = running[i];
        const known = drawn.has(kind.program);
        if ((!known && fresh) || !isReady(kind)) continue;
        fresh ||= !known;
        running.splice(i, 1);
        if (!known) drawOnce(kind);
        show(kind);
      }
      if (!fresh && pending.length && running.length < atOnce) {
        look();
        pending.forEach((kind) => (kind.rank = rankOf(kind)));
        pending.sort((a, b) => b.rank - a.rank);
        const until = performance.now() + 5;
        while (pending.length && performance.now() < until) {
          const kind = pending.pop();
          const before = renderer.info.programs.length;
          prepare(kind);
          if (drawn.has(kind.program)) show(kind);
          else running.push(kind);
          if (renderer.info.programs.length > before) break;
        }
      }
      if (!pending.length && !running.length) finished();
    }
  };
}
