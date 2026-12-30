'use strict';

/* =========================================================
   Habits: a strict 66-day habit tracker.
   Each habit is due on its scheduled days and gets its own
   66-day window from the day it was added. A day you miss
   stays missed; nothing resets, it only lowers that habit's
   completion %. Finish a window at 90%+ and the habit is Built.
   Gym opens a workout log for that day's session of the program.
   All data lives in localStorage on this device.
   ========================================================= */

const STORAGE_KEY = 'habits.v1';
const ROUND_DAYS = 66;
const BUILT_PCT = 90;            // a window finished at this % or better marks the habit Built
const DEFAULT_NAME = 'Dominic'; // shown in the greeting; change it anytime under Edit

const GROUPS = [
  { id: 'morning', label: 'Morning' },
  { id: 'midday', label: 'Midday' },
  { id: 'night', label: 'Night' },
];
const GROUP_IDS = GROUPS.map((g) => g.id);

// Weekdays as Date.getDay() numbers: 0 = Sunday … 6 = Saturday. Shown Monday first.
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const GYM_DAYS = [1, 2, 4, 5]; // Mon, Tue, Thu, Fri

const STARTING_HABITS = [
  ['Contacts in + brush teeth + retainer', 'morning', 5],
  ['Weigh in', 'morning', null, { kind: 'weight' }],
  ['Creatine', 'morning', null],
  ['Stretch', 'morning', 10],
  ['Read', 'morning', 20],
  ['Gym', 'midday', 60, { scheduleDays: GYM_DAYS, makeup: true, workout: true }],
  ['Contacts out + brush teeth + retainer', 'night', 5],
];

/* Gym program: [weekday, session name, blocks]. Each block is done on its own (straight sets);
   a block of two is a superset. Each exercise: [name, sets, lowest, highest, options].
   Options: lower (lower body), unit ('leg' = per leg, 'sec' = seconds), rest (seconds, fixed),
   alts (saved swaps for when the equipment's taken). */
const LOWER = { lower: true };
const MAIN_REST = 150; // 2:30 for the big lifts
const CUFF = [['Cable internal rotation', 2, 12, 15], ['Cable external rotation', 2, 12, 15]];
const STARTING_PROGRAM = [
  [1, 'Upper A', [
    CUFF,
    [['Bench press', 3, 6, 8, { rest: MAIN_REST, alts: ['Dumbbell bench press'] }]],
    [['Lat pulldown', 3, 8, 10, { alts: ['Pull-ups'] }]],
    [['Incline dumbbell press', 3, 8, 12]],
    [['Seated cable row', 3, 8, 12, { alts: ['Dumbbell row'] }]],
    [['Dumbbell shoulder press', 3, 8, 12], ['Lateral raises', 3, 12, 15]],
    [['Cable curls', 3, 10, 12], ['Tricep pushdowns', 3, 10, 12]],
  ]],
  [2, 'Lower A', [
    [['Back squat', 3, 6, 8, { lower: true, rest: MAIN_REST, alts: ['Leg press', 'Goblet squat'] }]],
    [['Romanian deadlift', 3, 8, 10, LOWER]],
    [['Hanging leg raises', 3, 10, 15]],
    [['Walking lunges', 3, 10, 10, { lower: true, unit: 'leg' }], ['Seated leg curl', 3, 10, 12, LOWER]],
    [['Leg extensions', 3, 12, 15, LOWER]],
    [['Standing calf raises', 3, 12, 15, LOWER]],
  ]],
  [4, 'Upper B', [
    CUFF,
    [['Overhead press', 3, 6, 8, { rest: MAIN_REST, alts: ['Dumbbell shoulder press'] }]],
    [['Chest-supported row', 3, 8, 10]],
    [['Machine chest press', 3, 8, 12]],
    [['Pull-ups', 3, 6, 10]],
    [['Cable flys', 3, 12, 15], ['Face pulls', 3, 12, 15]],
    [['Incline dumbbell curls', 3, 10, 12], ['Overhead tricep extensions', 3, 10, 12]],
  ]],
  [5, 'Lower B', [
    [['Trap bar deadlift', 3, 5, 5, { lower: true, rest: MAIN_REST }]],
    [['Leg press', 3, 10, 12, LOWER]],
    [['Bulgarian split squats', 3, 8, 10, { lower: true, unit: 'leg' }]],
    [['Lying leg curl', 3, 10, 12, LOWER]],
    [['Seated calf raises', 3, 12, 15, LOWER], ['Cable crunches', 3, 12, 15]],
    [['Plank', 3, 45, 45, { unit: 'sec' }]],
  ]],
];
const UNITS = ['reps', 'leg', 'sec'];         // reps, reps per leg, seconds
const REST_CHOICES = [60, 90, 120, 150, 180]; // seconds, for a fixed rest
const REST_STRAIGHT = 90; // automatic rest after a straight set…
const REST_SUPERSET = 60; // …and after a round of a superset
const PROTEIN_TARGET = 150;    // grams a day, until changed in Edit
const PROTEIN_MIN = 10;
const PROTEIN_MAX = 500;
const PROTEIN_ADD_MAX = 300;   // the most one custom add takes
const PROTEIN_ADDS = [20, 30, 45];
const MAIN_LIFTS = [['Bench press', 'Bench'], ['Back squat', 'Squat'], ['Overhead press', 'OHP'], ['Trap bar deadlift', 'Deadlift']];

const ICONS = {
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  play: '<svg class="play" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 14l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 10l6 6 6-6"/></svg>',
  morning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v2M5.6 7.6l1.4 1.4M18.4 7.6L17 9M3 15h2M19 15h2M7 15a5 5 0 0 1 10 0M3 19h18"/></svg>',
  midday: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  night: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
  today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16.5 9.5"/></svg>',
  progress: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4v16h16"/><path d="M7.5 14.5l3.5-4 3 2.5 5-6"/></svg>',
  gym: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/></svg>',
};

/* ---------- Small helpers ---------- */

const $ = (sel) => document.querySelector(sel);

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** The day ends at 5am, not midnight: until then, a late night still counts for the day before. */
const DAY_ENDS_AT = 5;

/** A moment as the day it counts for: its date, or the date before when it's before 5am. */
function appDate(time = Date.now()) {
  const d = new Date(time);
  if (d.getHours() < DAY_ENDS_AT) d.setDate(d.getDate() - 1);
  return d;
}

/** A date as YYYY-MM-DD (these strings sort in date order). With no argument: today, as the
    app counts days (so at 1am it's still yesterday). */
function dayKey(d = appDate()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const isDayKey = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

function keyToDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12); // noon avoids daylight-saving edge cases
}

/** The day key `delta` days before/after `key`. */
function shiftDay(key, delta) {
  const date = keyToDate(key);
  date.setDate(date.getDate() + delta);
  return dayKey(date);
}

/** Whole days from day key a to day key b. */
function daysBetween(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

const fmtShort = (key) => keyToDate(key).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

const weekday = (key) => keyToDate(key).getDay();

/** Monday of the week that `key` falls in (weeks run Monday–Sunday). */
const weekOf = (key) => shiftDay(key, weekday(key) === 0 ? -6 : 1 - weekday(key));

function daysText(days) {
  const set = new Set(days);
  if (set.size === 7) return 'Every day';
  if (set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d))) return 'Weekdays';
  if (set.size === 2 && set.has(0) && set.has(6)) return 'Weekends';
  return WEEK_ORDER.filter((d) => set.has(d)).map((d) => WEEKDAYS[d]).join(' ');
}

/** Build a DOM element. Children may be strings, nodes, or falsy (skipped). */
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value == null) continue;
    if (key === 'class') node.className = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children) {
    if (child == null || child === false) continue;
    node.append(child);
  }
  return node;
}

function icon(name) {
  const tpl = document.createElement('template');
  tpl.innerHTML = ICONS[name]; // constant markup from ICONS, never user text
  const svg = tpl.content.firstElementChild;
  svg.setAttribute('aria-hidden', 'true');
  return svg;
}

function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

function formatMinutes(min) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Minutes until today locks: 5am after it. */
function minutesLeftToday() {
  const end = keyToDate(shiftDay(dayKey(), 1));
  end.setHours(DAY_ENDS_AT, 0, 0, 0);
  return Math.max(1, Math.ceil((end - Date.now()) / 60_000));
}


/* ---------- Time of day ---------- */

/** morning 05:00–11:59, midday 12:00–17:59, night 18:00–04:59. Matches the group ids. */
function partOfDay(d = new Date()) {
  const h = d.getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 18) return 'midday';
  return 'night';
}

const STATUS_BAR = { morning: '#ffd8b0', midday: '#fff0c9', night: '#242949' };
let themePart = null; // part of the day the screen was last drawn for

/** Color theme: the part of the day, or night all day when night mode is on. */
function applyTheme() {
  themePart = partOfDay();
  const theme = state.nightMode ? 'night' : themePart;
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').setAttribute('content', STATUS_BAR[theme]);
  const btn = $('#nightToggle');
  btn.setAttribute('aria-pressed', String(state.nightMode));
  btn.classList.toggle('is-active', state.nightMode);
}

function greeting() {
  const h = new Date().getHours();
  const name = state.name;
  if (h < 5) return name ? `Still up, ${name}?` : 'Still up?';
  const hello = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  return name ? `${hello}, ${name}` : hello;
}

/* ---------- Data ---------- */

/**
 * A habit:
 *   kind      'check' (tap to check off, or a mission if it has minutes) or 'weight' (weigh-in)
 *   added     day it was created
 *   start     first day of its current 66-day window; null once that window has ended
 *   schedule  [{ from, days }]: weekdays it's due, each entry applying from its day on,
 *             so changing the days never rewrites the past
 *   makeup    true: a missed session can be made up on that week's Saturday or Sunday (Gym)
 *   days      days it was checked off
 *   makeups   { missedDay: dayMadeUp }
 *   results   finished 66-day windows: { start, end, done, scheduled, pct, built }
 *   timer     running mission { start, end, day, makeupFor? } or null
 *   workout   true: tapping it opens the Gym workout log (one habit at most)
 */
function makeHabit(name, group, minutes, added = dayKey(), { kind = 'check', scheduleDays = EVERY_DAY, makeup = false, workout = false } = {}) {
  return {
    id: uid(),
    name,
    group,
    minutes: kind === 'weight' ? null : minutes || null,
    kind,
    added,
    start: added,
    schedule: [{ from: added, days: [...scheduleDays] }],
    makeup,
    days: [],
    makeups: {},
    results: [],
    timer: null,
    workout,
  };
}

/* Gym program: sessions (each on a weekday) made of blocks. A block of one is straight sets;
   a block of two is a superset.
   An exercise: { id, name, sets, min, max, unit: 'reps' | 'leg' | 'sec', rest, lower, alts }.
   rest: seconds, or null for automatic (1:30 after a straight set, 1:00 in a superset).
   lower: suggests +5–10 lb instead of +5 at the top of the range.
   alts: saved swaps, picked on the workout screen when the equipment's taken. */
function makeExercise(name, sets = 3, min = 8, max = 12, { unit = 'reps', lower = false, rest = null, alts = [] } = {}) {
  return { id: uid(), name, sets, min, max, unit, rest, lower, alts: [...alts] };
}

/** Rest after a set of `x` in `block`: its fixed rest, or the automatic one. */
const restFor = (x, block) => x.rest || (block.length > 1 ? REST_SUPERSET : REST_STRAIGHT);

