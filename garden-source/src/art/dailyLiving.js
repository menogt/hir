import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getWalkableHeight, HERO_SITES, buildingLocalToWorld } from '../../layout.js';

export const GARDEN_CONTENT_VERSION = '2026-12-living-v1';

const STAMPS_KEY = 'hir_garden_daily_stamps_v1';
const MOODS_KEY = 'hir_garden_mood_jar_v1';
const SEEN_NEW_KEY = 'hir_garden_seen_new_v1';

export const NEW_FEATURE_MEMORY_IDS = [
  'memory-11',
  'memory-12',
  'memory-13',
  'memory-14',
  'memory-15',
  'memory-16',
  'memory-17',
  'memory-18',
  'memory-19',
  'memory-20'
];

const thStepSpot = buildingLocalToWorld(1.92, -1.35, HERO_SITES.teaHouse);
const jjDeckSpot = buildingLocalToWorld(-0.92, -0.88, HERO_SITES.jeongja);

export const DAILY_ENVELOPE_SPOTS = [
  { id: 'teahouse-steps', label: 'on the Tea House wooden veranda', x: thStepSpot.x, z: thStepSpot.z },
  { id: 'bridge-crown', label: 'resting along the arched stone bridge', x: 0.0, z: 0.65 },
  { id: 'jeongja-veranda', label: 'on the Jeongja Pavilion wooden deck', x: jjDeckSpot.x, z: jjDeckSpot.z },
  { id: 'west-lantern', label: 'near the west bridge stone lantern', x: -5.4, z: 2.3 },
  { id: 'east-path', label: 'along the right-bank sakura walk', x: 7.4, z: 5.0 },
  { id: 'shrine-edge', label: 'near the Blossom Shrine lotus basin', x: 1.6, z: -13.2 },
  { id: 'entrance-stones', label: 'beside the foreground stepping stones', x: -3.2, z: 14.4 }
];

const DAILY_STAMPS = [
  { icon: '🌸', name: 'Sakura Petal', color: '#f2a4be' },
  { icon: '❄️', name: 'Winter Crystal', color: '#9cc8f0' },
  { icon: '🏮', name: 'Warm Lantern', color: '#f2c179' },
  { icon: '🦋', name: 'Garden Wing', color: '#c4a8e8' },
  { icon: '🍵', name: 'Tea Leaf', color: '#8ab886' },
  { icon: '🌙', name: 'Quiet Crescent', color: '#d8c28c' },
  { icon: '🌷', name: 'Little Tulip', color: '#eb9eb2' }
];

const SPECIAL_DATE_LETTERS = {
  '12-24': {
    title: 'Christmas Eve in the Garden',
    body: 'The fairy lights under the Tea House eaves are glowing a little brighter tonight. Hope your evening is warm, cozy, and full of gentle smiles.'
  },
  '12-25': {
    title: 'A Quiet Christmas Wish',
    body: 'Merry Christmas. Even with snow drifting across the cherry blossoms, this little garden always stays warm whenever you step inside.'
  },
  '12-31': {
    title: 'Last Evening of the Year',
    body: 'Here is to every small laugh, ordinary afternoon, and unexpected memory this year tucked away. Release a wish lantern before midnight if you feel like it.'
  },
  '01-01': {
    title: 'First Morning of a New Year',
    body: 'Happy New Year. Wishing you peaceful days, gentle mornings, and plenty of new little moments worth keeping.'
  },
  '02-14': {
    title: 'A Little Pink Envelope',
    body: 'No big speeches — just a quiet reminder that the small memories collected along this path still bring a genuine smile.'
  },
  '10-15': {
    title: 'Birthday Lanterns Lit',
    body: 'Happy Birthday! The little cupcake candle along the path is waiting whenever you want to make a wish.'
  }
};

