// Today: the next session, this week's strip and a quick look at the lifts.
import { icon } from '../icons.js';
import {
  LIFTS,
  WORKOUTS,
  fmtDateLong,
  fmtDateMedium,
  fmtMonthDay,
  fmtTimer,
  fmtWeight,
  trimNum,
  incrementFor,
  todayStr,
  startOfWeek,
  addDays,
  endOfWeek,
  weekdayOf,
  parseDate,
  nextSessionInfo,
  weeklyStrip,
  computeStats,
  draftCounts,
  coachTip,
  relativeDayLabel,
} from '../program.js';
import { esc, pct, topbarHtml } from '../ui.js';

function typeBadge(type, extra = '') {
  return `<span class="type-badge type-badge--${type} ${extra}">${type}</span>`;
}

function markForDay(day) {
  if (day.status === 'done') return `<span class="ws-check">${icon('check', 11, 3)}</span>`;
  if (day.status === 'next') return '<span class="ws-dot"></span>';
  if (day.status === 'missed') return '<span class="ws-rest"></span>';
  if (day.status === 'scheduled') return '<span class="ws-dot"></span>';
  return '<span class="ws-rest"></span>';
}

function weekStripHtml(state, today) {
  const days = weeklyStrip(state, today);
  const stats = computeStats(state, today);
  const info = nextSessionInfo(state);
  const done = Math.min(stats.doneThisWeek, 99);
  const goal = Math.max(stats.scheduledThisWeek, done);
  const nextText = info.daysUntil === 0 ? 'Next: today' : info.daysUntil < 0 ? 'Catching up' : `Next: ${fmtDateMedium(info.date).replace(',', '')}`;

  return `<section class="week-strip" aria-label="This week">
    <div class="week-strip-head"><span>This week</span><b>Week ${String(stats.currentWeek).padStart(2, '0')}</b></div>
    <div class="week-grid">
      ${days
        .map((d) => {
          const cls = ['ws-day'];
          if (d.status === 'done') cls.push('is-done');
          else if (d.status === 'next') cls.push('is-next');
          else if (d.status === 'missed' || d.status === 'scheduled-done') cls.push('is-missed');
          if (d.isToday) cls.push('is-today');
          return `<div class="${cls.join(' ')}"${d.isToday ? ' aria-current="date"' : ''}>
            <span class="ws-wd">${fmtMonthDay(d.date).weekday.slice(0, 1)}</span>
            <span class="ws-num">${d.dayNum}</span>
            <span class="ws-mark">${markForDay(d)}</span>
          </div>`;
        })
        .join('')}
    </div>
    <div class="week-strip-foot">
      <span>${goal > 0 ? `<b>${done} of ${goal}</b> sessions logged` : `<b>Starts ${esc(fmtDateMedium(info.date))}</b>`}</span>
      <span>${goal > 0 ? esc(nextText) : 'First session queued'}</span>
    </div>
  </section>`;
}

function nextInlineHtml(info, weekdayLabel) {
  const md = fmtMonthDay(info.date);
  let small;
  if (info.daysUntil === 0) small = 'TODAY';
  else if (info.daysUntil === 1) small = 'TOMORROW';
  else if (info.daysUntil > 1 && info.daysUntil < 7) small = md.weekdayLong.toUpperCase();
  else small = md.weekday.toUpperCase();
  return `<div class="next-inline">
    ${typeBadge(info.type)}
    <div class="ni-body">
      <div class="ni-label">Next up</div>
      <div class="ni-title">Workout ${info.type}</div>
    </div>
    <div class="ni-date"><small>${esc(small)}</small>${esc(md.month)} ${esc(md.day)}</div>
  </div>`;
}