/** Names compared loosely: case and extra spaces don't matter. */
function norm(name) {
  return String(name).trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Saved swaps: trimmed, no repeats, never the exercise itself. */
function cleanAlts(list, name) {
  const seen = new Set([norm(name)]);
  const out = [];
  for (const a of Array.isArray(list) ? list : []) {
    if (typeof a !== 'string') continue;
    const alt = a.trim().replace(/\s+/g, ' ').slice(0, 60);
    if (!alt || seen.has(norm(alt))) continue;
    seen.add(norm(alt));
    out.push(alt);
  }
  return out.slice(0, 8);
}

/* v6 → v7: put a saved program into the busy-gym layout. Exercises that stay keep their id and
   their sets/reps (so logged history lines up); new ones are added; EZ-bar curls give way to Cable
   curls (their logs stay). Anything you added yourself stays, as straight sets at the end. Rest
   becomes automatic, except the four big lifts (2:30) and any rest you'd changed yourself. */
function relayoutProgram(saved) {
  const layout = makeProgram();
  const oldDefault = (x) => !Number.isFinite(x.rest) || x.rest === 60
    || (x.rest === 150 && ['back squat', 'trap bar deadlift'].includes(norm(x.name)));
  const restNow = (x, fresh) => (oldDefault(x) ? (fresh ? fresh.rest : null) : x.rest);
  return saved.map((s) => {
    if (!s || typeof s !== 'object' || !Array.isArray(s.blocks)) return s;
    const old = s.blocks.flat().filter((x) => x && typeof x.name === 'string');
    const target = layout.find((t) => norm(t.name) === norm(s.name));
    if (!target) return { ...s, blocks: old.map((x) => [{ ...x, rest: restNow(x, null), alts: cleanAlts(x.alts, x.name) }]) };
    const byName = new Map(old.map((x) => [norm(x.name), x]));
    const used = new Set();
    const blocks = target.blocks.map((b) => b.map((fresh) => {
      const kept = byName.get(norm(fresh.name));
      if (!kept) return fresh;
      used.add(kept);
      return { ...kept, rest: restNow(kept, fresh), alts: cleanAlts([...(kept.alts || []), ...fresh.alts], kept.name) };
    }));
    for (const x of old) {
      if (used.has(x) || norm(x.name) === 'ez-bar curls') continue;
      blocks.push([{ ...x, rest: restNow(x, null), alts: cleanAlts(x.alts, x.name) }]);
    }
    return { ...s, blocks };
  });
}

function makeProgram() {
  return STARTING_PROGRAM.map(([weekday, name, blocks]) => ({
    id: uid(),
    weekday,
    name,
    blocks: blocks.map((b) => b.map(([n, sets, min, max, opts]) => makeExercise(n, sets, min, max, opts))),
  }));
}

/* ---------- Saved data versions ----------
   DATA_VERSION is the shape of what's saved under STORAGE_KEY. Whenever that shape changes:
   1. bump DATA_VERSION,
   2. add a step to MIGRATIONS that turns the previous version into the new one,
   3. update clean() to the new shape.
   Before migrating, the old data is copied to `habits.v1.backup-v<old version>`, so progress
   can always be recovered. Never rename STORAGE_KEY: that would strand the saved data. */
const DATA_VERSION = 8;

const MIGRATIONS = {
  // v7 → v8: daily protein counter (150 g target, nothing logged yet). Nothing existing changes.
  7: (d) => ({ ...d, protein: { target: PROTEIN_TARGET, days: {} } }),
  // v6 → v7: busy-gym program (straight sets by default, fewer supersets), automatic rest times,
  // and saved swaps. Logged workouts aren't touched.
  6: (d) => ({ ...d, program: Array.isArray(d.program) ? relayoutProgram(d.program) : makeProgram() }),
  // v5 → v6: workout logging. The Gym habit opens the workout log; the 4-day program is added
  // and workouts start empty. Nothing existing changes.
  5: (d) => {
    const habits = (Array.isArray(d.habits) ? d.habits : []).map((h) => (h && typeof h === 'object' ? { ...h } : h));
    const named = habits.filter((h) => h && typeof h.name === 'string' && /\bgym\b/i.test(h.name));
    const gym = named.find((h) => h.makeup === true) || named[0];
    if (gym) gym.workout = true;
    return { ...d, habits, program: makeProgram(), workouts: {} };
  },
  // v4 → v5: scheduled days, a 66-day window per habit (replacing the shared round),
  // Gym on Mon/Tue/Thu/Fri with weekend makeups, a daily Weigh in, and saved weights.
  // Every check-off is kept; each habit's window starts on the day it was added.
  4: (d) => {
    const today = dayKey();
    const habits = (Array.isArray(d.habits) ? d.habits : [])
      .filter((h) => h && typeof h.name === 'string')
      .map((h) => {
        const added = isDayKey(h.added) ? h.added : today;
        return { ...h, kind: 'check', added, start: added, schedule: [{ from: added, days: [...EVERY_DAY] }], makeup: false, makeups: {}, results: [] };
      });

    // Gym: Mon, Tue, Thu, Fri as a 60-minute mission. If there's no Gym habit yet, add one.
    let gym = habits.find((h) => /\bgym\b/i.test(h.name));
    if (!gym) {
      gym = makeHabit('Gym', 'midday', 60, today);
      habits.push(gym);
    }
    gym.minutes = 60;
    gym.makeup = true;
    gym.schedule = [{ from: gym.added, days: [...GYM_DAYS] }];

    // Weigh in: right after "Contacts in + brush teeth + retainer" in Morning.
    const existing = habits.find((h) => /^weigh[\s-]?in\b/i.test(h.name));
    if (existing) {
      existing.kind = 'weight';
      existing.minutes = null;
    } else {
      const weigh = makeHabit('Weigh in', 'morning', null, today, { kind: 'weight' });
      const contacts = habits.findIndex((h) => h.group === 'morning' && /^contacts in\b/i.test(h.name));
      const firstMorning = habits.findIndex((h) => h.group === 'morning');
      habits.splice(contacts >= 0 ? contacts + 1 : Math.max(0, firstMorning), 0, weigh);
    }

    const { round, rounds, resultToShow, ...rest } = d;
    return { ...rest, habits, weights: {}, resultsToShow: [], oldRounds: Array.isArray(rounds) ? rounds : [] };
  },
  // v3 → v4: phone timer setting (off until the "Habit Timer" shortcut is set up).
  3: (d) => ({ ...d, phoneTimer: false }),
  // v2 → v3: night mode setting (off, so the theme keeps following the time of day).
  2: (d) => ({ ...d, nightMode: false }),
  // v1 → v2: the shared 66-day round. The round starts on the first day anything was checked,
  // so every day already recorded still counts.
  1: (d) => {
    const habits = Array.isArray(d.habits) ? d.habits : [];
    const recorded = habits.flatMap((h) => cleanDays(h && h.days)).sort();
    const start = recorded[0] && recorded[0] <= dayKey() ? recorded[0] : dayKey();
    return {
      ...d,
      round: { start },
      habits: habits.map((h) => ({ ...h, added: isDayKey(h && h.added) ? h.added : start })),
      removed: [],
      rounds: [],
      resultToShow: null,
    };
  },
};

const savedVersion = (data) => (Number.isInteger(data.version) && data.version > 0 ? data.version : 1);

function migrate(data, raw) {
  let version = savedVersion(data);
  if (version === DATA_VERSION) return data;
  // Keep the original, untouched, before changing anything (also if it's from a newer app version).
  try { localStorage.setItem(`${STORAGE_KEY}.backup-v${version}`, raw); } catch { /* ignore */ }
  while (version < DATA_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) throw new Error(`No migration from data version ${version}`);
    data = step(data);
    version += 1;
  }
  return data;
}

function defaultState() {
  const today = dayKey();
  return {
    version: DATA_VERSION,
    name: DEFAULT_NAME,
    nightMode: false,                 // true: night theme all day
    phoneTimer: false,                // true: missions also start an iPhone Clock timer via Shortcuts
    habits: STARTING_HABITS.map(([n, g, m, extra]) => makeHabit(n, g, m, today, extra)),
    weights: {},                      // { day: pounds }
    program: makeProgram(),           // Gym sessions
    workouts: {},                     // { day: workout log }, see cleanWorkouts()
    protein: { target: PROTEIN_TARGET, days: {} }, // see cleanProtein()
    resultsToShow: [],                // ids of habits whose 66 days just ended (shown once)
    removed: [],                      // deleted habits, kept for the record
    oldRounds: [],                    // results of the shared rounds used before v5
  };
}

/** Keep habits ordered Morning → Midday → Night (stable, so order within a group is kept). */
function normalize(habits) {
  return habits.sort((a, b) => GROUP_IDS.indexOf(a.group) - GROUP_IDS.indexOf(b.group));
}

const cleanDays = (days) => (Array.isArray(days) ? [...new Set(days.filter(isDayKey))] : []);

function cleanSchedule(list, added) {
  const out = (Array.isArray(list) ? list : [])
    .filter((s) => s && isDayKey(s.from) && Array.isArray(s.days))
    .map((s) => ({ from: s.from, days: [...new Set(s.days.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))].sort() }))
    .filter((s) => s.days.length)
    .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
  return out.length ? out : [{ from: added, days: [...EVERY_DAY] }];
}

function cleanMakeups(map) {
  const out = {};
  if (map && typeof map === 'object') {
    for (const [missed, done] of Object.entries(map)) if (isDayKey(missed) && isDayKey(done)) out[missed] = done;
  }
  return out;
}

const count = (n) => (Number.isFinite(Number(n)) && Number(n) >= 0 ? Math.round(Number(n)) : 0);

const whole = (v, lo, hi, fallback) => (Number.isInteger(v) && v >= lo && v <= hi ? v : fallback);

/** Protein: { target (grams a day), days: { day: { g: [each amount added, in order], target } } }.
    Each day keeps the target it had, so changing the target never rewrites past days. */
function cleanProtein(p) {
  const target = whole(p && p.target, PROTEIN_MIN, PROTEIN_MAX, PROTEIN_TARGET);
  const days = {};
  const saved = p && p.days && typeof p.days === 'object' ? p.days : {};
  for (const [day, rec] of Object.entries(saved)) {
    if (!isDayKey(day) || !rec || !Array.isArray(rec.g)) continue;
    const g = rec.g.filter((n) => Number.isInteger(n) && n > 0 && n <= PROTEIN_ADD_MAX).slice(0, 100);
    if (g.length) days[day] = { g, target: whole(rec.target, PROTEIN_MIN, PROTEIN_MAX, target) };
  }
  return { target, days };
}
const nearestRest = (v) => REST_CHOICES.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));

function cleanExercise(x) {
  if (!x || typeof x.name !== 'string' || !x.name.trim()) return null;
  const min = whole(x.min, 1, 999, 8);
  return {
    id: String(x.id || uid()),
    name: x.name.trim().slice(0, 60),
    sets: whole(x.sets, 1, 10, 3),
    min,
    max: Math.max(min, whole(x.max, 1, 999, min)),
    unit: UNITS.includes(x.unit) ? x.unit : 'reps',
    rest: Number.isFinite(x.rest) && x.rest > 0 ? nearestRest(x.rest) : null,
    lower: x.lower === true,
    alts: cleanAlts(x.alts, x.name),
  };
}

function cleanProgram(list) {
  if (!Array.isArray(list)) return makeProgram();
  return list
    .filter((s) => s && typeof s.name === 'string')
    .map((s) => ({
      id: String(s.id || uid()),
      weekday: whole(s.weekday, 0, 6, 1),
      name: s.name.trim().slice(0, 40) || 'Workout',
      blocks: (Array.isArray(s.blocks) ? s.blocks : [])
        .map((b) => (Array.isArray(b) ? b : []).map(cleanExercise).filter(Boolean))
        .filter((b) => b.length),
    }))
    .sort((a, b) => WEEK_ORDER.indexOf(a.weekday) - WEEK_ORDER.indexOf(b.weekday));
}

/** A workout log, saved under the day it was done:
    { session, name, for (the missed day, for a weekend makeup), finished (time or null),
      ex: { exerciseId: { name, sets: [{ w (lb, null = bodyweight), r (reps or seconds) } or null] } },
      swap: { exerciseId: name of the alternative done instead } }
    A swapped exercise's sets are saved under the original exercise. */
function cleanWorkouts(map) {
  const out = {};
  if (!map || typeof map !== 'object') return out;
  for (const [day, w] of Object.entries(map)) {
    if (!isDayKey(day) || !w || typeof w !== 'object') continue;
    const ex = {};
    for (const [id, e] of Object.entries(w.ex && typeof w.ex === 'object' ? w.ex : {})) {
      if (!e || typeof e.name !== 'string' || !Array.isArray(e.sets)) continue;
      const sets = e.sets.slice(0, 20).map((x) => (x && Number.isFinite(x.r) && x.r > 0
        ? { w: Number.isFinite(x.w) && x.w > 0 ? x.w : null, r: Math.round(x.r) }
        : null));
      if (sets.some(Boolean)) ex[id] = { name: e.name, sets };
    }
    const swap = {};
    for (const [id, alt] of Object.entries(w.swap && typeof w.swap === 'object' ? w.swap : {})) {
      if (typeof alt === 'string' && alt.trim()) swap[id] = alt.trim().slice(0, 60);
    }
    out[day] = {
      session: typeof w.session === 'string' ? w.session : null,
      name: typeof w.name === 'string' ? w.name : '',
      for: isDayKey(w.for) ? w.for : null,
      finished: Number.isFinite(w.finished) ? w.finished : null,
      ex,
      swap,
    };
  }
  return out;
}

function clean(data) {
  const today = dayKey();
  let hasWorkout = false;

  const habits = data.habits
    .filter((h) => h && typeof h.name === 'string')
    .map((h) => {
      const t = h.timer;
      const kind = h.kind === 'weight' ? 'weight' : 'check';
      const added = isDayKey(h.added) ? h.added : today;
      return {
        id: String(h.id || uid()),
        name: h.name,
        group: GROUP_IDS.includes(h.group) ? h.group : 'morning',
        minutes: kind !== 'weight' && Number(h.minutes) > 0 ? Math.round(Number(h.minutes)) : null,
        kind,
        added,
        // null = its window ended (only possible with a saved result to show for it)
        start: h.start === null && Array.isArray(h.results) && h.results.some((r) => r && isDayKey(r.start))
          ? null
          : isDayKey(h.start) ? h.start : added,
        schedule: cleanSchedule(h.schedule, added),
        makeup: h.makeup === true,
        days: cleanDays(h.days),
        makeups: cleanMakeups(h.makeups),
        results: (Array.isArray(h.results) ? h.results : [])
          .filter((r) => r && isDayKey(r.start))
          .map((r) => ({
            start: r.start,
            end: isDayKey(r.end) ? r.end : windowEnd(r.start),
            done: count(r.done),
            scheduled: count(r.scheduled),
            pct: Number.isFinite(r.pct) ? r.pct : null,
            built: r.built === true,
          })),
        timer: t && Number.isFinite(t.end) && Number.isFinite(t.start)
          ? {
            start: t.start,
            end: t.end,
            day: isDayKey(t.day) ? t.day : dayKey(appDate(t.start)),
            ...(isDayKey(t.makeupFor) ? { makeupFor: t.makeupFor } : {}),
          }
          : null,
        // Only one habit opens the workout log.
        workout: h.workout === true && !hasWorkout ? (hasWorkout = true) : false,
      };
    });

  const weights = {};
  if (data.weights && typeof data.weights === 'object') {
    for (const [day, lb] of Object.entries(data.weights)) {
      if (isDayKey(day) && Number.isFinite(lb) && lb > 0) weights[day] = lb;
    }
  }

  const ids = new Set(habits.map((h) => h.id));
  const resultsToShow = (Array.isArray(data.resultsToShow) ? data.resultsToShow : []).filter((id) => ids.has(id));

  const name = typeof data.name === 'string' ? data.name.trim().slice(0, 40) : DEFAULT_NAME;
  return {
    version: DATA_VERSION,
    name,
    nightMode: data.nightMode === true,
    phoneTimer: data.phoneTimer === true,
    habits: normalize(habits),
    weights,
    program: cleanProgram(data.program),
    workouts: cleanWorkouts(data.workouts),
    protein: cleanProtein(data.protein),
    resultsToShow,
    removed: Array.isArray(data.removed) ? data.removed.filter((h) => h && typeof h === 'object') : [],
    oldRounds: Array.isArray(data.oldRounds) ? data.oldRounds.filter((r) => r && isDayKey(r.start)) : [],
  };
}

function load() {
  let raw = null;
  try { raw = localStorage.getItem(STORAGE_KEY); } catch { /* storage blocked */ }
  if (!raw) return defaultState();
  try {
    const data = JSON.parse(raw);
    if (data && Array.isArray(data.habits)) return clean(migrate(data, raw));
  } catch { /* fall through */ }
  // Unreadable data: keep a copy instead of silently overwriting it.
  try { localStorage.setItem(`${STORAGE_KEY}.unreadable.${Date.now()}`, raw); } catch { /* ignore */ }
  return defaultState();
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    toast('Could not save. Is storage full or blocked?');
  }
}

let state = load();

const findHabit = (id) => state.habits.find((h) => h.id === id);
const doneOn = (h, day) => h.days.includes(day);

function setDone(h, day, done) {
  if (done && !doneOn(h, day)) h.days.push(day);
  if (!done) h.days = h.days.filter((d) => d !== day);
}

/* ---------- Scheduled days ---------- */

/** Weekdays a habit is due on, as of `day` (a schedule change only applies from its day on). */
function scheduleOn(h, day) {
  let days = h.schedule[0].days;
  for (const s of h.schedule) if (s.from <= day) days = s.days;
  return days;
}

const isScheduled = (h, day) => scheduleOn(h, day).includes(weekday(day));

/** Done on the day itself, or made up on the weekend. */
const completedOn = (h, day) => doneOn(h, day) || Boolean(h.makeups[day]);

/* ---------- Weekend makeups (Gym) ----------
   On Saturday and Sunday, a habit with makeups on (and not scheduled that day) offers an optional
   "Makeup" for the earliest session missed that week. Finishing it counts as that session. */

