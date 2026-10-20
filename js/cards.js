"use strict";
// ============================================================================
// Train Labs — Explanation Card System
//
// A single reusable, draggable card that renders entries from NB.EXPLANATIONS.
// It knows nothing about specific blocks: give it a "deck" (an ordered list of
// { blockId, ...meta }) and it renders, flips, and navigates.
//
// Mission integration (Studio only):
//   • the deck = the active mission's steps that have an explanation
//   • the card flips forward automatically as steps are completed
//   • adding a block from the deck jumps the card to that block
// In Playground the card is hidden entirely.
// ============================================================================

window.NB = window.NB || {};

NB.CARDS = (() => {
  const UI_KEY = "trainlabs_card_ui_v1";
  const MARGIN = 12;

  let el = null;          // card root
  let panel = null;       // #workspace-panel (positioning container)
  let deck = [];          // [{ blockId, stepIdx?, desc?, done? }]
  let index = 0;
  let context = null;     // { missionName } for the eyebrow
  let visible = false;
  let ui = { left: MARGIN, bottom: MARGIN, width: 320, height: 420, minimized: false };

  try { ui = { ...ui, ...(JSON.parse(localStorage.getItem(UI_KEY)) || {}) }; } catch (e) {}
  const saveUI = () => { try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch (e) {} };

  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ── DOM ────────────────────────────────────────────────────────────────────
  function mount() {
    panel = document.getElementById("workspace-panel");
    if (!panel || el) return;
    el = document.createElement("section");
    el.id = "explain-card";
    el.className = "explain-card hidden";
    el.setAttribute("aria-label", "Block explanation");
    el.innerHTML = `
      <header class="xc-head" title="Drag to move">
        <span class="xc-grip" aria-hidden="true"></span>
        <span class="xc-eyebrow"></span>
        <button class="xc-icon xc-min" type="button" title="Minimize" aria-label="Minimize">
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 5h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
        </button>
      </header>
      <div class="xc-stage"><article class="xc-body" aria-live="polite"></article></div>
      <footer class="xc-foot">
        <button class="xc-nav xc-prev" type="button" aria-label="Previous card">
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M7.5 2.5L4 6l3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <div class="xc-dots" role="tablist"></div>
        <span class="xc-count"></span>
        <button class="xc-nav xc-next" type="button" aria-label="Next card">
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M4.5 2.5L8 6 4.5 9.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <div class="xc-resize-handle" title="Drag corner to resize" aria-hidden="true">
          <svg width="8" height="8" viewBox="0 0 8 8"><path d="M7 1L1 7M7 4L4 7M7 7L7 7" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>
        </div>
      </footer>
      <button class="xc-pill" type="button" aria-label="Show explanation">
        <span class="xc-pill-dot"></span><span class="xc-pill-text">Explain</span>
      </button>
    `;
    panel.appendChild(el);

    el.querySelector(".xc-prev").addEventListener("click", () => prev());
    el.querySelector(".xc-next").addEventListener("click", () => next());
    el.querySelector(".xc-min").addEventListener("click", () => setMinimized(true));
    el.querySelector(".xc-pill").addEventListener("click", () => setMinimized(false));
    // Keep card interactions from leaking into canvas/global handlers
    el.addEventListener("mousedown", (e) => e.stopPropagation());
    el.addEventListener("keydown", (e) => e.stopPropagation());

    enableDrag(el.querySelector(".xc-head"));
    enableDrag(el.querySelector(".xc-pill"), true);
    enableResize(el.querySelector(".xc-resize-handle"));
    window.addEventListener("resize", () => applyPosition());
  }

  // ── Positioning & drag & resize (confined to canvas area of #workspace-panel) ──
  function bounds() {
    const toolbar = document.getElementById("workspace-toolbar");
    const topOffset = toolbar ? toolbar.offsetHeight : 0;
    const w = ui.minimized ? (el?.offsetWidth || 120) : (ui.width || el?.offsetWidth || 320);
    const h = ui.minimized ? (el?.offsetHeight || 36) : (ui.height || el?.offsetHeight || 420);
    return {
      maxLeft: Math.max(MARGIN, (panel ? panel.clientWidth : 800) - w - MARGIN),
      maxBottom: Math.max(MARGIN, (panel ? panel.clientHeight : 600) - topOffset - h - MARGIN),
    };
  }

  function applyPosition() {
    if (!el || !panel) return;
    const toolbar = document.getElementById("workspace-toolbar");
    const topOffset = toolbar ? toolbar.offsetHeight : 0;
    if (!ui.minimized) {
      const maxW = Math.max(260, panel.clientWidth - 2 * MARGIN);
      const maxH = Math.max(220, panel.clientHeight - topOffset - 2 * MARGIN);
      ui.width = Math.max(260, Math.min(ui.width || 320, maxW));
      ui.height = Math.max(220, Math.min(ui.height || 420, maxH));
      el.style.width = `${ui.width}px`;
      el.style.height = `${ui.height}px`;
    } else {
      el.style.width = "";
      el.style.height = "";
    }
    const b = bounds();
    ui.left = Math.min(Math.max(MARGIN, ui.left), b.maxLeft);
    ui.bottom = Math.min(Math.max(MARGIN, ui.bottom), b.maxBottom);
    el.style.left = `${ui.left}px`;
    el.style.bottom = `${ui.bottom}px`;
  }

  function enableDrag(handle, isPill = false) {
    handle.addEventListener("mousedown", (e) => {
      if (!isPill && e.target.closest("button")) return;
      if (e.button !== 0) return;
      e.preventDefault();
      const startX = e.clientX, startY = e.clientY;
      const startLeft = ui.left, startBottom = ui.bottom;
      let moved = false;
      el.classList.add("dragging");

      const onMove = (ev) => {
        const dx = ev.clientX - startX, dy = ev.clientY - startY;
        if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
        ui.left = startLeft + dx;
        ui.bottom = startBottom - dy;
        applyPosition();
      };
      const onUp = () => {
        document.removeEventListener("mousemove", onMove);
        document.removeEventListener("mouseup", onUp);
        el.classList.remove("dragging");
        saveUI();
        // A drag on the pill shouldn't also count as a click to expand
        if (isPill && moved) {
          const swallow = (ce) => { ce.stopPropagation(); ce.preventDefault(); };
          handle.addEventListener("click", swallow, { capture: true, once: true });
        }
      };
      document.addEventListener("mousemove", onMove);
      document.addEventListener("mouseup", onUp);
    });
  }

  function enableResize(handle) {
    if (!handle) return;
    handle.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();

      const startX = e.clientX, startY = e.clientY;
      const startW = ui.width || el.offsetWidth || 320;
      const startH = ui.height || el.offsetHeight || 420;
      const startBottom = ui.bottom;
      el.classList.add("resizing");

      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;

        const toolbar = document.getElementById("workspace-toolbar");
        const topOffset = toolbar ? toolbar.offsetHeight : 0;
        const maxW = Math.max(260, panel.clientWidth - ui.left - MARGIN);
        ui.width = Math.max(260, Math.min(maxW, Math.round(startW + dx)));

        const targetBottom = startBottom - dy;
        if (targetBottom >= MARGIN) {
          ui.height = Math.max(220, Math.round(startH + dy));
          ui.bottom = Math.round(targetBottom);
        } else {
          ui.bottom = MARGIN;
          const maxPossibleH = Math.max(220, panel.clientHeight - topOffset - 2 * MARGIN);
          ui.height = Math.max(220, Math.min(maxPossibleH, Math.round(startH + dy)));
        }
        applyPosition();
      };

      const onUp = () => {
        document.removeEventListener("mousemove", onMove);
        document.removeEventListener("mouseup", onUp);
        el.classList.remove("resizing");
        saveUI();
      };
      document.addEventListener("mousemove", onMove);
      document.addEventListener("mouseup", onUp);
    });
  }

  function setMinimized(min) {
    ui.minimized = !!min;
    el?.classList.toggle("minimized", ui.minimized);
    saveUI();
    requestAnimationFrame(applyPosition);
  }

  // ── Rendering ──────────────────────────────────────────────────────────────
  function renderBody(item) {
    const x = item ? NB.getExplanation(item.blockId) : null;
    if (!x) {
      return `<p class="xc-empty">Explanations for this mission are coming soon. Keep exploring!</p>`;
    }
    const def = NB.getBlockDef(item.blockId);
    const cat = def ? NB.getCategoryDef(def.category) : null;
    const visual = x.visual && NB.EXPLAIN_VISUALS[x.visual] ? NB.EXPLAIN_VISUALS[x.visual]() : "";
    const task = item.desc
      ? `<div class="xc-task ${item.done ? "done" : ""}"><span class="xc-task-mark">${item.done ? "✓" : "→"}</span>${esc(item.desc)}</div>`
      : "";

    return `
      ${task}
      <div class="xc-cat"><span class="xc-cat-dot" style="background:${cat?.color || "var(--accent)"}"></span>${esc(cat?.name || "Block")}</div>
      <h3 class="xc-title">${esc(x.title)}</h3>
      ${visual ? `<div class="xc-visual">${visual}</div>` : ""}
      <section class="xc-sec"><h4>What it does</h4><p>${esc(x.what)}</p></section>
      <section class="xc-sec"><h4>Why it matters</h4><p>${esc(x.why)}</p></section>
      <section class="xc-sec"><h4>When should I use it?</h4><p>${esc(x.when)}</p></section>
      ${x.example ? `<p class="xc-example"><span>Example</span>${esc(x.example)}</p>` : ""}
      ${x.tryIt ? `<p class="xc-try"><span>Try it</span>${esc(x.tryIt)}</p>` : ""}
    `;
  }

  function render(direction = 0) {
    if (!el) return;
    const item = deck[index];
    const body = el.querySelector(".xc-body");
    const paint = () => {
      body.innerHTML = renderBody(item);
      body.scrollTop = 0;
      const total = deck.length;
      el.querySelector(".xc-eyebrow").textContent = context?.missionName
        ? `${context.missionName}${total ? ` · Step ${(item?.stepIdx ?? index) + 1}` : ""}`
        : "Explanation";
      el.querySelector(".xc-count").textContent = total ? `${index + 1} / ${total}` : "";
      el.querySelector(".xc-prev").disabled = index <= 0;
      el.querySelector(".xc-next").disabled = index >= total - 1;
      el.querySelector(".xc-dots").innerHTML = deck
        .map((d, i) => `<button type="button" class="xc-dot ${i === index ? "active" : ""} ${d.done ? "done" : ""}" data-i="${i}" aria-label="Card ${i + 1}"></button>`)
        .join("");
      el.querySelectorAll(".xc-dot").forEach((b) =>
        b.addEventListener("click", () => goTo(+b.dataset.i)));
      const x = item ? NB.getExplanation(item.blockId) : null;
      el.querySelector(".xc-pill-text").textContent = x ? x.title : "Explain";
      requestAnimationFrame(applyPosition);
    };

    if (!direction || !visible) return paint();

    // Card flip: rotate out → swap content → rotate in
    const outCls = direction > 0 ? "flip-out-next" : "flip-out-prev";
    const inCls = direction > 0 ? "flip-in-next" : "flip-in-prev";
    body.classList.remove("flip-in-next", "flip-in-prev");
    body.classList.add(outCls);
    setTimeout(() => {
      body.classList.remove(outCls);
      paint();
      body.classList.add(inCls);
      setTimeout(() => body.classList.remove(inCls), 220);
    }, 140);
  }

  // ── Navigation ────────────────────────────────────────────────────────────
  function goTo(i, animate = true) {
    if (!deck.length) return;
    const nextIdx = Math.max(0, Math.min(deck.length - 1, i));
    if (nextIdx === index) return render(0);
    const dir = nextIdx > index ? 1 : -1;
    index = nextIdx;
    render(animate ? dir : 0);
  }
  const next = () => goTo(index + 1);
  const prev = () => goTo(index - 1);

  function setDeck(items, startIndex = 0, ctx = null) {
    deck = items || [];
    context = ctx;
    index = Math.max(0, Math.min(deck.length - 1, startIndex));
    render(0);
  }

  function show() {
    if (!el) return;
    visible = true;
    el.classList.remove("hidden");
    el.classList.toggle("minimized", !!ui.minimized);
    requestAnimationFrame(applyPosition);
  }

  function hide() {
    visible = false;
    el?.classList.add("hidden");
  }

  function focusBlock(blockId) {
    const i = deck.findIndex((d) => d.blockId === blockId);
    if (i >= 0) goTo(i);
  }

  // ── Mission wiring ─────────────────────────────────────────────────────────
  function activeMission() {
    return NB.GAMIFICATION.getActiveMission();
  }

  function syncToMission({ animate = false } = {}) {
    if (!NB.MODE?.isStudio()) return hide();
    const mission = activeMission();
    if (!mission) {
      setDeck([], 0, { missionName: "All missions complete" });
      return show();
    }
    const items = mission.steps
      .map((s, stepIdx) => ({ blockId: s.blockId, desc: s.desc, done: s.done, stepIdx }))
      .filter((s) => NB.getExplanation(s.blockId));
    const firstOpen = Math.max(0, items.findIndex((s) => !s.done));
    const sameMission = context?.missionId === mission.id;
    const prevIndex = index;

    deck = items;
    context = { missionName: mission.name, missionId: mission.id };
    const target = items.length ? (items.findIndex((s) => !s.done) === -1 ? items.length - 1 : firstOpen) : 0;

    if (animate && sameMission && target !== prevIndex) {
      index = prevIndex;
      goTo(target);
    } else {
      index = target;
      render(0);
    }
    show();
  }

  function init() {
    mount();
    if (!NB.EVENTS) return;
    // Progress-driven flipping
    NB.EVENTS.on("mission_step", () => setTimeout(() => syncToMission({ animate: true }), 0));
    NB.EVENTS.on("mission_complete", () => setTimeout(() => syncToMission({ animate: false }), 0));
    NB.EVENTS.on("mission_changed", () => setTimeout(() => syncToMission({ animate: false }), 0));
    NB.EVENTS.on("mission_reset", () => setTimeout(() => syncToMission({ animate: false }), 0));
    // Adding a mission block brings its card forward
    NB.EVENTS.on("block_added", ({ defId }) => {
      if (NB.MODE?.isStudio() && visible) focusBlock(defId);
    });
    NB.MODE?.onChange(() => syncToMission());
    syncToMission();
  }

  return { init, setDeck, show, hide, next, prev, goTo, focusBlock, syncToMission };
})();

