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
        text(108, 54, "80% train — the model studies") + text(220, 54, "20% test") +
        text(108, 14, "practice questions") + text(220, 14, "the quiz"),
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
      return svg(s + text(130, 52, "8 / 10 correct on unseen data = 80%"));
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
    loss: () =>
      svg(
        `<path d="M20 6V58H244" class="s"/>` +
        `<path d="M24 10C60 40 90 48 140 52S220 55 240 55" class="sa" stroke-width="2"/>` +
        text(30, 20, "loss", "start") + text(240, 50, "epochs →", "end"),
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
    what: "Brings your examples into the workspace so the model has information to learn from. Each row is usually one example, and each column describes something about that example.",
    why: "A model learns patterns from examples. If the examples are missing important information or don't represent the real world, its predictions may be unreliable.",
    when: "At the beginning of a workflow, or whenever you want to experiment with a different dataset.",
    example: "Iris Flowers: 150 rows (one per flower), with columns for petal and sepal sizes plus the species.",
    visual: "table",
  },
  show_dataset: {
    title: "Show Dataset Preview",
    what: "Shows the first few rows of your data as a table, so you can see exactly what the model is about to learn from.",
    why: "Looking before you train helps you catch problems early — blank cells, strange numbers, or columns that don't make sense. A model can't tell you its data is weird; you have to look.",
    when: "Right after loading data, and again after changing it (filtering or normalizing). Remember it only shows a few rows, so problems further down can still hide.",
    visual: "table",
  },
  split_data: {
    title: "Split Data",
    what: "Cuts your examples into two piles: a training pile the model studies, and a test pile it never sees until the very end.",
    why: "A model can memorize answers instead of learning patterns. Testing on brand-new examples is the only fair way to know if it really learned — like a quiz with new questions, not the practice ones.",
    when: "Before training any model you want to measure. 80% train / 20% test is a good default. With a small dataset the test pile is tiny, so the score can jump around from run to run.",
    example: "150 flowers → 120 to learn from, 30 for the quiz.",
    visual: "split",
  },
  normalize_data: {
    title: "Normalize Data",
    what: "Squishes every number column so it fits between 0 and 1. The smallest value becomes 0 and the biggest becomes 1.",
    why: "If one column is in the thousands (house price) and another is 1–5 (bedrooms), the big numbers drown out the small ones. Putting every column on the same scale makes it fair — and helps neural networks learn faster.",
    when: "Before models that measure distance (KNN, K-Means) and before neural networks. Decision trees don't need it. One extreme value (an outlier) can squash everything else close to 0.",
    visual: "scale",
  },
  shuffle_dataset: {
    title: "Shuffle Dataset",
    what: "Mixes up the order of the rows, like shuffling a deck of cards.",
    why: "Data often comes sorted — all of one kind first, then the next. If you split sorted data, the test pile might contain only one kind, and the quiz isn't fair.",
    when: "Before splitting your data. Don't shuffle when order is the point, like predicting tomorrow's weather from the days before it.",
    visual: "shuffle",
  },
  filter_dataset: {
    title: "Filter Dataset",
    what: "Keeps only the rows that match a rule, like “keep rows where class = setosa”.",
    why: "It lets you zoom in on one group to study it, or remove rows you don't want the model to learn from.",
    when: "When exploring a group or removing bad rows. Careful: filter too much and the model has too few examples — or examples that no longer represent the real world.",
    visual: "filter",
  },
  dataset_size: {
    title: "Dataset Size",
    what: "Counts how many rows (examples) are in your data.",
    why: "More examples usually let a model learn more reliable patterns. Knowing the size tells you whether you have enough to learn from.",
    when: "After loading or filtering. A big number doesn't guarantee good data — 10,000 copies of the same mistake still teach a mistake.",
    visual: "table",
  },
  show_correlation_heatmap: {
    title: "Correlation Heatmap",
    what: "Draws a color grid showing which number columns move together. A bright square means when one goes up, the other tends to change too.",
    why: "It helps you guess which columns are useful clues for a prediction, and spot two columns that basically say the same thing.",
    when: "While exploring, before choosing features. Correlation isn't causation: ice-cream sales and sunburns rise together, but sunny weather causes both. It also only catches straight-line relationships.",
    visual: "heatmap",
  },

  // ══ MACHINE LEARNING ══════════════════════════════════════════════════════
  create_knn: {
    title: "K-Nearest Neighbors",
    what: "Makes a model that predicts by finding the k training examples most similar to a new one, then letting them vote.",
    why: "It's the simplest way to predict from examples: “you're probably like your closest neighbors.” No fancy math — just measuring distance.",
    when: "A great first model for small datasets with number columns. Normalize first so distances are fair. Small k = jumpy guesses, big k = blurry guesses. It gets slow on huge datasets because it compares against every example.",
    
    visual: "neighbors",
  },
  create_decision_tree: {
    title: "Decision Tree",
    what: "Builds a flowchart of yes/no questions — like “Is petal length less than 2.5?” — that leads to an answer.",
    why: "You can read exactly how it decides, which is great when you need to explain why a prediction was made.",
    when: "Data with mixed kinds of columns; no normalizing needed. A tree that grows too deep can memorize the training data (overfitting) and do worse on new examples.",
    visual: "tree",
  },
  create_linear_reg: {
    title: "Linear Regression",
    what: "Finds the best straight line through your data to predict a number, like a house's price from its size.",
    why: "Lots of things grow together in a roughly straight way. A line is fast, simple, and easy to explain: “each extra room adds about this much.”",
    when: "When the answer is a number, not a category. If the real pattern curves, a straight line will miss it — a neural network can bend to fit curves.",
    example: "Features = the clues (size, rooms). Label = the answer you want (price).",
    visual: "line",
  },
  create_logistic_reg: {
    title: "Logistic Regression",
    what: "Predicts the chance — from 0% to 100% — that something belongs to a group, like “will this passenger survive?”",
    why: "Many questions are yes/no. Instead of a hard answer it gives a probability, and then a cutoff (usually 50%) turns it into yes or no. You can move the cutoff depending on how sure you need to be.",
    when: "Yes/no (or few-category) problems where probabilities are useful. It draws straight boundaries between groups, so it struggles when the groups are tangled together.",
    visual: "sCurve",
  },
  create_kmeans: {
    title: "K-Means Clustering",
    what: "Sorts examples into k groups of similar items — without ever being told the right answers.",
    why: "Sometimes you don't have labels. K-Means finds hidden groups on its own, like sorting a pile of mixed buttons by size and color.",
    when: "Exploring unlabeled data. You have to pick k yourself, so try a few values. It likes round, similar-sized groups, so normalize first. It starts randomly, so results can change between runs.",
    
    visual: "clusters",
  },
  train_model: {
    title: "Train Model",
    what: "Lets the model study the training examples and learn the pattern that connects the clues (features) to the answer (label).",
    why: "An untrained model is an empty recipe. Training is where the learning actually happens.",
    when: "After creating a model and splitting the data. A model only learns what's in its examples — if the data is unfair or incomplete, the model learns that too.",
    visual: "train",
  },
  show_accuracy: {
    title: "Show Accuracy",
    what: "Quizzes the model on the test pile and shows the percent of answers it got right.",
    why: "It's the model's report card — it tells you whether it learned a real pattern or just memorized the practice questions.",
    when: "After training. Accuracy can fool you: if 95 of 100 emails aren't spam, a model that always says “not spam” scores 95% but catches zero spam. Check the confusion matrix too.",
    visual: "accuracy",
  },
  predict_ml: {
    title: "Predict",
    what: "Asks your trained model about one brand-new example that you type in.",
    why: "This is the whole point of a model — using what it learned to answer questions about things it has never seen.",
    when: "After training, to test your own “what if?” examples. Type values in the same order as the dataset's columns. Examples very different from the training data get unreliable answers.",
    visual: "predict",
  },
  show_confusion_matrix: {
    title: "Confusion Matrix",
    what: "A grid showing, for each true answer, what the model guessed. The diagonal squares are correct; everything else is a mix-up.",
    why: "Accuracy is one number. This grid shows which groups get confused with each other — and some mistakes matter more than others.",
    when: "After checking accuracy, especially when groups are uneven or when one kind of mistake is worse (missing a sick patient is worse than a false alarm).",
    visual: "confusion",
  },
  compare_models: {
    title: "Compare Models",
    what: "Puts two trained models side by side and shows which scored higher on the same test data.",
    why: "No single model is best for every problem. Trying a few and comparing fairly is how real ML engineers choose.",
    when: "After training two models on the same split. A tiny difference might just be luck — shuffle and run again to see if it holds up.",
    visual: "compare",
  },
  show_clusters: {
    title: "Show Clusters",
    what: "Plots your data as dots, colored by the group K-Means put each one in.",
    why: "Seeing the groups helps you judge whether they make sense — or whether you should try a different k.",
    when: "After training K-Means. The plot shows only two columns at a time, so groups can look overlapped here even if they're separate using all the columns.",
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
    when: "For yes/no models that output probabilities, like logistic regression. Use the confusion matrix instead when there are more than two groups.",
    visual: "roc",
  },

  // ══ NEURAL NETWORKS ═══════════════════════════════════════════════════════
  create_nn: {
    title: "Neural Network",
    what: "Starts an empty neural network — a stack of layers made of tiny math units called neurons. You'll add the layers next.",
    why: "By combining many simple pieces, a neural network can learn curvy, complicated patterns that a straight line can't.",
    when: "For complex patterns, images, or lots of data. For small, simple tables, KNN or a decision tree is often just as good and much easier to explain.",
    visual: "network",
  },
  add_dense_layer: {
    title: "Dense Layer",
    what: "Adds a layer where every neuron connects to every neuron before it. Each neuron multiplies its inputs by weights, adds them up, then applies an activation.",
    why: "The activation is the secret ingredient. ReLU just says “if it's negative, make it 0” — but that tiny bend lets stacked layers fit curves. Without it, many layers act like one straight line.",
    when: "Use relu for hidden layers, and softmax on the last layer when choosing between categories. More neurons can learn more, but can also memorize.",

    visual: "network",
  },
  add_dropout: {
    title: "Dropout",
    what: "While training, randomly switches off some neurons at each step (for example, 20% of them).",
    why: "No single neuron can be relied on, so the network has to spread out what it knows — like a team where everyone can fill in. That reduces memorizing (overfitting).",
    when: "When training accuracy is much higher than test accuracy. Too much dropout makes learning hard. It only happens during training, never when predicting.",
    visual: "dropout",
  },
  compile_nn: {
    title: "Compile",
    what: "Chooses how the network measures its mistakes (loss), how it fixes them (optimizer), and how big each fix is (learning rate).",
    why: "Training is a loop: guess, measure the mistake, then nudge every weight a little in the direction that makes the mistake smaller. Compile sets the rules for that loop.",
    when: "After adding layers, before training. Learning rate is the key knob: too big and it bounces around and never settles; too small and it takes forever. adam is a good default.",
    visual: "loss",
  },
  train_nn: {
    title: "Train Neural Network",
    what: "Runs the learning loop. One epoch means the network has seen every training example once; batch is how many examples it looks at before each nudge.",
    why: "Each pass, the weights shift slightly to make the loss smaller. Watching the loss drop is how you know it's learning.",
    when: "After compiling. More epochs isn't always better — if the model keeps improving on training data but gets worse on new data, it's memorizing (overfitting).",
    visual: "loss",
  },
  plot_history: {
    title: "Plot Training History",
    what: "Draws a line for the loss (and accuracy) after every epoch.",
    why: "The shape tells the story. Going down = learning. Flat = stuck (try another learning rate). Getting better on the practice data while getting worse on new data = memorizing (overfitting).",
    when: "Right after training, every time. It's the quickest way to see what went right or wrong.",
    visual: "loss",
  },
  predict_nn: {
    title: "Predict (Neural Net)",
    what: "Sends one new example through the trained network, layer by layer, and shows its answer.",
    why: "It's how you use the network on things it has never seen — the reason you trained it.",
    when: "After training. Give values in the same order as the dataset — and if you normalized the data, the new example needs to be on the same 0–1 scale too.",
    visual: "predict",
  },
  show_model_summary: {
    title: "Model Summary",
    what: "Lists each layer, its size, and how many weights (parameters) the network has to learn.",
    why: "Parameters are the knobs that training turns. More knobs can learn more, but need more data and are easier to overfit.",
    when: "After building the layers, to double-check the network looks the way you planned.",
    visual: "network",
  },

  // ══ COMPUTER VISION ═══════════════════════════════════════════════════════
  load_image_url: {
    title: "Load Image from URL",
    what: "Brings a picture from the internet into the workspace.",
    why: "To a computer, a picture is a grid of numbers — every pixel has a red, green, and blue value. Loading turns the picture into that grid.",
    when: "To test vision models on your own pictures. Some websites block their images from being used elsewhere; if it fails, use a sample image.",
    visual: "pixels",
  },
  load_sample_image: {
    title: "Load Sample Image",
    what: "Loads one of the built-in pictures, like a cat or a car.",
    why: "Built-in pictures always work, so you can focus on what the vision model does instead of fixing broken links.",
    when: "When starting out or testing quickly. Switch to your own URL once you want to try something new.",
    visual: "pixels",
  },
  show_image: {
    title: "Display Image",
    what: "Shows the current picture in the Stage panel.",
    why: "Seeing the input helps you understand the output — if the model gets it wrong, you can often see why.",
    when: "After loading or filtering an image, and before classifying it.",
    visual: "pixels",
  },
  apply_filter: {
    title: "Apply Filter",
    what: "Changes the picture's pixel numbers — making it gray, blurry, brighter, and so on.",
    why: "Vision AI works by changing pixel numbers too. Blur averages each pixel with its neighbors — the same “look at a small window” idea that image networks use to find edges and shapes.",
    when: "To explore how pixel changes affect a picture. Try classifying before and after a filter: a model can be confused by changes that look small to us.",
    
    visual: "conv",
  },
  classify_image: {
    title: "Classify Image",
    what: "Uses a pre-trained model to name what's in a picture, choosing from about 1,000 categories.",
    why: "Training an image model from scratch needs millions of photos. A pre-trained model already learned edges, shapes, and textures, so you can reuse what it knows.",
    when: "For everyday objects it has seen before. It can only pick from the categories it learned — show it something new and it will still confidently guess the closest one. MobileNet is fast; EfficientNet is more accurate but slower.",
    visual: "conv",
  },
  detect_objects: {
    title: "Detect Objects",
    what: "Finds several objects in one picture and draws a labeled box around each.",
    why: "Classifying says “there's a dog.” Detection says where the dog is — and that there's also a ball and a person.",
    when: "When location or counting matters. Very small or overlapping objects are easy for it to miss.",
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
    title: "Sentiment",
    what: "Guesses whether a sentence sounds happy, sad, or neutral.",
    why: "Companies use this to read thousands of reviews at once. It turns feelings in text into something a computer can count.",
    when: "On short sentences with clear feelings. It gets fooled by jokes and sarcasm: \u201cOh great, it broke again\u201d sounds happy word by word but isn't.",
    visual: "chart",
  },
  classify_spam: {
    title: "Spam Check",
    what: "Looks for warning signs, like \u201cFREE\u201d or \u201cCLICK NOW\u201d, to guess whether a message is junk (spam) or normal (ham).",
    why: "It is a classifier for text: two groups, and the computer has to pick one, just like the flower and Titanic models.",
    when: "To see how text classification works. Spammers change their words to sneak past rules, which is why real spam filters learn from examples instead.",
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
    why: "ML is a pipeline — load, prepare, train, check. Order matters: you can't train before you load data.",
    when: "At the top of every program. Blocks that aren't connected to it may not run in the order you expect.",
    visual: "flow",
  },
  repeat: {
    title: "Repeat",
    what: "Runs the blocks inside it a set number of times.",
    why: "Experiments often need repeating — like shuffling and retraining a few times to see if a score is real or just luck.",
    when: "To repeat an experiment. Big repeat counts with slow blocks (like neural network training) can take a long time.",
    visual: "loop",
  },
  if_accuracy: {
    title: "If Accuracy",
    what: "Runs the blocks inside it only if the last accuracy was above the number you choose.",
    why: "It lets your program make decisions based on how well the model did — for example, celebrating only good results.",
    when: "After “show accuracy”. Remember a high score on a tiny test pile might just be luck.",
    visual: "accuracy",
  },
  wait: {
    title: "Wait",
    what: "Pauses your program for a few seconds.",
    why: "Gives you time to look at a chart or message before the next block replaces it.",
    when: "Between visual steps. It doesn't change what the model learns.",
    visual: "flow",
  },
  set_var: {
    title: "Set Variable",
    what: "Stores a value under a name so you can use it later.",
    why: "Naming values makes programs easier to read and change — change it once instead of everywhere.",
    when: "When the same value shows up in several places.",
    visual: "flow",
  },
  print: {
    title: "Print",
    what: "Writes a message in the Console panel.",
    why: "Printing is how you check what your program is doing at each step — the first tool for finding bugs.",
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
    what: "Shows a short message in the Stage panel.",
    why: "Clear messages help others (and future you) understand what a result means.",
    when: "To label results or tell a story about your experiment.",
    visual: "chart",
  },
  show_bar_chart: {
    title: "Bar Chart",
    what: "Draws a bar chart, such as how many examples are in each class.",
    why: "Charts reveal things tables hide — like one class having far more examples than the others, which can make accuracy misleading.",
    when: "While exploring data or reporting results. Check “class distribution” before trusting an accuracy score.",
    visual: "chart",
  },
  show_scatter: {
    title: "Scatter Plot",
    what: "Plots two columns against each other as dots, colored by label.",
    why: "If the colors form separate clumps, those two columns are good clues for telling the groups apart.",
    when: "While picking features. It only shows two columns at a time — groups might separate better using more.",
    
    visual: "clusters",
  },
  show_result_card: {
    title: "Result Card",
    what: "Shows the latest prediction as a neat card with its answer and confidence.",
    why: "A confidence score shows how sure the model is — a 51% guess and a 99% guess mean very different things.",
    when: "After a prediction or image classification. High confidence doesn't mean correct: models can be confidently wrong.",
    visual: "predict",
  },
  celebrate: {
    title: "Celebrate",
    what: "Shows a \u201cNice work!\u201d card on the Stage.",
    why: "Marking success makes experiments fun — and pairs nicely with an “if accuracy” check.",
    when: "Inside “if accuracy” so you only celebrate results that are actually good.",
    visual: "chart",
  },
  clear_stage: {
    title: "Clear Stage",
    what: "Removes everything from the Stage panel.",
    why: "A clean stage makes it obvious which output came from the current run.",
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
