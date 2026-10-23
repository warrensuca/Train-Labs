"use strict";
// ============================================================================
// Train Labs — Block Category and Block Definitions
// ============================================================================

window.NB = window.NB || {};

NB.CATEGORIES = [
  {
    id: "data",
    name: "Data",
    icon: "🗄️",
    color: "#8B5CF6",
    dark: "#6D28D9",
    desc: "Get your data and get it ready",
  },
  {
    id: "models",
    name: "Models",
    icon: "🤖",
    color: "#3B82F6",
    dark: "#1D4ED8",
    desc: "Pick a ready-made model or build your own neural network",
  },
  {
    id: "train",
    name: "Train & Test",
    icon: "🏋️",
    color: "#10B981",
    dark: "#047857",
    desc: "Teach a model, then check how well it learned",
  },
  {
    id: "charts",
    name: "Charts",
    icon: "📊",
    color: "#06B6D4",
    dark: "#0E7490",
    desc: "Draw your data and your results",
  },
  {
    id: "more",
    name: "Pictures, Words & Robots",
    icon: "🧩",
    color: "#F59E0B",
    dark: "#B45309",
    desc: "AI that looks at pictures, reads words and learns from rewards",
  },
  {
    id: "control",
    name: "Control",
    icon: "⚙️",
    color: "#6B7280",
    dark: "#374151",
    desc: "Start, repeat, wait and print",
  },
];

// Blocks below are grouped by topic. Which palette category and group each
// block shows up in is decided by NB.PALETTE at the bottom of this file.
//
// Block shapes:
//  hat     = starts a script (no top connector, rounded top)
//  stack   = connects above and below
//  cap     = ends a script (no bottom connector)
//  c-block = has an inner body stack (like if/loop)
//  reporter= returns a value (oval shape, fits inside other blocks)

