'use strict';
// ============================================================================
// Train Labs — Visualizer
// AI Stage animations, Chart.js wrappers, console output
// ============================================================================

window.NB = window.NB || {};

NB.VISUALIZER = (() => {

  let activeChart = null;

  // ── Console Output ─────────────────────────────────────────────────────────
  // Counts warnings and errors, so the executor can tell when a block
  // couldn't do its job
  let problems = 0;

  function log(msg, type = 'info') {
    if (type === 'warn' || type === 'error') problems++;
    const log = document.getElementById('console-log');
    if (!log) return;
    const entry = document.createElement('div');
    entry.className = `console-entry ${type}`;
    const time = new Date().toLocaleTimeString('en', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    // Plain text, so whatever a student types (like "<3") shows as typed
    const timeEl = document.createElement('span');
    timeEl.className = 'log-time';
    timeEl.textContent = time;
    const msgEl = document.createElement('span');
    msgEl.className = 'log-msg';
    msgEl.textContent = msg;
    entry.append(timeEl, msgEl);
    log.appendChild(entry);
    log.scrollTop = log.scrollHeight;
  }

  function clearConsole() {
    const log = document.getElementById('console-log');
    if (log) log.innerHTML = '';
  }

  // ── Stage Management ───────────────────────────────────────────────────────
  function clearStage(showEmpty = true) {
    const emptyEl = document.getElementById('stage-empty');
    const msg = document.getElementById('stage-message');
    const chartEl = document.getElementById('stage-chart');
    const viz = document.getElementById('stage-visualization');
    if (msg) { msg.classList.add('hidden'); msg.textContent = ''; }
    if (chartEl) chartEl.classList.add('hidden');
    if (viz) { viz.classList.add('hidden'); viz.innerHTML = ''; }
    if (activeChart) { activeChart.destroy(); activeChart = null; }
    if (emptyEl) emptyEl.classList.toggle('hidden', !showEmpty);
  }

  function showMessage(text, type = 'info') {
    // Stage is reserved exclusively for datasets and graphs.
    // All speech, status, and feedback messages route directly to the console.
    log(text, type);
  }

  function showVisualization(html) {
    clearStage(false);
    const viz = document.getElementById('stage-visualization');
    if (!viz) return;
    viz.classList.remove('hidden');
    viz.innerHTML = html;
    NB.switchInspectorTab?.('stage');
  }

  // ── Dataset Preview Table (Modern & Clean) ─────────────────────────────────
  function showDatasetPreview(dataset) {
    if (!dataset || !dataset.data || !dataset.headers) {
      log('⚠️ No dataset loaded yet!', 'warn');
      return;
    }
    const maxRows = Math.min(dataset.data.length, 50);
    const rows = dataset.data.slice(0, maxRows);
    const esc = (s) =>
      String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const formatCell = (v) => {
      if (v === null || v === undefined || (typeof v === 'number' && Number.isNaN(v))) {
        return '<span class="cell-null">—</span>';
      }
      if (typeof v === 'number') {
        return Number.isInteger(v) ? String(v) : v.toFixed(3).replace(/\.?0+$/, '');
      }
      return esc(v);
    };

    let html = `
      <div class="stage-table-wrap">
        <div class="stage-table-header">
          <div class="stage-table-info">
            <span class="stage-table-name">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
              ${esc(dataset.name || 'Dataset')}
            </span>
            <span class="stage-table-badge">${dataset.data.length.toLocaleString()} rows</span>
            <span class="stage-table-badge">${dataset.headers.length} cols</span>
          </div>
        </div>
        <div class="stage-table-scroll">
          <table class="stage-table">
            <thead>
              <tr>
                <th class="stage-col-idx">#</th>
                ${dataset.headers.map((h) => `<th>${esc(h)}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${rows
                .map(
                  (row, idx) => `<tr>
                <td class="stage-col-idx">${idx + 1}</td>
                ${row.map((v) => `<td>${formatCell(v)}</td>`).join('')}
              </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
        ${
          dataset.data.length > maxRows
            ? `<div class="stage-table-footer">Showing first ${maxRows} of ${dataset.data.length.toLocaleString()} rows</div>`
            : ''
        }
      </div>`;
    showVisualization(html);
    log(`📋 Displaying dataset preview: ${dataset.name || 'Dataset'} (${dataset.data.length} rows, ${dataset.headers.length} columns)`, 'info');
  }

  // ── Bar Chart ──────────────────────────────────────────────────────────────
  function showBarChart(labels, values, title, colors) {
    clearStage(false);
    const chartEl = document.getElementById('stage-chart');
    if (!chartEl) return;
    chartEl.classList.remove('hidden');
    if (activeChart) activeChart.destroy();
    NB.switchInspectorTab?.('stage');

    const palette = colors || labels.map((_, i) => {
      const hues = [265, 215, 160, 45, 25, 0, 200];
      return `hsl(${hues[i % hues.length]}, 80%, 65%)`;
    });

    activeChart = new Chart(chartEl, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: title,
          data: values,
          backgroundColor: palette,
          borderColor: palette.map(c => c.replace('65%', '45%')),
          borderWidth: 2,
          borderRadius: 6,
          borderSkipped: false,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          title: { display: !!title, text: title, color: '#F1F5F9', font: { size: 13, family: 'Nunito', weight: '700' } },
          tooltip: { callbacks: { label: ctx => ` ${ctx.raw.toFixed ? ctx.raw.toFixed(2) : ctx.raw}` } }
        },
        scales: {
          x: { ticks: { color: '#94A3B8', font: { family: 'Nunito' } }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { ticks: { color: '#94A3B8', font: { family: 'Nunito' } }, grid: { color: 'rgba(255,255,255,0.08)' }, beginAtZero: true }
        },
        animation: { duration: 800, easing: 'easeOutQuart' }
      }
    });
  }

  // ── Line Chart (Training History) ─────────────────────────────────────────
  function showLineChart(history, title) {
    clearStage(false);
    const chartEl = document.getElementById('stage-chart');
    if (!chartEl) return;
    chartEl.classList.remove('hidden');
    if (activeChart) activeChart.destroy();
    NB.switchInspectorTab?.('stage');

    const epochs = history.loss.map((_, i) => `Round ${i + 1}`);
    const datasets = [
      {
        label: 'Mistakes (loss)',
        data: history.loss,
        borderColor: '#EF4444', backgroundColor: 'rgba(239,68,68,0.1)',
        tension: 0.4, pointRadius: 3, fill: true, yAxisID: 'y',
      }
    ];
    if (history.acc) {
      datasets.push({
        label: 'Practice score',
        data: history.acc,
        borderColor: '#10B981', backgroundColor: 'rgba(16,185,129,0.1)',
        tension: 0.4, pointRadius: 3, fill: true, yAxisID: 'y1',
      });
    }

    activeChart = new Chart(chartEl, {
      type: 'line',
      data: { labels: epochs, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          title: { display: true, text: title || 'Training progress', color: '#F1F5F9', font: { size: 13, family: 'Nunito', weight: '700' } },
          legend: { labels: { color: '#D1D5DB', font: { family: 'Nunito' } } },
        },
        scales: {
          x: { ticks: { color: '#94A3B8', font: { family: 'Nunito', size: 10 } }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: {
            type: 'linear', position: 'left',
            ticks: { color: '#EF4444', font: { family: 'Nunito', size: 10 } },
            grid: { color: 'rgba(255,255,255,0.05)' },
            title: { display: true, text: 'Loss', color: '#EF4444' }
          },
          y1: {
            type: 'linear', position: 'right',
            ticks: { color: '#10B981', font: { family: 'Nunito', size: 10 } },
            grid: { drawOnChartArea: false },
            title: { display: true, text: 'Accuracy', color: '#10B981' },
            min: 0, max: 1
          }
        },
        animation: { duration: 600, easing: 'easeOutQuart' }
      }
    });
  }

  // ── Scatter Plot ───────────────────────────────────────────────────────────
  function showScatterPlot(dataset, xCol, yCol) {
    if (!dataset) { log('⚠️ Load a dataset first!', 'warn'); return; }
    clearStage(false);
    const chartEl = document.getElementById('stage-chart');
    if (!chartEl) return;
    chartEl.classList.remove('hidden');
    if (activeChart) activeChart.destroy();
    NB.switchInspectorTab?.('stage');

    // Group by label (last column)
    const labelCol = dataset.headers.length - 1;
    const uniqueLabels = [...new Set(dataset.data.map(r => r[labelCol]))];
    const colors = ['#8B5CF6', '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#06B6D4'];

    const datasets = uniqueLabels.map((lbl, i) => ({
      label: String(lbl),
      data: dataset.data.filter(r => r[labelCol] === lbl).map(r => ({ x: +r[xCol] || 0, y: +r[yCol] || 0 })),
      backgroundColor: colors[i % colors.length] + 'CC',
      pointRadius: 5,
    }));

    activeChart = new Chart(chartEl, {
      type: 'scatter',
      data: { datasets },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          title: { display: true, text: `${dataset.headers[xCol]} vs ${dataset.headers[yCol]}`, color: '#F1F5F9', font: { size: 13, family: 'Nunito', weight: '700' } },
          legend: { labels: { color: '#D1D5DB', font: { family: 'Nunito' } } },
        },
        scales: {
          x: { title: { display: true, text: dataset.headers[xCol] || `Col ${xCol}`, color: '#94A3B8' }, ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { title: { display: true, text: dataset.headers[yCol] || `Col ${yCol}`, color: '#94A3B8' }, ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
        },
        animation: { duration: 600 }
      }
    });
  }

  // ── Cluster Plot (K-Means) ─────────────────────────────────────────────────
  function showClusterPlot(rows, labels, centroids, xCol, yCol, headers) {
    if (!rows || !rows.length) { log('⚠️ No data to plot!', 'warn'); return; }
    clearStage(false);
    const chartEl = document.getElementById('stage-chart');
    if (!chartEl) return;
    chartEl.classList.remove('hidden');
    if (activeChart) activeChart.destroy();
    NB.switchInspectorTab?.('stage');

    const colors = ['#8B5CF6', '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#06B6D4', '#EC4899', '#84CC16', '#F97316', '#6366F1'];
    const k = centroids.length;
    const xName = headers?.[xCol] || `Col ${xCol}`;
    const yName = headers?.[yCol] || `Col ${yCol}`;

    const datasets = Array.from({ length: k }, (_, ci) => ({
      label: `Cluster ${ci}`,
      data: rows.filter((_, i) => labels[i] === ci).map(r => ({ x: +r[xCol] || 0, y: +r[yCol] || 0 })),
      backgroundColor: colors[ci % colors.length] + 'CC',
      pointRadius: 5,
    }));

    if (centroids.length) {
      datasets.push({
        label: 'Centroids',
        data: centroids.map(c => ({ x: +c[xCol] || 0, y: +c[yCol] || 0 })),
        backgroundColor: '#FFFFFF',
        borderColor: '#FFFFFF',
        borderWidth: 2,
        pointRadius: 9,
        pointStyle: 'star',
      });
    }

    activeChart = new Chart(chartEl, {
      type: 'scatter',
      data: { datasets },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          title: { display: true, text: `K-Means Clusters: ${xName} vs ${yName}`, color: '#F1F5F9', font: { size: 13, family: 'Nunito', weight: '700' } },
          legend: { labels: { color: '#D1D5DB', font: { family: 'Nunito' } } },
        },
        scales: {
          x: { title: { display: true, text: xName, color: '#94A3B8' }, ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { title: { display: true, text: yName, color: '#94A3B8' }, ticks: { color: '#94A3B8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
        },
        animation: { duration: 600 }
      }
    });
  }

  // ── Prediction Result Card ────────────────────────────────────────────────
  function showPredictionCard(label, confidence, allProbs) {
    const confPct = confidence != null ? Math.round(confidence * 100) : null;
    let probsHtml = '';
    if (allProbs) {
      probsHtml = `<div class="pred-probs">
        ${Object.entries(allProbs).map(([cls, prob]) => `
          <div class="prob-row">
            <span class="prob-label">${escHtml(cls)}</span>
            <div class="prob-bar-bg"><div class="prob-bar" style="width:${Math.round(prob*100)}%;background:${String(cls) === String(label) ? '#8B5CF6' : '#475569'}"></div></div>
            <span class="prob-pct">${Math.round(prob*100)}%</span>
          </div>`).join('')}
      </div>`;
    }
    showVisualization(`
      <div class="pred-card">
        <div class="pred-icon">🔮</div>
        <div class="pred-result-label">Prediction</div>
        <div class="pred-result-value">${escHtml(label)}</div>
        ${confPct != null ? `<div class="pred-confidence"><div class="conf-bar-bg"><div class="conf-bar" style="width:${confPct}%"></div></div><span>${confPct}% confident</span></div>` : ''}
        ${probsHtml}
      </div>`);
  }

  // ── Pictures ──────────────────────────────────────────────────────────────
  const escHtml = (v) =>
    String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Paints one row of pixel brightnesses (0 dark … 1 bright) onto a canvas
  function drawPixels(canvas, pixels, w, h) {
    if (!canvas) return;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const v = Math.round(Math.max(0, Math.min(1, +pixels[i] || 0)) * 255);
      img.data[i * 4] = v;
      img.data[i * 4 + 1] = v;
      img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  // "Show the data" for a picture dataset: the pictures themselves, not 257 columns
  function showPictureGrid(dataset, count = 24) {
    const { width: w, height: h } = dataset.image;
    const rows = dataset.data.slice(0, count);
    showVisualization(`
      <div class="pic-wrap">
        <div class="stage-table-header">
          <div class="stage-table-info">
            <span class="stage-table-name">${escHtml(dataset.name || 'Pictures')}</span>
            <span class="stage-table-badge">${dataset.data.length} pictures</span>
            <span class="stage-table-badge">${w}×${h} pixels</span>
          </div>
        </div>
        <div class="pic-grid">
          ${rows.map((r, i) => `
            <figure class="pic-item">
              <canvas class="pic" data-i="${i}"></canvas>
              <figcaption>${escHtml(r[r.length - 1])}</figcaption>
            </figure>`).join('')}
        </div>
        <p class="pic-note">The first ${rows.length} pictures. To the computer, each one is ${w * h} numbers, one per pixel, from 0 (dark) to 1 (bright).</p>
      </div>`);
    document.querySelectorAll('#stage-visualization canvas.pic').forEach((c) => drawPixels(c, rows[+c.dataset.i], w, h));
  }

  // A prediction about one picture: the picture, the guess and the real answer
  function showPicturePrediction(pixels, w, h, guess, truth, probs) {
    const right = truth != null && String(guess) === String(truth);
    const probsHtml = probs ? `<div class="pred-probs">
        ${Object.entries(probs).map(([cls, prob]) => `
          <div class="prob-row">
            <span class="prob-label">${escHtml(cls)}</span>
            <div class="prob-bar-bg"><div class="prob-bar" style="width:${Math.round(prob * 100)}%;background:${String(cls) === String(guess) ? '#8B5CF6' : '#475569'}"></div></div>
            <span class="prob-pct">${Math.round(prob * 100)}%</span>
          </div>`).join('')}
      </div>` : '';
    showVisualization(`
      <div class="pred-card">
        <canvas class="pic pic-big"></canvas>
        <div class="pred-result-label">Prediction</div>
        <div class="pred-result-value">${escHtml(guess)}</div>
        ${truth != null ? `<div class="pic-truth ${right ? 'right' : 'wrong'}">Real answer: ${escHtml(truth)} ${right ? '✓' : '✗'}</div>` : ''}
        ${probsHtml}
      </div>`);
    drawPixels(document.querySelector('#stage-visualization canvas.pic-big'), pixels, w, h);
  }

  // The "say" block: a speech bubble on the Stage
  function showSay(text) {
    showVisualization(`
      <div class="say-card">
        <div class="say-bubble">${escHtml(text)}</div>
        <div class="say-robot" aria-hidden="true">🤖</div>
      </div>`);
  }

  // Test result for a model that guesses a number: how far off, on average
  function showGuessError(modelName, off, column) {
    showVisualization(`
      <div class="accuracy-card">
        <div class="acc-model">${escHtml(modelName)}</div>
        <div class="pred-result-label">Average miss</div>
        <div class="guess-off">±${escHtml(off)}</div>
        <div class="acc-grade">${escHtml(column)}</div>
        <div class="acc-model">Smaller is better</div>
      </div>`);
  }

  // ── Confusion Matrix ──────────────────────────────────────────────────────
  function showConfusionMatrix(matrix, labels) {
    const n = labels.length;
    let html = `<div class="confusion-matrix-wrap"><div class="cm-title">Confusion Matrix</div>
      <table class="cm-table">
        <thead><tr><th>Actual ↓ / Pred →</th>${labels.map(l => `<th>${escHtml(l)}</th>`).join('')}</tr></thead>
        <tbody>
          ${matrix.map((row, i) => `
            <tr><th>${escHtml(labels[i])}</th>${row.map((v, j) => `<td class="${i === j ? 'cm-correct' : 'cm-wrong'}" style="opacity:${0.3 + 0.7 * (v / Math.max(...matrix.flat(), 1))}">${v}</td>`).join('')}</tr>
          `).join('')}
        </tbody>
      </table>
      <div class="cm-legend"><span class="cm-correct-dot">●</span> Correct &nbsp; <span class="cm-wrong-dot">●</span> Incorrect</div>
    </div>`;
    showVisualization(html);
  }

  // ── Sentiment Display ──────────────────────────────────────────────────────
  function showSentimentResult(text, sentiment, score) {
    const icon = sentiment === 'positive' ? '😊' : sentiment === 'negative' ? '😢' : '😐';
    const color = sentiment === 'positive' ? '#10B981' : sentiment === 'negative' ? '#EF4444' : '#F59E0B';
    const pct = Math.round(Math.abs(score) * 100);
    showVisualization(`
      <div class="sentiment-card">
        <div class="sent-icon" style="font-size:3rem">${icon}</div>
        <div class="sent-label" style="color:${color}">${{ positive: 'SOUNDS HAPPY', negative: 'SOUNDS SAD', neutral: 'NEUTRAL' }[sentiment] || sentiment.toUpperCase()}</div>
        <div class="sent-text">"${escHtml(text.length > 60 ? text.slice(0, 60) + '…' : text)}"</div>
        <div class="sent-bar-wrap">
          <div class="sent-bar" style="width:${pct}%;background:${color}"></div>
        </div>
        <div class="sent-score">${sentiment === 'neutral' ? 'No happy or sad words found' : `${pct}% sure`}</div>
      </div>`);
  }

  // ── Word Frequency Chart ───────────────────────────────────────────────────
  function showWordFrequency(freqMap) {
    const sorted = Object.entries(freqMap).sort((a, b) => b[1] - a[1]).slice(0, 12);
    showBarChart(sorted.map(e => e[0]), sorted.map(e => e[1]), 'How often each word shows up');
  }

  // ── Tokenize Display ───────────────────────────────────────────────────────
  function showTokens(tokens) {
    const html = `<div class="token-display">
      <div class="token-title">🔤 ${tokens.length} words (computers call them tokens)</div>
      <div class="token-chips">${tokens.map((t, i) => `<span class="token-chip" style="animation-delay:${i * 60}ms">${escHtml(t)}</span>`).join('')}</div>
    </div>`;
    showVisualization(html);
  }

  // ── Model Summary ──────────────────────────────────────────────────────────
  function showModelSummary(modelName, layers) {
    const rows = layers.map(l =>
      `<tr><td>${l.name}</td><td>${l.type}</td><td>${l.outputShape || '?'}</td><td>${l.params}</td></tr>`
    ).join('');
    const totalParams = layers.reduce((s, l) => s + (l.params || 0), 0);
    showVisualization(`
      <div class="model-summary">
        <div class="summary-title">🧠 ${escHtml(modelName)}: layers</div>
        <table class="summary-table">
          <thead><tr><th>Layer</th><th>Type</th><th>Output Shape</th><th>Parameters</th></tr></thead>
          <tbody>${rows}</tbody>
          <tfoot><tr><td colspan="3" style="text-align:right;font-weight:700">Total Parameters</td><td>${totalParams.toLocaleString()}</td></tr></tfoot>
        </table>
      </div>`);
  }

  // ── Reinforcement Learning Grid Viz ───────────────────────────────────────
  function showRLGrid(gridSize, agentPos, goalPos, walls, path) {
    const size = gridSize || 4;
    let html = `<div class="rl-grid-wrap"><div class="rl-title">Robot world (${size}×${size})</div>
      <div class="rl-grid" style="grid-template-columns:repeat(${size},1fr)">`;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const idx = r * size + c;
        let cls = 'rl-cell';
        let content = '';
        if (walls && walls.includes(idx)) { cls += ' rl-wall'; content = '🧱'; }
        else if (goalPos && goalPos[0] === r && goalPos[1] === c) { cls += ' rl-goal'; content = '🏆'; }
        else if (agentPos && agentPos[0] === r && agentPos[1] === c) { cls += ' rl-agent'; content = '🤖'; }
        else if (path && path.some(p => p[0] === r && p[1] === c)) { cls += ' rl-path'; content = '·'; }
        html += `<div class="${cls}">${content}</div>`;
      }
    }
    html += '</div></div>';
    showVisualization(html);
  }

  // ── Image Display (CORS-safe, data-URL based) ──────────────────────────────
  // Main function: renders any src (data-URL or remote) with error fallback
  function showImageFromDataURL(src, caption) {
    clearStage();
    const viz = document.getElementById('stage-visualization');
    if (!viz) return;
    viz.classList.remove('hidden');
    viz.innerHTML = `
      <div class="image-display">
        <img src="${src}" alt="${caption || 'AI image'}" class="stage-img"
          onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
        <div class="img-error" style="display:none">
          <div style="font-size:3rem">🖼️</div>
          <div style="color:#64748B;font-size:0.8rem;margin-top:8px">Image preview unavailable</div>
        </div>
        ${caption ? `<div class="img-caption">${caption}</div>` : ''}
      </div>`;
  }

  // For URLs from the internet — tries to load, shows friendly fallback on error
  function showImageWithFallback(src, fallbackEmoji, caption) {
    clearStage();
    const viz = document.getElementById('stage-visualization');
    if (!viz) return;
    viz.classList.remove('hidden');
    const emoji = fallbackEmoji || '🖼️';
    viz.innerHTML = `
      <div class="image-display">
        <img src="${src}" alt="${caption || 'AI image'}" class="stage-img"
          crossorigin="anonymous"
          onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
        <div class="img-error" style="display:none">
          <div style="font-size:3rem">${emoji}</div>
          <div style="color:#94A3B8;font-size:0.78rem;margin-top:6px">Could not load image from URL</div>
          <div style="color:#64748B;font-size:0.7rem;margin-top:4px">Try a different URL or use a sample image</div>
        </div>
        ${caption ? `<div class="img-caption">${caption}</div>` : ''}
      </div>`;
  }

  // Applies a CSS filter to a data-URL image (always works since it's already loaded)
  function showFilteredImage(src, filterName, cssFilter, label) {
    clearStage();
    const viz = document.getElementById('stage-visualization');
    if (!viz) return;
    viz.classList.remove('hidden');
    viz.innerHTML = `
      <div class="image-display">
        <div class="filter-badge">${filterName}</div>
        <img src="${src}" alt="Filtered image" class="stage-img" style="filter:${cssFilter}">
        <div class="img-caption">Filter applied: <strong>${filterName}</strong>${label ? ' · ' + label : ''}</div>
      </div>`;
  }

  // Detection overlay drawn on canvas (no CORS issues with data-URLs)
  // Draws the photo with a labeled box around each object the AI found.
  // Boxes come in the photo's own pixel size, so the canvas matches it.
  function showDetectionOverlay(src, detections) {
    clearStage(false);
    const viz = document.getElementById('stage-visualization');
    if (!viz) return;
    viz.classList.remove('hidden');
    NB.switchInspectorTab?.('stage');
    viz.innerHTML = `
      <div class="image-display detection-wrap">
        <canvas class="detection-canvas"></canvas>
        <div class="img-caption">${detections.length ? `Found ${detections.length} ${detections.length === 1 ? 'thing' : 'things'}` : 'Nothing it knows'}</div>
      </div>`;
    const canvas = viz.querySelector('canvas');
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const c = canvas.getContext('2d');
      c.drawImage(img, 0, 0);
      const palette = ['#8B5CF6', '#F59E0B', '#10B981', '#EF4444', '#06B6D4', '#EC4899'];
      const scale = Math.max(1, img.naturalWidth / 330);
      detections.forEach((d, n) => {
        const [x, y, w, h] = d.bbox;
        const color = palette[n % palette.length];
        c.strokeStyle = color;
        c.lineWidth = 3 * scale;
        c.strokeRect(x, y, w, h);
        const text = `${d.class} ${Math.round(d.score * 100)}%`;
        c.font = `bold ${13 * scale}px Inter, sans-serif`;
        const tw = c.measureText(text).width;
        const ty = Math.max(0, y - 20 * scale);
        c.fillStyle = color;
        c.fillRect(x - 1, ty, tw + 10 * scale, 20 * scale);
        c.fillStyle = 'white';
        c.fillText(text, x + 4 * scale, ty + 15 * scale);
      });
    };
    img.src = src;
  }

  // MobileNet's answer: the photo on top, then its best guesses
  function showPhotoPrediction(src, guess, confidence, probs) {
    const rows = Object.entries(probs || {}).map(([cls, p]) => `
      <div class="prob-row">
        <span class="prob-label">${escHtml(cls)}</span>
        <div class="prob-bar-bg"><div class="prob-bar" style="width:${Math.round(p * 100)}%;background:${cls === guess ? '#8B5CF6' : '#475569'}"></div></div>
        <span class="prob-pct">${Math.round(p * 100)}%</span>
      </div>`).join('');
    showVisualization(`
      <div class="pred-card">
        <img class="photo-guess" src="${escHtml(src)}" alt="The picture the AI looked at">
        <div class="pred-result-label">MobileNet thinks it's a</div>
        <div class="pred-result-value">${escHtml(guess)}</div>
        <div class="pred-confidence"><div class="conf-bar-bg"><div class="conf-bar" style="width:${Math.round(confidence * 100)}%"></div></div><span>${Math.round(confidence * 100)}% sure</span></div>
        ${rows ? `<div class="pred-probs">${rows}</div>` : ''}
      </div>`);
  }

  // ── Class Distribution Chart ───────────────────────────────────────────────
  function showClassDistribution(dataset) {
    if (!dataset) { showMessage('⚠️ Load a dataset first!'); return; }
    const labelCol = dataset.data[0].length - 1;
    const counts = {};
    dataset.data.forEach(row => {
      const lbl = String(row[labelCol]);
      counts[lbl] = (counts[lbl] || 0) + 1;
    });
    showBarChart(Object.keys(counts), Object.values(counts), 'How many of each kind');
  }

  // ── Accuracy Display ───────────────────────────────────────────────────────
  function showAccuracyResult(modelName, accuracy) {
    const pct = Math.round(accuracy * 100);
    const color = pct >= 90 ? '#10B981' : pct >= 70 ? '#F59E0B' : '#EF4444';
    const grade = pct >= 90 ? 'Excellent! 🏆' : pct >= 75 ? 'Good Job! 👍' : pct >= 50 ? 'Keep Training! 💪' : 'Needs Work 🔧';
    showVisualization(`
      <div class="accuracy-card">
        <div class="acc-model">${escHtml(modelName)}</div>
        <div class="acc-ring-wrap">
          <svg viewBox="0 0 100 100" class="acc-ring">
            <circle cx="50" cy="50" r="42" fill="none" stroke="#1F2937" stroke-width="10"/>
            <circle cx="50" cy="50" r="42" fill="none" stroke="${color}" stroke-width="10"
              transform="rotate(-90 50 50)"
              stroke-dasharray="${pct * 2.639} ${(100 - pct) * 2.639}"
              stroke-linecap="round"
              style="transition:stroke-dasharray 1s ease;"/>
            <text x="50" y="48" text-anchor="middle" fill="${color}" font-size="22" font-weight="bold" >${pct}%</text>
            <text x="50" y="62" text-anchor="middle" fill="#9CA3AF" font-size="9" >test score</text>
          </svg>
        </div>
        <div class="acc-grade" style="color:${color}">${grade}</div>
      </div>`);
  }

  // ── Regression Line Chart ──────────────────────────────────────────────────
  function showRegressionLine(points, line, xName, yName, modelName) {
    clearStage(false);
    NB.switchInspectorTab?.('stage');
    const pts = points.map((p) => ({ x: +p.x, y: +p.y }));
    let ln = line.map((p) => ({ x: +p.x, y: +p.y }));
    ln = ln.sort((a, b) => a.x - b.x);

    // compute axis ranges with padding
    const allX = pts.map((p) => p.x).concat(ln.map((p) => p.x));
    const allY = pts.map((p) => p.y).concat(ln.map((p) => p.y));
    let xMin = Math.min(...allX),
      xMax = Math.max(...allX);
    let yMin = Math.min(...allY),
      yMax = Math.max(...allY);

    // handle errors in the dataset
    if (!isFinite(xMin) || !isFinite(xMax)) {
      xMin = 0;
      xMax = 1;
    }
    if (!isFinite(yMin) || !isFinite(yMax)) {
      yMin = 0;
      yMax = 1;
    }

    const chartEl = document.getElementById('stage-chart');
    if (!chartEl) return;
    chartEl.classList.remove('hidden');
    if (activeChart) activeChart.destroy();
    console.log(xMin)
    console.log(xMax)
    activeChart = new Chart(chartEl, {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Data points',
            data: pts,
            backgroundColor: 'rgba(59,130,246,0.65)',
            borderColor: '#3B82F6',
            borderWidth: 1,
            pointRadius: 5,
            order: 2,
          },
          {
            label: 'Regression line',
            data: line,
            type: 'line',
            borderColor: '#F59E0B',
            backgroundColor: 'rgba(245,158,11,0.08)',
            borderWidth: 3,
            pointRadius: 0,
            tension: 0,
            fill: false,
            order: 1,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          title: {
            display: true,
            text: `${modelName}: ${xName} vs ${yName}`,
            color: '#F1F5F9',
            font: { size: 13, family: 'Nunito', weight: '700' },
          },
          legend: { labels: { color: '#D1D5DB', font: { family: 'Nunito' } } },
        },
        scales: {
          x: {
            type: 'linear',
            title: { display: true, text: xName, color: '#94A3B8' },
            ticks: { color: '#94A3B8' },
            grid: { color: 'rgba(255,255,255,0.05)' },
            
          },
          y: {
            title: { display: true, text: yName, color: '#94A3B8' },
            ticks: { color: '#94A3B8' },
            grid: { color: 'rgba(255,255,255,0.08)' },
            
          },
        },
        animation: { duration: 700 },
      },
    });
  }

  // ── ROC Curve ──────────────────────────────────────────────────────────────
  function showROCCurve(fpr, tpr, auc, modelName, posClass, negClass, isMulticlass) {
    clearStage(false);
    const chartEl = document.getElementById('stage-chart');
    if (!chartEl) return;
    chartEl.classList.remove('hidden');
    if (activeChart) activeChart.destroy();
    NB.switchInspectorTab?.('stage');

    const aucPct = Math.round(auc * 100);
    const rocPoints = fpr.map((x, i) => ({ x, y: tpr[i] }));
    const diagPoints = [{ x: 0, y: 0 }, { x: 1, y: 1 }];
    const classNote = isMulticlass ? ` ("${posClass}" vs rest)` : '';

    activeChart = new Chart(chartEl, {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Random guess',
            data: diagPoints,
            type: 'line',
            borderColor: 'rgba(148,163,184,0.4)',
            borderDash: [6, 4],
            borderWidth: 2,
            pointRadius: 0,
            fill: false,
          },
          {
            label: `ROC curve`,
            data: rocPoints,
            type: 'line',
            borderColor: '#8B5CF6',
            backgroundColor: 'rgba(139,92,246,0.12)',
            borderWidth: 3,
            pointRadius: 0,
            tension: 0.1,
            fill: true,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          title: {
            display: true,
            text: `ROC curve for ${modelName}${classNote}  ·  AUC ${aucPct}%  ·  +${posClass} / −${negClass}`,
            color: '#F1F5F9',
            font: { size: 12, family: 'Nunito', weight: '700' },
          },
          legend: { labels: { color: '#D1D5DB', font: { family: 'Nunito', size: 11 } } },
        },
        scales: {
          x: {
            type: 'linear',
            min: 0, max: 1,
            title: { display: true, text: 'False Positive Rate', color: '#94A3B8' },
            ticks: { color: '#94A3B8' },
            grid: { color: 'rgba(255,255,255,0.05)' },
            
          },
          y: {
            min: 0, max: 1,
            title: { display: true, text: 'True Positive Rate', color: '#94A3B8' },
            ticks: { color: '#94A3B8' },
            grid: { color: 'rgba(255,255,255,0.08)' },
          },
        },
        animation: { duration: 800 },
      },
    });
  }

  // ── Correlation Heatmap ────────────────────────────────────────────────────
  function corrHeatColor(r) {
    const abs = Math.abs(r);
    if (r >= 0) return `rgba(16,185,129,${0.15 + abs * 0.85})`;
    return `rgba(239,68,68,${0.15 + abs * 0.85})`;
  }

  function showCorrelationHeatmap(headers, matrix) {
    const n = headers.length;
    let html = `
      <div class="corr-heatmap-wrap">
        <div class="corr-heatmap-title">🔥 Correlation Heatmap</div>
        <div class="corr-heatmap-sub">Pearson correlation (−1 to +1) between numeric columns</div>
        <table class="corr-heatmap-table">
          <thead><tr><th></th>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>
          <tbody>
            ${matrix.map((row, i) => `
              <tr>
                <th>${headers[i]}</th>
                ${row.map((r, j) => {
                  const val = Math.round(r * 100) / 100;
                  const textColor = Math.abs(r) > 0.5 ? '#fff' : 'var(--text-2)';
                  return `<td style="background:${corrHeatColor(r)};color:${textColor}" title="${headers[i]} × ${headers[j]}">${val.toFixed(2)}</td>`;
                }).join('')}
              </tr>`).join('')}
          </tbody>
        </table>
        <div class="corr-heatmap-legend">
          <span class="corr-neg">■ Negative</span>
          <span class="corr-zero">■ None</span>
          <span class="corr-pos">■ Positive</span>
        </div>
      </div>`;
    showVisualization(html);
  }

  return {
    log, clearConsole, problems: () => problems,
    clearStage, showMessage, showVisualization,
    showDatasetPreview, showBarChart, showLineChart,
    showPictureGrid, showPicturePrediction, showGuessError, showPhotoPrediction, showSay,
    showScatterPlot, showPredictionCard, showConfusionMatrix,
    showSentimentResult, showWordFrequency, showTokens,
    showModelSummary, showRLGrid,
    // Vision display — CORS-safe
    showImage: showImageFromDataURL,  // keep old name working
    showImageFromDataURL,
    showImageWithFallback,
    showFilteredImage,
    showDetectionOverlay,
    showImageWithDetections: showDetectionOverlay,  // legacy alias
    showClassDistribution, showAccuracyResult, showClusterPlot,
    showRegressionLine, showROCCurve, showCorrelationHeatmap,
  };
})();