function makeupInfo(h, today = dayKey()) {
  if (!h.makeup || !h.start) return null;
  const wd = weekday(today);
  if (wd !== 0 && wd !== 6) return null;
  if (isScheduled(h, today)) return null;
  if (h.timer) return h.timer.makeupFor ? { missed: h.timer.makeupFor, running: true } : null;
  const doneToday = Object.keys(h.makeups).find((d) => h.makeups[d] === today);
  if (doneToday) return { missed: doneToday, done: true };
  for (let d = weekOf(today); d < today; d = shiftDay(d, 1)) {
    if (d >= h.start && isScheduled(h, d) && !completedOn(h, d)) return { missed: d };
  }
  return null;
}

/* ---------- Gym program + workout logs ---------- */

const findSession = (id) => state.program.find((s) => s.id === id) || null;

/** The session for a day: the one on that weekday, or else the one after the last session logged. */
function sessionFor(day) {
  const list = state.program;
  if (!list.length) return null;
  const match = list.find((s) => s.weekday === weekday(day));
  if (match) return match;
  const before = Object.keys(state.workouts).filter((d) => d < day).sort();
  const last = before.length ? state.workouts[before[before.length - 1]] : null;
  const i = last ? list.findIndex((s) => s.id === last.session) : -1;
  return list[(i + 1) % list.length];
}

const fmtW = (lb) => String(Math.round(lb * 10) / 10);

/** "3 × 6–8", "3 × 10 per leg", "3 × 45 sec" */
function targetText(ex) {
  const range = ex.min === ex.max ? `${ex.min}` : `${ex.min}–${ex.max}`;
  return `${ex.sets} × ${range}${ex.unit === 'leg' ? ' per leg' : ex.unit === 'sec' ? ' sec' : ''}`;
}

/** One set, short: "185×8", or just "12" / "45s" without weight. */
const setText = (set, ex) => `${set.w ? `${fmtW(set.w)}×` : ''}${set.r}${ex.unit === 'sec' ? 's' : ''}`;

/** The most recent sets logged before `before` for an exercise, or for its swap if `swap` is set. */
function exerciseHistory(ex, before, swap = null) {
  const days = Object.keys(state.workouts).filter((d) => d < before).sort().reverse();
  for (const day of days) {
    const entry = performedEntry(state.workouts[day], ex, swap);
    if (entry) return { day, sets: entry.sets };
  }
  return null;
}

/** In one log, the sets of the movement done for `ex` today: the exercise itself, or the swap
    in use. Matches the same movement by name anywhere (a swap to Pull-ups lines up with the
    Pull-ups of Upper B), and the exercise by id when it wasn't swapped (so renaming keeps it). */
function performedEntry(log, ex, swap) {
  const want = norm(swap || ex.name);
  for (const [id, entry] of Object.entries(log.ex)) {
    if (!entry.sets.some(Boolean)) continue;
    const done = log.swap[id];
    if ((!swap && !done && id === ex.id) || norm(done || entry.name) === want) return entry;
  }
  return null;
}

/** Every set at the top of the range last time: time to add weight. */
function progressionNote(ex, last) {
  if (!last) return null;
  const sets = last.sets.filter(Boolean);
  if (sets.length < ex.sets || !sets.every((x) => x.r >= ex.max)) return null;
  const top = Math.max(0, ...sets.map((x) => x.w || 0));
  if (ex.lower) return top ? `↑ Add 5–10 lb · try ${fmtW(top + 5)}–${fmtW(top + 10)}` : '↑ Add 5–10 lb';
  return top ? `↑ Add 5 lb · try ${fmtW(top + 5)}` : '↑ Add 5 lb';
}

/* ---------- 66-day windows ----------
   Each habit gets 66 days from the day it was added (or from when a new round was started).
   Completion = days completed / scheduled days so far. Unscheduled days don't count either way,
   and today only counts once it's done. Missed days never reset anything. */

function windowEnd(start) {
  return shiftDay(start, ROUND_DAYS - 1);
}

const windowDayCache = new Map();
function windowDays(start) {
  if (!windowDayCache.has(start)) {
    windowDayCache.set(start, Array.from({ length: ROUND_DAYS }, (_, i) => shiftDay(start, i)));
  }
  return windowDayCache.get(start);
}

/** Floor, so 100% means truly perfect. */
const percent = (done, counted) => (counted ? Math.floor((done / counted) * 100) : null);

/** One habit over the window starting `start`. Each day is done, missed, today (still open),
    future, or off (not scheduled). */
function windowStats(h, start, today = dayKey()) {
  const cells = [];
  let done = 0;
  let missed = 0;
  for (const d of windowDays(start)) {
    if (d > today) cells.push('future');
    else if (!isScheduled(h, d)) cells.push('off');
    else if (completedOn(h, d)) { cells.push('done'); done++; }
    else if (d === today) cells.push('today');
    else { cells.push('missed'); missed++; }
  }
  return {
    done,
    missed,
    scheduled: done + missed,
    pct: percent(done, done + missed),
    cells,
    day: Math.min(ROUND_DAYS, daysBetween(start, today) + 1),
  };
}

/** 'active' (in a window), 'built' (finished at 90%+) or 'ended' (finished below; can restart). */
function habitStatus(h) {
  if (h.start) return 'active';
  const last = h.results[h.results.length - 1];
  return last && last.built ? 'built' : 'ended';
}

const lastResult = (h) => h.results[h.results.length - 1] || null;

/** When a habit's 66 days are over, save the result and show it once. */
function rollWindows() {
  const today = dayKey();
  let changed = false;
  for (const h of state.habits) {
    if (!h.start || today <= windowEnd(h.start)) continue;
    const s = windowStats(h, h.start, today);
    h.results.push({
      start: h.start,
      end: windowEnd(h.start),
      done: s.done,
      scheduled: s.scheduled,
      pct: s.pct,
      built: s.pct != null && s.pct >= BUILT_PCT,
    });
    h.start = null;
    if (!state.resultsToShow.includes(h.id)) state.resultsToShow.push(h.id);
    changed = true;
  }
  if (changed) save();
}

function startNewRound(h) {
  h.start = dayKey();
  save();
  render();
  toast(`New 66 days: ${h.name}`);
}

const scoreClass = (pct) => (pct == null ? '' : pct >= BUILT_PCT ? 'score-good' : pct >= 75 ? 'score-ok' : 'score-bad');
const pctText = (pct) => (pct == null ? '–' : `${pct}%`);

/* ---------- Sound + vibration ---------- */

let audioCtx = null;

// Browsers (especially iOS) only allow sound after a tap, so warm up audio on every tap.
function unlockAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state !== 'running') audioCtx.resume().catch(() => {});
    const src = audioCtx.createBufferSource();
    src.buffer = audioCtx.createBuffer(1, 1, 22050);
    src.connect(audioCtx.destination);
    src.start(0);
  } catch { /* no audio available */ }
}

function chime() {
  if (!audioCtx) return;
  const play = () => {
    const t0 = audioCtx.currentTime + 0.03;
    [[659.25, 0], [987.77, 0.18]].forEach(([freq, delay]) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0 + delay);
      gain.gain.exponentialRampToValueAtTime(0.3, t0 + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + 1.1);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t0 + delay);
      osc.stop(t0 + delay + 1.2);
    });
  };
  if (audioCtx.state === 'running') play();
  else audioCtx.resume().then(play).catch(() => {});
}

function celebrate() {
  chime();
  // Vibration is only allowed after the user has touched the page.
  if (navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate([90, 70, 160]);
}

/* ---------- Toast ---------- */

let toastTimer = null;
let toastAction = null;

function toast(message, actionLabel, action) {
  const box = $('#toast');
  const btn = $('#toastBtn');
  $('#toastText').textContent = message;
  toastAction = action || null;
  btn.hidden = !action;
  btn.textContent = actionLabel || '';
  box.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, action ? 6000 : 3500);
}

function hideToast() {
  $('#toast').classList.remove('show');
  toastAction = null;
}

$('#toastBtn').addEventListener('click', () => {
  const action = toastAction;
  hideToast();
  if (action) action();
});

/* ---------- Rendering ---------- */

let view = 'today'; // 'today' | 'edit' | 'progress'
let renderedDay = null;
const TITLES = { edit: 'Edit habits', progress: 'Progress' };

function render() {
  applyTheme();
  rollWindows();
  renderedDay = dayKey();
  $('#dateLabel').textContent = keyToDate(dayKey()).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  $('#title').textContent = view === 'today' ? greeting() : TITLES[view];

  const toggle = $('#editToggle');
  toggle.hidden = view === 'progress';
  toggle.textContent = view === 'edit' ? 'Done' : 'Edit';
  toggle.classList.toggle('is-active', view === 'edit');

  for (const tab of document.querySelectorAll('.tab')) {
    const current = tab.dataset.tab === (view === 'progress' ? 'progress' : 'today');
    if (current) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }

  $('#todayView').hidden = view !== 'today';
  $('#editView').hidden = view !== 'edit';
  $('#progressView').hidden = view !== 'progress';
  $('#summary').hidden = view !== 'today';

  if (view === 'today') renderToday();
  else if (view === 'edit') renderEdit();
  else renderProgress();

  if (workout) paintWorkoutHead();
  queueResults();
}

function show(next) {
  view = next;
  render();
  window.scrollTo({ top: 0 });
}

function groupTitle(group, right, isNow = false) {
  return el('h2', { class: 'group-title' },
    el('span', { class: 'group-icon' }, icon(group.id), group.label, isNow ? el('span', { class: 'now-chip' }, 'Now') : null),
    right ? el('span', { class: 'group-count' }, right) : null,
  );
}

function strip(cells, extra = '') {
  return el('span', { class: `strip ${extra}`, 'aria-hidden': 'true' }, ...cells.map((c) => el('i', { class: c })));
}

function missText(missed) {
  return el('span', { class: missed ? 'miss-text' : '' }, `${missed} missed`);
}

/* Today */

/** What Today shows for a habit: its regular row (scheduled today, or a mission still running
    from yesterday), an optional weekend makeup, or nothing. */
function todayItem(h, today) {
  if (isScheduled(h, today) || (h.timer && !h.timer.makeupFor)) return { h, regular: true };
  const makeup = makeupInfo(h, today);
  return makeup ? { h, makeup } : null;
}

const isDue = (h, today) => isScheduled(h, today);

function renderToday() {
  const today = dayKey();
  const page = $('#todayView');
  page.replaceChildren(proteinCard(today));

  const items = state.habits.map((h) => todayItem(h, today)).filter(Boolean);

  // The group for the current part of the day goes first and stands out (if it has anything today).
  const part = partOfDay();
  const hasNow = items.some((it) => it.h.group === part);
  const ordered = hasNow ? [...GROUPS.filter((g) => g.id === part), ...GROUPS.filter((g) => g.id !== part)] : GROUPS;

  for (const group of ordered) {
    const list = items.filter((it) => it.h.group === group.id);
    if (!list.length) continue;
    const due = list.filter((it) => it.regular && isDue(it.h, today));
    const groupDone = due.filter((it) => doneOn(it.h, today)).length;
    const isNow = hasNow && group.id === part;
    page.append(el('section', { class: `group${hasNow ? (isNow ? ' is-now' : ' is-later') : ''}` },
      groupTitle(group, due.length ? `${groupDone}/${due.length}` : '', isNow),
      el('ul', { class: 'habits' }, ...list.map((it) => el('li', {},
        it.makeup ? makeupRow(it.h, it.makeup) : habitRow(it.h, today)))),
    ));
  }

  if (!state.habits.length) {
    page.append(el('p', { class: 'empty' }, 'No habits yet. Tap Edit to add one.'));
  } else if (!items.length) {
    page.append(el('p', { class: 'empty' }, 'Nothing scheduled today.'));
  }
  const yesterday = yesterdaySection(today);
  if (yesterday) page.append(yesterday);

  updateSummary();
  updateCountdowns();
}

/* Yesterday: for a day that ended before you could log it. Anything due yesterday that wasn't
   checked off is listed at the bottom of Today, and can still be checked off. One day back only. */

const fixedYesterday = new Set(); // "day|id" checked off for yesterday since the app opened: stays listed, checked

/** The Today row for a habit on `day`: its regular row, or its row on the Yesterday list. */
const rowId = (h, day) => (day === dayKey() ? h.id : `yesterday:${h.id}`);

function yesterdayItems(today) {
  const y = shiftDay(today, -1);
  return state.habits.filter((h) => h.added <= y && isScheduled(h, y)
    && !(h.timer && h.timer.day === y) // still running: it'll count for yesterday when it ends
    && (!completedOn(h, y) || fixedYesterday.has(`${y}|${h.id}`)));
}

function yesterdaySection(today) {
  const list = yesterdayItems(today);
  if (!list.length) return null;
  const y = shiftDay(today, -1);
  const missed = list.filter((h) => !completedOn(h, y)).length;
  return el('section', { class: 'group yesterday is-later' },
    el('h2', { class: 'group-title' },
      el('span', { class: 'group-icon' }, 'Yesterday'),
      el('span', { class: 'group-count' }, missed ? `${missed} missed` : 'Fixed ✓')),
    el('ul', { class: 'habits' }, ...list.map((h) => el('li', {}, yesterdayRow(h, y, today)))),
  );
}

function yesterdayRow(h, y, today) {
  const done = completedOn(h, y);
  const meta = done
    ? statusMeta(h, h.start ? windowStats(h, h.start, today) : null)
    : el('span', { class: 'meta' }, el('span', { class: 'miss-text' }, 'Missed'));
  return el('button', {
    type: 'button',
    class: ['habit', 'is-yesterday', 'no-strip', done && 'is-done'].filter(Boolean).join(' '),
    'data-id': rowId(h, y),
    'data-yesterday': h.id,
    'aria-label': `${h.name}, yesterday, ${done ? 'checked off' : 'missed, tap if you did it'}`,
  },
    el('span', { class: 'check', 'aria-hidden': 'true' }, done ? icon('check') : null),
    el('span', { class: 'body' },
      el('span', { class: 'name' }, h.name),
      withSession(h, y, meta)),
    el('span', { class: 'side' }),
  );
}

/** Check a habit off (or not) for a day. Yesterday's stays on the Yesterday list once checked
    off there, and a 66-day round that already ended over it gets its result redone. */
function logDay(h, day, done) {
  setDone(h, day, done);
  if (day === dayKey()) return;
  if (done) fixedYesterday.add(`${day}|${h.id}`);
  for (const r of h.results) {
    if (day < r.start || day > r.end) continue;
    const s = windowStats(h, r.start, shiftDay(r.end, 1));
    Object.assign(r, { done: s.done, scheduled: s.scheduled, pct: s.pct, built: s.pct != null && s.pct >= BUILT_PCT });
  }
}

/** Yesterday's rows: Gym opens yesterday's workout, a weigh-in asks for yesterday's weight,
    anything else (missions too: the time was already put in) just checks off. */
