// ============================================================================
// PROGRESSION — Bloom Level (XP), daily tasks, the "A Garden for Two" quest chain, persistence
// ============================================================================
import { UMBRELLA_COLORS } from './abilities.js';

const KEY = 'hir_garden_game_v1';

export const QUEST_STEPS = [
  { id: 'meet', title: 'Form a party in the realm', hint: 'Press B → Party, enter your name & share a room code', coop: true },
  { id: 'motes', title: 'Gather Blossom Motes', goal: 10, hint: 'Glowing motes drift across the garden paths' },
  { id: 'sprites', title: 'Calm the Snow Sprites', goal: 6, hint: 'Frost patches sit in the east & west meadows' },
  { id: 'reaction', title: 'Trigger a Starlight Combo', hint: 'Combine Petal magic and Royal Lantern light on a sprite', coop: true },
  { id: 'stones', title: 'Awaken the Twin Stones', hint: 'Stand on both glowing rune stones at the same time', coop: true },
  { id: 'lanterns', title: 'Light the Paired Lanterns', goal: 3, hint: 'Each traveler lights one lantern of a pair (E)', coop: true },
  { id: 'crystal', title: 'Glide to a Sky Crystal', hint: 'Jump, press Space again to glide, ride a petal updraft', coop: false },
  { id: 'finale', title: 'Send Sky Lanterns at the Blossom Shrine', hint: 'Both press L near the shrine within a few seconds', coop: true }
];

const DAILY_POOL = [
  { id: 'motes', text: 'Collect 5 Blossom Motes', goal: 5 },
  { id: 'sprites', text: 'Calm 4 Snow Sprites', goal: 4 },
  { id: 'reaction', text: 'Trigger a Firefly Bloom', goal: 1 },
  { id: 'updraft', text: 'Ride a petal updraft', goal: 1 },
  { id: 'lantern', text: 'Release a wish lantern', goal: 1 },
  { id: 'koi', text: 'Feed the koi', goal: 1 },
  { id: 'puzzle', text: 'Solve a co-op puzzle', goal: 1 },
  { id: 'skills', text: 'Use 6 skills', goal: 6 },
  { id: 'marshmallow', text: 'Toast a golden marshmallow on Moon Island', goal: 1 },
  { id: 'campfire', text: 'Light the Moon Island campfire', goal: 1 },
  { id: 'fish', text: 'Catch 2 fish from the fishing deck', goal: 2 },
  { id: 'water', text: 'Water 3 plants in the garden plot', goal: 3 },
  { id: 'cook', text: 'Cook something at the café kitchen', goal: 1 },
  { id: 'yut', text: 'Finish a game of yutnori', goal: 1 },
  { id: 'photo', text: 'Take a garden photo', goal: 1 }
];

export function xpForLevel(level) {
  return 60 + level * 45;
}

function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function pickDailies(dateKey) {
  let h = 0;
  for (const ch of dateKey) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const pool = [...DAILY_POOL];
  const out = [];
  while (out.length < 3) {
    h = (h * 1664525 + 1013904223) >>> 0;
    out.push(pool.splice(h % pool.length, 1)[0]);
  }
  return out.map((d) => ({ ...d, progress: 0, done: false }));
}

function defaults() {
  return {
    playerName: '',
    role: null,
    xp: 0,
    level: 1,
    umbrella: 'sakura',
    quest: { step: 0, count: 0, done: false },
    achieved: {},
    dailies: null,
    motes: { date: todayKey(), ids: [] },
    crystals: [],
    letters: [],
    stats: { sprites: 0, reactions: 0, puzzles: 0, marshmallows: 0 }
  };
}

/**
 * hooks: { onLevelUp(level, unlocks[]), onXp(amount, reason), onDailyDone(task), onAllDailies(), onQuestStep(step, done) }
 */
