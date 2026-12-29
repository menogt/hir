// ============================================================================
// CLOTH: the drawn parts of the interface. It is sewn like a jogakbo, the Korean patchwork cloth:
// colours, seams and sizes are in cloth.css, the embroidered icons and the lanterns are here.
// ============================================================================
import './cloth.css';

const PETAL = '<path d="M24 23C14 16 16 5 24 4c8 1 10 12 0 19z" fill="currentColor" stroke="none"/>';
const blossom = (n) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(360 / n) * i} 24 25)">${PETAL}</g>`).join('');

/** 48 x 48, drawn with the thread colour of whatever they are sewn on */
const ICONS = {
  together: '<circle cx="15" cy="12" r="6"/><circle cx="33" cy="12" r="6"/><path d="M15 20c-6 3-9 11-10 20h17M33 20c6 3 9 11 10 20H26M15 25l9 6 9-6"/>',
  map: '<path d="M5 12l12-5 14 5 12-5v29l-12 5-14-5-12 5z"/><path d="M12 29c5-8 9 3 14-5s6-6 10-7" stroke-dasharray="1 7"/>',
  letter: '<path d="M5 12h38v26H5zM5 14l19 15 19-15"/><path d="M24 29v0" stroke-width="8"/>',
  wish: '<path d="M24 3v7M24 38v7M14 10h20M14 38h20M14 10C3 18 3 30 14 38M34 10c11 8 11 20 0 28M20 10c-4 9-4 19 0 28M28 10c4 9 4 19 0 28"/>',
  book: '<path d="M24 12c-5-4-12-5-18-4v29c6-1 13 0 18 4 5-4 12-5 18-4V8c-6-1-13 0-18 4zM24 12v29"/>',
  daylight: '<path d="M24 5v38M7.5 14.5l33 19M40.5 14.5l-33 19M19 8l5 4 5-4M19 40l5-4 5 4"/>',
  golden: '<circle cx="24" cy="24" r="8"/><path d="M24 5v5M24 38v5M5 24h5M38 24h5M10.5 10.5l3.5 3.5M34 34l3.5 3.5M10.5 37.5L14 34M34 14l3.5-3.5"/>',
  twilight: '<path d="M34 31A16 16 0 0 1 18 8a17 17 0 1 0 20 22c-1 .6-2.5 1-4 1zM34 8v7M30.5 11.5h7"/>',
  sunset: '<path d="M13 31a11 11 0 0 1 22 0M4 31h40M11 39h26M24 8v6M8 17l4 4M40 17l-4 4"/>',
  morning: '<path d="M12 27a12 12 0 0 1 24 0M5 27h38M9 35c5-4 8 0 15 0s10-4 15 0M24 5v6M8 13l4 4M40 13l-4 4"/>',
  walk: '<circle cx="24" cy="24" r="18"/><path d="M31 17l-4 11-10 4 4-11z"/>',
  look: '<path d="M4 24c8-14 32-14 40 0-8 14-32 14-40 0z"/><circle cx="24" cy="24" r="6"/>',
  camera: '<path d="M5 15h9l4-6h12l4 6h9v24H5z"/><circle cx="24" cy="26" r="7"/>',
  sound: '<path d="M17 36V11l21-4v25"/><circle cx="12" cy="36" r="5"/><circle cx="33" cy="32" r="5"/>',
  settings: '<path d="M6 13h20M36 13h6M6 24h4M20 24h22M6 35h22M38 35h4"/><circle cx="31" cy="13" r="5"/><circle cx="15" cy="24" r="5"/><circle cx="33" cy="35" r="5"/>',
  gate: '<path d="M3 15c8 0 13-3 21-9 8 6 13 9 21 9M10 15v27M38 15v27M10 24h28M19 42V30h10v12"/>',
  jump: '<path d="M5 24C8 6 40 6 43 24c-6-5-9-5-13 0-4-4-8-4-12 0-4-5-7-5-13 0zM24 23v16c0 6 8 6 8 0"/>',
  petal: '<path d="M24 41C8 31 10 12 24 6c14 6 16 25 0 35zM24 41V19"/>',
  gust: '<path d="M5 17h23c9 0 8-11 0-10M5 25h31c9 0 8 12-1 11M5 33h15"/>',
  storm: `${blossom(5)}<circle cx="24" cy="25" r="3" fill="var(--gardenia)" stroke="none"/>`,
  spark: '<path d="M24 5c1 12 6 18 19 19-13 1-18 7-19 19-1-12-6-18-19-19 13-1 18-7 19-19z"/>',
  starfall: '<path d="M31 17l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1zM5 7l11 9M17 5l5 5M5 19l6 4"/>',
  low: '<path d="M24 42V24M24 28C12 28 8 20 9 12c10 0 15 6 15 16zM24 24c0-9 5-14 15-14 1 9-5 14-15 14z"/>',
  medium: '<path d="M24 44V6M24 18c-8 0-11-5-11-10M24 18c8 0 11-5 11-10M24 30c-9 0-13-5-13-11M24 30c9 0 13-5 13-11"/>',
  high: `${blossom(5)}<circle cx="24" cy="25" r="3" fill="var(--persimmon)" stroke="none"/>`,
  chat: '<path d="M6 9h36v24H22l-9 8v-8H6zM15 21v0M24 21v0M33 21v0"/>'
};

