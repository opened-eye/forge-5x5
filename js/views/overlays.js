// Sheets and modals: finish summary, confirmations, session details, install guide.
import { icon } from '../icons.js';
import {
  LIFTS,
  TIMER_OPTIONS,
  fmtDateMedium,
  fmtDateShort,
  fmtDurationShort,
  fmtVolume,
  fmtTimer,
  fmtWeight,
  trimNum,
  incrementFor,
  programWeekNumber,
  firstTrainingDate,
} from '../program.js';
import { esc } from '../ui.js';

function backdrop(inner, label) {
  return `<div class="sheet-backdrop" data-action="backdrop-close">
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(label)}">
      <div class="sheet-handle" aria-hidden="true"></div>
      ${inner}
    </div>
  </div>`;
}

function closeBtn(label = 'Close') {
  return `<button type="button" class="icon-btn sheet-close" data-action="close-overlay" aria-label="${esc(label)}">${icon('x', 18, 2.2)}</button>`;
}

function setPills(ex) {
  return `<div class="set-pills" aria-label="${ex.sets.length} logged ${ex.sets.length === 1 ? 'set' : 'sets'}">${ex.sets
    .map((s) => `<span class="set-pill ${s.reps < ex.targetReps ? 'is-miss' : ''}">${s.reps}</span>`)
    .join('')}</div>`;
}

function outcomeFor(ex, unit) {
  if (ex.success) {
    const inc = ex.increment != null ? ex.increment : incrementFor(ex.lift, unit);
    return { text: `+${trimNum(inc, 2)} → ${fmtWeight(ex.nextWeight, unit)}`, tone: 'good' };
  }
  if (ex.deloaded) return { text: `Deload 10% → ${fmtWeight(ex.nextWeight, unit)}`, tone: 'warn' };
  const remaining = Math.max(0, 3 - (ex.failsAfter || 1));
  return {
    text: `Repeat ${fmtWeight(ex.weight, unit, false)} · ${remaining === 0 ? 'deload next miss' : `${remaining} more miss${remaining === 1 ? '' : 'es'} until deload`}`,
    tone: 'warn',
  };
}

function sessionRows(session, unit) {
  return `<div class="summary-list">
    ${session.exercises
      .map((ex) => {
        const out = outcomeFor(ex, unit);
        return `<div class="summary-row">
          <div class="summary-row-top">
            <span class="summary-lift">${esc(LIFTS[ex.lift].name)}</span>
            <span class="summary-weight">${fmtWeight(ex.weight, unit, false)}<small>${esc(unit)} × ${ex.targetReps}</small></span>
          </div>
          <div class="summary-row-bot">
            ${setPills(ex)}
            <span class="summary-outcome ${out.tone === 'warn' ? 'is-warn' : ''}">${esc(out.text)}</span>
          </div>
        </div>`;
      })
      .join('')}
  </div>`;
}

function sessionSheet(session, unit, { isSummary, state }) {
  const prs = session.prs || [];
  const done = session.success;
  const title = isSummary ? 'Work done.' : `Workout ${session.type}.`;
  const week = Math.max(1, programWeekNumber(session.date, firstTrainingDate(state.settings)));
  return `<div class="sheet-summary-top">
      <div>
        <div class="sheet-kicker">${isSummary ? `${fmtDateMedium(session.date)} · Week ${week}` : `Logged session · Week ${week}`}</div>
        <h2 class="sheet-title" id="sheet-title">${esc(title)}</h2>
      </div>
      <span class="summary-status ${done ? 'is-good' : 'is-warn'}">${done ? 'All reps hit' : 'Missed reps'}</span>
    </div>
    <div class="summary-meta">
      <span class="meta-pill"><b>${esc(fmtDateMedium(session.date))}</b></span>
      <span class="meta-pill">${icon('clock', 12, 2)} ${esc(fmtDurationShort(session.durationSec))}</span>
      <span class="meta-pill">${icon('dumbbell', 12, 2)} ${esc(fmtVolume(session.volume, unit))}</span>
    </div>
    ${
      prs.length
        ? `<div class="summary-prs">${prs.map((id) => `<span class="pr-pill">${icon('trophy', 12, 2.2)} ${esc(LIFTS[id].short)} PR · ${esc(fmtWeight(session.exercises.find((e) => e.lift === id).weight, unit))}</span>`).join('')}</div>`
        : ''
    }
    ${sessionRows(session, unit)}
    <p class="summary-foot-note">${done ? '<b>Progression applied.</b> Weights are already updated for your next session.' : '<b>Weights held.</b> Missed lifts repeat the same weight next session — three misses at one weight triggers a 10% deload automatically.'}</p>
    <div class="sheet-actions">
      ${isSummary ? `<button type="button" class="btn btn-primary" data-action="summary-progress">View Progress ${icon('arrowRight', 18, 2.2)}</button>` : ''}
      <button type="button" class="btn ${isSummary ? 'btn-outline' : 'btn-primary'}" data-action="close-overlay">${isSummary ? 'Done' : 'Close'}</button>
    </div>`;
}

