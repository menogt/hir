// Static layout audit (runs in Node, no browser): keep-out zones must not overlap each other or sit
// in water. Prop placement is audited at runtime too: window.gardenState().layoutAudit.overlapCount.
import { validateLayout } from '../layout.js';

const audit = validateLayout();
if (!audit.ok) {
  console.error(`Layout audit failed with ${audit.overlapCount} issue(s):`);
  for (const issue of audit.issues) console.error(`  - ${issue}`);
  process.exit(1);
}
console.log(`Layout audit passed: ${audit.stats.keepOutZones} keep-out zones, 0 overlaps.`);
