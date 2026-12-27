// FORGE 5×5 — application controller: state, persistence, timers and events.
import {
  ALL_LIFTS,
  START_WEIGHTS,
  createInitialState,
  convertStateUnits,
  convertWeight,
  createDraft,
  normalizeDraft,
  draftCounts,
  findNextSet,
  commitWorkout,
  serializeState,
  parseBackup,
  todayStr,
  weightStep,
  barWeight,
  roundWeight,
  cleanWeight,
  fmtClock,
  fmtTimer,
  incrementFor,
  trimNum,
} from './program.js';
import { icon, logoMark } from './icons.js';
import {
  loadState,
  saveState,
  loadDraftRaw,
  saveDraft,
  clearDraft,
  clearAll,
} from './store.js';
import { renderOnboarding } from './views/onboarding.js';
import { renderToday } from './views/today.js';
import { renderWorkout } from './views/workout.js';
import { renderPlan } from './views/plan.js';
import { renderProgress } from './views/progress.js';
import { renderSettings } from './views/settings.js';
import { renderOverlay } from './views/overlays.js';

// ---------- Runtime state (not persisted) ----------
let state = null;
let draft = null;
const ui = {
  view: 'onboarding',
  lastTab: 'today',
  animate: false,
  scrollToCurrentWeek: false,
  standalone: false,
  progress: { lift: 'squat', metric: 'est' },
  overlay: null,
  onboarded: false,
  onboarding: null,
};
const runtime = {
  rest: null, // { endsAt, totalMs }
  restDoneNotified: false,
  wakeLock: null,
  audioCtx: null,
};
let lastToday = todayStr();

const appEl = document.getElementById('app');
const overlayEl = document.getElementById('overlay-root');
const toastEl = document.getElementById('toast-root');

