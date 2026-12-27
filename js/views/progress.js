// Progress: totals, estimated 1RM / working-weight trend, weekly volume, PRs and history.
import { icon } from '../icons.js';
import {
  LIFTS,
  PROGRESS_LIFTS,
  estimate1RM,
  fmtDateShort,
  fmtVolume,
  fmtInt,
  fmtDurationShort,
  trimNum,
  todayStr,
  liftSeries,
  computeWeeklyVolume,
  computeStats,
} from '../program.js';
import { esc, compactVolume, topbarHtml } from '../ui.js';

const METRIC_LABEL = {
  est: { name: 'Est. 1RM', short: 'Est. 1RM' },
  weight: { name: 'Working Weight', short: 'Weight' },
};

function statsHtml(stats, unit) {
  return `<div class="stats-grid">
    <div class="stat-card is-accent">
      <div class="stat-label">Sessions</div>
      <div class="stat-value">${fmtInt(stats.totalSessions)}</div>
      <div class="stat-sub">${stats.activeWeeks} active ${stats.activeWeeks === 1 ? 'week' : 'weeks'} · ${fmtInt(stats.totalReps)} reps</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Volume Lifted</div>
      <div class="stat-value">${compactVolume(stats.totalVolume)}<small>${esc(unit)}</small></div>
      <div class="stat-sub">${esc(fmtVolume(stats.totalVolume, unit))}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Current Streak</div>
      <div class="stat-value">${fmtInt(stats.currentStreak)}</div>
      <div class="stat-sub">Full sessions · best run ${fmtInt(stats.bestStreak)}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Personal Bests</div>
      <div class="stat-value">${stats.prCount}<small>/ ${PROGRESS_LIFTS.length} lifts</small></div>
      <div class="stat-sub">${stats.prCount === PROGRESS_LIFTS.length ? 'Every lift on the board' : 'Keep logging to set them all'}</div>
    </div>
  </div>`;
}

// Pick clean gridline values (2–5 lines) that cover every data point.
function niceScale(values) {
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (hi - lo < 1e-6) {
    const pad = Math.max(2.5, hi * 0.08);
    lo -= pad;
    hi += pad;
  } else {
    const pad = (hi - lo) * 0.1;
    lo -= pad;
    hi += pad;
  }
  if (lo < 0) lo = 0;
  const candidates = [0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100];
  let step = candidates[candidates.length - 1];
  for (const s of candidates) {
    const n = Math.ceil(hi / s - 1e-9) - Math.floor(lo / s + 1e-9) + 1;
    if (n >= 2 && n <= 5) {
      step = s;
      break;
    }
  }
  const a = Math.floor(lo / step + 1e-9);
  const b = Math.ceil(hi / step - 1e-9);
  const ticks = [];
  for (let i = a; i <= b; i++) ticks.push(Math.round(i * step * 100) / 100);
  return { min: ticks[0], max: ticks[ticks.length - 1], ticks, step };
}

function trendSvg(points, metric, unit) {
  const W = 320;
  const H = 186;
  const padL = 38;
  const padR = 14;
  const padT = 22;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const values = points.map((p) => p.value);
  const { min, max, ticks, step } = niceScale(values);
  const n = points.length;
  const xFor = (i) => (n <= 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW);
  const yFor = (v) => padT + (1 - (v - min) / (max - min)) * plotH;

  const coords = points.map((p, i) => ({ x: xFor(i), y: yFor(p.value), p, i }));
  const line = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const area = n > 1 ? `${line} L${coords[n - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} L${coords[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z` : '';

  const tickDecimals = step % 1 !== 0 ? 1 : 0;
  const gridHtml = ticks
    .map((t) => {
      const y = yFor(t);
      return `<line class="ch-grid" x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke-dasharray="${t === min ? '0' : '3 4'}"/>
        <text class="ch-tick" x="${padL - 8}" y="${(y + 3.2).toFixed(1)}" text-anchor="end">${esc(trimNum(t, tickDecimals))}</text>`;
    })
    .join('');

  const labelIdx = n <= 1 ? [0] : n === 2 ? [0, 1] : [0, Math.floor((n - 1) / 2), n - 1];
  const xLabels = labelIdx
    .map((i) => {
      const x = xFor(i);
      const anchor = n <= 1 ? 'middle' : i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle';
      const label = i === 0 && n > 1 ? 'Start' : fmtDateShort(points[i].date);
      return `<text class="ch-axis-tick" x="${x.toFixed(1)}" y="${H - 6}" text-anchor="${anchor}">${esc(label)}</text>`;
    })
    .join('');

  const dots = coords
    .map((c) => {
      const isFirst = c.i === 0;
      const isLast = c.i === n - 1 && n > 1;
      if (isLast) {
        return `<circle class="ch-last-glow" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="9"/><circle class="ch-dot-last" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="5"/>`;
      }
      if (isFirst) return `<circle class="ch-dot-start" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${n === 1 ? 4 : 3.2}"/>`;
      return `<circle class="ch-dot" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.4"/>`;
    })
    .join('');

  const unitLabel = `<text class="ch-axis-tick" x="${padL - 8}" y="${padT - 11}" text-anchor="end">${esc(unit)}</text>`;
  return `<div class="chart-wrap">
    <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(METRIC_LABEL[metric].name)} trend in ${esc(unit)}">
      <defs>
        <linearGradient id="trendArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#f02b38" stop-opacity="0.3"/>
          <stop offset="1" stop-color="#f02b38" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${gridHtml}
      ${unitLabel}
      ${area ? `<path class="ch-area" d="${area}"/>` : ''}
      ${n > 1 ? `<path class="ch-line" d="${line}"/>` : ''}
      ${dots}
      ${xLabels}
    </svg>
  </div>`;
}

