"use strict";
// ============================================================================
// Train Labs — My Data
// Where students make their own data: the drawing pad behind
// "load dataset [My drawings]", the table behind "load dataset [My table]",
// and the pad that "let my model guess my drawing" opens while a program
// runs. The data is saved on the load block, so it stays with the project.
// ============================================================================

window.NB = window.NB || {};

NB.MYDATA = (() => {
  const SIZE = 16; // pictures are 16×16 pixels, like the Shapes dataset
  const PAD = 224; // the drawing canvas, in canvas pixels
  const MAX_KINDS = 5;
  const MAX_PICS = 40; // per kind
  const MAX_COLS = 8;
  const MAX_ROWS = 100;

  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  // ── A popup in the same style as the others ───────────────────────────────
  function openModal(title, wide = true) {
    closeModal();
    const root = document.createElement("div");
    root.id = "mydata-modal";
    root.className = "modal";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.innerHTML = `
      <div class="modal-overlay"></div>
      <div class="modal-content mydata-content${wide ? " wide" : ""}">
        <div class="modal-header">
          <h2>${esc(title)}</h2>
          <button class="modal-close" aria-label="Close">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M1 1L13 13M13 1L1 13" stroke-linecap="round"/></svg>
          </button>
        </div>
        <div class="modal-body"></div>
        <div class="mydata-footer"></div>
      </div>`;
    document.body.appendChild(root);
    const modal = {
      root,
      body: root.querySelector(".modal-body"),
      footer: root.querySelector(".mydata-footer"),
      onClose: null,
      close() {
        if (!root.isConnected) return;
        root.remove();
        document.removeEventListener("keydown", onKey, true);
        modal.onClose?.();
      },
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        modal.close();
      }
    };
    document.addEventListener("keydown", onKey, true);
    root.querySelector(".modal-close").addEventListener("click", () => modal.close());
    root.querySelector(".modal-overlay").addEventListener("click", () => modal.close());
    current = modal;
    return modal;
  }

  let current = null;
  function closeModal() {
    current?.close();
    current = null;
  }

  // ── Drawing ───────────────────────────────────────────────────────────────
  // A canvas to draw on with a mouse, a finger or a pen: white on black, like
  // the pictures in the Shapes dataset
  function makePad() {
    const canvas = document.createElement("canvas");
    canvas.width = PAD;
    canvas.height = PAD;
    canvas.className = "draw-pad";
    const g = canvas.getContext("2d");
    let last = null;
    let empty = true;

    const clear = () => {
      g.fillStyle = "#000";
      g.fillRect(0, 0, PAD, PAD);
      empty = true;
    };
    const at = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) * PAD) / r.width, y: ((e.clientY - r.top) * PAD) / r.height };
    };
    const stroke = (a, b) => {
      g.strokeStyle = "#fff";
      g.lineWidth = 18;
      g.lineCap = "round";
      g.lineJoin = "round";
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
      empty = false;
    };

    canvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      // Keeps the line going if the pointer slips off the pad mid-stroke
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (err) {}
      last = at(e);
      stroke(last, { x: last.x + 0.1, y: last.y });
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!last) return;
      const p = at(e);
      stroke(last, p);
      last = p;
    });
    const end = () => (last = null);
    canvas.addEventListener("pointerup", end);
    canvas.addEventListener("pointercancel", end);
    canvas.addEventListener("lostpointercapture", end);

    clear();
    return { canvas, clear, isEmpty: () => empty, read: () => (empty ? null : toPixels(canvas)) };
  }

  // Turns the big drawing into a small 16×16 picture. It crops to the
  // drawing, keeps it square and centers it, so a drawing that's small or
  // off to one side still looks like the others to the model.
  function toPixels(canvas) {
    const g = canvas.getContext("2d");
    const src = g.getImageData(0, 0, PAD, PAD).data;
    let minX = PAD, minY = PAD, maxX = -1, maxY = -1;
    for (let y = 0; y < PAD; y++) {
      for (let x = 0; x < PAD; x++) {
        if (src[(y * PAD + x) * 4] > 40) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return null;
    // A square box around the drawing, with a little room on each side
    const side = Math.max(maxX - minX, maxY - minY) + 1;
    const box = Math.ceil(side * 1.15);
    const left = (minX + maxX) / 2 - box / 2;
    const top = (minY + maxY) / 2 - box / 2;
    // Each small pixel is the average brightness of its patch of the box
    const inner = SIZE - 2; // a 1-pixel black border all around
    const sums = new Array(inner * inner).fill(0);
    const counts = new Array(inner * inner).fill(0);
    for (let y = Math.max(0, Math.floor(top)); y < Math.min(PAD, top + box); y++) {
      const oy = Math.floor(((y - top) / box) * inner);
      if (oy < 0 || oy >= inner) continue;
      for (let x = Math.max(0, Math.floor(left)); x < Math.min(PAD, left + box); x++) {
        const ox = Math.floor(((x - left) / box) * inner);
        if (ox < 0 || ox >= inner) continue;
        sums[oy * inner + ox] += src[(y * PAD + x) * 4] / 255;
        counts[oy * inner + ox]++;
      }
    }
    // Patches outside the canvas count as black
    const cell = (box / inner) ** 2;
    const small = sums.map((s, i) => s / Math.max(cell, counts[i] || 1));
    const brightest = Math.max(...small) || 1;
    const pixels = new Array(SIZE * SIZE).fill(0);
    for (let y = 0; y < inner; y++) {
      for (let x = 0; x < inner; x++) {
        pixels[(y + 1) * SIZE + (x + 1)] = Math.round(Math.min(1, small[y * inner + x] / brightest) * 100) / 100;
      }
    }
    return pixels;
  }

  // Pictures are saved as one digit per pixel, 0 dark to 9 bright
  const pack = (pixels) => pixels.map((v) => Math.round(v * 9)).join("");
  const unpack = (text) => [...String(text)].map((d) => +d / 9);

  function paint(canvas, pixels) {
    canvas.width = SIZE;
    canvas.height = SIZE;
    const g = canvas.getContext("2d");
    const img = g.createImageData(SIZE, SIZE);
    pixels.forEach((v, i) => {
      const b = Math.round(Math.max(0, Math.min(1, v)) * 255);
      img.data.set([b, b, b, 255], i * 4);
    });
    g.putImageData(img, 0, 0);
  }

  // The editor behind "My drawings": draw a picture, then add it to its kind
  function openDrawings(block, onSave) {
    const saved = block.inputs.drawings?.kinds;
    const kinds = saved?.length
      ? saved.map((k) => ({ name: k.name, pics: [...(k.pics || [])] }))
      : [{ name: "smiley", pics: [] }, { name: "frowny", pics: [] }];

    const modal = openModal("Draw your own pictures");
    const pad = makePad();
    modal.body.innerHTML = `
      <p class="mydata-tip">Draw a picture, then press <b>Add</b> next to what it is. Draw at least 5 of each kind, a little different each time. The more you draw, the better your model learns.</p>
      <div class="draw-layout">
        <div class="draw-left">
          <div class="draw-pad-slot"></div>
          <button type="button" class="mydata-btn" data-act="clear">Clear</button>
        </div>
        <div class="draw-kinds"></div>
      </div>`;
    modal.body.querySelector(".draw-pad-slot").appendChild(pad.canvas);
    modal.body.querySelector('[data-act="clear"]').addEventListener("click", pad.clear);
    const list = modal.body.querySelector(".draw-kinds");

    const save = () => {
      block.inputs.drawings = {
        kinds: kinds.map((k, i) => ({ name: String(k.name).trim() || `kind ${i + 1}`, pics: k.pics })),
      };
      onSave?.();
    };

    function render() {
      list.innerHTML = `
        ${kinds
          .map(
            (k, i) => `
          <div class="draw-kind" data-i="${i}">
            <div class="draw-kind-top">
              <input class="draw-kind-name" type="text" value="${esc(k.name)}" maxlength="20" aria-label="Name of this kind">
              <button type="button" class="mydata-btn primary" data-act="add" ${k.pics.length >= MAX_PICS ? "disabled" : ""}>Add</button>
              <span class="draw-count">${k.pics.length}</span>
              ${kinds.length > 2 ? `<button type="button" class="mydata-x" data-act="remove-kind" title="Remove this kind">×</button>` : ""}
            </div>
            <div class="draw-thumbs">
              ${k.pics.map((_, j) => `<button type="button" class="draw-thumb" data-j="${j}" title="Remove this drawing"><canvas></canvas></button>`).join("")}
            </div>
          </div>`,
          )
          .join("")}
        ${kinds.length < MAX_KINDS ? `<button type="button" class="mydata-btn" data-act="add-kind">+ Another kind</button>` : ""}`;

      list.querySelectorAll(".draw-kind").forEach((row) => {
        const k = kinds[+row.dataset.i];
        row.querySelectorAll(".draw-thumb canvas").forEach((c, j) => paint(c, unpack(k.pics[j])));
        row.querySelector(".draw-kind-name").addEventListener("input", (e) => {
          k.name = e.target.value;
          save();
        });
        row.querySelector('[data-act="add"]').addEventListener("click", () => {
          const pixels = pad.read();
          if (!pixels) {
            pad.canvas.classList.remove("nudge");
            void pad.canvas.offsetWidth;
            pad.canvas.classList.add("nudge");
            return;
          }
          k.pics.push(pack(pixels));
          pad.clear();
          save();
          render();
        });
        row.querySelector('[data-act="remove-kind"]')?.addEventListener("click", () => {
          if (k.pics.length && !confirm(`Remove "${k.name}" and its ${k.pics.length} drawings?`)) return;
          kinds.splice(+row.dataset.i, 1);
          save();
          render();
        });
        row.querySelectorAll(".draw-thumb").forEach((t) =>
          t.addEventListener("click", () => {
            k.pics.splice(+t.dataset.j, 1);
            save();
            render();
          }),
        );
      });
      list.querySelector('[data-act="add-kind"]')?.addEventListener("click", () => {
        kinds.push({ name: `kind ${kinds.length + 1}`, pics: [] });
        save();
        render();
        list.querySelector(".draw-kind:last-of-type .draw-kind-name")?.select();
      });
    }

    modal.footer.innerHTML = `<button type="button" class="modal-btn" data-act="done">Done</button>`;
    modal.footer.querySelector('[data-act="done"]').addEventListener("click", () => modal.close());
    modal.onClose = save;
    render();
  }

  // The pad "let my model guess my drawing" opens while a program runs.
  // Resolves with the 16×16 picture, or null if the pad is closed.
  function askDrawing({ title, hint, isStopped }) {
    return new Promise((resolve) => {
      const modal = openModal(title, false);
      const pad = makePad();
      modal.body.innerHTML = `
        ${hint ? `<p class="mydata-tip">${esc(hint)}</p>` : ""}
        <div class="draw-pad-slot center"></div>`;
      modal.body.querySelector(".draw-pad-slot").appendChild(pad.canvas);
      modal.footer.innerHTML = `
        <button type="button" class="mydata-btn" data-act="clear">Clear</button>
        <button type="button" class="modal-btn" data-act="guess">Guess!</button>`;
      let answer = null;
      modal.footer.querySelector('[data-act="clear"]').addEventListener("click", pad.clear);
      modal.footer.querySelector('[data-act="guess"]').addEventListener("click", () => {
        answer = pad.read();
        if (!answer) {
          pad.canvas.classList.remove("nudge");
          void pad.canvas.offsetWidth;
          pad.canvas.classList.add("nudge");
          return;
        }
        modal.close();
      });
      // Stop closes the pad too
      const watch = setInterval(() => {
        if (isStopped?.()) modal.close();
      }, 200);
      modal.onClose = () => {
        clearInterval(watch);
        resolve(answer);
      };
    });
  }

  // ── Table ─────────────────────────────────────────────────────────────────
  // A first table to change or replace: which fruit is it?
  const STARTER_TABLE = {
    headers: ["color", "length_cm", "is_round", "fruit"],
    rows: [
      ["red", "8", "yes", "apple"],
      ["yellow", "20", "no", "banana"],
      ["orange", "8", "yes", "orange"],
      ["green", "7", "yes", "apple"],
      ["yellow", "18", "no", "banana"],
      ["orange", "9", "yes", "orange"],
      ["red", "7", "yes", "apple"],
      ["yellow", "22", "no", "banana"],
    ],
  };

  function starterTable() {
    return JSON.parse(JSON.stringify(STARTER_TABLE));
  }

  // The editor behind "My table": each row is an example, and the last
  // column is the answer
  function openTable(block, onSave) {
    const saved = block.inputs.table;
    const table = saved?.headers?.length ? JSON.parse(JSON.stringify(saved)) : starterTable();
    const modal = openModal("Make your own table");
    modal.body.innerHTML = `
      <p class="mydata-tip">Each row is one example. The last column is the answer your models learn to guess. Use numbers or short words like "yes" and "red".</p>
      <div class="table-edit-wrap"></div>
      <div class="table-edit-actions">
        <button type="button" class="mydata-btn" data-act="add-row">+ Row</button>
        <button type="button" class="mydata-btn" data-act="add-col">+ Column</button>
      </div>`;
    const wrap = modal.body.querySelector(".table-edit-wrap");

    const save = () => {
      block.inputs.table = JSON.parse(JSON.stringify(table));
      onSave?.();
    };

    function render() {
      const n = table.headers.length;
      wrap.innerHTML = `
        <table class="table-edit">
          <thead><tr>
            ${table.headers
              .map(
                (h, c) => `<th>
                  <div class="table-edit-head">
                    <input type="text" data-c="${c}" value="${esc(h)}" maxlength="20" aria-label="Column name">
                    ${n > 2 ? `<button type="button" class="mydata-x" data-del-col="${c}" title="Remove this column">×</button>` : ""}
                  </div>
                  ${c === n - 1 ? `<span class="table-edit-answer">answer</span>` : ""}
                </th>`,
              )
              .join("")}
            <th></th>
          </tr></thead>
          <tbody>
            ${table.rows
              .map(
                (r, i) => `<tr>
                  ${table.headers.map((_, c) => `<td><input type="text" data-r="${i}" data-c="${c}" value="${esc(r[c] ?? "")}" maxlength="24"></td>`).join("")}
                  <td><button type="button" class="mydata-x" data-del-row="${i}" title="Remove this row">×</button></td>
                </tr>`,
              )
              .join("")}
          </tbody>
        </table>`;
      wrap.querySelectorAll("thead input").forEach((inp) =>
        inp.addEventListener("input", () => {
          table.headers[+inp.dataset.c] = inp.value;
          save();
        }),
      );
      wrap.querySelectorAll("tbody input").forEach((inp) =>
        inp.addEventListener("input", () => {
          table.rows[+inp.dataset.r][+inp.dataset.c] = inp.value;
          save();
        }),
      );
      wrap.querySelectorAll("[data-del-row]").forEach((b) =>
        b.addEventListener("click", () => {
          table.rows.splice(+b.dataset.delRow, 1);
          save();
          render();
        }),
      );
      wrap.querySelectorAll("[data-del-col]").forEach((b) =>
        b.addEventListener("click", () => {
          const c = +b.dataset.delCol;
          table.headers.splice(c, 1);
          table.rows.forEach((r) => r.splice(c, 1));
          save();
          render();
        }),
      );
    }

    modal.body.querySelector('[data-act="add-row"]').addEventListener("click", () => {
      if (table.rows.length >= MAX_ROWS) return;
      table.rows.push(table.headers.map(() => ""));
      save();
      render();
      wrap.querySelector("tbody tr:last-child input")?.focus();
    });
    modal.body.querySelector('[data-act="add-col"]').addEventListener("click", () => {
      if (table.headers.length >= MAX_COLS) return;
      // New clue columns go before the answer, which stays last
      const at = table.headers.length - 1;
      table.headers.splice(at, 0, `clue ${at + 1}`);
      table.rows.forEach((r) => r.splice(at, 0, ""));
      save();
      render();
    });

    modal.footer.innerHTML = `<button type="button" class="modal-btn" data-act="done">Done</button>`;
    modal.footer.querySelector('[data-act="done"]').addEventListener("click", () => modal.close());
    modal.onClose = save;
    render();
  }

  return { openDrawings, openTable, askDrawing, starterTable, isOpen: () => !!current?.root.isConnected };
})();