const TABS = [
  { id: 'today', label: 'Today', icon: 'today' },
  { id: 'plan', label: 'Plan', icon: 'plan' },
  { id: 'progress', label: 'Progress', icon: 'progress' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

// ---------- Small utilities ----------

function defaultOnboarding() {
  return {
    step: 1,
    unit: 'kg',
    days: [1, 3, 5],
    timerSeconds: 180,
    weights: { ...START_WEIGHTS.kg },
  };
}

function sortDays(days) {
  return [...new Set(days)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
}

function hydrateState(raw) {
  const s = raw || {};
  const settings = {
    unit: 'kg',
    days: [1, 3, 5],
    startDate: todayStr(),
    timerSeconds: 180,
    autoTimer: true,
    sound: true,
    ...(s.settings || {}),
  };
  const lifts = {};
  const startWeights = {};
  for (const id of ALL_LIFTS) {
    const fallback = START_WEIGHTS[settings.unit][id];
    lifts[id] = {
      weight: Number(s.lifts && s.lifts[id] && s.lifts[id].weight != null ? s.lifts[id].weight : fallback),
      fails: Math.max(0, Number((s.lifts && s.lifts[id] && s.lifts[id].fails) || 0)),
    };
    startWeights[id] = Number(s.startWeights && s.startWeights[id] != null ? s.startWeights[id] : lifts[id].weight);
  }
  return {
    ...s,
    version: 1,
    settings,
    startWeights,
    lifts,
    sessions: Array.isArray(s.sessions) ? s.sessions.map((x) => ({ ...x, prs: x.prs || [] })) : [],
    createdAt: s.createdAt || new Date().toISOString(),
    updatedAt: s.updatedAt || new Date().toISOString(),
  };
}

function persist() {
  if (!state) return;
  state.updatedAt = new Date().toISOString();
  saveState(state);
}

function toast(message, ms = 2600) {
  if (!toastEl) return;
  // One at a time keeps the message readable and avoids stacking over sheets.
  toastEl.innerHTML = '';
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  toastEl.appendChild(el);
  window.setTimeout(() => {
    if (!el.isConnected) return;
    el.classList.add('is-out');
    window.setTimeout(() => el.remove(), 260);
  }, ms);
}

function ctx() {
  return { state, draft, ui, runtime };
}

// ---------- Rendering ----------

function navHtml(active) {
  return `<nav class="bottom-nav" aria-label="Primary">
    ${TABS.map(
      (t) => `<button type="button" class="nav-item ${active === t.id ? 'is-active' : ''}" data-action="go" data-view="${t.id}" ${active === t.id ? 'aria-current="page"' : ''}>
        <span class="nav-ico">${icon(t.icon, 21, 1.9)}</span>
        <span class="nav-label">${t.label}</span>
      </button>`
    ).join('')}
  </nav>`;
}

function render(opts = {}) {
  const y = window.scrollY;
  const c = ctx();
  let html = '';
  if (ui.view === 'onboarding') {
    html = renderOnboarding(c);
  } else if (ui.view === 'workout' && draft) {
    html = renderWorkout(c);
  } else {
    if (ui.view === 'workout') ui.view = ui.lastTab || 'today';
    if (ui.view === 'today') html = renderToday(c);
    else if (ui.view === 'plan') html = renderPlan(c);
    else if (ui.view === 'progress') html = renderProgress(c);
    else if (ui.view === 'settings') html = renderSettings(c);
    html += navHtml(ui.view);
  }
  appEl.innerHTML = html;
  document.body.dataset.view = ui.view;

  overlayEl.innerHTML = renderOverlay(c);
  document.documentElement.classList.toggle('sheet-open', !!ui.overlay);

  if (ui.animate) {
    ui.animate = false;
    const screen = appEl.querySelector('.screen');
    if (screen) screen.classList.add('view-enter');
  }

  window.scrollTo(0, opts.keepScroll ? y : 0);

  if (ui.scrollToCurrentWeek) {
    ui.scrollToCurrentWeek = false;
    if (ui.view === 'plan' && state) {
      const cur = appEl.querySelector('.week-card.is-current');
      if (cur && cur.dataset.week !== '1') {
        window.requestAnimationFrame(() => {
          const top = cur.getBoundingClientRect().top + window.scrollY - 12;
          window.scrollTo(0, Math.max(0, top));
        });
      }
    }
  }
}

let overlayWasOpen = false;
function renderOverlayOnly() {
  overlayEl.innerHTML = renderOverlay(ctx());
  document.documentElement.classList.toggle('sheet-open', !!ui.overlay);
  const isOpen = !!ui.overlay;
  if (isOpen && !overlayWasOpen) {
    const sheet = overlayEl.querySelector('.sheet');
    if (sheet) {
      sheet.setAttribute('tabindex', '-1');
      window.requestAnimationFrame(() => sheet.focus({ preventScroll: true }));
    }
  }
  overlayWasOpen = isOpen;
}

function openOverlay(overlay) {
  ui.overlay = overlay;
  renderOverlayOnly();
}

function closeOverlay() {
  if (!ui.overlay) return;
  ui.overlay = null;
  renderOverlayOnly();
}

// ---------- Navigation ----------

function setTab(view) {
  if (!TABS.some((t) => t.id === view)) return;
  ui.overlay = null;
  ui.view = view;
  ui.lastTab = view;
  ui.animate = true;
  ui.scrollToCurrentWeek = view === 'plan';
  render();
}

// ---------- Screen Wake Lock (keeps the phone awake mid-workout) ----------

async function acquireWakeLock() {
  try {
    if (!('wakeLock' in navigator) || document.visibilityState !== 'visible' || runtime.wakeLock) return;
    runtime.wakeLock = await navigator.wakeLock.request('screen');
    runtime.wakeLock.addEventListener('release', () => {
      runtime.wakeLock = null;
    });
  } catch {
    runtime.wakeLock = null;
  }
}

async function releaseWakeLock() {
  try {
    const lock = runtime.wakeLock;
    runtime.wakeLock = null;
    if (lock) await lock.release();
  } catch {
    /* ignore */
  }
}

// ---------- Sound / haptics ----------

function ensureAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!runtime.audioCtx) runtime.audioCtx = new AC();
    if (runtime.audioCtx.state === 'suspended') runtime.audioCtx.resume();
    return runtime.audioCtx;
  } catch {
    return null;
  }
}