// The lucky pouch keeps what is needed less often. It hangs from the top edge of the screen
const POUCH = `<svg class="pouch-art" viewBox="0 0 136 206" aria-hidden="true"><path d="M68 0v52" stroke="#efbe4b" stroke-width="5"/><path d="M43 58c-7-15 3-24 11-16 5-11 23-11 28 0 8-8 18 1 11 16z" fill="#2f4374" stroke="#20305a" stroke-width="3"/><path d="M42 62C6 84 4 142 32 157c20 10 52 10 72 0 28-15 26-73-10-95z" fill="#2f4374"/><path d="M41 73C16 92 15 135 38 147c17 8 43 8 60 0 23-12 22-55-3-74" fill="none" stroke="#c4d2f2" stroke-width="3" stroke-dasharray="10 7" stroke-linecap="round"/><path d="M36 61c20 9 44 9 64 0" stroke="#efbe4b" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M37 62c-15 6-20 17-16 27M99 62c15 6 20 17 16 27" stroke="#efbe4b" stroke-width="5" fill="none" stroke-linecap="round"/><g fill="#d8588e"><circle cx="68" cy="93" r="10"/><circle cx="83" cy="104" r="10"/><circle cx="77" cy="121" r="10"/><circle cx="59" cy="121" r="10"/><circle cx="53" cy="104" r="10"/></g><circle cx="68" cy="108" r="7" fill="#efbe4b"/><path d="M21 90v17M16 107h10l3 24H13zM115 90v17M110 107h10l3 24h-16z" fill="#e2713f" stroke="#e2713f" stroke-width="2"/></svg>`;

export function icon(name) {
  if (name === 'pouch') return POUCH;
  return `<svg class="ic" viewBox="0 0 48 48" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

/** Draws the icon only when it changes: some callers run often. */
export function setIcon(el, name) {
  if (!el || el.dataset.drawn === name) return;
  el.dataset.drawn = name;
  el.innerHTML = icon(name);
}

const LANTERN = '<svg viewBox="0 0 38 50" aria-hidden="true"><path class="lan-cord" d="M19 1v6M19 42v7"/><path class="lan-paper" d="M10 8h18c10 9 10 24 0 33H10C0 32 0 17 10 8z"/><path class="lan-rib" d="M19 9v31M11 10c-4 9-4 20 0 30M27 10c4 9 4 20 0 30"/></svg>';

/** One lantern for each place to find; the found ones are lit. */
export function showLanterns(el, found, total, words) {
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', words);
  el.title = words;
  el.innerHTML = Array.from({ length: total }, (_, i) => `<span class="lan${i < found ? ' lit' : ''}">${LANTERN}</span>`).join('');
}

document.querySelectorAll('[data-icon]').forEach((el) => setIcon(el, el.dataset.icon));