function tapYesterday(id) {
  const h = findHabit(id);
  if (!h) return;
  if (uncheckArmed) setUncheckArmed(null);
  const y = shiftDay(dayKey(), -1);
  if (h.workout) {
    openWorkout(h, y, null);
    return;
  }
  if (h.kind === 'weight') {
    openWeighIn(h, y);
    return;
  }
  const done = !doneOn(h, y);
  logDay(h, y, done);
  save();
  render();
  if (done) {
    flashDone(rowId(h, y));
    return;
  }
  toast(`Unchecked ${h.name} for yesterday`, 'Undo', () => {
    logDay(h, y, true);
    save();
    render();
    flashDone(rowId(h, y));
  });
}

function updateSummary() {
  if (view !== 'today') return;
  const today = dayKey();
  // Quiet by default: only says something when everything's done, or from 9pm on (the day
  // locks at 5am). Optional makeups don't count.
  const due = state.habits.filter((h) => isDue(h, today));
  const left = due.filter((h) => !doneOn(h, today)).length;
  const mins = minutesLeftToday();
  const summary = $('#summary');
  let text = '';
  if (due.length && !left) text = 'All done ✓';
  else if (left && mins <= 8 * 60) text = `Day locks in ${Math.floor(mins / 60) ? `${Math.floor(mins / 60)}h ` : ''}${mins % 60}m`;
  summary.textContent = text;
  summary.hidden = !text;
  summary.classList.toggle('all-done', Boolean(due.length && !left));
  summary.classList.toggle('urgent', Boolean(left));
}

/** The line under a habit's name: its 66-day %, or Built / Ended once the window is over. */
function statusMeta(h, s) {
  const status = habitStatus(h);
  if (status === 'built') return el('span', { class: 'meta built-text' }, 'Built ✓');
  if (status === 'ended') return el('span', { class: 'meta' }, `Ended · ${pctText(lastResult(h).pct)}`);
  if (s.pct == null) return null;
  return el('span', { class: 'meta' }, `${s.pct}%`, s.missed ? ' · ' : '', s.missed ? missText(s.missed) : null);
}

/** Put the Gym session's name in front of a row's status line: "Upper A · 92%". */
function withSession(h, day, meta) {
  const session = h.workout ? sessionFor(day) : null;
  if (!session) return meta;
  if (!meta) return el('span', { class: 'meta' }, session.name);
  meta.prepend(`${session.name} · `);
  return meta;
}

function habitRow(h, today) {
  const done = doneOn(h, today);
  const running = Boolean(h.timer);
  const s = h.start ? windowStats(h, h.start, today) : null;

  let side = null;
  if (running) side = el('span', { class: 'countdown' });
  else if (h.minutes && !done) side = el('span', { class: 'pill' }, formatMinutes(h.minutes));

  const armed = uncheckArmed === h.id;
  const status = habitStatus(h);
  const label = [
    h.name,
    done ? 'done today' : running ? 'mission running' : h.kind === 'weight' ? 'tap to weigh in' : h.minutes ? `${formatMinutes(h.minutes)} mission` : 'not done yet',
    status === 'built' ? 'built' : status === 'ended' ? `ended at ${pctText(lastResult(h).pct)}` : s.pct == null ? null : `${s.pct}% complete, ${s.missed} missed`,
    armed && 'tap again to uncheck',
  ].filter(Boolean).join(', ');

  return el('button', {
    type: 'button',
    class: ['habit', done && 'is-done', running && 'is-running', !s && 'no-strip'].filter(Boolean).join(' '),
    'data-id': h.id,
    'aria-label': label,
  },
    el('span', { class: 'check', 'aria-hidden': 'true' },
      running ? null : done ? icon('check') : h.minutes ? icon('play') : null),
    el('span', { class: 'body' },
      el('span', { class: 'name' }, h.name),
      running
        ? el('span', { class: 'meta live' }, 'In progress')
        : armed
          ? el('span', { class: 'meta miss-text' }, 'Tap again to uncheck')
          : withSession(h, today, statusMeta(h, s)),
    ),
    el('span', { class: 'side' }, side),
    s ? strip(s.cells) : null,
  );
}

/** An optional weekend makeup for a missed session this week. */
function makeupRow(h, info) {
  const { missed, done, running } = info;
  const armed = uncheckArmed === h.id;
  const forDay = WEEKDAYS[weekday(missed)];
  const session = h.workout ? sessionFor(missed) : null;

  let side = null;
  if (running) side = el('span', { class: 'countdown' });
  else if (h.minutes && !done) side = el('span', { class: 'pill' }, formatMinutes(h.minutes));

  let meta;
  if (running) meta = el('span', { class: 'meta live' }, 'In progress');
  else if (armed) meta = el('span', { class: 'meta miss-text' }, 'Tap again to uncheck');
  else if (done) meta = el('span', { class: 'meta' }, `Made up ${forDay}`);
  else meta = el('span', { class: 'meta' }, `Optional · ${session ? `${session.name} ` : ''}for ${forDay}`);

  return el('button', {
    type: 'button',
    class: ['habit', 'is-makeup', 'no-strip', done && 'is-done', running && 'is-running'].filter(Boolean).join(' '),
    'data-id': h.id,
    'data-makeup': missed,
    'aria-label': `${h.name} makeup for ${forDay}, optional, ${done ? 'done' : running ? 'running' : 'not done'}${armed ? ', tap again to uncheck' : ''}`,
  },
    el('span', { class: 'check', 'aria-hidden': 'true' },
      running ? null : done ? icon('check') : h.minutes ? icon('play') : null),
    el('span', { class: 'body' },
      el('span', { class: 'name' }, h.name, el('span', { class: 'tag makeup-tag' }, 'Makeup')),
      meta,
    ),
    el('span', { class: 'side' }, side),
  );
}

/* Protein: a running total for the day, filling toward the target. No food logging, just grams. */

const proteinTotal = (rec) => (rec ? rec.g.reduce((a, b) => a + b, 0) : 0);
/** A day's target: today's follows the setting; past days keep the one they had. */
const proteinTarget = (day, rec) => (day === dayKey() || !rec ? state.protein.target : rec.target);
let proteinShown = null; // how full the bar was last drawn, so it can slide to the new amount

function proteinCard(today) {
  const rec = state.protein.days[today];
  const total = proteinTotal(rec);
  const target = state.protein.target;
  const done = total >= target;
  const fill = Math.min(1, total / target);
  const last = rec ? rec.g[rec.g.length - 1] : null;

  const bar = el('i');
  bar.style.setProperty('--p', String(proteinShown == null ? fill : proteinShown));
  if (proteinShown != null && proteinShown !== fill) {
    requestAnimationFrame(() => requestAnimationFrame(() => bar.style.setProperty('--p', String(fill))));
  }
  proteinShown = fill;

  return el('section', { class: `protein${done ? ' is-done' : ''}`, 'data-id': 'protein', 'aria-label': 'Protein today' },
    el('span', { class: 'check', 'aria-hidden': 'true' }, done ? icon('check') : null),
    el('span', { class: 'body' },
      el('span', { class: 'name' }, 'Protein'),
      el('span', { class: 'meta' }, done
        ? `${total} g · target hit`
        : `${total} / ${target} g${total ? ` · ${target - total} g to go` : ''}`),
    ),
    el('span', { class: 'side' }, last
      ? el('button', { type: 'button', class: 'undo-btn', 'data-protein': 'undo', 'aria-label': `Undo the last ${last} grams` }, `Undo +${last}g`)
      : null),
    el('span', {
      class: 'protein-bar', role: 'progressbar', 'aria-label': 'Protein toward target',
      'aria-valuemin': '0', 'aria-valuemax': String(target), 'aria-valuenow': String(Math.min(total, target)),
    }, bar),
    el('div', { class: 'protein-adds' },
      ...PROTEIN_ADDS.map((g) => el('button', { type: 'button', class: 'add-chip', 'data-protein': String(g), 'aria-label': `Add ${g} grams` }, `+${g}g`)),
      el('button', { type: 'button', class: 'add-chip', 'data-protein': 'custom' }, 'Custom'),
    ),
  );
}

function addProtein(grams) {
  const day = dayKey();
  const rec = state.protein.days[day] || (state.protein.days[day] = { g: [], target: state.protein.target });
  const before = proteinTotal(rec);
  rec.g.push(grams);
  rec.target = state.protein.target;
  save();
  render();
  // Crossing the target gets the same little reward as checking off a habit.
  if (before < rec.target && before + grams >= rec.target) flashDone('protein', 'Target hit ✓');
}

function undoProtein() {
  const day = dayKey();
  const rec = state.protein.days[day];
  if (!rec || !rec.g.length) return;
  const grams = rec.g.pop();
  if (!rec.g.length) delete state.protein.days[day];
  save();
  render();
  toast(`Removed ${grams}g`);
}

/* Custom amount sheet */

const proteinSheet = $('#proteinSheet');
const proteinInput = $('#proteinValue');

function openProteinSheet() {
  proteinInput.value = '';
  $('#proteinError').textContent = '';
  proteinSheet.showModal();
  proteinInput.focus();
}

$('#proteinForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const grams = Number(proteinInput.value.trim());
  if (!Number.isInteger(grams) || grams < 1 || grams > PROTEIN_ADD_MAX) {
    $('#proteinError').textContent = `Enter whole grams, 1 to ${PROTEIN_ADD_MAX}.`;
    proteinInput.focus();
    return;
  }
  proteinSheet.close();
  addProtein(grams);
});

$('#proteinCancel').addEventListener('click', () => proteinSheet.close());

/** Update countdown text and progress rings without rebuilding the list. */
function updateCountdowns() {
  const now = Date.now();
  for (const h of state.habits) {
    if (!h.timer) continue;
    const row = document.querySelector(`.habit[data-id="${CSS.escape(h.id)}"]`);
    if (!row) continue;
    const left = h.timer.end - now;
    const span = Math.max(1, h.timer.end - h.timer.start);
    row.querySelector('.countdown').textContent = formatClock(left);
    row.querySelector('.check').style.setProperty('--p', String(Math.min(1, Math.max(0, 1 - left / span))));
  }
  if (missionId) {
    const h = findHabit(missionId);
    if (h && h.timer) $('#missionTime').textContent = formatClock(h.timer.end - now);
  }
  if (workout) {
    paintWorkoutHead();
    paintRest();
  }
}

/* Progress */

function renderProgress() {
  const today = dayKey();
  const page = $('#progressView');
  page.replaceChildren();

  if (state.habits.some((h) => h.kind === 'weight') || Object.keys(state.weights).length) {
    page.append(weightCard(today));
  }

  page.append(proteinWeekCard(today));

  if (state.habits.some((h) => h.workout) || Object.keys(state.workouts).length) {
    page.append(liftCard());
  }

  if (state.habits.length) {
    page.append(el('section', { class: 'group' },
      el('h2', { class: 'group-title' }, el('span', {}, '66 days')),
      el('ul', { class: 'habits' }, ...state.habits.map((h) => el('li', {}, habitProgress(h, today)))),
    ));
  }

  // Results from the shared rounds used before each habit had its own 66 days.
  if (state.oldRounds.length) {
    page.append(el('section', { class: 'group' },
      el('h2', { class: 'group-title' }, el('span', {}, 'Earlier rounds')),
      el('ul', { class: 'habits' }, ...[...state.oldRounds].reverse().map((r) => el('li', {},
        el('details', { class: 'past' },
          el('summary', {},
            el('span', {}, `${fmtShort(r.start)} – ${fmtShort(r.end || windowEnd(r.start))}`),
            el('span', { class: `stat-pct ${scoreClass(r.pct)}` }, pctText(r.pct)),
          ),
          el('ul', { class: 'result-list' }, ...(Array.isArray(r.habits) ? r.habits : []).map((x) => el('li', {},
            el('span', {}, String(x.name)),
            el('span', { class: scoreClass(x.pct) }, pctText(x.pct)),
          ))),
        ),
      ))),
    ));
  }
}

/** One habit's 66 days: running %, or Built / Ended (with a new round on offer). */
function habitProgress(h, today) {
  const status = habitStatus(h);
  const res = lastResult(h);
  const start = h.start || res.start;
  const s = windowStats(h, start, h.start ? today : shiftDay(res.end, 1)); // a finished window is all past
  const pct = h.start ? s.pct : res.pct;
  const days = scheduleOn(h, today);
  const range = `${fmtShort(start)} – ${fmtShort(windowEnd(start))}`;

  let line;
  if (status === 'active') line = `Day ${s.day} of ${ROUND_DAYS}${s.scheduled ? ` · ${s.done} of ${s.scheduled} days` : ''}`;
  else line = `${range} · ${res.done} of ${res.scheduled} days`;

  return el('div', { class: 'stat-row' },
    el('div', { class: 'stat-top' },
      el('span', { class: 'name' }, h.name,
        status === 'built' ? el('span', { class: 'tag built-tag' }, 'Built ✓') : null,
        status === 'ended' ? el('span', { class: 'tag' }, 'Ended') : null),
      el('span', { class: `stat-pct ${scoreClass(pct)}` }, pctText(pct)),
    ),
    strip(s.cells, 'tall'),
    el('span', { class: 'meta' }, line, days.length < 7 ? ` · ${daysText(days)}` : ''),
    status === 'ended'
      ? el('button', { type: 'button', class: 'btn secondary small-btn', 'data-action': 'restart', 'data-id': h.id }, 'Start new 66 days')
      : null,
  );
}

/* Weight: weekly averages only. Daily numbers stay out of the way. */

const round1 = (n) => Math.round(n * 10) / 10;
const fmtLb = (n) => n.toFixed(1);

function weeklyWeights() {
  const byWeek = new Map();
  for (const [day, lb] of Object.entries(state.weights)) {
    const week = weekOf(day);
    if (!byWeek.has(week)) byWeek.set(week, []);
    byWeek.get(week).push(lb);
  }
  return [...byWeek]
    .map(([week, list]) => ({ week, avg: list.reduce((a, b) => a + b, 0) / list.length, n: list.length }))
    .sort((a, b) => (a.week < b.week ? -1 : 1));
}

function weightCard(today) {
  const weeks = weeklyWeights();
  const thisWeek = weeks.find((w) => w.week === weekOf(today));
  const lastWeek = weeks.find((w) => w.week === shiftDay(weekOf(today), -7));

  let change = '';
  if (thisWeek && lastWeek) {
    const diff = round1(round1(thisWeek.avg) - round1(lastWeek.avg));
    change = diff === 0 ? 'Same as last week' : `${diff < 0 ? '▼' : '▲'} ${fmtLb(Math.abs(diff))} lb from last week`;
  } else if (thisWeek) {
    change = 'No weigh-ins last week';
  } else {
    change = 'No weigh-ins yet this week';
  }

  const card = el('section', { class: 'weight-card' },
    el('p', { class: 'eyebrow' }, 'This week'),
    el('p', { class: 'weight-avg' },
      thisWeek ? fmtLb(round1(thisWeek.avg)) : '–',
      el('span', { class: 'unit' }, ' lb avg')),
    el('p', { class: 'weight-change' }, change),
  );

  if (weeks.length >= 2) {
    card.append(weightChart(weeks));
    card.append(el('details', { class: 'weeks' },
      el('summary', {}, 'Weekly averages'),
      el('ul', { class: 'result-list' }, ...[...weeks].reverse().map((w) => el('li', {},
        el('span', {}, `Week of ${fmtShort(w.week)}`),
        el('span', {}, `${fmtLb(round1(w.avg))} lb`),
      ))),
    ));
  } else if (weeks.length) {
    card.append(el('p', { class: 'meta chart-note' }, 'Your trend line starts after two weeks.'));
  }
  return card;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs = {}, ...children) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  for (const c of children) if (c != null) node.append(c);
  return node;
}

