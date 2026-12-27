// Onboarding: pick units, training days, rest timer and starting weights.
import { icon, logoMark } from '../icons.js';
import {
  LIFTS,
  WORKOUTS,
  ALL_LIFTS,
  TIMER_OPTIONS,
  DAY_NAMES,
  fmtWeight,
  fmtTimer,
  incrementFor,
  trimNum,
  weightStep,
  cleanWeight,
  todayStr,
  addDays,
  weekdayOf,
  fmtDateMedium,
} from '../program.js';
import { esc, dayPickerHtml, scheduleAdvice, pickerNote } from '../ui.js';

function brand() {
  return `<div class="brand">${logoMark(27)}<span class="brand-word">FORGE</span><span class="brand-tag">5×5</span></div>`;
}

function steps(active) {
  return `<div class="ob-steps" aria-hidden="true">
    <span class="ob-step-bar ${active >= 1 ? 'is-on' : ''}"></span>
    <span class="ob-step-bar ${active >= 2 ? 'is-on' : ''}"></span>
  </div>`;
}

function nextSessionLabel(days) {
  const set = new Set(days);
  const today = todayStr();
  for (let i = 0; i < 7; i++) {
    const d = addDays(today, i);
    if (set.has(weekdayOf(d))) return i === 0 ? 'today' : fmtDateMedium(d);
  }
  return 'your first training day';
}

function programCardsHtml() {
  return `<div class="split-cards ob-program">
    ${['A', 'B']
      .map((type) => {
        const w = WORKOUTS[type];
        return `<div class="prog-card ${type === 'A' ? 'is-next' : ''}">
          <div class="prog-top">
            <span class="type-badge type-badge--${type}">${type}</span>
          </div>
          <div class="prog-name">Workout ${type}</div>
          ${w.lifts
            .map(
              (id) => `<div class="prog-lift"><span>${esc(LIFTS[id].name)}</span><b>${LIFTS[id].sets} × ${LIFTS[id].reps}</b></div>`
            )
            .join('')}
        </div>`;
      })
      .join('')}
  </div>`;
}

function stepOne(ob) {
  const advice = scheduleAdvice(ob.days);
  return `
    <div class="ob-top">${brand()}<span class="ob-step-count">Step 1 of 2</span></div>
    ${steps(1)}
    <div class="ob-body">
      <h1 class="ob-title">PICK YOUR<br><span class="red">TRAINING DAYS.</span></h1>
      <p class="ob-sub">StrongLifts runs on full-body A/B sessions. Pick the days you can actually show up — we'll alternate the workouts and handle the progression.</p>

      <div class="ob-label">Units <small>Used across the app</small></div>
      <div class="seg" role="group" aria-label="Weight units">
        <button type="button" class="${ob.unit === 'kg' ? 'is-active' : ''}" data-action="ob-unit" data-unit="kg" aria-pressed="${ob.unit === 'kg'}">${icon('dumbbell', 15, 2)} Kilograms</button>
        <button type="button" class="${ob.unit === 'lb' ? 'is-active' : ''}" data-action="ob-unit" data-unit="lb" aria-pressed="${ob.unit === 'lb'}">${icon('dumbbell', 15, 2)} Pounds</button>
      </div>

      <div class="ob-label">Training days <small>${esc(advice.sessions)}</small></div>
      ${dayPickerHtml(ob.days)}
      ${pickerNote(advice.text, advice.tone)}

      <div class="ob-label">Rest timer <small>Between working sets</small></div>
      <div class="timer-chips" role="group" aria-label="Rest timer">
        ${TIMER_OPTIONS.map(
          (sec) => `<button type="button" class="timer-chip ${ob.timerSeconds === sec ? 'is-active' : ''}" data-action="ob-timer" data-seconds="${sec}" aria-pressed="${ob.timerSeconds === sec}">${fmtTimer(sec)}${sec === 180 ? '<small>REC</small>' : ''}</button>`
        ).join('')}
      </div>
      ${pickerNote('StrongLifts recommends resting up to 3 minutes on hard working sets. You can change this anytime.')}
    </div>
    <div class="ob-foot">
      <button type="button" class="btn btn-primary btn-block" data-action="ob-next">Next: Starting Weights ${icon('arrowRight', 18, 2.2)}</button>
      <p class="ob-foot-note">Takes 20 seconds · Everything can be changed later</p>
    </div>`;
}

