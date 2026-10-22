'use strict';
// ============================================================================
// Train Labs — App Entry Point
// Initializes all modules, wires up events, manages global UI state
// ============================================================================

window.NB = window.NB || {};

// ── Simple Event Bus ─────────────────────────────────────────────────────────
NB.EVENTS = (() => {
  const listeners = {};
  return {
    on(event, fn) { (listeners[event] = listeners[event] || []).push(fn); },
    off(event, fn) { if (listeners[event]) listeners[event] = listeners[event].filter(f => f !== fn); },
    emit(event, data) { (listeners[event] || []).forEach(fn => fn(data)); },
  };
})();

// ── App Init ──────────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  // Initialize modules. Each step runs on its own so one failure does not
  // stop the rest of the page from working.
  const safely = (name, fn) => {
    try { fn(); } catch (e) { console.error(`Start-up step "${name}" failed:`, e); }
  };
  safely('gamification', () => NB.GAMIFICATION.init());
  safely('workspace', () => NB.WORKSPACE.init());
  safely('auth', () => NB.AUTH?.init());
  safely('cards', () => NB.CARDS?.init());
  safely('character', () => NB.VISUALIZER.setCharacterEmotion('idle'));

  // Initial UI render
  safely('mission panel', updateInspectorMission);
  safely('xp', updateXPDisplay);
  safely('mode toggle', setupModeToggle);

  // ── Run / Stop Controls ────────────────────────────────────────────────────
  const runBtn     = document.getElementById('run-btn');
  const stopBtn    = document.getElementById('stop-btn');
  const resetBtn   = document.getElementById('reset-btn');
  const speedSlider = document.getElementById('speed-slider');
  const speedLabel  = document.getElementById('speed-label');
  const statusText  = document.getElementById('status-text');
  const statusDot   = document.getElementById('status-dot');

  const SPEED_LABELS = ['Very Slow', 'Slow', 'Normal', 'Fast', 'Turbo'];
  let isRunning = false;

  runBtn?.addEventListener('click', async () => {
    if (isRunning) return;
    isRunning = true;
    runBtn.disabled  = true;
    stopBtn.disabled = false;
    if (statusText) statusText.textContent = 'Running…';
    if (statusDot)  statusDot.classList.add('running');

    // Auto-switch to Console pane when execution starts so logs stream live
    switchInspectorTab('console');

    const stacks = NB.WORKSPACE.getStacks();
    if (stacks.length === 0 || stacks.every(s => s.length === 0)) {
      NB.VISUALIZER.log('No blocks in workspace. Add blocks from the palette to get started.', 'warn');
      NB.VISUALIZER.showMessage('Select a block from the palette to begin building.');
      isRunning = false;
      runBtn.disabled  = false;
      stopBtn.disabled = true;
      if (statusDot) statusDot.classList.remove('running');
      return;
    }

    const speed = +speedSlider?.value || 3;
    await NB.EXECUTOR.run(stacks, speed);
  });

  stopBtn?.addEventListener('click', () => {
    NB.EXECUTOR.stop();
    NB.EVENTS.emit('run_complete');
  });

  resetBtn?.addEventListener('click', () => {
    NB.EXECUTOR.stop();
    NB.VISUALIZER.clearStage();
    NB.VISUALIZER.clearConsole();
    NB.VISUALIZER.log('Reset. Workspace is ready to run.', 'info');
    NB.VISUALIZER.setCharacterEmotion('idle');
    NB.EVENTS.emit('run_complete');
  });

  NB.EVENTS.on('run_complete', () => {
    isRunning = false;
    if (runBtn)     runBtn.disabled  = false;
    if (stopBtn)    stopBtn.disabled = true;
    if (statusText) statusText.textContent = 'Ready';
    if (statusDot)  statusDot.classList.remove('running');
  });

  speedSlider?.addEventListener('input', () => {
    const v = +speedSlider.value;
    if (speedLabel) speedLabel.textContent = SPEED_LABELS[v - 1] || 'Normal';
  });

  // ── Inspector Tab Switching ────────────────────────────────────────────────
  document.querySelectorAll('.inspector-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const pane = tab.dataset.pane;
      if (pane) switchInspectorTab(pane);
    });
  });

  // Fullscreen stage toggle (just switches to stage pane)
  document.getElementById('fullscreen-stage-btn')?.addEventListener('click', () => {
    switchInspectorTab('stage');
  });

  // ── Console Clear ──────────────────────────────────────────────────────────
  document.getElementById('clear-console-btn')?.addEventListener('click', () => {
    NB.VISUALIZER.clearConsole();
    NB.VISUALIZER.log('Console cleared.', 'info');
  });

  // ── Nav Rail: view switching ───────────────────────────────────────────────
  document.querySelectorAll('.nav-item[data-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-item[data-view]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      // Future: switch section views. For now just track state.
      const view = btn.dataset.view;
      NB.VISUALIZER.log(`Switched to ${view} view.`, 'info');
    });
  });

  // ── "All missions" & "Reset mission" inspector links ──────────────────────
  document.getElementById('inspector-all-missions-btn')?.addEventListener('click', () => { location.hash = 'dashboard'; });
  document.getElementById('inspector-reset-mission-btn')?.addEventListener('click', () => {
    const active = NB.GAMIFICATION.getActiveMission();
    if (active) {
      NB.GAMIFICATION.resetMission(active.id);
      NB.VISUALIZER.log(`Mission "${active.name}" progress reset.`, 'info');
    }
  });

  // ── Modal Close Wiring ─────────────────────────────────────────────────────
  document.querySelectorAll('.modal-close').forEach(btn => {
    btn.addEventListener('click', () => btn.closest('.modal')?.classList.add('hidden'));
  });
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', () => overlay.closest('.modal')?.classList.add('hidden'));
  });

  document.getElementById('help-btn')?.addEventListener('click', () => toggleModal('help-modal', true));

  // ── Gamification Events ────────────────────────────────────────────────────
  // Progress shows up as a small notice instead of a popup; the details live
  // on the Dashboard.
  NB.EVENTS.on('xp_changed', updateXPDisplay);

  NB.EVENTS.on('levelup', ({ level }) => {
    updateXPDisplay();
    showToast(`Level up! You are now level ${level}.`);
    NB.VISUALIZER.log(`Level Up — you are now Level ${level}.`, 'success');
  });

  NB.EVENTS.on('badge_earned', (badge) => {
    showToast(`${badge.icon} Badge earned: ${badge.name}`);
    NB.VISUALIZER.log(`Badge earned: "${badge.name}" ${badge.icon}`, 'success');
  });

  NB.EVENTS.on('mission_step', ({ mission, stepIdx }) => {
    updateInspectorMission();
    const step = mission.steps[stepIdx];
    if (step) NB.VISUALIZER.log(`Task complete — "${step.desc}"`, 'success');
  });

  NB.EVENTS.on('mission_complete', (mission) => {
    updateInspectorMission();
    showToast(`Mission complete: ${mission.name} (+${mission.xpReward} XP)`);
    NB.VISUALIZER.log(`Mission complete: "${mission.name}" +${mission.xpReward} XP`, 'success');
  });

  NB.EVENTS.on('mission_reset', () => {
    updateInspectorMission();
  });

  NB.EVENTS.on('mission_changed', updateInspectorMission);

  // ── XP pill in the top bar ────────────────────────────────────────────────
  function updateXPDisplay() {
    const G = NB.GAMIFICATION;
    const progress = G.getXPProgress();
    const maxed = !Number.isFinite(progress.needed);
    const lvl = document.getElementById('level-num');
    if (lvl) lvl.textContent = G.getLevel();
    const fill = document.getElementById('xp-bar-fill');
    if (fill) fill.style.width = `${maxed ? 100 : Math.max(0, Math.min(100, progress.pct))}%`;
    const text = document.getElementById('xp-text');
    if (text) text.textContent = `${G.getXP()} XP`;
    const pill = document.getElementById('xp-display');
    if (pill) {
      pill.title = maxed
        ? `Level ${G.getLevel()}, top level. Open the Dashboard`
        : `${progress.current} / ${progress.needed} XP to level ${G.getLevel() + 1}. Open the Dashboard`;
    }
  }

  // ── Toast ─────────────────────────────────────────────────────────────────
  // Notices queue up so two at once (a badge and a level up) are both seen.
  const toastQueue = [];
  let toastBusy = false;
  function showToast(text) {
    toastQueue.push(text);
    if (!toastBusy) nextToast();
  }
  function nextToast() {
    const el = document.getElementById('toast');
    const text = toastQueue.shift();
    if (!el || text === undefined) { toastBusy = false; return; }
    toastBusy = true;
    el.textContent = text;
    el.classList.remove('hidden');
    setTimeout(() => {
      el.classList.add('hidden');
      setTimeout(nextToast, 250);
    }, 2600);
  }

  // ── Inspector Mission ──────────────────────────────────────────────────────
  function updateInspectorMission() {
    const missions = NB.GAMIFICATION.getMissions();
    const active = NB.GAMIFICATION.getActiveMission() || missions[missions.length - 1];
    if (!active) return;

    const completedSteps = active.steps.filter(s => s.done).length;
    const total = active.steps.length;
    const pct = Math.round((completedSteps / total) * 100);

    // Title / desc / reward
    const title = document.getElementById('inspector-mission-title');
    const desc  = document.getElementById('inspector-mission-desc');
    const pctEl  = document.getElementById('inspector-mission-pct');
    const barFill = document.getElementById('inspector-mission-bar-fill');
    const counter = document.getElementById('inspector-step-counter');

    if (title)   title.textContent   = active.name;
    if (desc)    desc.textContent    = active.description;
    // A kid-sized comparison for the idea behind this mission
    const analogy = document.getElementById('inspector-mission-analogy');
    if (analogy) {
      analogy.classList.toggle('hidden', !active.analogy);
      document.getElementById('inspector-mission-analogy-text').textContent = active.analogy || '';
    }
    if (pctEl)   pctEl.textContent   = `${pct}%`;
    if (barFill) barFill.style.width = `${pct}%`;
    if (counter) counter.textContent = `${completedSteps} / ${total}`;

    // Checklist
    const checklist = document.getElementById('inspector-mission-checklist');
    if (checklist) {
      checklist.innerHTML = active.steps.map((step, i) => `
        <div class="mission-step-item ${step.done ? 'step-completed' : ''}">
          <div class="step-indicator">
            <span class="step-indicator-check">${step.done ? '✓' : ''}</span>
          </div>
          <div class="step-details">
            <span class="step-text">${step.desc}</span>
            <span class="step-target-badge">${step.blockId}</span>
          </div>
        </div>
      `).join('');
    }
  }

  // ── Mode Toggle (Studio ⇄ Playground) ───────────────────────────────────
  function updateModeUI(mode) {
    const isPlayground = mode === 'playground';
    const studioBtn = document.getElementById('mode-studio-btn');
    const playBtn = document.getElementById('mode-playground-btn');
    if (studioBtn) {
      studioBtn.classList.toggle('active', !isPlayground);
      studioBtn.setAttribute('aria-selected', String(!isPlayground));
    }
    if (playBtn) {
      playBtn.classList.toggle('active', isPlayground);
      playBtn.setAttribute('aria-selected', String(isPlayground));
    }

    // In Playground mode, hide missions tab in inspector and route to Stage if currently on Mission
    const missionTab = document.querySelector('.inspector-tab[data-pane="mission"]');
    if (missionTab) {
      missionTab.style.display = isPlayground ? 'none' : '';
    }
    const currentTab = document.querySelector('.inspector-tab.active');
    if (isPlayground && currentTab?.dataset.pane === 'mission') {
      switchInspectorTab('stage');
    }
  }

  function setupModeToggle() {
    document.querySelectorAll('.mode-toggle-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.mode;
        if (mode && NB.MODE) {
          NB.MODE.set(mode);
        }
      });
    });

    if (NB.MODE) {
      updateModeUI(NB.MODE.get());
      NB.MODE.onChange((newMode) => {
        updateModeUI(newMode);
        NB.VISUALIZER.log(`Switched to ${newMode === 'studio' ? 'Studio (guided learning)' : 'Playground (sandbox)'} mode.`, 'info');
      });
    }
  }

  // ── Inspector Tab Switch ──────────────────────────────────────────────────
  function switchInspectorTab(pane) {
    document.querySelectorAll('.inspector-tab').forEach(tab => {
      const isActive = tab.dataset.pane === pane;
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-selected', isActive);
    });
    document.querySelectorAll('.inspector-pane').forEach(p => {
      p.classList.toggle('hidden', p.id !== `pane-${pane}`);
    });
  }

  // ── Utilities ─────────────────────────────────────────────────────────────
  function toggleModal(id, show) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.toggle('hidden', !show);
  }

  // Expose switchInspectorTab globally for other modules
  NB.switchInspectorTab = switchInspectorTab;

  // ── Keyboard Shortcuts ─────────────────────────────────────────────────────
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!isRunning) runBtn?.click();
    }
    if (e.key === 'Escape') {
      NB.EXECUTOR.stop();
      NB.EVENTS.emit('run_complete');
    }
  });

  // ── Welcome ────────────────────────────────────────────────────────────────
  NB.VISUALIZER.log('Train Labs loaded. Select a block from the palette to begin.', 'info');
  NB.VISUALIZER.showMessage('Welcome — build your model by selecting blocks from the palette.');

});

