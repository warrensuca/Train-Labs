"use strict";
// ============================================================================
// Train Labs — Block Executor
// Interprets block stacks and runs real ML (KNN, Logistic Regression, K-Means, TF.js Neural Networks)
// Built-in datasets, NLP utilities, RL simulation
// ============================================================================

window.NB = window.NB || {};

NB.EXECUTOR = (() => {
  // ── Shapes pictures ────────────────────────────────────────────────────────
  // 300 small black-and-white pictures (16×16 pixels) of circles, squares and
  // triangles, each a different size and in a different spot. Every row is
  // 256 pixel brightnesses from 0 (dark) to 1 (bright), then the shape's name.
  // A fixed seed means every student gets the same pictures.
  function seededRandom(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeShapesDataset(count = 300, size = 16) {
    const rand = seededRandom(20261022);
    const kinds = ["circle", "square", "triangle"];
    const inside = {
      circle: (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r,
      square: (x, y, cx, cy, r) => Math.abs(x - cx) <= r * 0.85 && Math.abs(y - cy) <= r * 0.85,
      triangle: (x, y, cx, cy, r) => {
        // Points up: top corner, then the two bottom corners
        const top = cy - r, bottom = cy + r * 0.8;
        if (y < top || y > bottom) return false;
        const halfWidth = (r * (y - top)) / (bottom - top);
        return Math.abs(x - cx) <= halfWidth;
      },
    };
    const data = [];
    for (let n = 0; n < count; n++) {
      const kind = kinds[n % kinds.length];
      const r = 3.5 + rand() * 3;
      const cx = r + 0.5 + rand() * (size - 2 * r - 1);
      const cy = r + 0.5 + rand() * (size - 2 * r - 1);
      const brightness = 0.75 + rand() * 0.25;
      const row = [];
      for (let py = 0; py < size; py++) {
        for (let px = 0; px < size; px++) {
          // Look at 4×4 spots inside each pixel so edges come out smooth
          let hits = 0;
          for (let sy = 0; sy < 4; sy++) {
            for (let sx = 0; sx < 4; sx++) {
              if (inside[kind](px + (sx + 0.5) / 4, py + (sy + 0.5) / 4, cx, cy, r)) hits++;
            }
          }
          const noise = (rand() - 0.5) * 0.12;
          row.push(Math.round(Math.min(1, Math.max(0, (hits / 16) * brightness + noise)) * 100) / 100);
        }
      }
      row.push(kind);
      data.push(row);
    }
    return {
      name: "Shapes (pictures)",
      headers: [...Array.from({ length: size * size }, (_, i) => `pixel_${i + 1}`), "shape"],
      data,
      image: { width: size, height: size },
    };
  }

  // ── Built-in Datasets ──────────────────────────────────────────────────────
  const DATASETS = {
    "Iris Flowers": {
      name: "Iris Flowers",
      headers: [
        "sepal_length",
        "sepal_width",
        "petal_length",
        "petal_width",
        "species",
      ],
      data: [
        [5.1, 3.5, 1.4, 0.2, "setosa"],
        [4.9, 3.0, 1.4, 0.2, "setosa"],
        [4.7, 3.2, 1.3, 0.2, "setosa"],
        [4.6, 3.1, 1.5, 0.2, "setosa"],
        [5.0, 3.6, 1.4, 0.2, "setosa"],
        [5.4, 3.9, 1.7, 0.4, "setosa"],
        [4.6, 3.4, 1.4, 0.3, "setosa"],
        [5.0, 3.4, 1.5, 0.2, "setosa"],
        [4.4, 2.9, 1.4, 0.2, "setosa"],
        [4.9, 3.1, 1.5, 0.1, "setosa"],
        [5.4, 3.7, 1.5, 0.2, "setosa"],
        [4.8, 3.4, 1.6, 0.2, "setosa"],
        [4.8, 3.0, 1.4, 0.1, "setosa"],
        [4.3, 3.0, 1.1, 0.1, "setosa"],
        [5.8, 4.0, 1.2, 0.2, "setosa"],
        [5.7, 4.4, 1.5, 0.4, "setosa"],
        [5.4, 3.9, 1.3, 0.4, "setosa"],
        [5.1, 3.5, 1.4, 0.3, "setosa"],
        [5.7, 3.8, 1.7, 0.3, "setosa"],
        [5.1, 3.8, 1.5, 0.3, "setosa"],
        [5.4, 3.4, 1.7, 0.2, "setosa"],
        [5.1, 3.7, 1.5, 0.4, "setosa"],
        [4.6, 3.6, 1.0, 0.2, "setosa"],
        [5.1, 3.3, 1.7, 0.5, "setosa"],
        [4.8, 3.4, 1.9, 0.2, "setosa"],
        [5.0, 3.0, 1.6, 0.2, "setosa"],
        [5.0, 3.4, 1.6, 0.4, "setosa"],
        [5.2, 3.5, 1.5, 0.2, "setosa"],
        [5.2, 3.4, 1.4, 0.2, "setosa"],
        [4.7, 3.2, 1.6, 0.2, "setosa"],
        [4.8, 3.1, 1.6, 0.2, "setosa"],
        [5.4, 3.4, 1.5, 0.4, "setosa"],
        [5.2, 4.1, 1.5, 0.1, "setosa"],
        [5.5, 4.2, 1.4, 0.2, "setosa"],
        [4.9, 3.1, 1.5, 0.2, "setosa"],
        [5.0, 3.2, 1.2, 0.2, "setosa"],
        [5.5, 3.5, 1.3, 0.2, "setosa"],
        [4.9, 3.6, 1.4, 0.1, "setosa"],
        [4.4, 3.0, 1.3, 0.2, "setosa"],
        [5.1, 3.4, 1.5, 0.2, "setosa"],
        [5.0, 3.5, 1.3, 0.3, "setosa"],
        [4.5, 2.3, 1.3, 0.3, "setosa"],
        [4.4, 3.2, 1.3, 0.2, "setosa"],
        [5.0, 3.5, 1.6, 0.6, "setosa"],
        [5.1, 3.8, 1.9, 0.4, "setosa"],
        [4.8, 3.0, 1.4, 0.3, "setosa"],
        [5.1, 3.8, 1.6, 0.2, "setosa"],
        [4.6, 3.2, 1.4, 0.2, "setosa"],
        [5.3, 3.7, 1.5, 0.2, "setosa"],
        [5.0, 3.3, 1.4, 0.2, "setosa"],
        [7.0, 3.2, 4.7, 1.4, "versicolor"],
        [6.4, 3.2, 4.5, 1.5, "versicolor"],
        [6.9, 3.1, 4.9, 1.5, "versicolor"],
        [5.5, 2.3, 4.0, 1.3, "versicolor"],
        [6.5, 2.8, 4.6, 1.5, "versicolor"],
        [5.7, 2.8, 4.5, 1.3, "versicolor"],
        [6.3, 3.3, 4.7, 1.6, "versicolor"],
        [4.9, 2.4, 3.3, 1.0, "versicolor"],
        [6.6, 2.9, 4.6, 1.3, "versicolor"],
        [5.2, 2.7, 3.9, 1.4, "versicolor"],
        [5.0, 2.0, 3.5, 1.0, "versicolor"],
        [5.9, 3.0, 4.2, 1.5, "versicolor"],
        [6.0, 2.2, 4.0, 1.0, "versicolor"],
        [6.1, 2.9, 4.7, 1.4, "versicolor"],
        [5.6, 2.9, 3.6, 1.3, "versicolor"],
        [6.7, 3.1, 4.4, 1.4, "versicolor"],
        [5.6, 3.0, 4.5, 1.5, "versicolor"],
        [5.8, 2.7, 4.1, 1.0, "versicolor"],
        [6.2, 2.2, 4.5, 1.5, "versicolor"],
        [5.6, 2.5, 3.9, 1.1, "versicolor"],
        [5.9, 3.2, 4.8, 1.8, "versicolor"],
        [6.1, 2.8, 4.0, 1.3, "versicolor"],
        [6.3, 2.5, 4.9, 1.5, "versicolor"],
        [6.1, 2.8, 4.7, 1.2, "versicolor"],
        [6.4, 2.9, 4.3, 1.3, "versicolor"],
        [6.6, 3.0, 4.4, 1.4, "versicolor"],
        [6.8, 2.8, 4.8, 1.4, "versicolor"],
        [6.7, 3.0, 5.0, 1.7, "versicolor"],
        [6.0, 2.9, 4.5, 1.5, "versicolor"],
        [5.7, 2.6, 3.5, 1.0, "versicolor"],
        [5.5, 2.4, 3.8, 1.1, "versicolor"],
        [5.5, 2.4, 3.7, 1.0, "versicolor"],
        [5.8, 2.7, 3.9, 1.2, "versicolor"],
        [6.0, 2.7, 5.1, 1.6, "versicolor"],
        [5.4, 3.0, 4.5, 1.5, "versicolor"],
        [6.0, 3.4, 4.5, 1.6, "versicolor"],
        [6.7, 3.1, 4.7, 1.5, "versicolor"],
        [6.3, 2.3, 4.4, 1.3, "versicolor"],
        [5.6, 3.0, 4.1, 1.3, "versicolor"],
        [5.5, 2.5, 4.0, 1.3, "versicolor"],
        [5.5, 2.6, 4.4, 1.2, "versicolor"],
        [6.1, 3.0, 4.6, 1.4, "versicolor"],
        [5.8, 2.6, 4.0, 1.2, "versicolor"],
        [5.0, 2.3, 3.3, 1.0, "versicolor"],
        [5.6, 2.7, 4.2, 1.3, "versicolor"],
        [5.7, 3.0, 4.2, 1.2, "versicolor"],
        [5.7, 2.9, 4.2, 1.3, "versicolor"],
        [6.2, 2.9, 4.3, 1.3, "versicolor"],
        [5.1, 2.5, 3.0, 1.1, "versicolor"],
        [5.7, 2.8, 4.1, 1.3, "versicolor"],
        [6.3, 3.3, 6.0, 2.5, "virginica"],
        [5.8, 2.7, 5.1, 1.9, "virginica"],
        [7.1, 3.0, 5.9, 2.1, "virginica"],
        [6.3, 2.9, 5.6, 1.8, "virginica"],
        [6.5, 3.0, 5.8, 2.2, "virginica"],
        [7.6, 3.0, 6.6, 2.1, "virginica"],
        [4.9, 2.5, 4.5, 1.7, "virginica"],
        [7.3, 2.9, 6.3, 1.8, "virginica"],
        [6.7, 2.5, 5.8, 1.8, "virginica"],
        [7.2, 3.6, 6.1, 2.5, "virginica"],
        [6.5, 3.2, 5.1, 2.0, "virginica"],
        [6.4, 2.7, 5.3, 1.9, "virginica"],
        [6.8, 3.0, 5.5, 2.1, "virginica"],
        [5.7, 2.5, 5.0, 2.0, "virginica"],
        [5.8, 2.8, 5.1, 2.4, "virginica"],
        [6.4, 3.2, 5.3, 2.3, "virginica"],
        [6.5, 3.0, 5.5, 1.8, "virginica"],
        [7.7, 3.8, 6.7, 2.2, "virginica"],
        [7.7, 2.6, 6.9, 2.3, "virginica"],
        [6.0, 2.2, 5.0, 1.5, "virginica"],
        [6.9, 3.2, 5.7, 2.3, "virginica"],
        [5.6, 2.8, 4.9, 2.0, "virginica"],
        [7.7, 2.8, 6.7, 2.0, "virginica"],
        [6.3, 2.7, 4.9, 1.8, "virginica"],
        [6.7, 3.3, 5.7, 2.1, "virginica"],
        [7.2, 3.2, 6.0, 1.8, "virginica"],
        [6.2, 2.8, 4.8, 1.8, "virginica"],
        [6.1, 3.0, 4.9, 1.8, "virginica"],
        [6.4, 2.8, 5.6, 2.1, "virginica"],
        [7.2, 3.0, 5.8, 1.6, "virginica"],
        [7.4, 2.8, 6.1, 1.9, "virginica"],
        [7.9, 3.8, 6.4, 2.0, "virginica"],
        [6.4, 2.8, 5.6, 2.2, "virginica"],
        [6.3, 2.8, 5.1, 1.5, "virginica"],
        [6.1, 2.6, 5.6, 1.4, "virginica"],
        [7.7, 3.0, 6.1, 2.3, "virginica"],
        [6.3, 3.4, 5.6, 2.4, "virginica"],
        [6.4, 3.1, 5.5, 1.8, "virginica"],
        [6.0, 3.0, 4.8, 1.8, "virginica"],
        [6.9, 3.1, 5.4, 2.1, "virginica"],
        [6.7, 3.1, 5.6, 2.4, "virginica"],
        [6.9, 3.1, 5.1, 2.3, "virginica"],
        [5.8, 2.7, 5.1, 1.9, "virginica"],
        [6.8, 3.2, 5.9, 2.3, "virginica"],
        [6.7, 3.3, 5.7, 2.5, "virginica"],
        [6.7, 3.0, 5.2, 2.3, "virginica"],
        [6.3, 2.5, 5.0, 1.9, "virginica"],
        [6.5, 3.0, 5.2, 2.0, "virginica"],
        [6.2, 3.4, 5.4, 2.3, "virginica"],
        [5.9, 3.0, 5.1, 1.8, "virginica"],
      ],
    },
    // Real Titanic passengers: the first 400 people with a recorded age in
    // the train.csv of Kaggle's "Titanic - Machine Learning from Disaster"
    // (passengers 1 to 502, skipping the 102 with no age). Fares are in
    // pounds, rounded to one decimal, and so are babies' ages.
    "Titanic Survival": {
      name: "Titanic Survival",
      headers: ["pclass", "age", "fare", "sex_male", "survived"],
      data: [
        [3, 22, 7.3, 1, 0],
        [1, 38, 71.3, 0, 1],
        [3, 26, 7.9, 0, 1],
        [1, 35, 53.1, 0, 1],
        [3, 35, 8.1, 1, 0],
        [1, 54, 51.9, 1, 0],
        [3, 2, 21.1, 1, 0],
        [3, 27, 11.1, 0, 1],
        [2, 14, 30.1, 0, 1],
        [3, 4, 16.7, 0, 1],
        [1, 58, 26.6, 0, 1],
        [3, 20, 8.1, 1, 0],
        [3, 39, 31.3, 1, 0],
        [3, 14, 7.9, 0, 0],
        [2, 55, 16.0, 0, 1],
        [3, 2, 29.1, 1, 0],
        [3, 31, 18.0, 0, 0],
        [2, 35, 26.0, 1, 0],
        [2, 34, 13.0, 1, 1],
        [3, 15, 8.0, 0, 1],
        [1, 28, 35.5, 1, 1],
        [3, 8, 21.1, 0, 0],
        [3, 38, 31.4, 0, 1],
        [1, 19, 263.0, 1, 0],
        [1, 40, 27.7, 1, 0],
        [2, 66, 10.5, 1, 0],
        [1, 28, 82.2, 1, 0],
        [1, 42, 52.0, 1, 0],
        [3, 21, 8.1, 1, 0],
        [3, 18, 18.0, 0, 0],
        [3, 14, 11.2, 0, 1],
        [3, 40, 9.5, 0, 0],
        [2, 27, 21.0, 0, 0],
        [2, 3, 41.6, 0, 1],
        [3, 19, 7.9, 0, 1],
        [3, 18, 17.8, 0, 0],
        [3, 7, 39.7, 1, 0],
        [3, 21, 7.8, 1, 0],
        [1, 49, 76.7, 0, 1],
        [2, 29, 26.0, 0, 1],
        [1, 65, 62.0, 1, 0],
        [2, 21, 10.5, 0, 1],
        [3, 28.5, 7.2, 1, 0],
        [2, 5, 27.8, 0, 1],
        [3, 11, 46.9, 1, 0],
        [3, 22, 7.2, 1, 0],
        [1, 38, 80.0, 0, 1],
        [1, 45, 83.5, 1, 0],
        [3, 4, 27.9, 1, 0],
        [2, 29, 10.5, 0, 1],
        [3, 19, 8.2, 1, 0],
        [3, 17, 7.9, 0, 1],
        [3, 26, 8.7, 1, 0],
        [2, 32, 10.5, 1, 0],
        [3, 16, 46.9, 0, 0],
        [2, 21, 73.5, 1, 0],
        [3, 26, 14.5, 1, 0],
        [3, 32, 56.5, 1, 1],
        [3, 25, 7.7, 1, 0],
        [2, 0.8, 29.0, 1, 1],
        [3, 30, 12.5, 0, 1],
        [3, 22, 9.0, 1, 0],
        [3, 29, 9.5, 1, 1],
        [1, 28, 47.1, 1, 0],
        [2, 17, 10.5, 0, 1],
        [3, 33, 15.9, 0, 1],
        [3, 16, 34.4, 1, 0],
        [1, 23, 263.0, 0, 1],
        [3, 24, 8.1, 1, 0],
        [3, 29, 8.1, 1, 0],
        [3, 20, 7.9, 1, 0],
        [1, 46, 61.2, 1, 0],
        [3, 26, 20.6, 1, 0],
        [3, 59, 7.3, 1, 0],
        [1, 71, 34.7, 1, 0],
        [1, 23, 63.4, 1, 1],
        [2, 34, 23.0, 0, 1],
        [2, 34, 26.0, 1, 0],
        [3, 28, 7.9, 0, 0],
        [1, 21, 77.3, 1, 0],
        [3, 33, 8.7, 1, 0],
        [3, 37, 7.9, 1, 0],
        [3, 28, 7.9, 1, 0],
        [3, 21, 7.7, 0, 1],
        [3, 38, 7.9, 1, 0],
        [1, 47, 52.0, 1, 0],
        [3, 14.5, 14.5, 0, 0],
        [3, 22, 8.1, 1, 0],
        [3, 20, 9.8, 0, 0],
        [3, 17, 14.5, 0, 0],
        [3, 21, 7.9, 1, 0],
        [3, 70.5, 7.8, 1, 0],
        [2, 29, 21.0, 1, 0],
        [1, 24, 247.5, 1, 0],
        [3, 2, 31.3, 0, 0],
        [2, 21, 73.5, 1, 0],
        [2, 32.5, 30.1, 1, 0],
        [2, 32.5, 13.0, 0, 1],
        [1, 54, 77.3, 1, 0],
        [3, 12, 11.2, 1, 1],
        [3, 24, 7.1, 1, 1],
        [3, 45, 7.0, 1, 0],
        [3, 33, 7.9, 1, 0],
        [3, 20, 7.1, 1, 0],
        [3, 47, 14.5, 0, 0],
        [2, 29, 26.0, 0, 1],
        [2, 25, 13.0, 1, 0],
        [2, 23, 15.0, 1, 0],
        [1, 19, 26.3, 0, 1],
        [1, 37, 53.1, 1, 0],
        [3, 16, 9.2, 1, 0],
        [1, 24, 79.2, 1, 0],
        [3, 22, 7.8, 0, 1],
        [3, 24, 15.9, 0, 1],
        [3, 19, 6.8, 1, 0],
        [2, 18, 11.5, 1, 0],
        [2, 19, 36.8, 1, 0],
        [3, 27, 7.8, 1, 1],
        [3, 9, 34.4, 0, 0],
        [2, 36.5, 26.0, 1, 0],
        [2, 42, 13.0, 1, 0],
        [2, 51, 12.5, 1, 0],
        [1, 22, 66.6, 0, 1],
        [3, 55.5, 8.1, 1, 0],
        [3, 40.5, 14.5, 1, 0],
        [1, 51, 61.4, 1, 0],
        [3, 16, 7.7, 0, 1],
        [3, 30, 8.1, 1, 0],
        [3, 44, 16.1, 1, 0],
        [2, 40, 15.8, 0, 1],
        [3, 26, 7.8, 1, 0],
        [3, 17, 8.7, 1, 0],
        [3, 1, 39.7, 1, 0],
        [3, 9, 20.5, 1, 1],
        [3, 45, 27.9, 0, 0],
        [3, 28, 56.5, 1, 0],
        [1, 61, 33.5, 1, 0],
        [3, 4, 29.1, 1, 0],
        [3, 1, 11.1, 0, 1],
        [3, 21, 7.9, 1, 0],
        [1, 56, 30.7, 1, 0],
        [3, 18, 7.9, 1, 0],
        [1, 50, 28.7, 0, 0],
        [2, 30, 13.0, 1, 0],
        [3, 36, 0.0, 1, 0],
        [3, 9, 31.4, 1, 0],
        [2, 1, 39.0, 1, 1],
        [3, 4, 22.0, 0, 1],
        [1, 45, 26.6, 1, 1],
        [3, 40, 15.5, 1, 0],
        [3, 36, 7.9, 1, 0],
        [2, 32, 13.0, 0, 1],
        [2, 19, 13.0, 1, 0],
        [3, 19, 7.9, 0, 1],
        [2, 3, 26.0, 1, 1],
        [1, 44, 27.7, 0, 1],
        [1, 58, 146.5, 0, 1],
        [3, 42, 8.4, 1, 0],
        [2, 24, 13.0, 0, 0],
        [3, 28, 9.5, 1, 0],
        [3, 34, 6.5, 1, 0],
        [3, 45.5, 7.2, 1, 0],
        [3, 18, 8.1, 1, 1],
        [3, 2, 10.5, 0, 0],
        [3, 32, 15.9, 1, 0],
        [3, 26, 18.8, 1, 1],
        [3, 16, 7.8, 0, 1],
        [1, 40, 31.0, 1, 1],
        [3, 24, 7.1, 1, 0],
        [2, 35, 21.0, 0, 1],
        [3, 22, 7.3, 1, 0],
        [2, 30, 13.0, 1, 0],
        [1, 31, 113.3, 0, 1],
        [3, 27, 7.9, 0, 1],
        [2, 42, 27.0, 1, 0],
        [1, 32, 76.3, 0, 1],
        [2, 30, 10.5, 1, 0],
        [3, 16, 8.1, 1, 1],
        [2, 27, 13.0, 1, 0],
        [3, 51, 8.1, 1, 0],
        [1, 38, 90.0, 1, 1],
        [3, 22, 9.4, 1, 0],
        [2, 19, 10.5, 1, 1],
        [3, 20.5, 7.3, 1, 0],
        [2, 18, 13.0, 1, 0],
        [1, 35, 83.5, 0, 1],
        [3, 29, 7.8, 1, 0],
        [2, 59, 13.5, 1, 0],
        [3, 5, 31.4, 0, 1],
        [2, 24, 10.5, 1, 0],
        [2, 44, 26.0, 1, 0],
        [2, 8, 26.3, 0, 1],
        [2, 19, 10.5, 1, 0],
        [2, 33, 12.3, 1, 0],
        [2, 29, 10.5, 1, 0],
        [3, 22, 7.1, 1, 0],
        [3, 30, 7.2, 1, 0],
        [1, 44, 90.0, 1, 0],
        [3, 25, 7.8, 0, 0],
        [2, 24, 14.5, 0, 1],
        [1, 37, 52.6, 1, 1],
        [2, 54, 26.0, 1, 0],
        [3, 29, 10.5, 0, 0],
        [1, 62, 26.6, 1, 0],
        [3, 30, 16.1, 1, 0],
        [3, 41, 20.2, 0, 0],
        [3, 29, 15.2, 0, 1],
        [1, 30, 86.5, 0, 1],
        [1, 35, 512.3, 0, 1],
        [2, 50, 26.0, 0, 1],
        [3, 3, 31.4, 1, 1],
        [1, 52, 79.7, 1, 0],
        [1, 40, 0.0, 1, 0],
        [2, 36, 10.5, 1, 0],
        [3, 16, 39.7, 1, 0],
        [3, 25, 7.8, 1, 1],
        [1, 58, 153.5, 0, 1],
        [1, 35, 135.6, 0, 1],
        [3, 25, 0.0, 1, 1],
        [2, 41, 19.5, 0, 1],
        [1, 37, 29.7, 1, 0],
        [1, 63, 78.0, 0, 1],
        [3, 45, 7.8, 0, 0],
        [3, 7, 29.1, 1, 0],
        [3, 35, 20.3, 0, 1],
        [3, 65, 7.8, 1, 0],
        [3, 28, 7.9, 1, 0],
        [3, 16, 9.5, 1, 0],
        [3, 19, 8.1, 1, 1],
        [3, 33, 8.7, 1, 0],
        [3, 30, 9.5, 1, 1],
        [3, 22, 7.9, 1, 0],
        [2, 42, 13.0, 1, 1],
        [3, 22, 7.8, 0, 1],
        [1, 26, 78.9, 0, 1],
        [1, 19, 91.1, 0, 1],
        [2, 36, 12.9, 1, 0],
        [3, 24, 8.9, 0, 0],
        [3, 24, 7.9, 1, 0],
        [3, 23.5, 7.2, 1, 0],
        [1, 2, 151.6, 0, 0],
        [1, 50, 247.5, 0, 1],
        [3, 19, 0.0, 1, 0],
        [1, 0.9, 151.6, 1, 1],
        [1, 17, 108.9, 0, 1],
        [2, 30, 24.0, 1, 0],
        [1, 30, 56.9, 0, 1],
        [1, 24, 83.2, 0, 1],
        [1, 18, 262.4, 0, 1],
        [2, 26, 26.0, 0, 0],
        [3, 28, 7.9, 1, 0],
        [2, 43, 26.3, 1, 0],
        [3, 26, 7.9, 0, 1],
        [2, 24, 26.0, 0, 1],
        [2, 54, 14.0, 1, 0],
        [1, 31, 164.9, 0, 1],
        [1, 40, 134.5, 0, 1],
        [3, 22, 7.3, 1, 0],
        [3, 27, 7.9, 1, 0],
        [2, 30, 12.4, 0, 1],
        [2, 22, 29.0, 0, 1],
        [1, 36, 135.6, 0, 1],
        [3, 61, 6.2, 1, 0],
        [2, 36, 13.0, 0, 1],
        [3, 31, 20.5, 0, 1],
        [1, 16, 58.0, 0, 1],
        [1, 45.5, 28.5, 1, 0],
        [1, 38, 153.5, 1, 0],
        [3, 16, 18.0, 1, 0],
        [1, 29, 66.6, 1, 0],
        [1, 41, 134.5, 0, 1],
        [3, 45, 8.1, 1, 1],
        [1, 45, 35.5, 1, 0],
        [2, 2, 26.0, 1, 1],
        [1, 24, 263.0, 0, 1],
        [2, 28, 13.0, 1, 0],
        [2, 25, 13.0, 1, 0],
        [2, 36, 13.0, 1, 0],
        [2, 24, 13.0, 0, 1],
        [2, 40, 13.0, 0, 1],
        [3, 3, 15.9, 1, 1],
        [3, 42, 8.7, 1, 0],
        [3, 23, 9.2, 1, 0],
        [3, 15, 7.2, 1, 0],
        [3, 25, 17.8, 1, 0],
        [3, 28, 9.5, 1, 0],
        [1, 22, 55.0, 0, 1],
        [2, 38, 13.0, 0, 0],
        [3, 40, 27.9, 1, 0],
        [2, 29, 27.7, 1, 0],
        [3, 45, 14.5, 0, 0],
        [3, 35, 7.1, 1, 0],
        [3, 30, 7.3, 1, 0],
        [1, 60, 75.3, 0, 1],
        [1, 24, 69.3, 0, 1],
        [1, 25, 55.4, 1, 1],
        [3, 18, 6.5, 1, 0],
        [3, 19, 8.1, 1, 0],
        [1, 22, 135.6, 1, 0],
        [3, 3, 21.1, 0, 0],
        [3, 22, 7.3, 0, 1],
        [1, 27, 211.5, 1, 0],
        [3, 20, 4.0, 1, 0],
        [3, 19, 7.8, 1, 0],
        [1, 42, 227.5, 0, 1],
        [3, 1, 15.7, 0, 1],
        [3, 32, 7.9, 1, 0],
        [1, 35, 52.0, 0, 1],
        [2, 18, 73.5, 1, 0],
        [3, 1, 46.9, 1, 0],
        [2, 36, 13.0, 0, 1],
        [2, 17, 12.0, 0, 1],
        [1, 36, 120.0, 1, 1],
        [3, 21, 7.8, 1, 1],
        [3, 28, 7.9, 1, 0],
        [1, 23, 113.3, 0, 1],
        [3, 24, 16.7, 0, 1],
        [3, 22, 7.8, 1, 0],
        [3, 31, 7.9, 0, 0],
        [2, 46, 26.0, 1, 0],
        [2, 23, 10.5, 1, 0],
        [2, 28, 12.7, 0, 1],
        [3, 39, 7.9, 1, 1],
        [3, 26, 8.1, 1, 0],
        [3, 21, 9.8, 0, 0],
        [3, 28, 15.9, 1, 0],
        [3, 20, 8.7, 0, 0],
        [2, 34, 21.0, 1, 0],
        [3, 51, 7.8, 1, 0],
        [2, 3, 18.8, 1, 1],
        [3, 21, 7.8, 1, 0],
        [1, 33, 90.0, 0, 1],
        [3, 44, 7.9, 1, 1],
        [2, 34, 32.5, 0, 1],
        [2, 18, 13.0, 0, 1],
        [2, 30, 13.0, 1, 0],
        [3, 10, 24.2, 0, 0],
        [3, 21, 7.7, 1, 0],
        [3, 29, 7.9, 1, 0],
        [3, 28, 14.4, 0, 0],
        [3, 18, 20.2, 1, 0],
        [2, 28, 26.0, 0, 1],
        [2, 19, 26.0, 0, 1],
        [3, 32, 8.1, 1, 1],
        [1, 28, 26.6, 1, 1],
        [2, 42, 26.0, 0, 1],
        [3, 17, 7.1, 1, 0],
        [1, 50, 55.9, 1, 0],
        [1, 14, 120.0, 0, 1],
        [3, 21, 34.4, 0, 0],
        [2, 24, 18.8, 0, 1],
        [1, 64, 263.0, 1, 0],
        [2, 31, 10.5, 1, 0],
        [2, 45, 26.3, 0, 1],
        [3, 20, 9.5, 1, 0],
        [3, 25, 7.8, 1, 0],
        [2, 28, 13.0, 0, 1],
        [1, 4, 81.9, 1, 1],
        [2, 13, 19.5, 0, 1],
        [1, 34, 26.6, 1, 1],
        [3, 5, 19.3, 0, 1],
        [1, 52, 30.5, 1, 1],
        [2, 36, 27.8, 1, 0],
        [1, 30, 27.8, 1, 0],
        [1, 49, 89.1, 1, 1],
        [3, 29, 7.9, 1, 1],
        [1, 65, 26.6, 1, 0],
        [2, 50, 10.5, 0, 1],
        [1, 48, 26.6, 1, 1],
        [3, 34, 8.1, 1, 0],
        [1, 47, 38.5, 1, 0],
        [2, 48, 13.0, 1, 0],
        [3, 38, 7.1, 1, 0],
        [1, 56, 26.6, 1, 0],
        [3, 0.8, 19.3, 0, 1],
        [3, 38, 8.7, 1, 0],
        [2, 33, 27.8, 0, 1],
        [2, 23, 13.8, 0, 1],
        [3, 22, 9.8, 0, 0],
        [2, 34, 21.0, 1, 0],
        [3, 29, 7.0, 1, 0],
        [3, 22, 7.5, 1, 0],
        [3, 2, 12.3, 0, 1],
        [3, 9, 46.9, 1, 0],
        [3, 50, 8.1, 1, 0],
        [3, 63, 9.6, 0, 1],
        [1, 25, 91.1, 1, 1],
        [1, 35, 90.0, 0, 1],
        [1, 58, 29.7, 1, 0],
        [3, 30, 8.1, 1, 0],
        [3, 9, 15.9, 1, 1],
        [3, 21, 7.3, 1, 0],
        [1, 55, 30.5, 1, 0],
        [1, 71, 49.5, 1, 0],
        [3, 21, 8.1, 1, 0],
        [1, 54, 78.3, 0, 1],
        [1, 25, 151.6, 0, 0],
        [3, 24, 7.8, 1, 0],
        [3, 17, 8.7, 1, 0],
        [3, 21, 7.8, 0, 0],
      ],
    },
    "House Prices": {
      name: "House Prices",
      headers: [
        "size_sqft",
        "bedrooms",
        "bathrooms",
        "age_years",
        "price_1000s",
      ],
      data: Array.from({ length: 60 }, (_, i) => {
        const size = 800 + Math.floor(Math.random() * 2400);
        const beds = 1 + Math.floor(Math.random() * 5);
        const baths = 1 + Math.floor(Math.random() * 3);
        const age = Math.floor(Math.random() * 50);
        const price =
          Math.round(
            (size * 0.15 +
              beds * 20 +
              baths * 15 -
              age * 1.5 +
              (Math.random() - 0.5) * 80) *
              10,
          ) / 10;
        return [size, beds, baths, age, Math.max(100, price)];
      }),
    },
    "Spam Detector": {
      name: "Spam Detector",
      headers: [
        "exclamation_marks",
        "all_caps_words",
        "money_words",
        "urgency_words",
        "link_count",
        "is_spam",
      ],
      data: [
        [5, 3, 2, 3, 2, 1],
        [0, 0, 0, 0, 0, 0],
        [8, 5, 4, 5, 3, 1],
        [1, 0, 0, 1, 0, 0],
        [0, 0, 0, 0, 1, 0],
        [7, 4, 3, 4, 2, 1],
        [0, 1, 0, 0, 0, 0],
        [6, 3, 2, 3, 1, 1],
        [2, 0, 1, 0, 0, 0],
        [9, 6, 5, 6, 4, 1],
        [0, 0, 0, 0, 0, 0],
        [3, 1, 1, 2, 1, 1],
        [1, 0, 0, 0, 0, 0],
        [5, 2, 3, 2, 2, 1],
        [0, 0, 0, 1, 0, 0],
        [4, 3, 2, 3, 0, 1],
        [0, 0, 1, 0, 0, 0],
        [7, 5, 4, 5, 3, 1],
        [1, 1, 0, 0, 0, 0],
        [8, 6, 5, 6, 5, 1],
        [0, 0, 0, 0, 0, 0],
        [6, 4, 3, 4, 2, 1],
        [1, 0, 0, 0, 1, 0],
        [5, 3, 2, 3, 1, 1],
        [0, 0, 0, 0, 0, 0],
        [9, 7, 5, 7, 4, 1],
        [2, 0, 0, 1, 0, 0],
        [4, 2, 2, 2, 1, 1],
        [0, 1, 0, 0, 0, 0],
        [7, 5, 3, 5, 3, 1],
      ],
    },
    "Shapes (pictures)": makeShapesDataset(),
  };

  // Column names of a built-in dataset, for the column menus in blocks.
  // Picture datasets have only pixel columns, so they list none.
  NB.datasetColumns = (name) => (DATASETS[name] && !DATASETS[name].image ? [...DATASETS[name].headers] : []);

  // ── The student's own data ────────────────────────────────────────────────
  // "My drawings" are pictures from the drawing pad, saved on the load block
  // as one string per picture: a digit per pixel, 0 dark to 9 bright.
  const DRAW_SIZE = 16;

  function drawingsDataset(drawings) {
    const kinds = (drawings?.kinds || [])
      .map((k, i) => ({ name: String(k.name ?? "").trim() || `kind ${i + 1}`, pics: (k.pics || []).filter((p) => String(p).length === DRAW_SIZE * DRAW_SIZE) }))
      .filter((k) => k.pics.length);
    // Take turns between kinds, so "show the data" shows every kind
    const data = [];
    const longest = Math.max(0, ...kinds.map((k) => k.pics.length));
    for (let i = 0; i < longest; i++) {
      kinds.forEach((k) => {
        if (k.pics[i]) data.push([...String(k.pics[i])].map((d) => +d / 9).concat(k.name));
      });
    }
    return {
      name: "My drawings",
      headers: [...Array.from({ length: DRAW_SIZE * DRAW_SIZE }, (_, i) => `pixel_${i + 1}`), "kind"],
      data,
      image: { width: DRAW_SIZE, height: DRAW_SIZE },
      kinds,
    };
  }

  // Sample photos for the picture blocks: real photos from Wikimedia Commons,
  // which lets other websites read its pictures (so the AI can look at them).
  // 330px is one of Wikimedia's standard sizes; other sizes get refused.
  const wikimedia = (path) =>
    `https://upload.wikimedia.org/wikipedia/commons/thumb/${path}/330px-${path.split("/").pop()}`;
  const SAMPLE_IMAGES = {
    "🐱 Cat": wikimedia("4/4d/Cat_November_2010-1a.jpg"),
    "🐶 Dog": wikimedia("4/43/Cute_dog.jpg"),
    "🚗 Car": wikimedia("9/98/HK_CWB_Summer_St_Paul%27s_Hospital_open_carpark_%E6%9E%97%E5%AF%B6%E5%A0%85%E5%B0%BC_Lamborghini_in_red_view_DSS_RC.JPG"),
    "🌸 Flower": wikimedia("8/87/Daisy_flower_close_up.jpg"),
    "🍕 Pizza": wikimedia("3/35/Gabacool_Provisions_-_July_2024_-_Sarah_Stierch_07.jpg"),
    "🦋 Butterfly": wikimedia("b/b5/Monarch_Butterfly_Danaus_plexippus_on_Echinacea_purpurea_2800px.jpg"),
  };

  // The picture AIs are real pretrained models, downloaded the first time
  // they're used (the browser keeps them after that).
  const MODEL_SCRIPTS = {
    mobilenet: "https://cdn.jsdelivr.net/npm/@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js",
    cocoSsd: "https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js",
  };
  const scriptLoads = {};
  function loadScript(src) {
    if (!scriptLoads[src]) {
      scriptLoads[src] = new Promise((resolve, reject) => {
        const el = document.createElement("script");
        el.src = src;
        el.onload = resolve;
        el.onerror = () => {
          delete scriptLoads[src];
          reject(new Error("download failed"));
        };
        document.head.appendChild(el);
      });
    }
    return scriptLoads[src];
  }
  const aiModels = {};
  function getMobileNet(accurate) {
    const key = accurate ? "mobilenet-big" : "mobilenet";
    if (!aiModels[key]) {
      V.log("⏳ Downloading the picture AI. The first time takes a little while...", "info");
      aiModels[key] = loadScript(MODEL_SCRIPTS.mobilenet)
        .then(() => window.mobilenet.load({ version: 2, alpha: accurate ? 1.0 : 0.5 }))
        .catch((e) => {
          delete aiModels[key];
          throw e;
        });
    }
    return aiModels[key];
  }
  function getObjectFinder() {
    if (!aiModels.coco) {
      V.log("⏳ Downloading the object finder. The first time can take a minute...", "info");
      aiModels.coco = loadScript(MODEL_SCRIPTS.cocoSsd)
        .then(() => window.cocoSsd.load({ base: "lite_mobilenet_v2" }))
        .catch((e) => {
          delete aiModels.coco;
          throw e;
        });
    }
    return aiModels.coco;
  }
  // Loads a picture so the AI is allowed to read its pixels
  function loadImageElement(src, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      const timer = setTimeout(() => reject(new Error("timeout")), timeoutMs);
      img.onload = () => {
        clearTimeout(timer);
        resolve(img);
      };
      img.onerror = () => {
        clearTimeout(timer);
        reject(new Error("blocked"));
      };
      img.src = src;
    });
  }
  const CANT_READ_PICTURE =
    "⚠️ The AI can't read that picture. Some websites don't let other sites use their pictures. Try a sample image, or a picture link from Wikimedia Commons.";

  // Emoji-rendered canvas fallback images (always work, no network needed)
  const SAMPLE_IMAGE_EMOJIS = {
    "🐱 Cat": "🐱",
    "🐶 Dog": "🐶",
    "🚗 Car": "🚗",
    "🌸 Flower": "🌸",
    "🍕 Pizza": "🍕",
    "🦋 Butterfly": "🦋",
  };

  // Generates a canvas image data-URL for a given emoji + label (CORS-safe fallback)
  function makeEmojiImageDataURL(emoji, label, bgColor) {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext("2d");
    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, 320, 240);
    grad.addColorStop(0, bgColor || "#1E293B");
    grad.addColorStop(1, "#0F172A");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 320, 240);
    // Decorative circles
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = "#818CF8";
    ctx.beginPath();
    ctx.arc(260, 40, 80, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(30, 200, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Big emoji
    ctx.font = "100px serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, 160, 105);
    // Label
    ctx.font = "bold 18px sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillText(label, 160, 200);
    // Border
    ctx.strokeStyle = "rgba(129,140,248,0.3)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 318, 238);
    return canvas.toDataURL("image/png");
  }

  // ── KNN Classifier ─────────────────────────────────────────────────────────
  class KNNClassifier {
    constructor(k) {
      this.k = k;
      this.trainX = [];
      this.trainY = [];
    }
    train(X, Y) {
      this.trainX = X;
      this.trainY = Y;
    }
    predict(x) {
      const dists = this.trainX.map((tx, i) => ({
        d: Math.sqrt(tx.reduce((s, v, j) => s + (v - (x[j] || 0)) ** 2, 0)),
        y: this.trainY[i],
      }));
      dists.sort((a, b) => a.d - b.d);
      const neighbors = dists.slice(0, this.k);
      const votes = {};
      neighbors.forEach((n) => {
        votes[n.y] = (votes[n.y] || 0) + 1;
      });
      return Object.entries(votes).reduce(
        (best, [k, v]) => (v > best[1] ? [k, v] : best),
        ["", -1],
      )[0];
    }
    predictProbs(x) {
      const dists = this.trainX.map((tx, i) => ({
        d: Math.sqrt(tx.reduce((s, v, j) => s + (v - (x[j] || 0)) ** 2, 0)),
        y: this.trainY[i],
      }));
      dists.sort((a, b) => a.d - b.d);
      const neighbors = dists.slice(0, this.k);
      const votes = {};
      const labels = [...new Set(this.trainY)];
      labels.forEach((l) => (votes[l] = 0));
      neighbors.forEach((n) => {
        votes[n.y] = (votes[n.y] || 0) + 1;
      });
      const total = neighbors.length;
      const probs = {};
      Object.entries(votes).forEach(([k, v]) => (probs[k] = v / total));
      return probs;
    }
  }

  // ── Decision Tree (simple CART) ────────────────────────────────────────────
  class DecisionTreeClassifier {
    // maxDepth: the most yes/no questions it asks about any one example
    constructor(maxDepth = 5) {
      this.tree = null;
      this.maxDepth = maxDepth;
    }
    train(X, Y) {
      this.tree = this._buildTree(X, Y, 0);
    }
    _gini(Y) {
      if (!Y.length) return 0;
      const counts = {};
      Y.forEach((y) => (counts[y] = (counts[y] || 0) + 1));
      return (
        1 - Object.values(counts).reduce((s, c) => s + (c / Y.length) ** 2, 0)
      );
    }
    _buildTree(X, Y, depth) {
      if (depth >= this.maxDepth || new Set(Y).size === 1 || Y.length < 5) {
        const counts = {};
        Y.forEach((y) => (counts[y] = (counts[y] || 0) + 1));
        return {
          leaf: true,
          label: Object.entries(counts).reduce((a, b) =>
            b[1] > a[1] ? b : a,
          )[0],
        };
      }
      let bestGini = Infinity,
        bestFeat = 0,
        bestThresh = 0;
      for (let f = 0; f < X[0].length; f++) {
        const vals = [...new Set(X.map((x) => x[f]))].sort((a, b) => a - b);
        for (let i = 0; i < vals.length - 1; i++) {
          const thresh = (vals[i] + vals[i + 1]) / 2;
          const left = Y.filter((_, k) => X[k][f] <= thresh);
          const right = Y.filter((_, k) => X[k][f] > thresh);
          const g =
            (left.length * this._gini(left) +
              right.length * this._gini(right)) /
            Y.length;
          if (g < bestGini) {
            bestGini = g;
            bestFeat = f;
            bestThresh = thresh;
          }
        }
      }
      const leftIdx = X.map((x, i) =>
        x[bestFeat] <= bestThresh ? i : -1,
      ).filter((i) => i >= 0);
      const rightIdx = X.map((x, i) =>
        x[bestFeat] > bestThresh ? i : -1,
      ).filter((i) => i >= 0);
      if (!leftIdx.length || !rightIdx.length) {
        const counts = {};
        Y.forEach((y) => (counts[y] = (counts[y] || 0) + 1));
        return {
          leaf: true,
          label: Object.entries(counts).reduce((a, b) =>
            b[1] > a[1] ? b : a,
          )[0],
        };
      }
      return {
        feat: bestFeat,
        thresh: bestThresh,
        left: this._buildTree(
          leftIdx.map((i) => X[i]),
          leftIdx.map((i) => Y[i]),
          depth + 1,
        ),
        right: this._buildTree(
          rightIdx.map((i) => X[i]),
          rightIdx.map((i) => Y[i]),
          depth + 1,
        ),
      };
    }
    predict(x) {
      let node = this.tree;
      while (!node.leaf)
        node = x[node.feat] <= node.thresh ? node.left : node.right;
      return node.label;
    }
  }

  // ── Linear Regression ────────────────────────────────────────────────────
  // Finds the best straight line directly (least squares) instead of nudging
  // toward it step by step. Step-by-step fitting blows up on big unscaled
  // numbers like house sizes; solving it directly is exact and can't.
  class LinearRegression {
    constructor() {
      this.weights = null;
      this.bias = 0;
    }
    train(X, Y) {
      const n = X.length,
        f = X[0].length;
      // Solve (AᵀA + λI) w = Aᵀy, where A is X with a column of 1s for the bias.
      // The tiny λ keeps it solvable when two columns say the same thing.
      const A = X.map((x) => [...x.map(Number), 1]);
      const size = f + 1;
      const M = Array.from({ length: size }, () => new Array(size).fill(0));
      const v = new Array(size).fill(0);
      for (let r = 0; r < n; r++) {
        for (let a = 0; a < size; a++) {
          v[a] += A[r][a] * Y[r];
          for (let b = 0; b < size; b++) M[a][b] += A[r][a] * A[r][b];
        }
      }
      const scale = Math.max(1, ...M.map((row, k) => Math.abs(row[k])));
      for (let k = 0; k < f; k++) M[k][k] += 1e-9 * scale;
      const w = solveLinearSystem(M, v);
      this.weights = w.slice(0, f);
      this.bias = w[f];
    }

    // helper to train directly from dataset rows and feature/label indices
    trainFromRows(rows, featureIndices, labelIndex) {
      const X = rows.map((r) => featureIndices.map((i) => +r[i]));
      const Y = rows.map((r) => +r[labelIndex]);
      return this.train(X, Y);
    }
    predict(x) {
      return x.reduce((s, v, i) => s + v * (this.weights[i] || 0), this.bias);
    }
  }

  // Gaussian elimination with partial pivoting; returns x for M·x = v.
  function solveLinearSystem(M, v) {
    const n = v.length;
    const a = M.map((row, i) => [...row, v[i]]);
    for (let col = 0; col < n; col++) {
      let pivot = col;
      for (let r = col + 1; r < n; r++) {
        if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
      }
      [a[col], a[pivot]] = [a[pivot], a[col]];
      const p = a[col][col];
      if (Math.abs(p) < 1e-12) continue;
      for (let r = 0; r < n; r++) {
        if (r === col) continue;
        const factor = a[r][col] / p;
        if (!factor) continue;
        for (let c = col; c <= n; c++) a[r][c] -= factor * a[col][c];
      }
    }
    return a.map((row, i) => (Math.abs(row[i]) < 1e-12 ? 0 : row[n] / row[i]));
  }

  // ── Logistic Regression (one-vs-rest for multiclass) ─────────────────────
  // Scales each column internally before learning (like real ML libraries
  // do), so big numbers like ticket fares can't drown out small ones like
  // 0/1 columns, even if the student skipped "scale numbers".
  class LogisticRegression {
    constructor() {
      this.classifiers = [];
      this.classes = [];
      this.mean = [];
      this.std = [];
    }
    _scale(x) {
      return x.map((v, j) => (+v - (this.mean[j] || 0)) / (this.std[j] || 1));
    }
    _sigmoid(z) {
      return 1 / (1 + Math.exp(-Math.max(-500, Math.min(500, z))));
    }
    _trainBinary(X, yBin, lr = 0.1, epochs = 300) {
      const n = X.length,
        f = X[0].length;
      const weights = new Array(f).fill(0);
      let bias = 0;
      for (let e = 0; e < epochs; e++) {
        let dW = new Array(f).fill(0),
          dB = 0;
        X.forEach((x, i) => {
          const z = x.reduce((s, v, j) => s + v * weights[j], bias);
          const err = this._sigmoid(z) - yBin[i];
          x.forEach((v, j) => (dW[j] += (err * v) / n));
          dB += err / n;
        });
        weights.forEach((w, j) => (weights[j] = w - lr * dW[j]));
        bias -= lr * dB;
      }
      return { weights, bias };
    }
    train(X, Y) {
      const f = X[0].length;
      this.mean = Array.from({ length: f }, (_, j) => X.reduce((s, x) => s + +x[j], 0) / X.length);
      this.std = Array.from({ length: f }, (_, j) =>
        Math.sqrt(X.reduce((s, x) => s + (+x[j] - this.mean[j]) ** 2, 0) / X.length) || 1,
      );
      const Xs = X.map((x) => this._scale(x));
      this.classes = [...new Set(Y.map(String))].sort();
      this.classifiers = this.classes.map((cls) => {
        const yBin = Y.map((y) => (String(y) === cls ? 1 : 0));
        return { cls, ...this._trainBinary(Xs, yBin) };
      });
    }
    _score(x, clf) {
      const xs = this._scale(x);
      return this._sigmoid(
        xs.reduce((s, v, i) => s + v * (clf.weights[i] || 0), clf.bias),
      );
    }
    predictProbs(x) {
      const probs = {};
      this.classifiers.forEach((clf) => {
        probs[clf.cls] = this._score(x, clf);
      });
      const total = Object.values(probs).reduce((s, v) => s + v, 0) || 1;
      Object.keys(probs).forEach((k) => (probs[k] /= total));
      return probs;
    }
    predict(x) {
      const probs = this.predictProbs(x);
      return Object.entries(probs).reduce(
        (best, [k, v]) => (v > best[1] ? [k, v] : best),
        ["", -1],
      )[0];
    }
  }

  // ── K-Means Clustering ───────────────────────────────────────────────────
  class KMeans {
    constructor(k) {
      this.k = k;
      this.centroids = [];
      this.labels = [];
    }
    // Tries a few starting points (spread out, like real K-Means tools do)
    // and keeps the tidiest grouping, so the groups don't change wildly
    // from run to run.
    train(X) {
      let best = null;
      for (let attempt = 0; attempt < 5; attempt++) {
        const result = this._run(X);
        if (!best || result.spread < best.spread) best = result;
      }
      this.centroids = best.centroids;
      this.labels = best.labels;
    }
    _distance2(a, b) {
      return a.reduce((s, v, j) => s + (v - b[j]) ** 2, 0);
    }
    _run(X) {
      const k = Math.min(this.k, X.length);
      // First center at random, then each next one far from the ones so far
      const centroids = [[...X[Math.floor(Math.random() * X.length)]]];
      while (centroids.length < k) {
        const d2 = X.map((x) => Math.min(...centroids.map((c) => this._distance2(x, c))));
        const total = d2.reduce((a, b) => a + b, 0);
        let pick = Math.random() * total;
        let i = 0;
        while (i < X.length - 1 && pick > d2[i]) pick -= d2[i++];
        centroids.push([...X[i]]);
      }
      const labels = new Array(X.length).fill(0);
      for (let iter = 0; iter < 100; iter++) {
        let changed = false;
        X.forEach((x, i) => {
          let bestC = 0, bestD = Infinity;
          centroids.forEach((c, ci) => {
            const d = this._distance2(x, c);
            if (d < bestD) { bestD = d; bestC = ci; }
          });
          if (labels[i] !== bestC) { labels[i] = bestC; changed = true; }
        });
        const sums = Array.from({ length: k }, () => ({ count: 0, vec: new Array(X[0].length).fill(0) }));
        X.forEach((x, i) => {
          sums[labels[i]].count++;
          x.forEach((v, j) => (sums[labels[i]].vec[j] += v));
        });
        sums.forEach((sm, ci) => {
          if (sm.count > 0) centroids[ci] = sm.vec.map((v) => v / sm.count);
        });
        if (!changed) break;
      }
      const spread = X.reduce((s, x, i) => s + this._distance2(x, centroids[labels[i]]), 0);
      return { centroids, labels, spread };
    }
    predict(x) {
      let best = 0,
        bestD = Infinity;
      this.centroids.forEach((c, ci) => {
        const d = Math.sqrt(x.reduce((s, v, j) => s + (v - c[j]) ** 2, 0));
        if (d < bestD) {
          bestD = d;
          best = ci;
        }
      });
      return best;
    }
  }

  // ── Sentiment Analyzer ────────────────────────────────────────────────────
  const POSITIVE_WORDS = new Set([
    "love",
    "great",
    "excellent",
    "amazing",
    "wonderful",
    "fantastic",
    "good",
    "best",
    "happy",
    "joy",
    "like",
    "awesome",
    "brilliant",
    "beautiful",
    "perfect",
    "enjoy",
    "fun",
    "exciting",
    "helpful",
    "positive",
    "outstanding",
    "superb",
    "incredible",
    "delightful",
    "pleased",
    "thrilled",
    "impressive",
  ]);
  const NEGATIVE_WORDS = new Set([
    "hate",
    "terrible",
    "awful",
    "bad",
    "worst",
    "horrible",
    "poor",
    "disappointed",
    "sad",
    "angry",
    "dislike",
    "fail",
    "wrong",
    "boring",
    "waste",
    "useless",
    "unfortunate",
    "annoying",
    "frustrating",
    "negative",
    "broken",
    "ugly",
    "slow",
    "stupid",
    "dumb",
    "terrible",
    "dreadful",
  ]);

  function analyzeSentiment(text) {
    const words = text
      .toLowerCase()
      .replace(/[^a-z\s]/g, "")
      .split(/\s+/);
    let score = 0;
    words.forEach((w) => {
      if (POSITIVE_WORDS.has(w)) score++;
      else if (NEGATIVE_WORDS.has(w)) score--;
    });
    // More happy (or sad) words = more sure: one word 75%, two 90%, more 95%
    const sure = (n) => Math.min(0.95, 0.6 + 0.15 * n);
    if (score > 0) return { sentiment: "positive", score: sure(score) };
    if (score < 0) return { sentiment: "negative", score: sure(-score) };
    return { sentiment: "neutral", score: 0.5 };
  }

  // Counts the signs of spam. Two or more signs means spam; the more signs
  // (or the fewer), the surer it is.
  function classifySpam(text) {
    const t = text.toLowerCase();
    const wordSigns = [
      /\bfree\b/,
      /\bwin\b/,
      /\bwinner\b/,
      /\bclick\b/,
      /\bprize\b/,
      /\boffer\b/,
      /limited time/,
      /act now/,
      /\$\d+/,
      /100%/,
      /guaranteed/,
      /!!!+/,
    ];
    const hits = wordSigns.filter((r) => r.test(t)).length + (/[A-Z]{5,}/.test(text) ? 1 : 0);
    const isSpam = hits >= 2;
    const confidence = isSpam ? Math.min(0.95, 0.55 + 0.1 * hits) : hits === 0 ? 0.9 : 0.65;
    return { isSpam, confidence, hits };
  }

  function escText(value) {
    return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  // ── Data Helpers ──────────────────────────────────────────────────────────
  function splitData(dataset, ratio) {
    const ratioMap = {
      "80% / 20%": 0.8,
      "70% / 30%": 0.7,
      "90% / 10%": 0.9,
      "60% / 40%": 0.6,
      "80% train / 20% test": 0.8,
      "70% train / 30% test": 0.7,
      "90% train / 10% test": 0.9,
      "60% train / 40% test": 0.6,
    };
    const pct = ratioMap[ratio] || 0.8;
    const mixed = shuffled(dataset.data);
    // Both parts always get at least one row
    const n = Math.min(mixed.length - 1, Math.max(1, Math.floor(mixed.length * pct)));
    return { train: mixed.slice(0, n), test: mixed.slice(n) };
  }

  // A fair shuffle: every order is equally likely (sorting by a random
  // number is not, and tends to leave rows near where they started)
  function shuffled(rows) {
    const out = [...rows];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // Scales every number column to 0–1 using the smallest and biggest value
  // in the whole dataset, so practice and test rows get scaled the same way.
  // The answer column stays as it is.
  function makeScaler(dataset) {
    const cols = dataset.headers.length - 1;
    const min = new Array(cols).fill(Infinity);
    const max = new Array(cols).fill(-Infinity);
    dataset.data.forEach((r) => {
      for (let c = 0; c < cols; c++) {
        const v = +r[c];
        if (isNaN(v)) continue;
        if (v < min[c]) min[c] = v;
        if (v > max[c]) max[c] = v;
      }
    });
    return (row) =>
      row.map((v, c) => {
        if (c >= cols || isNaN(+v) || !isFinite(min[c])) return v;
        const range = max[c] - min[c];
        return range === 0 ? 0 : Math.round(((+v - min[c]) / range) * 10000) / 10000;
      });
  }

  // Kaggle files are messy: names and IDs in the columns, empty spots, and
  // sometimes many thousands of rows. Models need numbers, so a custom file
  // gets tidied once when it loads, and the console says what changed.
  const MAX_CUSTOM_ROWS = 3000;
  // Names of row-number columns: id, row_id, PassengerId, customerID, index
  const ID_NAME = /^(id|Id|ID)$|[_\s-](id|Id|ID)$|[a-z](Id|ID)$|^(index|Index)$|^[Uu]nnamed/;

  // Which column a Kaggle file most likely wants guessed: one named like an
  // answer (survived, species, target...), or else the last one
  const ANSWER_NAMES = ["target", "label", "class", "survived", "species", "outcome", "diagnosis", "quality", "price", "churn", "is_spam", "spam", "result", "y"];
  NB.guessAnswerColumn = (headers) => {
    const lower = headers.map((h) => String(h).trim().toLowerCase());
    for (const name of ANSWER_NAMES) {
      const i = lower.indexOf(name);
      if (i >= 0) return i;
    }
    return headers.length - 1;
  };
  const EMPTY_MARKS = new Set(["", "?", "na", "n/a", "nan", "null", "none", "-"]);

  function tidyCustomData(raw, answerHint) {
    const notes = [];
    const isEmpty = (v) => v === null || v === undefined || EMPTY_MARKS.has(String(v).trim().toLowerCase());
    const isNumber = (v) => !isEmpty(v) && typeof v !== "boolean" && !isNaN(+v);
    // The answer column goes last, where every model looks for it
    const width = (raw.headers || []).length;
    let pick = (raw.headers || []).indexOf(raw.answerColumn);
    if (pick < 0) pick = NB.guessAnswerColumn(raw.headers || []);
    const order = [...Array(width).keys()].filter((c) => c !== pick).concat(pick);
    const ds = {
      ...raw,
      headers: order.map((c) => raw.headers[c]),
      data: (raw.data || []).filter((r) => Array.isArray(r) && r.length === width).map((r) => order.map((c) => r[c])),
    };
    let rows = ds.data;
    const answer = ds.headers.length - 1;
    if (answer < 1 || !rows.length) return { ...ds, data: rows, notes };

    // Clue columns: numbers stay, a few kinds of words become 0, 1, 2...,
    // and columns of names or long text are left out
    const keep = [];
    const codes = {};
    const dropped = [];
    const ids = [];
    const sparse = [];
    for (let c = 0; c < answer; c++) {
      const vals = rows.map((r) => r[c]).filter((v) => !isEmpty(v));
      // A row number like PassengerId says nothing about the answer
      if (ID_NAME.test(String(ds.headers[c]).trim()) && new Set(vals.map(String)).size === rows.length) {
        ids.push(ds.headers[c]);
        continue;
      }
      // Mostly empty columns would cost most of the rows, so they go instead
      if (vals.length < rows.length / 2) {
        sparse.push(ds.headers[c]);
        continue;
      }
      if (vals.length && vals.every(isNumber)) {
        keep.push(c);
        continue;
      }
      const kinds = [...new Set(vals.map((v) => String(v).trim()))].sort();
      if (kinds.length >= 2 && kinds.length <= 10) {
        keep.push(c);
        codes[c] = Object.fromEntries(kinds.map((k, i) => [k, i]));
        const list = kinds.length <= 4 ? `: ${kinds.map((k, i) => `${k} = ${i}`).join(", ")}` : ` (0 to ${kinds.length - 1})`;
        notes.push(`ℹ️ Models need numbers, so the words in "${ds.headers[c]}" became numbers${list}.`);
        continue;
      }
      dropped.push(ds.headers[c]);
    }
    if (ids.length) {
      notes.push(`ℹ️ Left out ${ids.join(", ")}, since ${ids.length === 1 ? "it's just a row number" : "they're just row numbers"}.`);
    }
    if (sparse.length) {
      notes.push(`ℹ️ Left out ${sparse.join(", ")}, since ${sparse.length === 1 ? "it's" : "they're"} mostly empty.`);
    }
    if (dropped.length) {
      notes.push(`ℹ️ Left out ${dropped.length === 1 ? "a column" : "columns"} with too many different words to use as clues: ${dropped.join(", ")}.`);
    }

    const before = rows.length;
    rows = rows
      .filter((r) => !isEmpty(r[answer]) && keep.every((c) => !isEmpty(r[c])))
      .map((r) => [
        ...keep.map((c) => (codes[c] ? codes[c][String(r[c]).trim()] : +r[c])),
        isNumber(r[answer]) ? +r[answer] : String(r[answer]).trim(),
      ]);
    if (rows.length < before) {
      notes.push(`ℹ️ Left out ${before - rows.length} rows with empty spots.`);
    }
    if (rows.length > MAX_CUSTOM_ROWS) {
      // Every few rows from the whole file, in case it's sorted by answer
      const step = rows.length / MAX_CUSTOM_ROWS;
      notes.push(`ℹ️ This file has ${rows.length.toLocaleString()} rows, so I kept ${MAX_CUSTOM_ROWS.toLocaleString()} of them from all through the file to keep things fast.`);
      rows = Array.from({ length: MAX_CUSTOM_ROWS }, (_, i) => rows[Math.floor(i * step)]);
    }
    notes.push(`ℹ️ The models will learn to guess "${ds.headers[answer]}". ${answerHint || "To pick a different answer column, click the file name on the load block."}`);
    // Word columns keep their word-to-number list, by column name, so
    // "predict" can turn a typed word back into its number
    const wordCodes = Object.fromEntries(Object.entries(codes).map(([c, map]) => [ds.headers[c], map]));
    return { ...ds, headers: [...keep.map((c) => ds.headers[c]), ds.headers[answer]], data: rows, notes, codes: wordCodes };
  }

  function getXY(rows, labelIsLast = true) {
    const X = rows.map((r) => r.slice(0, -1).map(Number));
    const Y = rows.map((r) => r[r.length - 1]);
    return { X, Y };
  }

  // `predictor` comes from asPredictor(), so this works for every model type.
  function computeAccuracy(predictor, testData) {
    const { X, Y } = getXY(testData);
    if (!X.length) return 0;
    const preds = predictor.predictMany(X);
    let correct = 0;
    preds.forEach((p, i) => {
      if (String(p) === String(Y[i])) correct++;
    });
    return correct / X.length;
  }

  function computeConfusionMatrix(predictor, testData) {
    const { X, Y } = getXY(testData);
    const labels = [...new Set(Y.map(String))].sort();
    const idx = Object.fromEntries(labels.map((l, i) => [l, i]));
    const matrix = labels.map(() => labels.map(() => 0));
    predictor.predictMany(X).forEach((p, i) => {
      const actual = String(Y[i]);
      const pred = String(p);
      if (idx[actual] !== undefined && idx[pred] !== undefined)
        matrix[idx[actual]][idx[pred]]++;
    });
    return { matrix, labels };
  }

  function pearson(a, b) {
    const n = a.length;
    if (n < 2) return 0;
    const meanA = a.reduce((s, v) => s + v, 0) / n;
    const meanB = b.reduce((s, v) => s + v, 0) / n;
    let num = 0,
      denA = 0,
      denB = 0;
    for (let i = 0; i < n; i++) {
      const da = a[i] - meanA,
        db = b[i] - meanB;
      num += da * db;
      denA += da * da;
      denB += db * db;
    }
    return denA && denB ? num / Math.sqrt(denA * denB) : 0;
  }

  function computeCorrelationMatrix(dataset) {
    const numericCols = dataset.headers
      .map((h, i) => ({ h, i }))
      .filter(({ i }) => dataset.data.every((r) => !isNaN(+r[i])));
    const cols = numericCols.map(({ i }) => dataset.data.map((r) => +r[i]));
    const matrix = cols.map((colA, ai) =>
      cols.map((colB, bi) => pearson(colA, colB)),
    );
    return { headers: numericCols.map((c) => c.h), matrix };
  }

  function buildRegressionLine(rows, clf, xCol) {
    const featCount = rows[0].length - 1;
    const means = new Array(featCount).fill(0);
    rows.forEach((r) => {
      for (let j = 0; j < featCount; j++) means[j] += +r[j] / rows.length;
    });
    const xVals = rows.map((r) => +r[xCol]);
    const minX = Math.min(...xVals),
      maxX = Math.max(...xVals);
    const line = [];
    for (let i = 0; i <= 50; i++) {
      const xv = minX + ((maxX - minX) * i) / 50;
      const features = [...means];
      features[xCol] = xv;
      line.push({ x: xv, y: clf.predict(features) });
    }
    return line;
  }

  function computeROC(logReg, testData) {
    const { X, Y } = getXY(testData);
    const classes = logReg.classes;
    const posClass =
      classes.find((c) => c === "1") || classes[classes.length - 1];
    const negClass = classes.find((c) => c !== posClass) || classes[0];
    const clf = logReg.classifiers.find((c) => c.cls === posClass);
    if (!clf) return null;

    const pairs = X.map((x, i) => ({
      score: logReg._score(x, clf),
      label: String(Y[i]) === posClass ? 1 : 0,
    })).sort((a, b) => b.score - a.score);

    const totalPos = pairs.filter((p) => p.label === 1).length;
    const totalNeg = pairs.length - totalPos;
    if (!totalPos || !totalNeg) return null;

    const fpr = [0],
      tpr = [0];
    let tp = 0,
      fp = 0;
    pairs.forEach((p, i) => {
      if (p.label === 1) tp++;
      else fp++;
      if (i === pairs.length - 1 || p.score !== pairs[i + 1].score) {
        tpr.push(tp / totalPos);
        fpr.push(fp / totalNeg);
      }
    });

    let auc = 0;
    for (let i = 1; i < fpr.length; i++) {
      auc += ((fpr[i] - fpr[i - 1]) * (tpr[i] + tpr[i - 1])) / 2;
    }

    return { fpr, tpr, auc, posClass, negClass, binary: classes.length === 2 };
  }

  // ── TF.js Neural Network Wrapper ──────────────────────────────────────────
  // Layers are recorded as specs and the TF model is only built at training
  // time, once the number of input columns and classes is known. Building
  // earlier fails as soon as a second layer is added, because TF cannot size
  // a layer whose input width is still unknown.
  class TFNeuralNetwork {
    constructor(name) {
      this.name = name;
      this.model = null;
      this.specs = [];
      this.imageShape = null; // [height, width] when the network looks at pictures
      this.history = { loss: [], acc: [] };
    }
    addDenseLayer(units, activation) {
      this.specs.push({ type: "dense", units: Math.max(1, units | 0), activation });
    }
    addDropout(rate) {
      this.specs.push({ type: "dropout", rate: Math.min(0.9, Math.max(0, rate || 0)) });
    }
    addActivation(activation) {
      this.specs.push({ type: "activation", activation });
    }
    addConv(filters) {
      this.specs.push({ type: "conv", filters: Math.max(1, Math.min(32, filters | 0)) });
    }
    addPool() {
      this.specs.push({ type: "pool" });
    }
    usesPictures() {
      return this.specs.some((sp) => sp.type === "conv" || sp.type === "pool");
    }
    // Kid-readable recipe, e.g. "conv (8) → pool → answer (3)"
    describe(numAnswers) {
      const parts = this.specs.filter((sp) => !sp.skipped).map((sp) =>
        sp.type === "dense" ? `linear (${sp.units})`
          : sp.type === "activation" ? (sp.activation === "relu" ? "ReLU" : sp.activation)
          : sp.type === "dropout" ? `dropout (${Math.round(sp.rate * 100)}%)`
          : sp.type === "conv" ? `conv (${sp.filters} pattern finder${sp.filters === 1 ? "" : "s"})`
          : sp.type === "pool" ? "pool"
          : sp.type,
      );
      if (numAnswers) parts.push(`answer (${numAnswers})`);
      return parts.join(" → ");
    }
    // Builds the real model from the layer blocks, then adds the answer layer:
    // one neuron per possible answer, turned into chances with softmax.
    // Picture networks start as a height×width grid; conv and pool layers work
    // on that grid, and it gets flattened into one long row before any linear
    // layer. Returns notes about layers that had to be skipped.
    build(inputDim, numClasses, imageShape) {
      if (this.model) this.model.dispose();
      this.model = tf.sequential();
      const notes = [];
      this.specs.forEach((sp) => (sp.skipped = false));
      const skip = (sp, note) => {
        sp.skipped = true;
        notes.push(note);
      };
      const pictures = this.usesPictures() && imageShape;
      this.imageShape = pictures ? imageShape : null;
      let grid = pictures ? [...imageShape] : null; // current picture size, or null once flat
      let first = true;
      const add = (layer) => {
        this.model.add(layer);
        first = false;
      };
      const inputOpt = () =>
        first ? { inputShape: pictures ? [imageShape[0], imageShape[1], 1] : [inputDim] } : {};
      const flatten = () => {
        if (grid) {
          add(tf.layers.flatten(inputOpt()));
          grid = null;
        }
      };
      this.specs.forEach((sp) => {
        if (sp.type === "conv") {
          if (!grid) return skip(sp, "conv layers only work on pictures, before any linear layer");
          add(tf.layers.conv2d({ filters: sp.filters, kernelSize: 3, padding: "same", activation: "relu", ...inputOpt() }));
        } else if (sp.type === "pool") {
          if (!grid) return skip(sp, "pool layers only work on pictures, before any linear layer");
          if (grid[0] < 2 || grid[1] < 2) return skip(sp, "the picture is already too small to shrink again");
          add(tf.layers.maxPooling2d({ poolSize: 2, ...inputOpt() }));
          grid = [Math.floor(grid[0] / 2), Math.floor(grid[1] / 2)];
        } else if (sp.type === "dense") {
          flatten();
          add(tf.layers.dense({ units: sp.units, activation: sp.activation, ...inputOpt() }));
        } else if (sp.type === "dropout") {
          add(tf.layers.dropout({ rate: sp.rate, ...inputOpt() }));
        } else if (sp.type === "activation") {
          add(tf.layers.activation({ activation: sp.activation, ...inputOpt() }));
        }
      });
      flatten();
      add(tf.layers.dense({ units: numClasses, activation: "softmax", ...inputOpt() }));
      // Learn a bit faster than TF's default so small datasets get a good
      // score in a few dozen rounds
      this.model.compile({
        loss: "categoricalCrossentropy",
        optimizer: tf.train.adam(0.01),
        metrics: ["accuracy"],
      });
      return notes;
    }
    // Rows of numbers in, the shape the model expects out
    toInput(X) {
      const flat = tf.tensor2d(X);
      if (!this.imageShape) return flat;
      const shaped = flat.reshape([X.length, this.imageShape[0], this.imageShape[1], 1]);
      flat.dispose();
      return shaped;
    }
    async train(X, Y_onehot, epochs, batchSize, onEpoch, shouldStop) {
      const xs = this.toInput(X);
      const ys = tf.tensor2d(Y_onehot);
      this.history = { loss: [], acc: [] };
      await this.model.fit(xs, ys, {
        epochs,
        batchSize,
        validationSplit: 0.1,
        // TF's own yielding waits on requestAnimationFrame, which browsers
        // pause in background tabs, so training froze if the student switched
        // tabs. Yield with a timer after each epoch instead.
        yieldEvery: "never",
        callbacks: {
          onEpochEnd: async (epoch, logs) => {
            this.history.loss.push(+(logs.loss || 0).toFixed(4));
            this.history.acc.push(+(logs.acc || logs.accuracy || 0).toFixed(4));
            if (onEpoch) onEpoch(epoch + 1, epochs, logs);
            // The Stop button ends training after the round it's on
            if (shouldStop?.()) this.model.stopTraining = true;
            await new Promise((r) => setTimeout(r, 0));
          },
        },
      });
      xs.dispose();
      ys.dispose();
    }
    // Chance of each answer for many rows at once (one array per row)
    predictMany(X) {
      if (!this.model) throw new Error("Train the network before using it");
      return tf.tidy(() => this.model.predict(this.toInput(X)).arraySync());
    }
    predict(x) {
      return this.predictMany([x])[0];
    }
  }

  // ── RL Grid World Agent ───────────────────────────────────────────────────
  // Points the robot gets. The "give reward" block changes these.
  const DEFAULT_REWARDS = { goal: 10, wall: -1, step: -0.1 };

  class GridWorldAgent {
    constructor(gridSize, rewards = DEFAULT_REWARDS) {
      this.gridSize = gridSize;
      this.rewards = { ...DEFAULT_REWARDS, ...rewards };
      this.qTable = {};
      this.goalPos = [gridSize - 1, gridSize - 1];
      this.startPos = [0, 0];
      this.walls = [
        [1, 1],
        [1, 2],
        [2, 1],
        [gridSize - 2, gridSize - 3],
      ].filter((w) => w[0] < gridSize && w[1] < gridSize);
    }
    _stateKey(pos) {
      return `${pos[0]},${pos[1]}`;
    }
    _getQ(state, action) {
      return (this.qTable[state] || {})[action] || 0;
    }
    _setQ(state, action, val) {
      if (!this.qTable[state]) this.qTable[state] = {};
      this.qTable[state][action] = val;
    }
    _isWall(pos) {
      return this.walls.some((w) => w[0] === pos[0] && w[1] === pos[1]);
    }
    _step(pos, action) {
      const moves = [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ]; // right, left, down, up
      const [dr, dc] = moves[action];
      const newPos = [pos[0] + dr, pos[1] + dc];
      if (
        newPos[0] < 0 ||
        newPos[0] >= this.gridSize ||
        newPos[1] < 0 ||
        newPos[1] >= this.gridSize ||
        this._isWall(newPos)
      ) {
        return { newPos: pos, reward: this.rewards.wall, done: false }; // wall or edge
      }
      const atGoal =
        newPos[0] === this.goalPos[0] && newPos[1] === this.goalPos[1];
      return { newPos, reward: atGoal ? this.rewards.goal : this.rewards.step, done: atGoal };
    }
    train(episodes, onProgress) {
      let eps = 0.9,
        gamma = 0.9,
        alpha = 0.1;
      const rewardHist = [];
      for (let ep = 0; ep < episodes; ep++) {
        let pos = [...this.startPos];
        let total = 0;
        for (let step = 0; step < this.gridSize * this.gridSize * 4; step++) {
          const state = this._stateKey(pos);
          const action =
            Math.random() < eps
              ? Math.floor(Math.random() * 4)
              : [0, 1, 2, 3].reduce(
                  (a, act) =>
                    this._getQ(state, act) > this._getQ(state, a) ? act : a,
                  0,
                );
          const { newPos, reward, done } = this._step(pos, action);
          const nextState = this._stateKey(newPos);
          const maxNextQ = Math.max(
            ...[0, 1, 2, 3].map((a) => this._getQ(nextState, a)),
          );
          const newQ =
            this._getQ(state, action) +
            alpha * (reward + gamma * maxNextQ - this._getQ(state, action));
          this._setQ(state, action, newQ);
          pos = newPos;
          total += reward;
          if (done) break;
        }
        rewardHist.push(total);
        eps = Math.max(0.05, eps * 0.995);
        if (onProgress && ep % 20 === 0)
          onProgress(ep + 1, episodes, rewardHist);
      }
      return rewardHist;
    }
    getBestPath() {
      const path = [];
      let pos = [...this.startPos];
      for (let i = 0; i < this.gridSize * this.gridSize * 2; i++) {
        path.push([...pos]);
        if (pos[0] === this.goalPos[0] && pos[1] === this.goalPos[1]) break;
        const state = this._stateKey(pos);
        const action = [0, 1, 2, 3].reduce(
          (a, act) => (this._getQ(state, act) > this._getQ(state, a) ? act : a),
          0,
        );
        const { newPos } = this._step(pos, action);
        if (this._stateKey(newPos) === state) break;
        pos = newPos;
      }
      return path;
    }
  }

  // ── Execution Context ─────────────────────────────────────────────────────
  const createContext = () => ({
    dataset: null,
    trainData: null,
    testData: null,
    models: {},
    agents: {},
    variables: {},
    lastAccuracy: null,
    lastPrediction: null,
    lastPredConfidence: null,
    currentImage: null,
    stopped: false,
  });

  // ── Block Executor ────────────────────────────────────────────────────────
  const V = NB.VISUALIZER;
  const G = NB.GAMIFICATION;

  async function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  // Finds the model a block names. If that name doesn't exist we fall back
  // to the most recently created model of the right kind and say so.
  // The pickers' defaults ("my model", and "model 1"/"model 2" in compare)
  // mean "the model I made", as do the names older versions of the blocks
  // started with, so falling back from these happens quietly.
  const DEFAULT_MODEL_NAMES = new Set([
    "my model", "model 1", "model 2",
    "myKNN", "myTree", "myReg", "myLogReg", "myKMeans", "myNN",
  ]);

  function findModel(ctx, name, wantType) {
    const fits = (m) => m && (!wantType || m.type === wantType);
    if (fits(ctx.models[name])) return ctx.models[name];
    const order = ctx.modelOrder || [];
    for (let i = order.length - 1; i >= 0; i--) {
      const m = ctx.models[order[i]];
      if (fits(m)) {
        if (!DEFAULT_MODEL_NAMES.has(name)) {
          V.log(`ℹ️ There's no model called "${name}", so I used "${order[i]}", the one you made last.`, "info");
        }
        return m;
      }
    }
    return null;
  }

  function nameOf(ctx, mdl, fallback) {
    return (mdl && Object.keys(ctx.models).find((k) => ctx.models[k] === mdl)) || fallback;
  }

  // What a model gives back: "answer" (a kind, like setosa), "number" (like a
  // price) or "groups" (K-Means). Train & Test blocks behave a bit differently.
  function modelKind(mdl) {
    if (mdl.type === "reg") return "number";
    if (mdl.type === "kmeans") return "groups";
    return "answer";
  }

  function isTrained(mdl) {
    switch (mdl.type) {
      case "nn": return !!(mdl.net?.model && mdl.labels);
      case "knn": return mdl.clf.trainX.length > 0;
      case "tree": return !!mdl.clf.tree;
      case "reg": return !!mdl.clf.weights;
      case "logreg": return mdl.clf.classifiers.length > 0;
      case "kmeans": return mdl.clf.labels.length > 0;
      default: return false;
    }
  }

  // Charts need a column that exists and holds numbers. Column numbers start
  // at 0, so when one doesn't work, list the ones that do.
  function chartColumn(ctx, rows, raw, allowed) {
    const headers = ctx.dataset?.headers || [];
    const given = String(raw ?? "").trim();
    const c = given === "" ? NaN : Number(given);
    const isNumberColumn = (i) => rows.every((r) => r[i] !== "" && r[i] != null && !isNaN(+r[i]));
    const choices = allowed.filter(isNumberColumn);
    if (choices.includes(c)) return c;
    const list = choices.length <= 8
      ? choices.map((i) => `${i} (${headers[i]})`).join(", ")
      : `0 to ${choices[choices.length - 1]}`;
    const why = Number.isInteger(c) && c >= 0 && c < headers.length
      ? `Column ${c} (${headers[c]}) ${isNumberColumn(c) ? "isn't one this model looks at" : "has words in it, so it can't go on a chart"}.`
      : given === "" ? "A column box is empty." : `There's no column ${given}. Column numbers start at 0.`;
    V.log(`⚠️ ${why} You can use: ${list}.`, "warn");
    return null;
  }

  // A model only knows the data it practiced on. Testing it on a different
  // dataset gives nonsense, so say so instead.
  function sameData(ctx, mdl, name) {
    const was = mdl.trainedOn;
    const now = ctx.dataset;
    if (!was || !now || (was.name === now.name && was.columns === now.headers.join("|"))) return true;
    V.log(
      was.name === now.name
        ? `⚠️ "${name}" learned before the columns changed. Train it again so it uses the new columns.`
        : `⚠️ "${name}" learned from ${was.name}, but now ${now.name} is loaded. Train it again on this data first.`,
      "warn",
    );
    return false;
  }

  // What a model learned from, so testing it on different data can be caught
  function trainedOnNow(ctx) {
    return { name: ctx.dataset?.name, columns: (ctx.dataset?.headers || []).join("|") };
  }

  function argmax(arr) {
    let best = 0;
    arr.forEach((v, i) => { if (v > arr[best]) best = i; });
    return best;
  }

  // One interface for every model: predict one row, many rows, or the chance
  // of each answer. Neural networks answer through TensorFlow; the rest
  // through their own classes.
  function asPredictor(mdl) {
    if (mdl.type === "nn") {
      const toProbs = (p) => Object.fromEntries(mdl.labels.map((l, i) => [l, p[i] || 0]));
      return {
        predictMany: (X) => mdl.net.predictMany(X).map((p) => mdl.labels[argmax(p)]),
        predict: (x) => mdl.labels[argmax(mdl.net.predict(x))],
        predictProbs: (x) => toProbs(mdl.net.predict(x)),
      };
    }
    if (mdl.type === "reg") {
      const pick = (x) => (mdl.featureIndices || x.map((_, i) => i)).map((i) => +x[i]);
      return {
        predictMany: (X) => X.map((x) => mdl.clf.predict(pick(x))),
        predict: (x) => mdl.clf.predict(x),
        predictProbs: null,
      };
    }
    return {
      predictMany: (X) => X.map((x) => mdl.clf.predict(x)),
      predict: (x) => mdl.clf.predict(x),
      predictProbs: mdl.clf.predictProbs ? (x) => mdl.clf.predictProbs(x) : null,
    };
  }

  // True when the last column holds numbers with lots of different values,
  // like prices. Those need linear regression, not a model that picks a kind.
  function looksLikeNumberAnswers(rows) {
    const ys = rows.map((r) => r[r.length - 1]);
    return ys.every((y) => y !== "" && !isNaN(+y)) && new Set(ys.map(String)).size > 20;
  }

  // Trains a neural network on the practice data, round by round.
  async function trainNetwork(ctx, mdl, name, rows) {
    if (looksLikeNumberAnswers(rows)) {
      V.log("⚠️ Neural networks here sort things into kinds, but this data's answer is a number (like a price). Try linear regression instead.", "warn");
      return false;
    }
    const { X, Y } = getXY(rows);
    if (X.some((x) => x.some((v) => isNaN(v)))) {
      V.log("⚠️ Some clue columns have words in them. Neural networks need numbers, so try a dataset with number columns.", "warn");
      return false;
    }
    const labels = [...new Set(Y.map(String))].sort();
    const labelIdx = Object.fromEntries(labels.map((l, i) => [l, i]));
    const Y_onehot = Y.map((y) => labels.map((_, i) => (i === labelIdx[String(y)] ? 1 : 0)));
    const rounds = Math.max(1, Math.min(500, +mdl.rounds || 30));
    const batch = Math.min(32, X.length);

    V.log(`🏋️ Training "${name}" for ${rounds} rounds on ${X.length} practice examples...`, "info");
    const imageShape = ctx.dataset?.image ? [ctx.dataset.image.height, ctx.dataset.image.width] : null;
    if (mdl.net.usesPictures() && !imageShape) {
      V.log('⚠️ Conv and pool layers look at pictures. Load "Shapes (pictures)" to use them, or take them out of the network.', "warn");
      return false;
    }
    const notes = mdl.net.build(X[0].length, labels.length, imageShape);
    [...new Set(notes)].forEach((note) => V.log(`ℹ️ Skipped a layer: ${note}.`, "info"));
    if (!mdl.net.specs.length) {
      V.log("ℹ️ This network has no layers inside it yet, so it's just the answer layer. Try adding a linear layer and a ReLU.", "info");
    }
    V.log(`🧠 Network: ${mdl.net.describe(labels.length)}. The last layer picks between the ${labels.length} answers.`, "info");
    await mdl.net.train(X, Y_onehot, rounds, batch, (ep, total, logs) => {
      if (ep % Math.max(1, Math.floor(total / 5)) === 0 || ep === total) {
        V.log(`Round ${ep}/${total}: mistakes ${(logs.loss || 0).toFixed(3)}`, "info");
      }
    }, () => ctx.stopped);
    if (ctx.stopped) return false;
    mdl.labels = labels;
    mdl.inputDim = X[0].length;
    mdl.trainedOn = trainedOnNow(ctx);
    const practice = mdl.net.history.acc.slice(-1)[0] || 0;
    V.log(`✅ Training done! Practice score: ${Math.round(practice * 100)}%`, "success");
    G.trackStat("nn_trained");
    G.awardXP(30, "Neural network trained");
    return true;
  }

  function rememberModel(ctx, name) {
    ctx.modelOrder = (ctx.modelOrder || []).filter((n) => n !== name);
    ctx.modelOrder.push(name);
  }

  // Number boxes keep to the range their block allows. A box left empty or
  // holding something outside that range gets fixed, with a note saying so.
  function readNumbers(block) {
    const values = {};
    (NB.getBlockDef(block.defId)?.label || []).forEach((item) => {
      if (item?.type !== "number") return;
      if (block.inputs?.[item.name] === undefined) {
        values[item.name] = item.default ?? item.min ?? 0;
        return;
      }
      const given = String(block.inputs[item.name] ?? "").trim();
      const v = given === "" ? NaN : Number(given);
      const lo = item.min ?? -Infinity;
      const hi = item.max ?? Infinity;
      const wholeOnly = !(item.step && item.step % 1);
      let fixed = isNaN(v) ? (item.default ?? lo) : Math.min(hi, Math.max(lo, v));
      if (wholeOnly) fixed = Math.round(fixed);
      values[item.name] = fixed;
      if (fixed === v) return;
      if (given === "") V.log(`ℹ️ A number box was empty, so I used ${fixed}.`, "info");
      else if (!isNaN(v) && v >= lo && v <= hi) V.log(`ℹ️ ${given} isn't a whole number, so I used ${fixed}.`, "info");
      else V.log(`ℹ️ ${given} doesn't fit in that box (it takes ${lo} to ${hi}), so I used ${fixed}.`, "info");
    });
    return values;
  }

  // A model's name from its create block, never blank
  function cleanName(value, fallback) {
    return String(value ?? "").trim() || fallback;
  }

  // Robots work like models: the picker's default, or a name that doesn't
  // exist, means the newest robot.
  const DEFAULT_ROBOT_NAMES = new Set(["my robot", "myRobot", "myAgent"]);

  function findRobot(ctx, name) {
    if (name && ctx.agents[name]) return { robot: ctx.agents[name], name };
    const order = ctx.robotOrder || [];
    const newest = order[order.length - 1];
    if (!newest) return null;
    if (name && !DEFAULT_ROBOT_NAMES.has(name)) {
      V.log(`ℹ️ There's no robot called "${name}", so I used "${newest}".`, "info");
    }
    return { robot: ctx.agents[newest], name: newest };
  }

  // The Words blocks. Each one gets text that isn't empty.
  async function runWordBlock(id, inp) {
    const text = String(inp.text);
    if (id === "analyze_sentiment") {
      await sleep(300);
      const result = analyzeSentiment(text);
      V.showSentimentResult(text, result.sentiment, result.score);
      V.log(
        result.sentiment === "neutral"
          ? "😐 It doesn't sound happy or sad. It found no happy or sad words."
          : `${result.sentiment === "positive" ? "😊 It sounds happy" : "😢 It sounds sad"} (${Math.round(result.score * 100)}% sure)`,
        "info",
      );
      G.trackStat("sentiments_analyzed");
    } else if (id === "tokenize_text") {
      const tokens = text.trim().split(/\s+/).filter(Boolean);
      V.showTokens(tokens);
      V.log(
        `✂️ Split into ${tokens.length === 1 ? "1 word" : `${tokens.length} words`}: ${tokens.slice(0, 5).join(" · ")}${tokens.length > 5 ? " ..." : ""}`,
        "info",
      );
    } else if (id === "classify_spam") {
      await sleep(200);
      const result = classifySpam(text);
      const label = result.isSpam ? "🚨 Looks like spam" : "✅ Looks normal";
      const color = result.isSpam ? "#EF4444" : "#10B981";
      const sure = Math.round(result.confidence * 100);
      V.showVisualization(
        `<div class="spam-card"><div class="spam-result" style="color:${color};font-size:2rem;font-weight:900">${label}</div><div class="spam-confidence">${sure}% sure</div><div class="spam-text">"${escText(text.slice(0, 80))}"</div></div>`,
      );
      V.log(`📧 ${result.isSpam ? "Looks like spam" : "Looks like a normal message"} (${sure}% sure)`, "info");
    } else if (id === "word_frequency") {
      // Letters from any language count; punctuation doesn't
      const words = text
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s']/gu, " ")
        .split(/\s+/)
        .filter(Boolean);
      const freq = {};
      words.forEach((w) => (freq[w] = (freq[w] || 0) + 1));
      if (!words.length) {
        V.log("⚠️ There are no words in that text to count, only symbols.", "warn");
        return;
      }
      V.showWordFrequency(freq);
      const kinds = Object.keys(freq).length;
      V.log(`📊 Counted ${words.length} words, ${kinds === 1 ? "all the same word" : `${kinds} different ones`}`, "info");
    } else if (id === "encode_text") {
      // One number per character, emoji included
      const chars = [...text];
      const codes = chars.map((c) => c.codePointAt(0));
      V.showVisualization(
        `<div class="encode-display"><div class="enc-title">🔢 "${escText(text)}" as numbers</div><div class="enc-pairs">${chars.map((c, i) => `<div class="enc-pair"><span class="enc-char">'${escText(c)}'</span><span class="enc-arrow">→</span><span class="enc-code">${codes[i]}</span></div>`).join("")}</div></div>`,
      );
      V.log(`🔢 "${text}" as numbers: [${codes.join(", ")}]`, "info");
    }
  }

  async function executeBlock(block, ctx, speed) {
    if (block.defId !== "when_run") ctx.blocksRun = (ctx.blocksRun || 0) + 1;
    if (ctx.stopped) return;
    const id = block.defId;
    // A copy, so tidying a value here never changes the block itself
    let inp = { ...block.inputs };
    const delay = Math.max(50, 600 - speed * 100);
    const problemsBefore = V.problems();
    Object.assign(inp, readNumbers(block));

    // Highlight current block
    document
      .querySelectorAll(".workspace-block")
      .forEach((el) => el.classList.remove("executing"));
    const blockEl = document.querySelector(`[data-block-id="${block.id}"]`);
    if (blockEl) blockEl.classList.add("executing");

    await sleep(delay);

    switch (id) {
      // ── DATA ──
      case "load_dataset": {
        let ds = null;
        const datasetName = inp.dataset || "Iris Flowers";
        if (datasetName === "Custom CSV") {
          // Check this specific block instance first, then fallback
          ds =
            block.customDataset ||
            block.inputs?.customDataset ||
            window.NB_CUSTOM_DATASET ||
            null;
          if (!ds) {
            V.log(
              "⚠️ No custom dataset loaded for this block. Click 'Select CSV' to choose one from Kaggle.",
              "warn",
            );
            break;
          }
          ds = tidyCustomData({
            name: ds.name || "Custom CSV",
            headers: ds.headers || [],
            data: ds.data || [],
            answerColumn: ds.answerColumn,
          });
        } else if (datasetName === "My drawings") {
          ds = drawingsDataset(block.inputs?.drawings);
          if (ds.kinds.length < 2) {
            V.log('⚠️ Draw at least 2 kinds of pictures first. Click "✏️ Draw" on the load block.', "warn");
            break;
          }
          const few = ds.kinds.filter((k) => k.pics.length < 5).map((k) => k.name);
          if (few.length) {
            ds.notes = [`ℹ️ ${few.join(" and ")} ${few.length === 1 ? "has" : "have"} fewer than 5 drawings. More drawings help your model learn.`];
          }
        } else if (datasetName === "My table") {
          const table = block.inputs?.table;
          const headers = (table?.headers || []).map((h, i) => String(h ?? "").trim() || `column ${i + 1}`);
          const rows = (table?.rows || []).filter((r) => Array.isArray(r) && r.some((v) => String(v ?? "").trim() !== ""));
          if (headers.length < 2 || rows.length < 2) {
            V.log('⚠️ Your table needs at least 2 columns and 2 rows. Click "✏️ Edit table" on the load block.', "warn");
            break;
          }
          ds = tidyCustomData(
            { name: "My table", headers, data: rows.map((r) => headers.map((_, i) => r[i] ?? "")), answerColumn: headers[headers.length - 1] },
            'It\'s the last column of your table. To guess a different one, use "make … the answer".',
          );
        } else {
          ds = DATASETS[datasetName];
        }
        if (!ds) {
          V.log(`❌ Dataset "${datasetName}" not found`, "error");
          break;
        }
        const notes = ds.notes || [];
        ctx.dataset = JSON.parse(JSON.stringify({ ...ds, notes: undefined }));
        ctx.trainData = null;
        ctx.testData = null;
        const displayName =
          datasetName === "Custom CSV" ? ds.name || "Custom CSV" : datasetName;
        if (datasetName === "My drawings") {
          V.log(`✅ Loaded your drawings: ${ds.data.length} pictures of ${ds.kinds.map((k) => k.name).join(", ")}`, "success");
          (ds.notes || []).forEach((note) => V.log(note, "info"));
          G.trackDataset(displayName);
          break;
        }
        V.log(
          ds.image
            ? `✅ Loaded "${displayName}": ${ds.data.length} pictures, ${ds.image.width}×${ds.image.height} pixels each`
            : `✅ Loaded "${displayName}": ${ds.data.length} rows, ${ds.headers.length} columns`,
          "success",
        );
        notes.forEach((note) => V.log(note, "info"));
        if (!ds.data.length || ds.headers.length < 2) {
          V.log(`⚠️ This file has no ${ds.data.length ? "clue columns" : "rows"} the models can use. Try a different file, or a different answer column.`, "warn");
          break;
        }
        G.trackDataset(displayName);
        break;
      }
      case "show_dataset":
        if (!ctx.dataset) {
          V.log("⚠️ Load a dataset first!", "warn");
          break;
        }
        if (ctx.dataset.image) V.showPictureGrid(ctx.dataset);
        else V.showDatasetPreview(ctx.dataset);
        break;
      case "show_correlation_heatmap": {
        if (!ctx.dataset) {
          V.log("⚠️ Load a dataset first!", "warn");
          break;
        }
        if (ctx.dataset.image) {
          V.log('⚠️ This dataset is pictures, so a chart of 256 pixel columns wouldn\'t tell you much. Use "show the data" to look at the pictures instead.', "warn");
          break;
        }
        const { headers, matrix } = computeCorrelationMatrix(ctx.dataset);
        if (headers.length < 2) {
          V.log(
            "⚠️ Need at least 2 numeric columns for a correlation heatmap!",
            "warn",
          );
          break;
        }
        V.showCorrelationHeatmap(headers, matrix);
        V.log(
          `🔥 Correlation heatmap shown (${headers.length} numeric columns)`,
          "info",
        );
        break;
      }
      case "split_data": {
        if (!ctx.dataset) {
          V.log("⚠️ Load a dataset first!", "warn");
          break;
        }
        if (ctx.dataset.data.length < 4) {
          V.log(`⚠️ There are only ${ctx.dataset.data.length} rows, too few to split into practice and test. Use more data.`, "warn");
          break;
        }
        const splits = splitData(ctx.dataset, inp.ratio);
        ctx.trainData = splits.train;
        ctx.testData = splits.test;
        V.log(
          `✂️ Split: ${splits.train.length} for practice, ${splits.test.length} for the test`,
          "info",
        );
        break;
      }
      case "normalize_data": {
        if (!ctx.dataset) {
          V.log("⚠️ Load a dataset first!", "warn");
          break;
        }
        // One scale from all the rows, used on the practice and test rows too
        const scale = makeScaler(ctx.dataset);
        ctx.dataset = { ...ctx.dataset, data: ctx.dataset.data.map(scale), normalized: true };
        if (ctx.trainData) ctx.trainData = ctx.trainData.map(scale);
        if (ctx.testData) ctx.testData = ctx.testData.map(scale);
        V.log("📏 Scaled every number column to 0–1", "success");
        break;
      }
      case "shuffle_dataset": {
        if (!ctx.dataset) {
          V.log("⚠️ Load a dataset first!", "warn");
          break;
        }
        ctx.dataset.data = shuffled(ctx.dataset.data);
        if (ctx.trainData) ctx.trainData = shuffled(ctx.trainData);
        if (ctx.testData) ctx.testData = shuffled(ctx.testData);
        V.log("🔀 Shuffled the rows!", "success");
        break;
      }
      case "filter_dataset": {
        if (!ctx.dataset) {
          V.log("⚠️ Load a dataset first!", "warn");
          break;
        }
        const colName = String(inp.col ?? "").trim();
        let colIdx = ctx.dataset.headers.indexOf(colName);
        if (colIdx < 0) colIdx = ctx.dataset.headers.findIndex((h) => String(h).toLowerCase() === colName.toLowerCase());
        if (colIdx < 0) {
          V.log(`⚠️ There's no column called "${colName}". This data's columns are: ${ctx.dataset.headers.join(", ")}`, "warn");
          break;
        }
        const opFn = {
          "=": (a, b) => String(a) === String(b),
          "≠": (a, b) => a != b,
          ">": (a, b) => +a > +b,
          "<": (a, b) => +a < +b,
        };
        const fn = opFn[inp.op] || opFn["="];
        const value = String(inp.val ?? "").trim();
        const keepRow = (r) => fn(r[colIdx], value);
        const before = ctx.dataset.data.length;
        const kept = ctx.dataset.data.filter(keepRow);
        if (!kept.length) {
          V.log(`⚠️ No rows have ${ctx.dataset.headers[colIdx]} ${inp.op} ${value}, so I kept every row. Check the spelling.`, "warn");
          break;
        }
        ctx.dataset.data = kept;
        if (ctx.trainData) ctx.trainData = ctx.trainData.filter(keepRow);
        if (ctx.testData) ctx.testData = ctx.testData.filter(keepRow);
        V.log(`🔍 Kept ${kept.length} of ${before} rows`, "info");
        break;
      }

      // ── MACHINE LEARNING ──
      case "create_knn": {
        inp.model = cleanName(inp.model, "myKNN");
        ctx.models[inp.model] = {
          type: "knn",
          clf: new KNNClassifier(+inp.k),
          k: +inp.k,
        };
        V.log(
          `🔵 Created KNN "${inp.model}": ${inp.k} neighbors will vote`,
          "success",
        );
        rememberModel(ctx, inp.model);
        break;
      }
      case "create_decision_tree": {
        inp.model = cleanName(inp.model, "myTree");
        const depth = inp.depth ?? 5;
        ctx.models[inp.model] = {
          type: "tree",
          clf: new DecisionTreeClassifier(depth),
        };
        V.log(`🌳 Created Decision Tree "${inp.model}": it can ask up to ${depth === 1 ? "1 question" : `${depth} questions`}`, "success");
        rememberModel(ctx, inp.model);
        break;
      }
      case "create_linear_reg": {
        inp.model = cleanName(inp.model, "myReg");
        // store feature/label spec on the model for later use
        const featuresSpec = inp.features ?? null;
        const labelSpec = inp.label ?? null;
        ctx.models[inp.model] = {
          type: "reg",
          clf: new LinearRegression(),
          featuresSpec,
          labelSpec,
        };
        V.log(`📈 Created Linear Regression "${inp.model}"`, "success");
        rememberModel(ctx, inp.model);
        break;
      }
      case "create_logistic_reg": {
        inp.model = cleanName(inp.model, "myLogReg");
        ctx.models[inp.model] = {
          type: "logreg",
          clf: new LogisticRegression(),
        };
        V.log(`📊 Created Logistic Regression "${inp.model}"`, "success");
        rememberModel(ctx, inp.model);
        break;
      }
      case "create_kmeans": {
        inp.model = cleanName(inp.model, "myKMeans");
        ctx.models[inp.model] = {
          type: "kmeans",
          clf: new KMeans(+inp.k),
          k: +inp.k,
        };
        V.log(
          `🎯 Created K-Means "${inp.model}": it will look for ${inp.k} groups`,
          "success",
        );
        rememberModel(ctx, inp.model);
        break;
      }
      case "train_model": {
        if (ctx.buildingNetwork) {
          V.log('⚠️ Put this block under the "neural network" block, not inside it. Only layers go inside.', "warn");
          break;
        }
        const mdl = findModel(ctx, inp.model);
        const modelName = nameOf(ctx, mdl, inp.model);
        if (!mdl) {
          V.log(`❌ There's no model to train yet. Add a model block above this one first!`, "error");
          break;
        }
        const rows = ctx.trainData || ctx.dataset?.data;
        if (!ctx.dataset) {
          V.log("⚠️ Load a dataset first!", "warn");
          break;
        }
        if (!rows || !rows.length) {
          V.log('⚠️ There are no practice rows left to learn from. Did "keep rows where" take them all out?', "warn");
          break;
        }
        if (mdl.type === "nn") {
          if (await trainNetwork(ctx, mdl, modelName, rows)) G.trackStat("models_trained");
          break;
        }
        const hasSpec = mdl.type === "reg" && (mdl.featuresSpec != null || mdl.labelSpec != null);
        if (!hasSpec && rows.some((r) => r.slice(0, -1).some((v) => v === "" || v == null || isNaN(+v)))) {
          V.log('⚠️ Some clue columns have words or empty spots in them, and models need numbers. Use "leave out" to take those columns out.', "warn");
          break;
        }
        if (mdl.type === "kmeans") {
          const X = rows.map((r) => r.slice(0, -1).map(Number));
          V.log(`🏋️ "${modelName}" is looking for ${mdl.k} groups in ${X.length} examples...`, "info");
          await sleep(300);
          mdl.clf.train(X);
          mdl.trainData = rows;
          mdl.trainedOn = trainedOnNow(ctx);
          const counts = {};
          mdl.clf.labels.forEach((l) => (counts[l] = (counts[l] || 0) + 1));
          V.log(
            `✅ Found the groups! ${Object.entries(counts)
              .map(([k, v]) => `Group ${k}: ${v}`)
              .join(", ")}`,
            "success",
          );
        } else if (mdl.type === "reg") {
          // Older saves typed which columns to use; new blocks use every
          // column as a clue to guess the last one
          const width = rows[0].length;
          const headers = ctx.dataset?.headers || [];
          const toIndex = (p) => (/^\d+$/.test(p) ? +p : headers.indexOf(p));
          let featIndices = Array.from({ length: width - 1 }, (_, i) => i);
          let labelIdx = width - 1;
          if (mdl.featuresSpec != null) {
            featIndices = String(mdl.featuresSpec).split(",").map((t) => toIndex(t.trim())).filter((i) => i >= 0 && i < width);
          }
          if (mdl.labelSpec != null && mdl.labelSpec !== "last") labelIdx = toIndex(String(mdl.labelSpec));
          if (!featIndices.length || labelIdx < 0) {
            V.log("⚠️ Couldn't find those columns. Use column numbers or column names.", "warn");
            break;
          }
          if (rows.some((r) => isNaN(+r[labelIdx]))) {
            V.log(`⚠️ Linear regression predicts a number, but "${headers[labelIdx] || "the last column"}" has words in it. Try House Prices, or a model that picks a kind, like KNN.`, "warn");
            break;
          }
          V.log(`🏋️ Training "${modelName}" on ${rows.length} practice examples...`, "info");
          await sleep(300);
          mdl.clf.trainFromRows(rows, featIndices, labelIdx);
          mdl.trainData = rows;
          mdl.trainedOn = trainedOnNow(ctx);
          mdl.featureIndices = featIndices;
          mdl.labelIndex = labelIdx;
          V.log(`✅ Training done for "${modelName}"!`, "success");
        } else {
          const { X, Y } = getXY(rows);
          if (looksLikeNumberAnswers(rows)) {
            V.log("ℹ️ This data's answer is a number with lots of different values, so this model will rarely get it exactly right. Linear regression is a better fit.", "info");
          }
          V.log(`🏋️ Training "${modelName}" on ${X.length} practice examples...`, "info");
          await sleep(300);
          mdl.clf.train(X, Y);
          mdl.trainData = rows;
          mdl.trainedOn = trainedOnNow(ctx);
          V.log(`✅ Training done for "${modelName}"!`, "success");
        }
        G.trackStat("models_trained");
        break;
      }
      case "show_accuracy": {
        if (ctx.buildingNetwork) {
          V.log('⚠️ Put this block under the "neural network" block, not inside it. Only layers go inside.', "warn");
          break;
        }
        const mdl = findModel(ctx, inp.model);
        const modelName = nameOf(ctx, mdl, inp.model);
        if (!mdl) {
          V.log(`❌ There's no model to test yet. Create and train one first!`, "error");
          break;
        }
        if (!isTrained(mdl)) {
          V.log(`⚠️ Train "${modelName}" before testing it.`, "warn");
          break;
        }
        if (!sameData(ctx, mdl, modelName)) break;
        const rows = ctx.testData || ctx.dataset?.data;
        if (!rows || !rows.length) {
          V.log("⚠️ Load a dataset first!", "warn");
          break;
        }
        if (!ctx.testData) {
          V.log('ℹ️ There\'s no test data yet, so this test uses the practice data. Add "split into practice and test" for a fair test.', "info");
        }
        const kind = modelKind(mdl);
        if (kind === "groups") {
          V.log(`⚠️ K-Means finds groups without being told the answers, so there's nothing to grade. Use "show clusters" to look at the groups.`, "warn");
          break;
        }
        await sleep(200);
        if (kind === "number") {
          const labelIdx = mdl.labelIndex ?? rows[0].length - 1;
          const preds = asPredictor(mdl).predictMany(rows);
          const avgOff = preds.reduce((sum, p, i) => sum + Math.abs(p - +rows[i][labelIdx]), 0) / rows.length;
          const column = ctx.dataset?.headers?.[labelIdx] || "the answer";
          const off = Math.round(avgOff * 10) / 10;
          V.log(`🎯 "${modelName}" was off by about ${off} on average (${column}) on ${rows.length} test examples`, "success");
          V.showGuessError(modelName, off, column);
          break;
        }
        const acc = computeAccuracy(asPredictor(mdl), rows);
        ctx.lastAccuracy = acc;
        const right = Math.round(acc * rows.length);
        V.log(`🎯 Test score for "${modelName}": ${Math.round(acc * 100)}% (${right} of ${rows.length} right)`, "success");
        if (rows.length < 20) {
          V.log(`ℹ️ The test only had ${rows.length === 1 ? "1 example" : `${rows.length} examples`}, so each one is worth ${Math.round(100 / rows.length)}% and the score can jump around a lot. Run it again a few times, or try "70% / 30%" for a bigger test.`, "info");
        }
        V.showAccuracyResult(modelName, acc);
        G.trackStat("best_accuracy", Math.round(acc * 100));
        if (acc >= 0.9) G.awardXP(20, "High accuracy!");
        break;
      }
      case "predict_ml": {
        const mdl = findModel(ctx, inp.model);
        const modelName = nameOf(ctx, mdl, inp.model);
        if (!mdl) {
          V.log(`❌ There's no model yet. Create and train one first!`, "error");
          break;
        }
        if (!isTrained(mdl)) {
          V.log(`⚠️ Train "${modelName}" before asking it to predict.`, "warn");
          break;
        }
        if (!sameData(ctx, mdl, modelName)) break;
        const headers = ctx.dataset?.headers || [];
        const codes = ctx.dataset?.codes || {};
        // The columns this model looks at, and the one it guesses
        const used = mdl.type === "reg" && mdl.featureIndices ? mdl.featureIndices : headers.slice(0, -1).map((_, i) => i);
        const answerIdx = mdl.type === "reg" && mdl.labelIndex != null ? mdl.labelIndex : headers.length - 1;
        // Commas split the values, so a word can have spaces ("light green")
        const raw = String(inp.input || "");
        const parts = (raw.includes(",") ? raw.split(",") : raw.split(/\s+/)).map((v) => v.trim()).filter(Boolean);
        let unknown = null;
        let x = parts.map((v, i) => {
          if (v !== "" && !isNaN(+v)) return +v;
          // Words like "red" or "yes" become the number the model learned them as
          const col = headers[used[i]];
          const map = codes[col];
          const word = map && Object.keys(map).find((w) => w.toLowerCase() === v.toLowerCase());
          if (word != null) return map[word];
          if (!unknown) unknown = { v, col, choices: map ? Object.keys(map) : null };
          return NaN;
        });
        const pics = ctx.dataset?.image;
        if (pics && x.length !== pics.width * pics.height && modelKind(mdl) !== "number") {
          // Nobody types 256 pixel numbers, so pick a picture the model hasn't practiced on
          const pool = ctx.testData?.length ? ctx.testData : ctx.dataset.data;
          const row = pool[Math.floor(Math.random() * pool.length)];
          x = row.slice(0, -1).map(Number);
          const truth = row[row.length - 1];
          if (mdl.type === "kmeans") {
            const group = `Group ${mdl.clf.predict(x)}`;
            ctx.lastPrediction = group;
            ctx.lastPredConfidence = null;
            V.showPicturePrediction(x, pics.width, pics.height, group, null, null);
            V.log(`🔮 Picked a test picture of a ${truth}. "${modelName}" puts it in ${group.toLowerCase()}`, "success");
            break;
          }
          const predictor = asPredictor(mdl);
          const guess = predictor.predict(x);
          const probs = predictor.predictProbs ? predictor.predictProbs(x) : null;
          ctx.lastPrediction = guess;
          ctx.lastPredConfidence = probs ? Math.max(...Object.values(probs)) : null;
          V.showPicturePrediction(x, pics.width, pics.height, guess, truth, probs);
          V.log(`🔮 Picked a test picture of a ${truth}. "${modelName}" predicts: ${guess} ${String(guess) === String(truth) ? "✓" : "✗"}`, "success");
          break;
        }
        // Show a word column's value as its word again
        const asWord = (col, value) => {
          const map = codes[col];
          const word = map && Object.keys(map).find((w) => map[w] === +value);
          return word ?? value;
        };
        // The example flower in the block only fits the Iris data. With other
        // data, or an empty box, ask about a real example from the test data.
        const defaultInput = NB.getBlockDef("predict_ml").label.find((it) => it?.name === "input")?.default;
        const typedDefault = raw.replace(/\s/g, "") === String(defaultInput).replace(/\s/g, "");
        let truth = null;
        if (!x.length || (typedDefault && ctx.dataset?.name !== "Iris Flowers")) {
          const pool = ctx.testData?.length ? ctx.testData : ctx.dataset?.data || [];
          if (!pool.length) {
            V.log("⚠️ Load a dataset first!", "warn");
            break;
          }
          const row = pool[Math.floor(Math.random() * pool.length)];
          x = used.map((i) => +row[i]);
          truth = asWord(headers[answerIdx], row[answerIdx]);
          const shown = used.slice(0, 6).map((i) => `${headers[i]} ${asWord(headers[i], row[i])}`).join(", ");
          const more = used.length > 6 ? `, and ${used.length - 6} more` : "";
          V.log(`🔮 Picked an example from the test data: ${shown}${more}`, "info");
          unknown = null;
        }
        const expected = mdl.type === "nn" ? mdl.inputDim
          : mdl.type === "kmeans" ? mdl.clf.centroids[0]?.length
          : used.length;
        if (expected && x.length !== expected) {
          const cols = used.map((i) => headers[i]).filter(Boolean).join(", ");
          V.log(`⚠️ This model looks at ${expected} columns${cols ? ` (${cols})` : ""}, so type ${expected} values, separated by commas.`, "warn");
          break;
        }
        if (unknown) {
          V.log(unknown.choices
            ? `⚠️ I don't know "${unknown.v}" for ${unknown.col}. Try one of: ${unknown.choices.join(", ")}`
            : `⚠️ ${unknown.col} needs a number, not "${unknown.v}".`, "warn");
          break;
        }
        const check = (guess) => (truth == null ? "" : ` (the real answer: ${truth}) ${String(guess) === String(truth) ? "✓" : "✗"}`);
        if (mdl.type === "reg") {
          const guess = Math.round(mdl.clf.predict(x) * 10) / 10;
          const column = headers[answerIdx] || "answer";
          ctx.lastPrediction = guess;
          ctx.lastPredConfidence = null;
          V.log(`🔮 "${modelName}" guesses ${column} = ${guess}${truth == null ? "" : ` (the real answer: ${truth})`}`, "success");
          V.showPredictionCard(String(guess), null, null);
          break;
        }
        if (mdl.type === "kmeans") {
          const group = mdl.clf.predict(x);
          ctx.lastPrediction = `Group ${group}`;
          ctx.lastPredConfidence = null;
          V.log(`🔮 "${modelName}" puts it in group ${group}`, "success");
          V.showPredictionCard(`Group ${group}`, null, null);
          break;
        }
        const predictor = asPredictor(mdl);
        const pred = predictor.predict(x);
        const probs = predictor.predictProbs ? predictor.predictProbs(x) : null;
        ctx.lastPrediction = pred;
        ctx.lastPredConfidence = probs ? Math.max(...Object.values(probs)) : null;
        V.log(`🔮 "${modelName}" predicts: ${pred}${check(pred)}`, "success");
        V.showPredictionCard(String(pred), ctx.lastPredConfidence, probs);
        break;
      }
      case "guess_drawing": {
        const mdl = findModel(ctx, inp.model);
        const modelName = nameOf(ctx, mdl, inp.model);
        if (!mdl) {
          V.log(`❌ There's no model yet. Make one, train it on pictures, then it can guess your drawing.`, "error");
          break;
        }
        const pics = ctx.dataset?.image;
        if (!pics) {
          V.log('⚠️ This block needs a model that learned from pictures. Load "My drawings" or "Shapes (pictures)", then train on it.', "warn");
          break;
        }
        if (!isTrained(mdl)) {
          V.log(`⚠️ Train "${modelName}" first, then it can guess your drawing.`, "warn");
          break;
        }
        if (!sameData(ctx, mdl, modelName)) break;
        if (modelKind(mdl) === "number") {
          V.log(`⚠️ "${modelName}" guesses numbers, not kinds of pictures. Try KNN or a neural network.`, "warn");
          break;
        }
        const kinds = [...new Set(ctx.dataset.data.map((r) => r[r.length - 1]))];
        const drawing = await NB.MYDATA.askDrawing({
          title: `Draw something for "${modelName}" to guess`,
          hint: modelKind(mdl) === "groups" ? "" : `It knows: ${kinds.join(", ")}`,
          size: pics.width,
          isStopped: () => ctx.stopped,
        });
        if (ctx.stopped) break;
        if (!drawing) {
          V.log("ℹ️ The drawing pad was closed, so there was nothing to guess.", "info");
          break;
        }
        if (mdl.type === "kmeans") {
          const group = `Group ${mdl.clf.predict(drawing)}`;
          ctx.lastPrediction = group;
          ctx.lastPredConfidence = null;
          V.showPicturePrediction(drawing, pics.width, pics.height, group, null, null);
          V.log(`🔮 "${modelName}" puts your drawing in ${group.toLowerCase()}`, "success");
          break;
        }
        const predictor = asPredictor(mdl);
        const guess = predictor.predict(drawing);
        const probs = predictor.predictProbs ? predictor.predictProbs(drawing) : null;
        ctx.lastPrediction = guess;
        ctx.lastPredConfidence = probs ? Math.max(...Object.values(probs)) : null;
        V.showPicturePrediction(drawing, pics.width, pics.height, guess, null, probs);
        const sure = ctx.lastPredConfidence != null ? ` (${Math.round(ctx.lastPredConfidence * 100)}% sure)` : "";
        V.log(`🔮 "${modelName}" thinks your drawing is ${/^[aeiou]/i.test(String(guess)) ? "an" : "a"} ${guess}${sure}`, "success");
        break;
      }
      case "drop_column":
      case "set_answer": {
        if (!ctx.dataset) {
          V.log("⚠️ Load a dataset first!", "warn");
          break;
        }
        if (ctx.dataset.image) {
          V.log("⚠️ This data is pictures, and its columns are pixels. Pick a dataset with named columns, like Iris Flowers.", "warn");
          break;
        }
        const headers = ctx.dataset.headers;
        const want = String(inp.col ?? "").trim();
        let c = headers.indexOf(want);
        if (c < 0) c = headers.findIndex((h) => String(h).toLowerCase() === want.toLowerCase());
        if (c < 0) {
          V.log(`⚠️ ${want && want !== "a column" ? `There's no column called "${want}".` : "Pick a column in the block's list."} This data's columns are: ${headers.join(", ")}`, "warn");
          break;
        }
        const last = headers.length - 1;
        const name = headers[c];
        // Changes every copy of the data the same way
        const reshape = (fn) => {
          ctx.dataset = { ...ctx.dataset, headers: fn(headers), data: ctx.dataset.data.map(fn) };
          if (ctx.trainData) ctx.trainData = ctx.trainData.map(fn);
          if (ctx.testData) ctx.testData = ctx.testData.map(fn);
        };
        if (id === "drop_column") {
          if (c === last) {
            V.log(`⚠️ "${name}" is the answer, so it can't be left out. To guess something else, use "make … the answer".`, "warn");
            break;
          }
          if (headers.length <= 2) {
            V.log(`⚠️ "${name}" is the last clue left, and a model needs at least one clue.`, "warn");
            break;
          }
          reshape((row) => row.filter((_, i) => i !== c));
          V.log(`🙈 Left out ${name}. Your models can't see it anymore. Does the test score change?`, "info");
        } else {
          if (c === last) {
            V.log(`🎯 "${name}" is already the answer the models learn to guess.`, "info");
            break;
          }
          const oldAnswer = headers[last];
          reshape((row) => [...row.filter((_, i) => i !== c), row[c]]);
          const codes = { ...(ctx.dataset.codes || {}) };
          const mapAll = (col, fn) => {
            const at = ctx.dataset.headers.indexOf(col);
            const each = (row) => row.map((v, i) => (i === at ? fn(v) : v));
            ctx.dataset = { ...ctx.dataset, data: ctx.dataset.data.map(each) };
            if (ctx.trainData) ctx.trainData = ctx.trainData.map(each);
            if (ctx.testData) ctx.testData = ctx.testData.map(each);
          };
          // A word column that becomes the answer gets its words back
          if (codes[name]) {
            const words = Object.fromEntries(Object.entries(codes[name]).map(([w, n]) => [n, w]));
            mapAll(name, (v) => words[v] ?? v);
            delete codes[name];
          }
          // The old answer is a clue now, and clues must be numbers
          const values = ctx.dataset.data.map((r) => r[r.length - 2]);
          if (values.some((v) => v === "" || v == null || isNaN(+v))) {
            const kinds = [...new Set(values.map(String))].sort();
            codes[oldAnswer] = Object.fromEntries(kinds.map((k, i) => [k, i]));
            mapAll(oldAnswer, (v) => codes[oldAnswer][String(v)]);
            const list = kinds.length <= 4 ? `: ${kinds.map((k, i) => `${k} = ${i}`).join(", ")}` : ` (0 to ${kinds.length - 1})`;
            V.log(`ℹ️ ${oldAnswer} is a clue now, and models need numbers, so its words became numbers${list}.`, "info");
          }
          ctx.dataset = { ...ctx.dataset, codes };
          V.log(`🎯 Your models will now learn to guess ${name}. Every other column is a clue.`, "info");
        }
        break;
      }
      case "show_confusion_matrix": {
        const mdl = findModel(ctx, inp.model);
        const modelName = nameOf(ctx, mdl, inp.model);
        if (!mdl) {
          V.log(`❌ There's no model yet. Create and train one first!`, "error");
          break;
        }
        if (!isTrained(mdl)) {
          V.log(`⚠️ Train "${modelName}" first.`, "warn");
          break;
        }
        if (!sameData(ctx, mdl, modelName)) break;
        if (modelKind(mdl) !== "answer") {
          V.log("⚠️ A confusion matrix needs a model that picks a kind, like KNN or a decision tree.", "warn");
          break;
        }
        const rows = ctx.testData || ctx.dataset?.data;
        if (!rows) {
          V.log("⚠️ Load a dataset first!", "warn");
          break;
        }
        const { matrix, labels } = computeConfusionMatrix(asPredictor(mdl), rows);
        V.showConfusionMatrix(matrix, labels);
        V.log(`📊 Confusion matrix shown for "${modelName}"`, "info");
        break;
      }
      case "compare_models": {
        // A default or missing name stands for one of the two newest models
        const made = [...(ctx.modelOrder || [])].reverse().filter((n) => ctx.models[n]);
        const comparable = made.filter((n) => modelKind(ctx.models[n]) === "answer");
        const newestFirst = comparable.length >= 2 ? comparable : made;
        let n1 = ctx.models[inp.m1] ? inp.m1 : null;
        let n2 = ctx.models[inp.m2] ? inp.m2 : null;
        if (!n2) n2 = newestFirst.find((n) => n !== n1) || null;
        if (!n1) n1 = newestFirst.find((n) => n !== n2) || null;
        if (!n1 || !n2) {
          V.log("⚠️ Compare needs two models. Make two (like a KNN and a decision tree) and train both.", "warn");
          break;
        }
        if (n1 === n2) {
          V.log(`⚠️ Both sides say "${n1}". Pick two different models to compare.`, "warn");
          break;
        }
        [[inp.m1, n1], [inp.m2, n2]].forEach(([asked, used]) => {
          if (asked !== used && !DEFAULT_MODEL_NAMES.has(asked)) {
            V.log(`ℹ️ There's no model called "${asked}", so I used "${used}".`, "info");
          }
        });
        inp = { ...inp, m1: n1, m2: n2 };
        const m1 = ctx.models[n1],
          m2 = ctx.models[n2];
        const untrained = [[inp.m1, m1], [inp.m2, m2]].filter(([, m]) => !isTrained(m)).map(([n]) => `"${n}"`);
        if (untrained.length) {
          V.log(`⚠️ Train ${untrained.join(" and ")} before comparing.`, "warn");
          break;
        }
        if (!sameData(ctx, m1, n1) || !sameData(ctx, m2, n2)) break;
        if (modelKind(m1) !== "answer" || modelKind(m2) !== "answer") {
          V.log("⚠️ Compare works with models that pick a kind, like KNN, a decision tree or a neural network.", "warn");
          break;
        }
        const rows = ctx.testData || ctx.dataset?.data;
        if (!rows) {
          V.log("⚠️ Load a dataset first!", "warn");
          break;
        }
        const a1 = computeAccuracy(asPredictor(m1), rows),
          a2 = computeAccuracy(asPredictor(m2), rows);
        V.showBarChart(
          [inp.m1, inp.m2],
          [Math.round(a1 * 100), Math.round(a2 * 100)],
          "Test scores (%)",
          ["#3B82F6", "#10B981"],
        );
        const winner = a1 === a2 ? "It's a tie!" : `${a1 > a2 ? inp.m1 : inp.m2} wins!`;
        V.log(`⚔️ ${inp.m1}: ${Math.round(a1 * 100)}% vs ${inp.m2}: ${Math.round(a2 * 100)}%. ${winner}`, "info");
        break;
      }
      case "show_clusters": {
        const mdl = findModel(ctx, inp.model, "kmeans");
        const modelName = nameOf(ctx, mdl, inp.model);
        if (!mdl) {
          V.log('⚠️ "show clusters" works with K-Means. Make a K-Means model and train it first.', "warn");
          break;
        }
        const rows = mdl.trainData || ctx.dataset?.data;
        if (!rows || !mdl.clf.labels.length) {
          V.log(`⚠️ Train "${modelName}" first.`, "warn");
          break;
        }
        const clueCols = mdl.clf.centroids[0].map((_, i) => i);
        const cx = chartColumn(ctx, rows, inp.x, clueCols);
        const cy = cx == null ? null : chartColumn(ctx, rows, inp.y, clueCols);
        if (cx == null || cy == null) break;
        V.showClusterPlot(
          rows,
          mdl.clf.labels,
          mdl.clf.centroids,
          cx,
          cy,
          ctx.dataset?.headers,
        );
        V.log(`🗺️ Cluster plot shown for "${modelName}"`, "info");
        break;
      }
      case "show_regression_line": {
        const mdl = findModel(ctx, inp.model, "reg");
        const modelName = nameOf(ctx, mdl, inp.model);
        if (!mdl) {
          V.log('⚠️ "show regression line" works with linear regression. Make a linear regression model and train it first.', "warn");
          break;
        }
        if (!mdl.clf.weights) {
          V.log(`⚠️ Train "${modelName}" first.`, "warn");
          break;
        }
        const rows = mdl.trainData || ctx.testData || ctx.dataset?.data;
        if (!rows || !rows.length) {
          V.log("⚠️ Load a dataset first!", "warn");
          break;
        }
        // determine which feature and label to use for plotting
        const headers = ctx.dataset?.headers;
        const featureIdx = chartColumn(
          ctx,
          rows,
          inp.x,
          mdl.featureIndices?.length ? mdl.featureIndices : rows[0].slice(0, -1).map((_, i) => i),
        );
        if (featureIdx == null) break;
        const labelIdx =
          typeof mdl.labelIndex !== "undefined"
            ? mdl.labelIndex
            : rows[0].length - 1;
        const xCol = featureIdx;
        const yCol = labelIdx;
        const points = rows.map((r) => ({ x: +r[xCol], y: +r[yCol] }));
        // The model only sees its own feature columns, so give it just those
        const predictor = asPredictor(mdl);
        const line = buildRegressionLine(rows, { predict: (f) => predictor.predictMany([f])[0] }, xCol);
        V.showRegressionLine(
          points,
          line,
          headers?.[xCol] || `Col ${xCol}`,
          headers?.[yCol] || "Target",
          modelName,
        );
        V.log(`📈 Regression line chart shown for "${modelName}"`, "info");
        break;
      }
      case "show_roc_curve": {
        const mdl = findModel(ctx, inp.model, "logreg");
        const modelName = nameOf(ctx, mdl, inp.model);
        if (!mdl) {
          V.log('⚠️ "show ROC curve" works with logistic regression. Make a logistic regression model and train it first.', "warn");
          break;
        }
        if (!isTrained(mdl)) {
          V.log(`⚠️ Train "${modelName}" first.`, "warn");
          break;
        }
        if (!sameData(ctx, mdl, modelName)) break;
        const rows = ctx.testData || ctx.dataset?.data;
        if (!rows || !rows.length) {
          V.log("⚠️ Load and split a dataset first!", "warn");
          break;
        }
        const roc = computeROC(mdl.clf, rows);
        if (!roc) {
          V.log(
            "⚠️ An ROC curve needs a yes-or-no answer (like survived: 0 or 1), with both answers in the test data.",
            "warn",
          );
          break;
        }
        V.showROCCurve(
          roc.fpr,
          roc.tpr,
          roc.auc,
          modelName,
          roc.posClass,
          roc.negClass,
          !roc.binary,
        );
        const aucPct = Math.round(roc.auc * 100);
        V.log(
          `📉 ROC curve for "${modelName}": the area under it (AUC) is ${aucPct}%${!roc.binary ? `, for "${roc.posClass}" against everything else` : ""}`,
          "success",
        );
        break;
      }

      // ── NEURAL NETWORKS ──
      case "neural_network": {
        const name = cleanName(inp.model, "myNN");
        const rounds = Math.max(1, Math.min(300, Math.round(+inp.rounds) || 50));
        ctx.models[name] = { type: "nn", net: new TFNeuralNetwork(name), rounds };
        ctx.buildingNetwork = ctx.models[name];
        V.log(`🧠 Building neural network "${name}"...`, "info");
        rememberModel(ctx, name);
        break;
      }
      case "linear_layer":
      case "relu_layer":
      case "dropout_layer":
      case "conv_layer":
      case "pool_layer": {
        const net = ctx.buildingNetwork?.net;
        if (!net) {
          V.log('⚠️ Layer blocks go inside a "neural network" block. Drag this layer into the network\'s mouth.', "warn");
          break;
        }
        if (id === "linear_layer") {
          const units = Math.max(1, Math.min(256, Math.round(+inp.units) || 16));
          net.addDenseLayer(units, undefined);
          V.log(`➕ Linear layer with ${units === 1 ? "1 neuron" : `${units} neurons`}`, "info");
        } else if (id === "relu_layer") {
          net.addActivation("relu");
          V.log("➕ ReLU", "info");
        } else if (id === "conv_layer") {
          const filters = Math.max(1, Math.min(32, Math.round(+inp.filters) || 8));
          net.addConv(filters);
          V.log(`➕ Conv layer with ${filters === 1 ? "1 pattern finder" : `${filters} pattern finders`}`, "info");
        } else if (id === "pool_layer") {
          net.addPool();
          V.log("➕ Pool layer: the picture shrinks by half", "info");
        } else {
          const pct = Math.max(0, Math.min(80, +inp.rate || 0));
          net.addDropout(pct / 100);
          V.log(`➕ Dropout: ${pct}% of neurons nap each round`, "info");
        }
        break;
      }
      case "plot_history": {
        const mdl = findModel(ctx, inp.model, "nn");
        const modelName = nameOf(ctx, mdl, inp.model);
        const history = mdl?.net?.history;
        if (!mdl || !history?.loss?.length) {
          V.log("⚠️ Train a neural network first. Only neural networks practice in rounds, so only they have a progress chart.", "warn");
          break;
        }
        V.showLineChart(history, `Training progress: ${modelName}`);
        V.log(`📈 Showing how "${modelName}" improved round by round`, "info");
        break;
      }
      // ── COMPUTER VISION ──
      case "load_image_url": {
        const url = String(inp.url ?? "").trim();
        if (!/^(https?:\/\/|data:image\/)/i.test(url)) {
          V.log("⚠️ That doesn't look like a picture link. Links start with https://", "warn");
          break;
        }
        inp.url = url;
        try {
          await loadImageElement(url);
        } catch (e) {
          V.log(CANT_READ_PICTURE, "warn");
          break;
        }
        ctx.currentImage = inp.url;
        ctx.currentImageLabel = "your picture";
        V.showImageFromDataURL(inp.url, "Your picture");
        V.log("🖼️ Picture loaded from the link", "info");
        break;
      }
      case "load_sample_image": {
        const choice = inp.img === "🏠 House" ? "🍕 Pizza" : inp.img;
        const name = String(choice || "").replace(/^\S+\s/, "");
        const url = SAMPLE_IMAGES[choice];
        try {
          if (!url) throw new Error("unknown sample");
          await loadImageElement(url);
          ctx.currentImage = url;
          V.showImageFromDataURL(url, `${choice} · photo from Wikimedia Commons`);
          V.log(`📸 Loaded a photo of a ${name.toLowerCase()}`, "info");
        } catch (e) {
          // No internet: draw the emoji instead, so the rest of the program still runs
          ctx.currentImage = makeEmojiImageDataURL(SAMPLE_IMAGE_EMOJIS[choice] || "🖼️", name, "#1a1a2a");
          V.showImageFromDataURL(ctx.currentImage, choice);
          V.log("ℹ️ Couldn't download the photo, so here's a drawing instead. The AI works best on real photos.", "info");
        }
        ctx.currentImageLabel = choice;
        break;
      }
      case "classify_image": {
        if (!ctx.currentImage) {
          V.log("⚠️ Load a picture first!", "warn");
          break;
        }
        const accurate = /accurate|EfficientNet/i.test(inp.model || "");
        let model, img;
        try {
          model = await getMobileNet(accurate);
        } catch (e) {
          V.log("❌ Couldn't download the picture AI. Check your internet connection and try again.", "error");
          break;
        }
        try {
          img = await loadImageElement(ctx.currentImage);
        } catch (e) {
          V.log(CANT_READ_PICTURE, "warn");
          break;
        }
        V.log(`🏷️ Asking MobileNet${accurate ? " (accurate)" : ""} what's in the picture...`, "info");
        let guesses;
        try {
          guesses = await model.classify(img, 3);
        } catch (e) {
          V.log(CANT_READ_PICTURE, "warn");
          break;
        }
        const nice = (g) => g.className.split(",")[0].trim();
        const top = guesses[0];
        const probs = Object.fromEntries(guesses.map((g) => [nice(g), g.probability]));
        ctx.lastPrediction = nice(top);
        ctx.lastPredConfidence = top.probability;
        V.showPhotoPrediction(ctx.currentImage, nice(top), top.probability, probs);
        V.log(
          `✅ MobileNet thinks it's a ${nice(top)} (${Math.round(top.probability * 100)}% sure). Its next guesses: ${guesses.slice(1).map((g) => `${nice(g)} ${Math.round(g.probability * 100)}%`).join(", ")}`,
          "success",
        );
        G.trackStat("images_classified");
        break;
      }
      case "detect_objects": {
        if (!ctx.currentImage) {
          V.log("⚠️ Load a picture first!", "warn");
          break;
        }
        let model, img;
        try {
          model = await getObjectFinder();
        } catch (e) {
          V.log("❌ Couldn't download the object finder. Check your internet connection and try again.", "error");
          break;
        }
        try {
          img = await loadImageElement(ctx.currentImage);
        } catch (e) {
          V.log(CANT_READ_PICTURE, "warn");
          break;
        }
        V.log("🔍 Looking for objects in the picture...", "info");
        let found;
        try {
          found = await model.detect(img);
        } catch (e) {
          V.log(CANT_READ_PICTURE, "warn");
          break;
        }
        V.showDetectionOverlay(ctx.currentImage, found);
        if (!found.length) {
          V.log("🔍 It didn't find anything it knows. It only knows 80 everyday things, like people, cats, dogs, cars and pizza. Flowers and butterflies aren't on its list.", "info");
        } else {
          V.log(`✅ Found ${found.length} ${found.length === 1 ? "thing" : "things"}: ${found.map((d) => `${d.class} ${Math.round(d.score * 100)}%`).join(", ")}`, "success");
        }
        break;
      }
      case "apply_filter": {
        if (!ctx.currentImage) {
          V.log("⚠️ Load an image first!", "warn");
          break;
        }
        const filterMap = {
          grayscale: "grayscale(100%)",
          sepia: "sepia(100%)",
          invert: "invert(100%)",
          blur: "blur(4px)",
          brighten: "brightness(1.5)",
          "high contrast": "contrast(200%)",
        };
        const filter = filterMap[inp.filter] || "none";
        let filtered = null;
        try {
          const img = await loadImageElement(ctx.currentImage);
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const c2 = canvas.getContext("2d");
          c2.filter = filter;
          if (c2.filter === filter || filter === "none") {
            c2.drawImage(img, 0, 0);
            filtered = canvas.toDataURL("image/jpeg", 0.92);
          }
        } catch (e) {
          filtered = null;
        }
        if (filtered) {
          // Keep the filtered pixels, so "classify" looks at the changed picture
          ctx.currentImage = filtered;
          V.showImageFromDataURL(filtered, `${ctx.currentImageLabel || "Picture"}, ${inp.filter} filter`);
          const an = /^[aeiou]/i.test(inp.filter) ? "an" : "a";
          V.log(`🎨 Applied ${an} ${inp.filter} filter. Try classifying it now: does the AI still know what it is?`, "info");
        } else {
          V.showFilteredImage(ctx.currentImage, inp.filter, filter, ctx.currentImageLabel);
          V.log(`🎨 Showing a ${inp.filter} filter (this browser can only show it, so the AI still sees the original)`, "info");
        }
        break;
      }
      case "show_image": {
        if (!ctx.currentImage) {
          V.log("⚠️ Load an image first!", "warn");
          break;
        }
        V.showImageFromDataURL(ctx.currentImage, ctx.currentImageLabel || "");
        break;
      }

      // ── NLP ──
      case "analyze_sentiment":
      case "tokenize_text":
      case "classify_spam":
      case "word_frequency":
      case "encode_text":
        if (!String(inp.text ?? "").trim()) {
          V.log("⚠️ The text box is empty. Type some words in it first.", "warn");
          break;
        }
        await runWordBlock(id, inp);
        break;
      // ── REINFORCEMENT LEARNING ──
      case "create_agent": {
        const name = cleanName(inp.agent, "myRobot");
        ctx.agents[name] = {
          type: "gridworld",
          agent: null,
          env: "Grid World 4×4",
        };
        ctx.robotOrder = (ctx.robotOrder || []).filter((n) => n !== name).concat(name);
        V.log(`🤖 Created a robot named "${name}"`, "success");
        break;
      }
      case "set_env": {
        const found = findRobot(ctx, null);
        if (!found) {
          V.log('⚠️ Create a robot first! Put "create robot named" above this block.', "warn");
          break;
        }
        const agentObj = found.robot;
        agentObj.env = inp.env;
        V.log(`🌍 "${found.name}" will explore: ${inp.env}`, "info");
        // Draw the same walls and goal the robot will practice in
        const world = new GridWorldAgent(String(inp.env).includes("6") ? 6 : 4);
        V.showRLGrid(
          world.gridSize,
          world.startPos,
          world.goalPos,
          world.walls.map((w) => w[0] * world.gridSize + w[1]),
          [],
        );
        break;
      }
      case "set_reward": {
        const found = findRobot(ctx, inp.agent);
        if (!found) {
          V.log('⚠️ Create a robot first! Put "create robot named" above this block.', "warn");
          break;
        }
        const agentObj = found.robot;
        // "hits wall" and "falls off" both mean bumping into the edge of the world
        const key = { "reaches goal": "goal", "hits wall": "wall", "falls off": "wall", "takes a step": "step" }[inp.event];
        if (key) {
          agentObj.rewards = { ...(agentObj.rewards || {}), [key]: +inp.reward || 0 };
        }
        V.log(`🎁 "${found.name}" now gets ${+inp.reward || 0} points when it ${inp.event}`, "info");
        break;
      }
      case "train_agent": {
        const found = findRobot(ctx, inp.agent);
        if (!found) {
          V.log('⚠️ Create a robot first! Put "create robot named" above this block.', "warn");
          break;
        }
        const agentObj = found.robot;
        const size = agentObj.env?.includes("6") ? 6 : 4;
        const rounds = Math.max(10, Math.min(2000, Math.round(+inp.episodes) || 200));
        const agent = new GridWorldAgent(size, agentObj.rewards);
        V.log(`🏃 "${found.name}" is practicing ${rounds} rounds...`, "info");
        await sleep(200);

        const rewards = agent.train(rounds, null);
        agentObj.agent = agent;
        const last = rewards.slice(-20);
        const avgReward = (last.reduce((a, b) => a + b, 0) / last.length).toFixed(1);
        V.log(
          `✅ Practice done! In its last ${last.length} rounds, it scored ${avgReward} points on average`,
          "success",
        );

        // Show reward history chart
        const stride = Math.max(1, Math.floor(rewards.length / 20));
        const plotRewards = rewards.filter((_, i) => i % stride === 0);
        V.showBarChart(
          plotRewards.map((_, i) => `Round ${i * stride + 1}`),
          plotRewards,
          "Points per round",
        );
        G.trackStat("agents_trained");
        G.awardXP(35, "RL agent trained");
        break;
      }
      case "visualize_agent": {
        const found = findRobot(ctx, inp.agent);
        if (!found) {
          V.log('⚠️ Create a robot first! Put "create robot named" above this block.', "warn");
          break;
        }
        const agentObj = found.robot;
        if (!agentObj.agent) {
          V.log(`⚠️ Let "${found.name}" practice first, then watch it.`, "warn");
          break;
        }
        const path = agentObj.agent.getBestPath();
        const size = agentObj.agent.gridSize;
        V.showRLGrid(
          size,
          agentObj.agent.startPos,
          agentObj.agent.goalPos,
          agentObj.agent.walls.map((w) => w[0] * size + w[1]),
          path,
        );
        const end = path[path.length - 1];
        const reached = end[0] === agentObj.agent.goalPos[0] && end[1] === agentObj.agent.goalPos[1];
        V.log(
          reached
            ? `🎬 Watch "${found.name}" reach the goal in ${path.length - 1} steps!`
            : `🎬 "${found.name}" gets stuck after ${path.length - 1} steps. Let it practice more rounds, or check its points.`,
          reached ? "success" : "info",
        );

        // Animate agent moving along path
        for (let i = 1; i < path.length; i++) {
          await sleep(400);
          if (ctx.stopped) break;
          V.showRLGrid(
            size,
            path[i],
            agentObj.agent.goalPos,
            agentObj.agent.walls.map((w) => w[0] * size + w[1]),
            path.slice(0, i),
          );
        }
        break;
      }

      // ── CONTROL ──
      case "when_run":
        break; // hat block, no action
      case "wait": {
        // In small steps, so Stop doesn't have to wait for it
        const until = Date.now() + Math.round(+inp.secs * 1000);
        while (Date.now() < until && !ctx.stopped) await sleep(Math.min(100, until - Date.now()));
        break;
      }
      case "set_var":
        ctx.variables[inp.name] = inp.value;
        V.log(`📦 ${inp.name} = ${inp.value}`, "info");
        break;
      case "print":
        V.log(`📋 ${inp.msg}`, "info");
        break;
      case "stop_all":
        ctx.stopped = true;
        V.log("⛔ Program stopped.", "warn");
        break;

      // ── OUTPUT ──
      case "say":
        V.showSay(inp.msg);
        V.log(`💬 "${inp.msg}"`, "info");
        break;
      case "show_bar_chart": {
        const OLD_NAMES = {
          "class distribution": "how many of each kind",
          "feature means": "average of each column",
          "accuracy history": "test scores of my models",
        };
        const choice = OLD_NAMES[inp.data] || inp.data;
        if (!ctx.dataset && choice !== "test scores of my models") {
          V.log("⚠️ Load a dataset first!", "warn");
          break;
        }
        if (choice === "how many of each kind") {
          V.showClassDistribution(ctx.dataset);
          V.log(`📊 Bar chart: how many rows have each answer (${ctx.dataset.headers[ctx.dataset.headers.length - 1]})`, "info");
          break;
        }
        if (choice === "average of each column" && ctx.dataset.image) {
          V.log('⚠️ This dataset is pictures, so a chart of 256 pixel columns wouldn\'t tell you much. Use "show the data" to look at the pictures instead.', "warn");
          break;
        }
        if (choice === "average of each column") {
          const numCols = ctx.dataset.headers.length - 1;
          const means = Array.from({ length: numCols }, (_, c) => {
            const vals = ctx.dataset.data.map((r) => +r[c]).filter((v) => !isNaN(v));
            return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
          });
          V.showBarChart(ctx.dataset.headers.slice(0, numCols), means, "Average of each column");
          V.log("📊 Bar chart: the average of each column", "info");
          break;
        }
        if (choice === "test scores of my models") {
          const rows = ctx.testData || ctx.dataset?.data;
          // Only models that practiced on the data that's loaded now
          const fitsData = (m) => !m.trainedOn || !ctx.dataset ||
            (m.trainedOn.name === ctx.dataset.name && m.trainedOn.columns === ctx.dataset.headers.join("|"));
          const scored = Object.entries(ctx.models).filter(
            ([, m]) => modelKind(m) === "answer" && isTrained(m) && fitsData(m),
          );
          if (!rows || !scored.length) {
            const elsewhere = Object.values(ctx.models).some((m) => modelKind(m) === "answer" && isTrained(m));
            V.log(elsewhere
              ? "⚠️ Your models learned from a different dataset. Train them again on this data first."
              : "⚠️ Train at least one model that picks a kind (like KNN) first.", "warn");
            break;
          }
          V.showBarChart(
            scored.map(([n]) => n),
            scored.map(([, m]) => Math.round(computeAccuracy(asPredictor(m), rows) * 100)),
            "Test scores (%)",
          );
          V.log(`📊 Showing the test scores of ${scored.length === 1 ? "your model" : `your ${scored.length} models`}`, "info");
          break;
        }
        V.log("⚠️ Pick one of the chart options in the block.", "warn");
        break;
      }
      case "show_scatter": {
        if (!ctx.dataset) {
          V.log("⚠️ Load a dataset first!", "warn");
          break;
        }
        if (ctx.dataset.image) {
          V.log('⚠️ This dataset is pictures, so a chart of 256 pixel columns wouldn\'t tell you much. Use "show the data" to look at the pictures instead.', "warn");
          break;
        }
        // After K-Means has found groups, color the dots by group
        const kmeansModel = Object.values(ctx.models).find(
          (m) => m.type === "kmeans" && m.clf?.labels?.length && m.trainedOn?.name === ctx.dataset.name,
        );
        const rows = kmeansModel ? kmeansModel.trainData : ctx.dataset.data;
        const allCols = ctx.dataset.headers.map((_, i) => i);
        const allowed = kmeansModel ? kmeansModel.clf.centroids[0].map((_, i) => i) : allCols;
        const sx = chartColumn(ctx, rows, inp.x, allowed);
        const sy = sx == null ? null : chartColumn(ctx, rows, inp.y, allowed);
        if (sx == null || sy == null) break;
        if (kmeansModel) {
          V.showClusterPlot(rows, kmeansModel.clf.labels, kmeansModel.clf.centroids, sx, sy, ctx.dataset.headers);
        } else {
          V.showScatterPlot(ctx.dataset, sx, sy);
        }
        V.log(`🔵 Scatter plot of ${ctx.dataset.headers[sx]} and ${ctx.dataset.headers[sy]}`, "info");
        break;
      }
      case "show_result_card":
        if (ctx.lastPrediction != null) {
          V.showPredictionCard(
            String(ctx.lastPrediction),
            ctx.lastPredConfidence,
          );
        } else {
          V.log('⚠️ There\'s no prediction to show yet. Put a "predict with" or "classify image" block above this one.', "warn");
        }
        break;
      case "clear_stage":
        V.clearStage();
        break;
      case "play_sound":
        V.log(`🔊 Playing sound: ${inp.sound}`, "info");
        // Use Web Audio API for simple tones
        try {
          const ctx_a = new (
            window.AudioContext || window.webkitAudioContext
          )();
          const osc = ctx_a.createOscillator();
          const gain = ctx_a.createGain();
          osc.connect(gain);
          gain.connect(ctx_a.destination);
          osc.frequency.value = inp.sound.includes("level up")
            ? 880
            : inp.sound.includes("error")
              ? 220
              : 440;
          osc.type = inp.sound.includes("thinking") ? "sine" : "square";
          gain.gain.setValueAtTime(0.1, ctx_a.currentTime);
          gain.gain.exponentialRampToValueAtTime(
            0.001,
            ctx_a.currentTime + 0.5,
          );
          osc.start();
          osc.stop(ctx_a.currentTime + 0.5);
        } catch (e) {}
        break;

      default:
        V.log(`⚠️ Block "${id}" not implemented yet`, "warn");
    }

    // A block that warned couldn't do its job, so its mission step stays open
    if (V.problems() === problemsBefore) G.onBlockUsed(id, block.inputs);
  }

  function showVisualization_img(src, filterName, cssFilter) {
    const viz = document.getElementById("stage-visualization");
    if (!viz) return;
    viz.classList.remove("hidden");
    viz.innerHTML = `<div class="image-display"><img src="${src}" class="stage-img" style="filter:${cssFilter}" crossorigin="anonymous"><div class="img-caption">Filter: ${filterName}</div></div>`;
  }

  // ── Stack Execution ────────────────────────────────────────────────────────
  async function executeStack(stack, ctx, speed) {
    for (const block of stack) {
      if (ctx.stopped) break;

      if (block.defId === "repeat") {
        const { times } = readNumbers(block);
        for (let i = 0; i < times && !ctx.stopped; i++) {
          if (block.body) await executeStack(block.body, ctx, speed);
        }
      } else if (block.defId === "neural_network" && ctx.buildingNetwork) {
        V.log('⚠️ A neural network can\'t go inside another one. Put layer blocks inside instead.', "warn");
      } else if (block.defId === "neural_network") {
        // Make the network, then let each layer block inside add its layer
        await executeBlock(block, ctx, speed);
        if (block.body && ctx.buildingNetwork) await executeStack(block.body, ctx, speed);
        const built = ctx.buildingNetwork;
        ctx.buildingNetwork = null;
        if (built) {
          V.log(`✅ "${cleanName(block.inputs.model, "myNN")}" is ready: ${built.net.describe() || "no layers yet"}. Train it next!`, "success");
        }
      } else if (block.defId === "if_accuracy") {
        const { threshold } = readNumbers(block);
        const score = Math.round((ctx.lastAccuracy || 0) * 100);
        if (ctx.lastAccuracy == null) {
          V.log('ℹ️ There\'s no test score yet, so the blocks inside "if" were skipped. Put a "test" block above it.', "info");
        } else if (score > threshold) {
          if (block.body) await executeStack(block.body, ctx, speed);
        } else {
          V.log(
            `ℹ️ The test score was ${score}%, not above ${threshold}%, so the blocks inside "if" were skipped.`,
            "info",
          );
        }
      } else {
        await executeBlock(block, ctx, speed);
      }
    }
  }

  // ── Main Run Function ─────────────────────────────────────────────────────
  let runCtx = null;

  async function run(stacks, speed) {
    // Each run keeps its own context. If Stop is pressed and Run again
    // before the old run winds down, the old one can't touch the new one.
    const ctx = createContext();
    runCtx = ctx;
    V.clearConsole();
    V.log("🚀 Program started!", "success");
    G.trackStat("run_count");
    G.awardXP(5, "Ran a program");

    // Find hat block stacks first, then others
    const hat = stacks.find((s) => s[0]?.defId === "when_run");
    const toRun = hat ? [hat, ...stacks.filter((s) => s !== hat)] : stacks;

    // A block that throws stops the program with a message instead of
    // leaving the Run button stuck.
    let failed = false;
    try {
      for (const stack of toRun) {
        if (ctx.stopped) break;
        await executeStack(stack, ctx, speed);
      }
    } catch (err) {
      failed = true;
      console.error(err);
      V.log(`❌ Something went wrong: ${err?.message || err}`, "error");
    }

    ctx.finished = true;
    // A stopped run that a newer one replaced ends quietly
    if (runCtx !== ctx) return;
    document
      .querySelectorAll(".workspace-block")
      .forEach((el) => el.classList.remove("executing"));
    // "Speed Runner" badge: a model trained and quizzed in fewer than 5 blocks
    if (!ctx.stopped && !failed && ctx.lastAccuracy != null && ctx.blocksRun < 5) {
      G.trackStat("quick_pipeline");
    }
    if (!ctx.stopped && !failed) {
      V.log("✅ Program finished!", "success");
    }
    NB.EVENTS.emit("run_complete");
  }

  function stop() {
    if (runCtx && !runCtx.stopped && !runCtx.finished) {
      runCtx.stopped = true;
      V.log("⛔ Stopped.", "info");
    }
    document
      .querySelectorAll(".workspace-block")
      .forEach((el) => el.classList.remove("executing"));
  }

  return { run, stop };
})();