const DAILY_LETTERS = [
  { title: 'A Quiet Check-In', body: 'Hope today is being kind to you. If your shoulders are tense, drop them for a second and take one slow breath.' },
  { title: 'Tea House Note', body: 'The hanji sliding doors are glowing warmly today. Imagine a cup of hot tea waiting on the wooden veranda.' },
  { title: 'Under the Sakura', body: 'Even when days start looking similar, tiny details change — the koi swim a new loop, and the clouds drift a little differently.' },
  { title: 'Little Reminder', body: 'Remember to drink some water and give your eyes a short break from screens today.' },
  { title: 'From the Arched Bridge', body: 'Pause halfway across the bridge and toss some crumbs to the koi below — they always gather right away.' },
  { title: 'Warm Lantern Glow', body: 'Not every day has to be productive or extraordinary. Quiet, slow days count just as much.' },
  { title: 'A Tiny Compliment', body: 'You have a rare way of noticing small things other people walk right past — it makes ordinary days nicer.' },
  { title: 'Beside the Jeongja', body: 'If lectures, assignments, or errands feel loud today, this quiet corner has zero deadlines.' },
  { title: 'Drifting Snow & Blossoms', body: 'Cold air outside, warm lanterns inside — a nice balance for whatever kind of day today turns out to be.' },
  { title: 'From the Shy Spirit', body: 'The little spirit by the pavilion insists it was NOT waiting for you to visit today. (It definitely was.)' },
  { title: 'Song in the Breeze', body: 'The organ along the trail has three new little melodies waiting if you feel like playing a few gentle notes.' },
  { title: 'Sky Watch', body: 'Try pressing V to shift from clear blue sky to golden afternoon or starry twilight — the pond reflection transforms completely.' },
  { title: 'Small Victories', body: 'Getting through a tiring day quietly is still something to be proud of. Be gentle with yourself tonight.' },
  { title: 'A Cozy Change of Style', body: 'You can open the Style button anytime to switch outfits or headbands while strolling through the garden.' },
  { title: 'Paper Crane Wish', body: 'If something has been sitting on your mind, release a sky lantern with L and let it float upward for a minute.' },
  { title: 'Halfway Through the Week', body: 'Take things one step at a time today. Even the winding gravel path only asks for one stepping stone at a time.' },
  { title: 'Soft Afternoon Light', body: 'The cherry blossoms catch the blue sky especially well today. Feel free to snap a postcard anytime.' },
  { title: 'Evening Calm', body: 'Whenever you finish what you needed to do today, let yourself actually rest without guilt.' },
  { title: 'Keepsake Note', body: 'Some of the best memories are the ones nobody planned — just a random laugh or an unexpected message.' },
  { title: 'Pond Reflections', body: 'Watch the water under the stone arch for ten seconds. Sometimes just slowing down resets the whole afternoon.' },
  { title: 'Little Encouragement', body: 'Whatever is on your plate this week, you have already handled tougher days than you give yourself credit for.' },
  { title: 'Winter Blossoms', body: 'Snowflakes and cherry petals aren’t supposed to meet in real life, which is why they’re nice to keep together here.' },
  { title: 'Quiet Gratitude', body: 'Thank you for stopping by the garden again today — it’s always nicer when someone is walking its paths.' },
  { title: 'Starlight Ahead', body: 'Even when a day feels grey or repetitive, small bright things are usually closer than they seem.' }
];

export const MOOD_OPTIONS = [
  {
    id: 'happy',
    icon: '✨',
    label: 'Bright & Happy',
    response: 'So glad today feels bright! The garden lanterns gave an extra sparkle and the koi are swimming faster to celebrate.',
    chime: [523.25, 659.25, 783.99, 1046.5],
    lightBoost: 1.15
  },
  {
    id: 'calm',
    icon: '🌿',
    label: 'Calm & Cozy',
    response: 'A peaceful kind of day is honestly the best kind. Stay as long as you like under the sakura breeze.',
    chime: [392.0, 493.88, 587.33],
    lightBoost: 1.0
  },
  {
    id: 'tired',
    icon: '☁️',
    label: 'A Little Tired',
    response: 'You did enough for today. The lanterns are glowing extra warm and soft — take a slow breath and let your mind rest.',
    chime: [329.63, 392.0, 493.88],
    lightBoost: 1.32
  },
  {
    id: 'heavy',
    icon: '🌧️',
    label: 'Heavy / Overwhelmed',
    response: 'I’m sorry today felt heavy. You don’t have to carry everything at once — sit by the glowing pond, play a quiet note, or send a wish lantern up.',
    chime: [293.66, 392.0, 440.0, 523.25],
    lightBoost: 1.42
  }
];