function playChime() {
  const audio = ensureAudio();
  if (!audio) return;
  try {
    const start = audio.currentTime + 0.04;
    [0, 0.24, 0.48].forEach((offset, i) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 2 ? 1174.66 : 880, start + offset);
      gain.gain.setValueAtTime(0.0001, start + offset);
      gain.gain.exponentialRampToValueAtTime(0.28, start + offset + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.2);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(start + offset);
      osc.stop(start + offset + 0.22);
    });
  } catch {
    /* audio is a nicety, never block the workout */
  }
}

function vibrate(pattern) {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch {
    /* ignore */
  }
}

// ---------- Rest timer ----------

function startRest() {
  const totalMs = Math.max(10, state.settings.timerSeconds) * 1000;
  runtime.rest = { endsAt: Date.now() + totalMs, totalMs };
  runtime.restDoneNotified = false;
}

function restFinished() {
  if (!draft || ui.view !== 'workout') {
    runtime.rest = null;
    return;
  }
  if (state.settings.sound) playChime();
  vibrate([180, 90, 180, 90, 280]);
  if (runtime.rest) runtime.rest.endsAt = Math.min(runtime.rest.endsAt, Date.now());
  render({ keepScroll: true });
}

function tick() {
  if (ui.view === 'workout' && draft) {
    const sec = Math.max(0, Math.floor((Date.now() - draft.startedAt) / 1000));
    const clock = document.getElementById('wk-clock');
    if (clock) {
      const text = fmtClock(sec);
      if (clock.textContent !== text) clock.textContent = text;
    }
    if (runtime.rest) {
      const remMs = runtime.rest.endsAt - Date.now();
      if (remMs > 0) {
        const timeEl = document.getElementById('rest-time');
        if (timeEl) {
          const text = fmtClock(Math.ceil(remMs / 1000));
          if (timeEl.textContent !== text) timeEl.textContent = text;
        }
        const fillEl = document.getElementById('rest-fill');
        if (fillEl) {
          const w = Math.max(0, Math.min(100, (remMs / runtime.rest.totalMs) * 100));
          fillEl.style.width = `${w}%`;
        }
      } else if (!runtime.restDoneNotified) {
        runtime.restDoneNotified = true;
        restFinished();
      }
    }
  }
  // Roll over at midnight so "Today" never shows yesterday.
  const nowDay = todayStr();
  if (nowDay !== lastToday) {
    lastToday = nowDay;
    if (ui.view !== 'onboarding' && ui.view !== 'workout' && state) render({ keepScroll: true });
  }
}

// ---------- Workout lifecycle ----------

function beginWorkout() {
  if (draft) return;
  draft = createDraft(state);
  saveDraft(draft);
  runtime.rest = null;
  runtime.restDoneNotified = false;
  ui.view = 'workout';
  ui.overlay = null;
  render();
  acquireWakeLock();
}

function resumeWorkout() {
  if (!draft) return;
  runtime.rest = null;
  runtime.restDoneNotified = false;
  ui.view = 'workout';
  ui.overlay = null;
  render();
  acquireWakeLock();
}

function commitNow() {
  if (!draft) return;
  let result;
  try {
    result = commitWorkout(state, draft, Date.now());
  } catch (err) {
    console.error(err);
    toast("Couldn't save that session. Please try again.");
    return;
  }
  state = result.state;
  persist();
  draft = null;
  clearDraft();
  runtime.rest = null;
  runtime.restDoneNotified = false;
  releaseWakeLock();
  ui.view = 'today';
  ui.lastTab = 'today';
  ui.overlay = { type: 'summary', sessionId: result.session.id };
  ui.animate = false;
  render();
  const session = result.session;
  const failed = session.exercises.filter((e) => !e.success);
  if (failed.length) vibrate([60, 50, 60]);
}

