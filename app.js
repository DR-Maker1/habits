'use strict';

/* =========================================================
   Habits: a strict 66-day habit tracker.
   Every habit is due every day of a 66-day round. A day you
   miss stays missed; nothing resets. At the end of the round
   you get your completion rate.
   All data lives in localStorage on this device.
   ========================================================= */

const STORAGE_KEY = 'habits.v1';
const ROUND_DAYS = 66;
const DEFAULT_NAME = 'Dominic'; // shown in the greeting; change it anytime under Edit

const GROUPS = [
  { id: 'morning', label: 'Morning' },
  { id: 'midday', label: 'Midday' },
  { id: 'night', label: 'Night' },
];
const GROUP_IDS = GROUPS.map((g) => g.id);

const STARTING_HABITS = [
  ['Contacts in + brush teeth + retainer', 'morning', 5],
  ['Creatine', 'morning', null],
  ['Stretch', 'morning', 10],
  ['Read', 'morning', 20],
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

function makeHabit(name, group, minutes, added = dayKey()) {
  return { id: uid(), name, group, minutes: minutes || null, added, days: [], timer: null };
}

/* ---------- Saved data versions ----------
   DATA_VERSION is the shape of what's saved under STORAGE_KEY. Whenever that shape changes:
   1. bump DATA_VERSION,
   2. add a step to MIGRATIONS that turns the previous version into the new one,
   3. update clean() to the new shape.
   Before migrating, the old data is copied to `habits.v1.backup-v<old version>`, so progress
   can always be recovered. Never rename STORAGE_KEY: that would strand the saved data. */
const DATA_VERSION = 4;

const MIGRATIONS = {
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
    round: { start: today },          // day 1 of the current 66-day round
    habits: STARTING_HABITS.map(([n, g, m]) => makeHabit(n, g, m, today)),
    removed: [],                      // habits deleted this round: their past days still count
    rounds: [],                       // results of finished rounds
    resultToShow: null,               // index into rounds, shown once when a round ends
  };
}

/** Keep habits ordered Morning → Midday → Night (stable, so order within a group is kept). */
function normalize(habits) {
  return habits.sort((a, b) => GROUP_IDS.indexOf(a.group) - GROUP_IDS.indexOf(b.group));
}

const cleanDays = (days) => (Array.isArray(days) ? [...new Set(days.filter(isDayKey))] : []);

