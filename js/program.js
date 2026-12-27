// FORGE 5×5 — program logic
// Pure functions: scheduling, progression, unit conversion, stats and formatting.

export const LIFTS = {
  squat: { id: 'squat', name: 'Squat', short: 'Squat', sets: 5, reps: 5 },
  bench: { id: 'bench', name: 'Bench Press', short: 'Bench', sets: 5, reps: 5 },
  row: { id: 'row', name: 'Barbell Row', short: 'Row', sets: 5, reps: 5 },
  overhead: { id: 'overhead', name: 'Overhead Press', short: 'OHP', sets: 5, reps: 5 },
  deadlift: { id: 'deadlift', name: 'Deadlift', short: 'Deadlift', sets: 1, reps: 5 },
};

export const ALL_LIFTS = ['squat', 'bench', 'row', 'overhead', 'deadlift'];
export const PROGRESS_LIFTS = ['squat', 'bench', 'overhead', 'row', 'deadlift'];

export const WORKOUTS = {
  A: {
    id: 'A',
    name: 'Workout A',
    lifts: ['squat', 'bench', 'row'],
    tagline: 'Squat · Bench Press · Barbell Row',
  },
  B: {
    id: 'B',
    name: 'Workout B',
    lifts: ['squat', 'overhead', 'deadlift'],
    tagline: 'Squat · Overhead Press · Deadlift',
  },
};

// Official StrongLifts 5×5 new-lifter starting weights (includes the bar).
export const START_WEIGHTS = {
  kg: { squat: 20, bench: 20, row: 30, overhead: 20, deadlift: 40 },
  lb: { squat: 45, bench: 45, row: 65, overhead: 45, deadlift: 95 },
};

export const DEFAULT_DAYS = [1, 3, 5]; // Monday, Wednesday, Friday
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DAY_NAMES_MON_FIRST = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const TIMER_OPTIONS = [60, 90, 120, 180];

// Empty Olympic bar (20 kg / 45 lb) — deloads never go below this.
export function barWeight(unit) {
  return unit === 'lb' ? 45 : 20;
}

// Smallest weight jump the program uses (2.5 kg / 5 lb).
export function weightStep(unit) {
  return unit === 'lb' ? 5 : 2.5;
}

// StrongLifts progression: +2.5 kg (+5 lb) on most lifts, +5 kg (+10 lb) on Deadlift.
export function incrementFor(lift, unit) {
  if (unit === 'lb') return lift === 'deadlift' ? 10 : 5;
  return lift === 'deadlift' ? 5 : 2.5;
}

export function cleanWeight(w) {
  return Math.round((Number(w) + Number.EPSILON) * 100) / 100;
}

export function roundWeight(w, unit) {
  const step = weightStep(unit);
  return cleanWeight(Math.round(w / step) * step);
}

export function roundDownToStep(w, unit) {
  const step = weightStep(unit);
  return cleanWeight(Math.floor((w + 1e-9) / step) * step);
}

// ---------- Units ----------

// Convert between kg and lb, snapping to gym-friendly plates (2.5 kg / 5 lb).
// Values chosen by the app round-trip cleanly (20 kg → 45 lb → 20 kg).
export function convertWeight(w, fromUnit, toUnit) {
  if (fromUnit === toUnit) return cleanWeight(w);
  if (toUnit === 'lb') return Math.round((w * 2.2046226218) / 5) * 5;
  return cleanWeight(Math.round(w / 2.2046226218 / 2.5) * 2.5);
}

function convertExercise(ex, from, to) {
  const weight = convertWeight(ex.weight, from, to);
  const sets = (ex.sets || []).map((s) => ({ reps: s.reps }));
  const volume = cleanWeight(sets.reduce((sum, s) => sum + weight * s.reps, 0));
  return {
    ...ex,
    weight,
    nextWeight: convertWeight(ex.nextWeight, from, to),
    change: cleanWeight(convertWeight(ex.nextWeight, from, to) - weight),
    volume,
    increment: incrementFor(ex.lift, to),
  };
}