function discardWorkout() {
  draft = null;
  clearDraft();
  runtime.rest = null;
  runtime.restDoneNotified = false;
  releaseWakeLock();
  closeOverlay();
  ui.view = ui.lastTab || 'today';
  if (ui.view === 'workout') ui.view = 'today';
  render();
}

function promptCloseWorkout() {
  if (!draft) return;
  const counts = draftCounts(draft);
  openOverlay({ type: 'discard', count: counts.done, total: counts.total });
}

function promptFinishWorkout() {
  if (!draft) return;
  const counts = draftCounts(draft);
  if (counts.done === 0) {
    openOverlay({ type: 'discard', count: 0, total: counts.total });
  } else if (counts.done < counts.total) {
    openOverlay({ type: 'finish-early', remaining: counts.total - counts.done, total: counts.total });
  } else {
    commitNow();
  }
}

function adjustReps(ei, si, delta) {
  if (!draft) return;
  const ex = draft.exercises[ei];
  const log = ex && ex.logs[si];
  if (!log) return;
  const next = Math.max(0, Math.min(ex.targetReps, log.reps + delta));
  if (next === log.reps) return;
  log.reps = next;
  saveDraft(draft);
  render({ keepScroll: true });
}

function toggleSet(ei, si) {
  if (!draft) return;
  const ex = draft.exercises[ei];
  const log = ex && ex.logs[si];
  if (!log) return;
  log.done = !log.done;
  if (log.done) {
    ensureAudio();
    vibrate(12);
    const next = findNextSet(draft);
    if (next && state.settings.autoTimer) startRest();
    else if (!next) {
      runtime.rest = null;
      runtime.restDoneNotified = false;
    }
  }
  saveDraft(draft);
  render({ keepScroll: true });
}

// ---------- Onboarding ----------

function onboardingStart() {
  const ob = ui.onboarding;
  const weights = {};
  for (const id of ALL_LIFTS) weights[id] = roundWeight(ob.weights[id], ob.unit);
  state = createInitialState({
    unit: ob.unit,
    days: ob.days,
    weights,
    timerSeconds: ob.timerSeconds,
    startDate: todayStr(),
  });
  draft = null;
  clearDraft();
  persist();
  ui.overlay = null;
  ui.view = 'today';
  ui.lastTab = 'today';
  ui.animate = true;
  render();
  toast(`Program started in ${ob.unit === 'kg' ? 'kilograms' : 'pounds'}. Workout A is ready when you are.`, 3200);
}

function handleOnboarding(action, el) {
  const ob = ui.onboarding;
  if (action === 'ob-unit') {
    const unit = el.dataset.unit;
    if (unit === ob.unit) return;
    ob.unit = unit;
    ob.weights = { ...START_WEIGHTS[unit] };
    render({ keepScroll: true });
  } else if (action === 'toggle-day') {
    const day = Number(el.dataset.day);
    if (ob.days.includes(day)) {
      if (ob.days.length <= 2) {
        toast('Pick at least 2 training days so you can build momentum.');
        return;
      }
      ob.days = sortDays(ob.days.filter((d) => d !== day));
    } else {
      ob.days = sortDays([...ob.days, day]);
    }
    render({ keepScroll: true });
  } else if (action === 'ob-timer') {
    ob.timerSeconds = Number(el.dataset.seconds);
    render({ keepScroll: true });
  } else if (action === 'ob-next') {
    ob.step = 2;
    render();
  } else if (action === 'ob-back') {
    ob.step = 1;
    render();
  } else if (action === 'ob-weight') {
    const lift = el.dataset.lift;
    const dir = Number(el.dataset.dir);
    const step = weightStep(ob.unit);
    const max = ob.unit === 'lb' ? 1100 : 500;
    const next = cleanWeight(Math.max(step, Math.min(max, ob.weights[lift] + dir * step)));
    ob.weights[lift] = next;
    render({ keepScroll: true });
  } else if (action === 'ob-reset-weights') {
    ob.weights = { ...START_WEIGHTS[ob.unit] };
    render({ keepScroll: true });
    toast('Starting weights reset to the StrongLifts recommendations.');
  } else if (action === 'ob-start') {
    onboardingStart();
  }
}