/** A one-series line chart over dates: recessive grid at the low and high values, and tap or
    hover for a point's value. points: [{ day, v }] in date order. */
function lineChart(points, { label, tip, fmt, room = 0.5 }) {
  const W = 320;
  const H = 150;
  const pad = { l: 38, r: 12, t: 14, b: 24 };
  const first = points[0].day;
  const last = points[points.length - 1].day;
  const span = Math.max(1, daysBetween(first, last));
  const vals = points.map((p) => p.v);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const pad2 = Math.max(room, (max - min) * 0.18);
  const lo = min - pad2;
  const hi = max + pad2;
  const x = (p) => pad.l + (daysBetween(first, p.day) / span) * (W - pad.l - pad.r);
  const y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const pts = points.map((p) => ({ p, x: x(p), y: y(p.v) }));

  const grid = [...new Set([min, max])].map((v) => svgEl('g', { class: 'grid' },
    svgEl('line', { x1: pad.l, x2: W - pad.r, y1: y(v), y2: y(v) }),
    svgEl('text', { x: pad.l - 6, y: y(v) + 4, 'text-anchor': 'end' }, fmt(v)),
  ));

  const cross = svgEl('line', { class: 'cross', y1: pad.t, y2: H - pad.b, visibility: 'hidden' });
  const dots = pts.map((p) => svgEl('circle', { class: 'dot', cx: p.x, cy: p.y, r: 4 }));

  const svg = svgEl('svg', { class: 'chart', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label },
    ...grid,
    svgEl('text', { class: 'axis', x: pad.l, y: H - 6, 'text-anchor': 'start' }, fmtShort(first)),
    svgEl('text', { class: 'axis', x: W - pad.r, y: H - 6, 'text-anchor': 'end' }, fmtShort(last)),
    cross,
    svgEl('polyline', { class: 'line', points: pts.map((p) => `${p.x},${p.y}`).join(' ') }),
    ...dots,
  );

  const tipBox = el('div', { class: 'chart-tip', hidden: true });
  const wrap = el('div', { class: 'chart-wrap' }, svg, tipBox);

  const showAt = (clientX) => {
    const box = svg.getBoundingClientRect();
    const sx = ((clientX - box.left) / box.width) * W;
    let i = 0;
    pts.forEach((p, j) => { if (Math.abs(p.x - sx) < Math.abs(pts[i].x - sx)) i = j; });
    const p = pts[i];
    cross.setAttribute('x1', p.x);
    cross.setAttribute('x2', p.x);
    cross.setAttribute('visibility', 'visible');
    dots.forEach((d, j) => d.classList.toggle('on', j === i));
    tipBox.textContent = tip(p.p);
    tipBox.hidden = false;
    const left = (p.x / W) * box.width;
    tipBox.style.left = `${Math.min(Math.max(left, 75), box.width - 75)}px`;
    tipBox.style.top = `${(p.y / H) * box.height - 12}px`;
  };
  const hide = () => {
    cross.setAttribute('visibility', 'hidden');
    dots.forEach((d) => d.classList.remove('on'));
    tipBox.hidden = true;
  };
  svg.addEventListener('pointerdown', (e) => showAt(e.clientX));
  svg.addEventListener('pointermove', (e) => showAt(e.clientX));
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
  return wrap;
}

function weightChart(weeks) {
  const first = round1(weeks[0].avg);
  const last = round1(weeks[weeks.length - 1].avg);
  return lineChart(weeks.map((w) => ({ day: w.week, v: round1(w.avg) })), {
    label: `Weekly average weight over ${weeks.length} weeks, from ${fmtLb(first)} to ${fmtLb(last)} pounds.`,
    tip: (p) => `Week of ${fmtShort(p.day)} · ${fmtLb(p.v)} lb`,
    fmt: fmtLb,
  });
}

/* Protein: days this week at the target, and the average on days anything was logged. */

function proteinWeekCard(today) {
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(weekOf(today), i));
  const info = days.map((day) => {
    const rec = state.protein.days[day];
    const total = proteinTotal(rec);
    return { day, total, hit: total > 0 && total >= proteinTarget(day, rec), future: day > today };
  });
  const hits = info.filter((d) => d.hit).length;
  const logged = info.filter((d) => d.total > 0);
  const avg = logged.length ? Math.round(logged.reduce((a, d) => a + d.total, 0) / logged.length) : null;

  return el('section', { class: 'weight-card protein-card' },
    el('p', { class: 'eyebrow' }, 'Protein · this week'),
    el('p', { class: 'weight-avg' }, String(hits),
      el('span', { class: 'unit' }, ` ${hits === 1 ? 'day' : 'days'} at target`)),
    el('p', { class: 'weight-change' }, avg == null
      ? 'Nothing logged yet this week'
      : `Avg ${avg} g a day · ${logged.length} ${logged.length === 1 ? 'day' : 'days'} logged`),
    el('ul', { class: 'protein-week', 'aria-label': 'Protein each day this week' },
      ...info.map((d) => el('li', {
        class: [d.hit ? 'hit' : d.total ? 'some' : '', d.future && 'future', d.day === today && 'today'].filter(Boolean).join(' '),
        'aria-label': `${WEEKDAYS_LONG[weekday(d.day)]}: ${d.future ? 'still to come' : d.total ? `${d.total} grams${d.hit ? ', target hit' : ''}` : 'nothing logged'}`,
        title: d.total ? `${d.total} g` : '',
      },
        el('span', { class: 'dot', 'aria-hidden': 'true' }, d.hit ? icon('check') : null),
        el('span', { class: 'day', 'aria-hidden': 'true' }, WEEKDAYS[weekday(d.day)].slice(0, 1)),
      ))),
  );
}

/* Main lifts: the heaviest set of each session, over time. */

let liftPick = 0; // which of MAIN_LIFTS the Progress tab shows

/** [{ day, v (lb), r }]: the top set (heaviest; most reps breaks a tie) of each session with this
    lift. A day it was swapped out (say, dumbbells instead of the bar) isn't the lift, so it's left out. */
function topSets(name) {
  const key = norm(name);
  const ids = new Set(state.program.flatMap((s) => s.blocks.flat()).filter((x) => norm(x.name) === key).map((x) => x.id));
  const out = [];
  for (const day of Object.keys(state.workouts).sort()) {
    let best = null;
    const log = state.workouts[day];
    for (const [id, entry] of Object.entries(log.ex)) {
      const swap = log.swap[id];
      if (swap ? norm(swap) !== key : !ids.has(id) && norm(entry.name) !== key) continue;
      for (const set of entry.sets) {
        if (set && set.w && (!best || set.w > best.w || (set.w === best.w && set.r > best.r))) best = set;
      }
    }
    if (best) out.push({ day, v: best.w, r: best.r });
  }
  return out;
}

function liftCard() {
  const [name] = MAIN_LIFTS[liftPick];
  const sets = topSets(name);
  const latest = sets[sets.length - 1];
  const prev = sets[sets.length - 2];

  let change = `No ${name.toLowerCase()} logged yet`;
  if (latest && prev) {
    const diff = Math.round((latest.v - prev.v) * 10) / 10;
    change = diff === 0 ? 'Same as last time' : `${diff > 0 ? '▲' : '▼'} ${fmtW(Math.abs(diff))} lb from last time`;
  } else if (latest) change = 'First one logged';

  const card = el('section', { class: 'weight-card lift-card' },
    el('p', { class: 'eyebrow' }, 'Main lifts · top set'),
    el('div', { class: 'segmented four', role: 'radiogroup', 'aria-label': 'Lift' },
      ...MAIN_LIFTS.flatMap(([full, short], i) => [
        el('input', { type: 'radio', name: 'lift', id: `lift-${i}`, value: String(i), checked: i === liftPick }),
        el('label', { for: `lift-${i}`, title: full }, short),
      ])),
    el('p', { class: 'weight-avg' },
      latest ? fmtW(latest.v) : '–',
      latest ? el('span', { class: 'unit' }, ` lb × ${latest.r}`) : null),
    el('p', { class: 'weight-change' }, latest ? `${fmtShort(latest.day)} · ${change}` : change),
  );

  if (sets.length >= 2) {
    card.append(lineChart(sets, {
      label: `${name} top set over ${sets.length} sessions, from ${fmtW(sets[0].v)} to ${fmtW(latest.v)} pounds.`,
      tip: (p) => `${fmtShort(p.day)} · ${fmtW(p.v)} lb × ${p.r}`,
      fmt: fmtW,
      room: 2.5,
    }));
    card.append(el('details', { class: 'weeks' },
      el('summary', {}, 'Every session'),
      el('ul', { class: 'result-list' }, ...[...sets].reverse().map((x) => el('li', {},
        el('span', {}, fmtShort(x.day)),
        el('span', {}, `${fmtW(x.v)} lb × ${x.r}`),
      ))),
    ));
  } else if (sets.length) {
    card.append(el('p', { class: 'meta chart-note' }, 'The chart starts after two sessions.'));
  }
  return card;
}

/* Edit */

function renderEdit() {
  const page = $('#editView');
  page.replaceChildren();

  GROUPS.forEach((group, gi) => {
    const items = state.habits.filter((h) => h.group === group.id);
    page.append(el('section', { class: 'group' },
      groupTitle(group),
      items.length
        ? el('ul', { class: 'habits' }, ...items.map((h, i) => el('li', {}, editRow(h, {
          canUp: !(gi === 0 && i === 0),
          canDown: !(gi === GROUPS.length - 1 && i === items.length - 1),
        }))))
        : null,
      el('button', { type: 'button', class: 'add-btn', 'data-action': 'add', 'data-group': group.id }, `+ Add to ${group.label}`),
    ));
  });

  if (state.habits.some((h) => h.workout)) page.append(programSection());

  page.append(el('label', { class: 'name-card' },
    el('span', { class: 'field-label' }, 'Name'),
    el('input', { type: 'text', id: 'nameInput', value: state.name, maxlength: '40', autocomplete: 'given-name', enterkeyhint: 'done' }),
  ));

  page.append(el('div', { class: 'name-card setting-card' },
    el('label', { class: 'switch-row' },
      el('span', { class: 'field-label inline' }, 'iPhone timer'),
      el('input', { type: 'checkbox', class: 'switch', id: 'phoneTimerInput', role: 'switch', checked: state.phoneTimer }),
    ),
    el('p', { class: 'setting-note' }, `Missions also start a Clock timer with the “${SHORTCUT_NAME}” shortcut.`),
  ));

  page.append(el('label', { class: 'name-card setting-card target-card' },
    el('span', { class: 'field-label inline' }, 'Protein target'),
    el('span', { class: 'grams-input' },
      el('input', {
        type: 'number', id: 'proteinTargetInput', inputmode: 'numeric', min: String(PROTEIN_MIN), max: String(PROTEIN_MAX),
        step: '5', value: String(state.protein.target), enterkeyhint: 'done', 'aria-label': 'Protein target in grams a day',
      }),
      el('span', { 'aria-hidden': 'true' }, 'g')),
  ));

}

function editRow(h, { canUp, canDown }) {
  const type = h.kind === 'weight' ? 'Weigh-in' : h.minutes ? `${formatMinutes(h.minutes)} mission` : 'Instant';
  const days = scheduleOn(h, dayKey());
  const kind = days.length < 7 ? `${type} · ${daysText(days)}` : type;
  return el('div', { class: 'edit-row' },
    el('button', { type: 'button', class: 'edit-main', 'data-action': 'edit', 'data-id': h.id },
      el('span', { class: 'name' }, h.name),
      el('span', { class: 'meta' }, kind),
    ),
    el('button', {
      type: 'button', class: 'icon-btn', 'data-action': 'up', 'data-id': h.id,
      'aria-label': `Move ${h.name} up`, disabled: !canUp,
    }, icon('up')),
    el('button', {
      type: 'button', class: 'icon-btn', 'data-action': 'down', 'data-id': h.id,
      'aria-label': `Move ${h.name} down`, disabled: !canDown,
    }, icon('down')),
  );
}

/* Edit: Gym program. Each session folds open; exercises in a superset share a card. */

const openSessions = new Set(); // sessions unfolded in Edit (kept while the app is open)

function programSection() {
  return el('section', { class: 'group program' },
    el('h2', { class: 'group-title' }, el('span', { class: 'group-icon' }, icon('gym'), 'Gym program')),
    el('ul', { class: 'habits' }, ...state.program.map((s) => el('li', {}, sessionEdit(s)))),
  );
}

function sessionEdit(s) {
  const n = s.blocks.flat().length;
  const box = el('details', { class: 'session', open: openSessions.has(s.id) },
    el('summary', {},
      el('span', { class: 'body' },
        el('span', { class: 'name' }, s.name),
        el('span', { class: 'meta' }, `${WEEKDAYS_LONG[s.weekday]} · ${n} exercise${n === 1 ? '' : 's'}`)),
      el('span', { class: 'chev' }, icon('down')),
    ),
    el('ul', { class: 'blocks' }, ...s.blocks.map((b, i) => el('li', {}, blockEdit(s, b, i)))),
    el('button', { type: 'button', class: 'add-btn', 'data-action': 'ex-add', 'data-session': s.id }, '+ Add exercise'),
  );
  box.addEventListener('toggle', () => (box.open ? openSessions.add(s.id) : openSessions.delete(s.id)));
  return box;
}

function blockEdit(s, block, i) {
  const names = block.map((x) => x.name).join(' and ');
  return el('div', { class: 'block-edit' },
    el('div', { class: 'block-list' },
      block.length > 1 ? el('p', { class: 'block-tag' }, 'Superset') : null,
      ...block.map((ex) => el('button', { type: 'button', class: 'ex-row', 'data-action': 'ex-edit', 'data-session': s.id, 'data-ex': ex.id },
        el('span', { class: 'name' }, ex.name),
        el('span', { class: 'meta' }, targetText(ex), ex.rest ? ` · ${formatClock(ex.rest * 1000)} rest` : ''),
      )),
    ),
    el('button', {
      type: 'button', class: 'icon-btn', 'data-action': 'block-up', 'data-session': s.id, 'data-i': i,
      'aria-label': `Move ${names} up`, disabled: i === 0,
    }, icon('up')),
    el('button', {
      type: 'button', class: 'icon-btn', 'data-action': 'block-down', 'data-session': s.id, 'data-i': i,
      'aria-label': `Move ${names} down`, disabled: i === s.blocks.length - 1,
    }, icon('down')),
  );
}