export function convertStateUnits(state, toUnit) {
  const from = state.settings.unit;
  if (from === toUnit) return state;
  const settings = { ...state.settings, unit: toUnit };
  const startWeights = {};
  const lifts = {};
  for (const id of ALL_LIFTS) {
    startWeights[id] = convertWeight(state.startWeights[id], from, toUnit);
    lifts[id] = {
      weight: convertWeight(state.lifts[id].weight, from, toUnit),
      fails: state.lifts[id].fails || 0,
    };
  }
  const sessions = state.sessions.map((s) => {
    const exercises = s.exercises.map((ex) => convertExercise(ex, from, toUnit));
    return {
      ...s,
      exercises,
      volume: cleanWeight(exercises.reduce((sum, ex) => sum + (ex.volume || 0), 0)),
    };
  });
  return { ...state, settings, startWeights, lifts, sessions, updatedAt: new Date().toISOString() };
}

// ---------- Dates (all local calendar days, YYYY-MM-DD) ----------

export function toDateStr(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayStr() {
  return toDateStr(new Date());
}

export function parseDate(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

function utcMs(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(dateStr, n) {
  const d = parseDate(dateStr);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

export function diffDays(a, b) {
  return Math.round((utcMs(b) - utcMs(a)) / 86400000);
}

export function weekdayOf(dateStr) {
  return parseDate(dateStr).getDay(); // 0 = Sunday … 6 = Saturday
}

// Weeks run Monday → Sunday.
export function startOfWeek(dateStr) {
  const wd = weekdayOf(dateStr);
  return addDays(dateStr, -((wd + 6) % 7));
}

export function endOfWeek(dateStr) {
  return addDays(startOfWeek(dateStr), 6);
}

export function programWeekNumber(dateStr, startDate) {
  const a = startOfWeek(startDate);
  const b = startOfWeek(dateStr);
  return Math.floor(diffDays(a, b) / 7) + 1;
}

// First scheduled training day on or after startDate (up to 7 days ahead).
// Week 1 is the Monday–Sunday week containing this day, so a program that
// starts on a rest day still begins at "Week 1" on its first real session.
export function firstTrainingDate(settings) {
  const daySet = new Set(settings.days || []);
  let d = settings.startDate;
  for (let i = 0; i < 8; i++) {
    if (daySet.has(weekdayOf(d))) return d;
    d = addDays(d, 1);
  }
  return settings.startDate;
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function fmtDateLong(dateStr) {
  const d = parseDate(dateStr);
  return `${WEEKDAYS_LONG[d.getDay()]}, ${MONTHS_LONG[d.getMonth()]} ${d.getDate()}`;
}

export function fmtDateMedium(dateStr) {
  const d = parseDate(dateStr);
  return `${WEEKDAYS_SHORT[d.getDay()]}, ${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
}

export function fmtDateShort(dateStr) {
  const d = parseDate(dateStr);
  return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
}

export function fmtMonthDay(dateStr) {
  const d = parseDate(dateStr);
  return { month: MONTHS_SHORT[d.getMonth()], day: String(d.getDate()), weekday: WEEKDAYS_SHORT[d.getDay()], weekdayLong: WEEKDAYS_LONG[d.getDay()] };
}

export function fmtWeekRange(startDate, endDate) {
  const a = parseDate(startDate);
  const b = parseDate(endDate);
  if (a.getFullYear() !== b.getFullYear()) {
    return `${MONTHS_SHORT[a.getMonth()]} ${a.getDate()}, ${a.getFullYear()} – ${MONTHS_SHORT[b.getMonth()]} ${b.getDate()}, ${b.getFullYear()}`;
  }
  if (a.getMonth() === b.getMonth()) {
    return `${MONTHS_SHORT[a.getMonth()]} ${a.getDate()} – ${b.getDate()}`;
  }
  return `${MONTHS_SHORT[a.getMonth()]} ${a.getDate()} – ${MONTHS_SHORT[b.getMonth()]} ${b.getDate()}`;
}

export function relativeDayLabel(dateStr, today = todayStr()) {
  const d = diffDays(today, dateStr);
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d === -1) return 'Yesterday';
  if (d > 1 && d < 7) return `${fmtMonthDay(dateStr).weekdayLong}`;
  return fmtDateMedium(dateStr);
}

// ---------- Formatting ----------

export function trimNum(n, decimals = 2) {
  const r = Math.round((Number(n) + Number.EPSILON) * 10 ** decimals) / 10 ** decimals;
  return r.toLocaleString('en-US', { maximumFractionDigits: decimals });
}

export function fmtWeight(w, unit, withUnit = true) {
  return withUnit ? `${trimNum(w, 2)} ${unit}` : trimNum(w, 2);
}

export function fmtInt(n) {
  return Math.round(n).toLocaleString('en-US');
}

export function fmtVolume(n, unit) {
  if (n >= 1000000) return `${(n / 1000000).toFixed(2).replace(/\.?0+$/, '')}M ${unit}`;
  if (n >= 100000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k ${unit}`;
  return `${fmtInt(n)} ${unit}`;
}

export function fmtSets(sets, reps) {
  return `${sets} × ${reps}`;
}

export function fmtClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export function fmtTimer(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function fmtDurationShort(sec) {
  if (!sec || sec < 60) return '< 1 min';
  const mins = Math.round(sec / 60);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

// ---------- State ----------

export function defaultLifts(unit) {
  const out = {};
  for (const id of ALL_LIFTS) out[id] = { weight: START_WEIGHTS[unit][id], fails: 0 };
  return out;
}

export function createInitialState({ unit = 'kg', days = DEFAULT_DAYS, weights = null, timerSeconds = 180, startDate = todayStr() } = {}) {
  const sortedDays = [...new Set(days)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  const lifts = {};
  for (const id of ALL_LIFTS) {
    lifts[id] = { weight: cleanWeight(weights ? weights[id] : START_WEIGHTS[unit][id]), fails: 0 };
  }
  const startWeights = {};
  for (const id of ALL_LIFTS) startWeights[id] = lifts[id].weight;
  const now = new Date().toISOString();
  return {
    version: 1,
    settings: {
      unit,
      days: sortedDays.length >= 2 ? sortedDays : DEFAULT_DAYS,
      startDate,
      timerSeconds,
      autoTimer: true,
      sound: true,
    },
    startWeights,
    lifts,
    sessions: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function isValidState(s) {
  if (!s || s.version !== 1) return false;
  if (!s.settings || !['kg', 'lb'].includes(s.settings.unit)) return false;
  if (!Array.isArray(s.settings.days) || s.settings.days.length === 0) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.settings.startDate || '')) return false;
  if (!s.lifts || !s.startWeights || !Array.isArray(s.sessions)) return false;
  for (const id of ALL_LIFTS) {
    if (!s.lifts[id] || typeof s.lifts[id].weight !== 'number') return false;
    if (typeof s.startWeights[id] !== 'number') return false;
  }
  for (const session of s.sessions) {
    if (!session || !['A', 'B'].includes(session.type) || !Array.isArray(session.exercises)) return false;
  }
  return true;
}

// ---------- Schedule ----------

export function generateSlots(settings, horizonDate) {
  const slots = [];
  if (!settings.startDate || settings.startDate > horizonDate) return slots;
  const daySet = new Set(settings.days);
  const anchor = firstTrainingDate(settings);
  let d = settings.startDate;
  let index = 0;
  let guard = 0;
  while (d <= horizonDate && guard < 20000) {
    if (daySet.has(weekdayOf(d))) {
      slots.push({
        index,
        date: d,
        type: index % 2 === 0 ? 'A' : 'B',
        week: programWeekNumber(d, anchor),
      });
      index++;
    }
    d = addDays(d, 1);
    guard++;
  }
  return slots;
}

export function slotAt(settings, wantedIndex) {
  const daySet = new Set(settings.days);
  const anchor = firstTrainingDate(settings);
  let i = 0;
  let d = settings.startDate;
  let guard = 0;
  while (i <= wantedIndex && guard < 20000) {
    if (daySet.has(weekdayOf(d))) {
      if (i === wantedIndex) {
        return {
          index: wantedIndex,
          date: d,
          type: wantedIndex % 2 === 0 ? 'A' : 'B',
          week: programWeekNumber(d, anchor),
        };
      }
      i++;
    }
    d = addDays(d, 1);
    guard++;
  }
  return null;
}

function weightsForType(type, liftsState) {
  const out = {};
  for (const id of WORKOUTS[type].lifts) out[id] = liftsState[id].weight;
  return out;
}

function projectAfter(type, liftsState, unit) {
  const next = {};
  for (const id of ALL_LIFTS) next[id] = { ...liftsState[id] };
  for (const id of WORKOUTS[type].lifts) {
    next[id] = { weight: cleanWeight(next[id].weight + incrementFor(id, unit)), fails: 0 };
  }
  return next;
}

export function nextSessionInfo(state) {
  const index = state.sessions.length;
  const slot = slotAt(state.settings, index);
  const today = todayStr();
  const daysUntil = slot ? diffDays(today, slot.date) : 0;
  const completedToday = state.sessions.some((s) => s.date === today);
  return {
    ...slot,
    daysUntil,
    completedToday,
    status: !slot ? 'upcoming' : slot.date === today ? 'today' : slot.date < today ? 'overdue' : 'upcoming',
    tagline: WORKOUTS[slot.type].tagline,
    exercises: WORKOUTS[slot.type].lifts.map((id) => ({
      lift: id,
      name: LIFTS[id].name,
      weight: state.lifts[id].weight,
      weightAfter: cleanWeight(state.lifts[id].weight + incrementFor(id, state.settings.unit)),
      sets: LIFTS[id].sets,
      reps: LIFTS[id].reps,
      fails: state.lifts[id].fails || 0,
    })),
  };
}

// Full timeline: completed, next, overdue/skipped and projected future sessions.
export function buildTimeline(state, horizonDate) {
  const slots = generateSlots(state.settings, horizonDate);
  const byIndex = new Map(state.sessions.map((s) => [s.index, s]));
  const nextIndex = state.sessions.length;
  const today = todayStr();
  const unit = state.settings.unit;
  let cur = {};
  for (const id of ALL_LIFTS) cur[id] = { ...state.lifts[id] };

  const rows = [];
  for (const slot of slots) {
    if (slot.index < nextIndex) {
      const s = byIndex.get(slot.index);
      if (s) {
        const weights = {};
        for (const ex of s.exercises) weights[ex.lift] = ex.weight;
        rows.push({ ...slot, status: 'done', completed: s, weights, actualDate: s.date });
        continue;
      }
    }
    if (slot.index === nextIndex) {
      rows.push({ ...slot, status: 'next', weights: weightsForType(slot.type, cur) });
      cur = projectAfter(slot.type, cur, unit);
      continue;
    }
    if (slot.date < today) {
      rows.push({ ...slot, status: 'missed', weights: null });
      cur = projectAfter(slot.type, cur, unit);
    } else {
      rows.push({ ...slot, status: 'upcoming', weights: weightsForType(slot.type, cur) });
      cur = projectAfter(slot.type, cur, unit);
    }
  }
  return rows;
}

export function planHorizon(today = todayStr()) {
  return endOfWeek(addDays(startOfWeek(today), 8 * 7));
}

export function buildPlanWeeks(state, today = todayStr()) {
  const anchor = firstTrainingDate(state.settings);
  const startWeek = startOfWeek(anchor);
  const currentWeek = Math.max(1, programWeekNumber(today, anchor));
  const horizon = planHorizon(today);
  const rows = buildTimeline(state, horizon);
  const lastWeek = Math.max(currentWeek + 8, rows.length ? rows[rows.length - 1].week : 1);
  const byWeek = new Map();
  for (const row of rows) {
    if (!byWeek.has(row.week)) byWeek.set(row.week, []);
    byWeek.get(row.week).push(row);
  }
  const weeks = [];
  for (let w = 1; w <= lastWeek; w++) {
    const ws = addDays(startWeek, (w - 1) * 7);
    const we = addDays(ws, 6);
    const weekRows = byWeek.get(w) || [];
    let squatWeight = null;
    for (const r of weekRows) {
      if (r.weights && r.weights.squat != null) squatWeight = r.weights.squat;
    }
    weeks.push({
      week: w,
      start: ws,
      end: we,
      rows: weekRows,
      isCurrent: w === currentWeek,
      isPast: w < currentWeek,
      squatWeight,
    });
  }
  return { weeks, currentWeek, horizon };
}

// ---------- Workout drafting + logging ----------

export function createDraft(state) {
  const info = nextSessionInfo(state);
  return {
    id: `draft-${Date.now()}`,
    index: info.index,
    type: info.type,
    plannedDate: info.date,
    startedAt: Date.now(),
    exercises: info.exercises.map((ex) => ({
      lift: ex.lift,
      weight: ex.weight,
      targetSets: ex.sets,
      targetReps: ex.reps,
      logs: Array.from({ length: ex.sets }, () => ({ reps: ex.reps, done: false })),
    })),
  };
}

export function normalizeDraft(draft, state) {
  if (!draft || typeof draft !== 'object' || !['A', 'B'].includes(draft.type) || !Array.isArray(draft.exercises)) return null;
  // A draft resumed on a later day restarts the elapsed clock at zero.
  if (draft.startedAt && toDateStr(new Date(draft.startedAt)) !== todayStr()) {
    draft = { ...draft, startedAt: Date.now() };
  }
  // Guard against stale drafts made before settings/weights changed.
  const info = nextSessionInfo(state);
  if (draft.index !== info.index || draft.type !== info.type) return null;
  if (draft.exercises.length !== info.exercises.length) return null;
  for (let i = 0; i < draft.exercises.length; i++) {
    const ex = draft.exercises[i];
    const target = info.exercises[i];
    if (!ex || ex.lift !== target.lift || ex.weight !== target.weight) return null;
    if (!Array.isArray(ex.logs) || ex.logs.length !== target.sets) return null;
    for (const log of ex.logs) {
      if (!log || typeof log.reps !== 'number' || typeof log.done !== 'boolean') return null;
    }
  }
  return draft;
}

export function draftCounts(draft) {
  let total = 0;
  let done = 0;
  let logged = 0;
  for (const ex of draft.exercises) {
    for (const log of ex.logs) {
      total++;
      if (log.done) {
        done++;
        logged++;
      }
    }
  }
  return { total, done, logged };
}

export function findNextSet(draft) {
  for (let ei = 0; ei < draft.exercises.length; ei++) {
    const logs = draft.exercises[ei].logs;
    for (let si = 0; si < logs.length; si++) {
      if (!logs[si].done) return { exIndex: ei, setIndex: si };
    }
  }
  return null;
}

export function estimate1RM(weight, reps) {
  if (!weight || !reps || reps <= 0) return 0;
  return weight * (1 + reps / 30); // Epley formula
}

function setResult(ex) {
  const sets = ex.logs.map((l) => ({ reps: l.done ? Math.max(0, Math.min(ex.targetReps, l.reps)) : 0 }));
  const success = ex.logs.every((l) => l.done && l.reps >= ex.targetReps);
  return { sets, success };
}

// Commit a finished draft: apply per-lift progression and return { state, summary }.
export function commitWorkout(state, draft, now = Date.now()) {
  const next = JSON.parse(JSON.stringify(state));
  const unit = next.settings.unit;
  const beforePRs = computePRs(next);
  const exercises = [];
  let allSuccess = true;
  let volume = 0;

  for (const ex of draft.exercises) {
    const { sets, success } = setResult(ex);
    const liftState = next.lifts[ex.lift];
    const inc = incrementFor(ex.lift, unit);
    const failsBefore = liftState.weight === ex.weight ? liftState.fails || 0 : 0;
    let nextWeight;
    let failsAfter;
    let deloaded = false;

    if (success) {
      nextWeight = cleanWeight(ex.weight + inc);
      failsAfter = 0;
    } else {
      failsAfter = failsBefore + 1;
      if (failsAfter >= 3) {
        const tenPct = roundDownToStep(ex.weight * 0.9, unit);
        nextWeight = Math.max(barWeight(unit), tenPct);
        failsAfter = 0;
        deloaded = true;
      } else {
        nextWeight = ex.weight;
      }
    }

    next.lifts[ex.lift] = { weight: nextWeight, fails: failsAfter };
    const exVolume = cleanWeight(sets.reduce((sum, s) => sum + ex.weight * s.reps, 0));
    volume += exVolume;
    if (!success) allSuccess = false;

    exercises.push({
      lift: ex.lift,
      weight: ex.weight,
      targetSets: ex.targetSets,
      targetReps: ex.targetReps,
      sets,
      success,
      increment: inc,
      nextWeight,
      change: cleanWeight(nextWeight - ex.weight),
      deloaded,
      failsBefore,
      failsAfter,
      volume: exVolume,
    });
  }

  const completed = new Date(now);
  const session = {
    id: `s-${now}-${Math.random().toString(36).slice(2, 7)}`,
    index: draft.index,
    type: draft.type,
    plannedDate: draft.plannedDate,
    date: toDateStr(completed),
    completedAt: completed.toISOString(),
    startedAt: new Date(draft.startedAt).toISOString(),
    durationSec: Math.max(0, Math.round((now - draft.startedAt) / 1000)),
    exercises,
    volume: cleanWeight(volume),
    success: allSuccess,
    prs: [],
  };

  next.sessions.push(session);
  next.updatedAt = completed.toISOString();

  const afterPRs = computePRs(next);
  session.prs = ALL_LIFTS.filter((id) => {
    const a = afterPRs[id];
    const b = beforePRs[id];
    return a.weight != null && (b.weight == null || a.weight > b.weight);
  });

  return {
    state: next,
    session,
    summary: buildSummary(session, session.prs),
  };
}

function buildSummary(session, prs) {
  return {
    type: session.type,
    success: session.success,
    volume: session.volume,
    durationSec: session.durationSec,
    prs,
    rows: session.exercises.map((ex) => ({
      lift: ex.lift,
      name: LIFTS[ex.lift].name,
      weight: ex.weight,
      sets: ex.sets,
      targetSets: ex.targetSets,
      targetReps: ex.targetReps,
      success: ex.success,
      nextWeight: ex.nextWeight,
      change: ex.change,
      deloaded: ex.deloaded,
      failsAfter: ex.failsAfter,
    })),
  };
}

export function draftRestState(draft) {
  const counts = draftCounts(draft);
  if (counts.done >= counts.total) return 'complete';
  return 'partial';
}

// ---------- Stats, PRs and charts ----------

export function computePRs(state) {
  const prs = {};
  for (const id of ALL_LIFTS) prs[id] = { weight: null, date: null, est: 0, estDate: null };
  for (const session of state.sessions) {
    for (const ex of session.exercises) {
      const pr = prs[ex.lift];
      if (!pr) continue;
      if (ex.success && (pr.weight == null || ex.weight > pr.weight)) {
        pr.weight = ex.weight;
        pr.date = session.date;
      }
      for (const s of ex.sets || []) {
        if (!s.reps) continue;
        const est = estimate1RM(ex.weight, s.reps);
        if (est > pr.est) {
          pr.est = est;
          pr.estDate = session.date;
        }
      }
    }
  }
  return prs;
}

export function liftSeries(state, lift, metric = 'est') {
  const startWeight = state.startWeights[lift] ?? START_WEIGHTS[state.settings.unit][lift];
  const points = [
    {
      date: state.settings.startDate,
      value: metric === 'est' ? estimate1RM(startWeight, LIFTS[lift].reps) : startWeight,
      kind: 'start',
    },
  ];
  for (const session of state.sessions) {
    const ex = session.exercises.find((e) => e.lift === lift);
    if (!ex) continue;
    let value;
    if (metric === 'est') {
      let best = 0;
      for (const s of ex.sets || []) {
        if (s.reps > 0) best = Math.max(best, estimate1RM(ex.weight, s.reps));
      }
      if (best <= 0) continue;
      value = best;
    } else {
      value = ex.weight;
    }
    points.push({ date: session.date, value, kind: 'session', sessionIndex: session.index });
  }
  return points;
}

export function computeWeeklyVolume(state, maxWeeks = 8, today = todayStr()) {
  const anchor = firstTrainingDate(state.settings);
  const currentWeek = Math.max(1, programWeekNumber(today, anchor));
  const byWeek = new Map();
  for (const s of state.sessions) {
    let w = programWeekNumber(s.date, anchor);
    if (w < 1) w = 1;
    byWeek.set(w, (byWeek.get(w) || 0) + (s.volume || 0));
  }
  const maxSessionWeek = byWeek.size ? Math.max(...byWeek.keys()) : 1;
  const lastWeek = Math.max(currentWeek, maxSessionWeek, 1);
  const firstWeek = Math.max(1, lastWeek - maxWeeks + 1);
  const weeks = [];
  for (let w = firstWeek; w <= lastWeek; w++) {
    weeks.push({ week: w, volume: cleanWeight(byWeek.get(w) || 0), isCurrent: w === currentWeek });
  }
  return weeks;
}

export function computeStats(state, today = todayStr()) {
  const sessions = state.sessions;
  const totalSessions = sessions.length;
  const totalVolume = cleanWeight(sessions.reduce((sum, s) => sum + (s.volume || 0), 0));
  const totalReps = sessions.reduce((sum, s) => sum + s.exercises.reduce((a, ex) => a + (ex.sets || []).reduce((x, st) => x + (st.reps || 0), 0), 0), 0);
  const anchor = firstTrainingDate(state.settings);
  const activeWeeks = new Set(sessions.map((s) => Math.max(1, programWeekNumber(s.date, anchor)))).size;
  const currentWeek = Math.max(1, programWeekNumber(today, anchor));

  const weekStart = startOfWeek(today);
  const weekEnd = endOfWeek(today);
  const doneThisWeek = sessions.filter((s) => s.date >= weekStart && s.date <= weekEnd).length;
  const scheduledThisWeek = state.settings.days.filter((wd) => {
    // Count selected weekdays in this week that fall within the program.
    for (let i = 0; i < 7; i++) {
      const d = addDays(weekStart, i);
      if (weekdayOf(d) === wd && d >= state.settings.startDate) return true;
    }
    return false;
  }).length;

  const prs = computePRs(state);
  const prCount = ALL_LIFTS.filter((id) => prs[id].weight != null).length;
  let currentStreak = 0;
  let bestStreak = 0;
  for (const s of sessions) {
    if (s.success) {
      currentStreak++;
      bestStreak = Math.max(bestStreak, currentStreak);
    } else {
      currentStreak = 0;
    }
  }

  return {
    totalSessions,
    totalVolume,
    totalReps,
    activeWeeks,
    currentWeek,
    doneThisWeek,
    scheduledThisWeek,
    prs,
    prCount,
    currentStreak,
    bestStreak,
  };
}

export function weeklyStrip(state, today = todayStr()) {
  const weekStart = startOfWeek(today);
  const todayDate = today;
  const rows = buildTimeline(state, endOfWeek(today));
  const byDate = new Map();
  for (const r of rows) byDate.set(r.date, r);
  const doneDates = new Set(state.sessions.map((s) => s.date));

  const days = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(weekStart, i);
    const row = byDate.get(date);
    let status = 'rest';
    if (doneDates.has(date)) status = 'done';
    else if (row) {
      if (row.status === 'next') status = 'next';
      else if (row.status === 'done') status = 'scheduled-done';
      else if (row.status === 'missed') status = 'missed';
      else status = 'scheduled';
    }
    days.push({
      date,
      weekday: weekdayOf(date),
      dayNum: parseDate(date).getDate(),
      isToday: date === todayDate,
      status,
      type: row ? row.type : null,
    });
  }
  return days;
}

// Human explanation of what happened to a lift after a session.
export function outcomeText(ex) {
  if (ex.success) {
    return `+${trimNum(ex.increment, 2)} → ${fmtWeight(ex.nextWeight, ex.unit || '')}`.trim();
  }
  if (ex.deloaded) {
    return `Deload 10% → ${trimNum(ex.nextWeight, 2)}`;
  }
  return 'Repeat weight';
}

// Short coaching cue for the next session.
export function coachTip(state) {
  const unit = state.settings.unit;
  const info = nextSessionInfo(state);
  const stalled = info.exercises.filter((ex) => ex.fails > 0);
  if (stalled.length) {
    const ex = stalled.sort((a, b) => b.fails - a.fails)[0];
    const w = fmtWeight(ex.weight, unit);
    const repText = `${LIFTS[ex.lift].sets} × ${LIFTS[ex.lift].reps}`;
    if (ex.fails === 1) {
      return {
        tone: 'warn',
        title: 'Bounce back',
        body: `You missed reps on ${LIFTS[ex.lift].name} at ${w}. Hit all ${repText} next time to move up. Two more misses before a 10% deload.`,
      };
    }
    return {
      tone: 'warn',
      title: 'Last chance at this weight',
      body: `${LIFTS[ex.lift].name} at ${w} has been missed twice. Complete all ${repText} or the app will deload you 10% and build back up.`,
    };
  }
  const parts = info.exercises.map((ex) => `${LIFTS[ex.lift].short} +${trimNum(incrementFor(ex.lift, unit), 2)}`);
  return {
    tone: 'normal',
    title: 'Progressive overload',
    body: `Complete every rep and next session goes up: ${parts.join(', ')} ${unit}. Miss a rep and you repeat the weight.`,
  };
}

// ---------- Backup helpers ----------

export function serializeState(state) {
  return JSON.stringify({ app: 'forge-5x5', exportedAt: new Date().toISOString(), state }, null, 2);
}

export function parseBackup(text) {
  try {
    const data = JSON.parse(text);
    const state = data && data.state ? data.state : data;
    if (!isValidState(state)) return null;
    // Normalise defaults for forward compatibility.
    return {
      ...state,
      settings: {
        timerSeconds: 180,
        autoTimer: true,
        sound: true,
        ...state.settings,
      },
    };
  } catch {
    return null;
  }
}
