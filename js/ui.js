// Small shared UI helpers used by the view modules.
import { logoMark, icon } from './icons.js';
import { DAY_NAMES, DAY_NAMES_MON_FIRST, trimNum } from './program.js';

export function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function pct(part, total) {
  if (!total) return 0;
  return Math.max(0, Math.min(100, Math.round((part / total) * 100)));
}

export function compactVolume(n) {
  if (n <= 0) return '0';
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return trimNum(n, 0);
}

// Weekday options in Monday-first display order.
export const PICKER_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DAY_LETTER = { 0: 'S', 1: 'M', 2: 'T', 3: 'W', 4: 'T', 5: 'F', 6: 'S' };

export function topbarHtml(unit) {
  return `<header class="topbar">
    <div class="brand">${logoMark(27)}<span class="brand-word">FORGE</span><span class="brand-tag">5×5</span></div>
    <span class="top-chip">${esc(unit.toUpperCase())}</span>
  </header>`;
}

export function dayPickerHtml(days, action = 'toggle-day') {
  const set = new Set(days);
  return `<div class="day-picker" role="group" aria-label="Training days">
    ${PICKER_ORDER.map(
      (d) => `<button type="button" class="day-btn ${set.has(d) ? 'is-on' : ''}" data-action="${action}" data-day="${d}" aria-pressed="${set.has(d)}" aria-label="${DAY_NAMES[d]}">${DAY_LETTER[d]}</button>`
    ).join('')}
  </div>`;
}

export function selectedDaysLabel(days) {
  const set = new Set(days);
  const names = PICKER_ORDER.filter((d) => set.has(d)).map((d) => DAY_NAMES[d].slice(0, 3));
  return names.join(' · ');
}

export function scheduleAdvice(days) {
  const set = new Set(days);
  const count = set.size;
  let adjacent = 0;
  for (const d of set) {
    if (set.has((d + 1) % 7)) adjacent++;
  }
  const label = selectedDaysLabel(days);
  const sessions = `${count} ${count === 1 ? 'session' : 'sessions'} / week`;
  if (count > 3) {
    return {
      tone: 'warn',
      label,
      sessions,
      text: `${count} days a week is a lot for StrongLifts. 2–3 sessions gives your body time to recover and add weight.`,
    };
  }
  if (adjacent > 0 && count < 7) {
    return {
      tone: 'warn',
      label,
      sessions,
      text: 'Back-to-back training days can slow recovery. If you can, leave at least one rest day between sessions.',
    };
  }
  if (count === 2) {
    return {
      tone: 'ok',
      label,
      sessions,
      text: "Two days a week works. You'll progress a little slower than three, but consistency beats perfection.",
    };
  }
  return {
    tone: 'ok',
    label,
    sessions,
    text: 'Three non-consecutive days is the StrongLifts sweet spot. One rest day between every session.',
  };
}

export function chipStack(items) {
  return items.map((t) => `<span class="meta-pill">${t}</span>`).join('');
}

export function statPill(iconName, text) {
  return `<span class="meta-pill">${icon(iconName, 13, 2)}${text}</span>`;
}

// A small icon + text hint line.
export function pickerNote(text, tone = 'ok') {
  const isWarn = tone === 'warn';
  return `<p class="picker-note ${isWarn ? 'is-warn' : ''}">${icon(isWarn ? 'warning' : 'info', 14, 2)}<span>${text}</span></p>`;
}

export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Monday-first order helper for schedule advice; exported for reuse.
export function monFirstDays(days) {
  return DAY_NAMES_MON_FIRST.map((name) => ({ name, index: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].indexOf(name) }));
}