function moveBlock(sessionId, i, dir) {
  const s = findSession(sessionId);
  const j = i + dir;
  if (!s || j < 0 || j >= s.blocks.length) return;
  [s.blocks[i], s.blocks[j]] = [s.blocks[j], s.blocks[i]];
  save();
  render();
  const again = document.querySelector(`[data-action="block-${dir < 0 ? 'up' : 'down'}"][data-session="${CSS.escape(sessionId)}"][data-i="${j}"]`);
  if (again && !again.disabled) again.focus({ preventScroll: true });
}

/** The little reward: the check pops, a ring ripples out and the card glows.
    Missions also show "Mission complete" in place of their stats for a moment
    (and the protein card "Target hit"). */
function flashDone(id, label) {
  const row = document.querySelector(`#todayView [data-id="${CSS.escape(id)}"]`);
  if (!row) return;
  row.classList.add('just-done');
  if (label) row.querySelector('.meta').replaceChildren(el('span', { class: 'complete-label' }, label));
  setTimeout(() => {
    if (!row.isConnected) return;
    row.classList.remove('just-done');
    if (label && view === 'today') render();
  }, label ? 2800 : 900);
}

/* ---------- Today: tapping ---------- */

$('#todayView').addEventListener('click', (e) => {
  const protein = e.target.closest('[data-protein]');
  if (protein) {
    const what = protein.dataset.protein;
    if (what === 'undo') undoProtein();
    else if (what === 'custom') openProteinSheet();
    else addProtein(Number(what));
    return;
  }
  const row = e.target.closest('.habit');
  if (!row) return;
  if (row.dataset.yesterday) tapYesterday(row.dataset.yesterday);
  else tapHabit(row.dataset.id, row.dataset.makeup || null);
});

/* A finished mission took real time, so one stray tap shouldn't throw it away:
   the first tap only asks "Tap again to uncheck" for a few seconds. */
let uncheckArmed = null; // id of the mission waiting for its second tap
let uncheckTimer = null;

function setUncheckArmed(id) {
  clearTimeout(uncheckTimer);
  uncheckArmed = id;
  if (id) uncheckTimer = setTimeout(() => setUncheckArmed(null), 3000);
  render();
}

function startMission(h, makeupFor = null) {
  const now = Date.now();
  h.timer = { start: now, end: now + h.minutes * 60_000, day: dayKey(), ...(makeupFor ? { makeupFor } : {}) };
  save();
  render();
  tick();
  if (state.phoneTimer) startPhoneTimer(h.minutes);
}

function tapHabit(id, makeupFor = null) {
  const h = findHabit(id);
  if (!h) return;
  const today = dayKey();
  const confirmed = uncheckArmed === id;
  if (uncheckArmed) setUncheckArmed(null);

  if (h.workout) {
    tapGym(h, makeupFor);
    return;
  }

  if (h.timer) {
    openMission(h);
    return;
  }

  if (makeupFor) {
    tapMakeup(h, makeupFor, confirmed);
    return;
  }

  if (h.kind === 'weight') {
    openWeighIn(h);
    return;
  }

  if (doneOn(h, today)) {
    if (h.minutes && !confirmed) {
      setUncheckArmed(id);
      return;
    }
    setDone(h, today, false);
    save();
    render();
    toast(`Unchecked ${h.name}`, 'Undo', () => {
      setDone(h, today, true);
      save();
      render();
      flashDone(h.id);
    });
    return;
  }

  if (h.minutes) {
    startMission(h);
    return;
  }

  setDone(h, today, true);
  save();
  render();
  flashDone(h.id);
}

/** Gym: start the mission (unless it's done or running) and open that day's workout.
    A weekend makeup opens the session that was missed. */
function tapGym(h, makeupFor) {
  if (h.timer) {
    openWorkout(h, h.timer.day, h.timer.makeupFor || null);
    return;
  }
  const today = dayKey();
  const done = makeupFor ? h.makeups[makeupFor] === today : doneOn(h, today);
  if (!done && h.minutes) startMission(h, makeupFor);
  openWorkout(h, today, makeupFor);
}

/** Weekend makeup: start it (or check it off), or uncheck one done today. */
function tapMakeup(h, missed, confirmed) {
  const today = dayKey();
  if (h.makeups[missed] === today) {
    if (h.minutes && !confirmed) {
      setUncheckArmed(h.id);
      return;
    }
    delete h.makeups[missed];
    save();
    render();
    toast(`Unchecked ${h.name} makeup`, 'Undo', () => {
      h.makeups[missed] = today;
      save();
      render();
      flashDone(h.id);
    });
    return;
  }
  if (h.minutes) {
    startMission(h, missed);
    return;
  }
  h.makeups[missed] = today;
  save();
  render();
  flashDone(h.id);
}

/* Weigh-in sheet: today's weight in pounds. Saving checks the habit off. */

const weightSheet = $('#weightSheet');
const weightInput = $('#weightValue');
let weighHabitId = null;
let weighDay = null;

function openWeighIn(h, day = dayKey()) {
  weighHabitId = h.id;
  weighDay = day;
  $('#weightTitle').textContent = day === dayKey() ? 'Weigh in' : 'Yesterday’s weight';
  const current = state.weights[day];
  weightInput.value = current != null ? fmtLb(current) : '';
  $('#weightError').textContent = '';
  $('#weightRemove').hidden = current == null;
  weightSheet.showModal();
  weightInput.focus();
}

$('#weightForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const lb = Number(weightInput.value.trim().replace(',', '.'));
  if (!Number.isFinite(lb) || lb < 50 || lb > 700) {
    $('#weightError').textContent = 'Enter your weight in pounds, like 182.4.';
    weightInput.focus();
    return;
  }
  const day = weighDay;
  const h = findHabit(weighHabitId);
  state.weights[day] = round1(lb);
  if (h) logDay(h, day, true);
  save();
  weightSheet.close();
  render();
  if (h) flashDone(rowId(h, day));
});

$('#weightRemove').addEventListener('click', () => {
  const day = weighDay;
  const h = findHabit(weighHabitId);
  delete state.weights[day];
  if (h) logDay(h, day, false);
  save();
  weightSheet.close();
  render();
});

$('#weightCancel').addEventListener('click', () => weightSheet.close());

/* ---------- Mission timers ----------
   A running mission is stored as an end time, so it stays correct while the
   phone is locked or the app is closed. Whenever the app is looked at, any
   mission whose end time has passed is checked off (for the day it started).
   There is no way to finish early: the time has to be put in. */

/* iPhone timer: web apps can't set the Clock timer themselves, so a mission hands its length to
   a Shortcut the user made once ("Habit Timer": one Start Timer action set to Shortcut Input
   minutes). That timer rings like any Clock timer, even with the phone locked or the app closed. */
const SHORTCUT_NAME = 'Habit Timer';

function startPhoneTimer(minutes) {
  location.href = `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}&input=text&text=${minutes}`;
}

function settleTimers() {
  const now = Date.now();
  const finished = [];

  for (const h of state.habits) {
    if (!h.timer || h.timer.end > now) continue;
    const { day, end, makeupFor } = h.timer;
    h.timer = null;
    if (makeupFor) h.makeups[makeupFor] = day; // counts as the missed session
    else logDay(h, day, true);
    finished.push({ h, day, late: now - end });
  }
  if (!finished.length) return;

  save();
  if (missionId && finished.some((f) => f.h.id === missionId)) closeMission();
  render();
  for (const f of finished) flashDone(rowId(f.h, f.day), 'Mission complete ✓');

  // Only chime if we caught the finish live (not when reopening the app later),
  // and not when the iPhone's own timer is about to ring for it.
  if (!state.phoneTimer && document.visibilityState === 'visible' && finished.some((f) => f.late < 5000)) celebrate();
}

let tickTimer = null;

function tick() {
  clearTimeout(tickTimer);
  settleTimers(); // first, so a mission that ran past 5am counts for the day it started
  settleRest();
  if (dayKey() !== renderedDay || partOfDay() !== themePart) render(); // new day or new part of the day
  updateCountdowns();
  updateSummary();
  const anyRunning = state.habits.some((h) => h.timer) || Boolean(rest);
  tickTimer = setTimeout(tick, anyRunning ? 250 : 15_000);
}

/* Mission sheet */

let missionId = null;

function openMission(h) {
  missionId = h.id;
  $('#missionName').textContent = h.name;
  updateCountdowns();
  $('#missionSheet').showModal();
}

function closeMission() {
  missionId = null;
  const sheet = $('#missionSheet');
  if (sheet.open) sheet.close();
}

$('#missionSheet').addEventListener('close', () => { missionId = null; });

$('#missionStop').addEventListener('click', () => {
  const h = findHabit(missionId);
  closeMission();
  if (!h || !h.timer) return;
  h.timer = null;
  save();
  render();
  toast(`Gave up: ${h.name}`);
});

$('#missionKeep').addEventListener('click', closeMission);

/* ---------- Gym workout ----------
   Opens on that day's session. Each set gets weight + reps, with last time's set beside it.
   ✓ logs a set (empty boxes take the gray numbers shown in them), then a rest countdown runs;
   in a superset, the rest starts once both exercises have that set logged. */

const workoutSheet = $('#workoutSheet');
let workout = null;           // { habitId, day, forDay, sessionId } while the workout is open
let workoutHistory = new Map(); // exercise id → last time's sets (fixed while the workout is open)
let rest = null;              // { end, total } while resting
let quitArmed = false;
let quitTimer = null;

function openWorkout(h, day, forDay) {
  const log = state.workouts[day];
  const session = (log && findSession(log.session)) || sessionFor(forDay || day);
  workout = { habitId: h.id, day, forDay, sessionId: session ? session.id : null };
  workoutHistory = new Map();
  rest = null;
  setQuitArmed(false);
  renderWorkout();
  if (!workoutSheet.open) workoutSheet.showModal();
  $('#workoutBody').scrollTop = 0;
}

/** Clean up first, so the close event doesn't redraw over a "Workout complete" flash. */
function closeWorkout() {
  workout = null;
  rest = null;
  setQuitArmed(false);
  if (workoutSheet.open) workoutSheet.close();
}

workoutSheet.addEventListener('close', () => {
  if (!workout || workoutSheet.open) return; // already handled, or a late event after it reopened
  closeWorkout(); // closed with Escape or the backdrop
  render();
});

$('#workoutClose').addEventListener('click', () => {
  closeWorkout();
  render();
});

const workoutSession = () => (workout ? findSession(workout.sessionId) : null);
const workoutLog = () => (workout ? state.workouts[workout.day] || null : null);

/** The alternative being done instead of `ex` today, or null. */
const swapFor = (ex) => (workoutLog() && workoutLog().swap[ex.id]) || null;

function lastTime(ex) {
  const swap = swapFor(ex);
  const key = `${ex.id}|${swap ? norm(swap) : ''}`;
  if (!workoutHistory.has(key)) workoutHistory.set(key, exerciseHistory(ex, workout.day, swap));
  return workoutHistory.get(key);
}

function ensureLog(session) {
  if (!state.workouts[workout.day]) {
    state.workouts[workout.day] = { session: session.id, name: session.name, for: workout.forDay, finished: null, ex: {}, swap: {} };
  }
  return state.workouts[workout.day];
}

const workoutDone = (h) => (workout.forDay ? h.makeups[workout.forDay] === workout.day : doneOn(h, workout.day));

/** The Gym mission running for the workout that's open (not today's, when yesterday's is open). */
const workoutTimer = (h) => (h.timer && h.timer.day === workout.day
  && (h.timer.makeupFor || null) === (workout.forDay || null) ? h.timer : null);

function renderWorkout() {
  const h = findHabit(workout.habitId);
  const session = workoutSession();
  $('#workoutTitle').textContent = session ? session.name : h.name;
  const body = $('#workoutBody');
  body.replaceChildren();
  if (!session || !session.blocks.length) {
    body.append(el('p', { class: 'empty' }, 'No exercises in this session yet. Add them in Edit, under Gym program.'));
  } else {
    for (const block of session.blocks) {
      body.append(el('section', { class: 'block' },
        block.length > 1 ? el('p', { class: 'block-tag' }, 'Superset') : null,
        ...block.map(exerciseCard),
      ));
    }
  }
  paintWorkoutHead();
  paintRest();
}

function exerciseCard(ex) {
  const note = progressionNote(ex, lastTime(ex));
  const log = workoutLog();
  const entry = log && log.ex[ex.id];
  const rows = Math.max(ex.sets, entry ? entry.sets.length : 0);
  const unit = ex.unit === 'sec' ? 'Sec' : 'Reps';
  const swap = swapFor(ex);
  const shown = swap || ex.name;
  const card = el('div', { class: `ex${swap ? ' is-swapped' : ''}`, 'data-ex': ex.id },
    el('div', { class: 'ex-head' },
      el('span', { class: 'name' }, shown),
      el('button', { type: 'button', class: 'swap-btn', 'data-action': 'swap', 'aria-label': `Swap ${shown}` }, 'Swap')),
    el('p', { class: 'ex-target' }, targetText(ex), swap ? ` · in place of ${ex.name}` : ''),
    note ? el('p', { class: 'ex-note', title: 'Every set hit the top of the range last time.' }, note) : null,
    el('div', { class: 'sets' },
      el('div', { class: 'set-labels', 'aria-hidden': 'true' },
        el('span', {}, 'Set'), el('span', {}, 'lb'), el('span', {}, unit), el('span', {}, 'Last'), el('span')),
      ...Array.from({ length: rows }, (_, i) => el('div', { class: 'set-row', 'data-i': i },
        el('span', { class: 'set-n' }, String(i + 1)),
        el('input', { type: 'text', class: 'set-w', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'next', 'aria-label': `${shown}, set ${i + 1}, pounds` }),
        el('input', { type: 'text', class: 'set-r', inputmode: 'numeric', autocomplete: 'off', enterkeyhint: 'done', 'aria-label': `${shown}, set ${i + 1}, ${unit.toLowerCase()}` }),
        el('span', { class: 'set-last' }),
        el('button', { type: 'button', class: 'set-check' }, icon('check')),
      )),
    ),
  );
  paintSets(card, ex);
  return card;
}