// ---------- Settings actions ----------

function updateSettings(partial, opts = {}) {
  state.settings = { ...state.settings, ...partial };
  persist();
  render({ keepScroll: true });
  if (opts.toast) toast(opts.toast);
}

function toggleSettingDay(day) {
  const days = state.settings.days;
  if (days.includes(day)) {
    if (days.length <= 2) {
      toast('Keep at least 2 training days so the program has somewhere to land.');
      return;
    }
    state.settings.days = sortDays(days.filter((d) => d !== day));
  } else {
    state.settings.days = sortDays([...days, day]);
  }
  persist();
  render({ keepScroll: true });
  toast('Training days updated. Future sessions moved to match.');
}

function adjustSettingWeight(lift, dir) {
  const unit = state.settings.unit;
  const step = weightStep(unit);
  const max = unit === 'lb' ? 1100 : 500;
  const min = barWeight(unit);
  const current = state.lifts[lift].weight;
  const next = cleanWeight(Math.max(min, Math.min(max, current + dir * step)));
  if (next === current) return;
  state.lifts[lift] = { weight: next, fails: 0 };
  persist();
  render({ keepScroll: true });
}

function switchUnits(unit) {
  if (!state || unit === state.settings.unit || !['kg', 'lb'].includes(unit)) return;
  state = convertStateUnits(state, unit);
  persist();
  render({ keepScroll: true });
  toast(unit === 'kg' ? 'Switched to kilograms. Weights rounded to the nearest 2.5 kg.' : 'Switched to pounds. Weights rounded to the nearest 5 lb.', 3200);
}

function changeStartDate(value) {
  if (!state) return;
  const today = todayStr();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    render({ keepScroll: true });
    return;
  }
  const clamped = value > today ? today : value < '2020-01-01' ? '2020-01-01' : value;
  state.settings.startDate = clamped;
  persist();
  render({ keepScroll: true });
  if (clamped !== value) toast('Start date capped at today — future start dates aren’t supported.');
  else toast('Program start date updated. Week numbers and schedule recalculated.');
}

// ---------- Backup / restore / sharing ----------

async function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to legacy copy */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function fallbackDownload(json, fileName) {
  try {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast('Backup file created — check your Downloads.', 3200);
  } catch {
    openOverlay({ type: 'export-text', json, fileName });
  }
}

async function exportData() {
  if (!state) return;
  const json = serializeState(state);
  const fileName = `forge-5x5-backup-${todayStr()}.json`;
  try {
    const file = new File([json], fileName, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: 'FORGE 5×5 Backup',
          text: `FORGE 5×5 backup from ${todayStr()}. Keep it somewhere safe.`,
        });
        toast('Backup shared. Save it to Files or iCloud Drive.', 3200);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        // fall through to download if sharing files fails
      }
    }
  } catch {
    /* ignore and try download */
  }
  fallbackDownload(json, fileName);
}

async function importFile(file) {
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    toast("That file is too large to be a FORGE backup.");
    return;
  }
  try {
    const text = await file.text();
    const parsed = parseBackup(text);
    if (!parsed) {
      toast("That file doesn't look like a FORGE 5×5 backup.");
      return;
    }
    openOverlay({ type: 'import-confirm', incoming: hydrateState(parsed) });
  } catch {
    toast("Couldn't read that file. Try exporting a fresh backup.");
  }
}

function confirmImport() {
  const incoming = ui.overlay && ui.overlay.incoming;
  if (!incoming) return;
  state = hydrateState(incoming);
  draft = null;
  clearDraft();
  runtime.rest = null;
  runtime.restDoneNotified = false;
  releaseWakeLock();
  persist();
  ui.overlay = null;
  ui.view = 'today';
  ui.lastTab = 'today';
  ui.animate = true;
  renderOverlayOnly();
  render();
  toast(`Backup restored — ${state.sessions.length} ${state.sessions.length === 1 ? 'session' : 'sessions'} loaded.`, 3200);
}

