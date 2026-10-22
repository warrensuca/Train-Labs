"use strict";
// ============================================================================
// Train Labs — Dashboard
// One page for progress: 3 main cards (Level/XP, Missions, Badges),
// GitHub-style activity waffleplot, Up Next, Missions by section, and Badges.
// ============================================================================

window.NB = window.NB || {};

NB.DASHBOARD = (() => {
  let view = "workspace";
  let waffleMetric = "missions"; // "missions" | "badges" | "runs"

  const METRIC_META = {
    missions: {
      label: "Missions Completed",
      singular: "mission completed",
      plural: "missions completed",
      thresholds: [1, 2, 3, 4],
    },
    badges: {
      label: "Badges Earned",
      singular: "badge earned",
      plural: "badges earned",
      thresholds: [1, 2, 3, 4],
    },
    runs: {
      label: "Programs Run",
      singular: "program run",
      plural: "programs run",
      thresholds: [1, 3, 6, 10],
    },
  };

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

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
  const DOWN_ARROW = `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 3V11M3.5 7.5L7 11L10.5 7.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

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

  function formatDateKey(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function formatReadableDate(d) {
    return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  }

  function getIntensityLevel(count, thresholds) {
    if (!count || count <= 0) return 0;
    if (count >= thresholds[3]) return 4;
    if (count >= thresholds[2]) return 3;
    if (count >= thresholds[1]) return 2;
    return 1;
  }

  function renderWafflePlot(dailyActivity, metricKey) {
    const meta = METRIC_META[metricKey] || METRIC_META.missions;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Build 53 weeks (Sunday-aligned start -> Saturday end of current week)
    const numWeeks = 53;
    const endOfWeek = new Date(today);
    endOfWeek.setDate(today.getDate() + (6 - today.getDay()));

    const startDate = new Date(endOfWeek);
    startDate.setDate(endOfWeek.getDate() - numWeeks * 7 + 1);

    const weeks = [];
    const monthLabels = [];
    let lastMonth = -1;
    let totalYearCount = 0;

    const cursor = new Date(startDate);
    for (let w = 0; w < numWeeks; w++) {
      const days = [];
      let weekMonthLabel = "";
      for (let d = 0; d < 7; d++) {
        const cellDate = new Date(cursor);
        const isFuture = cellDate > today;
        const key = formatDateKey(cellDate);
        const dayRecord = dailyActivity[key];
        const count = !isFuture && dayRecord ? (dayRecord[metricKey] || 0) : 0;
        if (!isFuture) totalYearCount += count;

        if (d === 0) {
          const m = cellDate.getMonth();
          if (m !== lastMonth) {
            if (w > 0 || cellDate.getDate() <= 14) {
              weekMonthLabel = MONTHS[m];
            }
            lastMonth = m;
          }
        }

        const level = isFuture ? -1 : getIntensityLevel(count, meta.thresholds);
        const unit = count === 1 ? meta.singular : meta.plural;
        const tooltip = isFuture
          ? ""
          : `${count > 0 ? count : "No"} ${unit} on ${formatReadableDate(cellDate)}`;

        days.push({
          key,
          count,
          level,
          isFuture,
          tooltip,
        });
        cursor.setDate(cursor.getDate() + 1);
      }
      weeks.push(days);
      monthLabels.push(weekMonthLabel);
    }

    const totalUnit = totalYearCount === 1 ? meta.singular : meta.plural;

    return `
      <section class="dash-waffle-card" aria-label="Activity contribution graph">
        <div class="dash-waffle-header">
          <div class="dash-waffle-title-wrap">
            <div class="dash-eyebrow">Activity</div>
            <div class="dash-waffle-summary">
              <strong>${totalYearCount}</strong> ${esc(totalUnit)} in the last year
            </div>
          </div>
          <label class="dash-waffle-control">
            <span class="dash-waffle-control-label">Metric</span>
            <select id="dash-waffle-metric" class="dash-waffle-select" aria-label="Choose waffleplot metric">
              <option value="missions" ${metricKey === "missions" ? "selected" : ""}>Missions Completed</option>
              <option value="badges" ${metricKey === "badges" ? "selected" : ""}>Badges Earned</option>
              <option value="runs" ${metricKey === "runs" ? "selected" : ""}>Programs Run</option>
            </select>
          </label>
        </div>

        <div class="dash-waffle-scroll">
          <div class="dash-waffle-board">
            <div class="dash-waffle-months" style="grid-template-columns: repeat(${numWeeks}, 12px);">
              ${monthLabels.map((lbl) => `<span class="dash-waffle-month">${esc(lbl)}</span>`).join("")}
            </div>
            <div class="dash-waffle-body">
              <div class="dash-waffle-days" aria-hidden="true">
                <span></span>
                <span>Mon</span>
                <span></span>
                <span>Wed</span>
                <span></span>
                <span>Fri</span>
                <span></span>
              </div>
              <div class="dash-waffle-grid" style="grid-template-columns: repeat(${numWeeks}, 12px);">
                ${weeks
                  .map(
                    (week) => `
                  <div class="dash-waffle-col">
                    ${week
                      .map((day) =>
                        day.isFuture
                          ? `<span class="waffle-cell future" aria-hidden="true"></span>`
                          : `<span class="waffle-cell level-${day.level}" data-level="${day.level}" data-tooltip="${esc(day.tooltip)}" title="${esc(day.tooltip)}"></span>`
                      )
                      .join("")}
                  </div>`
                  )
                  .join("")}
              </div>
            </div>
          </div>
        </div>

        <div class="dash-waffle-footer">
          <span id="dash-waffle-hover-info" class="dash-waffle-hover-info">Hover over a square to inspect daily activity</span>
          <div class="dash-waffle-legend" aria-label="Activity intensity legend">
            <span>Less</span>
            <span class="waffle-cell level-0"></span>
            <span class="waffle-cell level-1"></span>
            <span class="waffle-cell level-2"></span>
            <span class="waffle-cell level-3"></span>
            <span class="waffle-cell level-4"></span>
            <span>More</span>
          </div>
        </div>
      </section>`;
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
    const dailyActivity = G.getDailyActivity ? G.getDailyActivity() : {};
    const maxed = !Number.isFinite(xp.needed);
    const missionsDone = missions.filter((m) => m.completed).length;
    const badgesDone = badges.filter((b) => b.earned).length;
    const missionsPct = Math.round((missionsDone / Math.max(1, missions.length)) * 100);
    const badgesPct = Math.round((badgesDone / Math.max(1, badges.length)) * 100);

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
        <section class="dash-cards" aria-label="Progress overview">
          <!-- Card 1: Level & XP -->
          <div class="dash-main-card dash-level-card">
            ${levelRing(level, maxed ? 100 : xp.pct)}
            <div class="dash-level">
              <div class="dash-eyebrow">Total experience</div>
              <div class="dash-level-xp"><strong>${state.xp}</strong><span>XP</span></div>
              <div class="dash-xp-next">${maxed
                ? "You reached the top level!"
                : `<span class="dash-xp-chip">${xp.needed - xp.current} XP</span> to Level ${level + 1}`}</div>
            </div>
          </div>

          <!-- Card 2: Completed Missions (# / 15) -> routes to Missions heading -->
          <button type="button" class="dash-main-card dash-nav-card" data-scroll-to="dash-missions-heading">
            <div class="dash-card-top">
              <span class="dash-eyebrow">Completed Missions</span>
              <span class="dash-card-jump" aria-hidden="true">${DOWN_ARROW}</span>
            </div>
            <div class="dash-card-metric">
              <strong>${missionsDone}</strong><span>/ ${missions.length}</span>
            </div>
            <div class="dash-bar"><div style="width:${missionsPct}%"></div></div>
            
          </button>

          <!-- Card 3: Badges (# / 12) -> routes to Badges heading -->
          <button type="button" class="dash-main-card dash-nav-card" data-scroll-to="dash-badges-heading">
            <div class="dash-card-top">
              <span class="dash-eyebrow">Badges Earned</span>
              <span class="dash-card-jump" aria-hidden="true">${DOWN_ARROW}</span>
            </div>
            <div class="dash-card-metric">
              <strong>${badgesDone}</strong><span>/ ${badges.length}</span>
            </div>
            <div class="dash-bar"><div style="width:${badgesPct}%"></div></div>
            
          </button>
        </section>

        ${renderWafflePlot(dailyActivity, waffleMetric)}

        ${upNext}

        <section id="dash-missions-section">
          <h2 id="dash-missions-heading" class="dash-h">Missions</h2>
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

        <section id="dash-badges-section">
          <h2 id="dash-badges-heading" class="dash-h">Badges</h2>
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

    // Route cards to headings in the dashboard
    root.querySelectorAll("[data-scroll-to]").forEach((card) => {
      card.addEventListener("click", () => {
        const targetId = card.dataset.scrollTo;
        const targetEl = document.getElementById(targetId);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
          targetEl.classList.remove("dash-h-flash");
          void targetEl.offsetWidth;
          targetEl.classList.add("dash-h-flash");
        }
      });
    });

    // Waffleplot metric dropdown
    const metricSelect = root.querySelector("#dash-waffle-metric");
    if (metricSelect) {
      metricSelect.addEventListener("change", (e) => {
        waffleMetric = e.target.value;
        const scrollTop = root.scrollTop;
        render();
        root.scrollTop = scrollTop;
      });
    }

    // Waffleplot square hover readout
    const hoverInfo = root.querySelector("#dash-waffle-hover-info");
    if (hoverInfo) {
      root.querySelectorAll(".waffle-cell[data-tooltip]").forEach((cell) => {
        cell.addEventListener("mouseenter", () => {
          if (cell.dataset.tooltip) hoverInfo.textContent = cell.dataset.tooltip;
        });
        cell.addEventListener("mouseleave", () => {
          hoverInfo.textContent = "Hover over a square to inspect daily activity";
        });
      });
    }

    // Reset a single mission's progress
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
    document.querySelectorAll(".view-nav-link").forEach((a) => {
      a.addEventListener("click", () => show(a.dataset.view));
    });
    syncFromHash();
    ["xp_changed", "badge_earned", "mission_complete", "mission_changed", "mission_reset", "run_complete"].forEach((ev) =>
      NB.EVENTS.on(ev, () => {
        if (view === "dashboard") render();
      }),
    );
  }

  return { init, show, render, openMission };
})();

window.addEventListener("DOMContentLoaded", () => {
  setTimeout(() => {
    try {
      NB.DASHBOARD.init();
    } catch (e) {
      console.error("Dashboard failed to start:", e);
    }
  }, 0);
});
