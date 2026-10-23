"use strict";
// ============================================================================
// Train Labs — Block Explanations (content only, no UI)
//
// Every entry is keyed by a block ID from blocks.js and rendered by the
// reusable card system in cards.js. To add/modify a card, edit data here —
// never hardcode a popup inside a block component.
//
// Shape of an entry:
//   {
//     title:   string            — friendly block name
//     what:    string            — "What it does"     (1–2 K–8 friendly sentences)
//     why:     string            — "Why it matters"   (problem solved / what breaks without it)
//     when:    string            — "When should I use it?" (rule of thumb + limitation/alternative)
//     example: string?           — a concrete, tiny example
//     tryIt:   string?           — a small experiment the student can run
//     visual:  string?           — key into NB.EXPLAIN_VISUALS
//   }
//
// Sources: Google ML Crash Course (datasets, generalization, normalization,
// classification metrics, ROC/AUC, linear & logistic regression, neural nets),
// fast.ai Lessons 3 (how a neural net fits a function, gradient descent),
// 5 (building a model from scratch, linear model → neural net) and
// 8 (convolutions), plus the basic ideas of text processing and learning
// from rewards.
// ============================================================================

window.NB = window.NB || {};

// ── Reusable visuals ────────────────────────────────────────────────────────
// Tiny inline SVGs (viewBox 260×64). Colors come from CSS classes in style.css
// so visuals follow the Studio/Playground accent automatically.
NB.EXPLAIN_VISUALS = (() => {
  const W = 260, H = 64;
  const svg = (inner) =>
    `<svg class="xv" viewBox="0 0 ${W} ${H}" width="100%" height="${H}" aria-hidden="true">${inner}</svg>`;
  const dot = (x, y, cls = "a", r = 3.2) => `<circle cx="${x}" cy="${y}" r="${r}" class="${cls}"/>`;
  const rect = (x, y, w, h, cls = "f", rx = 2) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" class="${cls}"/>`;
  const text = (x, y, s, anchor = "middle") =>
    `<text x="${x}" y="${y}" text-anchor="${anchor}" class="t">${s}</text>`;
  const arrow = (x1, y, x2) =>
    `<path d="M${x1} ${y}H${x2}M${x2 - 5} ${y - 4}L${x2} ${y}L${x2 - 5} ${y + 4}" class="s"/>`;

  return {
    table: () => {
      let s = "";
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 5; c++)
          s += rect(40 + c * 38, 6 + r * 13, 34, 10, r === 0 ? "a" : c === 4 ? "b" : "f");
      return svg(s + text(20, 14, "cols") + text(20, 40, "rows"));
    },
    split: () =>
      svg(
        rect(20, 20, 176, 18, "a", 3) + rect(200, 20, 40, 18, "b", 3) +
        text(108, 54, "80% practice: the model studies") + text(220, 54, "20% test") +
        text(108, 14, "practice questions") + text(220, 14, "the test"),
      ),
    scale: () =>
      svg(
        text(30, 18, "price", "start") + rect(70, 10, 170, 10, "f") + rect(70, 10, 150, 10, "a") +
        text(30, 36, "rooms", "start") + rect(70, 28, 170, 10, "f") + rect(70, 28, 8, 10, "b") +
        text(70, 56, "0", "start") + text(240, 56, "1", "end") + text(155, 56, "→ after: both 0…1"),
      ),
    shuffle: () => {
      const before = ["a", "a", "a", "b", "b", "b", "c", "c", "c"];
      const after = ["b", "a", "c", "a", "c", "b", "a", "b", "c"];
      let s = "";
      before.forEach((c, i) => (s += rect(14 + i * 11, 26, 9, 12, c)));
      after.forEach((c, i) => (s += rect(150 + i * 11, 26, 9, 12, c)));
      return svg(s + arrow(118, 32, 142) + text(62, 54, "sorted") + text(198, 54, "shuffled"));
    },
    filter: () => {
      let s = "";
      [1, 0, 1, 1, 0].forEach((keep, i) => {
        s += rect(40, 6 + i * 11, 120, 8, keep ? "a" : "f");
        if (keep) s += text(176, 13 + i * 11, "✓", "start");
      });
      return svg(s);
    },
    heatmap: () => {
      const v = [[1, .8, .2, .1], [.8, 1, .3, .2], [.2, .3, 1, .7], [.1, .2, .7, 1]];
      let s = "";
      v.forEach((row, r) => row.forEach((x, c) =>
        (s += `<rect x="${96 + c * 17}" y="${2 + r * 15}" width="15" height="13" rx="2" class="a" opacity="${0.15 + x * 0.85}"/>`)));
      return svg(s + text(60, 36, "together?") + text(200, 36, "bright = yes"));
    },
    neighbors: () => {
      const pts = [[40, 20, "a"], [60, 40, "a"], [52, 14, "a"], [80, 28, "a"], [170, 22, "b"], [190, 44, "b"], [210, 30, "b"], [118, 36, "a"], [140, 26, "b"]];
      let s = `<circle cx="112" cy="32" r="34" class="sa" stroke-dasharray="3 3"/>`;
      pts.forEach(([x, y, c]) => (s += dot(x, y, c)));
      s += `<path d="M112 26l2 5h5l-4 3 1.6 5-4.6-3-4.6 3 1.6-5-4-3h5z" class="m"/>`;
      return svg(s + text(240, 60, "k = 3 vote", "end"));
    },
    tree: () =>
      svg(
        rect(100, 4, 60, 14, "a", 4) + text(130, 14, "petal < 2.5?") +
        `<path d="M115 18L70 36M145 18L190 36" class="s"/>` +
        rect(40, 36, 60, 14, "c", 4) + rect(160, 36, 60, 14, "f", 4) +
        text(70, 46, "setosa") + text(190, 46, "ask more…") + text(84, 28, "yes") + text(176, 28, "no"),
      ),
    line: () => {
      const pts = [[30, 50], [55, 44], [80, 42], [105, 34], [130, 33], [155, 25], [180, 22], [205, 16], [230, 12]];
      let s = `<path d="M20 54L240 8" class="sa" stroke-width="2"/>`;
      pts.forEach(([x, y], i) => (s += dot(x, y + (i % 2 ? 4 : -3), "b")));
      return svg(s);
    },
    sCurve: () =>
      svg(
        `<path d="M20 54C110 54 110 54 130 32S150 10 240 10" class="sa" stroke-width="2"/>` +
        `<path d="M20 32H240" class="s" stroke-dasharray="3 3"/>` +
        text(246, 14, "1", "start") + text(246, 58, "0", "start") + text(40, 28, "50% cutoff", "start"),
      ),
    clusters: () => {
      let s = "";
      [[50, 28, "a"], [130, 36, "b"], [210, 24, "c"]].forEach(([cx, cy, c]) => {
        [[0, 0], [8, 6], [-7, 5], [5, -8], [-6, -6], [10, -2]].forEach(([dx, dy]) => (s += dot(cx + dx, cy + dy, c)));
      });
      return svg(s + text(130, 60, "groups found without answers"));
    },
    train: () =>
      svg(
        rect(16, 18, 54, 28, "f", 4) + text(43, 35, "examples") + arrow(76, 32, 106) +
        rect(110, 18, 54, 28, "a", 4) + text(137, 35, "model") + arrow(170, 32, 200) +
        rect(204, 18, 44, 28, "c", 4) + text(226, 35, "pattern") +
        `<path d="M137 50c0 10-20 10-20 0" class="s"/>` + text(137, 62, "adjust & repeat"),
      ),
    accuracy: () => {
      let s = "";
      ["✓", "✓", "✗", "✓", "✓", "✓", "✓", "✗", "✓", "✓"].forEach((m, i) => {
        s += rect(20 + i * 22, 14, 18, 18, m === "✓" ? "c" : "b", 3) + text(29 + i * 22, 27, m);
      });
      return svg(s + text(130, 52, "8 of 10 right on the test = 80%"));
    },
    confusion: () => {
      let s = "";
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 3; c++)
          s += `<rect x="${104 + c * 18}" y="${4 + r * 18}" width="16" height="16" rx="2" class="${r === c ? "a" : "b"}" opacity="${r === c ? 1 : (r + c) % 3 === 1 ? 0.5 : 0.15}"/>`;
      return svg(s + text(60, 36, "true ↓") + text(206, 36, "guessed →"));
    },
    compare: () =>
      svg(
        text(40, 22, "A", "end") + rect(48, 12, 150, 12, "a") + text(204, 22, "88%", "start") +
        text(40, 44, "B", "end") + rect(48, 34, 120, 12, "b") + text(174, 44, "71%", "start"),
      ),
    roc: () =>
      svg(
        `<path d="M70 58H190V6" class="s"/><path d="M70 58L190 6" class="s" stroke-dasharray="3 3"/>` +
        `<path d="M70 58C76 20 110 10 190 6" class="sa" stroke-width="2"/>` +
        text(210, 36, "AUC", "start") + text(40, 36, "guess →"),
      ),
    network: () => {
      const layers = [[3, 40], [4, 110], [4, 170], [2, 230]];
      let s = "";
      const ys = (n) => Array.from({ length: n }, (_, i) => 32 + (i - (n - 1) / 2) * 13);
      for (let l = 0; l < layers.length - 1; l++)
        ys(layers[l][0]).forEach((y1) => ys(layers[l + 1][0]).forEach((y2) =>
          (s += `<path d="M${layers[l][1]} ${y1}L${layers[l + 1][1]} ${y2}" class="s" opacity=".45"/>`)));
      layers.forEach(([n, x], l) => ys(n).forEach((y) => (s += dot(x, y, l === 0 ? "f" : l === 3 ? "c" : "a", 4.2))));
      return svg(s);
    },
    dropout: () => {
      const xs = [60, 130, 200];
      let s = "";
      xs.forEach((x, l) => [14, 32, 50].forEach((y, i) => {
        const off = l === 1 && i !== 1;
        s += off ? `<circle cx="${x}" cy="${y}" r="4.2" class="s"/><path d="M${x - 4} ${y - 4}L${x + 4} ${y + 4}" class="s"/>` : dot(x, y, "a", 4.2);
      }));
      return svg(s + text(130, 63, "some neurons nap each step"));
    },
    pool: () => {
      let s = "";
      const big = [[.2, .9, .3, .1], [.4, .5, .2, .7], [.1, .2, .8, .3], [.6, .1, .4, .2]];
      big.forEach((row, r) => row.forEach((v, c) =>
        (s += `<rect x="${40 + c * 12}" y="${8 + r * 12}" width="10" height="10" rx="1.5" class="a" opacity="${0.15 + v * 0.85}"/>`)));
      [[.9, .7], [.6, .8]].forEach((row, r) => row.forEach((v, c) =>
        (s += `<rect x="${170 + c * 22}" y="${14 + r * 22}" width="20" height="20" rx="2" class="a" opacity="${0.15 + v * 0.85}"/>`)));
      return svg(s + arrow(100, 32, 160) + text(64, 62, "4 × 4") + text(191, 62, "2 × 2: keep the brightest"));
    },
    relu: () =>
      svg(
        `<path d="M30 46H230" class="s" stroke-dasharray="3 3"/>` +
        `<path d="M40 46H130L210 10" class="sa" stroke-width="2.5"/>` +
        text(85, 60, "negative → 0") + text(178, 44, "positive passes", "start"),
      ),
    loss: () =>
      svg(
        `<path d="M20 6V58H244" class="s"/>` +
        `<path d="M24 10C60 40 90 48 140 52S220 55 240 55" class="sa" stroke-width="2"/>` +
        text(30, 20, "mistakes", "start") + text(240, 50, "rounds →", "end"),
      ),
    pixels: () => {
      let s = "";
      const v = [.2, .5, .9, .6, .3, .8, 1, .7, .4, .6, .9, .5];
      v.forEach((x, i) => (s += `<rect x="${30 + (i % 6) * 15}" y="${12 + Math.floor(i / 6) * 15}" width="13" height="13" class="a" opacity="${x}"/>`));
      return svg(s + arrow(130, 26, 156) + text(206, 22, "[ 52, 128, 230 ]") + text(206, 38, "red, green, blue"));
    },
    conv: () => {
      let s = "";
      for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) s += rect(30 + c * 12, 6 + r * 12, 10, 10, "f", 1);
      s += `<rect x="41" y="17" width="34" height="34" class="sa" stroke-width="1.5" fill="none"/>`;
      return svg(s + arrow(120, 30, 146) + text(200, 26, "small window") + text(200, 40, "slides over image"));
    },
    boxes: () =>
      svg(
        rect(60, 4, 140, 56, "f", 4) +
        `<rect x="72" y="16" width="44" height="38" class="sa" fill="none" stroke-width="1.5"/>` +
        `<rect x="134" y="24" width="52" height="26" class="sb" fill="none" stroke-width="1.5"/>` +
        text(94, 13, "dog") + text(160, 21, "ball"),
      ),
    predict: () =>
      svg(
        rect(16, 20, 64, 24, "f", 4) + text(48, 35, "new example") + arrow(86, 32, 112) +
        rect(116, 20, 50, 24, "a", 4) + text(141, 35, "model") + arrow(172, 32, 198) +
        rect(202, 20, 44, 24, "c", 4) + text(224, 35, "answer"),
      ),
    flow: () => {
      let s = "";
      ["when run", "load data", "train", "show"].forEach((l, i) => {
        s += rect(20 + i * 58, 22, 52, 20, i === 0 ? "a" : "f", 4) + text(46 + i * 58, 35, l);
        if (i) s += arrow(14 + i * 58 - 8, 32, 18 + i * 58);
      });
      return svg(s);
    },
    loop: () =>
      svg(`<path d="M150 32a20 20 0 1 1-6-14" class="sa" stroke-width="2"/><path d="M144 10v8h8" class="sa" stroke-width="2"/>` +
        text(100, 36, "× n", "end")),
    chart: () => {
      let s = "";
      [30, 48, 22, 40, 14].forEach((h, i) => (s += rect(70 + i * 26, 58 - h, 18, h, i % 2 ? "b" : "a")));
      return svg(s);
    },
  };
})();