export function getTodayKey(now = new Date()) {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/**
 * Picks real local time-of-day sky mood index:
 *  0 = Clear Albion Blue Sky (06:00-15:59)
 *  1 = Golden Afternoon      (16:00-18:59)
 *  2 = Starry Twilight       (19:00-05:59)
 */
export function getRealTimeMoodIndex(now = new Date()) {
  const h = now.getHours();
  if (h >= 6 && h < 16) return 0;
  if (h >= 16 && h < 19) return 1;
  return 2;
}

export function getDailySurpriseData(now = new Date()) {
  const dateKey = getTodayKey(now);
  const mmdd = dateKey.slice(5);
  const seed = hashStr(dateKey);
  const spot = DAILY_ENVELOPE_SPOTS[seed % DAILY_ENVELOPE_SPOTS.length];
  const stamp = DAILY_STAMPS[seed % DAILY_STAMPS.length];
  const letter = SPECIAL_DATE_LETTERS[mmdd] || DAILY_LETTERS[seed % DAILY_LETTERS.length];
  const visitorIdx = seed % 4;
  const catSpot = buildingLocalToWorld(1.92, 1.38, HERO_SITES.teaHouse);
  const craneSpot = buildingLocalToWorld(-0.82, 0.92, HERO_SITES.jeongja);
  const visitors = [
    {
      id: 'cat',
      name: 'Sleepy Calico Cat',
      note: 'A warm calico cat curled up on the Tea House wooden veranda, purring softly in the winter sun.',
      x: catSpot.x,
      z: catSpot.z
    },
    {
      id: 'snowman',
      name: 'Tiny Garden Snowman',
      note: 'Someone built a miniature snowman with a blush scarf right beside the left meadow trail.',
      x: -10.6,
      z: 3.4
    },
    {
      id: 'crane',
      name: 'Golden Origami Crane',
      note: 'A freshly folded golden paper crane rests gently on the Jeongja pavilion wooden deck.',
      x: craneSpot.x,
      z: craneSpot.z
    },
    {
      id: 'fox',
      name: 'Little Lantern Fox',
      note: 'A sleepy cream-and-peach little fox tucked itself near the blossoms to watch the snow drift.',
      x: 4.9,
      z: -15.2
    }
  ];
  return {
    dateKey,
    dateNice: now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }),
    spot,
    stamp,
    letter,
    visitor: visitors[visitorIdx]
  };
}