function clean(data) {
  const today = dayKey();
  const start = data.round && isDayKey(data.round.start) && data.round.start <= today ? data.round.start : today;

  const habits = data.habits
    .filter((h) => h && typeof h.name === 'string')
    .map((h) => {
      const t = h.timer;
      return {
        id: String(h.id || uid()),
        name: h.name,
        group: GROUP_IDS.includes(h.group) ? h.group : 'morning',
        minutes: Number(h.minutes) > 0 ? Math.round(Number(h.minutes)) : null,
        added: isDayKey(h.added) ? h.added : start,
        days: cleanDays(h.days),
        timer: t && Number.isFinite(t.end) && Number.isFinite(t.start)
          ? { start: t.start, end: t.end, day: isDayKey(t.day) ? t.day : dayKey(new Date(t.start)) }
          : null,
      };
    });

  const removed = (Array.isArray(data.removed) ? data.removed : [])
    .filter((h) => h && typeof h.name === 'string' && isDayKey(h.added) && isDayKey(h.removed))
    .map((h) => ({ name: h.name, added: h.added, removed: h.removed, days: cleanDays(h.days) }));

  const rounds = (Array.isArray(data.rounds) ? data.rounds : []).filter((r) => r && isDayKey(r.start));
  const resultToShow = Number.isInteger(data.resultToShow) && rounds[data.resultToShow] ? data.resultToShow : null;

  const name = typeof data.name === 'string' ? data.name.trim().slice(0, 40) : DEFAULT_NAME;
  const nightMode = data.nightMode === true;
  const phoneTimer = data.phoneTimer === true;
  return { version: DATA_VERSION, name, nightMode, phoneTimer, round: { start }, habits: normalize(habits), removed, rounds, resultToShow };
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

/* ---------- The 66-day round ---------- */

const roundEnd = (start) => shiftDay(start, ROUND_DAYS - 1);
const dayNumber = (today = dayKey()) => daysBetween(state.round.start, today) + 1;

const roundDayCache = new Map();
function roundDays(start) {
  if (!roundDayCache.has(start)) {
    roundDayCache.set(start, Array.from({ length: ROUND_DAYS }, (_, i) => shiftDay(start, i)));
  }
  return roundDayCache.get(start);
}

/** Floor, so 100% means truly perfect. */
const percent = (done, counted) => (counted ? Math.floor((done / counted) * 100) : null);

/** One habit over a round. Each day is done, missed, today (still open), future, or off
    (before the habit was added / after it was deleted). Today only counts once it's done. */
function habitStats(h, start = state.round.start, today = dayKey()) {
  const from = h.added > start ? h.added : start;
  const until = h.removed ? shiftDay(h.removed, -1) : '9999-12-31';
  const doneDays = new Set(h.days);
  const cells = [];
  let done = 0;
  let missed = 0;

  for (const d of roundDays(start)) {
    if (d > today) cells.push('future');
    else if (d < from || d > until) cells.push('off');
    else if (doneDays.has(d)) { cells.push('done'); done++; }
    else if (d === today) cells.push('today');
    else { cells.push('missed'); missed++; }
  }
  return { done, missed, counted: done + missed, pct: percent(done, done + missed), cells };
}

function roundStats(start = state.round.start, today = dayKey()) {
  const rows = [...state.habits, ...state.removed].map((h) => ({ h, ...habitStats(h, start, today) }));
  const done = rows.reduce((n, r) => n + r.done, 0);
  const missed = rows.reduce((n, r) => n + r.missed, 0);
  return { rows, done, missed, pct: percent(done, done + missed) };
}

/** When a round's 66 days are over, save its results and start the next round. */
function rollRound() {
  const today = dayKey();
  let changed = false;

  while (today > roundEnd(state.round.start)) {
    changed = true;
    const s = roundStats(state.round.start, today);
    state.removed = [];
    if (s.done === 0) {
      // The app wasn't used that round: start fresh today instead of piling up empty rounds.
      state.round.start = today;
      break;
    }
    state.rounds.push({
      start: state.round.start,
      end: roundEnd(state.round.start),
      done: s.done,
      missed: s.missed,
      pct: s.pct,
      habits: s.rows.filter((r) => r.counted).map((r) => ({ name: r.h.name, done: r.done, missed: r.missed, pct: r.pct })),
    });
    state.resultToShow = state.rounds.length - 1;
    state.round.start = shiftDay(state.round.start, ROUND_DAYS);
  }
  if (changed) save();
}

const scoreClass = (pct) => (pct == null ? '' : pct >= 90 ? 'score-good' : pct >= 75 ? 'score-ok' : 'score-bad');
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
  rollRound();
  renderedDay = dayKey();
  $('#dateLabel').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  $('#title').textContent = view === 'today' ? greeting() : TITLES[view];

  const toggle = $('#editToggle');
  toggle.textContent = view === 'today' ? 'Edit' : 'Done';
  toggle.classList.toggle('is-active', view !== 'today');

  $('#todayView').hidden = view !== 'today';
  $('#editView').hidden = view !== 'edit';
  $('#progressView').hidden = view !== 'progress';
  $('#summary').hidden = view !== 'today';

  if (view === 'today') renderToday();
  else if (view === 'edit') renderEdit();
  else renderProgress();

  if (state.resultToShow != null) openResults();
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

function renderToday() {
  const today = dayKey();
  const page = $('#todayView');
  page.replaceChildren();

  const stats = roundStats(state.round.start, today);
  const byHabit = new Map(stats.rows.map((r) => [r.h, r]));

  page.append(roundCard(stats, today));

  // The group for the current part of the day goes first and stands out (if it has habits).
  const part = partOfDay();
  const hasNow = state.habits.some((h) => h.group === part);
  const ordered = hasNow ? [...GROUPS.filter((g) => g.id === part), ...GROUPS.filter((g) => g.id !== part)] : GROUPS;

  for (const group of ordered) {
    const items = state.habits.filter((h) => h.group === group.id);
    if (!items.length) continue;
    const groupDone = items.filter((h) => doneOn(h, today)).length;
    const isNow = hasNow && group.id === part;
    page.append(el('section', { class: `group${hasNow ? (isNow ? ' is-now' : ' is-later') : ''}` },
      groupTitle(group, `${groupDone}/${items.length}`, isNow),
      el('ul', { class: 'habits' }, ...items.map((h) => el('li', {}, habitRow(h, today, byHabit.get(h))))),
    ));
  }

  if (!state.habits.length) {
    page.append(el('p', { class: 'empty' }, 'No habits yet. Tap Edit to add one.'));
  }

  updateSummary();
  updateCountdowns();
}

function roundCard(stats, today) {
  const day = dayNumber(today);
  return el('button', {
    type: 'button',
    class: 'round-card',
    'data-action': 'progress',
    'aria-label': `Day ${day} of ${ROUND_DAYS}. ${pctText(stats.pct)} complete, ${stats.missed} missed. Open progress.`,
  },
    el('span', { class: 'round-top' },
      el('span', { class: 'round-day' }, `Day ${day}`, el('span', { class: 'of' }, ` of ${ROUND_DAYS}`)),
      el('span', { class: `round-pct ${scoreClass(stats.pct)}` }, pctText(stats.pct)),
    ),
    el('span', { class: 'round-bar' }, el('span', { style: `width:${(day / ROUND_DAYS) * 100}%` })),
    el('span', { class: 'round-foot' },
      missText(stats.missed),
      el('span', { 'aria-hidden': 'true' }, '›'),
    ),
  );
}

function updateSummary() {
  if (view !== 'today') return;
  const today = dayKey();
  // Quiet by default: only says something when everything's done, or in the last 3 hours.
  const left = state.habits.filter((h) => !doneOn(h, today)).length;
  const mins = minutesToMidnight();
  const summary = $('#summary');
  let text = '';
  if (state.habits.length && !left) text = 'All done ✓';
  else if (left && mins <= 180) text = `Day locks in ${Math.floor(mins / 60) ? `${Math.floor(mins / 60)}h ` : ''}${mins % 60}m`;
  summary.textContent = text;
  summary.hidden = !text;
  summary.classList.toggle('all-done', Boolean(state.habits.length && !left));
  summary.classList.toggle('urgent', Boolean(left));
}

function habitRow(h, today, s) {
  const done = doneOn(h, today);
  const running = Boolean(h.timer);

  let side = null;
  if (running) side = el('span', { class: 'countdown' });
  else if (h.minutes && !done) side = el('span', { class: 'pill' }, formatMinutes(h.minutes));

  const armed = uncheckArmed === h.id;
  const label = [
    h.name,
    done ? 'done today' : running ? 'mission running' : h.minutes ? `${formatMinutes(h.minutes)} mission` : 'not done yet',
    s.pct == null ? 'first day' : `${s.pct}% complete, ${s.missed} missed`,
    armed && 'tap again to uncheck',
  ].filter(Boolean).join(', ');

  return el('button', {
    type: 'button',
    class: ['habit', done && 'is-done', running && 'is-running'].filter(Boolean).join(' '),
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
          : s.pct == null
          ? null
          : el('span', { class: 'meta' }, `${s.pct}%`, s.missed ? ' · ' : '', s.missed ? missText(s.missed) : null),
    ),
    el('span', { class: 'side' }, side),
    strip(s.cells),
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

  const s = roundStats(state.round.start, today);
  const day = dayNumber(today);
  const tile = (value, label, cls = '') => el('div', { class: 'tile' }, el('b', { class: cls }, String(value)), el('span', {}, label));

  page.append(el('section', { class: 'hero' },
    el('p', { class: `hero-pct ${scoreClass(s.pct)}` }, pctText(s.pct)),
    el('p', { class: 'hero-range' }, `Day ${day} of ${ROUND_DAYS} · ${fmtShort(state.round.start)} – ${fmtShort(roundEnd(state.round.start))}`),
    el('div', { class: 'tiles' },
      tile(s.done, 'done'),
      tile(s.missed, 'missed', s.missed ? 'miss-text' : ''),
      tile(ROUND_DAYS - day, 'days to go'),
    ),
  ));

  const rows = s.rows.filter((r) => !r.h.removed || r.counted);
  if (rows.length) {
    page.append(el('section', { class: 'group' },
      el('h2', { class: 'group-title' }, el('span', {}, 'By habit')),
      el('ul', { class: 'habits' }, ...rows.map((r) => el('li', {}, el('div', { class: 'stat-row' },
        el('div', { class: 'stat-top' },
          el('span', { class: 'name' }, r.h.name, r.h.removed ? el('span', { class: 'tag' }, 'deleted') : null),
          el('span', { class: `stat-pct ${scoreClass(r.pct)}` }, pctText(r.pct)),
        ),
        strip(r.cells, 'tall'),
        el('span', { class: 'meta' }, `${r.done} done · `, missText(r.missed)),
      )))),
    ));
  }

  if (state.rounds.length) {
    page.append(el('section', { class: 'group' },
      el('h2', { class: 'group-title' }, el('span', {}, 'Past rounds')),
      el('ul', { class: 'habits' }, ...[...state.rounds].reverse().map((r) => el('li', {},
        el('details', { class: 'past' },
          el('summary', {},
            el('span', {}, `${fmtShort(r.start)} – ${fmtShort(r.end)}`),
            el('span', { class: `stat-pct ${scoreClass(r.pct)}` }, pctText(r.pct)),
          ),
          resultList(r),
          el('p', { class: 'meta past-meta' }, `${r.done} done · `, missText(r.missed)),
        ),
      ))),
    ));
  }

}

function resultList(r) {
  return el('ul', { class: 'result-list' }, ...r.habits.map((x) => el('li', {},
    el('span', {}, x.name),
    el('span', { class: scoreClass(x.pct) }, pctText(x.pct)),
  )));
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
  const kind = h.minutes ? `${formatMinutes(h.minutes)} mission` : 'Instant';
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
  if (e.target.closest('[data-action="progress"]')) {
    show('progress');
    return;
  }
  const row = e.target.closest('.habit');
  if (row) tapHabit(row.dataset.id);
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

function tapHabit(id) {
  const h = findHabit(id);
  if (!h) return;
  const today = dayKey();
  const confirmed = uncheckArmed === id;
  if (uncheckArmed) setUncheckArmed(null);

  if (h.timer) {
    openMission(h);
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
    const now = Date.now();
    h.timer = { start: now, end: now + h.minutes * 60_000, day: today };
    save();
    render();
    tick();
    if (state.phoneTimer) startPhoneTimer(h.minutes);
    return;
  }

  setDone(h, today, true);
  save();
  render();
  flashDone(h.id);
}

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
    const { day, end } = h.timer;
    h.timer = null;
    setDone(h, day, true);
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

/* Results sheet: shown once when a round ends */

function openResults() {
  const sheet = $('#resultsSheet');
  const r = state.rounds[state.resultToShow];
  if (!r) {
    state.resultToShow = null;
    save();
    return;
  }
  if (sheet.open) return;
  $('#resultsRange').textContent = `${fmtShort(r.start)} – ${fmtShort(r.end)}`;
  const pct = $('#resultsPct');
  pct.textContent = pctText(r.pct);
  pct.className = `hero-pct ${scoreClass(r.pct)}`;
  $('#resultsCounts').replaceChildren(`${r.done} done · `, missText(r.missed));
  $('#resultsList').replaceWith(Object.assign(resultList(r), { id: 'resultsList' }));
  sheet.showModal();
}

$('#resultsClose').addEventListener('click', () => $('#resultsSheet').close());
$('#resultsSheet').addEventListener('close', () => {
  state.resultToShow = null;
  save();
});

/* ---------- Edit mode ---------- */

$('#editToggle').addEventListener('click', () => show(view === 'today' ? 'edit' : 'today'));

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

function openHabitSheet(h, group = 'morning') {
  sheetHabitId = h ? h.id : null;
  $('#habitSheetTitle').textContent = h ? 'Edit habit' : 'New habit';
  nameInput.value = h ? h.name : '';
  form.elements.group.value = h ? h.group : group;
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

  let minutes = null;
  if (timedInput.checked) {
    minutes = Math.round(Number(minutesInput.value));
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 600) {
      error.textContent = 'Use a duration between 1 and 600 minutes.';
      minutesInput.focus();
      return;
    }
  }

  const existing = sheetHabitId && findHabit(sheetHabitId);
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
  } else {
    state.habits.push(makeHabit(name, group, minutes));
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
    const today = dayKey();
    const past = habitStats({ ...h, removed: today });
    state.habits = state.habits.filter((x) => x !== h);
    // Its days so far this round stay in the score, so deleting can't hide misses.
    if (past.counted) {
      state.removed.push({ name: h.name, added: h.added, removed: today, days: h.days.filter((d) => d >= state.round.start) });
    }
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
