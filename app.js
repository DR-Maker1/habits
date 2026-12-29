'use strict';

/* =========================================================
   Habits: a strict 66-day habit tracker.
   Each habit is due on its scheduled days and gets its own
   66-day window from the day it was added. A day you miss
   stays missed; nothing resets, it only lowers that habit's
   completion %. Finish a window at 90%+ and the habit is Built.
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
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const GYM_DAYS = [1, 2, 4, 5]; // Mon, Tue, Thu, Fri

const STARTING_HABITS = [
  ['Contacts in + brush teeth + retainer', 'morning', 5],
  ['Weigh in', 'morning', null, { kind: 'weight' }],
  ['Creatine', 'morning', null],
  ['Stretch', 'morning', 10],
  ['Read', 'morning', 20],
  ['Gym', 'midday', 60, { scheduleDays: GYM_DAYS, makeup: true }],
  ['Contacts out + brush teeth + retainer', 'night', 5],
];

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
};

/* ---------- Small helpers ---------- */

const $ = (sel) => document.querySelector(sel);

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** Local calendar day as YYYY-MM-DD. These strings sort in date order. */
function dayKey(d = new Date()) {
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

function minutesToMidnight() {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.max(1, Math.ceil((midnight - now) / 60_000));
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
 */
function makeHabit(name, group, minutes, added = dayKey(), { kind = 'check', scheduleDays = EVERY_DAY, makeup = false } = {}) {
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
  };
}

/* ---------- Saved data versions ----------
   DATA_VERSION is the shape of what's saved under STORAGE_KEY. Whenever that shape changes:
   1. bump DATA_VERSION,
   2. add a step to MIGRATIONS that turns the previous version into the new one,
   3. update clean() to the new shape.
   Before migrating, the old data is copied to `habits.v1.backup-v<old version>`, so progress
   can always be recovered. Never rename STORAGE_KEY: that would strand the saved data. */
const DATA_VERSION = 5;

const MIGRATIONS = {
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

function clean(data) {
  const today = dayKey();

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
            day: isDayKey(t.day) ? t.day : dayKey(new Date(t.start)),
            ...(isDayKey(t.makeupFor) ? { makeupFor: t.makeupFor } : {}),
          }
          : null,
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
  $('#dateLabel').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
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
  page.replaceChildren();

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

  updateSummary();
  updateCountdowns();
}

function updateSummary() {
  if (view !== 'today') return;
  const today = dayKey();
  // Quiet by default: only says something when everything's done, or in the last 3 hours.
  // Optional makeups don't count.
  const due = state.habits.filter((h) => isDue(h, today));
  const left = due.filter((h) => !doneOn(h, today)).length;
  const mins = minutesToMidnight();
  const summary = $('#summary');
  let text = '';
  if (due.length && !left) text = 'All done ✓';
  else if (left && mins <= 180) text = `Day locks in ${Math.floor(mins / 60) ? `${Math.floor(mins / 60)}h ` : ''}${mins % 60}m`;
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
          : statusMeta(h, s),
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

  let side = null;
  if (running) side = el('span', { class: 'countdown' });
  else if (h.minutes && !done) side = el('span', { class: 'pill' }, formatMinutes(h.minutes));

  let meta;
  if (running) meta = el('span', { class: 'meta live' }, 'In progress');
  else if (armed) meta = el('span', { class: 'meta miss-text' }, 'Tap again to uncheck');
  else if (done) meta = el('span', { class: 'meta' }, `Made up ${forDay}`);
  else meta = el('span', { class: 'meta' }, `Optional · for ${forDay}`);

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
}

/* Progress */

function renderProgress() {
  const today = dayKey();
  const page = $('#progressView');
  page.replaceChildren();

  if (state.habits.some((h) => h.kind === 'weight') || Object.keys(state.weights).length) {
    page.append(weightCard(today));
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

/** Line chart of weekly averages: one series, recessive grid, tap or hover for a week's value. */
function weightChart(weeks) {
  const W = 320;
  const H = 150;
  const pad = { l: 38, r: 12, t: 14, b: 24 };
  const first = weeks[0].week;
  const last = weeks[weeks.length - 1].week;
  const span = Math.max(1, daysBetween(first, last) / 7);
  const vals = weeks.map((w) => w.avg);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const room = Math.max(0.5, (max - min) * 0.18);
  const lo = min - room;
  const hi = max + room;
  const x = (w) => pad.l + (daysBetween(first, w.week) / 7 / span) * (W - pad.l - pad.r);
  const y = (v) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
  const pts = weeks.map((w) => ({ w, x: x(w), y: y(w.avg) }));

  const grid = [...new Set([round1(min), round1(max)])].map((v) => svgEl('g', { class: 'grid' },
    svgEl('line', { x1: pad.l, x2: W - pad.r, y1: y(v), y2: y(v) }),
    svgEl('text', { x: pad.l - 6, y: y(v) + 4, 'text-anchor': 'end' }, fmtLb(v)),
  ));

  const cross = svgEl('line', { class: 'cross', y1: pad.t, y2: H - pad.b, visibility: 'hidden' });
  const dots = pts.map((p) => svgEl('circle', { class: 'dot', cx: p.x, cy: p.y, r: 4 }));

  const svg = svgEl('svg', {
    class: 'chart',
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    'aria-label': `Weekly average weight over ${weeks.length} weeks, from ${fmtLb(round1(weeks[0].avg))} to ${fmtLb(round1(weeks[weeks.length - 1].avg))} pounds.`,
  },
    ...grid,
    svgEl('text', { class: 'axis', x: pad.l, y: H - 6, 'text-anchor': 'start' }, fmtShort(first)),
    svgEl('text', { class: 'axis', x: W - pad.r, y: H - 6, 'text-anchor': 'end' }, fmtShort(last)),
    cross,
    svgEl('polyline', { class: 'line', points: pts.map((p) => `${p.x},${p.y}`).join(' ') }),
    ...dots,
  );

  const tip = el('div', { class: 'chart-tip', hidden: true });
  const wrap = el('div', { class: 'chart-wrap' }, svg, tip);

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
    tip.textContent = `Week of ${fmtShort(p.w.week)} · ${fmtLb(round1(p.w.avg))} lb`;
    tip.hidden = false;
    const left = (p.x / W) * box.width;
    tip.style.left = `${Math.min(Math.max(left, 70), box.width - 70)}px`;
    tip.style.top = `${(p.y / H) * box.height - 12}px`;
  };
  const hide = () => {
    cross.setAttribute('visibility', 'hidden');
    dots.forEach((d) => d.classList.remove('on'));
    tip.hidden = true;
  };
  svg.addEventListener('pointerdown', (e) => showAt(e.clientX));
  svg.addEventListener('pointermove', (e) => showAt(e.clientX));
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
  return wrap;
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

/** The little reward: the check pops, a ring ripples out and the card glows.
    Missions also show "Mission complete" in place of their stats for a moment. */
function flashDone(id, label) {
  const row = document.querySelector(`.habit[data-id="${CSS.escape(id)}"]`);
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
  const row = e.target.closest('.habit');
  if (row) tapHabit(row.dataset.id, row.dataset.makeup || null);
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

function openWeighIn(h) {
  const today = dayKey();
  weighHabitId = h.id;
  const current = state.weights[today];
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
  const today = dayKey();
  const h = findHabit(weighHabitId);
  state.weights[today] = round1(lb);
  if (h) setDone(h, today, true);
  save();
  weightSheet.close();
  render();
  if (h) flashDone(h.id);
});

$('#weightRemove').addEventListener('click', () => {
  const today = dayKey();
  const h = findHabit(weighHabitId);
  delete state.weights[today];
  if (h) setDone(h, today, false);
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
    else setDone(h, day, true);
    finished.push({ h, late: now - end });
  }
  if (!finished.length) return;

  save();
  if (missionId && finished.some((f) => f.h.id === missionId)) closeMission();
  render();
  for (const f of finished) flashDone(f.h.id, 'Mission complete ✓');

  // Only chime if we caught the finish live (not when reopening the app later),
  // and not when the iPhone's own timer is about to ring for it.
  if (!state.phoneTimer && document.visibilityState === 'visible' && finished.some((f) => f.late < 5000)) celebrate();
}

let tickTimer = null;

function tick() {
  clearTimeout(tickTimer);
  settleTimers(); // first, so a mission that ran past midnight counts for the day it started
  if (dayKey() !== renderedDay || partOfDay() !== themePart) render(); // new day or new part of the day
  updateCountdowns();
  updateSummary();
  const anyRunning = state.habits.some((h) => h.timer);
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
});

$('#editView').addEventListener('change', (e) => {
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
    state.habits.push(makeHabit(name, group, minutes, today, { scheduleDays: days }));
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
