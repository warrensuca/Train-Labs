"use strict";
// ============================================================================
// Train Labs — Workspace Mode (Studio ⇄ Playground)
//
//   studio     → guided: missions + explanation cards
//   playground → unguided: free building, no missions, no explanations
//
// Each mode has its own saved workspace (see workspace.js). This module only
// owns *which* mode is active and broadcasts changes.
// ============================================================================

window.NB = window.NB || {};

NB.MODE = (() => {
  const STORAGE_KEY = "trainlabs_mode";
  const MODES = ["studio", "playground"];
  const listeners = [];

  let current = "studio";
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (MODES.includes(saved)) current = saved;
  } catch (e) {}

  function applyBodyClass() {
    MODES.forEach((m) => document.body.classList.toggle(`mode-${m}`, m === current));
  }
  applyBodyClass();

  return {
    get: () => current,
    isStudio: () => current === "studio",
    isPlayground: () => current === "playground",
    set(mode) {
      if (!MODES.includes(mode) || mode === current) return;
      const prev = current;
      current = mode;
      try { localStorage.setItem(STORAGE_KEY, mode); } catch (e) {}
      applyBodyClass();
      listeners.forEach((fn) => fn(mode, prev));
    },
    onChange(fn) { listeners.push(fn); },
  };
})();