NB.BLOCKS = [
  // ══════════════════════════════════════════════════════════════════
  // DATA & DATASETS
  // ══════════════════════════════════════════════════════════════════
  {
    id: "load_dataset",
    shape: "stack",
    label: [
      "load dataset",
      {
        type: "dropdown",
        name: "dataset",
        options: [
          "Iris Flowers",
          "Titanic Survival",
          "House Prices",
          "Spam Detector",
          "Shapes (pictures)",
          "My drawings",
          "My table",
          "Custom CSV",
        ],
        default: "Iris Flowers",
      },
    ],
    tooltip:
      '📦 Loads data to learn from. "Iris Flowers" is perfect for beginners. Pick "My drawings" to draw your own pictures, or "My table" to type your own examples.',
    xp: 10,
    level: 1,
  },
  {
    id: "show_dataset",
    shape: "stack",
    label: ["show the data"],
    tooltip:
      "👀 Shows the first rows of your data as a table on the Stage, so you can see what the model will learn from.",
    xp: 5,
    level: 1,
  },
  {
    id: "split_data",
    shape: "stack",
    label: [
      "split into practice and test",
      {
        type: "dropdown",
        name: "ratio",
        options: ["80% / 20%", "70% / 30%", "90% / 10%", "60% / 40%"],
      },
    ],
    tooltip:
      "✂️ Splits your data into two piles: practice data the model learns from, and test data it never sees until the test.",
    xp: 10,
    level: 1,
  },
  {
    id: "normalize_data",
    shape: "stack",
    label: ["scale numbers to 0–1"],
    tooltip:
      "📏 Squishes every number column so it fits between 0 and 1, so big numbers don't drown out small ones.",
    xp: 15,
    level: 2,
  },
  {
    id: "shuffle_dataset",
    shape: "stack",
    label: ["shuffle the rows"],
    tooltip:
      "🔀 Mixes up the order of the rows, like shuffling a deck of cards.",
    xp: 5,
    level: 2,
  },
  {
    id: "filter_dataset",
    shape: "stack",
    label: [
      "keep rows where",
      { type: "text", name: "col", default: "species", width: 70 },
      { type: "dropdown", name: "op", options: ["=", "≠", ">", "<"] },
      { type: "text", name: "val", default: "setosa", width: 65 },
    ],
    tooltip: "🔍 Keeps only the rows that match your rule, like \"species = setosa\".",
    xp: 15,
    level: 3,
  },
  {
    id: "drop_column",
    shape: "stack",
    label: [
      "leave out",
      { type: "column", name: "col", default: "a column" },
    ],
    tooltip:
      "🙈 Hides one clue column from your models. Does the test score drop? Then that clue was important!",
    xp: 10,
    level: 2,
  },
  {
    id: "set_answer",
    shape: "stack",
    label: [
      "make",
      { type: "column", name: "col", default: "a column" },
      "the answer",
    ],
    tooltip:
      "🎯 Picks which column your models learn to guess. Every other column becomes a clue.",
    xp: 10,
    level: 2,
  },
  {
    id: "show_correlation_heatmap",
    shape: "stack",
    label: ["show correlation heatmap"],
    tooltip:
      "🔥 A color grid showing which number columns go up and down together. Brighter squares mean they move together more.",
    xp: 15,
    level: 2,
  },

  // ══════════════════════════════════════════════════════════════════
  // MACHINE LEARNING
  // ══════════════════════════════════════════════════════════════════
  {
    id: "create_knn",
    shape: "stack",
    makes: "knn",
    label: [
      "create KNN  k =",
      { type: "number", name: "k", default: 3, min: 1, max: 20 },
      "named",
      { type: "text", name: "model", default: "myKNN", width: 70 },
    ],
    tooltip:
      "🔵 K-Nearest Neighbors: finds the k practice examples most like a new one and lets them vote. A great first model!",
    xp: 20,
    level: 1,
  },
  {
    id: "create_decision_tree",
    shape: "stack",
    makes: "tree",
    label: [
      "create decision tree with up to",
      { type: "number", name: "depth", default: 5, min: 1, max: 10 },
      "questions named",
      { type: "text", name: "model", default: "myTree", width: 75 },
    ],
    tooltip:
      "🌳 Decision Tree: learns a series of yes/no questions from your data. More questions let it learn more, but too many and it starts memorizing.",
    xp: 20,
    level: 2,
  },
  {
    id: "create_linear_reg",
    shape: "stack",
    makes: "reg",
    label: [
      "create linear regression named",
      { type: "text", name: "model", default: "myReg", width: 60 },
    ],
    tooltip:
      "📈 Linear Regression: draws the best straight line through your data to predict a number, like a house's price. It uses the other columns as clues to guess the last column.",
    xp: 20,
    level: 2,
  },
  {
    id: "create_logistic_reg",
    shape: "stack",
    makes: "logreg",
    label: [
      "create logistic regression named",
      { type: "text", name: "model", default: "myLogReg", width: 75 },
    ],
    tooltip:
      "📊 Logistic Regression: gives the chance (0% to 100%) that the answer is yes. Great for yes/no questions like \"did this passenger survive?\"",
    xp: 20,
    level: 2,
  },
  {
    id: "create_kmeans",
    shape: "stack",
    makes: "kmeans",
    label: [
      "create K-Means  k =",
      { type: "number", name: "k", default: 3, min: 2, max: 10 },
      "named",
      { type: "text", name: "model", default: "myKMeans", width: 70 },
    ],
    tooltip:
      "🎯 K-Means: sorts examples into k groups of similar ones, without being told the answers.",
    xp: 20,
    level: 2,
  },
  {
    id: "train_model",
    shape: "stack",
    label: [
      "train",
      { type: "model", name: "model", default: "my model" },
    ],
    tooltip:
      "🏋️ Lets a model study the practice data and learn the pattern. Pick which model from the list. Works with every kind of model.",
    xp: 25,
    level: 1,
  },
  {
    id: "show_accuracy",
    shape: "stack",
    label: [
      "test",
      { type: "model", name: "model", default: "my model" },
    ],
    tooltip:
      "🎯 Gives your model a test on data it has never seen and shows its score. Works with every kind of model.",
    xp: 20,
    level: 1,
  },
  {
    id: "predict_ml",
    shape: "stack",
    label: [
      "predict with",
      { type: "model", name: "model", default: "my model" },
      "for",
      { type: "text", name: "input", default: "5.1,3.5,1.4,0.2", width: 130 },
    ],
    tooltip:
      "🔮 Asks your trained model about one new example. Type its numbers separated by commas, in the same order as the columns. For pictures, it picks a test picture for you.",
    xp: 15,
    level: 2,
  },
  {
    id: "guess_drawing",
    shape: "stack",
    label: [
      "let",
      { type: "model", name: "model", default: "my model" },
      "guess my drawing",
    ],
    tooltip:
      "✏️ Opens a drawing pad. Draw something, and your model guesses what it is. Train it on pictures first, like \"My drawings\" or \"Shapes (pictures)\".",
    xp: 15,
    level: 2,
  },
  {
    id: "show_confusion_matrix",
    shape: "stack",
    label: [
      "show confusion matrix for",
      { type: "model", name: "model", default: "my model" },
    ],
    tooltip:
      "📊 A grid that shows, for each kind of answer, how often the model got it right and what it mixed it up with.",
    xp: 25,
    level: 3,
  },
  {
    id: "compare_models",
    shape: "stack",
    label: [
      "compare",
      { type: "model", name: "m1", default: "model 1" },
      "vs",
      { type: "model", name: "m2", default: "model 2" },
    ],
    tooltip:
      "⚔️ Tests two models on the same test data and shows their scores side by side. Pick the two models from the lists. Which one learned better?",
    xp: 25,
    level: 3,
  },
  {
    id: "show_clusters",
    shape: "stack",
    label: [
      "show clusters for",
      { type: "model", name: "model", default: "my model", only: "kmeans" },
      "using columns",
      { type: "number", name: "x", default: 0, min: 0, max: 20 },
      "and",
      { type: "number", name: "y", default: 1, min: 0, max: 20 },
    ],
    tooltip:
      "🗺️ Draws your data as dots, colored by the group K-Means put each one in. Column 0 is the first column.",
    xp: 20,
    level: 2,
  },
  {
    id: "show_regression_line",
    shape: "stack",
    label: [
      "show regression line for",
      { type: "model", name: "model", default: "my model", only: "reg" },
      "using column",
      { type: "number", name: "x", default: 0, min: 0, max: 20 },
    ],
    tooltip:
      "📈 Draws your data as dots with the model's straight line through them. Column 0 is the first column.",
    xp: 20,
    level: 2,
  },
  {
    id: "show_roc_curve",
    shape: "stack",
    label: [
      "show ROC curve for",
      { type: "model", name: "model", default: "my model", only: "logreg" },
    ],
    tooltip:
      "📉 Shows the trade-off between catching more yes answers and making more false alarms. The closer the AUC score is to 1, the better.",
    xp: 25,
    level: 3,
  },

  // ══════════════════════════════════════════════════════════════════
  // NEURAL NETWORKS
  // ══════════════════════════════════════════════════════════════════
  {
    id: "plot_history",
    shape: "stack",
    label: [
      "show training progress of",
      { type: "model", name: "model", default: "my model", only: "nn" },
    ],
    tooltip:
      "📈 Draws how a neural network's mistakes shrank over its practice rounds. Did it keep getting better?",
    xp: 15,
    level: 2,
  },

  {
    // A container: layer blocks go inside it, top to bottom, like a recipe
    id: "neural_network",
    shape: "c-block",
    makes: "nn",
    color: "#2563EB",
    dark: "#1E3A8A",
    label: [
      "neural network",
      { type: "text", name: "model", default: "myNN", width: 70 },
      "practices",
      { type: "number", name: "rounds", default: 50, min: 1, max: 300 },
      "rounds",
    ],
    tooltip:
      "🧠 Holds the layers of your neural network. Put layer blocks inside it. Data flows through them from top to bottom, and a last layer that picks the answer is added for you.",
    xp: 20,
    level: 2,
  },
  {
    id: "linear_layer",
    shape: "stack",
    label: [
      "linear layer",
      { type: "number", name: "units", default: 16, min: 1, max: 256 },
      "neurons",
    ],
    tooltip:
      "🔲 A row of neurons. Each one looks at every number coming in, multiplies each by its own weight and adds them up. Training tunes those weights.",
    xp: 15,
    level: 2,
  },
  {
    id: "relu_layer",
    shape: "stack",
    label: ["ReLU"],
    tooltip:
      "📐 Turns negative numbers into 0 and lets positive ones through. That little bend lets the network learn curvy patterns. Put one after each linear layer.",
    xp: 15,
    level: 2,
  },
  {
    id: "dropout_layer",
    shape: "stack",
    label: [
      "dropout",
      { type: "number", name: "rate", default: 20, min: 0, max: 80 },
      "%",
    ],
    tooltip:
      "💧 While practicing, switches off some neurons at random, so the network learns real patterns instead of memorizing answers.",
    xp: 20,
    level: 3,
  },

  {
    id: "conv_layer",
    shape: "stack",
    label: [
      "conv layer",
      { type: "number", name: "filters", default: 8, min: 1, max: 32 },
      "pattern finders",
    ],
    tooltip:
      "🔍 For pictures. Slides tiny 3×3 windows across the picture, and each one learns to light up when it spots its pattern, like an edge or a corner.",
    xp: 20,
    level: 3,
  },
  {
    id: "pool_layer",
    shape: "stack",
    label: ["pool layer (shrink by half)"],
    tooltip:
      "🗜️ For pictures. Shrinks the picture by half, keeping the strongest signal from each 2×2 square. Put it after a conv layer.",
    xp: 15,
    level: 3,
  },

  // ══════════════════════════════════════════════════════════════════
  // COMPUTER VISION
  // ══════════════════════════════════════════════════════════════════
  {
    id: "load_image_url",
    shape: "stack",
    label: [
      "load image from URL",
      {
        type: "text",
        name: "url",
        default:
          "https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Cute_dog.jpg/330px-Cute_dog.jpg",
        width: 200,
      },
    ],
    tooltip: "🖼️ Loads a picture from a link. Links from Wikimedia Commons work best, because some websites don't let other sites read their pictures.",
    xp: 15,
    level: 3,
  },
  {
    id: "load_sample_image",
    shape: "stack",
    label: [
      "load sample image",
      {
        type: "dropdown",
        name: "img",
        options: [
          "🐱 Cat",
          "🐶 Dog",
          "🚗 Car",
          "🌸 Flower",
          "🍕 Pizza",
          "🦋 Butterfly",
        ],
      },
    ],
    tooltip: "📸 Loads a real photo of a cat, dog, car, flower, pizza or butterfly.",
    xp: 10,
    level: 3,
  },
  {
    id: "classify_image",
    shape: "stack",
    label: [
      "classify image using",
      {
        type: "dropdown",
        name: "model",
        options: ["MobileNet (fast)", "MobileNet (accurate)"],
      },
    ],
    tooltip:
      "🏷️ Asks MobileNet, an AI that already learned from over a million photos, what's in the picture. It picks from 1,000 kinds of things.",
    xp: 25,
    level: 3,
  },
  {
    id: "detect_objects",
    shape: "stack",
    label: ["find objects in the picture"],
    tooltip:
      "🔍 Finds things in the picture and draws a box around each one. It knows 80 everyday things, like people, dogs, cars and pizza.",
    xp: 30,
    level: 4,
  },
  {
    id: "apply_filter",
    shape: "stack",
    label: [
      "apply",
      {
        type: "dropdown",
        name: "filter",
        options: [
          "grayscale",
          "sepia",
          "invert",
          "blur",
          "brighten",
          "high contrast",
        ],
      },
      "filter",
    ],
    tooltip: "🎨 Changes the picture's pixels, like making it gray or blurry. Try classifying it afterward to see if the AI is fooled.",
    xp: 10,
    level: 3,
  },
  {
    id: "show_image",
    shape: "stack",
    label: ["show image on the Stage"],
    tooltip: "🖼️ Shows the current picture on the Stage.",
    xp: 5,
    level: 3,
  },

  // ══════════════════════════════════════════════════════════════════
  // NATURAL LANGUAGE
  // ══════════════════════════════════════════════════════════════════
  {
    id: "analyze_sentiment",
    shape: "stack",
    label: [
      "does",
      {
        type: "text",
        name: "text",
        default: "I love building AI projects!",
        width: 200,
      },
      "sound happy or sad?",
    ],
    tooltip:
      "😊😐😢 Guesses whether a sentence sounds happy, sad, or neutral.",
    xp: 20,
    level: 3,
  },
  {
    id: "tokenize_text",
    shape: "stack",
    label: [
      "split",
      { type: "text", name: "text", default: "Hello AI World", width: 160 },
      "into words",
    ],
    tooltip:
      "✂️ Splits a sentence into separate words. Computers usually do this first when working with text.",
    xp: 10,
    level: 3,
  },
  {
    id: "classify_spam",
    shape: "stack",
    label: [
      "is",
      {
        type: "text",
        name: "text",
        default: "FREE PRIZE WINNER CLICK NOW",
        width: 180,
      },
      "spam?",
    ],
    tooltip:
      "📧 Checks a message for warning signs like \"FREE\" or \"CLICK NOW\" to guess if it is spam (junk) or ham (a normal message).",
    xp: 25,
    level: 4,
  },
  {
    id: "word_frequency",
    shape: "stack",
    label: [
      "count the words in",
      {
        type: "text",
        name: "text",
        default: "the cat sat on the mat the cat",
        width: 200,
      },
    ],
    tooltip:
      "📊 Counts and visualizes how often each word appears in the text.",
    xp: 15,
    level: 3,
  },
  {
    id: "encode_text",
    shape: "stack",
    label: [
      "turn",
      { type: "text", name: "text", default: "Hello AI", width: 130 },
      "into numbers",
    ],
    tooltip:
      "🔢 Turns each letter into a number. Computers can only learn from numbers, so text has to become numbers first.",
    xp: 15,
    level: 4,
  },

  // ══════════════════════════════════════════════════════════════════
  // REINFORCEMENT LEARNING
  // ══════════════════════════════════════════════════════════════════
  {
    id: "create_agent",
    shape: "stack",
    makes: "robot",
    label: [
      "create robot named",
      { type: "text", name: "agent", default: "myRobot", width: 85 },
    ],
    tooltip:
      "🤖 Creates a robot (an agent) that learns by trying things and getting points for good moves.",
    xp: 25,
    level: 4,
  },
  {
    id: "set_env",
    shape: "stack",
    label: [
      "robot world:",
      {
        type: "dropdown",
        name: "env",
        options: ["Grid World 4×4", "Maze 6×6"],
      },
    ],
    tooltip:
      "🌍 Picks the world your robot explores: a small grid or a bigger maze, with walls and a goal.",
    xp: 15,
    level: 4,
  },
  {
    id: "set_reward",
    shape: "stack",
    label: [
      "give",
      { type: "robot", name: "agent", default: "my robot" },
      { type: "number", name: "reward", default: 10, min: -100, max: 100 },
      "points when it",
      {
        type: "dropdown",
        name: "event",
        options: ["reaches goal", "hits wall", "falls off", "takes a step"],
      },
    ],
    tooltip:
      "🎁 Sets how many points the robot gets. Positive points mean \"do more of that\", negative points mean \"avoid that\". Use it before training.",
    xp: 20,
    level: 4,
  },
  {
    id: "train_agent",
    shape: "stack",
    label: [
      "let",
      { type: "robot", name: "agent", default: "my robot" },
      "practice",
      { type: "number", name: "episodes", default: 200, min: 10, max: 2000 },
      "rounds",
    ],
    tooltip:
      "🏃 Lets your robot practice many rounds. At first it moves randomly, then it learns which moves earn points.",
    xp: 35,
    level: 4,
  },
  {
    id: "visualize_agent",
    shape: "stack",
    label: [
      "watch",
      { type: "robot", name: "agent", default: "my robot" },
      "find its way",
    ],
    tooltip:
      "🎬 Shows your trained robot moving through its world, using what it learned.",
    xp: 15,
    level: 4,
  },

  // ══════════════════════════════════════════════════════════════════
  // LOGIC & CONTROL
  // ══════════════════════════════════════════════════════════════════
  {
    id: "when_run",
    shape: "hat",
    label: ["🚀  when Run is clicked"],
    tooltip:
      "▶ The start of your program. Everything snapped below it runs when you click Run.",
    xp: 5,
    level: 1,
  },
  {
    id: "repeat",
    shape: "c-block",
    label: [
      "repeat",
      { type: "number", name: "times", default: 3, min: 1, max: 100 },
      "times",
    ],
    tooltip:
      "🔁 Runs the blocks inside it this many times.",
    xp: 10,
    level: 1,
  },
  {
    id: "if_accuracy",
    shape: "c-block",
    label: [
      "if test score >",
      { type: "number", name: "threshold", default: 80, min: 0, max: 100 },
      "%",
    ],
    tooltip:
      "✅ Runs the blocks inside only if your last test score was higher than this number.",
    xp: 15,
    level: 2,
  },
  {
    id: "wait",
    shape: "stack",
    label: [
      "wait",
      {
        type: "number",
        name: "secs",
        default: 1,
        min: 0.1,
        max: 10,
        step: 0.1,
      },
      "seconds",
    ],
    tooltip: "⏱ Pauses your program for the given number of seconds.",
    xp: 5,
    level: 1,
  },
  {
    id: "print",
    shape: "stack",
    label: [
      "print",
      { type: "text", name: "msg", default: "Hello, AI World! 🤖", width: 210 },
    ],
    tooltip:
      "📋 Writes a message in the Console tab on the right.",
    xp: 5,
    level: 1,
  },
  {
    id: "stop_all",
    shape: "cap",
    label: ["⛔ stop program"],
    tooltip: "🛑 Immediately stops all running blocks.",
    xp: 5,
    level: 1,
  },

  // ══════════════════════════════════════════════════════════════════
  // OUTPUT & VISUALIZATION
  // ══════════════════════════════════════════════════════════════════
  {
    id: "say",
    shape: "stack",
    label: [
      "say",
      {
        type: "text",
        name: "msg",
        default: "Hello! I am an AI! 🤖",
        width: 195,
      },
      "on the Stage",
    ],
    tooltip:
      "💬 Shows your message in a speech bubble on the Stage.",
    xp: 5,
    level: 1,
  },
  {
    id: "show_bar_chart",
    shape: "stack",
    label: [
      "show bar chart of",
      {
        type: "dropdown",
        name: "data",
        options: [
          "how many of each kind",
          "average of each column",
          "test scores of my models",
        ],
      },
    ],
    tooltip: "📊 Draws a bar chart on the Stage: how many examples of each kind, the average of each column, or the test scores of every model you made.",
    xp: 15,
    level: 1,
  },
  {
    id: "show_scatter",
    shape: "stack",
    label: [
      "scatter plot of columns",
      { type: "number", name: "x", default: 0, min: 0, max: 20 },
      "and",
      { type: "number", name: "y", default: 1, min: 0, max: 20 },
    ],
    tooltip:
      "🔵 Draws two columns against each other as dots, colored by their kind. Column 0 is the first column.",
    xp: 15,
    level: 2,
  },
  {
    id: "show_result_card",
    shape: "stack",
    label: ["show last prediction as card"],
    tooltip:
      "🃏 Shows your last prediction as a card with its answer and how sure the model was.",
    xp: 10,
    level: 2,
  },
  {
    id: "clear_stage",
    shape: "stack",
    label: ["clear the Stage"],
    tooltip: "🧹 Clears everything off the Stage.",
    xp: 5,
    level: 1,
  },
  {
    id: "play_sound",
    shape: "stack",
    label: [
      "play sound",
      {
        type: "dropdown",
        name: "sound",
        options: [
          "success 🔔",
          "error ❌",
          "level up ⬆️",
          "thinking 🤔",
          "training 🏋️",
        ],
      },
    ],
    tooltip: "🔊 Plays a short sound, like a ding when training finishes.",
    xp: 5,
    level: 1,
  },
];

