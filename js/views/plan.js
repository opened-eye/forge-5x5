// Plan: the A/B split, the week-by-week schedule and projected weights.
import { icon } from '../icons.js';
import {
  LIFTS,
  WORKOUTS,
  fmtWeekRange,
  fmtDateMedium,
  fmtMonthDay,
  fmtTimer,
  trimNum,
  todayStr,
  nextSessionInfo,
  buildPlanWeeks,
} from '../program.js';
import { esc, topbarHtml } from '../ui.js';

function splitCardHtml(type, nextType) {
  const w = WORKOUTS[type];
  const isNext = type === nextType;
  return `<div class="prog-card ${isNext ? 'is-next' : ''}">
    <div class="prog-top">
      <span class="type-badge type-badge--${type}">${type}</span>
      ${isNext ? '<span class="prog-tag">Next up</span>' : ''}
    </div>
    <div class="prog-name">Workout ${type}</div>
    ${w.lifts
      .map((id) => `<div class="prog-lift"><span>${esc(LIFTS[id].name)}</span><b>${LIFTS[id].sets} × ${LIFTS[id].reps}</b></div>`)
      .join('')}
  </div>`;
}

function liftsHtml(row, unit) {
  if (row.status === 'missed') {
    return '<span class="pl">Missed · no session logged</span>';
  }
  const order = WORKOUTS[row.type].lifts;
  if (row.status === 'done' && row.completed) {
    const items = order
      .map((id) => {
        const ex = row.completed.exercises.find((e) => e.lift === id);
        if (!ex) return '';
        return `<span class="pl">${esc(LIFTS[id].short)}<b>${trimNum(ex.weight, 2)}</b></span>`;
      })
      .filter(Boolean);
    return items.join('<span class="pl-sep">·</span>');
  }
  if (!row.weights) return '<span class="pl">—</span>';
  return order
    .map((id) => `<span class="pl">${esc(LIFTS[id].short)}<b>${trimNum(row.weights[id], 2)}</b></span>`)
    .join('<span class="pl-sep">·</span>');
}

function statusHtml(row, today) {
  if (row.status === 'done') {
    const failed = row.completed && !row.completed.success;
    return `<span class="status-done ${failed ? 'is-fail' : ''}" aria-label="${failed ? 'Completed with missed reps' : 'Completed'}">${icon(failed ? 'repeat' : 'check', 13, 3)}</span>`;
  }
  if (row.status === 'next') return '<span class="status-next">Next</span>';
  if (row.status === 'missed') return '<span class="status-skip">Skip</span>';
  const isToday = row.date === today;
  return isToday ? '<span class="status-next">Today</span>' : '<span class="status-wait" aria-hidden="true"></span>';
}

function rowHtml(row, unit, today) {
  const md = fmtMonthDay(row.date);
  const inner = `<span class="plan-date"><span class="plan-wd">${esc(md.weekday.toUpperCase())}</span><span class="plan-day">${esc(md.day)}</span></span>
    <span class="type-badge type-badge--${row.type} type-badge--sm">${row.type}</span>
    <span class="plan-lifts">${liftsHtml(row, unit)}</span>
    <span class="plan-status">${statusHtml(row, today)}</span>`;
  const cls = `plan-row is-${row.status} ${row.status === 'next' ? 'is-next' : ''}`.trim();
  if (row.status === 'done' && row.completed) {
    return `<button type="button" class="${cls}" data-action="open-session" data-id="${esc(row.completed.id)}" aria-label="View logged session from ${esc(fmtDateMedium(row.date))}">${inner}</button>`;
  }
  return `<div class="${cls}">${inner}</div>`;
}

export function renderPlan(ctx) {
  const { state } = ctx;
  const unit = state.settings.unit;
  const today = todayStr();
  const info = nextSessionInfo(state);
  const plan = buildPlanWeeks(state, today);
  const current = plan.weeks.find((w) => w.isCurrent);
  const nextWeek = plan.weeks.find((w) => w.week === plan.currentWeek + 1);
  const lastWeek = plan.weeks[plan.weeks.length - 1];

  const weeksHtml = plan.weeks
    .map((w) => {
      const rowsHtml = w.rows.length
        ? w.rows.map((r) => rowHtml(r, unit, today)).join('')
        : '<div class="plan-row"><span class="plan-lifts"><span class="pl">No training days scheduled this week</span></span></div>';
      return `<section class="week-card ${w.isCurrent ? 'is-current' : ''}" data-week="${w.week}" aria-label="Week ${w.week}">
        <div class="week-head">
          <div>
            <div class="week-title-row">
              <h3 class="week-title">Week ${w.week}</h3>
              ${w.isCurrent ? '<span class="week-now-tag">Now</span>' : ''}
            </div>
            <div class="week-range">${esc(fmtWeekRange(w.start, w.end))}</div>
          </div>
          <div class="week-sq">
            <span>Squat</span>
            <b>${w.squatWeight != null ? `${trimNum(w.squatWeight, 2)}<small>${esc(unit)}</small>` : '—'}</b>
          </div>
        </div>
        ${rowsHtml}
      </section>`;
    })
    .join('');

  return `<main class="screen plan-screen">
    ${topbarHtml(unit)}
    <div class="page-head">
      <span class="kicker">The Program</span>
      <h1 class="page-title">The Plan.</h1>
      <p class="page-sub">Two workouts, alternated every session. Finish all 5×5 reps and the weight goes up next time — miss a rep and you repeat it.</p>
    </div>

    <div class="split-cards">
      ${splitCardHtml('A', info.type)}
      ${splitCardHtml('B', info.type)}
    </div>

    <div class="plan-head">
      <h2>Week by Week</h2>
      <button type="button" class="link-btn" data-action="show-plan-help" style="padding:0;font-size:11px">How it works ${icon('chevronRight', 12, 2.4)}</button>
    </div>
    ${weeksHtml}

    <div class="plan-foot">
      ${icon('info', 15, 2)}
      <p>Your ${state.settings.days.length} training ${state.settings.days.length === 1 ? 'day' : 'days'} each week are mapped to the next unlogged session, so a missed day shifts everything forward instead of skipping a workout. Rest timer: ${fmtTimer(state.settings.timerSeconds)}.${lastWeek && current && lastWeek.week === plan.currentWeek ? '' : ''}</p>
    </div>
  </main>`;
}