// ── Explanation content ─────────────────────────────────────────────────────
NB.EXPLANATIONS = {
  // ══ DATA ══════════════════════════════════════════════════════════════════
  load_dataset: {
    title: "Load Dataset",
    what: "Brings your examples into the workspace so the model has something to learn from. Each row is one example, and each column describes something about it.",
    why: "A model learns patterns from examples. If the examples are missing important information or don't match the real world, its predictions won't be reliable.",
    when: "At the start of every project. Pick “My drawings” to draw your own pictures, or “My table” to type your own examples, and teach a model about anything you like.",
    example: "Iris Flowers: 150 rows, one per flower, with columns for petal and sepal sizes plus the kind of flower.",
    visual: "table",
  },
  show_dataset: {
    title: "Show the Data",
    what: "Shows the first rows of your data as a table, so you can see exactly what the model is about to learn from.",
    why: "Looking before you train helps you catch problems early, like blank cells, strange numbers or columns that don't make sense. A model can't tell you its data is weird; you have to look.",
    when: "Right after loading data, and again after changing it. It only shows the first rows, so problems further down can still hide. For a picture dataset, it shows the pictures instead of a table.",
    visual: "table",
  },
  split_data: {
    title: "Split into Practice and Test",
    what: "Cuts your examples into two piles: practice data the model learns from, and test data it never sees until the test.",
    why: "A model can memorize answers instead of learning patterns. Testing it on brand-new examples is the only fair way to know if it really learned, like a test with new questions instead of the practice ones.",
    when: "Before training any model you want to test. 80% / 20% is a good start. With a small dataset the test pile is tiny, so the score can jump around from run to run.",
    example: "150 flowers → 120 to practice on, 30 for the test.",
    visual: "split",
  },
  normalize_data: {
    title: "Scale Numbers to 0–1",
    what: "Squishes every number column so it fits between 0 and 1. The smallest value becomes 0 and the biggest becomes 1.",
    why: "If one column is in the thousands (house size) and another is 1 to 5 (bedrooms), the big numbers drown out the small ones. Putting every column on the same scale makes it fair, and helps neural networks learn faster.",
    when: "Before models that measure distance (KNN, K-Means) and before neural networks. Decision trees don't need it. One extreme value can squash everything else close to 0.",
    visual: "scale",
  },
  shuffle_dataset: {
    title: "Shuffle the Rows",
    what: "Mixes up the order of the rows, like shuffling a deck of cards.",
    why: "Data often comes sorted, all of one kind first, then the next. If you split sorted data, the test pile might hold only one kind, and the test isn't fair.",
    when: "Before splitting your data. Don't shuffle when order is the point, like predicting tomorrow's weather from the days before it.",
    visual: "shuffle",
  },
  filter_dataset: {
    title: "Keep Rows Where",
    what: "Keeps only the rows that match a rule, like “keep rows where species = setosa”.",
    why: "It lets you zoom in on one group to study it, or remove rows you don't want the model to learn from.",
    when: "When exploring one group or removing bad rows. Careful: keep too few rows and the model has too little to learn from, or examples that no longer match the real world.",
    visual: "filter",
  },
  drop_column: {
    title: "Leave Out a Column",
    what: "Hides one clue column, so your models have to guess without it.",
    why: "It shows which clues really matter. If the test score drops a lot, the model needed that clue. If it barely changes, that clue wasn't helping much.",
    when: "After loading data and before training. Try leaving out a different column each time and compare the scores.",
    tryIt: "Load Titanic Survival, leave out sex_male, then train and test a decision tree. Does it do worse without that clue?",
    visual: "filter",
  },
  set_answer: {
    title: "Make It the Answer",
    what: "Picks which column your models learn to guess. All the other columns become clues.",
    why: "The same data can answer different questions. Flower sizes can tell you the kind of flower, or one size can be guessed from the others.",
    when: "After loading data and before training. If the answer is a number with lots of different values, like a size or a price, use linear regression.",
    tryIt: "Load Iris Flowers and make petal_width the answer. Can linear regression guess it from the other sizes?",
    visual: "table",
  },
  show_correlation_heatmap: {
    title: "Correlation Heatmap",
    what: "Draws a color grid showing which number columns move together. A bright square means when one goes up, the other tends to change too.",
    why: "It helps you guess which columns are useful clues, and spot two columns that basically say the same thing.",
    when: "While exploring, before deciding which columns to use. Moving together doesn't mean one causes the other: ice-cream sales and sunburns rise together, but sunny weather causes both. It only catches straight-line patterns.",
    visual: "heatmap",
  },

  // ══ MACHINE LEARNING ══════════════════════════════════════════════════════
  create_knn: {
    title: "K-Nearest Neighbors",
    what: "Makes a model that looks at a new example, finds the k practice examples most like it, and lets them vote on the answer.",
    why: "It's the simplest way to predict from examples: you're probably like your closest neighbors. No fancy math, just measuring how far apart things are.",
    when: "A great first model for small datasets with number columns. Scale the numbers first so distances are fair. A small k makes jumpy guesses, a big k makes blurry ones. It gets slow on huge datasets because it compares against every example.",
    visual: "neighbors",
  },
  create_decision_tree: {
    title: "Decision Tree",
    what: "Builds a flowchart of yes/no questions, like “Is the petal shorter than 2.5?”, that leads to an answer. You choose how many questions it can ask in a row.",
    why: "You can read exactly how it decides, which is great when you need to explain why it made a prediction.",
    when: "Data with all kinds of columns, and no scaling needed. Too few questions and it can't learn much; too many and it memorizes the practice data (overfitting) and does worse on new examples.",
    tryIt: "Try 1 question, then 3, then 10. Which one gets the best test score?",
    visual: "tree",
  },
  create_linear_reg: {
    title: "Linear Regression",
    what: "Finds the best straight line through your data to predict a number, like a house's price. It uses the other columns as clues and guesses the last one.",
    why: "Lots of things grow together in a roughly straight way: bigger houses usually cost more. A line is fast, simple and easy to explain: each extra room adds about this much.",
    when: "When the answer is a number, not a kind. If the real pattern curves, a straight line will miss it.",
    example: "Clues = size, bedrooms, bathrooms, age. Answer = price.",
    visual: "line",
  },
  create_logistic_reg: {
    title: "Logistic Regression",
    what: "Predicts the chance, from 0% to 100%, that the answer is yes, like “did this passenger survive?”",
    why: "Lots of questions are yes or no. Instead of a hard answer it gives a chance, and a cutoff (usually 50%) turns that into yes or no. You can move the cutoff depending on how sure you need to be.",
    when: "Yes/no questions, or ones with just a few kinds of answers. It draws straight borders between groups, so it struggles when the groups are tangled together.",
    visual: "sCurve",
  },
  create_kmeans: {
    title: "K-Means Clustering",
    what: "Sorts examples into k groups of similar ones, without ever being told the right answers.",
    why: "Sometimes nobody wrote down the answers. K-Means finds hidden groups on its own, like sorting a pile of mixed buttons by size and color.",
    when: "When your data has no answer column. You pick k yourself, so try a few values. It likes round groups of similar size, so scale the numbers first. It starts randomly, so the groups can change from run to run.",
    visual: "clusters",
  },
  train_model: {
    title: "Train",
    what: "Lets your model study the practice data and learn the pattern that connects the clues to the answer. Pick which model from the list in the block. It works the same way for every kind of model.",
    why: "An untrained model is an empty recipe. Training is where the learning actually happens.",
    when: "After a model block and “split into practice and test”. Neural networks practice in rounds and show a practice score; simpler models like KNN learn in one go. A model only learns what's in its examples, so unfair or missing data teaches it the wrong thing.",
    visual: "train",
  },
  show_accuracy: {
    title: "Test",
    what: "Gives your model a test on the test data, examples it has never seen, and shows its score.",
    why: "It's the model's report card. It tells you whether the model learned a real pattern or just memorized the practice data.",
    when: "After training. Models that pick a kind get a percent score; linear regression shows how far off its guesses were on average. A score can fool you: if 95 of 100 emails aren't spam, a model that always says “not spam” scores 95% but catches zero spam. Check the confusion matrix too.",
    visual: "accuracy",
  },
  predict_ml: {
    title: "Predict",
    what: "Asks your trained model about one brand-new example that you type in.",
    why: "This is the whole point of a model: using what it learned to answer questions about things it has never seen.",
    when: "After training. Type the numbers in the same order as the data's columns, leaving out the answer column. If you scaled the data to 0–1, your example needs that scale too.",
    visual: "predict",
  },
  guess_drawing: {
    title: "Guess My Drawing",
    what: "Opens a drawing pad. You draw something, and your model guesses what it is.",
    why: "It's the best test of all: a brand-new picture the model has never seen, made by you.",
    when: "After training a model on pictures, like “My drawings” or “Shapes (pictures)”. If it guesses wrong, draw more examples and train again.",
    tryIt: "Draw the same thing big, small and off to one side. Does the model still know it?",
    visual: "predict",
  },
  show_confusion_matrix: {
    title: "Confusion Matrix",
    what: "A grid that shows, for each real answer, what the model guessed. The squares on the diagonal are correct; everything else is a mix-up.",
    why: "A test score is one number. This grid shows which kinds get mixed up with each other, and some mistakes matter more than others.",
    when: "After testing, especially when there are many more of one kind than another, or when one kind of mistake is worse (missing a sick patient is worse than a false alarm).",
    visual: "confusion",
  },
  compare_models: {
    title: "Compare",
    what: "Tests two trained models on the same test data and shows both scores side by side.",
    why: "No single model is best for every problem. Trying a few and comparing them fairly is how real ML engineers choose.",
    when: "After training two models on the same split. It works with any two models that pick a kind, even KNN against a neural network. A tiny difference might just be luck, so shuffle and run again to check.",
    visual: "compare",
  },
  show_clusters: {
    title: "Show Clusters",
    what: "Draws your data as dots, colored by the group K-Means put each one in.",
    why: "Seeing the groups helps you judge whether they make sense, or whether you should try a different k.",
    when: "After training K-Means. The plot shows only two columns at a time, so groups can look mixed here even if they're separate using all the columns.",
    visual: "clusters",
  },
  show_regression_line: {
    title: "Show Regression Line",
    what: "Draws your data as dots and the model's straight line through them.",
    why: "It shows how well the line fits: dots close to the line are good predictions, dots far away are big mistakes.",
    when: "After training linear regression. If the dots curve away from the line, a straight line isn't the right shape for this data.",
    visual: "line",
  },
  show_roc_curve: {
    title: "ROC Curve",
    what: "Draws how well a yes/no model separates the two groups at every possible cutoff.",
    why: "Catching more “yes” cases also means more false alarms. The curve shows that trade-off, and the area under it (AUC) sums it up: 1.0 is perfect, 0.5 is a coin flip.",
    when: "For yes/no models that give a chance, like logistic regression. Use the confusion matrix instead when there are more than two kinds.",
    visual: "roc",
  },

  // ══ NEURAL NETWORKS ═══════════════════════════════════════════════════════
  neural_network: {
    title: "Neural Network",
    what: "A box that holds the layers of your network. Data goes in at the top, flows through each layer in order, and an answer comes out at the bottom.",
    why: "One layer can only learn simple patterns. Stacking layers lets the network learn curvy, complicated ones that a straight line can't.",
    when: "When a simple model like KNN isn't good enough. Each practice round, it studies all the practice data once. More rounds help, until it starts memorizing.",
    example: "linear layer → ReLU → answer layer. TrainLabs adds the answer layer for you, with one neuron for each possible answer.",
    visual: "network",
  },
  linear_layer: {
    title: "Linear Layer",
    what: "A row of neurons. Each neuron looks at every number coming in, multiplies each one by its own weight, and adds them up.",
    why: "The weights are what the network learns. Every practice round, training nudges each weight a little so the network makes fewer mistakes.",
    when: "Use one or two, with a ReLU after each. More neurons can learn more, but they can also memorize more. 8 to 32 is plenty for small datasets.",
    example: "16 neurons looking at 4 flower measurements = 64 weights to learn.",
    visual: "network",
  },
  relu_layer: {
    title: "ReLU",
    what: "Turns every negative number into 0 and lets positive numbers pass through unchanged.",
    why: "That tiny bend is the secret ingredient. Without it, stacking linear layers is no better than one straight line. With it, the network can bend to fit curvy patterns.",
    when: "Right after each linear layer. You don't need one at the very end, because the answer layer comes last.",
    example: "-3 → 0,   0 → 0,   2 → 2",
    visual: "relu",
  },
  dropout_layer: {
    title: "Dropout",
    what: "While the network practices, it switches off some neurons at random each round, for example 20% of them.",
    why: "No neuron can be relied on all the time, so the network has to learn the real pattern instead of memorizing answers, like a team where everyone can fill in.",
    when: "When the practice score is much higher than the test score. Put it after a ReLU. Too much dropout makes learning hard. It only happens while practicing, never during the test.",
    visual: "dropout",
  },

  conv_layer: {
    title: "Conv Layer",
    what: "Slides tiny 3×3 windows, called pattern finders, across the picture. Each one learns to light up when it spots its own pattern, like an edge or a corner.",
    why: "A picture is just a grid of numbers. A linear layer would have to learn every spot on the grid separately. A pattern finder learns its pattern once and can spot it anywhere in the picture.",
    when: "For pictures. Put conv layers first in the network, followed by a pool layer. Each one has a ReLU built in, so you don't need to add one.",
    example: "8 pattern finders = 8 different things the network can look for, like a top edge, a left edge or a pointy corner.",
    visual: "conv",
  },
  pool_layer: {
    title: "Pool Layer",
    what: "Shrinks the picture by half. From each 2×2 square of pixels, it keeps only the strongest signal.",
    why: "A smaller picture is faster to learn from, and the network stops caring exactly where a pattern is, only that it's there.",
    when: "Right after a conv layer. Each pool layer halves the size, so 16×16 becomes 8×8. Linear layers come after all the conv and pool layers.",
    visual: "pool",
  },
  plot_history: {
    title: "Training Progress",
    what: "Draws how a neural network's mistakes shrank and its practice score grew, round by round.",
    why: "The shape tells the story. Going down means it's learning. Flat means it's stuck. Getting better on the practice data but worse on the test means it's memorizing.",
    when: "Right after training a neural network. Only neural networks practice in rounds, so other models don't have this chart.",
    visual: "loss",
  },

  // ══ COMPUTER VISION ═══════════════════════════════════════════════════════
  load_image_url: {
    title: "Load Image from a Link",
    what: "Brings a picture from the internet into your program.",
    why: "To a computer, a picture is a grid of numbers: every pixel has a red, green and blue value. Loading turns the picture into that grid so the AI can look at it.",
    when: "To test the picture AI on your own pictures. Links from Wikimedia Commons work best. Some websites don't let other sites read their pictures, and then the AI can't look at them.",
    visual: "pixels",
  },
  load_sample_image: {
    title: "Load Sample Image",
    what: "Loads a real photo of a cat, dog, car, flower, pizza or butterfly.",
    why: "The sample photos always work, so you can focus on what the picture AI does instead of hunting for a picture.",
    when: "When starting out. Then try your own pictures with “load image from URL”.",
    visual: "pixels",
  },
  show_image: {
    title: "Show Image",
    what: "Shows the current picture on the Stage.",
    why: "Seeing the picture helps you understand the AI's answer. If it gets something wrong, you can often see why.",
    when: "After loading or filtering a picture, and before classifying it.",
    visual: "pixels",
  },
  apply_filter: {
    title: "Apply Filter",
    what: "Changes the picture's pixel numbers: grayscale, blurry, brighter and so on.",
    why: "Picture AIs work by looking at pixel numbers. Blur averages each pixel with its neighbors, the same “look at a small window” idea that conv layers use to find edges and shapes.",
    when: "To see how changes affect what the AI thinks. Classify a picture, add a filter, then classify again: a change that looks small to you can fool the AI.",
    visual: "conv",
  },
  classify_image: {
    title: "Classify Image",
    what: "Asks MobileNet what's in the picture. MobileNet is a real AI that already learned from over a million photos, and it picks from 1,000 kinds of things.",
    why: "Training a picture AI from scratch takes millions of photos. A pretrained model already learned edges, shapes and textures, so you can reuse what it knows.",
    when: "For everyday things it has seen before. It can only pick from the kinds it learned, so show it something new and it will still confidently guess the closest one. The accurate version is bigger and slower.",
    visual: "conv",
  },
  detect_objects: {
    title: "Detect Objects",
    what: "Finds things in a picture and draws a labeled box around each one.",
    why: "Classifying says “there's a dog.” Detecting says where the dog is, and that there's also a person and a ball.",
    when: "When where things are matters, or to count them. It only knows 80 everyday things, like people, cats, dogs, cars and pizza, so it can't find flowers or butterflies. Very small things are easy for it to miss.",
    visual: "boxes",
  },

  // ══ NATURAL LANGUAGE ══════════════════════════════════════════════════════
  tokenize_text: {
    title: "Split into Words",
    what: "Cuts a sentence into separate words, called tokens.",
    why: "A computer sees a sentence as one long string of letters. Splitting it into words is the first step before it can count, compare, or learn from them.",
    when: "First, whenever you work with text. Real tools also split off punctuation and parts of words, like \u201cplay\u201d + \u201cing\u201d.",
    example: "\u201cI love AI\u201d \u2192 [I] [love] [AI]",
    visual: "flow",
  },
  analyze_sentiment: {
    title: "Happy or Sad?",
    what: "Guesses whether a sentence sounds happy, sad, or neutral.",
    why: "Companies use this to read thousands of reviews at once. It turns feelings in text into something a computer can count.",
    when: "On short sentences with clear feelings. It gets fooled by jokes and sarcasm: \u201cOh great, it broke again\u201d sounds happy word by word but isn't.",
    visual: "chart",
  },
  classify_spam: {
    title: "Spam Check",
    what: "Looks for warning signs, like “FREE” or “CLICK NOW”, to guess whether a message is junk (spam) or a normal message (ham).",
    why: "It sorts text into two kinds, spam or not, the same idea as the flower and Titanic models.",
    when: "To see how sorting text works. Spammers change their words to sneak past rules like these, which is why real spam filters learn from examples instead.",
    visual: "filter",
  },
  word_frequency: {
    title: "Word Counts",
    what: "Counts how many times each word appears and draws them as a bar chart.",
    why: "Counting words is one of the simplest ways to turn text into numbers. The most common words often tell you what a text is about.",
    when: "After splitting text into words. Tiny words like \u201cthe\u201d and \u201ca\u201d usually win, so they're often ignored.",
    visual: "chart",
  },
  encode_text: {
    title: "Text to Numbers",
    what: "Turns each letter into a number.",
    why: "Models only understand numbers. Every AI that reads text, including chatbots, first turns words into numbers.",
    when: "To see what a computer actually stores. Real language models turn whole words or word pieces into numbers, not single letters.",
    example: "\u201cHi\u201d \u2192 72, 105",
    visual: "pixels",
  },

  // ══ REINFORCEMENT LEARNING ════════════════════════════════════════════════
  create_agent: {
    title: "Create a Robot (Agent)",
    what: "Makes a robot, called an agent, that will learn by trying things.",
    why: "Some problems have no answer key. Instead of studying examples, the agent learns from what happens after each move, like learning a video game by playing it.",
    when: "First, before picking a world or giving rewards.",
    visual: "flow",
  },
  set_env: {
    title: "Pick a World",
    what: "Chooses the world the robot explores: a small grid or a bigger maze, with walls and a goal.",
    why: "The world decides what moves are possible and what happens after each one.",
    when: "After creating the robot. A bigger maze is harder, so it needs more practice to learn.",
    visual: "flow",
  },
  set_reward: {
    title: "Give Rewards",
    what: "Sets how many points the robot gets for things like reaching the goal or bumping into a wall.",
    why: "Points are the only way the robot knows what is good. Positive points mean \u201cdo more of that\u201d, negative points mean \u201cavoid that\u201d.",
    when: "Before training. Rewards change what it learns: if bumping walls costs nothing, it won't bother avoiding them.",
    tryIt: "Train once with the normal rewards, then set the goal reward to 0 and train again. Does the robot still find the goal?",
    visual: "flow",
  },
  train_agent: {
    title: "Practice (Train)",
    what: "Lets the robot play many rounds, called episodes. At first it moves randomly, then it uses what earned the most points.",
    why: "Each round it remembers which moves led to points. Over many rounds, good moves get picked more often.",
    when: "After setting up the world and rewards. Too few rounds and it hasn't learned yet; the bar chart shows its points going up as it learns.",
    visual: "loss",
  },
  visualize_agent: {
    title: "Watch It Go",
    what: "Shows the path the robot takes using what it learned.",
    why: "Seeing the path tells you whether it really learned to reach the goal, or just wanders.",
    when: "After training. If it gets stuck, train it for more rounds.",
    visual: "flow",
  },

  // ══ LOGIC & CONTROL ═══════════════════════════════════════════════════════
  when_run: {
    title: "When Run Clicked",
    what: "Marks the start of your program. Every block snapped underneath runs, top to bottom, when you press Run.",
    why: "A program is a recipe: load, prepare, train, test. Order matters, because you can't train before you load data.",
    when: "At the top of every program. Blocks that aren't snapped under it won't run in the order you expect.",
    visual: "flow",
  },
  repeat: {
    title: "Repeat",
    what: "Runs the blocks inside it a set number of times.",
    why: "Experiments often need repeating, like shuffling and training a few times to see if a score is real or just luck.",
    when: "To repeat an experiment. Put a linear layer and a ReLU inside a repeat inside a neural network to stack more layers. Big repeat counts with slow blocks, like neural network training, can take a long time.",
    visual: "loop",
  },
  if_accuracy: {
    title: "If Test Score",
    what: "Runs the blocks inside it only if your last test score was higher than the number you choose.",
    why: "It lets your program make decisions based on how well the model did, like saying “great job!” only for good results.",
    when: "After a test block. A high score on a tiny test pile might just be luck.",
    visual: "accuracy",
  },
  wait: {
    title: "Wait",
    what: "Pauses your program for a few seconds.",
    why: "Gives you time to look at a chart or message before the next block replaces it.",
    when: "Between visual steps. It doesn't change what the model learns.",
    visual: "flow",
  },
  print: {
    title: "Print",
    what: "Writes a message in the Console tab.",
    why: "Printing is how you check what your program is doing at each step. It's the first tool for finding bugs.",
    when: "Any time you want a note or a checkpoint in the Console.",
    visual: "flow",
  },
  stop_all: {
    title: "Stop All",
    what: "Immediately stops every running block.",
    why: "Useful for ending a program early on purpose, for example after a certain step.",
    when: "At the end of a branch you don't want to continue. Blocks after it won't run.",
    visual: "flow",
  },

  // ══ OUTPUT & VISUALIZATION ════════════════════════════════════════════════
  say: {
    title: "Say",
    what: "Shows your message in a speech bubble on the Stage.",
    why: "Clear messages help other people, and future you, understand what a result means.",
    when: "To label results or tell the story of your experiment.",
    visual: "chart",
  },
  show_bar_chart: {
    title: "Bar Chart",
    what: "Draws a bar chart: how many examples of each kind, the average of each column, or the test scores of every model you made.",
    why: "Charts show things tables hide, like one kind having far more examples than the others, which can make a test score misleading.",
    when: "While exploring data or comparing results. Check “how many of each kind” before trusting a test score.",
    visual: "chart",
  },
  show_scatter: {
    title: "Scatter Plot",
    what: "Plots two columns against each other as dots, colored by their kind.",
    why: "If the colors form separate clumps, those two columns are good clues for telling the kinds apart.",
    when: "While deciding which columns are good clues. It only shows two columns at a time, so the kinds might separate better using more.",
    visual: "clusters",
  },
  show_result_card: {
    title: "Result Card",
    what: "Shows your last prediction as a card with its answer and how sure the model was.",
    why: "A 51% guess and a 99% guess mean very different things. The card shows how sure the model is.",
    when: "After a prediction or a picture classification. Being sure doesn't mean being right: models can be confidently wrong.",
    visual: "predict",
  },
  clear_stage: {
    title: "Clear the Stage",
    what: "Clears everything off the Stage.",
    why: "A clean Stage makes it obvious which chart came from this run.",
    when: "At the start of a program or between experiments.",
    visual: "chart",
  },
  play_sound: {
    title: "Play Sound",
    what: "Plays a short sound effect.",
    why: "Sounds can signal when a long step, like training, has finished.",
    when: "After slow steps, so you know when to look back.",
    visual: "chart",
  },
};

// Helper used by the card system
NB.getExplanation = (blockId) => NB.EXPLANATIONS[blockId] || null;
