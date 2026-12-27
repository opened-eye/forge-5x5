// Active workout: log every set, auto-start the rest timer, finish to commit.
import { icon } from '../icons.js';
import {
  LIFTS,
  nextSessionInfo,
  draftCounts,
  findNextSet,
  fmtClock,
  fmtTimer,
  trimNum,
  incrementFor,
} from '../program.js';
import { esc, pct, statPill } from '../ui.js';

function exCardHtml(ex, ei, next, unit) {
  const meta = LIFTS[ex.lift];
  const done = ex.logs.filter((l) => l.done).length;
  const complete = done === ex.targetSets;
  const rows = ex.logs
    .map((log, si) => {
      const isNext = next && next.exIndex === ei && next.setIndex === si;
      const failed = log.done && log.reps < ex.targetReps;
      const cls = ['set-row'];
      if (log.done) cls.push(failed ? 'is-failed' : 'is-done');
      else if (isNext) cls.push('is-next');
      const checkLabel = log.done
        ? `Set ${si + 1} logged with ${log.reps} reps. Tap to undo`
        : `Log set ${si + 1} with ${log.reps} reps`;
      return `<div class="${cls.join(' ')}" data-ex="${ei}" data-set="${si}">
        <button type="button" class="set-check" data-action="toggle-set" data-ex="${ei}" data-set="${si}" aria-label="${checkLabel}" aria-pressed="${log.done}">${icon('check', 19, 2.8)}</button>
        <span class="set-name">Set ${si + 1}</span>
        <div class="set-reps" role="group" aria-label="Set ${si + 1} reps">
          <button type="button" class="rep-btn" data-action="rep-minus" data-ex="${ei}" data-set="${si}" aria-label="Decrease reps" ${log.reps <= 0 ? 'disabled' : ''}>${icon('minus', 14, 2.6)}</button>
          <span class="rep-val" aria-live="polite">${log.reps}</span>
          <button type="button" class="rep-btn" data-action="rep-plus" data-ex="${ei}" data-set="${si}" aria-label="Increase reps" ${log.reps >= ex.targetReps ? 'disabled' : ''}>${icon('plus', 14, 2.6)}</button>
        </div>
        <span class="set-weight">${trimNum(ex.weight, 2)}<small>${esc(unit)}</small></span>
      </div>`;
    })
    .join('');

  return `<section class="ex-card ${complete ? 'is-complete' : ''}" data-ex-card="${ei}">
    <div class="ex-head">
      <span class="ex-num">${String(ei + 1).padStart(2, '0')}</span>
      <h2 class="ex-name">${esc(meta.name)}</h2>
      <span class="ex-badge">${done}/${ex.targetSets}</span>
    </div>
    <div class="ex-meta">
      <span><b>${ex.targetSets} × ${ex.targetReps}</b> · ${trimNum(ex.weight, 2)} ${esc(unit)}</span>
      <span class="ex-next">All reps → <b>+${trimNum(incrementFor(ex.lift, unit), 2)} ${esc(unit)}</b></span>
    </div>
    <div class="sets">${rows}</div>
  </section>`;
}

function restBarHtml(runtime) {
  const rest = runtime.rest;
  if (!rest) return '';
  const remainingMs = Math.max(0, rest.endsAt - Date.now());
  const done = remainingMs <= 0;
  if (done) {
    return `<div class="rest-bar is-done" id="rest-bar" role="timer" aria-live="polite">
      <span class="rest-icon">${icon('check', 20, 2.4)}</span>
      <div class="rest-info">
        <div class="rest-label">Rest complete</div>
        <div class="rest-time">Next set ready</div>
      </div>
      <div class="rest-actions">
        <button type="button" class="rest-btn" data-action="rest-dismiss">Dismiss</button>
      </div>
    </div>`;
  }
  const total = Math.max(1, rest.totalMs);
  const width = Math.max(0, Math.min(100, (remainingMs / total) * 100));
  return `<div class="rest-bar" id="rest-bar" role="timer" aria-live="off">
    <span class="rest-icon">${icon('timer', 20, 2)}</span>
    <div class="rest-info">
      <div class="rest-label">Rest</div>
      <div class="rest-time" id="rest-time">${fmtClock(Math.ceil(remainingMs / 1000))}</div>
    </div>
    <div class="rest-track"><span class="rest-fill" id="rest-fill" style="width:${width}%"></span></div>
    <div class="rest-actions">
      <button type="button" class="rest-btn" data-action="rest-plus">+30s</button>
      <button type="button" class="rest-btn" data-action="rest-dismiss">Skip</button>
    </div>
  </div>`;
}

export function renderWorkout(ctx) {
  const { state, draft, runtime } = ctx;
  if (!draft) return '';
  const unit = state.settings.unit;
  const info = nextSessionInfo(state);
  const counts = draftCounts(draft);
  const next = findNextSet(draft);
  const percent = pct(counts.done, counts.total);
  const allDone = counts.done >= counts.total;
  const week = info.week || 1;
  const setWord = counts.total === 1 ? 'set' : 'sets';

  return `<div class="workout-screen">
    <header class="wk-header">
      <div class="wk-top">
        <button type="button" class="icon-btn" data-action="close-workout" aria-label="Close workout">${icon('x', 19, 2.2)}</button>
        <div class="wk-title-wrap">
          <div class="wk-kicker">Week ${String(week).padStart(2, '0')} · Session ${draft.index + 1}</div>
          <h1 class="wk-title">Workout ${esc(draft.type)}</h1>
          <div class="wk-clock">${icon('clock', 12, 2)}<span id="wk-clock">${fmtClock(runtime.elapsedBase + Math.floor((Date.now() - runtime.startedAt) / 1000))}</span></div>
        </div>
        <button type="button" class="icon-btn" data-action="show-timer" aria-label="Rest timer settings">${icon('timer', 19, 2)}</button>
      </div>
      <div class="wk-progress">
        <div class="wk-progress-meta"><span><b>${counts.done}</b> of ${counts.total} ${setWord}</span><span>${percent}%</span></div>
        <div class="wk-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${counts.total}" aria-valuenow="${counts.done}" aria-label="Sets logged"><div class="wk-progress-fill" id="wk-progress-fill" style="width:${percent}%"></div></div>
      </div>
    </header>

    <main class="wk-body">
      <p class="wk-intro">Tap the circle to log a set. Short on reps? Lower the number first — <b>the app handles the rest.</b> Rest timer: <b>${fmtTimer(state.settings.timerSeconds)}</b>.</p>
      ${draft.exercises.map((ex, ei) => exCardHtml(ex, ei, next, unit)).join('')}
      <div class="hero-meta" style="margin:14px 3px 0">
        ${statPill('timer', `Rest ${fmtTimer(state.settings.timerSeconds)}`)}
        ${state.settings.autoTimer ? statPill('bolt', 'Auto timer on') : ''}
        ${!state.settings.sound ? '' : statPill('sound', 'Sound on')}
      </div>
    </main>

    <footer class="wk-footer">
      ${restBarHtml(runtime)}
      ${
        allDone
          ? `<button type="button" class="btn btn-primary btn-block" data-action="finish-workout">Finish Workout ${icon('check', 19, 2.6)}</button>`
          : `<button type="button" class="btn btn-outline btn-block" data-action="finish-workout">Finish Early</button>`
      }
    </footer>
  </div>`;
}
