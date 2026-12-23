import { MEMORIES_READABLE } from '../profile.js';

/** Words on the memory props (signs, photo stands, the phone): left blank for visitors, like the stories themselves. */
export function writeMemory(ctx, text, x, y) {
  if (MEMORIES_READABLE) ctx.fillText(text, x, y);
}