/** Fill in one exercise's set rows: logged values, gray suggestions, last time, ✓ state. */
function paintSets(card, ex) {
  const log = workoutLog();
  const entry = log && log.ex[ex.id];
  const last = lastTime(ex);
  const lastW = last ? [...last.sets].reverse().find((x) => x && x.w) : null; // for a set last time didn't have
  let prevW = null;
  let prevR = null;
  card.querySelectorAll('.set-row').forEach((row, i) => {
    const done = entry && entry.sets[i];
    const was = last && last.sets[i];
    const w = row.querySelector('.set-w');
    const r = row.querySelector('.set-r');
    row.classList.toggle('is-logged', Boolean(done));
    row.classList.remove('needs');
    if (done) {
      w.value = done.w ? fmtW(done.w) : '';
      r.value = String(done.r);
    }
    // Gray suggestions: this workout's previous set, else last time's same set (or last time's last weight).
    const wHint = prevW != null ? prevW : was && was.w ? was.w : lastW ? lastW.w : null;
    const rHint = was ? was.r : prevR;
    w.placeholder = wHint ? fmtW(wHint) : '';
    r.placeholder = rHint ? String(rHint) : '';
    if (done) { prevW = done.w; prevR = done.r; }
    row.querySelector('.set-last').textContent = was ? setText(was, ex) : '–';
    const check = row.querySelector('.set-check');
    check.setAttribute('aria-pressed', String(Boolean(done)));
    check.setAttribute('aria-label', done ? `Set ${i + 1} logged. Tap to undo.` : `Log set ${i + 1}`);
  });
}

/** Pounds: blank or 0 = bodyweight (null). undefined = not a number. */
function parseWeight(text) {
  if (!text) return null;
  const lb = Number(text.replace(',', '.'));
  if (!Number.isFinite(lb) || lb < 0 || lb > 2000) return undefined;
  return lb ? Math.round(lb * 10) / 10 : null;
}

function parseCount(text) {
  const n = Number(text);
  return Number.isInteger(n) && n > 0 && n < 1000 ? n : 0;
}

function toggleSet(row) {
  const card = row.closest('.ex');
  const session = workoutSession();
  const ex = findExercise(session, card.dataset.ex);
  if (!ex) return;
  const i = Number(row.dataset.i);
  const log = ensureLog(session);
  const entry = log.ex[ex.id] || (log.ex[ex.id] = { name: ex.name, sets: [] });

  if (entry.sets[i]) { // undo: the numbers stay in the boxes to fix and log again
    entry.sets[i] = null;
    while (entry.sets.length && !entry.sets[entry.sets.length - 1]) entry.sets.pop();
    if (!entry.sets.length) delete log.ex[ex.id];
    save();
    paintSets(card, ex);
    return;
  }

  const wInput = row.querySelector('.set-w');
  const rInput = row.querySelector('.set-r');
  const w = parseWeight(wInput.value.trim() || wInput.placeholder);
  const r = parseCount(rInput.value.trim() || rInput.placeholder);
  if (w === undefined || !r) {
    row.classList.add('needs');
    (w === undefined ? wInput : rInput).focus();
    return;
  }
  for (let k = 0; k < i; k++) if (entry.sets[k] === undefined) entry.sets[k] = null;
  entry.sets[i] = { w, r };
  entry.name = ex.name;
  save();
  if (document.activeElement && card.contains(document.activeElement)) document.activeElement.blur(); // drop the keyboard
  paintSets(card, ex);
  restAfter(session, ex, i);
}

/** Rest once every exercise in the block has this set logged (both halves of a superset),
    unless that was the last set of the whole workout. */
function restAfter(session, ex, i) {
  const log = workoutLog();
  const has = (x, k) => Boolean(log.ex[x.id] && log.ex[x.id].sets[k]);
  const block = session.blocks.find((b) => b.includes(ex));
  if (!block.filter((x) => x.sets > i).every((x) => has(x, i))) return;
  const left = session.blocks.flat().some((x) => Array.from({ length: x.sets }, (_, k) => k).some((k) => !has(x, k)));
  if (!left) return;
  const seconds = Math.max(...block.map((x) => restFor(x, block)));
  rest = { end: Date.now() + seconds * 1000, total: seconds * 1000 };
  paintRest();
  tick();
}

function paintRest() {
  const bar = $('#restBar');
  bar.hidden = !rest;
  if (!rest) return;
  const left = rest.end - Date.now();
  $('#restTime').textContent = formatClock(left);
  bar.style.setProperty('--p', String(Math.min(1, Math.max(0, left / rest.total))));
}

/** Rest's over: chime (if we caught it live) and hide the bar. */
function settleRest() {
  if (!rest || rest.end > Date.now()) return;
  const late = Date.now() - rest.end;
  rest = null;
  paintRest();
  if (late < 3000 && document.visibilityState === 'visible') celebrate();
}

$('#restSkip').addEventListener('click', () => {
  rest = null;
  paintRest();
});

$('#workoutBody').addEventListener('click', (e) => {
  const check = e.target.closest('.set-check');
  if (check) toggleSet(check.closest('.set-row'));
  const swap = e.target.closest('[data-action="swap"]');
  if (swap) openSwap(swap.closest('.ex').dataset.ex);
});

/* Swap: do a saved alternative today (the equipment's taken). Its sets are saved under the
   original exercise; "Last" and the add-weight note compare it with the same alternative. */

const swapSheet = $('#swapSheet');
let swapExId = null;

function openSwap(exId) {
  const ex = findExercise(workoutSession(), exId);
  if (!ex) return;
  swapExId = ex.id;
  const current = swapFor(ex);
  $('#swapTitle').textContent = `Swap ${ex.name}`;
  $('#swapNote').textContent = `Just for today. Sets are saved under ${ex.name}.`;
  const option = (name, original) => {
    const on = original ? !current : Boolean(current) && norm(current) === norm(name);
    return el('li', {}, el('button', {
      type: 'button', class: `swap-option${on ? ' is-on' : ''}`, 'aria-pressed': String(on), 'data-name': original ? '' : name,
    },
      el('span', { class: 'name' }, name, original ? el('span', { class: 'tag' }, 'Original') : null),
      el('span', { class: 'swap-mark', 'aria-hidden': 'true' }, on ? icon('check') : null)));
  };
  $('#swapList').replaceChildren(option(ex.name, true), ...ex.alts.map((a) => option(a, false)));
  $('#swapNew').value = '';
  swapSheet.showModal();
}

/** Use `name` instead of the exercise today (empty name = back to the original). */
function applySwap(name) {
  const session = workoutSession();
  const ex = findExercise(session, swapExId);
  if (!ex) return;
  const log = ensureLog(session);
  if (name && norm(name) !== norm(ex.name)) log.swap[ex.id] = name;
  else delete log.swap[ex.id];
  save();
  swapSheet.close();
  const card = document.querySelector(`#workoutBody .ex[data-ex="${CSS.escape(ex.id)}"]`);
  if (card) card.replaceWith(exerciseCard(ex));
}

$('#swapList').addEventListener('click', (e) => {
  const btn = e.target.closest('.swap-option');
  if (btn) applySwap(btn.dataset.name);
});

// Something else: saved as a new alternative for next time too, then used today.
$('#swapAdd').addEventListener('submit', (e) => {
  e.preventDefault();
  const ex = findExercise(workoutSession(), swapExId);
  const name = $('#swapNew').value.trim().replace(/\s+/g, ' ').slice(0, 60);
  if (!ex || !name) return;
  if (norm(name) !== norm(ex.name)) ex.alts = cleanAlts([...ex.alts, name], ex.name);
  applySwap(name);
});

$('#swapCancel').addEventListener('click', () => swapSheet.close());

$('#workoutBody').addEventListener('input', (e) => {
  const row = e.target.closest('.set-row');
  if (row) row.classList.remove('needs');
});

// Enter in pounds jumps to reps; Enter in reps logs the set.
$('#workoutBody').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const row = e.target.closest('.set-row');
  if (!row) return;
  e.preventDefault();
  if (e.target.classList.contains('set-w')) row.querySelector('.set-r').focus();
  else if (!row.classList.contains('is-logged')) toggleSet(row);
  else e.target.blur();
});

// Fixing a set that's already logged saves right away (a bad number goes back to what was saved).
$('#workoutBody').addEventListener('change', (e) => {
  const row = e.target.closest('.set-row');
  if (!row || !row.classList.contains('is-logged')) return;
  const card = row.closest('.ex');
  const ex = findExercise(workoutSession(), card.dataset.ex);
  const entry = workoutLog() && workoutLog().ex[card.dataset.ex];
  const i = Number(row.dataset.i);
  if (!ex || !entry || !entry.sets[i]) return;
  const w = parseWeight(row.querySelector('.set-w').value.trim());
  const r = parseCount(row.querySelector('.set-r').value.trim());
  if (w !== undefined && r) {
    entry.sets[i] = { w, r };
    save();
  }
  paintSets(card, ex);
});

/** Top of the workout: the mission countdown, or Done ✓, and which buttons apply. */
function paintWorkoutHead() {
  if (!workout) return;
  const h = findHabit(workout.habitId);
  if (!h) { closeWorkout(); return; }
  const done = workoutDone(h);
  const timer = workoutTimer(h);
  const running = Boolean(timer);
  $('#workoutDay').textContent = workout.forDay
    ? `Makeup for ${WEEKDAYS_LONG[weekday(workout.forDay)]}`
    : workout.day === dayKey() ? WEEKDAYS_LONG[weekday(workout.day)] : `Yesterday · ${WEEKDAYS_LONG[weekday(workout.day)]}`;
  const time = $('#workoutTime');
  time.classList.toggle('is-done', done && !running);
  time.textContent = running ? formatClock(timer.end - Date.now()) : done ? 'Done ✓' : '';
  const bar = $('#workoutProgress');
  bar.hidden = !running;
  if (running) {
    const span = Math.max(1, timer.end - timer.start);
    bar.style.setProperty('--p', String(Math.min(1, Math.max(0, 1 - (timer.end - Date.now()) / span))));
  }
  const quit = $('#workoutQuit');
  quit.hidden = !running && !done;
  quit.classList.toggle('armed', quitArmed);
  quit.textContent = quitArmed ? 'Tap again' : running ? 'Give up' : 'Uncheck';
  $('#workoutFinish').hidden = done && !running;
}

function setQuitArmed(on) {
  clearTimeout(quitTimer);
  quitArmed = on;
  if (on) quitTimer = setTimeout(() => setQuitArmed(false), 3000);
  paintWorkoutHead();
}

/** Finish: Gym counts for the day (or for the missed day) even with time left on the mission. */
$('#workoutFinish').addEventListener('click', () => {
  if (!workout) return;
  const h = findHabit(workout.habitId);
  if (!h) return;
  const { day, forDay } = workout;
  const session = workoutSession();
  const log = session ? ensureLog(session) : null;
  const timerWas = workoutTimer(h);
  if (log) log.finished = Date.now();
  if (timerWas) h.timer = null;
  if (forDay) h.makeups[forDay] = day;
  else logDay(h, day, true);
  save();
  closeWorkout();
  render();
  flashDone(rowId(h, day), 'Workout complete ✓');
  celebrate();
  toast(`${h.name} done`, 'Undo', () => {
    if (forDay) delete h.makeups[forDay];
    else logDay(h, day, false);
    if (timerWas && timerWas.end > Date.now()) h.timer = timerWas; // the mission picks up where it was
    if (log) log.finished = null;
    save();
    render();
    tick();
  });
});

/** Give up (mission running) or Uncheck (done): both take a second tap. Logged sets stay. */
$('#workoutQuit').addEventListener('click', () => {
  if (!workout) return;
  if (!quitArmed) {
    setQuitArmed(true);
    return;
  }
  const h = findHabit(workout.habitId);
  const { day, forDay } = workout;
  const running = h && workoutTimer(h);
  closeWorkout();
  if (!h) return;
  if (running) {
    h.timer = null;
    save();
    render();
    toast(`Gave up: ${h.name}`);
    return;
  }
  const log = state.workouts[day];
  const finished = log ? log.finished : null;
  if (forDay) delete h.makeups[forDay];
  else logDay(h, day, false);
  if (log) log.finished = null;
  save();
  render();
  toast(`Unchecked ${h.name}`, 'Undo', () => {
    if (forDay) h.makeups[forDay] = day;
    else logDay(h, day, true);
    if (log) log.finished = finished;
    save();
    render();
    flashDone(rowId(h, day));
  });
});

/* Results sheet: shown once when a habit's 66 days end. Built at 90%+; otherwise offers a new round. */

let resultsHabitId = null;

function openResults() {
  const sheet = $('#resultsSheet');
  if (sheet.open || document.querySelector('dialog[open]')) return;
  const h = findHabit(state.resultsToShow[0]);
  const r = h && lastResult(h);
  if (!r) {
    state.resultsToShow.shift();
    save();
    return;
  }
  resultsHabitId = h.id;
  $('#resultsRange').textContent = `66 days · ${fmtShort(r.start)} – ${fmtShort(r.end)}`;
  $('#resultsTitle').textContent = h.name;
  const pct = $('#resultsPct');
  pct.textContent = pctText(r.pct);
  pct.className = `hero-pct ${scoreClass(r.pct)}`;
  $('#resultsCounts').textContent = `${r.built ? 'Built ✓ · ' : ''}${r.done} of ${r.scheduled} days`;
  $('#resultsRestart').hidden = r.built;
  $('#resultsClose').textContent = r.built ? 'Done' : 'Not now';
  sheet.showModal();
}

/** Take the habit off the to-show list right away, so nothing can show its sheet twice. */
function closeResults() {
  state.resultsToShow = state.resultsToShow.filter((id) => id !== resultsHabitId);
  resultsHabitId = null;
  save();
  const sheet = $('#resultsSheet');
  if (sheet.open) sheet.close();
}

$('#resultsRestart').addEventListener('click', () => {
  const h = findHabit(resultsHabitId);
  closeResults();
  if (h) startNewRound(h);
});
$('#resultsClose').addEventListener('click', closeResults);
$('#resultsSheet').addEventListener('close', () => {
  if (resultsHabitId) closeResults(); // closed some other way (Escape, tapping outside)
  queueResults();                     // then the next habit that finished, if any
});

/** Show the next finished habit after a short pause (never in the middle of another sheet). */
function queueResults() {
  if (state.resultsToShow.length) setTimeout(openResults, 350);
}

/* Progress: "Start new 66 days" on a habit that ended below 90% */

$('#progressView').addEventListener('change', (e) => {
  if (e.target.name !== 'lift') return;
  liftPick = Number(e.target.value) || 0;
  $('.lift-card').replaceWith(liftCard());
  const again = document.getElementById(`lift-${liftPick}`);
  if (again) again.focus({ preventScroll: true });
});

$('#progressView').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action="restart"]');
  const h = btn && findHabit(btn.dataset.id);
  if (h) startNewRound(h);
});

/* ---------- Tabs ---------- */

$('#tabToday').prepend(icon('today'));
$('#tabProgress').prepend(icon('progress'));
for (const tab of document.querySelectorAll('.tab')) {
  tab.addEventListener('click', () => {
    if (tab.dataset.tab === 'today' && view === 'today') return;
    show(tab.dataset.tab);
  });
}

/* ---------- Edit mode ---------- */

$('#editToggle').addEventListener('click', () => show(view === 'edit' ? 'today' : 'edit'));

/* ---------- Night mode ---------- */