// Persistent Daily Keepsake Stamp Book (localStorage)
export function loadDailyStamps() {
  try {
    const raw = localStorage.getItem(STAMPS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function collectTodayStamp(dailyData) {
  const stamps = loadDailyStamps();
  const exists = stamps.some((s) => s.dateKey === dailyData.dateKey);
  if (!exists) {
    stamps.unshift({
      dateKey: dailyData.dateKey,
      dateNice: dailyData.dateNice,
      icon: dailyData.stamp.icon,
      name: dailyData.stamp.name,
      title: dailyData.letter.title
    });
    try {
      localStorage.setItem(STAMPS_KEY, JSON.stringify(stamps.slice(0, 60)));
    } catch {}
  }
  return { stamps, isNew: !exists };
}

export function isTodayEnvelopeCollected(dateKey) {
  return loadDailyStamps().some((s) => s.dateKey === dateKey);
}

// Persistent Mood Jar History (localStorage)
export function loadMoodHistory() {
  try {
    const raw = localStorage.getItem(MOODS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveMoodEntry(moodOption, note = '') {
  const history = loadMoodHistory();
  const entry = {
    dateKey: getTodayKey(),
    dateNice: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    moodId: moodOption.id,
    icon: moodOption.icon,
    label: moodOption.label,
    note: note.trim().slice(0, 180)
  };
  const filtered = history.filter((e) => e.dateKey !== entry.dateKey);
  filtered.unshift(entry);
  try {
    localStorage.setItem(MOODS_KEY, JSON.stringify(filtered.slice(0, 30)));
  } catch {}
  return filtered;
}

// "New Since Last Visit" tracker
export function loadSeenNewIds() {
  try {
    const raw = localStorage.getItem(SEEN_NEW_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

export function markNewIdSeen(id) {
  const set = loadSeenNewIds();
  if (!set.has(id)) {
    set.add(id);
    try {
      localStorage.setItem(SEEN_NEW_KEY, JSON.stringify([...set]));
    } catch {}
  }
  return set;
}

// Helper to merge vertex-colored micro-parts into 1 draw call
function mergeColoredParts(specs) {
  const geos = [];
  const c = new T.Color();
  for (const { geo, color } of specs) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    geo.dispose();
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    c.set(color);
    const count = g.attributes.position.count;
    const cols = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new T.BufferAttribute(cols, 3));
    geos.push(g);
  }
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  return merged;
}

/**
 * Builds the 3D Daily Hidden Envelope (1 draw call on Layer 1) at today's spot!
 */
export function buildDailyEnvelopeMesh(scene, dailyData) {
  const { x, z } = dailyData.spot;
  const baseY = getWalkableHeight(x, z) + 0.56;

  const body = new T.BoxGeometry(0.36, 0.24, 0.036);
  const flap = new T.ConeGeometry(0.18, 0.14, 3);
  flap.rotateZ(Math.PI);
  flap.scale(1.35, 1.0, 0.28);
  flap.translate(0, 0.055, 0.018);

  const seal = new T.CylinderGeometry(0.042, 0.042, 0.024, 10);
  seal.rotateX(Math.PI / 2);
  seal.translate(0, -0.01, 0.025);

  const ribbonH = new T.BoxGeometry(0.37, 0.032, 0.042);
  const ribbonV = new T.BoxGeometry(0.032, 0.25, 0.042);

  const geo = mergeColoredParts([
    { geo: body, color: '#fff2f6' },
    { geo: flap, color: '#f9d5e2' },
    { geo: ribbonH, color: '#f0c678' },
    { geo: ribbonV, color: '#f0c678' },
    { geo: seal, color: '#e26f94' }
  ]);

  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    emissive: new T.Color('#ffd394'),
    emissiveIntensity: 0.42,
    roughness: 0.42
  });

  const mesh = new T.Mesh(geo, mat);
  mesh.position.set(x, baseY, z);
  mesh.castShadow = true;
  mesh.layers.set(1);
  scene.add(mesh);

  return {
    mesh,
    x,
    z,
    baseY,
    collected: isTodayEnvelopeCollected(dailyData.dateKey),
    update(t, reduced) {
      if (!reduced) {
        mesh.position.y = baseY + Math.sin(t * 2.4) * 0.09;
        mesh.rotation.y = t * 0.95;
        mesh.rotation.z = Math.sin(t * 1.7) * 0.08;
      }
      mat.emissiveIntensity = this.collected ? 0.16 : 0.42 + Math.sin(t * 3.2) * 0.14;
    }
  };
}

/**
 * Builds today's rotating Albion-style 3D Daily Garden Visitor (1 single vertex-colored mesh on Layer 1!).
 */
export function buildDailyVisitorMesh(scene, dailyData) {
  const { visitor } = dailyData;
  const { x, z } = visitor;
  const baseY = getWalkableHeight(x, z);
  const parts = [];

  if (visitor.id === 'cat') {
    // Sleepy curled calico cat
    const body = new T.SphereGeometry(0.24, 12, 10);
    body.scale(1.25, 0.72, 1.0);
    body.translate(0, 0.16, 0);
    parts.push({ geo: body, color: '#fbf4ea' });

    const patch = new T.SphereGeometry(0.14, 10, 8);
    patch.scale(1.1, 0.75, 0.95);
    patch.translate(-0.08, 0.22, -0.04);
    parts.push({ geo: patch, color: '#d8844c' });

    const head = new T.SphereGeometry(0.145, 12, 10);
    head.translate(0.20, 0.24, 0.08);
    parts.push({ geo: head, color: '#fbf4ea' });

    for (const s of [-1, 1]) {
      const ear = new T.ConeGeometry(0.052, 0.10, 4);
      ear.translate(0.21 + s * 0.06, 0.37, 0.07 + s * 0.03);
      parts.push({ geo: ear, color: s > 0 ? '#433330' : '#d8844c' });
    }
    const tail = new T.TorusGeometry(0.16, 0.042, 6, 12, Math.PI * 1.15);
    tail.rotateX(Math.PI / 2);
    tail.translate(-0.04, 0.08, 0.04);
    parts.push({ geo: tail, color: '#433330' });
  } else if (visitor.id === 'snowman') {
    // Tiny cozy winter snowman with blush scarf & carrot nose
    const bot = new T.SphereGeometry(0.26, 12, 10);
    bot.translate(0, 0.22, 0);
    parts.push({ geo: bot, color: '#f5f9ff' });

    const mid = new T.SphereGeometry(0.19, 12, 10);
    mid.translate(0, 0.54, 0);
    parts.push({ geo: mid, color: '#f8fbff' });

    const head = new T.SphereGeometry(0.135, 12, 10);
    head.translate(0, 0.80, 0);
    parts.push({ geo: head, color: '#ffffff' });

    const scarf = new T.TorusGeometry(0.125, 0.038, 7, 14);
    scarf.rotateX(Math.PI / 2);
    scarf.translate(0, 0.68, 0);
    parts.push({ geo: scarf, color: '#ee9cb8' });

    const nose = new T.ConeGeometry(0.025, 0.11, 6);
    nose.rotateX(Math.PI / 2);
    nose.translate(0, 0.80, 0.16);
    parts.push({ geo: nose, color: '#ee8844' });

    for (const sx of [-0.045, 0.045]) {
      const eye = new T.SphereGeometry(0.016, 6, 5);
      eye.translate(sx, 0.83, 0.125);
      parts.push({ geo: eye, color: '#26222c' });
    }
    const hatBrim = new T.CylinderGeometry(0.15, 0.15, 0.025, 10);
    hatBrim.translate(0, 0.91, 0);
    parts.push({ geo: hatBrim, color: '#3b3546' });
    const hatTop = new T.CylinderGeometry(0.095, 0.105, 0.15, 10);
    hatTop.translate(0, 0.99, 0);
    parts.push({ geo: hatTop, color: '#3b3546' });
  } else if (visitor.id === 'crane') {
    // Golden origami paper crane
    const body = new T.OctahedronGeometry(0.16, 0);
    body.scale(0.85, 0.65, 1.45);
    body.translate(0, 0.16, 0);
    parts.push({ geo: body, color: '#f5d48a' });

    for (const s of [-1, 1]) {
      const wing = new T.ConeGeometry(0.16, 0.36, 3);
      wing.rotateZ(s * -1.18);
      wing.scale(1.0, 1.0, 0.18);
      wing.translate(s * 0.22, 0.26, 0);
      parts.push({ geo: wing, color: '#fae4ac' });
    }
    const neck = new T.CylinderGeometry(0.025, 0.042, 0.24, 5);
    neck.rotateX(0.32);
    neck.translate(0, 0.29, 0.14);
    parts.push({ geo: neck, color: '#efd082' });

    const beak = new T.ConeGeometry(0.026, 0.11, 4);
    beak.rotateX(Math.PI * 0.62);
    beak.translate(0, 0.39, 0.21);
    parts.push({ geo: beak, color: '#e6b862' });
  } else {
    // Sleepy little cream-and-peach lantern fox
    const body = new T.SphereGeometry(0.24, 12, 10);
    body.scale(1.2, 0.72, 1.0);
    body.translate(0, 0.16, 0);
    parts.push({ geo: body, color: '#efb48a' });

    const head = new T.SphereGeometry(0.145, 12, 10);
    head.translate(0.19, 0.25, 0.08);
    parts.push({ geo: head, color: '#f5c29c' });

    const snout = new T.ConeGeometry(0.055, 0.12, 6);
    snout.rotateZ(-Math.PI / 2);
    snout.translate(0.33, 0.23, 0.09);
    parts.push({ geo: snout, color: '#fff4ea' });

    for (const s of [-1, 1]) {
      const ear = new T.ConeGeometry(0.055, 0.14, 4);
      ear.translate(0.19 + s * 0.06, 0.40, 0.07 + s * 0.03);
      parts.push({ geo: ear, color: '#d68258' });
    }
    const tail = new T.SphereGeometry(0.13, 10, 8);
    tail.scale(1.55, 0.72, 0.88);
    tail.translate(-0.20, 0.14, 0.08);
    parts.push({ geo: tail, color: '#fff5ec' });
  }

  const geo = mergeColoredParts(parts);
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.04
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.position.set(x, baseY + 0.02, z);
  mesh.rotation.y = 0.55;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.layers.set(1);
  scene.add(mesh);

  return {
    mesh,
    visitor,
    x,
    z,
    update(t, reduced) {
      if (!reduced) {
        mesh.scale.y = 1.0 + Math.sin(t * 2.2) * 0.025;
      }
    }
  };
}
