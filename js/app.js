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
  // Initialize modules
  NB.GAMIFICATION.init();
  NB.WORKSPACE.init();
  if (NB.AUTH) NB.AUTH.init();
  if (NB.CARDS) NB.CARDS.init();
  NB.VISUALIZER.setCharacterEmotion('idle');

  // Initial UI render
  updateXPDisplay();
  updateInspectorBadges();
  updateInspectorMission();
  renderNavMissions();
  setupModeToggle();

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
  document.getElementById('inspector-all-missions-btn')?.addEventListener('click', openMissionsModal);
  document.getElementById('inspector-reset-mission-btn')?.addEventListener('click', () => {
    const missions = NB.GAMIFICATION.getMissions();
    const active = missions.find(m => !m.completed) || missions[missions.length - 1];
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
  document.getElementById('badge-continue-btn')?.addEventListener('click', () => toggleModal('badge-modal', false));
  document.getElementById('levelup-continue-btn')?.addEventListener('click', () => toggleModal('levelup-modal', false));

  // Legacy: missions-btn still wired in case old element appears
  document.getElementById('missions-btn')?.addEventListener('click', openMissionsModal);

  // ── Gamification Events ────────────────────────────────────────────────────
  NB.EVENTS.on('xp_changed', ({ gained }) => {
    updateXPDisplay();
    showXPFloat(gained);
  });

  NB.EVENTS.on('levelup', ({ level }) => {
    updateXPDisplay();
    const el = document.getElementById('new-level-num');
    if (el) el.textContent = level;
    const rewardText = document.getElementById('levelup-reward-text');
    if (rewardText) rewardText.textContent = 'New capabilities unlocked.';
    toggleModal('levelup-modal', true);
    NB.VISUALIZER.log(`Level Up — you are now Level ${level}.`, 'success');
  });

  NB.EVENTS.on('badge_earned', (badge) => {
    updateInspectorBadges();
    const icon = document.getElementById('badge-earned-icon');
    const name = document.getElementById('badge-earned-name');
    const desc = document.getElementById('badge-earned-desc');
    if (icon) icon.textContent = badge.icon;
    if (name) name.textContent = badge.name;
    if (desc) desc.textContent = badge.desc;
    setTimeout(() => toggleModal('badge-modal', true), 500);
    NB.VISUALIZER.log(`Badge earned: "${badge.name}" ${badge.icon}`, 'success');
  });

  NB.EVENTS.on('mission_step', ({ mission, stepIdx }) => {
    updateInspectorMission();
    renderNavMissions();
    const steps = NB.GAMIFICATION.getMissions().find(m => m.id === mission.id)?.steps || [];
    const step = steps[stepIdx];
    if (step) NB.VISUALIZER.log(`Task complete — "${step.desc}"`, 'success');
  });

  NB.EVENTS.on('mission_complete', (mission) => {
    updateInspectorMission();
    renderNavMissions();
    NB.VISUALIZER.log(`Mission complete: "${mission.name}" +${mission.xpReward} XP`, 'success');
  });

  NB.EVENTS.on('mission_reset', () => {
    updateInspectorMission();
    renderNavMissions();
  });

  // ── XP Float ──────────────────────────────────────────────────────────────
  function showXPFloat(amount) {
    if (!amount) return;
    const el = document.createElement('div');
    el.className = 'xp-float';
    el.textContent = `+${amount} XP`;
    document.body.appendChild(el);
    const xpBar = document.getElementById('xp-bar-track');
    if (xpBar) {
      const rect = xpBar.getBoundingClientRect();
      el.style.left = `${rect.left + 10}px`;
      el.style.top  = `${rect.top}px`;
    }
    setTimeout(() => el.remove(), 1200);
  }

  // ── XP Display ────────────────────────────────────────────────────────────
  function updateXPDisplay() {
    const G = NB.GAMIFICATION;
    const lvl = G.getLevel();
    const progress = G.getXPProgress();

    // Header XP pill
    document.getElementById('level-num')?.textContent !== undefined
      && (document.getElementById('level-num').textContent = lvl);

    const fill = document.getElementById('xp-bar-fill');
    if (fill) fill.style.width = `${Math.min(100, progress.pct)}%`;

    const xpText = document.getElementById('xp-text');
    if (xpText) xpText.textContent = `${progress.current} XP`;

    // Inspector level badge
    const inspLvl = document.getElementById('inspector-level-num');
    if (inspLvl) inspLvl.textContent = lvl;
  }

  // ── Inspector Badges ──────────────────────────────────────────────────────
  function updateInspectorBadges() {
    const badges = NB.GAMIFICATION.getBadges();
    const grid = document.getElementById('inspector-badges-grid');
    if (!grid) return;

    // Limit to earned + first few locked
    const toShow = badges.slice(0, 8);
    grid.innerHTML = toShow.map(b => `
      <div class="badge-pill ${b.earned ? 'earned' : 'locked'}" title="${b.name}: ${b.desc}">
        <span class="badge-pill-icon">${b.earned ? b.icon : '○'}</span>
        <span class="badge-pill-name">${b.name}</span>
      </div>
    `).join('');
  }

  // ── Inspector Mission ──────────────────────────────────────────────────────
  function updateInspectorMission() {
    const missions = NB.GAMIFICATION.getMissions();
    const active = missions.find(m => !m.completed) || missions[missions.length - 1];
    if (!active) return;

    const completedSteps = active.steps.filter(s => s.done).length;
    const total = active.steps.length;
    const pct = Math.round((completedSteps / total) * 100);

    // Title / desc / reward
    const title = document.getElementById('inspector-mission-title');
    const desc  = document.getElementById('inspector-mission-desc');
    const reward = document.getElementById('inspector-mission-reward');
    const pctEl  = document.getElementById('inspector-mission-pct');
    const barFill = document.getElementById('inspector-mission-bar-fill');
    const counter = document.getElementById('inspector-step-counter');

    if (title)   title.textContent   = active.name;
    if (desc)    desc.textContent    = active.description;
    if (reward)  reward.textContent  = `+${active.xpReward} XP`;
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

  // ── Nav Rail Missions ──────────────────────────────────────────────────────
  function renderNavMissions() {
    const missions = NB.GAMIFICATION.getMissions();
    const activeMission = missions.find(m => !m.completed);
    const list = document.getElementById('nav-missions-list');
    if (!list) return;

    list.innerHTML = missions.map((m, i) => {
      const isActive = activeMission && m.id === activeMission.id;
      const isDone   = m.completed;
      const checkMark = isDone ? '✓' : (isActive ? '●' : '');
      return `
        <button
          class="nav-mission-item ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}"
          data-mission-id="${m.id}"
          title="${m.name}: ${m.description}"
        >
          <span class="nav-mission-num">M${String(i + 1).padStart(2, '0')}</span>
          <span class="nav-mission-name">${m.name}</span>
          <span class="nav-mission-check">${checkMark}</span>
        </button>
      `;
    }).join('');

    // Clicking a mission in the nav opens the missions modal
    list.querySelectorAll('.nav-mission-item').forEach(btn => {
      btn.addEventListener('click', openMissionsModal);
    });
  }

  // ── Missions Modal ────────────────────────────────────────────────────────
  function openMissionsModal() {
    const missions = NB.GAMIFICATION.getMissions();
    const container = document.getElementById('missions-list');
    if (!container) return;

    container.innerHTML = missions.map(m => {
      const done = m.steps.filter(s => s.done).length;
      const pct  = Math.round((done / m.steps.length) * 100);
      return `
        <div class="mission-card-modal ${m.completed ? 'mission-done' : ''}">
          <div class="mission-header">
            <span class="mission-icon">${m.icon}</span>
            <div class="mission-info" style="flex:1">
              <div class="mission-name">${m.name}${m.completed ? ' ✓' : ''}</div>
              <div class="mission-desc">${m.description}</div>
              <div class="mission-xp">+${m.xpReward} XP</div>
            </div>
            ${done > 0 || m.completed ? `<button class="inspector-link-btn reset-single-mission-btn" data-mission-id="${m.id}" title="Reset progress for ${m.name}">Reset</button>` : ''}
          </div>
          <div class="mission-steps">
            ${m.steps.map(s => `
              <div class="mission-step ${s.done ? 'step-done' : ''}">
                <span>${s.done ? '✓' : '○'}</span>
                <span>${s.desc}</span>
              </div>
            `).join('')}
          </div>
          <div class="mission-progress-bar-wrap">
            <div class="mission-progress-bar-fill" style="width:${pct}%"></div>
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('.reset-single-mission-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const mid = btn.dataset.missionId;
        if (mid) {
          NB.GAMIFICATION.resetMission(mid);
          openMissionsModal();
        }
      });
    });

    toggleModal('missions-modal', true);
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

  // Show missions modal on first visit
  const state = NB.GAMIFICATION.getState();
  if (state.stats.run_count === 0) {
    setTimeout(() => openMissionsModal(), 700);
  }
});

