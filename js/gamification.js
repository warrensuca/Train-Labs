'use strict';
// ============================================================================
// Train Labs — Gamification System
// XP, Levels, Badges, Missions, LocalStorage persistence
// ============================================================================

window.NB = window.NB || {};

NB.GAMIFICATION = (() => {

  // ── Constants ──────────────────────────────────────────────────────────────
  const STORAGE_KEY = 'neuralblocks_save_v2';
  const XP_PER_LEVEL = [0, 100, 250, 500, 900, 1500, 2500, 4000, 6000, 9000, 13000];

  // ── Badge Definitions ──────────────────────────────────────────────────────
  const BADGES = [
    { id: 'starter',     icon: '🌱', name: 'First Steps',       desc: 'Run your first program!',               trigger: 'run_count',    threshold: 1   },
    { id: 'data_wrangler',icon: '🗄️', name: 'Data Wrangler',    desc: 'Load 3 different datasets',             trigger: 'datasets_loaded', threshold: 3 },
    { id: 'ml_wizard',   icon: '🤖', name: 'ML Wizard',         desc: 'Train your first model',                trigger: 'models_trained', threshold: 1  },
    { id: 'accuracy_ace',icon: '🎯', name: 'Accuracy Ace',      desc: 'Get 90% or more right with any model',    trigger: 'best_accuracy',  threshold: 90 },
    { id: 'neural_arch', icon: '🧠', name: 'Neural Architect',  desc: 'Build and train a neural network',      trigger: 'nn_trained',   threshold: 1   },
    { id: 'vision_master',icon: '👁️',name: 'Vision Master',    desc: 'Ask the picture AI about a photo',      trigger: 'images_classified', threshold: 1},
    { id: 'nlp_lord',    icon: '💬', name: 'Language Lord',     desc: 'Check if 5 sentences sound happy or sad', trigger: 'sentiments_analyzed', threshold: 5},
    { id: 'rl_explorer', icon: '🎮', name: 'RL Explorer',       desc: 'Teach your first robot',                trigger: 'agents_trained', threshold: 1  },
    { id: 'block_master',icon: '🧩', name: 'Block Master',      desc: 'Use 50 total blocks',                   trigger: 'blocks_used',  threshold: 50  },
    { id: 'speedrunner', icon: '⚡', name: 'Speed Runner',      desc: 'Train and test a model using fewer than 5 blocks', trigger: 'quick_pipeline', threshold: 1},
    { id: 'level_5',     icon: '⭐', name: 'Rising Star',       desc: 'Reach Level 5',                         trigger: 'level',        threshold: 5   },
    { id: 'level_10',    icon: '🌟', name: 'AI Champion',       desc: 'Reach Level 10',                        trigger: 'level',        threshold: 10  },
  ];

  // ── Mission Definitions ────────────────────────────────────────────────────
  const MISSIONS = [
    {
      id: 'mission_1',
      section: 'Getting started',
      name: 'First Steps in AI',
      icon: `<svg width="21" height="19" viewBox="0 0 21 19" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M8.42822 13.5C8.92822 13.8 9.62822 14 10.4282 14C11.2282 14 11.9282 13.8 12.4282 13.5M13.4282 9.5H13.4382" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/><path d="M17.8082 4.313C18.5093 5.3324 18.9927 6.4854 19.2282 7.7C19.5664 7.86377 19.8515 8.11948 20.0511 8.43782C20.2506 8.75617 20.3564 9.12429 20.3564 9.5C20.3564 9.87571 20.2506 10.2438 20.0511 10.5622C19.8515 10.8805 19.5664 11.1362 19.2282 11.3C18.7965 13.3135 17.6874 15.118 16.0859 16.4125C14.4844 17.707 12.4875 18.4132 10.4282 18.4132C8.36898 18.4132 6.37201 17.707 4.77053 16.4125C3.16905 15.118 2.05993 13.3135 1.62822 11.3C1.29008 11.1362 1.0049 10.8805 0.805367 10.5622C0.60583 10.2438 0.5 9.87571 0.5 9.5C0.5 9.12429 0.60583 8.75617 0.805367 8.43782C1.0049 8.11948 1.29008 7.86377 1.62822 7.7C2.04249 5.6705 3.14411 3.84602 4.74725 2.53437C6.35038 1.22271 8.35688 0.504181 10.4282 0.5C12.4282 0.5 13.9282 1.6 13.9282 3C13.9282 4.4 13.0282 5.5 11.9282 5.5C11.1282 5.5 10.4282 5.1 10.4282 4.5M7.42822 9.5H7.43822" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
      description: 'Snap your first blocks together, load some data, and say hello.',
      analogy: 'Building a program is like building with LEGO. Each block does one small job, and snapping them together in the right order makes something bigger.',
      xpReward: 50,
      steps: [
        { desc: 'Load a dataset using the "load dataset" block', blockId: 'load_dataset', done: false },
        { desc: 'Print something using the "print" block',       blockId: 'print',        done: false },
      ]
    },
    {
      id: 'mission_2',
      section: 'Classic machine learning',
      name: 'My First Model',
      icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M18.75 4.5H12.75V1.5C12.75 1.30109 12.671 1.11032 12.5303 0.96967C12.3897 0.829018 12.1989 0.75 12 0.75C11.8011 0.75 11.6103 0.829018 11.4697 0.96967C11.329 1.11032 11.25 1.30109 11.25 1.5V4.5H5.25C4.45435 4.5 3.69129 4.81607 3.12868 5.37868C2.56607 5.94129 2.25 6.70435 2.25 7.5V18C2.25 18.7956 2.56607 19.5587 3.12868 20.1213C3.69129 20.6839 4.45435 21 5.25 21H18.75C19.5456 21 20.3087 20.6839 20.8713 20.1213C21.4339 19.5587 21.75 18.7956 21.75 18V7.5C21.75 6.70435 21.4339 5.94129 20.8713 5.37868C20.3087 4.81607 19.5456 4.5 18.75 4.5ZM20.25 18C20.25 18.3978 20.092 18.7794 19.8107 19.0607C19.5294 19.342 19.1478 19.5 18.75 19.5H5.25C4.85218 19.5 4.47064 19.342 4.18934 19.0607C3.90804 18.7794 3.75 18.3978 3.75 18V7.5C3.75 7.10218 3.90804 6.72064 4.18934 6.43934C4.47064 6.15804 4.85218 6 5.25 6H18.75C19.1478 6 19.5294 6.15804 19.8107 6.43934C20.092 6.72064 20.25 7.10218 20.25 7.5V18ZM15.375 12.75H8.625C7.92881 12.75 7.26113 13.0266 6.76884 13.5188C6.27656 14.0111 6 14.6788 6 15.375C6 16.0712 6.27656 16.7389 6.76884 17.2312C7.26113 17.7234 7.92881 18 8.625 18H15.375C16.0712 18 16.7389 17.7234 17.2312 17.2312C17.7234 16.7389 18 16.0712 18 15.375C18 14.6788 17.7234 14.0111 17.2312 13.5188C16.7389 13.0266 16.0712 12.75 15.375 12.75ZM13.125 14.25V16.5H10.875V14.25H13.125ZM7.5 15.375C7.5 15.0766 7.61853 14.7905 7.8295 14.5795C8.04048 14.3685 8.32663 14.25 8.625 14.25H9.375V16.5H8.625C8.32663 16.5 8.04048 16.3815 7.8295 16.1705C7.61853 15.9595 7.5 15.6734 7.5 15.375ZM15.375 16.5H14.625V14.25H15.375C15.6734 14.25 15.9595 14.3685 16.1705 14.5795C16.3815 14.7905 16.5 15.0766 16.5 15.375C16.5 15.6734 16.3815 15.9595 16.1705 16.1705C15.9595 16.3815 15.6734 16.5 15.375 16.5ZM6.75 10.125C6.75 9.9025 6.81598 9.68499 6.9396 9.49998C7.06321 9.31498 7.23891 9.17078 7.44448 9.08564C7.65005 9.00049 7.87625 8.97821 8.09448 9.02162C8.31271 9.06502 8.51316 9.17217 8.6705 9.3295C8.82783 9.48684 8.93498 9.68729 8.97838 9.90552C9.02179 10.1238 8.99951 10.35 8.91436 10.5555C8.82922 10.7611 8.68502 10.9368 8.50002 11.0604C8.31501 11.184 8.0975 11.25 7.875 11.25C7.57663 11.25 7.29048 11.1315 7.0795 10.9205C6.86853 10.7095 6.75 10.4234 6.75 10.125ZM15 10.125C15 9.9025 15.066 9.68499 15.1896 9.49998C15.3132 9.31498 15.4889 9.17078 15.6945 9.08564C15.9 9.00049 16.1262 8.97821 16.3445 9.02162C16.5627 9.06502 16.7632 9.17217 16.9205 9.3295C17.0778 9.48684 17.185 9.68729 17.2284 9.90552C17.2718 10.1238 17.2495 10.35 17.1644 10.5555C17.0792 10.7611 16.935 10.9368 16.75 11.0604C16.565 11.184 16.3475 11.25 16.125 11.25C15.8266 11.25 15.5405 11.1315 15.3295 10.9205C15.1185 10.7095 15 10.4234 15 10.125Z" fill="currentColor"/></svg>`,
      description: 'Teach the computer to tell three kinds of flowers apart by comparing each one to its closest neighbors.',
      analogy: 'When you get a new toy, you organize it into the bin with the toys it looks most like. KNN categorizes a new flower the same way: it finds the flowers it looks most like and puts it with them.',
      xpReward: 100,
      steps: [
        { desc: 'Load the Iris Flowers dataset',        blockId: 'load_dataset',  match: { dataset: 'Iris Flowers' }, done: false },
        { desc: 'Split it into practice data and test data', blockId: 'split_data',    done: false },
        { desc: 'Create a KNN model',                   blockId: 'create_knn',    done: false },
        { desc: 'Train it on the practice data',        blockId: 'train_model',   done: false },
        { desc: 'Test it: see how many it gets right', blockId: 'show_accuracy', done: false },
      ]
    },
    {
      id: 'mission_7',
      section: 'Classic machine learning',
      name: 'Yes or No?',
      icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 6V18C4 18.5304 4.21071 19.0391 4.58579 19.4142C4.96086 19.7893 5.46957 20 6 20H18C18.5304 20 19.0391 19.7893 19.4142 19.4142C19.7893 19.0391 20 18.5304 20 18V6C20 5.46957 19.7893 4.96086 19.4142 4.58579C19.0391 4.21071 18.5304 4 18 4H6C5.46957 4 4.96086 4.21071 4.58579 4.58579C4.21071 4.96086 4 5.46957 4 6Z" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 14L10 11L12 13L15 10L17 12" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
      description: 'Use logistic regression to answer a yes/no question: did this Titanic passenger survive?',
      analogy: 'It\'s like guessing if it will rain. You can\'t be sure, so you say "70% chance," and if it\'s more than half, you bring an umbrella. Logistic regression gives a chance like that, then picks yes or no.',
      xpReward: 120,
      steps: [
        { desc: 'Load the Titanic Survival dataset',    blockId: 'load_dataset',        match: { dataset: 'Titanic Survival' }, done: false },
        { desc: 'Split it into practice data and test data', blockId: 'split_data',     done: false },
        { desc: 'Create a logistic regression model',   blockId: 'create_logistic_reg', done: false },
        { desc: 'Train it on the practice data',        blockId: 'train_model',         done: false },
        { desc: 'Test it: see how many it gets right', blockId: 'show_accuracy',       done: false },
      ]
    },
    {
      id: 'mission_8',
      section: 'Classic machine learning',
      name: 'Cluster Explorer',
      icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><g clip-path="url(#clip0_137_37)"><path d="M21 18C20.4642 18.0147 19.942 18.1726 19.488 18.4575L16.17 15.225C16.8463 14.3707 17.2349 13.3242 17.28 12.2355L19.635 12C19.835 12.5039 20.2112 12.9179 20.6938 13.1649C21.1763 13.412 21.7322 13.4752 22.2579 13.3429C22.7836 13.2106 23.2433 12.8917 23.5514 12.4456C23.8594 11.9996 23.9949 11.4567 23.9325 10.9182C23.8701 10.3797 23.6141 9.88226 23.2122 9.51847C22.8102 9.15469 22.2898 8.94938 21.7478 8.94079C21.2057 8.9322 20.679 9.1209 20.2658 9.47176C19.8526 9.82263 19.5809 10.3117 19.5015 10.848L17.115 11.04C16.9561 10.2194 16.6041 9.44846 16.0882 8.7909C15.5722 8.13333 14.9072 7.60804 14.148 7.25848L14.61 5.99998H15C15.7272 5.99452 16.4276 5.72508 16.9711 5.24181C17.5145 4.75853 17.8639 4.09431 17.9542 3.37272C18.0445 2.65112 17.8697 1.92128 17.4622 1.31896C17.0546 0.716633 16.4422 0.282844 15.7388 0.0982835C15.0354 -0.0862771 14.2889 -0.00904285 13.6381 0.315619C12.9874 0.64028 12.4767 1.19026 12.2012 1.86326C11.9256 2.53625 11.9039 3.28644 12.14 3.97425C12.3762 4.66207 12.8541 5.24069 13.485 5.60248L13.08 6.88498C12.7091 6.79964 12.3296 6.75736 11.949 6.75898C10.704 6.75898 9.56397 7.20298 8.67747 7.94248L4.18647 3.43648C4.44834 3.01375 4.56279 2.51617 4.51194 2.02151C4.46108 1.52684 4.24779 1.06296 3.90539 0.702347C3.56299 0.341736 3.11077 0.104713 2.6194 0.0283165C2.12803 -0.0480795 1.6252 0.0404558 1.18947 0.280087C0.75375 0.519719 0.409685 0.896945 0.211044 1.35282C0.012404 1.80869 -0.0296197 2.31753 0.09154 2.79982C0.2127 3.2821 0.490217 3.71066 0.880724 4.01853C1.27123 4.3264 1.75273 4.49623 2.24997 4.50148C2.67147 4.49998 3.06597 4.38298 3.40047 4.18048L7.88997 8.68648C7.14962 9.60841 6.7473 10.7561 6.74997 11.9385V12.243L5.75997 12.408C5.46779 11.7245 4.93229 11.1739 4.25725 10.8627C3.58221 10.5516 2.8157 10.5021 2.10628 10.7239C1.39685 10.9457 0.795015 11.423 0.417416 12.0632C0.0398166 12.7035 -0.0866608 13.4611 0.0624945 14.1893C0.21165 14.9174 0.625816 15.5643 1.22473 16.0045C1.82364 16.4447 2.56465 16.6469 3.30415 16.5719C4.04365 16.4969 4.72898 16.1501 5.22733 15.5986C5.72567 15.0471 6.00154 14.3303 6.00147 13.587L5.99997 13.4985L6.94497 13.353C7.2924 14.5822 8.07367 15.6438 9.14397 16.341L8.30997 18.123C8.04721 18.0463 7.77518 18.0059 7.50147 18.003H7.47597C6.76612 18.0033 6.07939 18.2553 5.53784 18.7143C4.99629 19.1732 4.63502 19.8093 4.51824 20.5095C4.40146 21.2096 4.53675 21.9285 4.90005 22.5384C5.26335 23.1482 5.83113 23.6095 6.50245 23.8401C7.17377 24.0708 7.90514 24.056 8.56656 23.7983C9.22797 23.5406 9.77657 23.0566 10.1148 22.4326C10.4531 21.8085 10.5591 21.0847 10.414 20.3898C10.269 19.695 9.88219 19.0741 9.32247 18.6375L10.1715 16.908C10.7175 17.127 11.352 17.2545 12.015 17.2545C13.2855 17.2545 14.4465 16.788 15.339 16.0185L18.603 19.2045C18.1975 19.7451 17.9864 20.4068 18.004 21.0824C18.0215 21.758 18.2667 22.4079 18.6997 22.9267C19.1327 23.4456 19.7283 23.803 20.3898 23.9411C21.0514 24.0793 21.7402 23.99 22.3446 23.6878C22.9491 23.3855 23.4338 22.8881 23.7202 22.2759C24.0066 21.6638 24.078 20.973 23.9227 20.3152C23.7675 19.6575 23.3947 19.0715 22.8647 18.6521C22.3348 18.2327 21.6788 18.0045 21.003 18.0045L21 18ZM7.49997 22.5C7.10215 22.5 6.72062 22.3419 6.43931 22.0606C6.15801 21.7793 5.99997 21.3978 5.99997 21C5.99997 20.6022 6.15801 20.2206 6.43931 19.9393C6.72062 19.658 7.10215 19.5 7.49997 19.5C7.8978 19.5 8.27933 19.658 8.56063 19.9393C8.84194 20.2206 8.99997 20.6022 8.99997 21C8.99997 21.3978 8.84194 21.7793 8.56063 22.0606C8.27933 22.3419 7.8978 22.5 7.49997 22.5ZM12 15.75C11.0054 15.75 10.0516 15.3549 9.34832 14.6516C8.64506 13.9484 8.24997 12.9945 8.24997 12C8.24997 11.0054 8.64506 10.0516 9.34832 9.34833C10.0516 8.64507 11.0054 8.24998 12 8.24998C12.9945 8.24998 13.9484 8.64507 14.6516 9.34833C15.3549 10.0516 15.75 11.0054 15.75 12C15.75 12.9945 15.3549 13.9484 14.6516 14.6516C13.9484 15.3549 12.9945 15.75 12 15.75Z" fill="currentColor"/></g><defs><clipPath id="clip0_137_37"><rect width="24" height="24" fill="white"/></clipPath></defs></svg>`,
      description: 'Let the computer sort flowers into groups by itself, without ever telling it the answers.',
      analogy: 'Dump a bag of mixed LEGO on the floor and sort it into piles, without anyone telling you what the piles should be. That\'s clustering: finding the groups on your own.',
      xpReward: 120,
      steps: [
        { desc: 'Load the Iris Flowers dataset',        blockId: 'load_dataset',   match: { dataset: 'Iris Flowers' }, done: false },
        { desc: 'Put every column on the same 0 to 1 scale', blockId: 'normalize_data', done: false },
        { desc: 'Create K-Means with k = 3 groups',     blockId: 'create_kmeans',  done: false },
        { desc: 'Train it so it finds the groups',      blockId: 'train_model',    done: false },
        { desc: 'Plot the groups it found on a scatter plot', blockId: 'show_scatter', altBlockIds: ['show_clusters'], done: false },
      ]
    },
    {
      id: 'mission_3',
      section: 'Neural networks',
      name: 'Your First Neural Network',
      icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 18V5.00001M12 5.00001C12 4.53984 12.1058 4.08582 12.3093 3.6731C12.5129 3.26037 12.8086 2.9 13.1737 2.61986C13.5387 2.33971 13.9634 2.14731 14.4147 2.05753C14.866 1.96775 15.332 1.983 15.7765 2.1021C16.221 2.22121 16.6321 2.44097 16.9781 2.74439C17.324 3.04781 17.5956 3.42675 17.7717 3.8519C17.9478 4.27705 18.0237 4.73702 17.9936 5.1962C17.9635 5.65539 17.8281 6.1015 17.598 6.50001M12 5.00001C12 4.53984 11.8942 4.08582 11.6907 3.6731C11.4871 3.26037 11.1914 2.9 10.8263 2.61986C10.4613 2.33971 10.0366 2.14731 9.5853 2.05753C9.13396 1.96775 8.66803 1.983 8.22353 2.1021C7.77904 2.22121 7.3679 2.44097 7.02193 2.74439C6.67596 3.04781 6.40442 3.42675 6.22833 3.8519C6.05224 4.27705 5.97632 4.73702 6.00643 5.1962C6.03655 5.65539 6.17189 6.1015 6.402 6.50001M15 13C14.1348 12.7471 13.3748 12.2206 12.834 11.4995C12.2932 10.7784 12.0005 9.90142 12 9.00001C11.9995 9.90142 11.7068 10.7784 11.166 11.4995C10.6252 12.2206 9.8652 12.7471 9 13" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/><path d="M17.997 5.125C18.5848 5.27614 19.1305 5.55905 19.5928 5.95231C20.0551 6.34557 20.4218 6.83887 20.6652 7.39485C20.9086 7.95082 21.0223 8.55489 20.9976 9.16131C20.973 9.76773 20.8107 10.3606 20.523 10.895" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/><path d="M18 18C18.8805 18 19.7364 17.7094 20.4349 17.1734C21.1335 16.6373 21.6356 15.8858 21.8635 15.0353C22.0914 14.1848 22.0323 13.2829 21.6954 12.4694C21.3585 11.6559 20.7625 10.9763 20 10.536" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/><path d="M19.967 17.483C20.0371 18.0252 19.9953 18.5761 19.8441 19.1015C19.693 19.627 19.4357 20.1158 19.0882 20.538C18.7407 20.9601 18.3104 21.3065 17.8238 21.5558C17.3372 21.8051 16.8046 21.9519 16.259 21.9873C15.7134 22.0227 15.1664 21.9459 14.6516 21.7616C14.1369 21.5773 13.6654 21.2894 13.2662 20.9158C12.8671 20.5421 12.5488 20.0906 12.331 19.5891C12.1132 19.0876 12.0006 18.5467 12 18C11.9994 18.5467 11.8867 19.0876 11.669 19.5891C11.4512 20.0906 11.1329 20.5421 10.7338 20.9158C10.3346 21.2894 9.86313 21.5773 9.34838 21.7616C8.83364 21.9459 8.28657 22.0227 7.74097 21.9873C7.19537 21.9519 6.66283 21.8051 6.17622 21.5558C5.68961 21.3065 5.25927 20.9601 4.91178 20.538C4.56429 20.1158 4.30703 19.627 4.15589 19.1015C4.00474 18.5761 3.96291 18.0252 4.033 17.483" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.00001 18C5.1195 18 4.26361 17.7094 3.56507 17.1734C2.86653 16.6373 2.36438 15.8858 2.13648 15.0353C1.90859 14.1848 1.96769 13.2829 2.30462 12.4694C2.64156 11.6559 3.23749 10.9763 4.00001 10.536" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.00299 5.125C5.41519 5.27614 4.86949 5.55905 4.40722 5.95231C3.94495 6.34557 3.57823 6.83887 3.33483 7.39485C3.09144 7.95082 2.97775 8.55489 3.00238 9.16131C3.02701 9.76773 3.18931 10.3606 3.47699 10.895" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
      description: 'Build a neural network one layer at a time, then train it to tell the flowers apart.',
      analogy: 'It\'s like a team passing a note down a line. Each person adds what they notice, and the last person makes the final guess. Training teaches every person what to look for.',
      xpReward: 200,
      steps: [
        { desc: 'Load the Iris Flowers dataset',        blockId: 'load_dataset',   match: { dataset: 'Iris Flowers' }, done: false },
        { desc: 'Split it into practice data and test data', blockId: 'split_data', done: false },
        { desc: 'Add a neural network block',           blockId: 'neural_network', done: false },
        { desc: 'Put a linear layer inside it',         blockId: 'linear_layer',   done: false },
        { desc: 'Add a ReLU under the linear layer',    blockId: 'relu_layer',     done: false },
        { desc: 'Train it',                             blockId: 'train_model',    done: false },
        { desc: 'Test it: see how many it gets right',  blockId: 'show_accuracy',  done: false },
      ]
    },
    {
      id: 'mission_4',
      section: 'Images, words and games',
      name: 'Vision Quest',
      icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M22 12C22 12 19 19 12 19C5 19 2 12 2 12C2 12 5 5 12 5C18.5 5 22 12 22 12Z" stroke="currentColor" stroke-width="0.75" stroke-linejoin="round"/><path d="M11.677 8.677C11.7116 8.6227 11.7593 8.57799 11.8158 8.54702C11.8723 8.51605 11.9356 8.49982 12 8.49982C12.0644 8.49982 12.1277 8.51605 12.1842 8.54702C12.2407 8.57799 12.2884 8.6227 12.323 8.677L12.759 9.362C13.2398 10.1193 13.8817 10.7612 14.639 11.242L15.323 11.677C15.3773 11.7116 15.422 11.7593 15.453 11.8158C15.484 11.8723 15.5002 11.9356 15.5002 12C15.5002 12.0644 15.484 12.1277 15.453 12.1842C15.422 12.2407 15.3773 12.2884 15.323 12.323L14.638 12.759C13.8807 13.2398 13.2388 13.8817 12.758 14.639L12.323 15.323C12.2884 15.3773 12.2407 15.422 12.1842 15.453C12.1277 15.484 12.0644 15.5002 12 15.5002C11.9356 15.5002 11.8723 15.484 11.8158 15.453C11.7593 15.422 11.7116 15.3773 11.677 15.323L11.241 14.638C10.7602 13.8807 10.1183 13.2388 9.361 12.758L8.677 12.323C8.6227 12.2884 8.57799 12.2407 8.54702 12.1842C8.51605 12.1277 8.49982 12.0644 8.49982 12C8.49982 11.9356 8.51605 11.8723 8.54702 11.8158C8.57799 11.7593 8.6227 11.7116 8.677 11.677L9.362 11.241C10.1193 10.7602 10.7612 10.1183 11.242 9.361L11.677 8.677Z" stroke="currentColor" stroke-width="0.75" stroke-linejoin="round"/></svg>`,
      description: 'Show a picture to an AI that already learned from millions of photos, and see what it thinks it is.',
      analogy: 'You learned what a dog looks like by seeing lots of dogs. This AI learned the same way, from millions of photos.',
      xpReward: 150,
      steps: [
        { desc: 'Load a sample image',               blockId: 'load_sample_image', done: false },
        { desc: 'Show the picture on the Stage',     blockId: 'show_image',        done: false },
        { desc: 'Ask the AI what is in the picture', blockId: 'classify_image',    done: false },
        { desc: 'Show its answer as a card',         blockId: 'show_result_card',  done: false },
      ]
    },
    {
      id: 'mission_5',
      section: 'Images, words and games',
      name: 'Language Learner',
      icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M2 12C2 17.523 6.477 22 12 22C17.523 22 22 17.523 22 12C22 6.477 17.523 2 12 2C6.477 2 2 6.477 2 12Z" stroke="currentColor" stroke-width="0.75" stroke-linecap="round" stroke-linejoin="round"/><path d="M13 2.04999C13 2.04999 16 5.99999 16 12C16 18 13 21.95 13 21.95M11 21.95C11 21.95 8 18 8 12C8 5.99999 11 2.04999 11 2.04999M2.63 15.5H21.37M2.63 8.49999H21.37" stroke="currentColor" stroke-width="0.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
      description: 'See how a computer turns sentences into words and numbers it can work with.',
      analogy: 'To read a sentence, you first notice where each word starts and stops. Computers start the same way, then count the words and look for happy or sad ones.',
      xpReward: 150,
      steps: [
        { desc: 'Split a sentence into words',      blockId: 'tokenize_text',     done: false },
        { desc: 'Check if a sentence sounds happy or sad', blockId: 'analyze_sentiment', done: false },
        { desc: 'Count which words show up most',  blockId: 'word_frequency',    done: false },
      ]
    },
    {
      id: 'mission_6',
      section: 'Images, words and games',
      name: 'Reward a Robot',
      icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M8.13798 8.39002V12.39M6.13798 10.39H10.138M16.031 3.88702H7.96998C6.58572 3.88729 5.25825 4.43737 4.27953 5.41628C3.3008 6.39519 2.75098 7.72277 2.75098 9.10702V17.372C2.75098 19.447 5.28398 20.457 6.71298 18.953L9.68898 15.819H14.313L17.188 19.279C18.562 20.933 21.251 19.961 21.251 17.812V9.10602C21.2507 7.72194 20.7008 6.39462 19.7221 5.41593C18.7434 4.43723 17.4151 3.88729 16.031 3.88702Z" stroke="currentColor" stroke-width="0.75" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.662 10.39C15.2143 10.39 15.662 9.9423 15.662 9.39001C15.662 8.83773 15.2143 8.39001 14.662 8.39001C14.1097 8.39001 13.662 8.83773 13.662 9.39001C13.662 9.9423 14.1097 10.39 14.662 10.39Z" fill="currentColor"/><path d="M16.862 12.59C17.4143 12.59 17.862 12.1423 17.862 11.59C17.862 11.0377 17.4143 10.59 16.862 10.59C16.3097 10.59 15.862 11.0377 15.862 11.59C15.862 12.1423 16.3097 12.59 16.862 12.59Z" fill="currentColor"/></svg>`,
      description: 'Teach a robot to find the goal in a maze by giving it points for good moves.',
      analogy: 'It\'s like training a puppy. Give it a treat when it does the right thing, and after enough tries it learns which moves earn treats.',
      xpReward: 250,
      steps: [
        { desc: 'Create a robot (an agent)',         blockId: 'create_agent',    done: false },
        { desc: 'Pick a world for it to explore',    blockId: 'set_env',         done: false },
        { desc: 'Give it points for reaching the goal', blockId: 'set_reward',   done: false },
        { desc: 'Let it practice many times',        blockId: 'train_agent',     done: false },
        { desc: 'Watch it find its way',             blockId: 'visualize_agent', done: false },
      ]
    },
    {
      id: 'mission_explore',
      section: 'Getting started',
      name: 'Explore Your Data',
      description: 'Good scientists look at their data first. Find out what is in the flower dataset before training anything.',
      analogy: 'Before you bake cookies, you check what\'s in the kitchen. Before you train a model, you look at your data the same way.',
      xpReward: 60,
      steps: [
        { desc: 'Load the Iris Flowers dataset',          blockId: 'load_dataset',  match: { dataset: 'Iris Flowers' }, done: false },
        { desc: 'Show a preview of the rows',             blockId: 'show_dataset',  done: false },
        { desc: 'Count the flowers of each kind with a bar chart', blockId: 'show_bar_chart', match: { data: 'how many of each kind' }, done: false },
        { desc: 'Plot two columns against each other',    blockId: 'show_scatter',  done: false },
        { desc: 'Show which columns move together',       blockId: 'show_correlation_heatmap', done: false },
      ]
    },
    {
      id: 'mission_linreg',
      section: 'Classic machine learning',
      name: 'Line of Best Fit',
      description: 'Predict house prices by drawing the straight line that fits the data best.',
      analogy: 'Taller kids usually wear bigger shoes. Draw one line through everyone\'s height and shoe size, and you can guess a new kid\'s shoe size just from how tall they are. That line is what linear regression finds.',
      xpReward: 120,
      steps: [
        { desc: 'Load the House Prices dataset',          blockId: 'load_dataset',      match: { dataset: 'House Prices' }, done: false },
        { desc: 'Split it into practice data and test data', blockId: 'split_data',     done: false },
        { desc: 'Create a linear regression model',       blockId: 'create_linear_reg', done: false },
        { desc: 'Train it on the practice data',          blockId: 'train_model',       done: false },
        { desc: 'Show the regression line',               blockId: 'show_regression_line', done: false },
      ]
    },
    {
      id: 'mission_tree',
      section: 'Classic machine learning',
      name: 'Decision Tree Detective',
      description: 'Build a tree of yes/no questions that guesses who survived the Titanic.',
      analogy: 'It\'s like playing 20 Questions. Each yes-or-no question narrows things down until you know the answer. A decision tree learns which questions to ask.',
      xpReward: 120,
      steps: [
        { desc: 'Load the Titanic Survival dataset',      blockId: 'load_dataset',         match: { dataset: 'Titanic Survival' }, done: false },
        { desc: 'Split it into practice data and test data', blockId: 'split_data',        done: false },
        { desc: 'Create a decision tree',                 blockId: 'create_decision_tree', done: false },
        { desc: 'Train it on the practice data',          blockId: 'train_model',          done: false },
        { desc: 'See which ones it gets mixed up (confusion matrix)', blockId: 'show_confusion_matrix', done: false },
      ]
    },
    {
      id: 'mission_predict',
      section: 'Classic machine learning',
      name: 'Make a Prediction',
      description: 'Use a trained model to name a flower it has never seen.',
      analogy: 'Once you know what apples look like, you can spot an apple you\'ve never seen before. Predicting is the model using what it learned on something brand new.',
      xpReward: 100,
      steps: [
        { desc: 'Load the Iris Flowers dataset',          blockId: 'load_dataset', match: { dataset: 'Iris Flowers' }, done: false },
        { desc: 'Split it into practice data and test data', blockId: 'split_data', done: false },
        { desc: 'Create a KNN model',                     blockId: 'create_knn',   done: false },
        { desc: 'Train it on the practice data',          blockId: 'train_model',  done: false },
        { desc: 'Type in a new flower\'s sizes and predict its kind', blockId: 'predict_ml', done: false },
      ]
    },
    {
      id: 'mission_compare',
      section: 'Classic machine learning',
      name: 'Model Showdown',
      description: 'Train two different models on the same data and see which one wins.',
      analogy: 'It\'s like two classmates taking the same test to see who studied better. Same questions, fair contest, and the higher score wins.',
      xpReward: 150,
      steps: [
        { desc: 'Load the Iris Flowers dataset',          blockId: 'load_dataset',         match: { dataset: 'Iris Flowers' }, done: false },
        { desc: 'Split it into practice data and test data', blockId: 'split_data',        done: false },
        { desc: 'Create a KNN model',                     blockId: 'create_knn',           done: false },
        { desc: 'Create a decision tree',                 blockId: 'create_decision_tree', done: false },
        { desc: 'Train both: one train block for each model', blockId: 'train_model', done: false },
        { desc: 'Compare the two and see which wins',     blockId: 'compare_models',       done: false },
      ]
    },
    {
      id: 'mission_eval',
      section: 'Classic machine learning',
      name: 'Check the Mistakes',
      description: 'A score is not the whole story. Find out which kinds of mistakes your model makes.',
      analogy: 'A test score tells you how many you missed, but not which ones. Looking at your mistakes shows what to practice, like always mixing up b and d.',
      xpReward: 150,
      steps: [
        { desc: 'Load the Titanic Survival dataset',      blockId: 'load_dataset',        match: { dataset: 'Titanic Survival' }, done: false },
        { desc: 'Split it into practice data and test data', blockId: 'split_data',       done: false },
        { desc: 'Create a logistic regression model',     blockId: 'create_logistic_reg', done: false },
        { desc: 'Train it on the practice data',          blockId: 'train_model',         done: false },
        { desc: 'See which ones it gets mixed up (confusion matrix)', blockId: 'show_confusion_matrix', done: false },
      ]
    },
    {
      id: 'mission_dropout',
      section: 'Neural networks',
      name: 'Stop Memorizing',
      description: 'Add a dropout layer so your network learns real patterns instead of memorizing answers.',
      analogy: 'Memorizing the answers to a practice test doesn\'t help on the real test. Dropout makes the network learn the real ideas instead of memorizing.',
      xpReward: 200,
      steps: [
        { desc: 'Load the Iris Flowers dataset',          blockId: 'load_dataset',   match: { dataset: 'Iris Flowers' }, done: false },
        { desc: 'Split it into practice data and test data', blockId: 'split_data', done: false },
        { desc: 'Build a network with a linear layer and a ReLU', blockId: 'relu_layer', done: false },
        { desc: 'Add a dropout layer under the ReLU',     blockId: 'dropout_layer',  done: false },
        { desc: 'Train it, and watch the practice score', blockId: 'train_model',    done: false },
        { desc: 'Test it: is the test score close to the practice score?', blockId: 'show_accuracy', done: false },
      ]
    },
    {
      id: 'mission_cnn',
      section: 'Neural networks',
      name: 'Shape Spotter',
      description: 'Teach a network to tell circles, squares and triangles apart by looking at the pictures themselves.',
      analogy: 'When you look at a shape, your eyes notice edges and corners first, and then your brain puts them together. A conv layer is a set of tiny magnifying glasses that hunt for those edges and corners all over the picture.',
      xpReward: 250,
      steps: [
        { desc: 'Load the Shapes pictures',               blockId: 'load_dataset',   match: { dataset: 'Shapes (pictures)' }, done: false },
        { desc: 'Look at the pictures',                   blockId: 'show_dataset',   done: false },
        { desc: 'Split it into practice data and test data', blockId: 'split_data', done: false },
        { desc: 'Add a neural network block',             blockId: 'neural_network', done: false },
        { desc: 'Put a conv layer inside it',             blockId: 'conv_layer',     done: false },
        { desc: 'Add a pool layer under the conv layer',  blockId: 'pool_layer',     done: false },
        { desc: 'Train it',                               blockId: 'train_model',    done: false },
        { desc: 'Test it: how many shapes does it get right?', blockId: 'show_accuracy', done: false },
      ]
    },
  ];

  // The order missions appear in, like lessons in a course
  const MISSION_ORDER = [
    'mission_1', 'mission_explore',
    'mission_2', 'mission_linreg', 'mission_7', 'mission_tree', 'mission_predict',
    'mission_compare', 'mission_eval', 'mission_8',
    'mission_3', 'mission_dropout', 'mission_cnn',
    'mission_4', 'mission_5', 'mission_6',
  ];
  MISSIONS.sort((a, b) => MISSION_ORDER.indexOf(a.id) - MISSION_ORDER.indexOf(b.id));


  // ── State ─────────────────────────────────────────────────────────────────
  let state = {
    xp: 0,
    level: 1,
    earnedBadges: [],
    completedMissions: [],
    missionProgress: {}, // missionId -> array of completed step indices
    activeMissionId: null, // the mission the student picked; null = next unfinished
    dailyActivity: {}, // "YYYY-MM-DD" -> { missions: 0, badges: 0, runs: 0 }
    datasetsSeen: [], // names of the datasets loaded so far
    stats: {
      run_count: 0,
      blocks_used: 0,
      models_trained: 0,
      datasets_loaded: 0,
      best_accuracy: 0,
      nn_trained: 0,
      images_classified: 0,
      sentiments_analyzed: 0,
      agents_trained: 0,
      quick_pipeline: 0,
    }
  };

  function todayKey(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function recordDaily(metric, delta = 1) {
    if (!state.dailyActivity || typeof state.dailyActivity !== 'object') {
      state.dailyActivity = {};
    }
    const key = todayKey();
    if (!state.dailyActivity[key]) {
      state.dailyActivity[key] = { missions: 0, badges: 0, runs: 0 };
    }
    state.dailyActivity[key][metric] = Math.max(
      0,
      (state.dailyActivity[key][metric] || 0) + delta
    );
  }

  function syncDailyActivityTotals() {
    if (!state.dailyActivity || typeof state.dailyActivity !== 'object') {
      state.dailyActivity = {};
    }
    let sumMissions = 0, sumBadges = 0, sumRuns = 0;
    Object.values(state.dailyActivity).forEach((entry) => {
      sumMissions += entry?.missions || 0;
      sumBadges += entry?.badges || 0;
      sumRuns += entry?.runs || 0;
    });
    const key = todayKey();
    if (!state.dailyActivity[key]) {
      state.dailyActivity[key] = { missions: 0, badges: 0, runs: 0 };
    }
    if (state.completedMissions.length > sumMissions) {
      state.dailyActivity[key].missions += state.completedMissions.length - sumMissions;
    }
    if (state.earnedBadges.length > sumBadges) {
      state.dailyActivity[key].badges += state.earnedBadges.length - sumBadges;
    }
    if ((state.stats.run_count || 0) > sumRuns) {
      state.dailyActivity[key].runs += (state.stats.run_count || 0) - sumRuns;
    }
  }

  // ── Persistence ───────────────────────────────────────────────────────────
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch(e) {}
  }

  function load() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        state = { ...state, ...parsed };
        state.stats = { ...state.stats, ...(parsed.stats || {}) };
        if (!Array.isArray(state.completedMissions)) state.completedMissions = [];
        if (!Array.isArray(state.earnedBadges)) state.earnedBadges = [];
        if (!state.missionProgress || typeof state.missionProgress !== 'object') state.missionProgress = {};
        if (!state.dailyActivity || typeof state.dailyActivity !== 'object') state.dailyActivity = {};
        if (!Array.isArray(state.datasetsSeen)) state.datasetsSeen = [];
        // Re-init mission progress if missing
        MISSIONS.forEach(m => {
          if (!state.missionProgress[m.id]) state.missionProgress[m.id] = [];
        });
      }
      syncDailyActivityTotals();
    } catch(e) { console.warn('Could not load save:', e); }
  }

  // ── Level Computation ──────────────────────────────────────────────────────
  function getLevelForXP(xp) {
    for (let i = XP_PER_LEVEL.length - 1; i >= 0; i--) {
      if (xp >= XP_PER_LEVEL[i]) return i + 1;
    }
    return 1;
  }

  function getXPForNextLevel(level) {
    return XP_PER_LEVEL[Math.min(level, XP_PER_LEVEL.length - 1)] || Infinity;
  }

  function getXPForCurrentLevel(level) {
    return XP_PER_LEVEL[Math.max(level - 1, 0)];
  }

  // ── XP Award ──────────────────────────────────────────────────────────────
  function awardXP(amount, reason) {
    if (!amount || amount <= 0) return;
    state.xp += amount;
    const newLevel = getLevelForXP(state.xp);
    const leveled = newLevel > state.level;
    if (leveled) {
      state.level = newLevel;
      NB.EVENTS.emit('levelup', { level: newLevel });
    }
    NB.EVENTS.emit('xp_changed', { xp: state.xp, level: state.level, gained: amount, reason });
    save();
    return { leveled, newLevel };
  }

  // ── Stat Tracking ─────────────────────────────────────────────────────────
  function trackStat(statName, value = 1) {
    if (!(statName in state.stats)) return;
    if (statName === 'best_accuracy') {
      state.stats[statName] = Math.max(state.stats[statName], value);
    } else {
      state.stats[statName] += value;
    }
    if (statName === 'run_count') {
      recordDaily('runs', value);
    }
    checkBadges();
    save();
  }

  // "Data Wrangler" counts different datasets, so loading Iris three times
  // doesn't earn it
  function trackDataset(name) {
    if (!Array.isArray(state.datasetsSeen)) state.datasetsSeen = [];
    if (!name || state.datasetsSeen.includes(name)) return;
    state.datasetsSeen.push(name);
    trackStat('datasets_loaded');
  }

  // ── Badge Checking ─────────────────────────────────────────────────────────
  function checkBadges() {
    BADGES.forEach(badge => {
      if (state.earnedBadges.includes(badge.id)) return; // already earned

      let earned = false;
      const stat = state.stats[badge.trigger];

      if (badge.trigger === 'level') {
        earned = state.level >= badge.threshold;
      } else if (typeof stat !== 'undefined') {
        earned = stat >= badge.threshold;
      }

      if (earned) {
        state.earnedBadges.push(badge.id);
        recordDaily('badges', 1);
        NB.EVENTS.emit('badge_earned', badge);
        save();
      }
    });
  }

  // ── Mission Step Tracking ──────────────────────────────────────────────────
  // The mission the student is working on: the one they picked, or else the
  // first one they have not finished.
  function getActiveMission() {
    const picked = MISSIONS.find(m => m.id === state.activeMissionId);
    if (picked && !state.completedMissions.includes(picked.id)) return picked;
    return MISSIONS.find(m => !state.completedMissions.includes(m.id)) || null;
  }

  function setActiveMission(id) {
    if (!MISSIONS.some(m => m.id === id)) return;
    state.activeMissionId = id;
    save();
    NB.EVENTS.emit('mission_changed', { id });
  }

  // A step can accept other blocks too (altBlockIds), e.g. "show clusters"
  // for a "scatter plot" step.
  function stepMatches(step, blockId, inputs) {
    const ids = [step.blockId, ...(Array.isArray(step.altBlockIds) ? step.altBlockIds : [])];
    if (!ids.includes(blockId)) return false;
    if (!step.match) return true;
    return Object.entries(step.match).every(([k, v]) => String(inputs?.[k]) === String(v));
  }

  // Only the active mission moves forward, so running one block never ticks
  // off steps in missions the student has not started.
  function onBlockUsed(blockId, inputs = {}) {
    state.stats.blocks_used++;

    const mission = getActiveMission();
    if (mission) {
      const progress = state.missionProgress[mission.id] || [];
      mission.steps.forEach((step, idx) => {
        if (progress.includes(idx) || !stepMatches(step, blockId, inputs)) return;
        progress.push(idx);
        state.missionProgress[mission.id] = progress;
        NB.EVENTS.emit('mission_step', { mission, stepIdx: idx });
      });
      if (progress.length >= mission.steps.length && !state.completedMissions.includes(mission.id)) {
        state.completedMissions.push(mission.id);
        recordDaily('missions', 1);
        if (state.activeMissionId === mission.id) state.activeMissionId = null;
        awardXP(mission.xpReward, `Mission: ${mission.name}`);
        NB.EVENTS.emit('mission_complete', mission);
      }
    }
    checkBadges();
    save();
  }

  function getMissionView(m) {
    return {
      ...m,
      completed: state.completedMissions.includes(m.id),
      steps: m.steps.map((s, i) => ({
        ...s,
        done: (state.missionProgress[m.id] || []).includes(i),
      })),
    };
  }

  function resetMission(missionId) {
    if (!missionId) missionId = (getActiveMission() || MISSIONS[0])?.id;
    if (!missionId) return;
    const wasCompleted = state.completedMissions.includes(missionId);
    state.missionProgress[missionId] = [];
    state.completedMissions = state.completedMissions.filter(id => id !== missionId);
    if (wasCompleted) recordDaily('missions', -1);
    save();
    NB.EVENTS.emit('mission_reset', { missionId });
  }

  function resetAllMissions() {
    state.completedMissions = [];
    state.missionProgress = {};
    state.activeMissionId = null;
    MISSIONS.forEach(m => {
      state.missionProgress[m.id] = [];
    });
    save();
    NB.EVENTS.emit('mission_reset', { all: true });
  }

  // ── Public API ─────────────────────────────────────────────────────────────
  return {
    init() {
      load();
      // Initialize mission progress map
      MISSIONS.forEach(m => {
        if (!state.missionProgress[m.id]) state.missionProgress[m.id] = [];
      });
    },
    awardXP,
    trackStat,
    trackDataset,
    onBlockUsed,
    resetMission,
    resetAllMissions,
    checkBadges,
    getState: () => ({ ...state }),
    getLevel: () => state.level,
    getXP: () => state.xp,
    getXPProgress() {
      const lvl = state.level;
      const cur = getXPForCurrentLevel(lvl);
      const next = getXPForNextLevel(lvl);
      const pct = next === Infinity ? 100 : Math.floor(((state.xp - cur) / (next - cur)) * 100);
      return { current: state.xp - cur, needed: next - cur, pct };
    },
    getMissions: () => MISSIONS.map(getMissionView),
    getActiveMission() {
      const m = getActiveMission();
      return m ? getMissionView(m) : null;
    },
    setActiveMission,
    getXPForNextLevel: () => getXPForNextLevel(state.level),
    getBadges: () => BADGES.map(b => ({ ...b, earned: state.earnedBadges.includes(b.id) })),
    getDailyActivity() {
      syncDailyActivityTotals();
      return { ...state.dailyActivity };
    },
    MISSIONS,
    BADGES,
    XP_PER_LEVEL,
  };
})();