function trendPanel(ctx) {
  const { state, ui } = ctx;
  const unit = state.settings.unit;
  const lift = PROGRESS_LIFTS.includes(ui.progress.lift) ? ui.progress.lift : 'squat';
  const metric = ui.progress.metric === 'weight' ? 'weight' : 'est';
  const points = liftSeries(state, lift, metric);
  const values = points.map((p) => p.value);
  const first = values[0] ?? 0;
  const last = values[values.length - 1] ?? 0;
  const gain = last - first;
  const best = Math.max(...values);
  const hasData = points.length > 1;
  const dec = metric === 'est' ? 1 : 2;

  return `<section class="panel">
    <div class="panel-head">
      <h2 class="panel-title">Lift Trend</h2>
      <div class="seg seg-dark seg-sm" role="group" aria-label="Chart metric">
        <button type="button" class="${metric === 'est' ? 'is-active' : ''}" data-action="progress-metric" data-metric="est" aria-pressed="${metric === 'est'}">Est. 1RM</button>
        <button type="button" class="${metric === 'weight' ? 'is-active' : ''}" data-action="progress-metric" data-metric="weight" aria-pressed="${metric === 'weight'}">Weight</button>
      </div>
    </div>
    <div class="chip-row" role="group" aria-label="Choose lift">
      ${PROGRESS_LIFTS.map(
        (id) => `<button type="button" class="lift-chip ${id === lift ? 'is-active' : ''}" data-action="progress-lift" data-lift="${id}" aria-pressed="${id === lift}">${esc(LIFTS[id].short)}</button>`
      ).join('')}
    </div>
    ${
      hasData
        ? trendSvg(points, metric, unit)
        : `<div class="chart-empty">${icon(lift === 'squat' ? 'dumbbell' : 'progress', 26, 1.7)}<div><b>No trend yet.</b> Log a session with ${esc(LIFTS[lift].name)} to start plotting your ${esc(METRIC_LABEL[metric].short)}.</div></div>`
    }
    <div class="trend-stats">
      <div class="trend-stat"><span>Start</span><b>${trimNum(first, dec)}<small>${esc(unit)}</small></b></div>
      <div class="trend-stat"><span>Latest</span><b>${trimNum(last, dec)}<small>${esc(unit)}</small></b></div>
      <div class="trend-stat ${gain > 0 ? 'is-gain' : ''}"><span>${metric === 'est' ? 'Best Est.' : 'Best'}</span><b>${trimNum(best, dec)}<small>${esc(unit)}</small></b></div>
    </div>
  </section>`;
}

function volumePanel(ctx) {
  const { state } = ctx;
  const unit = state.settings.unit;
  const today = todayStr();
  const weeks = computeWeeklyVolume(state, 8, today);
  const max = Math.max(1, ...weeks.map((w) => w.volume));
  const total = weeks.reduce((a, w) => a + w.volume, 0);
  const anyVolume = weeks.some((w) => w.volume > 0);

  return `<section class="panel">
    <div class="panel-head">
      <h2 class="panel-title">Weekly Volume</h2>
      <span class="vol-summary"><b>${compactVolume(total)}</b> ${esc(unit)} · last ${weeks.length}w</span>
    </div>
    ${
      anyVolume
        ? `<div class="vol-chart" role="img" aria-label="Weekly training volume for the last ${weeks.length} weeks">
            ${weeks
              .map((w) => {
                const h = w.volume > 0 ? Math.max(5, Math.round((w.volume / max) * 100)) : 0;
                return `<div class="vol-col ${w.isCurrent ? 'is-current' : ''} ${w.volume <= 0 ? 'is-zero' : ''}">
                  <span class="vol-val">${w.volume > 0 ? compactVolume(w.volume) : ''}</span>
                  <div class="vol-bar-wrap"><div class="vol-bar" style="height:${h}%"></div></div>
                  <span class="vol-wk">${w.isCurrent ? 'Now' : `W${w.week}`}</span>
                </div>`;
              })
              .join('')}
          </div>
          <p class="summary-foot-note" style="margin-top:12px">Volume = weight × reps for every completed rep. It's the simplest way to see if you're doing more work over time.</p>`
        : `<div class="vol-empty">Finish your first session and your weekly training volume will build up here.</div>`
    }
  </section>`;
}