function heroHtml(ctx, info, today) {
  const { state, draft } = ctx;
  const unit = state.settings.unit;
  const stats = computeStats(state, today);

  if (draft) {
    const counts = draftCounts(draft);
    const p = pct(counts.done, counts.total);
    return `<section class="hero hero--resume">
      <div class="hero-ghost" aria-hidden="true">${esc(draft.type)}</div>
      <div class="hero-beam" aria-hidden="true"></div>
      <div class="hero-content">
        <div class="hero-eyebrow"><span class="dot"></span>Session in progress</div>
        <h1 class="hero-title">WORKOUT <span class="red">${esc(draft.type)}</span></h1>
        <p class="hero-sub">You have <b>${counts.done} of ${counts.total} sets</b> logged. Pick up right where you left off.</p>
        <div class="hero-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${counts.total}" aria-valuenow="${counts.done}" aria-label="Workout progress"><span style="width:${p}%"></span></div>
        <div class="hero-meta">
          <span class="meta-pill"><b>${counts.done}</b> / ${counts.total} sets</span>
          <span class="meta-pill">${p}% complete</span>
        </div>
        <button type="button" class="btn btn-primary" data-action="resume-workout">Resume Workout ${icon('arrowRight', 18, 2.2)}</button>
      </div>
    </section>`;
  }

  const doneHero = info.completedToday && info.status === 'upcoming';
  const restHero = info.status === 'upcoming' && !info.completedToday;

  if (restHero) {
    const back = info.daysUntil === 1 ? 'back tomorrow' : info.daysUntil > 1 ? `next ${fmtMonthDay(info.date).weekdayLong}` : '';
    return `<section class="hero hero--rest">
      <div class="hero-ghost" aria-hidden="true">${esc(info.type)}</div>
      <div class="hero-beam" aria-hidden="true"></div>
      <div class="hero-content">
        <div class="hero-eyebrow"><span class="dot"></span>Rest day${back ? ` · ${esc(back)}` : ''}</div>
        <h1 class="hero-title">REST <span class="red">DAY.</span></h1>
        <p class="hero-sub">Recovery is where strength is built. Your next session is already queued up.</p>
        ${nextInlineHtml(info, true)}
        <button type="button" class="btn btn-outline" data-action="start-workout">Train Today Instead ${icon('arrowRight', 18, 2.2)}</button>
      </div>
    </section>`;
  }

  if (doneHero) {
    return `<section class="hero hero--done">
      <div class="hero-ghost" aria-hidden="true">${esc(info.type)}</div>
      <div class="hero-beam" aria-hidden="true"></div>
      <div class="hero-content">
        <div class="hero-eyebrow"><span class="dot"></span>Session complete</div>
        <h1 class="hero-title">WORK <span class="red">DONE.</span></h1>
        <p class="hero-sub">Session logged. Recovery starts now — here's what's coming next.</p>
        ${nextInlineHtml(info, true)}
        <button type="button" class="btn btn-outline" data-action="go" data-view="progress">${icon('progress', 17, 2)} View Progress</button>
        <div style="margin-top:12px;text-align:center">
          <button type="button" class="link-btn" data-action="start-workout">${icon('plus', 13, 2.4)} Log another session today (Workout ${esc(info.type)})</button>
        </div>
      </div>
    </section>`;
  }

  // Today's session or an overdue one.
  const overdue = info.status === 'overdue';
  const totalSets = info.exercises.reduce((sum, ex) => sum + ex.sets, 0);
  const eyebrow = overdue
    ? `Up next · was due ${fmtDateMedium(info.date).replace(',', '')}`
    : `Today's session · ${WORKOUTS[info.type].name}`;
  return `<section class="hero hero--workout">
    <div class="hero-ghost" aria-hidden="true">${esc(info.type)}</div>
    <div class="hero-beam" aria-hidden="true"></div>
    <div class="hero-content">
      <div class="hero-eyebrow"><span class="dot"></span>${esc(eyebrow)}</div>
      <h1 class="hero-title">WORKOUT <span class="red">${esc(info.type)}</span></h1>
      <p class="hero-sub">${esc(info.tagline)}</p>
      <div class="hero-meta">
        <span class="meta-pill">${info.exercises.length} lifts</span>
        <span class="meta-pill">${totalSets} sets</span>
        <span class="meta-pill">Rest ${fmtTimer(state.settings.timerSeconds)}</span>
      </div>
      <button type="button" class="btn btn-primary" data-action="start-workout">Start Workout ${icon('arrowRight', 18, 2.2)}</button>
    </div>
  </section>`;
}

function liftListHtml(ctx, info) {
  const unit = ctx.state.unit || ctx.state.settings.unit;
  const timer = fmtTimer(ctx.state.settings.timerSeconds);
  return `<div class="lift-list">
    ${info.exercises
      .map((ex, i) => {
        const next = ex.weightAfter;
        const note =
          ex.fails > 0
            ? `Missed ${ex.fails}× · repeat`
            : `Then <b>${fmtWeight(next, unit)}</b>`;
        return `<div class="lift-row">
          <span class="lift-index">${String(i + 1).padStart(2, '0')}</span>
          <div class="lift-main">
            <div class="lift-name">${esc(LIFTS[ex.lift].name)}</div>
            <div class="lift-sub">${ex.sets} × ${ex.reps} · Rest ${timer}</div>
          </div>
          <div class="lift-target">
            <div class="lift-weight">${trimNum(ex.weight, 2)}<span class="lift-unit">${esc(unit)}</span></div>
            <span class="lift-next">${note}</span>
          </div>
        </div>`;
      })
      .join('')}
  </div>`;
}

export function renderToday(ctx) {
  const { state, ui, draft } = ctx;
  const today = todayStr();
  const unit = state.settings.unit;
  const info = nextSessionInfo(state);
  const tip = coachTip(state);
  const stats = computeStats(state, today);

  let listHeading = "Today's Lifts";
  let listMeta = `${info.exercises.length} lifts · ${info.exercises.reduce((s, e) => s + e.sets, 0)} sets`;
  let listInfo = info;
  if (draft) {
    listHeading = 'Session Lifts';
  } else if (info.status === 'upcoming') {
    listHeading = info.completedToday ? 'Up Next' : 'Next Session';
    listMeta = `${WORKOUTS[info.type].name} · ${info.exercises.length} lifts`;
  } else if (info.status === 'overdue') {
    listHeading = 'Up Next';
  }

  return `<main class="screen today-screen">
    ${topbarHtml(unit)}
    <div class="today-date"><span>${esc(fmtDateLong(today))}</span><span class="week">Week ${String(stats.currentWeek).padStart(2, '0')}</span></div>
    ${heroHtml(ctx, info, today)}
    ${weekStripHtml(state, today)}

    <div class="section-head">
      <h2 class="section-title">${esc(listHeading)}</h2>
      <span class="section-meta">${esc(listMeta)}</span>
    </div>
    ${liftListHtml(ctx, listInfo)}

    <div class="section-head">
      <h2 class="section-title">Coach's Note</h2>
      <span class="section-meta">${tip.tone === 'warn' ? 'Needs attention' : 'Auto-regulated'}</span>
    </div>
    <section class="tip-card ${tip.tone === 'warn' ? 'is-warn' : ''}">
      <div class="tip-icon">${icon(tip.tone === 'warn' ? 'warning' : 'bolt', 19, 2)}</div>
      <div>
        <div class="tip-label">${tip.tone === 'warn' ? 'Heads up' : "Coach's tip"}</div>
        <div class="tip-title">${esc(tip.title)}</div>
        <p class="tip-body">${esc(tip.body)}</p>
      </div>
    </section>

    <p class="fineprint">${icon('lock', 12, 2)}Logged on this device · Works offline</p>
  </main>`;
}
