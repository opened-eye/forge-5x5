// Settings: schedule, units, timer, current weights, start date, backup and install.
import { icon } from '../icons.js';
import {
  LIFTS,
  ALL_LIFTS,
  TIMER_OPTIONS,
  fmtTimer,
  fmtWeight,
  trimNum,
  weightStep,
  barWeight,
  todayStr,
  addDays,
  weekdayOf,
} from '../program.js';
import { esc, topbarHtml, dayPickerHtml, scheduleAdvice, pickerNote } from '../ui.js';

function scheduleCard(state) {
  const advice = scheduleAdvice(state.settings.days);
  return `<section class="settings-card">
    <div class="settings-head">
      <h2 class="settings-title">Training Days</h2>
      <span class="section-meta">${esc(advice.sessions)}</span>
    </div>
    ${dayPickerHtml(state.settings.days, 'settings-day')}
    ${pickerNote(advice.text, advice.tone)}
    <p class="settings-hint">Sessions are worked through in order, A then B. If you train on an unplanned day, it simply takes the next session — nothing gets skipped.</p>
  </section>`;
}

function timerCard(state) {
  const s = state.settings;
  return `<section class="settings-card">
    <div class="settings-head">
      <h2 class="settings-title">Rest Timer</h2>
      <span class="section-meta">Between sets</span>
    </div>
    <div class="timer-chips" role="group" aria-label="Rest timer length">
      ${TIMER_OPTIONS.map(
        (sec) => `<button type="button" class="timer-chip ${s.timerSeconds === sec ? 'is-active' : ''}" data-action="settings-timer" data-seconds="${sec}" aria-pressed="${s.timerSeconds === sec}">${fmtTimer(sec)}${sec === 180 ? '<small>REC</small>' : ''}</button>`
      ).join('')}
    </div>
    <div class="setting-row" style="margin-top:12px">
      <div>
        <div class="setting-label">Auto-start after each set</div>
        <div class="setting-sub">Starts the countdown the moment you log a set.</div>
      </div>
      <button type="button" class="switch" role="switch" aria-checked="${s.autoTimer ? 'true' : 'false'}" aria-label="Auto-start rest timer" data-action="toggle-auto-timer"></button>
    </div>
    <div class="setting-row">
      <div>
        <div class="setting-label">Timer chime</div>
        <div class="setting-sub">Beeps and vibrates when rest is over.</div>
      </div>
      <button type="button" class="switch" role="switch" aria-checked="${s.sound ? 'true' : 'false'}" aria-label="Timer chime" data-action="toggle-sound"></button>
    </div>
  </section>`;
}

function weightsCard(state) {
  const unit = state.settings.unit;
  const step = weightStep(unit);
  const min = barWeight(unit);
  return `<section class="settings-card">
    <div class="settings-head">
      <h2 class="settings-title">Current Weights</h2>
      <span class="section-meta">Next session · ${esc(unit)}</span>
    </div>
    <div class="wt-list">
      ${ALL_LIFTS.map((id) => {
        const lift = state.lifts[id];
        const w = lift.weight;
        const canMinus = w - step >= min - 1e-9;
        const canPlus = w + step <= (unit === 'lb' ? 1100 : 500) + 1e-9;
        const fails = lift.fails || 0;
        const sub = `${LIFTS[id].sets} × ${LIFTS[id].reps}${fails > 0 ? ` · ${fails} missed ${fails === 1 ? 'attempt' : 'attempts'} at this weight` : ''}`;
        return `<div class="wt-row">
          <div class="wt-info">
            <div class="wt-name">${esc(LIFTS[id].name)}</div>
            <div class="wt-sets">${esc(sub)}</div>
          </div>
          <div class="stepper" role="group" aria-label="${esc(LIFTS[id].name)} working weight">
            <button type="button" class="step-btn" data-action="settings-weight" data-lift="${id}" data-dir="-1" aria-label="Decrease ${esc(LIFTS[id].name)} weight" ${canMinus ? '' : 'disabled'}>${icon('minus', 16, 2.4)}</button>
            <span class="step-val" aria-live="polite">${fmtWeight(w, unit)}</span>
            <button type="button" class="step-btn" data-action="settings-weight" data-lift="${id}" data-dir="1" aria-label="Increase ${esc(LIFTS[id].name)} weight" ${canPlus ? '' : 'disabled'}>${icon('plus', 16, 2.4)}</button>
          </div>
        </div>`;
      }).join('')}
    </div>
    <p class="settings-hint">Adjusting a weight here resets any missed-attempt count for that lift. Normal progression is automatic — finish all reps and the app adds ${esc(trimNum(step, 2))} ${esc(unit)} (${esc(trimNum(step * 2, 2))} ${esc(unit)} on Deadlift).</p>
    <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px;margin-top:6px">
      <button type="button" class="link-btn" data-action="settings-reset-weights">${icon('reset', 13, 2.2)} Reset to starting weights</button>
    </div>
  </section>`;
}