function prPanel(ctx) {
  const { state } = ctx;
  const unit = state.settings.unit;
  const { prs } = computeStats(state, todayStr());
  return `<section class="panel">
    <div class="panel-head">
      <h2 class="panel-title">Personal Bests</h2>
      <span class="section-meta">Heaviest full session</span>
    </div>
    <div class="pr-list">
      ${PROGRESS_LIFTS.map((id) => {
        const pr = prs[id];
        const has = pr.weight != null;
        return `<div class="pr-row">
          <span class="pr-icon ${has ? 'is-set' : ''}">${icon(has ? 'trophy' : 'target', 17, 2)}</span>
          <div class="pr-main">
            <div class="pr-name">${esc(LIFTS[id].name)}</div>
            <div class="pr-sub">${has ? `Est. 1RM ${trimNum(pr.est, 1)} ${esc(unit)}` : 'No full session completed yet'}</div>
          </div>
          <div class="pr-value">
            <div class="pr-weight ${has ? '' : 'is-empty'}">${has ? `${trimNum(pr.weight, 2)}<small>${esc(unit)}</small>` : '—'}</div>
            <div class="pr-est">${has ? fmtDateShort(pr.date) : 'Locked'}</div>
          </div>
        </div>`;
      }).join('')}
    </div>
  </section>`;
}

function historyHtml(ctx) {
  const { state } = ctx;
  const sessions = [...state.sessions].reverse();
  if (!sessions.length) {
    return `<div class="empty-card">
      <span class="empty-ico">${icon('progress', 22, 1.9)}</span>
      <div class="empty-title">No sessions yet</div>
      <p class="empty-text">Your logged workouts will show up here with weights, reps and volume.</p>
    </div>`;
  }
  return `<div class="history-card">
    ${sessions
      .map((s) => {
        const md = fmtDateShort(s.date); // "Jan 5"
        const [mon, day] = md.split(' ');
        const doneSets = s.exercises.reduce((a, ex) => a + ex.sets.filter((x) => x.reps > 0).length, 0);
        const totalSets = s.exercises.reduce((a, ex) => a + ex.targetSets, 0);
        const title = s.exercises.map((ex) => `${LIFTS[ex.lift].short} ${trimNum(ex.weight, 2)}`).join(' · ');
        return `<button type="button" class="history-row" data-action="open-session" data-id="${esc(s.id)}">
          <span class="hist-date"><span class="hist-mon">${esc(mon)}</span><span class="hist-md">${esc(day)}</span></span>
          <span class="type-badge type-badge--${s.type} type-badge--sm">${s.type}</span>
          <span class="hist-main">
            <span class="hist-title" style="display:block">${esc(title)}</span>
            <span class="hist-meta" style="display:block">${doneSets}/${totalSets} sets · ${s.success ? 'All reps' : 'Missed reps'} · ${fmtDurationShort(s.durationSec)} · ${esc(fmtVolume(s.volume, state.settings.unit))}</span>
          </span>
          <span class="row-chev">${icon('chevronRight', 17, 2)}</span>
        </button>`;
      })
      .join('')}
  </div>`;
}

export function renderProgress(ctx) {
  const { state } = ctx;
  const unit = state.settings.unit;
  const today = todayStr();
  const stats = computeStats(state, today);
  return `<main class="screen progress-screen">
    ${topbarHtml(unit)}
    <div class="page-head">
      <span class="kicker">The Receipts</span>
      <h1 class="page-title">Progress.</h1>
      <p class="page-sub">Every rep is banked. Watch the working weights climb, week after week.</p>
    </div>
    ${statsHtml(stats, unit)}
    ${trendPanel(ctx)}
    ${volumePanel(ctx)}
    ${prPanel(ctx)}
    <div class="section-head">
      <h2 class="section-title">Session History</h2>
      <span class="section-meta">${stats.totalSessions} logged</span>
    </div>
    ${historyHtml(ctx)}
    <p class="fineprint">${icon('lock', 12, 2)}All data stays on this device</p>
  </main>`;
}