function discardSheet(count, total) {
  const hasSets = count > 0;
  return `<div class="sheet-kicker is-warn">${icon('warning', 13, 2.2)} Unsaved workout</div>
    <h2 class="sheet-title" id="sheet-title">${hasSets ? 'Close without finishing?' : 'Discard this session?'}</h2>
    <p class="sheet-text">${hasSets ? `You've logged <b>${count} of ${total} sets</b>. Finishing now records the rest as missed reps; discarding throws the draft away.` : "You haven't logged any sets yet. Nothing will be saved if you discard it."}</p>
    <div class="sheet-actions">
      ${hasSets ? `<button type="button" class="btn btn-primary" data-action="confirm-finish">Finish &amp; Save Session ${icon('check', 18, 2.4)}</button>` : ''}
      <button type="button" class="btn ${hasSets ? 'btn-outline' : 'btn-danger'}" data-action="confirm-discard">Discard Workout</button>
      <button type="button" class="btn btn-ghost" data-action="close-overlay">Keep Training</button>
    </div>`;
}

function confirmFinishEarlySheet(remaining, total) {
  return `<div class="sheet-kicker is-warn">${icon('warning', 13, 2.2)} Finish early</div>
    <h2 class="sheet-title" id="sheet-title">${remaining} ${remaining === 1 ? 'set' : 'sets'} left.</h2>
    <p class="sheet-text">If you finish now, only the sets you've logged count. Any unfinished lift is recorded as <b>missed reps</b> — you'll repeat the same weight next session, and three misses in a row trigger a 10% deload.</p>
    <div class="sheet-actions">
      <button type="button" class="btn btn-primary" data-action="confirm-finish">Finish &amp; Save Session</button>
      <button type="button" class="btn btn-ghost" data-action="close-overlay">Keep Training</button>
    </div>`;
}

function resetAllSheet() {
  return `${closeBtn()}
    <div class="sheet-kicker is-warn">${icon('warning', 13, 2.2)} Point of no return</div>
    <h2 class="sheet-title" id="sheet-title">Erase everything?</h2>
    <p class="sheet-text">This permanently deletes <b>every logged session</b>, your current weights, PRs and settings from this device. It can't be undone. Export a backup first if you might want your history back.</p>
    <div class="sheet-actions">
      <button type="button" class="btn btn-danger" data-action="confirm-reset-all">${icon('trash', 17, 2.2)} Erase Everything</button>
      <button type="button" class="btn btn-ghost" data-action="close-overlay">Cancel</button>
    </div>`;
}

function resetWeightsSheet(nextWeight) {
  return `${closeBtn()}
    <div class="sheet-kicker">${icon('reset', 13, 2.2)} Working weights</div>
    <h2 class="sheet-title" id="sheet-title">Reset to starting weights?</h2>
    <p class="sheet-text">Every lift goes back to the recommended new-lifter starting weight and missed-attempt counts reset. <b>Your logged sessions and PRs stay untouched.</b></p>
    <div class="sheet-actions">
      <button type="button" class="btn btn-primary" data-action="confirm-reset-weights">Reset Weights</button>
      <button type="button" class="btn btn-ghost" data-action="close-overlay">Cancel</button>
    </div>`;
}

function importSheet(incoming, currentCount) {
  const md = fmtDateShort(incoming.settings.startDate);
  return `${closeBtn()}
    <div class="sheet-kicker">${icon('upload', 13, 2.2)} Restore backup</div>
    <h2 class="sheet-title" id="sheet-title">Replace current data?</h2>
    <p class="sheet-text">This backup has <b>${incoming.sessions.length} logged ${incoming.sessions.length === 1 ? 'session' : 'sessions'}</b> in ${esc(incoming.settings.unit)}, starting ${esc(md)}. Restoring it replaces the ${currentCount} ${currentCount === 1 ? 'session' : 'sessions'} and settings currently on this device.</p>
    <div class="sheet-actions">
      <button type="button" class="btn btn-primary" data-action="confirm-import">Restore Backup</button>
      <button type="button" class="btn btn-ghost" data-action="close-overlay">Cancel</button>
    </div>`;
}

function timerSheet(state) {
  const s = state.settings;
  return `${closeBtn()}
    <div class="sheet-kicker">${icon('timer', 13, 2.2)} Rest timer</div>
    <h2 class="sheet-title" id="sheet-title">How long do you rest?</h2>
    <p class="sheet-text">StrongLifts recommends up to <b>3 minutes</b> between hard working sets. The new length applies to your next rest.</p>
    <div class="timer-chips" style="margin-top:16px" role="group" aria-label="Rest timer length inside workout">
      ${TIMER_OPTIONS.map(
        (sec) => `<button type="button" class="timer-chip ${s.timerSeconds === sec ? 'is-active' : ''}" data-action="workout-timer" data-seconds="${sec}" aria-pressed="${s.timerSeconds === sec}">${fmtTimer(sec)}${sec === 180 ? '<small>REC</small>' : ''}</button>`
      ).join('')}
    </div>
    <div class="sheet-actions">
      <button type="button" class="btn btn-outline" data-action="close-overlay">Done</button>
    </div>`;
}

function installSheet(ctx) {
  return `${closeBtn()}
    <div class="sheet-kicker">${icon('phone', 13, 2.2)} iPhone install guide</div>
    <h2 class="sheet-title" id="sheet-title">Put FORGE on your Home Screen.</h2>
    <div class="install-steps" style="margin-top:14px">
      <div class="install-step"><span class="install-num">1</span><span>Open this page in <b>Safari</b> on your iPhone. (Links opened inside Instagram, WhatsApp or Mail won't work — tap the menu and choose <b>Open in Safari</b>.)</span></div>
      <div class="install-step"><span class="install-num">2</span><span>Tap the <b>Share</b> button ${icon('share', 14, 2)} in the toolbar.</span></div>
      <div class="install-step"><span class="install-num">3</span><span>Scroll the share sheet and tap <b>Add to Home Screen</b>.</span></div>
      <div class="install-step"><span class="install-num">4</span><span>Tap <b>Add</b> in the top-right corner. FORGE appears as an app icon.</span></div>
      <div class="install-step"><span class="install-num">5</span><span>Open it from the Home Screen. Log one test set, turn on Airplane Mode, and confirm it still loads offline.</span></div>
    </div>
    <p class="summary-foot-note" style="margin-top:14px">${ctx.ui.standalone ? "You're already running installed — nice." : 'Installing works from any HTTPS link. Keep the link handy if you ever need to install on another phone.'}</p>
    <div class="sheet-actions">
      <button type="button" class="btn btn-primary" data-action="close-overlay">Got It</button>
    </div>`;
}

function exportTextSheet(json, fileName) {
  return `${closeBtn()}
    <div class="sheet-kicker">${icon('download', 13, 2.2)} Backup data</div>
    <h2 class="sheet-title" id="sheet-title">Copy your backup.</h2>
    <p class="sheet-text">Automatic download wasn't available here. Copy the text below into a note or file named <b>${esc(fileName)}</b>. Keep it somewhere safe — you can restore it from Settings.</p>
    <textarea class="backup-text" id="backup-text" readonly rows="8" aria-label="Backup JSON" style="width:100%;margin-top:14px;padding:12px;border-radius:14px;border:1px solid var(--line);background:#0b0b0e;color:var(--text-dim);font-family:ui-monospace,Menlo,monospace;font-size:11px;line-height:1.5;resize:vertical">${esc(json)}</textarea>
    <div class="sheet-actions">
      <button type="button" class="btn btn-primary" data-action="copy-backup">Copy to Clipboard</button>
      <button type="button" class="btn btn-ghost" data-action="close-overlay">Close</button>
    </div>`;
}

function tabsSheet(ctx) {
  // Goal of the sheet "day preview": shows what tapping a plan row means.
  return `${closeBtn()}
    <div class="sheet-kicker">${icon('info', 13, 2.2)} Plan</div>
    <h2 class="sheet-title" id="sheet-title">How the plan works.</h2>
    <p class="sheet-text">Your selected training days create a repeating schedule starting from your program start date. The next session is always the next unlogged slot.</p>
    <div class="summary-list" style="margin-top:14px">
      <div class="summary-row"><div class="summary-row-top"><span class="summary-lift">Log early or late</span></div><p class="summary-foot-note" style="margin:6px 0 0">Train on a rest day and that session fills the next due slot. If you fall behind, your next session stays due — the A/B sequence picks up right where you left off.</p></div>
      <div class="summary-row"><div class="summary-row-top"><span class="summary-lift">Weights on the plan</span></div><p class="summary-foot-note" style="margin:6px 0 0">Future weights are projections: every upcoming session adds weight assuming you hit all reps. Miss a rep and the projection for that lift shifts down to the repeated weight.</p></div>
      <div class="summary-row"><div class="summary-row-top"><span class="summary-lift">Weeks</span></div><p class="summary-foot-note" style="margin:6px 0 0">Weeks run Monday to Sunday. Week 1 is the week of your first scheduled session, so starting on a rest day never wastes a week.</p></div>
    </div>
    <div class="sheet-actions">
      <button type="button" class="btn btn-primary" data-action="close-overlay">Got It</button>
    </div>`;
}

export function renderOverlay(ctx) {
  const overlay = ctx.ui.overlay;
  if (!overlay) return '';
  const { state } = ctx;
  const unit = state.settings.unit;
  switch (overlay.type) {
    case 'summary': {
      const session = state.sessions.find((s) => s.id === overlay.sessionId) || overlay.session;
      if (!session) return '';
      return backdrop(sessionSheet(session, unit, { isSummary: true, state }), 'Workout summary');
    }
    case 'session': {
      const session = state.sessions.find((s) => s.id === overlay.sessionId);
      if (!session) return '';
      return backdrop(sessionSheet(session, unit, { isSummary: false, state }), 'Workout details');
    }
    case 'discard':
      return backdrop(discardSheet(overlay.count || 0, overlay.total || 1), 'Unsaved workout');
    case 'finish-early':
      return backdrop(confirmFinishEarlySheet(overlay.remaining || 0, overlay.total || 1), 'Finish early');
    case 'reset-all':
      return backdrop(resetAllSheet(), 'Erase everything');
    case 'reset-weights':
      return backdrop(resetWeightsSheet(), 'Reset weights');
    case 'import-confirm':
      return backdrop(importSheet(overlay.incoming, state.sessions.length), 'Restore backup');
    case 'timer':
      return backdrop(timerSheet(state), 'Rest timer');
    case 'install':
      return backdrop(installSheet(ctx), 'Install on iPhone');
    case 'plan-help':
      return backdrop(tabsSheet(ctx), 'How the plan works');
    case 'export-text':
      return backdrop(exportTextSheet(overlay.json, overlay.fileName), 'Backup data');
    default:
      return '';
  }
}