export function createProgress(hooks = {}) {
  let st = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) st = { ...st, ...JSON.parse(raw) };
    if (!st.achieved) st.achieved = {};
  } catch {
    // fresh start
  }
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
    } catch {
      // storage unavailable — progress lives for this session only
    }
  };

  function ensureDay() {
    const k = todayKey();
    if (!st.dailies || st.dailies.date !== k) {
      st.dailies = { date: k, tasks: pickDailies(k), bonus: false };
    }
    if (st.motes.date !== k) st.motes = { date: k, ids: [] };
  }
  ensureDay();
  save();

  function addXp(amount, reason = '') {
    st.xp += amount;
    hooks.onXp?.(amount, reason);
    while (st.xp >= xpForLevel(st.level)) {
      st.xp -= xpForLevel(st.level);
      st.level += 1;
      const unlocks = UMBRELLA_COLORS.filter((u) => u.level === st.level);
      hooks.onLevelUp?.(st.level, unlocks);
    }
    save();
  }

  function daily(id, amount = 1) {
    ensureDay();
    for (const task of st.dailies.tasks) {
      if (task.id !== id || task.done) continue;
      task.progress = Math.min(task.goal, task.progress + amount);
      if (task.progress >= task.goal) {
        task.done = true;
        addXp(40, 'Daily task');
        hooks.onDailyDone?.(task);
      }
    }
    if (!st.dailies.bonus && st.dailies.tasks.every((x) => x.done)) {
      st.dailies.bonus = true;
      addXp(80, 'All daily tasks');
      hooks.onAllDailies?.();
    }
    save();
  }

  // Quest progress is tallied for every step all the time, so doing things out of order still counts:
  // when the story reaches a step you've already done, it completes straight away.
  function questEvent(id, amount = 1) {
    if (QUEST_STEPS.some((q) => q.id === id)) {
      st.achieved[id] = (st.achieved[id] || 0) + amount;
    }
    advanceQuest();
    save();
  }
  function stepSatisfied(step) {
    return (st.achieved[step.id] || 0) >= (step.goal || 1);
  }
  function advanceQuest() {
    while (!st.quest.done) {
      const step = QUEST_STEPS[st.quest.step];
      if (!step || !stepSatisfied(step)) break;
      st.quest.step += 1;
      addXp(70, `Quest: ${step.title}`);
      if (st.quest.step >= QUEST_STEPS.length) {
        st.quest.done = true;
        addXp(150, 'Blossom Realm');
      }
      hooks.onQuestStep?.(st.quest.step, st.quest.done);
    }
  }

  return {
    get state() {
      return st;
    },
    save,
    ensureDay,
    addXp,
    /** one call per gameplay event: updates daily tasks + quest */
    track(id, amount = 1) {
      daily(id, amount);
      questEvent(id, amount);
    },
    questEvent,
    currentQuest() {
      if (st.quest.done) return { title: 'Blossom Realm — complete ✦', hint: 'Try Hangout games & Guardian Trials!', progress: '' };
      const step = QUEST_STEPS[st.quest.step];
      const have = Math.min(step.goal || 1, st.achieved[step.id] || 0);
      return { ...step, progress: step.goal ? `${have} / ${step.goal}` : '', index: st.quest.step };
    },
    setPlayerName(name) {
      st.playerName = String(name || '').trim().slice(0, 20);
      save();
    },
    setRole(role) {
      st.role = role;
      save();
    },
    setUmbrella(id) {
      st.umbrella = id;
      save();
    },
    markMote(id) {
      ensureDay();
      if (!st.motes.ids.includes(id)) st.motes.ids.push(id);
      save();
    },
    markCrystal(id) {
      if (!st.crystals.includes(id)) st.crystals.push(id);
      save();
    },
    markLetter(id) {
      if (!st.letters.includes(id)) st.letters.push(id);
      save();
    },
    collectedState() {
      ensureDay();
      return { motes: st.motes.ids, crystals: st.crystals, letters: st.letters };
    },
    bumpStat(k) {
      st.stats[k] = (st.stats[k] || 0) + 1;
      save();
    }
  };
}
