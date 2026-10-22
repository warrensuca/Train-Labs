"use strict";
// ============================================================================
// Train Labs — Dashboard
// One page for progress: level and XP, every mission by section, badges.
// ============================================================================

window.NB = window.NB || {};

NB.DASHBOARD = (() => {
  let view = "workspace";

  function esc(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  // ── Rendering ──────────────────────────────────────────────────────────────
  const CHECK = `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2"><path d="M2.5 6.2L5 8.7L9.5 3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const ARROW = `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7H11M7.5 3.5L11 7L7.5 10.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  // Circle that fills up as you earn XP toward the next level
  function levelRing(level, pct) {
    const r = 52, c = 2 * Math.PI * r;
    const off = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
    return `
      <div class="dash-ring" aria-hidden="true">
        <svg width="124" height="124" viewBox="0 0 124 124">
          <circle cx="62" cy="62" r="${r}" class="dash-ring-track"/>
          <circle cx="62" cy="62" r="${r}" class="dash-ring-fill" stroke-dasharray="${c}" stroke-dashoffset="${off}"/>
        </svg>
        <div class="dash-ring-label"><span>Level</span><strong>${level}</strong></div>
      </div>`;
  }

  function stat(value, label) {
    return `<div class="dash-stat"><strong>${value}</strong><span>${label}</span></div>`;
  }

  function missionRow(m, number, activeId) {
    const done = m.steps.filter((s) => s.done).length;
    const total = m.steps.length;
    const isActive = m.id === activeId;
    const state = m.completed ? "completed" : isActive ? "active" : done > 0 ? "started" : "";
    const marker = m.completed ? CHECK : number;
    const action = m.completed
      ? `<span class="dash-done">Done</span>`
      : `<button class="dash-btn ${isActive ? "primary" : ""}" data-open="${m.id}">${done > 0 || isActive ? "Continue" : "Start"}</button>`;
    return `
      <li class="dash-row ${state}" ${m.completed ? "" : `data-open="${m.id}"`}>
        <span class="dash-num">${marker}</span>
        <div class="dash-row-main">
          <div class="dash-row-title">${esc(m.name)}</div>
          <div class="dash-row-desc">${esc(m.description)}</div>
        </div>
        <span class="dash-steps">${done}/${total}</span>
        ${done > 0 || m.completed ? `<button class="dash-reset" data-reset="${m.id}" title="Start ${esc(m.name)} over">Reset</button>` : ""}
        ${action}
      </li>`;
  }

  function render() {
    const root = document.getElementById("dashboard-view");
    if (!root) return;
    try {
      renderInto(root);
    } catch (e) {
      console.error("Dashboard failed to render:", e);
      root.innerHTML = `
        <div class="dash">
          <p class="dash-row-desc">The dashboard could not load. Reload the page with ⌘⇧R (Ctrl+Shift+R on Windows) to get the latest version.</p>
        </div>`;
    }
  }

  function renderInto(root) {
    const G = NB.GAMIFICATION;
    const state = G.getState();
    const missions = G.getMissions();
    const badges = G.getBadges();
    const active = G.getActiveMission();
    const level = G.getLevel();
    const xp = G.getXPProgress();
    const maxed = !Number.isFinite(xp.needed);
    const missionsDone = missions.filter((m) => m.completed).length;
    const badgesDone = badges.filter((b) => b.earned).length;

    // Group missions by section, keeping course order and a running number
    const sections = [];
    missions.forEach((m, i) => {
      const name = m.section || "More missions";
      let sec = sections.find((x) => x.name === name);
      if (!sec) sections.push((sec = { name, missions: [] }));
      sec.missions.push({ m, number: i + 1 });
    });

    let upNext;
    if (active) {
      const done = active.steps.filter((x) => x.done).length;
      const total = active.steps.length;
      const next = active.steps.find((x) => !x.done);
      upNext = `
        <section class="dash-next">
          <div class="dash-next-main">
            <div class="dash-eyebrow">Up next</div>
            <h2 class="dash-next-title">${esc(active.name)}</h2>
            ${active.analogy ? `<p class="dash-next-analogy">${esc(active.analogy)}</p>` : ""}
            <p class="dash-row-desc">${next ? `Next step: ${esc(next.desc)}` : esc(active.description)}</p>
            <div class="dash-next-progress">
              <div class="dash-bar"><div style="width:${Math.round((done / total) * 100)}%"></div></div>
              <span class="dash-steps">${done} of ${total} steps</span>
            </div>
          </div>
          <button class="dash-btn primary big" data-open="${active.id}">Continue ${ARROW}</button>
        </section>`;
    } else {
      upNext = `
        <section class="dash-next">
          <div class="dash-next-main">
            <div class="dash-eyebrow">All done</div>
            <h2 class="dash-next-title">You finished every mission!</h2>
            <p class="dash-row-desc">The Playground is all yours. Try building something new.</p>
          </div>
        </section>`;
    }

    root.innerHTML = `
      <div class="dash">
        <section class="dash-summary">
          ${levelRing(level, maxed ? 100 : xp.pct)}
          <div class="dash-level">
            <div class="dash-eyebrow">Total experience</div>
            <div class="dash-level-xp"><strong>${state.xp}</strong><span>XP</span></div>
            <div class="dash-xp-next">${maxed
              ? "You reached the top level!"
              : `<span class="dash-xp-chip">${xp.needed - xp.current} XP</span> to reach Level ${level + 1}`}</div>
          </div>
          <div class="dash-stats">
            ${stat(`${missionsDone}<small>/${missions.length}</small>`, "missions")}
            ${stat(`${badgesDone}<small>/${badges.length}</small>`, "badges")}
            ${stat(state.stats.run_count || 0, "programs run")}
          </div>
        </section>

        ${upNext}

        <section>
          <h2 class="dash-h">Missions</h2>
          ${sections
            .map((sec) => {
              const doneCount = sec.missions.filter(({ m }) => m.completed).length;
              return `
            <div class="dash-group">
              <div class="dash-group-head">
                <span class="dash-group-name">${esc(sec.name)}</span>
                <span class="dash-group-bar"><span style="width:${Math.round((doneCount / sec.missions.length) * 100)}%"></span></span>
                <span class="dash-steps">${doneCount}/${sec.missions.length}</span>
              </div>
              <ul class="dash-list">${sec.missions.map(({ m, number }) => missionRow(m, number, active?.id)).join("")}</ul>
            </div>`;
            })
            .join("")}
        </section>

        <section>
          <h2 class="dash-h">Badges</h2>
          <ul class="dash-badges">
            ${badges
              .map(
                (b) => `
              <li class="dash-badge ${b.earned ? "earned" : ""}" title="${esc(b.desc)}">
                <span class="dash-badge-icon" aria-hidden="true">${b.icon}</span>
                <div class="dash-row-main">
                  <div class="dash-row-title">${esc(b.name)}</div>
                  <div class="dash-row-desc">${esc(b.desc)}</div>
                </div>
              </li>`,
              )
              .join("")}
          </ul>
        </section>
      </div>`;

    // Reset a single mission's progress (from the collaborator's reset feature)
    root.querySelectorAll("[data-reset]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        NB.GAMIFICATION.resetMission(btn.dataset.reset);
        render();
      });
    });

    // The whole row opens a mission, not just its button
    root.querySelectorAll("[data-open]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        openMission(el.dataset.open);
      });
    });
  }

  // Picking a mission makes it active and drops the student into the
  // guided Workspace with the mission panel open.
  function openMission(id) {
    NB.GAMIFICATION.setActiveMission(id);
    show("workspace");
    NB.switchInspectorTab?.("mission");
  }

  // ── View switching ─────────────────────────────────────────────────────────
  // Three pages share the top bar:
  //   workspace  → the canvas in guided (studio) mode, URL "#"
  //   playground → the canvas with no missions, URL "#playground"
  //   dashboard  → progress, URL "#dashboard"
  const HASHES = { workspace: "", playground: "#playground", dashboard: "#dashboard" };

  function show(name) {
    view = HASHES[name] !== undefined ? name : "workspace";
    const isDash = view === "dashboard";
    if (!isDash && NB.MODE) NB.MODE.set(view === "playground" ? "playground" : "studio");

    document.body.classList.toggle("view-dashboard", isDash);
    document.getElementById("dashboard-view")?.classList.toggle("hidden", !isDash);
    document.querySelectorAll(".view-nav-link").forEach((a) => {
      const on = a.dataset.view === view;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    // Keep the address bar in step so reload and back/forward land here
    const want = HASHES[view];
    if ((location.hash || "") !== want && !(want === "" && location.hash === "#")) {
      history.replaceState(null, "", want || location.pathname + location.search);
    }
    if (isDash) {
      render();
      document.getElementById("dashboard-view")?.scrollTo(0, 0);
    }
  }

  function syncFromHash() {
    const h = location.hash;
    show(h === "#dashboard" ? "dashboard" : h === "#playground" ? "playground" : "workspace");
  }

  let ready = false;
  function init() {
    if (ready) return;
    ready = true;
    window.addEventListener("hashchange", syncFromHash);
    // Switch on click too, so the page changes even when the hash is already
    // "#dashboard" and no hashchange fires
    document.querySelectorAll(".view-nav-link").forEach((a) => {
      a.addEventListener("click", () => show(a.dataset.view));
    });
    syncFromHash();
    // Keep the page current if progress changes while it is open
    ["xp_changed", "badge_earned", "mission_complete", "mission_changed", "mission_reset", "run_complete"].forEach((ev) =>
      NB.EVENTS.on(ev, () => {
        if (view === "dashboard") render();
      }),
    );
  }

  return { init, show, render, openMission };
})();

// Set up on its own so a failure elsewhere in app start-up cannot leave the
// Dashboard link dead.
// It waits one tick so app.js has loaded the saved progress first.
window.addEventListener("DOMContentLoaded", () => {
  setTimeout(() => {
    try {
      NB.DASHBOARD.init();
    } catch (e) {
      console.error("Dashboard failed to start:", e);
    }
  }, 0);
});
