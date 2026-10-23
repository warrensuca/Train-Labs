"use strict";
// ============================================================================
// Train Labs — Workspace Engine
// Palette rendering, block drag-and-drop, block stacking, workspace state
// ============================================================================

window.NB = window.NB || {};

NB.WORKSPACE = (() => {
  // ── State ─────────────────────────────────────────────────────────────────
  let blocks = []; // array of block instances
  let selectedCat = "data";
  let searchQuery = "";
  let scale = 1;
  let pan = { x: 0, y: 0 }; // canvas scroll offset in screen pixels
  let blockCount = 0;
  let activeDatasetBlockId = null; // tracks which block is actively picking a dataset

  // Pointer interaction state. Only one of these is active at a time.
  let pending = null; // pointer is down but has not moved far enough to drag
  let drag = null; // a block group is being dragged
  let panning = null; // empty canvas is being dragged

  const DRAG_THRESHOLD = 4; // px of movement before a press becomes a drag
  const SNAP_DIST = 44; // canvas px between connection points to snap
  const STACK_GAP = 2; // vertical gap between stacked blocks
  const C_INDENT = 16; // width of a C-block's left arm
  const C_MIN_MOUTH = 24; // height of an empty C-block mouth

  // ── ID Generation ─────────────────────────────────────────────────────────
  function genId() {
    return `b_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  // ── Block Instance ─────────────────────────────────────────────────────────
  // Each instance links to its neighbours by id:
  //   parentId + slot  the block above it ("next") or the C-block holding it ("body")
  //   childId          the block directly below it
  //   bodyId           the first block inside its mouth (C-blocks only)
  function createInstance(defId, x, y) {
    const def = NB.getBlockDef(defId);
    if (!def) return null;
    const inputs = {};
    def.label.forEach((item) => {
      if (typeof item === "object" && item.name) {
        inputs[item.name] =
          item.default ??
          (item.type === "dropdown" && Array.isArray(item.options)
            ? item.options[0]
            : "");
      }
    });
    return {
      id: genId(),
      defId,
      inputs,
      customDataset: null, // Always starts from scratch (non-persistent per block)
      customDatasetLoading: false,
      x,
      y,
      parentId: null,
      slot: null,
      childId: null,
      bodyId: null,
      body: null, // filled in by getStacks() for the executor
    };
  }

  function byId(id) {
    return id ? blocks.find((b) => b.id === id) || null : null;
  }

  function elOf(instance) {
    return instance
      ? document.querySelector(`.workspace-block[data-block-id="${instance.id}"]`)
      : null;
  }

  function shapeOf(instance) {
    return NB.getBlockDef(instance.defId)?.shape || "stack";
  }

  // Hats start a script, so nothing can sit above them.
  function canHavePrev(instance) {
    return shapeOf(instance) !== "hat";
  }

  // Caps end a script and reporters are values, so nothing can sit below them.
  function canHaveNext(instance) {
    const shape = shapeOf(instance);
    return shape !== "cap" && shape !== "reporter";
  }

  // ── Stack Navigation ───────────────────────────────────────────────────────
  function getRoot(instance) {
    let cur = instance;
    const seen = new Set();
    while (cur.parentId && !seen.has(cur.id)) {
      seen.add(cur.id);
      const up = byId(cur.parentId);
      if (!up) break;
      cur = up;
    }
    return cur;
  }

  // The blocks from `top` down to the end of its stack (not entering mouths).
  function getStack(top) {
    const stack = [];
    const seen = new Set();
    let cur = top;
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      stack.push(cur);
      cur = byId(cur.childId);
    }
    return stack;
  }

  function lastInStack(top) {
    const stack = getStack(top);
    return stack[stack.length - 1];
  }

  // Everything that moves when `top` is dragged: its stack plus all mouths.
  function collectGroup(top, out = []) {
    getStack(top).forEach((b) => {
      out.push(b);
      if (b.bodyId) {
        const first = byId(b.bodyId);
        if (first && !out.includes(first)) collectGroup(first, out);
      }
    });
    return out;
  }

  function setLink(parent, slot, child) {
    if (slot === "body") parent.bodyId = child ? child.id : null;
    else parent.childId = child ? child.id : null;
    if (child) {
      child.parentId = parent.id;
      child.slot = slot;
    }
  }

  // Cut `instance` (and everything below it) away from whatever it hangs off.
  function detachBlock(instance) {
    const parent = byId(instance.parentId);
    if (parent) {
      if (instance.slot === "body" && parent.bodyId === instance.id) parent.bodyId = null;
      if (instance.slot !== "body" && parent.childId === instance.id) parent.childId = null;
    }
    instance.parentId = null;
    instance.slot = null;
  }

  // ── Model pickers ─────────────────────────────────────────────────────────
  // Blocks that use a model (train, test, compare...) pick it from a list of
  // the models made by blocks in the workspace, the way Scratch lists your
  // variables. Robots work the same way. A picker still on its default
  // ("my model") means the newest model, and fills itself in with the model
  // made above it once it is snapped into a script.
  const USES_TRAINED = new Set(["show_accuracy", "predict_ml", "show_confusion_matrix", "compare_models"]);

  function isPicker(item) {
    return !!item && (item.type === "model" || item.type === "robot" || item.type === "column");
  }

  // The columns of the data loaded above a block (or anywhere, for a block
  // on its own), for "leave out" and "make … the answer". Empty when they
  // aren't known yet, like a Kaggle file that hasn't been picked.
  function columnsFor(instance) {
    const load =
      blocksAbove(instance).reverse().find((b) => b.defId === "load_dataset") ||
      blocks.find((b) => b.defId === "load_dataset");
    if (!load) return [];
    const name = load.inputs.dataset;
    if (name === "My table") return (load.inputs.table?.headers || []).map((h) => String(h).trim()).filter(Boolean);
    if (name === "Custom CSV") return [...(load.customDataset?.headers || [])];
    return NB.datasetColumns?.(name) || [];
  }

  function pickerItems(instance) {
    return (NB.getBlockDef(instance.defId)?.label || []).filter(isPicker);
  }

  function familyOf(kind) {
    return kind === "robot" ? "robot" : "model";
  }

  // What a block makes ("knn", "robot"...) and which input holds its name
  function makerOf(instance) {
    const kind = NB.getBlockDef(instance.defId)?.makes;
    return kind ? { kind, input: kind === "robot" ? "agent" : "model" } : null;
  }

  function makerName(instance) {
    const maker = makerOf(instance);
    return maker ? String(instance.inputs[maker.input] ?? "").trim() : "";
  }

  // Names made by the blocks in `among` that fit a picker, without repeats
  function madeNames(item, among = blocks) {
    const names = [];
    among.forEach((b) => {
      const maker = makerOf(b);
      const name = makerName(b);
      if (!maker || !name || names.includes(name)) return;
      if (familyOf(maker.kind) !== item.type || (item.only && item.only !== maker.kind)) return;
      names.push(name);
    });
    return names;
  }

  function isPlaceholder(item, value) {
    return value == null || value === "" || value === item.default;
  }

  function pickerOptionsHtml(item, value, instance) {
    const names = item.type === "column" ? (instance ? columnsFor(instance) : []) : madeNames(item);
    if (!names.includes(value)) names.unshift(value);
    return names
      .map((n) => `<option value="${escapeHtml(n)}"${n === value ? " selected" : ""}>${escapeHtml(n)}</option>`)
      .join("");
  }

  // A name no other maker of the same family uses: myKNN, myKNN2, myKNN3...
  function uniqueName(name, instance) {
    const family = familyOf(makerOf(instance).kind);
    const used = new Set(
      blocks
        .filter((b) => b !== instance && makerOf(b) && familyOf(makerOf(b).kind) === family)
        .map(makerName),
    );
    if (!used.has(name)) return name;
    const base = name.replace(/\d+$/, "");
    let i = 2;
    while (used.has(`${base}${i}`)) i++;
    return `${base}${i}`;
  }

  // The blocks that run before `instance`, in program order
  function blocksAbove(instance) {
    const order = [];
    const walk = (top) =>
      getStack(top).forEach((b) => {
        order.push(b);
        const inner = byId(b.bodyId);
        if (inner) walk(inner);
      });
    walk(getRoot(instance));
    const at = order.indexOf(instance);
    return at < 0 ? [] : order.slice(0, at);
  }

  // Fills pickers still on their default with a model made above the block.
  // "train" takes the newest model nobody has trained yet; "test" and the
  // others take the newest trained one; "compare" takes the two newest.
  function autoPick(instance) {
    const items = pickerItems(instance);
    const open = items.filter((item) => isPlaceholder(item, instance.inputs[item.name]));
    if (!open.length) return;
    if (open[0].type === "column") {
      // "leave out" starts on the first clue; "make … the answer" on the
      // column that already is the answer
      const cols = columnsFor(instance);
      if (cols.length) instance.inputs[open[0].name] = instance.defId === "set_answer" ? cols[cols.length - 1] : cols[0];
      return;
    }
    const above = blocksAbove(instance).reverse(); // newest first
    const trained = above.filter((b) => b.defId === "train_model").map((b) => b.inputs.model);
    if (instance.defId === "compare_models" && open.length === 2) {
      // The two newest trained models, the one made first on the left
      const made = madeNames(open[0], above);
      const two = [...new Set([...trained.filter((n) => made.includes(n)), ...made])].slice(0, 2);
      two.sort((a, b) => made.indexOf(b) - made.indexOf(a));
      two.forEach((name, i) => (instance.inputs[open[i].name] = name));
      return;
    }
    open.forEach((item) => {
      const made = madeNames(item, above);
      let order = made;
      if (instance.defId === "train_model") {
        order = [...made.filter((n) => !trained.includes(n)), ...made];
      } else if (USES_TRAINED.has(instance.defId)) {
        order = [...trained.filter((n) => made.includes(n)), ...made];
      }
      const taken = items.map((it) => instance.inputs[it.name]);
      const pick = order.find((n) => !taken.includes(n));
      if (pick) instance.inputs[item.name] = pick;
    });
  }

  // A picker naming a model that is gone goes back to its default
  function dropStale(instance) {
    pickerItems(instance).forEach((item) => {
      const value = instance.inputs[item.name];
      if (isPlaceholder(item, value)) return;
      if (item.type === "column") {
        const cols = columnsFor(instance);
        if (cols.length && !cols.includes(value)) instance.inputs[item.name] = item.default;
      } else if (!madeNames(item).includes(value)) {
        instance.inputs[item.name] = item.default;
      }
    });
  }

  // Shows each picker's current list and choice
  function refreshPickers() {
    blocks.forEach((b) => {
      const el = elOf(b);
      if (!el) return;
      pickerItems(b).forEach((item) => {
        const sel = el.querySelector(`select[data-picker][data-input="${item.name}"]`);
        if (!sel) return;
        const value = b.inputs[item.name] || item.default;
        const html = pickerOptionsHtml(item, value, b);
        if (sel.dataset.options !== html) {
          sel.innerHTML = html;
          sel.dataset.options = html;
        }
        sel.value = value;
      });
    });
  }

  // Runs after anything that changes which models exist or where blocks sit
  function syncPickers() {
    const visit = (top) =>
      getStack(top).forEach((b) => {
        dropStale(b);
        autoPick(b);
        const inner = byId(b.bodyId);
        if (inner) visit(inner);
      });
    // Program order, so a second "train" sees what the first one picked
    blocks
      .filter((b) => !b.parentId)
      .sort((a, b) => a.y - b.y || a.x - b.x)
      .forEach(visit);
    refreshPickers();
  }

  // Renaming a model renames it in every block that picked it, like renaming
  // a variable in Scratch. Names never end up blank or used twice.
  function renameMaker(instance, input) {
    const maker = makerOf(instance);
    const prev = input.dataset.prev || "";
    const fallback = NB.getBlockDef(instance.defId).label.find((it) => it?.name === maker.input)?.default || "";
    const typed = input.value.trim() || prev || fallback;
    const name = uniqueName(typed, instance);
    if (name !== typed) {
      NB.VISUALIZER.log(`ℹ️ Another one is already named "${typed}", so this one is "${name}".`, "info");
    }
    instance.inputs[maker.input] = name;
    input.value = name;
    input.dataset.prev = name;
    const stillUsed = blocks.some(
      (b) => b !== instance && makerName(b) === prev && familyOf(makerOf(b).kind) === familyOf(maker.kind),
    );
    if (prev && prev !== name && !stillUsed) {
      blocks.forEach((b) =>
        pickerItems(b).forEach((item) => {
          if (item.type === familyOf(maker.kind) && b.inputs[item.name] === prev) b.inputs[item.name] = name;
        }),
      );
    }
    syncPickers();
    scheduleAutosave();
  }

  // ── Serialize for Executor ────────────────────────────────────────────────
  function toExecStack(top) {
    return getStack(top).map((b) => {
      b.body = b.bodyId && byId(b.bodyId) ? toExecStack(byId(b.bodyId)) : null;
      return b;
    });
  }

  function getStacks() {
    const roots = blocks.filter((b) => !b.parentId);
    // Run top-to-bottom, then left-to-right, like reading the canvas
    roots.sort((a, b) => a.y - b.y || a.x - b.x);
    return roots.map((root) => toExecStack(root));
  }

  // ── Palette Rendering ─────────────────────────────────────────────────────
  function renderPalette() {
    renderCategoryTabs();
    renderBlockList();
  }

  function renderCategoryTabs() {
    const container = document.getElementById("category-tabs");
    if (!container) return;
    container.innerHTML = NB.CATEGORIES.map(
      (cat) => `
      <button class="cat-tab ${cat.id === selectedCat ? "active" : ""}" data-cat="${cat.id}"
        style="--cat-color:${cat.color};" title="${cat.desc}">
        <span class="cat-tab-dot"></span>
        <span class="cat-tab-name">${cat.name}</span>
      </button>
    `,
    ).join("");

    container.querySelectorAll(".cat-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedCat = btn.dataset.cat;
        renderPalette();
      });
    });
  }

  function renderBlockList() {
    const container = document.getElementById("block-list");
    if (!container) return;

    const catDef = NB.getCategoryDef(selectedCat);
    const filtered = NB.BLOCKS.filter((b) => {
      if (b.category !== selectedCat) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const labelStr = b.label
          .map((l) =>
            typeof l === "string"
              ? l
              : l.options
                ? l.options.join(" ")
                : l.name || "",
          )
          .join(" ")
          .toLowerCase();
        return labelStr.includes(q) || b.tooltip.toLowerCase().includes(q);
      }
      return true;
    });

    container.innerHTML = `
      <div class="cat-header" style="--cat-color:${catDef?.color}">
        <span class="cat-header-name">${catDef?.name}</span>
      </div>
      <div class="palette-blocks">
        ${filtered
          .map((block, i) => {
            // A small label starts each group inside a longer category
            const label =
              !searchQuery && block.group && block.group !== filtered[i - 1]?.group
                ? `<div class="palette-group">${block.group}</div>`
                : "";
            return label + renderPaletteBlock(block, catDef?.color);
          })
          .join("")}
      </div>
    `;

    attachPaletteHandlers(container);
  }

  // Palette entries: click to add, or drag straight onto the canvas.
  function attachPaletteHandlers(container) {
    // The list is being rebuilt, so the block under any open tooltip is gone
    hideTooltip();
    container.querySelectorAll(".palette-block").forEach((el) => {
      el.addEventListener("pointerdown", (e) => {
        hideTooltip();
        onPalettePointerDown(e, el.dataset.blockId);
      });
    });
  }

  function renderPaletteBlock(block, color) {
    const labelHtml = renderLabelHtml(block.label, {}, true);
    const catDef = NB.getCategoryDef(block.category);
    return `
      <div class="palette-block block-shape-${block.shape}" data-block-id="${block.id}"
        style="--block-color:${block.color || color || catDef?.color};--block-dark:${block.dark || catDef?.dark};">
        <div class="block-inner ${block.shape === "hat" ? "hat-shape" : block.shape === "reporter" ? "reporter-shape" : block.shape === "cap" ? "cap-shape" : ""}">
          ${labelHtml}
        </div>
      </div>
    `;
  }

  function renderLabelHtml(label, inputs, isReadonly, instance) {
    return label
      .map((item) => {
        if (typeof item === "string") {
          return `<span class="block-label-text">${item}</span>`;
        }
        const defaultVal =
          item.default ??
          (item.type === "dropdown" && Array.isArray(item.options)
            ? item.options[0]
            : "");
        const val =
          inputs[item.name] !== undefined && inputs[item.name] !== ""
            ? inputs[item.name]
            : defaultVal;
        if (item.type === "dropdown") {
          if (isReadonly)
            return `<span class="block-input-pill">${escapeHtml(val || item.options[0])}</span>`;
          return `<select class="block-select" data-input="${item.name}" onclick="event.stopPropagation()">
          ${item.options.map((o) => `<option value="${escapeHtml(o)}" ${String(val) === String(o) ? "selected" : ""}>${escapeHtml(o)}</option>`).join("")}
        </select>`;
        }
        if (isPicker(item)) {
          if (isReadonly) return `<span class="block-input-pill">${escapeHtml(val)}</span>`;
          return `<select class="block-select" data-input="${item.name}" data-picker="${item.type}" onclick="event.stopPropagation()">${pickerOptionsHtml(item, String(val), instance)}</select>`;
        }
        if (item.type === "number") {
          if (isReadonly)
            return `<span class="block-input-pill number-pill">${escapeHtml(val)}</span>`;
          return `<input class="block-num-input" type="number" data-input="${item.name}"
          value="${escapeHtml(val)}" min="${item.min ?? ""}" max="${item.max ?? ""}" step="${item.step ?? 1}"
          onclick="event.stopPropagation()" style="width:${Math.max(40, String(val).length * 10 + 24)}px">`;
        }
        if (item.type === "text") {
          if (isReadonly)
            return `<span class="block-input-pill text-pill" style="max-width:${item.width || 80}px">${escapeHtml(String(val).slice(0, 20))}</span>`;
          return `<input class="block-text-input" type="text" data-input="${item.name}"
          value="${escapeHtml(val)}" onclick="event.stopPropagation()"
          style="width:${item.width || 80}px">`;
        }
        return "";
      })
      .join("");
  }

  // ── Modal & Mini Cue Helpers for Custom CSV ───────────────────────────────
  function openKaggleModalForBlock(instance) {
    activeDatasetBlockId = instance ? instance.id : null;
    const searchInp = document.getElementById("kaggle-search-input");
    const results = document.getElementById("kaggle-search-results");
    const preview = document.getElementById("kaggle-search-preview");

    // Fresh start: clear previous search query and results so user starts from scratch
    if (searchInp) searchInp.value = "";
    if (results) {
      results.innerHTML = `
        <div class="muted" style="text-align:center;padding:24px 12px;font-size:12px;">
          Search Kaggle datasets (e.g. "titanic", "iris", "housing")
        </div>`;
    }
    if (preview) preview.innerHTML = "";
    toggleModal("kaggle-search-modal", true);
    if (searchInp) {
      setTimeout(() => searchInp.focus(), 50);
    }
  }

  function updateBlockDatasetMiniCue(instance) {
    if (!instance) return;
    const el = document.querySelector(`[data-block-id="${instance.id}"]`);
    if (!el) return;
    const sel = el.querySelector('select.block-select[data-input="dataset"]');
    const inner = el.querySelector(".block-inner");
    if (!inner) return;

    // A Kaggle file, your drawings or your table each get a small button on
    // the block that opens where you pick or make the data
    const choice = sel?.value;
    let cue = el.querySelector(".dataset-mini-cue");
    if (choice === "Custom CSV" || choice === "My drawings" || choice === "My table") {
      if (!cue) {
        cue = document.createElement("span");
        cue.className = "dataset-mini-cue";
        cue.addEventListener("click", (e) => {
          e.stopPropagation();
          if (instance.inputs.dataset === "Custom CSV") openKaggleModalForBlock(instance);
          else openOwnData(instance);
        });
        inner.appendChild(cue);
      }
      if (choice === "My drawings") {
        const count = (instance.inputs.drawings?.kinds || []).reduce((n, k) => n + (k.pics?.length || 0), 0);
        cue.className = `dataset-mini-cue ${count ? "loaded" : "empty"}`;
        cue.textContent = count ? `✏️ ${count} drawing${count === 1 ? "" : "s"}` : "✏️ Draw";
        cue.title = count ? "Click to draw more, or change your drawings" : "Click to draw your own pictures";
      } else if (choice === "My table") {
        const rows = instance.inputs.table?.rows?.length || 0;
        cue.className = `dataset-mini-cue ${rows ? "loaded" : "empty"}`;
        cue.textContent = rows ? `✏️ ${rows} row${rows === 1 ? "" : "s"}` : "✏️ Edit table";
        cue.title = "Click to change your table";
      } else if (instance.customDatasetLoading) {
        cue.className = "dataset-mini-cue loading";
        cue.innerHTML = `<span class="mini-spinner"></span> Loading…`;
        cue.title = "Downloading dataset from Kaggle...";
      } else if (instance.customDataset) {
        const rowCount = instance.customDataset.data ? instance.customDataset.data.length : 0;
        const slug = (instance.customDataset.kaggleId || instance.customDataset.ref || "").split("/").pop();
        const fileName = instance.customDataset.fileName || instance.customDataset.file || "";
        const dsLabel =
          slug && fileName
            ? `${slug} / ${fileName}`
            : instance.customDataset.name || fileName || "Custom CSV";
        cue.className = "dataset-mini-cue loaded";
        cue.innerHTML = `✓ ${escapeHtml(dsLabel)} (${rowCount > 1000 ? (rowCount / 1000).toFixed(1) + "k" : rowCount})`;
        cue.title = "Click to change Kaggle dataset";
      } else {
        cue.className = "dataset-mini-cue empty";
        cue.innerHTML = `Select CSV`;
        cue.title = "Click to choose a Kaggle dataset";
      }
    } else if (cue) {
      cue.remove();
    }
    // The cue changes the block's size, which can move the blocks below it
    layoutAll();
  }

  // The drawing pad or the table editor of a "My drawings" / "My table" block
  function openOwnData(instance) {
    const saved = () => {
      updateBlockDatasetMiniCue(instance);
      syncPickers();
      scheduleAutosave();
    };
    if (instance.inputs.dataset === "My drawings") NB.MYDATA.openDrawings(instance, saved);
    else if (instance.inputs.dataset === "My table") NB.MYDATA.openTable(instance, saved);
  }

  // ── Workspace Block Rendering ─────────────────────────────────────────────
  function renderWorkspaceBlock(instance) {
    const def = NB.getBlockDef(instance.defId);
    if (!def) return null;
    const catDef = NB.getCategoryDef(def.category);

    const el = document.createElement("div");
    el.className = `workspace-block block-shape-${def.shape}`;
    el.dataset.blockId = instance.id;
    el.style.cssText = `left:${instance.x}px;top:${instance.y}px;--block-color:${def.color || catDef?.color};--block-dark:${def.dark || catDef?.dark};`;

    const shapeClass =
      def.shape === "hat"
        ? "hat-shape"
        : def.shape === "reporter"
          ? "reporter-shape"
          : def.shape === "cap"
            ? "cap-shape"
            : "";

    el.innerHTML = `
      <div class="block-inner ${shapeClass}">
        ${renderLabelHtml(def.label, instance.inputs, false, instance)}
        <button class="block-delete-btn" title="Delete block">×</button>
      </div>
      ${def.shape === "c-block" ? '<div class="block-mouth"></div><div class="block-foot"></div>' : ""}
      <div class="block-connector-bottom"></div>
    `;

    // Wire up input changes and ensure initial values are synced
    el.querySelectorAll("[data-input]").forEach((inp) => {
      if (
        instance.inputs[inp.dataset.input] === undefined ||
        instance.inputs[inp.dataset.input] === ""
      ) {
        instance.inputs[inp.dataset.input] = inp.value;
      }
      inp.addEventListener("change", () => {
        instance.inputs[inp.dataset.input] = inp.value;
        updateBlockCount();
        layoutAll();
        scheduleAutosave();
      });
      inp.addEventListener("input", () => {
        instance.inputs[inp.dataset.input] = inp.value;
        if (inp.classList.contains("block-num-input")) {
          inp.style.width = `${Math.max(40, String(inp.value).length * 10 + 24)}px`;
        }
        layoutAll();
        scheduleAutosave();
      });
    });

    // A model's name box: renaming it renames it everywhere it was picked
    const maker = makerOf(instance);
    const nameInput = maker && el.querySelector(`input[data-input="${maker.input}"]`);
    if (nameInput) {
      nameInput.dataset.prev = makerName(instance);
      nameInput.addEventListener("focus", () => (nameInput.dataset.prev = makerName(instance)));
      nameInput.addEventListener("change", () => renameMaker(instance, nameInput));
    }

    // Special: when load_dataset dropdown changes to Custom CSV, wire up small visual cue
    if (instance.defId === "load_dataset") {
      const sel = el.querySelector('select.block-select[data-input="dataset"]');
      if (sel) {
        sel.addEventListener("change", (e) => {
          const v = e.target.value;
          instance.inputs["dataset"] = v;
          updateBlockDatasetMiniCue(instance);
          if (v === "Custom CSV" && !instance.customDataset) {
            openKaggleModalForBlock(instance);
          }
          // Picking "My drawings" or "My table" the first time opens its editor
          if (v === "My drawings" && !instance.inputs.drawings) openOwnData(instance);
          if (v === "My table" && !instance.inputs.table) openOwnData(instance);
          syncPickers();
        });
      }
    }

    // Delete button removes just this block; the blocks below close the gap
    el.querySelector(".block-delete-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      deleteBlock(instance.id);
    });

    el.addEventListener("pointerdown", (e) => onBlockPointerDown(e, instance));
    el.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openContextMenu(e.clientX, e.clientY, instance);
    });

    return el;
  }

  // ── Layout ─────────────────────────────────────────────────────────────────
  // Positions every block of the stack starting at `top`, growing C-block
  // mouths to fit what is inside them. Returns the stack's total height.
  function layoutStack(top, x, y) {
    let curY = y;
    const stack = getStack(top);
    stack.forEach((b, i) => {
      const el = elOf(b);
      b.x = x;
      b.y = curY;
      if (!el) return;
      el.style.left = `${x}px`;
      el.style.top = `${curY}px`;

      const inner = el.querySelector(".block-inner");
      const headerH = inner ? inner.offsetHeight : 34;
      b._headerH = headerH;

      if (shapeOf(b) === "c-block") {
        const first = byId(b.bodyId);
        const bodyH = first ? layoutStack(first, x + C_INDENT, curY + headerH) : 0;
        el.style.setProperty("--mouth-h", `${Math.max(C_MIN_MOUTH, bodyH)}px`);
      }

      const h = el.offsetHeight;
      b._h = h;
      curY += h + (i < stack.length - 1 ? STACK_GAP : 0);
    });
    return curY - y;
  }

  function layoutAll() {
    blocks.filter((b) => !b.parentId).forEach((root) => layoutStack(root, root.x, root.y));
  }

  // Raise a group's elements above everything else on the canvas.
  function bringToFront(group) {
    const canvas = document.getElementById("workspace-inner");
    if (!canvas) return;
    group.forEach((b) => {
      const el = elOf(b);
      if (el) canvas.appendChild(el);
    });
  }

  function setHintVisible(show) {
    const hint = document.querySelector("#workspace-inner .workspace-hint");
    if (hint) hint.style.display = show ? "" : "none";
  }

  // Creates an instance plus its element. No events, no XP.
  function spawnInstance(defId, x, y) {
    const canvas = document.getElementById("workspace-inner");
    if (!canvas) return null;
    const instance = createInstance(defId, x, y);
    if (!instance) return null;
    // A second "create KNN" becomes myKNN2, so two models never share a name
    const maker = makerOf(instance);
    if (maker) instance.inputs[maker.input] = uniqueName(makerName(instance), instance);
    const el = renderWorkspaceBlock(instance);
    if (!el) return null;
    blocks.push(instance);
    canvas.appendChild(el);
    if (instance.defId === "load_dataset") updateBlockDatasetMiniCue(instance);
    setHintVisible(false);
    return instance;
  }

  function announceAdded(instance) {
    blockCount++;
    updateBlockCount();
    NB.GAMIFICATION?.awardXP(1, "Added block");
    if (NB.EVENTS) NB.EVENTS.emit("block_added", { defId: instance.defId, instance });
    scheduleAutosave();
  }

  function addBlockToWorkspace(defId, x, y) {
    // Default spawn point is inside whatever part of the canvas is in view
    const view = visibleCanvasOrigin();
    const spawnX = x ?? view.x + 80 + (blockCount % 4) * 30;
    const spawnY =
      y ?? view.y + 80 + (blocks.filter((b) => !b.parentId).length % 6) * 60;

    const instance = spawnInstance(defId, spawnX, spawnY);
    if (!instance) return;
    syncPickers();
    layoutStack(instance, instance.x, instance.y);

    // Animate in
    const el = elOf(instance);
    el.style.opacity = "0";
    el.style.transform = "scale(0.8)";
    requestAnimationFrame(() => {
      el.style.transition = "opacity 0.2s, transform 0.2s";
      el.style.opacity = "1";
      el.style.transform = "scale(1)";
      setTimeout(() => {
        el.style.transition = "";
        el.style.transform = "";
      }, 200);
    });

    announceAdded(instance);
    return instance;
  }

  // ── Coordinates ───────────────────────────────────────────────────────────
  function canvasEl() {
    return document.getElementById("workspace-canvas");
  }

  function clientToCanvas(clientX, clientY) {
    const rect = canvasEl().getBoundingClientRect();
    return {
      x: (clientX - rect.left - pan.x) / scale,
      y: (clientY - rect.top - pan.y) / scale,
    };
  }

  function visibleCanvasOrigin() {
    return { x: -pan.x / scale, y: -pan.y / scale };
  }

  function pointInRect(x, y, rect) {
    return rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
  }

  function overElement(e, id) {
    const el = document.getElementById(id);
    return el ? pointInRect(e.clientX, e.clientY, el.getBoundingClientRect()) : false;
  }

  function applyTransform() {
    const inner = document.getElementById("workspace-inner");
    if (!inner) return;
    inner.style.transformOrigin = "0 0";
    inner.style.transform = `translate(${pan.x}px, ${pan.y}px) scale(${scale})`;
    const canvas = canvasEl();
    if (canvas) {
      canvas.style.backgroundPosition = `${pan.x}px ${pan.y}px`;
      canvas.style.backgroundSize = `${20 * scale}px ${20 * scale}px`;
    }
  }

  // ── Drag and Drop ─────────────────────────────────────────────────────────
  // A press only becomes a drag after the pointer moves a few pixels, so
  // clicking a block or a palette entry never yanks anything out of place.
  function isInteractiveTarget(target) {
    return !!target.closest("input, select, button, textarea, .dataset-mini-cue");
  }

  function onBlockPointerDown(e, instance) {
    if (e.button !== 0 || drag || isInteractiveTarget(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    closeContextMenu();
    pending = {
      kind: "block",
      instance,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
    };
  }

  function onPalettePointerDown(e, defId) {
    if (e.button !== 0 || drag) return;
    e.preventDefault();
    closeContextMenu();
    pending = {
      kind: "palette",
      defId,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
    };
  }

  function onCanvasPointerDown(e) {
    if (e.button !== 0 || drag) return;
    if (e.target.closest(".workspace-block, #workspace-trash, #canvas-zoom")) return;
    closeContextMenu();
    panning = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    canvasEl()?.classList.add("panning");
  }

  function startDrag(e) {
    const p = pending;
    pending = null;
    hideTooltip();

    let instance;
    let origin = null;
    if (p.kind === "palette") {
      const at = clientToCanvas(e.clientX, e.clientY);
      instance = spawnInstance(p.defId, at.x, at.y);
      if (!instance) return;
      layoutStack(instance, instance.x, instance.y);
      // Grab the new block a little in from its top-left corner
      p.offsetX = 18;
      p.offsetY = 14;
    } else {
      instance = p.instance;
      if (!byId(instance.id)) return;
      origin = {
        parentId: instance.parentId,
        slot: instance.slot,
        x: instance.x,
        y: instance.y,
      };
      const at = clientToCanvas(p.startX, p.startY);
      p.offsetX = at.x - instance.x;
      p.offsetY = at.y - instance.y;
      // Scratch rule: dragging a block takes everything below it along
      detachBlock(instance);
      layoutAll();
    }

    const group = collectGroup(instance);
    const layer = makeDragLayer();
    group.forEach((b) => {
      const el = elOf(b);
      if (el) {
        el.classList.add("dragging");
        layer.appendChild(el);
      }
    });

    drag = {
      instance,
      group,
      isNew: p.kind === "palette",
      origin,
      offsetX: p.offsetX,
      offsetY: p.offsetY,
      pointerId: p.pointerId,
      layer,
      target: null,
    };
    document.body.classList.add("block-dragging");
    moveDrag(e);
  }

  // Dragged blocks live in a fixed layer above the whole page so they stay
  // visible over the palette. The layer copies the canvas pan and zoom, so
  // block coordinates mean the same thing in both places.
  function makeDragLayer() {
    let layer = document.getElementById("block-drag-layer");
    if (!layer) {
      layer = document.createElement("div");
      layer.id = "block-drag-layer";
      document.body.appendChild(layer);
    }
    const rect = canvasEl().getBoundingClientRect();
    layer.style.left = `${rect.left + pan.x}px`;
    layer.style.top = `${rect.top + pan.y}px`;
    layer.style.transform = `scale(${scale})`;
    return layer;
  }

  function moveDrag(e) {
    const at = clientToCanvas(e.clientX, e.clientY);
    const x = at.x - drag.offsetX;
    const y = at.y - drag.offsetY;
    drag.height = layoutStack(drag.instance, x, y);

    const overPalette = overElement(e, "block-palette");
    const overTrash = overElement(e, "workspace-trash");
    document.body.classList.toggle("block-drag-delete", overPalette || overTrash);
    document.getElementById("workspace-trash")?.classList.toggle("open", overTrash);
    drag.target = overPalette || overTrash ? null : findSnapTarget();
    showDropIndicator(drag.target);
  }

  // Finds the closest place the dragged stack could connect to.
  //   next  - under a block (inserting if that block already has one below)
  //   body  - at the top of a C-block's mouth
  //   above - on top of a free-standing stack
  function findSnapTarget() {
    const top = drag.instance;
    const bottom = lastInStack(top);
    const topOk = canHavePrev(top);
    const bottomOk = canHaveNext(bottom);
    let best = null;
    let bestDist = SNAP_DIST;

    const consider = (dist, candidate) => {
      if (dist < bestDist) {
        bestDist = dist;
        best = candidate;
      }
    };

    blocks.forEach((b) => {
      if (drag.group.includes(b)) return;

      if (topOk && canHaveNext(b) && (!b.childId || bottomOk)) {
        const px = b.x;
        const py = b.y + (b._h ?? 34) + STACK_GAP;
        consider(Math.hypot(top.x - px, top.y - py), { kind: "next", block: b, x: px, y: py });
      }

      if (topOk && shapeOf(b) === "c-block" && (!b.bodyId || bottomOk)) {
        const px = b.x + C_INDENT;
        const py = b.y + (b._headerH ?? 34);
        consider(Math.hypot(top.x - px, top.y - py), { kind: "body", block: b, x: px, y: py });
      }

      if (bottomOk && !b.parentId && canHavePrev(b)) {
        const dist = Math.hypot(top.x - b.x, top.y + drag.height + STACK_GAP - b.y);
        consider(dist, { kind: "above", block: b, x: b.x, y: b.y - STACK_GAP });
      }
    });
    return best;
  }

  function showDropIndicator(target) {
    const canvas = document.getElementById("workspace-inner");
    let ind = document.getElementById("block-drop-indicator");
    if (!target) {
      if (ind) ind.style.display = "none";
      return;
    }
    if (!ind) {
      ind = document.createElement("div");
      ind.id = "block-drop-indicator";
      canvas.appendChild(ind);
    }
    const dragDef = NB.getBlockDef(drag.instance.defId);
    const color = dragDef?.color || NB.getCategoryDef(dragDef?.category)?.color;
    ind.style.display = "block";
    ind.style.left = `${target.x}px`;
    ind.style.top = `${target.y - 2}px`;
    ind.style.width = `${Math.max(80, elOf(drag.instance)?.offsetWidth || 120)}px`;
    ind.style.background = color || "var(--accent)";
  }

  function connect(d, target) {
    const top = d.instance;
    const bottom = lastInStack(top);
    const b = target.block;
    if (target.kind === "next" || target.kind === "body") {
      const displaced = byId(target.kind === "body" ? b.bodyId : b.childId);
      setLink(b, target.kind, top);
      if (displaced) setLink(bottom, "next", displaced);
    } else if (target.kind === "above") {
      top.x = b.x;
      top.y = b.y - d.height - STACK_GAP;
      setLink(bottom, "next", b);
    }
  }

  function endDrag(e, cancelled) {
    const d = drag;
    drag = null;
    document.body.classList.remove("block-dragging", "block-drag-delete");
    document.getElementById("workspace-trash")?.classList.remove("open");
    showDropIndicator(null);

    const canvas = document.getElementById("workspace-inner");
    d.group.forEach((b) => {
      const el = elOf(b);
      if (el) {
        el.classList.remove("dragging");
        canvas.appendChild(el);
      }
    });

    const overPalette = !cancelled && e && overElement(e, "block-palette");
    const overTrash = !cancelled && e && overElement(e, "workspace-trash");
    const overCanvas = !cancelled && e && overElement(e, "workspace-canvas");

    if (overPalette || overTrash) {
      deleteGroup(d.instance);
    } else if (cancelled || !overCanvas) {
      if (d.isNew) {
        deleteGroup(d.instance);
      } else {
        // Put it back where it came from
        const parent = byId(d.origin.parentId);
        d.instance.x = d.origin.x;
        d.instance.y = d.origin.y;
        if (parent) {
          const displaced = byId(d.origin.slot === "body" ? parent.bodyId : parent.childId);
          setLink(parent, d.origin.slot, d.instance);
          if (displaced) setLink(lastInStack(d.instance), "next", displaced);
        }
      }
    } else if (d.target && byId(d.target.block.id)) {
      connect(d, d.target);
      if (d.isNew) announceAdded(d.instance);
    } else if (d.isNew) {
      announceAdded(d.instance);
    }

    syncPickers();
    layoutAll();
    updateBlockCount();
    if (blocks.length === 0) setHintVisible(true);
    if (!d.isNew || byId(d.instance.id)) scheduleAutosave();
  }

  function onPointerMove(e) {
    if (pending && e.pointerId === pending.pointerId) {
      const moved = Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY);
      if (moved >= DRAG_THRESHOLD) startDrag(e);
      return;
    }
    if (drag && e.pointerId === drag.pointerId) {
      e.preventDefault();
      moveDrag(e);
      return;
    }
    if (panning && e.pointerId === panning.pointerId) {
      pan.x = panning.panX + (e.clientX - panning.startX);
      pan.y = panning.panY + (e.clientY - panning.startY);
      applyTransform();
    }
  }

  function onPointerUp(e) {
    if (pending && e.pointerId === pending.pointerId) {
      // A click without a drag: palette entries add their block
      const p = pending;
      pending = null;
      if (p.kind === "palette" && e.type === "pointerup") addBlockToWorkspace(p.defId);
      return;
    }
    if (drag && e.pointerId === drag.pointerId) {
      endDrag(e, e.type === "pointercancel");
      return;
    }
    if (panning && e.pointerId === panning.pointerId) {
      panning = null;
      canvasEl()?.classList.remove("panning");
    }
  }

  function cancelAllPointers() {
    pending = null;
    if (drag) endDrag(null, true);
    if (panning) {
      panning = null;
      canvasEl()?.classList.remove("panning");
    }
  }

  // ── Canvas pan and zoom ───────────────────────────────────────────────────
  // Wheel anywhere over the workspace panel (canvas, toolbar, explanation
  // card). Pinch or Ctrl/⌘+wheel zooms the canvas, never the browser page.
  // A plain wheel pans the canvas, except over the card, which scrolls itself.
  function onWorkspaceWheel(e) {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      if (drag) return;
      const rect = canvasEl().getBoundingClientRect();
      zoomAt(e.clientX - rect.left, e.clientY - rect.top, scale * Math.exp(-e.deltaY * 0.01));
      return;
    }
    if (drag || !e.target.closest("#workspace-canvas")) return;
    e.preventDefault();
    pan.x -= e.deltaX;
    pan.y -= e.deltaY;
    applyTransform();
  }

  // Safari sends pinches as gesture events rather than ctrl+wheel.
  let gestureStartScale = 1;
  function onGestureStart(e) {
    e.preventDefault();
    gestureStartScale = scale;
  }
  function onGestureChange(e) {
    e.preventDefault();
    if (drag) return;
    const rect = canvasEl().getBoundingClientRect();
    zoomAt(e.clientX - rect.left, e.clientY - rect.top, gestureStartScale * e.scale);
  }

  // Ctrl/⌘ with + − 0 zooms the canvas while the pointer is over the workspace.
  let pointerOverWorkspace = false;
  function onZoomKey(e) {
    if (!pointerOverWorkspace || !(e.ctrlKey || e.metaKey) || e.altKey) return;
    if (document.body.classList.contains("view-dashboard")) return;
    if (e.key === "=" || e.key === "+") setZoom(0.1);
    else if (e.key === "-" || e.key === "_") setZoom(-0.1);
    else if (e.key === "0") resetView();
    else return;
    e.preventDefault();
  }

  // Zoom so the canvas point under (sx, sy) stays put on screen.
  function zoomAt(sx, sy, newScale) {
    const next = Math.max(0.4, Math.min(2, newScale));
    const cx = (sx - pan.x) / scale;
    const cy = (sy - pan.y) / scale;
    scale = next;
    pan.x = sx - cx * scale;
    pan.y = sy - cy * scale;
    applyTransform();
  }

  // ── Context menu ──────────────────────────────────────────────────────────
  function closeContextMenu() {
    document.getElementById("block-context-menu")?.remove();
  }

  function openContextMenu(clientX, clientY, instance) {
    closeContextMenu();
    const items = instance
      ? [
          ["Duplicate", () => duplicateGroup(instance)],
          ["Delete block", () => deleteBlock(instance.id)],
        ]
      : [
          ["Clean up blocks", cleanUp],
          ["Reset zoom", resetView],
        ];
    const below = instance ? collectGroup(instance).length - 1 : 0;
    if (instance && below > 0) {
      items.push([`Delete this and ${below} below`, () => deleteGroup(instance)]);
    }

    const menu = document.createElement("div");
    menu.id = "block-context-menu";
    items.forEach(([label, fn]) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = label;
      btn.addEventListener("click", () => {
        closeContextMenu();
        fn();
      });
      menu.appendChild(btn);
    });
    document.body.appendChild(menu);
    const w = menu.offsetWidth;
    const h = menu.offsetHeight;
    menu.style.left = `${Math.min(clientX, window.innerWidth - w - 8)}px`;
    menu.style.top = `${Math.min(clientY, window.innerHeight - h - 8)}px`;
  }

  // Copies `top` and everything below it, keeping inputs and nesting.
  function duplicateGroup(top) {
    const map = new Map();
    // Models made in the copy get new names (myKNN2), and the copied
    // blocks that used them follow along
    const renames = new Map();
    const copyStack = (first, x, y) => {
      let prevCopy = null;
      let firstCopy = null;
      getStack(first).forEach((b) => {
        const copy = spawnInstance(b.defId, x, y);
        if (!copy) return;
        copy.inputs = { ...b.inputs };
        ["drawings", "table"].forEach((k) => {
          if (b.inputs[k]) copy.inputs[k] = JSON.parse(JSON.stringify(b.inputs[k]));
        });
        const maker = makerOf(copy);
        if (maker) {
          const fresh = uniqueName(makerName(copy), copy);
          renames.set(`${familyOf(maker.kind)}:${makerName(copy)}`, fresh);
          copy.inputs[maker.input] = fresh;
        }
        pickerItems(copy).forEach((item) => {
          const fresh = renames.get(`${item.type}:${copy.inputs[item.name]}`);
          if (fresh) copy.inputs[item.name] = fresh;
        });
        const el = elOf(copy);
        el.replaceWith(renderWorkspaceBlock(copy));
        if (copy.defId === "load_dataset") updateBlockDatasetMiniCue(copy);
        map.set(b.id, copy);
        if (prevCopy) setLink(prevCopy, "next", copy);
        else firstCopy = copy;
        if (b.bodyId) {
          const inner = copyStack(byId(b.bodyId), x, y);
          if (inner) setLink(copy, "body", inner);
        }
        prevCopy = copy;
      });
      return firstCopy;
    };
    const copy = copyStack(top, top.x + 24, top.y + 24);
    if (!copy) return;
    syncPickers();
    layoutAll();
    bringToFront(collectGroup(copy));
    blockCount += map.size;
    updateBlockCount();
    scheduleAutosave();
  }

  // ── Examples (Playground) ─────────────────────────────────────────────────
  // Small working projects to start from and change. Each step is
  // [block, its inputs, the blocks inside it].
  const EXAMPLES = [
    {
      title: "🌸 Sort flowers",
      steps: [["load_dataset", { dataset: "Iris Flowers" }], ["split_data"], ["create_knn"], ["train_model"], ["show_accuracy"], ["predict_ml"]],
    },
    {
      title: "🚢 Who survived the Titanic?",
      steps: [["load_dataset", { dataset: "Titanic Survival" }], ["split_data"], ["create_decision_tree", { depth: 3 }], ["train_model"], ["show_accuracy"], ["show_confusion_matrix"]],
    },
    {
      title: "🏠 Guess house prices",
      steps: [["load_dataset", { dataset: "House Prices" }], ["split_data"], ["create_linear_reg"], ["train_model"], ["show_accuracy"], ["show_regression_line"]],
    },
    {
      title: "🧠 Build a neural network",
      steps: [
        ["load_dataset", { dataset: "Iris Flowers" }],
        ["split_data"],
        ["neural_network", { rounds: 60 }, [["linear_layer", { units: 16 }], ["relu_layer"], ["linear_layer", { units: 8 }], ["relu_layer"]]],
        ["train_model"],
        ["show_accuracy"],
        ["plot_history"],
      ],
    },
    {
      title: "🔷 Spot shapes in pictures",
      steps: [
        ["load_dataset", { dataset: "Shapes (pictures)" }],
        ["split_data"],
        ["neural_network", { rounds: 30 }, [["conv_layer"], ["pool_layer"]]],
        ["train_model"],
        ["show_accuracy"],
        ["guess_drawing"],
      ],
    },
    {
      title: "✏️ Teach it your drawings",
      steps: [
        ["load_dataset", { dataset: "My drawings" }],
        ["neural_network", { rounds: 30 }, [["conv_layer"], ["pool_layer"]]],
        ["train_model"],
        ["guess_drawing"],
      ],
      tip: 'Click "✏️ Draw" on the load block and draw a few pictures of each kind first.',
    },
    {
      title: "📋 Make your own table",
      steps: [["load_dataset", { dataset: "My table" }], ["create_knn", { k: 1 }], ["train_model"], ["predict_ml", { input: "yellow, 19, no" }]],
      tip: 'Click "✏️ 8 rows" on the load block to change the table.',
    },
    {
      title: "🎯 Find groups on its own",
      steps: [["load_dataset", { dataset: "Iris Flowers" }], ["normalize_data"], ["create_kmeans"], ["train_model"], ["show_clusters", { x: 2, y: 3 }]],
    },
    {
      title: "🤖 Teach a robot",
      steps: [["create_agent"], ["set_env", { env: "Maze 6×6" }], ["set_reward"], ["train_agent", { episodes: 300 }], ["visualize_agent"]],
    },
  ];

  // Makes a block with these inputs and puts it on the canvas
  function spawnWith(defId, inputs, x = 0, y = 0) {
    const instance = createInstance(defId, x, y);
    if (!instance) return null;
    Object.assign(instance.inputs, JSON.parse(JSON.stringify(inputs || {})));
    if (defId === "load_dataset" && instance.inputs.dataset === "My table" && !instance.inputs.table) {
      instance.inputs.table = NB.MYDATA.starterTable();
    }
    blocks.push(instance);
    document.getElementById("workspace-inner")?.appendChild(renderWorkspaceBlock(instance));
    if (defId === "load_dataset") updateBlockDatasetMiniCue(instance);
    return instance;
  }

  function loadExample(example) {
    const hasWork = blocks.some((b) => b.defId !== "when_run");
    if (hasWork && !confirm(`Swap what's in the Playground for the "${example.title}" example?`)) return;
    cancelAllPointers();
    clearWorkspace();
    const view = visibleCanvasOrigin();
    const hat = spawnWith("when_run", {}, view.x + 60, view.y + 40);
    // Each step hangs under the one before it, or inside its C-block
    const build = (steps, parent, slot) => {
      let last = null;
      steps.forEach(([defId, inputs, inside]) => {
        const b = spawnWith(defId, inputs);
        if (!b) return;
        setLink(last || parent, last ? "next" : slot, b);
        if (inside) build(inside, b, "body");
        last = b;
      });
    };
    build(example.steps, hat, "next");
    blockCount = blocks.length;
    setHintVisible(false);
    syncPickers();
    layoutAll();
    updateBlockCount();
    scheduleAutosave();
    NB.VISUALIZER.log(`📂 Loaded "${example.title}". ${example.tip ? `${example.tip} Then press` : "Press"} Run, change a block, and run it again to see what happens!`, "info");
  }

  function openExamplesMenu(anchor) {
    closeContextMenu();
    const menu = document.createElement("div");
    menu.id = "block-context-menu";
    EXAMPLES.forEach((example) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = example.title;
      btn.addEventListener("click", () => {
        closeContextMenu();
        loadExample(example);
      });
      menu.appendChild(btn);
    });
    document.body.appendChild(menu);
    const r = anchor.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(r.right - menu.offsetWidth, window.innerWidth - menu.offsetWidth - 8))}px`;
    menu.style.top = `${r.bottom + 4}px`;
  }

  // Lines every free-standing stack up in a column, top to bottom.
  function cleanUp() {
    const view = visibleCanvasOrigin();
    let y = view.y + 40;
    blocks
      .filter((b) => !b.parentId)
      .sort((a, b) => a.y - b.y || a.x - b.x)
      .forEach((root) => {
        root.x = view.x + 40;
        root.y = y;
        y += layoutStack(root, root.x, root.y) + 32;
      });
    scheduleAutosave();
  }

  function resetView() {
    scale = 1;
    pan = { x: 0, y: 0 };
    applyTransform();
  }

  // ── Kaggle search modal handlers ───────────────────────────────────────
  function toggleModal(id, show) {
    const modal = document.getElementById(id);
    if (!modal) return;
    if (show) modal.classList.remove("hidden");
    else modal.classList.add("hidden");
  }

  // attach modal close buttons globally (simple)
  document
    .querySelectorAll("#kaggle-search-modal .modal-close")
    .forEach((btn) =>
      btn.addEventListener("click", () =>
        toggleModal("kaggle-search-modal", false),
      ),
    );

  const kaggleSearchBtn = document.getElementById("kaggle-search-btn");
  const kaggleSearchInput = document.getElementById("kaggle-search-input");
  const kaggleResults = document.getElementById("kaggle-search-results");
  const kagglePreview = document.getElementById("kaggle-search-preview");

  function getKaggleApiBase() {
    const override = String(window.NB_API_BASE || "").trim();
    if (override) return override.replace(/\/+$/, "");

    const { protocol, hostname } = window.location;
    if (
      protocol === "file:" ||
      hostname === "localhost" ||
      hostname === "127.0.0.1"
    ) {
      return "http://127.0.0.1:8000/api/v1";
    }

    return "/api/v1";
  }

  function buildKaggleApiUrl(path) {
    return `${getKaggleApiBase()}${path}`;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  async function fetchKaggleJson(path) {
    const res = await fetch(buildKaggleApiUrl(path));
    if (!res.ok) {
      let detail = "";
      try {
        const j = await res.json();
        detail = j.detail || j.message || JSON.stringify(j);
      } catch (e) {
        detail = await res.text();
      }
      throw new Error(detail || `HTTP error ${res.status}`);
    }
    return res.json();
  }

  function updateAllDatasetMiniCues() {
    blocks.forEach((b) => {
      if (b.defId === "load_dataset") {
        updateBlockDatasetMiniCue(b);
      }
    });
  }

  function normalizePreviewRows(rows, columns) {
    return (Array.isArray(rows) ? rows : []).map((row) => {
      if (Array.isArray(row)) return row;
      if (row && typeof row === "object") {
        return (columns || []).map((col) => row[col]);
      }
      return [row];
    });
  }

  async function performKaggleSearch() {
    const q = kaggleSearchInput.value.trim();
    if (!q) return;
    kaggleResults.innerHTML = `
      <div style="padding:16px;text-align:center;color:var(--text-3);font-size:12px;">
        <span class="mini-spinner" style="margin-right:6px;"></span> Searching Kaggle datasets for "${escapeHtml(q)}"...
      </div>`;
    kagglePreview.innerHTML = "";
    try {
      const body = await fetchKaggleJson(
        `/datasets/search?q=${encodeURIComponent(q)}`,
      );
      const items = body.datasets || [];
      if (!items.length) {
        kaggleResults.innerHTML = `
          <div class="muted" style="text-align:center;padding:20px 12px;font-size:12px;">
            No datasets found matching "${escapeHtml(q)}". Try searching for "titanic" or "iris".
          </div>`;
      } else {
        kaggleResults.innerHTML = items
          .map(
            (it) => `
              <div class="kaggle-item" data-ref="${escapeHtml(it.ref)}" data-title="${escapeHtml(it.title || it.ref)}">
                <strong>${escapeHtml(it.title || it.ref)}</strong>
                <div class="kaggle-item-meta">
                  <span>${escapeHtml(it.ref)}</span>
                  <span>·</span>
                  <span>⬇ ${escapeHtml(it.downloadCount ?? "—")} downloads</span>
                </div>
              </div>`
          )
          .join("");

        async function loadAndRenderPreview(ref, datasetTitle, requestedFile = null) {
          kagglePreview.innerHTML = `
            <div style="padding:16px;text-align:center;color:var(--text-3);font-size:12px;">
              <span class="mini-spinner" style="margin-right:6px;"></span> ${
                requestedFile
                  ? `Loading preview for ${escapeHtml(requestedFile)}...`
                  : `Downloading & scanning files for ${escapeHtml(ref)}...`
              }
            </div>`;

          try {
            const fileParam = requestedFile ? `&file=${encodeURIComponent(requestedFile)}` : "";
            const pb = await fetchKaggleJson(
              `/datasets/${encodeURIComponent(ref)}/preview?lines=20${fileParam}`,
            );

            const cols =
              pb.columns ||
              (pb.preview && pb.preview[0] && Array.isArray(pb.preview[0])
                ? pb.preview[0].map((_, i) => `C${i}`)
                : []);
            const rows = normalizePreviewRows(pb.preview, cols);
            const selectedFile = pb.selected_file || pb.file || "";
            const files = Array.isArray(pb.files) && pb.files.length ? pb.files : selectedFile ? [selectedFile] : [];
            const fileDetails =
              Array.isArray(pb.file_details) && pb.file_details.length
                ? pb.file_details
                : files.map((f) => ({ path: f, filename: f.split("/").pop(), formatted_size: "" }));

            const fileSelectorHtml =
              files.length > 1
                ? `
              <div class="kaggle-file-selector-bar">
                <label for="kaggle-file-select" class="kaggle-file-label">Dataset Files:</label>
                <select id="kaggle-file-select" class="kaggle-file-select">
                  ${fileDetails
                    .map(
                      (fd) =>
                        `<option value="${escapeHtml(fd.path)}" ${fd.path === selectedFile ? "selected" : ""}>${escapeHtml(fd.path)}${fd.formatted_size ? ` (${escapeHtml(fd.formatted_size)})` : ""}</option>`,
                    )
                    .join("")}
                </select>
                <span class="kaggle-file-count-badge">${files.length} files available</span>
              </div>`
                : "";

            const previewTable = rows.length
              ? `
              <div class="kaggle-preview-card">
                <div class="kaggle-preview-header">
                  <span><strong>${escapeHtml(selectedFile || "Data Preview")}</strong> (${cols.length} cols)</span>
                  <span style="color:var(--text-3);font-size:10px;">Top ${rows.length} rows</span>
                </div>
                <div class="kaggle-preview-table-wrap">
                  <table class="kaggle-preview-table">
                    <thead>
                      <tr>${cols.map((c) => `<th>${escapeHtml(c)}</th>`).join("")}</tr>
                    </thead>
                    <tbody>
                      ${rows.map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(String(c === null || c === undefined ? "—" : c).slice(0, 45))}</td>`).join("")}</tr>`).join("")}
                    </tbody>
                  </table>
                </div>
              </div>`
              : '<div class="muted" style="padding:10px;text-align:center;">No preview rows available.</div>';

            // Which column the models should learn to guess
            const guess = cols.length ? NB.guessAnswerColumn?.(cols) ?? cols.length - 1 : -1;
            const answerHtml = cols.length > 1
              ? `
              <div class="kaggle-file-selector-bar">
                <label for="kaggle-answer-select" class="kaggle-file-label">Answer column (what the model learns to guess):</label>
                <select id="kaggle-answer-select" class="kaggle-file-select">
                  ${cols.map((c, i) => `<option value="${escapeHtml(c)}" ${i === guess ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}
                </select>
              </div>`
              : "";

            kagglePreview.innerHTML = `
              ${fileSelectorHtml}
              ${previewTable}
              ${answerHtml}
              <div style="margin-top:10px;display:flex;align-items:center;justify-content:space-between;">
                <span style="font-size:11px;color:var(--text-3);font-family:var(--font-mono);">${selectedFile ? escapeHtml(selectedFile) : ""}</span>
                <button id="kaggle-select-btn" class="modal-btn" ${selectedFile ? "" : "disabled"} style="background:var(--accent);color:#fff;">
                  Load this dataset
                </button>
              </div>
              <div id="kaggle-load-status"></div>`;

            document.getElementById("kaggle-file-select")?.addEventListener("change", (e) => {
              const newFile = e.target.value;
              if (newFile && newFile !== selectedFile) {
                loadAndRenderPreview(ref, datasetTitle, newFile);
              }
            });

            document.getElementById("kaggle-select-btn")?.addEventListener("click", async () => {
              const btn = document.getElementById("kaggle-select-btn");
              const statusDiv = document.getElementById("kaggle-load-status");
              const statusText = document.getElementById("status-text");
              const statusDot = document.getElementById("status-dot");

              // Target the specific block requesting this dataset
              let targetBlock = blocks.find((b) => b.id === activeDatasetBlockId);
              if (!targetBlock) {
                targetBlock =
                  blocks.find(
                    (b) =>
                      b.defId === "load_dataset" &&
                      b.inputs?.dataset === "Custom CSV" &&
                      !b.customDataset,
                  ) ||
                  blocks.find(
                    (b) =>
                      b.defId === "load_dataset" &&
                      b.inputs?.dataset === "Custom CSV",
                  );
              }

              if (targetBlock) {
                targetBlock.customDatasetLoading = true;
                updateBlockDatasetMiniCue(targetBlock);
              }

              if (btn) {
                btn.disabled = true;
                btn.innerHTML = `<span class="mini-spinner" style="margin-right:6px;"></span> Loading…`;
              }
              if (statusText) statusText.textContent = "Loading dataset…";
              if (statusDot) statusDot.classList.add("running");

              try {
                const datasetBody = await fetchKaggleJson(
                  `/datasets/${encodeURIComponent(ref)}?file=${encodeURIComponent(selectedFile)}`,
                );
                const rawDs = datasetBody.dataset || {};
                const baseTitle = rawDs.name || datasetTitle || ref.split("/").pop();
                const displayName =
                  files.length > 1 && selectedFile
                    ? `${baseTitle} (${selectedFile})`
                    : baseTitle;
                const customDs = {
                  ...rawDs,
                  kaggleId: ref,
                  ref,
                  fileName: selectedFile,
                  file: selectedFile,
                  name: displayName,
                  answerColumn: document.getElementById("kaggle-answer-select")?.value,
                };

                if (targetBlock) {
                  targetBlock.customDatasetLoading = false;
                  targetBlock.customDataset = customDs;
                  targetBlock.inputs.customDataset = customDs;
                  updateBlockDatasetMiniCue(targetBlock);
                }
                window.NB_CUSTOM_DATASET = customDs;

                if (btn) {
                  btn.style.background = "var(--success)";
                  btn.innerHTML = `✓ Loaded!`;
                }
                if (statusDiv) {
                  statusDiv.innerHTML = `<div class="dataset-success-banner" style="margin-top:8px;">✓ Loaded "${escapeHtml(customDs.name)}" (${customDs.data?.length || 0} rows)</div>`;
                }
                if (statusText) statusText.textContent = "Dataset loaded";
                if (statusDot) statusDot.classList.remove("running");

                if (window.NB?.VISUALIZER?.log) {
                  window.NB.VISUALIZER.log(
                    `📁 Loaded Custom CSV "${customDs.name}" (${customDs.data?.length || 0} rows)`,
                    "success",
                  );
                }

                setTimeout(() => {
                  toggleModal("kaggle-search-modal", false);
                  if (statusText) statusText.textContent = "Ready";
                }, 500);
              } catch (err) {
                if (targetBlock) {
                  targetBlock.customDatasetLoading = false;
                  updateBlockDatasetMiniCue(targetBlock);
                }
                if (btn) {
                  btn.disabled = false;
                  btn.innerHTML = `Retry Loading`;
                }
                if (statusDiv) {
                  statusDiv.innerHTML = `<div class="dataset-error-banner" style="margin-top:8px;"><span>❌</span> <span>${escapeHtml(err.message)}</span></div>`;
                }
                if (statusText) statusText.textContent = "Load failed";
                if (statusDot) statusDot.classList.remove("running");
              }
            });
          } catch (err) {
            kagglePreview.innerHTML = `
              <div class="dataset-error-banner" style="margin-top:8px;">
                <span>❌</span> <span>Preview failed: ${escapeHtml(err.message)}</span>
              </div>`;
          }
        }

        kaggleResults.querySelectorAll(".kaggle-item").forEach((el) =>
          el.addEventListener("click", () => {
            const ref = el.dataset.ref;
            const title = el.dataset.title || ref;
            kaggleResults.querySelectorAll(".kaggle-item").forEach((k) => k.classList.toggle("selected", k === el));
            loadAndRenderPreview(ref, title, null);
          }),
        );
      }
    } catch (err) {
      kaggleResults.innerHTML = `
        <div class="dataset-error-banner" style="margin-top:8px;">
          <span>⚠️</span> <span>Search failed: ${escapeHtml(err.message)}</span>
        </div>`;
    }
  }

  kaggleSearchBtn?.addEventListener("click", performKaggleSearch);
  kaggleSearchInput?.addEventListener("keyup", (e) => {
    if (e.key === "Enter") performKaggleSearch();
  });

  function removeInstances(list) {
    list.forEach((b) => {
      elOf(b)?.remove();
      if (activeDatasetBlockId === b.id) activeDatasetBlockId = null;
    });
    const ids = new Set(list.map((b) => b.id));
    blocks = blocks.filter((b) => !ids.has(b.id));
  }

  // Deletes one block. Blocks below it move up to fill the gap; anything
  // inside a C-block's mouth goes with it.
  function deleteBlock(blockId) {
    const instance = byId(blockId);
    if (!instance) return;

    const parent = byId(instance.parentId);
    const slot = instance.slot;
    const next = byId(instance.childId);
    const inside = instance.bodyId ? collectGroup(byId(instance.bodyId) || instance) : [];

    detachBlock(instance);
    if (next) {
      next.parentId = null;
      next.slot = null;
      instance.childId = null;
      if (parent) setLink(parent, slot, next);
      else {
        next.x = instance.x;
        next.y = instance.y;
      }
    }

    removeInstances([instance, ...inside.filter((b) => b !== instance)]);
    finishRemoval();
  }

  // Deletes a block and everything attached below it.
  function deleteGroup(top) {
    if (!byId(top.id)) return;
    detachBlock(top);
    removeInstances(collectGroup(top));
    finishRemoval();
  }

  function finishRemoval() {
    syncPickers();
    layoutAll();
    updateBlockCount();
    if (blocks.length === 0) setHintVisible(true);
    scheduleAutosave();
  }

  // ── Tooltip ────────────────────────────────────────────────────────────────
  function showTooltip(e, text) {
    const tt = document.getElementById("block-tooltip");
    const ttText = document.getElementById("tooltip-text");
    if (!tt || !ttText || !text) return;
    ttText.textContent = text;
    tt.classList.remove("hidden");
    tt.style.left = `${Math.min(e.clientX + 12, window.innerWidth - 260)}px`;
    tt.style.top = `${e.clientY - 10}px`;
  }

  function hideTooltip() {
    const tt = document.getElementById("block-tooltip");
    if (tt) tt.classList.add("hidden");
  }

  // ── Workspace Controls ─────────────────────────────────────────────────────
  function clearWorkspace() {
    cancelAllPointers();
    document
      .getElementById("workspace-inner")
      .querySelectorAll(".workspace-block")
      .forEach((el) => el.remove());
    blocks = [];
    blockCount = 0;
    activeDatasetBlockId = null;
    window.NB_CUSTOM_DATASET = null;
    updateBlockCount();
    setHintVisible(true);
    NB.VISUALIZER.log("🗑️ Workspace cleared", "info");
  }

  function updateBlockCount() {
    const el = document.getElementById("block-count");
    if (el)
      el.textContent = `${blocks.length} block${blocks.length !== 1 ? "s" : ""}`;
  }

  // ── Zoom ───────────────────────────────────────────────────────────────────
  function setZoom(delta) {
    const rect = canvasEl()?.getBoundingClientRect();
    if (!rect) return;
    zoomAt(rect.width / 2, rect.height / 2, scale + delta);
  }

  // ── Save / Load (Isolated by Mode: Studio vs Playground) ────────────────────
  function getStorageKey(mode) {
    const m = mode || (NB.MODE ? NB.MODE.get() : "studio");
    return `neuralblocks_workspace_${m}_v1`;
  }

  function serialize() {
    return blocks.map((b) => {
      const inputsCopy = { ...(b.inputs || {}) };
      delete inputsCopy.customDataset;
      return {
        id: b.id,
        defId: b.defId,
        inputs: inputsCopy,
        x: b.x,
        y: b.y,
        parentId: b.parentId,
        slot: b.slot,
        childId: b.childId,
        bodyId: b.bodyId,
      };
    });
  }

  function writeStorage(key) {
    try {
      localStorage.setItem(key, JSON.stringify(serialize()));
      return true;
    } catch (e) {
      console.warn("Could not save workspace:", e);
      return false;
    }
  }

  function saveWorkspace(silent = false) {
    clearTimeout(autosaveTimer);
    const ok = writeStorage(getStorageKey());
    if (!silent && ok) NB.VISUALIZER.log("💾 Workspace saved!", "success");
  }

  let autosaveTimer = null;
  function scheduleAutosave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => saveWorkspace(true), 400);
  }

  // Repairs saved data so a bad save can never break the canvas: drops
  // unknown blocks, broken links, one-sided links and loops.
  // Blocks that were merged into others keep working in older saves
  const RENAMED_BLOCKS = {
    train_nn: "train_model",
    predict_nn: "predict_ml",
  };

  // Dropdown choices that were renamed, so older saves show the new wording
  const RENAMED_CHOICES = {
    load_dataset: {
      dataset: { "MNIST Digits (100 samples)": "Shapes (pictures)" },
    },
    load_sample_image: { img: { "🏠 House": "🍕 Pizza" } },
    classify_image: { model: { "EfficientNet (accurate)": "MobileNet (accurate)" } },
    split_data: {
      ratio: {
        "80% train / 20% test": "80% / 20%",
        "70% train / 30% test": "70% / 30%",
        "90% train / 10% test": "90% / 10%",
        "60% train / 40% test": "60% / 40%",
      },
    },
    show_bar_chart: {
      data: {
        "class distribution": "how many of each kind",
        "feature means": "average of each column",
        "accuracy history": "test scores of my models",
      },
    },
  };

  function sanitize(list) {
    list.forEach((b) => {
      if (!b) return;
      if (RENAMED_BLOCKS[b.defId]) b.defId = RENAMED_BLOCKS[b.defId];
      const choices = RENAMED_CHOICES[b.defId];
      if (choices && b.inputs) {
        Object.entries(choices).forEach(([input, map]) => {
          if (map[b.inputs[input]]) b.inputs[input] = map[b.inputs[input]];
        });
      }
    });
    const valid = list.filter(
      (b) => b && typeof b.id === "string" && NB.getBlockDef(b.defId),
    );
    const map = new Map(valid.map((b) => [b.id, b]));
    valid.forEach((b) => {
      b.x = Number.isFinite(+b.x) ? +b.x : 80;
      b.y = Number.isFinite(+b.y) ? +b.y : 80;
      b.inputs = b.inputs && typeof b.inputs === "object" ? b.inputs : {};
      if (b.defId === "create_linear_reg") {
        delete b.inputs.features;
        delete b.inputs.label;
      }
      if (b.parentId && !b.slot) b.slot = "next"; // saves from before C-blocks nested
      if (!map.has(b.childId)) b.childId = null;
      if (!map.has(b.bodyId) || NB.getBlockDef(b.defId).shape !== "c-block") b.bodyId = null;
    });
    valid.forEach((b) => {
      const parent = map.get(b.parentId);
      const linked =
        parent &&
        ((b.slot === "body" && parent.bodyId === b.id) ||
          (b.slot === "next" && parent.childId === b.id));
      if (!linked) {
        b.parentId = null;
        b.slot = null;
      }
    });
    valid.forEach((b) => {
      const child = map.get(b.childId);
      if (child && (child.parentId !== b.id || child.slot !== "next")) b.childId = null;
      const body = map.get(b.bodyId);
      if (body && (body.parentId !== b.id || body.slot !== "body")) b.bodyId = null;
    });
    // Break any loop by cutting the link that closes it
    valid.forEach((b) => {
      const seen = new Set([b.id]);
      let cur = b;
      while (cur.parentId) {
        if (seen.has(cur.parentId)) {
          const parent = map.get(cur.parentId);
          if (parent.childId === cur.id) parent.childId = null;
          if (parent.bodyId === cur.id) parent.bodyId = null;
          cur.parentId = null;
          cur.slot = null;
          break;
        }
        seen.add(cur.parentId);
        cur = map.get(cur.parentId);
      }
    });
    return valid;
  }

  function loadWorkspace() {
    try {
      const key = getStorageKey();
      let saved = localStorage.getItem(key);
      // Backwards-compatibility migration for studio mode
      if (!saved && (!NB.MODE || NB.MODE.isStudio())) {
        saved = localStorage.getItem("neuralblocks_workspace_v1");
      }
      clearWorkspace();
      clearTimeout(autosaveTimer);
      const canvas = document.getElementById("workspace-inner");
      if (!canvas || !saved) return;

      const parsed = JSON.parse(saved);
      const data = sanitize(Array.isArray(parsed) ? parsed : []);
      setHintVisible(data.length === 0);

      data.forEach((b) => {
        const instance = {
          ...b,
          body: null,
          customDataset: null,
          customDatasetLoading: false,
        };
        delete instance.inputs.customDataset;
        const el = renderWorkspaceBlock(instance);
        if (el) {
          blocks.push(instance);
          canvas.appendChild(el);
          if (instance.defId === "load_dataset") updateBlockDatasetMiniCue(instance);
        }
      });
      syncPickers();
      layoutAll();
      updateBlockCount();
    } catch (e) {
      console.warn("Could not load workspace:", e);
    }
  }

  // ── Block Search ───────────────────────────────────────────────────────────
  function onSearch(query) {
    searchQuery = query;
    if (query) {
      // Search across all categories
      selectedCat = null;
      renderAllMatchingBlocks();
    } else {
      selectedCat = selectedCat || "data";
      renderPalette();
    }
  }

  function renderAllMatchingBlocks() {
    const container = document.getElementById("block-list");
    if (!container) return;
    const q = searchQuery.toLowerCase();
    const matching = NB.BLOCKS.filter((b) => {
      const labelStr = b.label
        .map((l) =>
          typeof l === "string"
            ? l
            : l.options
              ? l.options.join(" ")
              : l.name || "",
        )
        .join(" ")
        .toLowerCase();
      return labelStr.includes(q) || b.tooltip.toLowerCase().includes(q);
    });

    container.innerHTML = `
      <div class="cat-header search-header">
        <span>🔍 Search Results (${matching.length})</span>
      </div>
      <div class="palette-blocks">
        ${matching
          .map((block) => {
            const catDef = NB.getCategoryDef(block.category);
            return renderPaletteBlock(block, catDef?.color);
          })
          .join("")}
      </div>
    `;
    attachPaletteHandlers(container);
    container.querySelectorAll(".palette-block").forEach((el) => {
      el.addEventListener("mouseenter", (e) => {
        const def = NB.getBlockDef(el.dataset.blockId);
        showTooltip(e, def?.tooltip || "");
      });
      el.addEventListener("mouseleave", hideTooltip);
    });
  }

  // ── Init ───────────────────────────────────────────────────────────────────
  function init() {
    renderPalette();

    // Pointer events cover mouse, pen and touch
    document.addEventListener("pointermove", onPointerMove, { passive: false });
    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("blur", cancelAllPointers);

    const canvas = canvasEl();
    canvas?.addEventListener("pointerdown", onCanvasPointerDown);
    const panel = document.getElementById("workspace-panel");
    panel?.addEventListener("wheel", onWorkspaceWheel, { passive: false });
    panel?.addEventListener("gesturestart", onGestureStart, { passive: false });
    panel?.addEventListener("gesturechange", onGestureChange, { passive: false });
    panel?.addEventListener("gestureend", (e) => e.preventDefault(), { passive: false });
    panel?.addEventListener("pointerenter", () => (pointerOverWorkspace = true));
    panel?.addEventListener("pointerleave", () => (pointerOverWorkspace = false));
    document.addEventListener("keydown", onZoomKey);
    canvas?.addEventListener("contextmenu", (e) => {
      if (e.target.closest(".workspace-block")) return;
      e.preventDefault();
      openContextMenu(e.clientX, e.clientY, null);
    });
    applyTransform();

    // Escape drops a drag back where it started; it runs before the
    // app-level Escape handler so a drag cancel does not also stop a run.
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Escape" && (drag || document.getElementById("block-context-menu"))) {
          e.stopImmediatePropagation();
          closeContextMenu();
          if (drag) endDrag(null, true);
        }
      },
      true,
    );
    document.addEventListener("pointerdown", (e) => {
      if (!e.target.closest("#block-context-menu")) closeContextMenu();
    });
    // Tooltips belong to the palette; any scroll or leaving the palette hides them
    document.getElementById("block-list")?.addEventListener("scroll", hideTooltip, { passive: true });
    document.getElementById("block-palette")?.addEventListener("mouseleave", hideTooltip);

    // Block heights depend on the block font, so lay out again once it loads
    document.fonts?.ready.then(layoutAll);

    // Search
    const searchEl = document.getElementById("block-search");
    if (searchEl)
      searchEl.addEventListener("input", (e) =>
        onSearch(e.target.value.trim()),
      );
    
    


    // Zoom buttons
    document
      .getElementById("zoom-in-btn")
      ?.addEventListener("click", () => setZoom(0.1));
    document
      .getElementById("zoom-out-btn")
      ?.addEventListener("click", () => setZoom(-0.1));

    // Examples (only shown in the Playground)
    document
      .getElementById("examples-btn")
      ?.addEventListener("click", (e) => openExamplesMenu(e.currentTarget));

    // Clear workspace
    document
      .getElementById("clear-workspace-btn")
      ?.addEventListener("click", () => {
        if (blocks.length === 0 || confirm("Clear the entire workspace?"))
          clearWorkspace();
      });

    // Save button
    document
      .getElementById("save-btn")
      ?.addEventListener("click", saveWorkspace);

    // Load saved workspace
    loadWorkspace();

    // Listen to mode switches (Studio vs Playground) to swap isolated workspaces
    if (NB.MODE) {
      NB.MODE.onChange((newMode, prevMode) => {
        // Save the previous mode's blocks silently before loading
        cancelAllPointers();
        if (prevMode) writeStorage(getStorageKey(prevMode));
        // Load the new mode's workspace
        loadWorkspace();
        // If empty in this mode, optionally seed with a starter block
        if (blocks.length === 0) {
          addBlockToWorkspace("when_run", 80, 60);
        }
      });
    }

    // Add a starter "when run clicked" block if workspace is empty
    if (blocks.length === 0) {
      setTimeout(() => {
        addBlockToWorkspace("when_run", 80, 60);
      }, 300);
    }
  }

  return {
    init,
    getStacks,
    addBlockToWorkspace,
    clearWorkspace,
    renderPalette,
    updateBlockCount,
    saveWorkspace,
    loadWorkspace,
  };
})();