$('#nightToggle').append(icon('night'));
$('#nightToggle').addEventListener('click', () => {
  state.nightMode = !state.nightMode;
  save();
  applyTheme();
});

$('#editView').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const { action, id, group } = btn.dataset;
  if (action === 'add') openHabitSheet(null, group);
  else if (action === 'edit') openHabitSheet(findHabit(id));
  else if (action === 'up' || action === 'down') move(id, action === 'up' ? -1 : 1);
  else if (action === 'ex-add') openExerciseSheet(btn.dataset.session, null);
  else if (action === 'ex-edit') openExerciseSheet(btn.dataset.session, btn.dataset.ex);
  else if (action === 'block-up' || action === 'block-down') moveBlock(btn.dataset.session, Number(btn.dataset.i), action === 'block-up' ? -1 : 1);
});

$('#editView').addEventListener('change', (e) => {
  if (e.target.id === 'proteinTargetInput') {
    const grams = Math.round(Number(e.target.value));
    if (grams >= PROTEIN_MIN && grams <= PROTEIN_MAX) {
      state.protein.target = grams;
      const rec = state.protein.days[dayKey()];
      if (rec) rec.target = grams; // today follows the new target; past days keep theirs
      save();
      toast(`Protein target: ${grams} g`);
    }
    e.target.value = String(state.protein.target); // a number out of range goes back
    return;
  }
  if (e.target.id === 'phoneTimerInput') {
    state.phoneTimer = e.target.checked;
    save();
    return;
  }
  if (e.target.id !== 'nameInput') return;
  state.name = e.target.value.trim().replace(/\s+/g, ' ').slice(0, 40);
  save();
});

/** Move a habit one step; at the edge of a group it hops into the neighbouring group. */
function move(id, dir) {
  const list = state.habits;
  const i = list.findIndex((h) => h.id === id);
  if (i < 0) return;
  const h = list[i];
  const neighbour = list[i + dir];

  if (neighbour && neighbour.group === h.group) {
    [list[i], list[i + dir]] = [list[i + dir], list[i]];
  } else {
    const gi = GROUP_IDS.indexOf(h.group) + dir;
    if (gi < 0 || gi >= GROUP_IDS.length) return;
    h.group = GROUP_IDS[gi]; // stable sort puts it at the near edge of that group
    normalize(list);
  }
  save();
  render();

  // Keep focus on the same arrow so repeated taps keep moving the habit.
  const again = document.querySelector(`[data-action="${dir < 0 ? 'up' : 'down'}"][data-id="${CSS.escape(id)}"]`);
  if (again && !again.disabled) again.focus({ preventScroll: true });
}

/* Habit sheet (add / edit) */

const sheet = $('#habitSheet');
const form = $('#habitForm');
const nameInput = $('#habitName');
const timedInput = $('#habitTimed');
const minutesInput = $('#habitMinutes');
const deleteBtn = $('#deleteBtn');
let sheetHabitId = null;

const dayInputs = [...document.querySelectorAll('#dayPicker input')];

function openHabitSheet(h, group = 'morning') {
  sheetHabitId = h ? h.id : null;
  $('#habitSheetTitle').textContent = h ? 'Edit habit' : 'New habit';
  nameInput.value = h ? h.name : '';
  form.elements.group.value = h ? h.group : group;
  const days = h ? scheduleOn(h, dayKey()) : EVERY_DAY;
  for (const input of dayInputs) input.checked = days.includes(Number(input.value));
  $('#timedField').hidden = Boolean(h && h.kind === 'weight'); // a weigh-in is never a mission
  timedInput.checked = Boolean(h && h.minutes);
  minutesInput.value = h && h.minutes ? h.minutes : 10;
  $('#formError').textContent = '';
  deleteBtn.hidden = !h;
  deleteBtn.classList.remove('armed');
  deleteBtn.textContent = 'Delete';
  syncMinutesRow();
  sheet.showModal();
  if (!h) nameInput.focus();
}

function syncMinutesRow() {
  $('#minutesRow').hidden = !timedInput.checked;
}

timedInput.addEventListener('change', syncMinutesRow);

function stepMinutes(delta) {
  const current = Math.round(Number(minutesInput.value)) || 0;
  const step = (delta > 0 ? current >= 30 : current > 30) ? 5 : 1;
  minutesInput.value = Math.min(600, Math.max(1, current + delta * step));
}
$('#minusBtn').addEventListener('click', () => stepMinutes(-1));
$('#plusBtn').addEventListener('click', () => stepMinutes(1));

$('#cancelBtn').addEventListener('click', () => sheet.close());

// Tap the dimmed backdrop to close any sheet.
for (const d of document.querySelectorAll('dialog.sheet')) {
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = nameInput.value.trim().replace(/\s+/g, ' ');
  const group = form.elements.group.value;
  const error = $('#formError');

  if (!name) {
    error.textContent = 'Give the habit a name.';
    nameInput.focus();
    return;
  }

  const days = dayInputs.filter((i) => i.checked).map((i) => Number(i.value)).sort();
  if (!days.length) {
    error.textContent = 'Pick at least one day.';
    return;
  }

  const existing = sheetHabitId && findHabit(sheetHabitId);
  const isWeight = Boolean(existing && existing.kind === 'weight');

  let minutes = null;
  if (timedInput.checked && !isWeight) {
    minutes = Math.round(Number(minutesInput.value));
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 600) {
      error.textContent = 'Use a duration between 1 and 600 minutes.';
      minutesInput.focus();
      return;
    }
  }

  const today = dayKey();
  if (existing) {
    existing.name = name;
    if (existing.group !== group) {
      // Moving to another group: place it at the end of that group.
      state.habits = state.habits.filter((h) => h !== existing);
      state.habits.push(existing);
      existing.group = group;
    }
    existing.minutes = minutes;
    if (!minutes) existing.timer = null; // duration removed: cancel any running mission
    // New days apply from today on; past days keep the schedule they had.
    if (scheduleOn(existing, today).join() !== days.join()) {
      const last = existing.schedule[existing.schedule.length - 1];
      if (last.from === today) last.days = days;
      else existing.schedule.push({ from: today, days });
    }
  } else {
    // A new "Gym" habit opens the workout log, unless another habit already does.
    const workout = /\bgym\b/i.test(name) && !state.habits.some((h) => h.workout);
    state.habits.push(makeHabit(name, group, minutes, today, { scheduleDays: days, workout }));
  }

  normalize(state.habits);
  save();
  sheet.close();
  render();
});

deleteBtn.addEventListener('click', () => {
  if (!deleteBtn.classList.contains('armed')) {
    deleteBtn.classList.add('armed');
    deleteBtn.textContent = 'Tap again to delete';
    return;
  }
  const h = findHabit(sheetHabitId);
  if (h) {
    state.habits = state.habits.filter((x) => x !== h);
    // Keep its history on record.
    state.removed.push({ name: h.name, added: h.added, removed: dayKey(), days: h.days, makeups: h.makeups, results: h.results });
    state.resultsToShow = state.resultsToShow.filter((id) => id !== h.id);
    save();
    toast(`Deleted ${h.name}`);
  }
  sheet.close();
  render();
});

/* Exercise sheet (add / edit an exercise in a Gym session) */

const exSheet = $('#exerciseSheet');
const exForm = $('#exerciseForm');
const exDelete = $('#exDelete');
let exEdit = null; // { sessionId, exId (null for a new one) }

const findExercise = (s, id) => (s ? s.blocks.flat().find((x) => x.id === id) || null : null);
const blockIndex = (s, ex) => s.blocks.findIndex((b) => b.includes(ex));

/** Who the superset switch pairs with: the other exercise in its pair, or else the single
    exercise right after it (or right before it). null when there's nobody to pair with. */
function supersetPartner(s, ex) {
  const i = ex ? blockIndex(s, ex) : s.blocks.length; // a new exercise goes at the end
  const block = s.blocks[i];
  if (block && block.length > 1) return { ex: block.find((x) => x !== ex), paired: true };
  const next = s.blocks[i + 1];
  const prev = s.blocks[i - 1];
  if (next && next.length === 1) return { ex: next[0], paired: false, after: true };
  if (prev && prev.length === 1) return { ex: prev[0], paired: false, after: false };
  return null;
}

function openExerciseSheet(sessionId, exId) {
  const s = findSession(sessionId);
  if (!s) return;
  const ex = findExercise(s, exId);
  exEdit = { sessionId, exId: ex ? ex.id : null };
  $('#exerciseSheetTitle').textContent = ex ? 'Edit exercise' : `New exercise · ${s.name}`;
  $('#exName').value = ex ? ex.name : '';
  $('#exSets').value = ex ? ex.sets : 3;
  $('#exMin').value = ex ? ex.min : 8;
  $('#exMax').value = ex ? ex.max : 12;
  exForm.elements.unit.value = ex ? ex.unit : 'reps';
  exForm.elements.rest.value = ex && ex.rest ? String(ex.rest) : 'auto';
  $('#exAlts').value = ex ? ex.alts.join(', ') : '';
  $('#exLower').checked = Boolean(ex && ex.lower);
  const partner = supersetPartner(s, ex);
  $('#supersetField').hidden = !partner;
  $('#exSuperset').checked = Boolean(partner && partner.paired);
  $('#supersetNote').textContent = partner ? `With ${partner.ex.name}` : '';
  $('#exError').textContent = '';
  exDelete.hidden = !ex;
  exDelete.classList.remove('armed');
  exDelete.textContent = 'Delete';
  exSheet.showModal();
  if (!ex) $('#exName').focus();
}

function stepSets(delta) {
  const input = $('#exSets');
  input.value = Math.min(10, Math.max(1, (Math.round(Number(input.value)) || 0) + delta));
}
$('#setsMinus').addEventListener('click', () => stepSets(-1));
$('#setsPlus').addEventListener('click', () => stepSets(1));
$('#exCancel').addEventListener('click', () => exSheet.close());

exForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const error = $('#exError');
  const s = findSession(exEdit && exEdit.sessionId);
  if (!s) { exSheet.close(); return; }

  const name = $('#exName').value.trim().replace(/\s+/g, ' ');
  const sets = Math.round(Number($('#exSets').value));
  const min = Math.round(Number($('#exMin').value));
  const maxRaw = $('#exMax').value.trim();
  const max = maxRaw ? Math.round(Number(maxRaw)) : min;
  if (!name) {
    error.textContent = 'Give the exercise a name.';
    $('#exName').focus();
    return;
  }
  if (!(sets >= 1 && sets <= 10)) {
    error.textContent = 'Use 1 to 10 sets.';
    return;
  }
  if (!(min >= 1 && min <= 999) || !(max >= min && max <= 999)) {
    error.textContent = 'Set a target like 8 to 12 (the top can match the bottom).';
    $('#exMin').focus();
    return;
  }

  const fields = {
    name,
    sets,
    min,
    max,
    unit: UNITS.includes(exForm.elements.unit.value) ? exForm.elements.unit.value : 'reps',
    rest: Number(exForm.elements.rest.value) ? nearestRest(Number(exForm.elements.rest.value)) : null, // 'auto' → null
    lower: $('#exLower').checked,
    alts: cleanAlts($('#exAlts').value.split(','), name),
  };
  let ex = findExercise(s, exEdit.exId);
  if (ex) Object.assign(ex, fields);
  else {
    ex = { id: uid(), ...fields };
    s.blocks.push([ex]);
  }

  // Superset on: join the partner shown in the sheet. Off: split the pair into two.
  const partner = supersetPartner(s, ex);
  const want = $('#exSuperset').checked && !$('#supersetField').hidden;
  if (partner) {
    const i = blockIndex(s, ex);
    if (partner.paired && !want) s.blocks.splice(i, 1, ...s.blocks[i].map((x) => [x]));
    else if (!partner.paired && want) {
      if (partner.after) s.blocks.splice(i, 2, [ex, partner.ex]);
      else s.blocks.splice(i - 1, 2, [partner.ex, ex]);
    }
  }

  openSessions.add(s.id);
  save();
  exSheet.close();
  render();
});

exDelete.addEventListener('click', () => {
  if (!exDelete.classList.contains('armed')) {
    exDelete.classList.add('armed');
    exDelete.textContent = 'Tap again to delete';
    return;
  }
  const s = findSession(exEdit && exEdit.sessionId);
  const ex = findExercise(s, exEdit && exEdit.exId);
  if (ex) {
    // Logged sets stay in the workout history.
    s.blocks = s.blocks.map((b) => b.filter((x) => x !== ex)).filter((b) => b.length);
    save();
  }
  exSheet.close();
  render();
});

/* ---------- App lifecycle ---------- */

// Any tap anywhere warms up audio so the finish chime is allowed to play later.
document.addEventListener('pointerdown', unlockAudio, { passive: true });

// Coming back to the app (unlocking the phone, switching back): catch up on timers and the date.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') tick();
});
window.addEventListener('pageshow', tick);

// Keep multiple open tabs in sync.
window.addEventListener('storage', (e) => {
  if (e.key !== STORAGE_KEY) return;
  // Another tab running a newer version saved data this code doesn't know: reload into the new code.
  try { if (savedVersion(JSON.parse(e.newValue)) > DATA_VERSION) { location.reload(); return; } } catch { /* ignore */ }
  state = load();
  render();
  tick();
});

save(); // writes the starting habits on first launch
tick(); // settles finished missions, then draws the screen

// Ask the browser not to clear our storage (mainly matters on Android).
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

/* ---------- Offline + automatic updates ----------
   The service worker keeps a copy of the app for offline use. Whenever the app is opened
   or brought back to the screen, it checks GitHub for changed files; if there are any,
   it swaps them in and the page reloads into the new version. */

if ('serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  let lastCheck = 0;

  // Reload into the new version, but never mid-action: wait for sheets to close and typing to stop.
  const reloadWhenIdle = () => {
    if (reloading) return;
    const open = [...document.querySelectorAll('dialog[open]')];
    if (open.length) {
      open.forEach((d) => d.addEventListener('close', reloadWhenIdle, { once: true }));
      return;
    }
    const active = document.activeElement;
    if (active && active.matches('input')) {
      active.addEventListener('blur', reloadWhenIdle, { once: true });
      return;
    }
    reloading = true;
    location.reload();
  };

  const checkForUpdate = () => {
    const worker = navigator.serviceWorker.controller;
    if (!worker || Date.now() - lastCheck < 60_000) return; // at most once a minute
    lastCheck = Date.now();
    navigator.serviceWorker.getRegistration().then((reg) => reg && reg.update()).catch(() => {});
    const channel = new MessageChannel();
    channel.port1.onmessage = (e) => { if (e.data && e.data.updated) reloadWhenIdle(); };
    worker.postMessage({ type: 'check-update' }, [channel.port2]);
  };

  // sw.js itself changed and the new worker took over: reload into it (not on first install).
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) reloadWhenIdle(); });

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(checkForUpdate).catch(() => { /* no offline support (e.g. plain http) */ });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkForUpdate();
  });
}
