// ============================================================================
// ACTIVITIES — fishing, garden plot, kitchen, yutnori and photo mode. Each one offers the same few calls;
// this file asks them in turn, so game.js and main.js do not need to know them one by one.
// ============================================================================
import { createFishing } from './fishing.js';
import { createGardenPlot } from './gardenPlot.js';
import { createCooking } from './cooking.js';
import { createYutnori } from './yutnori.js';
import { createPhotoMode } from './photoMode.js';

export function createActivities(ctx) {
  const fishing = createFishing(ctx);
  const plot = createGardenPlot(ctx);
  const cooking = createCooking({ ...ctx, basket: plot.basket });
  const yut = createYutnori(ctx);
  const photo = createPhotoMode(ctx);
  const all = [photo, yut, cooking, fishing, plot];
  const busy = () => all.find((a) => a.active);

  return {
    fishing,
    plot,
    cooking,
    yut,
    photo,
    /** E belongs to this activity until it is over */
    get active() {
      return !!busy();
    },
    /** something covers the screen: no walking, no skills */
    get modal() {
      return all.some((a) => a.modal);
    },
    /** a hand is in use, so nobody can hold it */
    get handsFull() {
      return all.some((a) => a.active || a.posing);
    },
    prompt(x, z) {
      const a = busy();
      if (a) return a.prompt(x, z);
      for (const q of all) {
        const text = q.prompt(x, z);
        if (text) return text;
      }
      return null;
    },
    interact(x, z) {
      const a = busy();
      return a ? a.interact(x, z) : all.some((q) => q.interact(x, z));
    },
    onKeyDown(e) {
      for (const a of all) if ((a.active || a.modal) && e.repeat && !a.modal) return !/^(Key[WASD]|Arrow|Shift)/.test(e.code);
      return all.some((a) => a.onKeyDown(e));
    },
    handleNetEvent: (type, p) => all.some((a) => a.handleNetEvent(type, p || {})),
    applyShared: (key, v) => all.some((a) => a.applyShared?.(key, v)),
    onPeerJoin: () => all.forEach((a) => a.onPeerJoin?.()),
    onPeerLeave: () => all.forEach((a) => a.onPeerLeave?.()),
    /** fast travel, hide and seek, the ruined world: put everything away */
    stopAll: () => all.forEach((a) => a.active && a.stop()),
    update: (dt, t) => all.forEach((a) => a.update(dt, t)),
    status: () => Object.fromEntries(all.map((a) => [a.id, a.status()]))
  };
}