function stepTwo(ob) {
  const unit = ob.unit;
  const step = weightStep(unit);
  const min = step;
  const max = unit === 'lb' ? 1100 : 500;
  const inc = trimNum(incrementFor('squat', unit), 2);
  const dlInc = trimNum(incrementFor('deadlift', unit), 2);
  const first = nextSessionLabel(ob.days);

  return `
    <div class="ob-top">${brand()}<span class="ob-step-count">Step 2 of 2</span></div>
    ${steps(2)}
    <button type="button" class="ob-back" data-action="ob-back">${icon('chevronLeft', 15, 2.2)} Back to schedule</button>
    <div class="ob-body">
      <h1 class="ob-title" style="margin-top:8px">START <span class="red">LIGHT.</span></h1>
      <p class="ob-sub">Use a weight you could lift for 10 reps. You'll add weight every session — starting easy is how you keep adding for months.</p>

      <div class="ob-label">The program <small>A and B alternate</small></div>
      ${programCardsHtml()}

      <div class="ob-label">Your starting weights <small>Includes the bar</small></div>
      <div class="wt-list">
        ${ALL_LIFTS.map((id) => {
          const w = ob.weights[id];
          const canMinus = w - step >= min - 1e-9;
          const canPlus = w + step <= max + 1e-9;
          return `<div class="wt-row">
            <div class="wt-info">
              <div class="wt-name">${esc(LIFTS[id].name)}</div>
              <div class="wt-sets">${LIFTS[id].sets} × ${LIFTS[id].reps} · +${trimNum(incrementFor(id, unit), 2)} ${esc(unit)}/session</div>
            </div>
            <div class="stepper" role="group" aria-label="${esc(LIFTS[id].name)} starting weight">
              <button type="button" class="step-btn" data-action="ob-weight" data-lift="${id}" data-dir="-1" aria-label="Decrease ${esc(LIFTS[id].name)} weight" ${canMinus ? '' : 'disabled'}>${icon('minus', 16, 2.4)}</button>
              <span class="step-val" aria-live="polite">${fmtWeight(w, unit)}</span>
              <button type="button" class="step-btn" data-action="ob-weight" data-lift="${id}" data-dir="1" aria-label="Increase ${esc(LIFTS[id].name)} weight" ${canPlus ? '' : 'disabled'}>${icon('plus', 16, 2.4)}</button>
            </div>
          </div>`;
        }).join('')}
      </div>
      <div style="text-align:right;margin-top:4px">
        <button type="button" class="link-btn" data-action="ob-reset-weights">${icon('reset', 13, 2.2)} Use recommended new-lifter weights</button>
      </div>

      <div class="ob-info">
        ${icon('bolt', 16, 2)}
        <span><b>How you progress:</b> finish every rep and the app adds +${inc} ${unit} to Squat, Bench, OHP and Row, and +${dlInc} ${unit} to Deadlift. Miss a rep and you repeat the weight. Miss three times at the same weight and you deload 10%.</span>
      </div>
    </div>
    <div class="ob-foot">
      <button type="button" class="btn btn-primary btn-block" data-action="ob-start">Start My Program ${icon('arrowRight', 18, 2.2)}</button>
      <p class="ob-foot-note">First session: Workout A · ${esc(first)}</p>
    </div>`;
}

export function renderOnboarding(ctx) {
  const ob = ctx.ui.onboarding;
  return `<div class="onboarding ${ob.step === 2 ? 'is-step2' : ''}">
    <div class="ob-watermark" aria-hidden="true">5×5</div>
    ${ob.step === 1 ? stepOne(ob) : stepTwo(ob)}
  </div>`;
}
