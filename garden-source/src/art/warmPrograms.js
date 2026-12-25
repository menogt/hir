import * as T from 'three';

const nothing = () => {};

/**
 * Builds the shader programs for another lighting setup (for example "no shadows") while the game keeps running.
 * Switching directly makes three.js build every program inside one frame, which froze slower computers for seconds.
 *
 * `enter` puts the renderer into the new setup and `leave` puts it back: both run within the same frame.
 */
export async function warmPrograms({ renderer, scene, camera, enter, leave, frameBudget = 6 }) {
  const nextFrame = () => new Promise((done) => requestAnimationFrame(done));

  // One object per kind of program: same material, same instancing and same vertex data give the same shader
  const kinds = new Map();
  const lights = [];
  scene.traverse((o) => {
    if (!o.material || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
    const shape = `${o.isInstancedMesh ? 1 : 0}${o.instanceColor ? 1 : 0}${o.isSkinnedMesh ? 1 : 0}|${Object.keys(o.geometry?.attributes || {}).sort()}`;
    for (const m of [o.material].flat()) if (m) kinds.set(`${m.uuid}|${shape}`, o);
  });
  scene.traverseVisible((o) => o.isLight && lights.push(o));

  // A stand-in scene with the same lights and fog. three.js keeps light state per scene, so the materials
  // that are not being prepared right now stay untouched. The tiny target has the format the game draws into
  const target = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType });
  const everyLayer = new T.Layers();
  everyLayer.enableAll();
  const own = (value) => ({ value, writable: true });
  const sceneWith = (objects) => Object.create(scene, { children: own([...lights, ...objects]), matrixWorldAutoUpdate: own(false), onBeforeRender: own(nothing) });
  const inSetup = (objects, work) => {
    const before = renderer.getRenderTarget();
    enter();
    renderer.setRenderTarget(target); // colour space and tone mapping are part of every program
    try {
      work();
    } finally {
      renderer.setRenderTarget(before);
      leave();
      // Back to the game's own lights at the next draw; the program itself is still there
      for (const o of objects) for (const m of [o.material].flat()) if (m) m.needsUpdate = true;
    }
  };

  try {
    // 1. Hand the shaders to the graphics driver, at most one new program per frame
    const setupScene = sceneWith([]);
    const queue = [...new Set(kinds.values())];
    const fresh = []; // [program, an object that uses it]
    while (queue.length) {
      await nextFrame();
      const until = performance.now() + frameBudget;
      let count = renderer.info.programs.length;
      const start = count;
      while (queue.length && count === start && performance.now() < until) {
        const o = queue.pop();
        inSetup([o], () => renderer.compile({ traverse: (visit) => visit(o), traverseVisible: nothing }, camera, setupScene));
        count = renderer.info.programs.length;
        for (let i = start; i < count; i++) fresh.push([renderer.info.programs[i], o]);
      }
    }

    // 2. Some drivers (Direct3D) finish a shader only when it is first drawn: draw each one once, unseen
    const giveUp = performance.now() + 30000;
    while (fresh.length && performance.now() < giveUp) {
      await nextFrame();
      const i = fresh.findIndex(([program]) => program.isReady());
      if (i < 0) continue;
      const [[, o]] = fresh.splice(i, 1);
      const still = {
        children: own([]),
        visible: own(true),
        frustumCulled: own(false),
        layers: own(everyLayer),
        onBeforeRender: own(nothing),
        onAfterRender: own(nothing)
      };
      if (o.isInstancedMesh) still.count = own(1);
      inSetup([o], () => renderer.render(sceneWith([Object.create(o, still)]), camera));
    }
  } finally {
    target.dispose();
  }
}