// ─── Palette layout ──────────────────────────────────────────────────────────
// One place that decides which category each block lives in, the order it
// shows up in, and the small labels that split longer categories into groups.
NB.PALETTE = {
  data: [
    { blocks: ["load_dataset", "show_dataset", "split_data", "normalize_data", "shuffle_dataset", "filter_dataset", "drop_column", "set_answer"] },
  ],
  models: [
    { label: "Ready-made models", blocks: ["create_knn", "create_decision_tree", "create_linear_reg", "create_logistic_reg", "create_kmeans"] },
    { label: "Build your own neural network", blocks: ["neural_network", "linear_layer", "relu_layer", "dropout_layer", "conv_layer", "pool_layer"] },
  ],
  train: [
    { blocks: ["train_model", "show_accuracy", "predict_ml", "guess_drawing", "show_confusion_matrix", "compare_models"] },
  ],
  charts: [
    { blocks: ["show_bar_chart", "show_scatter", "show_correlation_heatmap", "plot_history", "show_regression_line", "show_clusters", "show_roc_curve", "show_result_card"] },
  ],
  more: [
    { label: "Pictures", blocks: ["load_sample_image", "load_image_url", "show_image", "apply_filter", "classify_image", "detect_objects"] },
    { label: "Words", blocks: ["tokenize_text", "analyze_sentiment", "classify_spam", "word_frequency", "encode_text"] },
    { label: "Robots", blocks: ["create_agent", "set_env", "set_reward", "train_agent", "visualize_agent"] },
  ],
  control: [
    { blocks: ["when_run", "repeat", "if_accuracy", "wait", "print", "say", "play_sound", "clear_stage", "stop_all"] },
  ],
};

// Apply the layout: set each block's category and group, and put NB.BLOCKS in
// palette order. A block missing from the layout would never show up, so warn.
(() => {
  const order = [];
  Object.entries(NB.PALETTE).forEach(([category, groups]) => {
    groups.forEach((group) => {
      group.blocks.forEach((id) => {
        const def = NB.BLOCKS.find((b) => b.id === id);
        if (!def) return console.warn(`Palette lists unknown block "${id}"`);
        def.category = category;
        def.group = group.label || null;
        order.push(def);
      });
    });
  });
  NB.BLOCKS.filter((b) => !order.includes(b)).forEach((b) =>
    console.warn(`Block "${b.id}" is not in the palette layout`),
  );
  NB.BLOCKS = order.concat(NB.BLOCKS.filter((b) => !order.includes(b)));
})();

// ─── Helper: look up a block definition by id ────────────────────────────────
NB.getBlockDef = (id) => NB.BLOCKS.find((b) => b.id === id);
NB.getCategoryDef = (id) => NB.CATEGORIES.find((c) => c.id === id);