function prefsCard(state) {
  const s = state.settings;
  const today = todayStr();
  return `<section class="settings-card">
    <div class="settings-head">
      <h2 class="settings-title">Preferences</h2>
    </div>
    <div class="setting-row">
      <div>
        <div class="setting-label">Units</div>
        <div class="setting-sub">Switching converts every logged weight to the nearest 5 lb or 2.5 kg.</div>
      </div>
      <div class="seg seg-sm" role="group" aria-label="Weight units">
        <button type="button" class="${s.unit === 'kg' ? 'is-active' : ''}" data-action="settings-unit" data-unit="kg" aria-pressed="${s.unit === 'kg'}">KG</button>
        <button type="button" class="${s.unit === 'lb' ? 'is-active' : ''}" data-action="settings-unit" data-unit="lb" aria-pressed="${s.unit === 'lb'}">LB</button>
      </div>
    </div>
    <div class="setting-row">
      <div>
        <div class="setting-label">Program start date</div>
        <div class="setting-sub">Sets Week 1 and your weekly schedule.</div>
      </div>
      <input type="date" class="date-input" id="start-date-input" value="${esc(s.startDate)}" max="${today}" min="2020-01-01" aria-label="Program start date" data-change="start-date">
    </div>
    <p class="settings-hint">Week 1 starts on the week of your first scheduled session, so starting on a rest day doesn't waste a week.</p>
  </section>`;
}

function dataCard(state) {
  const count = state.sessions.length;
  return `<section class="settings-card">
    <div class="settings-head">
      <h2 class="settings-title">Your Data</h2>
      <span class="section-meta">${count} ${count === 1 ? 'session' : 'sessions'} saved</span>
    </div>
    <button type="button" class="row-btn" data-action="export-data">
      <span class="row-ico">${icon('download', 17, 2)}</span>
      <span class="row-main"><span style="display:block">Backup &amp; Export</span><span class="row-sub" style="display:block">Download a JSON file with everything</span></span>
      <span class="row-chev">${icon('chevronRight', 17, 2)}</span>
    </button>
    <button type="button" class="row-btn" data-action="import-data">
      <span class="row-ico">${icon('upload', 17, 2)}</span>
      <span class="row-main"><span style="display:block">Restore From Backup</span><span class="row-sub" style="display:block">Replaces current data with a backup file</span></span>
      <span class="row-chev">${icon('chevronRight', 17, 2)}</span>
    </button>
    <button type="button" class="row-btn is-danger" data-action="reset-all">
      <span class="row-ico">${icon('trash', 17, 2)}</span>
      <span class="row-main"><span style="display:block">Erase Everything</span><span class="row-sub" style="display:block">Delete all sessions and start fresh</span></span>
      <span class="row-chev">${icon('chevronRight', 17, 2)}</span>
    </button>
    <p class="settings-hint">Everything lives on this device only. Nothing is uploaded and no account is needed. Export a backup before switching phones or clearing Safari data.</p>
  </section>`;
}

function installCard(ctx) {
  const standalone = ctx.ui.standalone;
  return `<section class="settings-card">
    <div class="settings-head">
      <h2 class="settings-title">Install on Your iPhone</h2>
      <span class="install-status">${standalone ? 'Installed' : 'Home Screen'}</span>
    </div>
    ${
      standalone
        ? `<p class="about-text">You're running FORGE from your Home Screen — full screen, no browser bars, and it works without a connection. Everything you log stays on this device.</p>
           <div class="install-btn-row">
             <button type="button" class="btn btn-outline" data-action="share-app">${icon('share', 16, 2)} Share App</button>
             <button type="button" class="btn btn-outline" data-action="show-install">${icon('phone', 16, 2)} Reinstall Guide</button>
           </div>`
        : `<p class="about-text">Add FORGE to your Home Screen so it opens like a real app and keeps working offline. It takes about 15 seconds in Safari.</p>
           <div class="install-steps" style="margin-top:12px">
             <div class="install-step"><span class="install-num">1</span><span>Open this page in <b>Safari</b> on your iPhone.</span></div>
             <div class="install-step"><span class="install-num">2</span><span>Tap the <b>Share</b> button ${icon('share', 14, 2)} in the toolbar.</span></div>
             <div class="install-step"><span class="install-num">3</span><span>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</span></div>
             <div class="install-step"><span class="install-num">4</span><span>Open <b>FORGE 5×5</b> from your Home Screen and start lifting.</span></div>
           </div>
           <div class="install-btn-row">
             <button type="button" class="btn btn-outline" data-action="share-app">${icon('share', 16, 2)} Share This Page</button>
           </div>
           <p class="settings-hint">On Android, open in Chrome and choose <b>Install app</b> from the menu. On a computer, you can bookmark or install it from the address bar.</p>`
    }
  </section>`;
}

export function renderSettings(ctx) {
  const { state } = ctx;
  const unit = state.settings.unit;
  return `<main class="screen settings-screen">
    ${topbarHtml(unit)}
    <div class="page-head">
      <span class="kicker">Setup</span>
      <h1 class="page-title">Settings.</h1>
      <p class="page-sub">Your schedule, weights and timer. Tune it once and let the program do the thinking.</p>
    </div>
    ${scheduleCard(state)}
    ${timerCard(state)}
    ${weightsCard(state)}
    ${prefsCard(state)}
    ${dataCard(state)}
    ${installCard(ctx)}
    <section class="settings-card" style="margin-top:12px">
      <div class="settings-head"><h2 class="settings-title">About</h2></div>
      <p class="about-text"><b>FORGE 5×5</b> is an offline workout log for the StrongLifts 5×5 program: three full-body lifts per session, A and B alternating, and a little more weight every time you succeed. Not affiliated with StrongLifts — the official guide lives at stronglifts.com.</p>
      <div class="about-meta"><span>Version 1.0.0</span><span>Offline-first · No account</span></div>
    </section>
    <p class="settings-end">${icon('flame', 13, 2)}Built for the long game</p>
  </main>`;
}
