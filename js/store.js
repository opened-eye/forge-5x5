// Local persistence. Everything stays on this device.
import { isValidState } from './program.js';

const STATE_KEY = 'forge5x5.state.v1';
const DRAFT_KEY = 'forge5x5.draft.v1';

let memoryState = null;
let memoryDraft = null;

function read(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return key === STATE_KEY ? memoryState : memoryDraft;
  }
}

function write(key, value) {
  try {
    if (value == null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    if (key === STATE_KEY) memoryState = value;
    else memoryDraft = value;
  }
}

function normalizeState(state) {
  return {
    ...state,
    settings: {
      unit: 'kg',
      days: [1, 3, 5],
      timerSeconds: 180,
      autoTimer: true,
      sound: true,
      ...state.settings,
    },
    sessions: (state.sessions || []).map((s) => ({ ...s, prs: s.prs || [] })),
  };
}

export function loadState() {
  const raw = read(STATE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!isValidState(parsed)) return null;
    return normalizeState(parsed);
  } catch {
    return null;
  }
}

export function saveState(state) {
  write(STATE_KEY, JSON.stringify(state));
}

export function loadDraftRaw() {
  const raw = read(DRAFT_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveDraft(draft) {
  if (!draft) {
    write(DRAFT_KEY, null);
    return;
  }
  write(DRAFT_KEY, JSON.stringify(draft));
}

export function clearDraft() {
  write(DRAFT_KEY, null);
}

export function clearAll() {
  write(STATE_KEY, null);
  write(DRAFT_KEY, null);
}

export function storageIsPersistent() {
  try {
    const k = '__forge_probe__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}