async function shareApp() {
  const url = location.href;
  const data = {
    title: 'FORGE 5×5',
    text: 'Track StrongLifts 5×5 with me — black & red, offline, no account needed.',
    url,
  };
  if (navigator.share) {
    try {
      await navigator.share(data);
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  const ok = await copyText(url);
  toast(ok ? 'Link copied. Send it to your training partner.' : 'Copy the address from your browser bar to share FORGE.');
}

function resetEverything() {
  clearAll();
  state = null;
  draft = null;
  runtime.rest = null;
  runtime.restDoneNotified = false;
  releaseWakeLock();
  ui.overlay = null;
  ui.onboarding = defaultOnboarding();
  ui.view = 'onboarding';
  ui.lastTab = 'today';
  lastToday = todayStr();
  renderOverlayOnly();
  render();
  toast('All data erased. Fresh start.');
}

// ---------- Overlay / plan / progress actions ----------

function handleOverlayAction(action) {
  switch (action) {
    case 'confirm-finish':
      // From the "Close workout?" sheet, still confirm if sets are unfinished.
      if (ui.overlay && ui.overlay.type === 'discard' && draft) {
        const counts = draftCounts(draft);
        if (counts.done < counts.total) {
          openOverlay({ type: 'finish-early', remaining: counts.total - counts.done, total: counts.total });
          break;
        }
      }
      closeOverlay();
      commitNow();
      break;
    case 'confirm-discard':
      discardWorkout();
      break;
    case 'summary-progress':
      closeOverlay();
      setTab('progress');
      break;
    case 'confirm-reset-all':
      closeOverlay();
      resetEverything();
      break;
    case 'confirm-reset-weights': {
      const unit = state.settings.unit;
      for (const id of ALL_LIFTS) state.lifts[id] = { weight: START_WEIGHTS[unit][id], fails: 0 };
      persist();
      closeOverlay();
      render({ keepScroll: true });
      toast('Working weights reset to starting weights. Sessions kept.');
      break;
    }
    case 'confirm-import':
      confirmImport();
      break;
    default:
      return false;
  }
  return true;
}

// ---------- Global event handling ----------

function onClick(e) {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;

  if (action === 'backdrop-close') {
    if (e.target === el) closeOverlay();
    return;
  }
  if (action === 'close-overlay') {
    closeOverlay();
    return;
  }
  if (action === 'go') {
    setTab(el.dataset.view);
    return;
  }

  // Overlay confirmation actions
  if (handleOverlayAction(action)) return;

  // Onboarding
  if (!state) {
    handleOnboarding(action, el);
    return;
  }

  switch (action) {
    // ----- Today
    case 'start-workout':
      beginWorkout();
      break;
    case 'resume-workout':
      resumeWorkout();
      break;

    // ----- Active workout
    case 'close-workout':
      promptCloseWorkout();
      break;
    case 'finish-workout':
      promptFinishWorkout();
      break;
    case 'toggle-set':
      toggleSet(Number(el.dataset.ex), Number(el.dataset.set));
      break;
    case 'rep-minus':
      adjustReps(Number(el.dataset.ex), Number(el.dataset.set), -1);
      break;
    case 'rep-plus':
      adjustReps(Number(el.dataset.ex), Number(el.dataset.set), 1);
      break;
    case 'rest-plus':
      if (runtime.rest) {
        runtime.rest.endsAt += 30000;
        runtime.rest.totalMs += 30000;
        runtime.restDoneNotified = false;
        render({ keepScroll: true });
      }
      break;
    case 'rest-dismiss':
      runtime.rest = null;
      runtime.restDoneNotified = false;
      render({ keepScroll: true });
      break;
    case 'show-timer':
      openOverlay({ type: 'timer' });
      break;
    case 'workout-timer': {
      const sec = Number(el.dataset.seconds);
      state.settings.timerSeconds = sec;
      persist();
      renderOverlayOnly();
      toast(`Rest timer set to ${fmtTimer(sec)}. Applies from your next rest.`);
      break;
    }

    // ----- Plan
    case 'show-plan-help':
      openOverlay({ type: 'plan-help' });
      break;
    case 'open-session':
      openOverlay({ type: 'session', sessionId: el.dataset.id });
      break;

    // ----- Progress
    case 'progress-lift':
      ui.progress.lift = el.dataset.lift;
      render({ keepScroll: true });
      break;
    case 'progress-metric':
      ui.progress.metric = el.dataset.metric;
      render({ keepScroll: true });
      break;

    // ----- Settings
    case 'settings-day':
      toggleSettingDay(Number(el.dataset.day));
      break;
    case 'settings-timer':
      updateSettings({ timerSeconds: Number(el.dataset.seconds) }, { toast: `Rest timer set to ${fmtTimer(Number(el.dataset.seconds))}.` });
      break;
    case 'toggle-auto-timer':
      updateSettings({ autoTimer: !state.settings.autoTimer }, { toast: state.settings.autoTimer ? 'Rest timer will start automatically after each set.' : 'Auto rest timer off — open the timer from the workout header when you need it.' });
      break;
    case 'toggle-sound':
      updateSettings({ sound: !state.settings.sound }, { toast: state.settings.sound ? 'Timer chime on.' : 'Timer chime muted.' });
      if (state.settings.sound) {
        ensureAudio();
        playChime();
      }
      break;
    case 'settings-weight':
      adjustSettingWeight(el.dataset.lift, Number(el.dataset.dir));
      break;
    case 'settings-reset-weights':
      openOverlay({ type: 'reset-weights' });
      break;
    case 'settings-unit':
      switchUnits(el.dataset.unit);
      break;
    case 'export-data':
      exportData();
      break;
    case 'import-data': {
      const input = document.getElementById('import-file');
      if (input) {
        input.value = '';
        input.click();
      }
      break;
    }
    case 'reset-all':
      openOverlay({ type: 'reset-all' });
      break;
    case 'share-app':
      shareApp();
      break;
    case 'show-install':
      openOverlay({ type: 'install' });
      break;
    case 'copy-backup': {
      const ta = document.getElementById('backup-text');
      if (ta) {
        copyText(ta.value).then((ok) => {
          if (ok) toast('Backup copied to clipboard.');
          else {
            ta.focus();
            ta.select();
            toast('Press and hold the text to copy it manually.');
          }
        });
      }
      break;
    }
    default:
      break;
  }
}

function onChange(e) {
  const t = e.target;
  if (t && t.matches && t.matches('[data-change="start-date"]')) {
    changeStartDate(t.value);
    return;
  }
  if (t && t.id === 'import-file') {
    const file = t.files && t.files[0];
    importFile(file);
  }
}

function onKeyDown(e) {
  if (e.key === 'Escape' && ui.overlay) {
    e.preventDefault();
    closeOverlay();
  }
}

function onVisibility() {
  if (document.visibilityState === 'visible' && ui.view === 'workout' && draft) acquireWakeLock();
  // Re-sync clocks immediately when coming back from the background.
  if (document.visibilityState === 'visible') tick();
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.protocol === 'https:';
  if (!isLocal) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      /* Offline support is progressive enhancement — the app still runs online. */
    });
  });
}

// ---------- Boot ----------

function boot() {
  ui.standalone = Boolean(
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true
  );

  let saved = null;
  try {
    saved = loadState();
  } catch {
    saved = null;
  }

  if (saved) {
    state = hydrateState(saved);
    const rawDraft = loadDraftRaw();
    const normalized = rawDraft ? normalizeDraft(rawDraft, state) : null;
    if (normalized) {
      draft = normalized;
      saveDraft(draft);
      ui.view = 'workout';
      ui.lastTab = 'today';
    } else {
      if (rawDraft) clearDraft();
      ui.view = 'today';
      ui.lastTab = 'today';
    }
  } else {
    state = null;
    ui.onboarding = defaultOnboarding();
    ui.view = 'onboarding';
  }

  render();
  if (ui.view === 'workout') acquireWakeLock();

  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('visibilitychange', onVisibility);
  window.setInterval(tick, 250);
  registerServiceWorker();
}

boot();
