(() => {
  "use strict";

  const START_GOLD = 15; // gold at the beginning of a new game

  const STORAGE_KEYS = {
    faces: "opqt_faces_v1",
    combos: "opqt_combos_v1",
    theme: "opqt_theme_v2",
    heatmap: "opqt_heatmap_v1",
    game: "opqt_game_v1",
    lang: "opqt_lang_v1",
  };

  const STAT_MIN = 0;
  const STAT_MAX = 20;
  const ROLL_DURATION_MS = 500;
  const FLICKER_STOP_MS = 300; // Lock final face 0.2s before 0.5s animation ends

  const DEFAULT_FACES = {
    1: { strength: 1, accuracy: 1, gold: 2 },
    2: { strength: 2, accuracy: 2, gold: 0 },
    3: { strength: 3, accuracy: 1, gold: 1 },
    4: { strength: 4, accuracy: 0, gold: 2 },
    5: { strength: 5, accuracy: 1, gold: 0 },
    6: { strength: 6, accuracy: 0, gold: 1 },
  };

  const COMBO_NAMES = [
    "Pair",
    "Two Pair",
    "Three of a kind",
    "Parity",
    "Full House",
    "Four of a kind",
    "Five of a kind",
  ];

  const DEFAULT_COMBOS = Object.fromEntries(
    COMBO_NAMES.map((name) => [name, { strength: 0, accuracy: 3, gold: 0 }])
  );

  // Language (default: English; texts live in i18n.js)
  const LANGS = ["en", "de", "fr"];
  let currentLang = (() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.lang);
      return LANGS.includes(stored) ? stored : "en";
    } catch {
      return "en";
    }
  })();

  function t(key, ...args) {
    let value = (I18N[currentLang] || I18N.en)[key];
    if (value === undefined) value = I18N.en[key];
    if (value === undefined) return key;
    return typeof value === "function" ? value(...args) : value;
  }

  function comboLabel(name) {
    return t(`combo:${name}`);
  }

  // SVG Icons
  const HEADER_ICONS = {
    // Two crossed swords
    strength: `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M14.5 17.5L3 6V3h3l11.5 11.5" />
        <path d="M13 19l6-6" />
        <path d="M16 16l4 4" />
        <path d="M19 21l2-2" />
        <path d="M9.5 17.5L21 6V3h-3L6.5 14.5" />
        <path d="M11 19l-6-6" />
        <path d="M8 16l-4 4" />
        <path d="M5 21l-2-2" />
      </svg>
    `,
    // Target / Bullseye
    accuracy: `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" />
        <circle cx="12" cy="12" r="5.5" />
        <circle cx="12" cy="12" r="1.8" fill="currentColor" />
      </svg>
    `,
    // Three stacked coins with ribbed/reeded edge
    gold: `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <!-- Top coin -->
        <ellipse cx="12" cy="6" rx="7.5" ry="2.7" fill="rgba(251, 191, 36, 0.22)" stroke="#fbbf24" />
        <path d="M4.5 6v3c0 1.5 3.36 2.7 7.5 2.7s7.5-1.2 7.5-2.7V6" stroke="#fbbf24" />
        <!-- Ribbed edge lines on top coin -->
        <path d="M7.5 8.1v2.6M10 8.5v2.7M12 8.7v2.7M14 8.5v2.7M16.5 8.1v2.6" stroke="#fbbf24" stroke-width="1.2" />
        <!-- Middle coin -->
        <path d="M4.5 11v3c0 1.5 3.36 2.7 7.5 2.7s7.5-1.2 7.5-2.7v-3" stroke="#f59e0b" />
        <path d="M7.5 13.1v2.6M10 13.5v2.7M12 13.7v2.7M14 13.5v2.7M16.5 13.1v2.6" stroke="#f59e0b" stroke-width="1.2" />
        <!-- Bottom coin -->
        <path d="M4.5 16v3c0 1.5 3.36 2.7 7.5 2.7s7.5-1.2 7.5-2.7v-3" stroke="#d97706" />
        <path d="M7.5 18.1v2.6M10 18.5v2.7M12 18.7v2.7M14 18.5v2.7M16.5 18.1v2.6" stroke="#d97706" stroke-width="1.2" />
      </svg>
    `,
  };

  const PIP_POSITIONS = {
    1: [[50, 50]],
    2: [
      [28, 28],
      [72, 72],
    ],
    3: [
      [28, 28],
      [50, 50],
      [72, 72],
    ],
    4: [
      [28, 28],
      [72, 28],
      [28, 72],
      [72, 72],
    ],
    5: [
      [28, 28],
      [72, 28],
      [50, 50],
      [28, 72],
      [72, 72],
    ],
    6: [
      [28, 24],
      [72, 24],
      [28, 50],
      [72, 50],
      [28, 76],
      [72, 76],
    ],
  };

  function createDieSvg(value) {
    const pips = PIP_POSITIONS[value] || PIP_POSITIONS[1];
    const circles = pips
      .map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="9.5" fill="currentColor" />`)
      .join("");
    return `<svg viewBox="0 0 100 100" aria-hidden="true">${circles}</svg>`;
  }

  function cloneDefaults(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function loadTableState(storageKey, defaults) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return cloneDefaults(defaults);
      const parsed = JSON.parse(raw);
      const merged = cloneDefaults(defaults);
      for (const key of Object.keys(merged)) {
        if (parsed[key] && typeof parsed[key] === "object") {
          for (const stat of ["strength", "accuracy", "gold"]) {
            const val = Number(parsed[key][stat]);
            if (Number.isInteger(val) && val >= STAT_MIN && val <= STAT_MAX) {
              merged[key][stat] = val;
            }
          }
        }
      }
      return merged;
    } catch {
      return cloneDefaults(defaults);
    }
  }

  function saveTableState(storageKey, data) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  function randomDie() {
    return Math.floor(Math.random() * 6) + 1;
  }

  // Application State
  const state = {
    activeTab: "dice",
    diceCount: 5,
    dice: [randomDie(), randomDie(), randomDie(), randomDie(), randomDie()],
    fixed: [false, false, false, false, false],
    rolling: [false, false, false, false, false],
    isRolling: false,
    heatmapEnabled: true,
    undoStack: [],
    faces: loadTableState(STORAGE_KEYS.faces, DEFAULT_FACES),
    combos: loadTableState(STORAGE_KEYS.combos, DEFAULT_COMBOS),
    // { table: 'faces' | 'combos', key: string | number, stat: 'strength' | 'accuracy' | 'gold' } | null
    activeEdit: null,
    bonus: { strength: 0, accuracy: 0 }, // manual equipment bonuses
    modalSelection: [],
    gold: START_GOLD, // manual gold purse
  };

  // Layout: unfixed dice sorted ascending on the left,
  // fixed dice sorted ascending on the right.
  function applyLayout(freeValues, lockedValues) {
    const free = [...freeValues].sort((a, b) => a - b);
    const locked = [...lockedValues].sort((a, b) => a - b);
    state.dice = [...free, ...locked];
    state.fixed = [...free.map(() => false), ...locked.map(() => true)];
  }
  applyLayout(state.dice, []);

  // DOM Elements
  const btnHeatmapToggle = document.getElementById("btn-heatmap-toggle");
  const btnThemeToggle = document.getElementById("btn-theme-toggle");
  const themeIconEl = document.getElementById("theme-icon");

  const tabButtons = document.querySelectorAll(".tab-btn");
  const tabPanels = {
    dice: document.getElementById("tab-dice"),
    faces: document.getElementById("tab-faces"),
    combos: document.getElementById("tab-combos"),
  };

  const diceTrayEl = document.getElementById("dice-tray");
  const btnReroll = document.getElementById("btn-reroll");
  const btnUndo = document.getElementById("btn-undo");
  const btnNewHand = document.getElementById("btn-new-hand");
  const btnEnterFaces = document.getElementById("btn-enter-faces");
  const btnDiceCount = document.getElementById("btn-dice-count");

  const comboBadgeEl = document.getElementById("combo-badge");
  const calcOutputEl = document.getElementById("calc-output");
  const calcGoldRowEl = document.getElementById("calc-gold-row");

  const facesTbodyEl = document.getElementById("faces-tbody");
  const combosTbodyEl = document.getElementById("combos-tbody");
  const btnResetFaces = document.getElementById("btn-reset-faces");
  const btnResetCombos = document.getElementById("btn-reset-combos");

  const modalEl = document.getElementById("enter-faces-modal");
  const modalSubtitleEl = modalEl.querySelector(".modal-subtitle");
  const modalTotalBadgeEl = document.getElementById("modal-total-badge");
  const modalFacesListEl = document.getElementById("modal-faces-list");
  const modalSelectedListEl = document.getElementById("modal-selected-list");
  const btnModalCancel = document.getElementById("btn-modal-cancel");
  const btnModalApply = document.getElementById("btn-modal-apply");

  const diceCountModalEl = document.getElementById("dice-count-modal");
  const countOptionBtns = document.querySelectorAll(".count-option-btn");
  const btnDiceCountCancel = document.getElementById("btn-dice-count-cancel");

  const confirmResetModalEl = document.getElementById("confirm-reset-modal");
  const confirmResetMsgEl = document.getElementById("confirm-reset-message");
  const btnConfirmCancel = document.getElementById("btn-confirm-cancel");
  const btnConfirmOk = document.getElementById("btn-confirm-ok");
  let pendingResetTarget = null;

  const goldValueEl = document.getElementById("gold-value");
  const btnGoldPlus = document.getElementById("btn-gold-plus");
  const btnGoldMinus = document.getElementById("btn-gold-minus");
  const goldModalEl = document.getElementById("gold-modal");
  const goldModalTitleEl = document.getElementById("gold-modal-title");
  const goldPadDisplayEl = document.getElementById("gold-pad-display");
  const goldPadAmountEl = document.getElementById("gold-pad-amount");
  const goldPadPreviewEl = document.getElementById("gold-pad-preview");
  const btnGoldEnter = document.getElementById("btn-gold-enter");
  const btnGoldDelete = document.getElementById("btn-gold-delete");
  const btnGoldCancel = document.getElementById("btn-gold-cancel");
  const keypadDigitBtns = document.querySelectorAll(".keypad-btn[data-digit]");

  const btnWhatIf = document.getElementById("btn-whatif");
  const whatIfModalEl = document.getElementById("whatif-modal");
  const whatIfSubtitleEl = document.getElementById("whatif-subtitle");
  const whatIfCountBadgeEl = document.getElementById("whatif-count-badge");
  const whatIfFacesListEl = document.getElementById("whatif-faces-list");
  const whatIfSelectedListEl = document.getElementById("whatif-selected-list");
  const whatIfOutputEl = document.getElementById("whatif-output");
  const whatIfBadgeEl = document.getElementById("whatif-combo-badge");
  const whatIfGoldRowEl = document.getElementById("whatif-gold-row");
  const btnWhatIfClose = document.getElementById("btn-whatif-close");

  const traySlotDice = document.getElementById("tray-slot-dice");
  const trayCardOther = document.getElementById("tray-card-other");

  const reminderModalEl = document.getElementById("reminder-modal");
  const btnReminderOk = document.getElementById("btn-reminder-ok");

  const btnLang = document.getElementById("btn-lang");
  const langModalEl = document.getElementById("lang-modal");
  const langOptionBtns = document.querySelectorAll(".lang-option-btn");
  const btnLangCancel = document.getElementById("btn-lang-cancel");
  const startModalEl = document.getElementById("start-modal");
  const startPreviewEl = document.getElementById("start-preview");
  const btnStartContinue = document.getElementById("btn-start-continue");
  const btnStartNew = document.getElementById("btn-start-new");

  // Apply the current language to all static texts
  function applyI18n() {
    document.documentElement.lang = currentLang;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll("[data-i18n-html]").forEach((el) => {
      el.innerHTML = t(el.dataset.i18nHtml);
    });
    document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
      el.setAttribute("aria-label", t(el.dataset.i18nAria));
    });
    document.querySelectorAll("[data-i18n-title]").forEach((el) => {
      el.setAttribute("title", t(el.dataset.i18nTitle));
    });
    btnLang.textContent = currentLang.toUpperCase();
    langOptionBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lang === currentLang);
    });
  }

  // Theme Management (Light / Dark)
  const THEME_ICONS = {
    sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`,
    moon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
  };

  function applyTheme(theme) {
    if (theme === "light") {
      document.documentElement.setAttribute("data-theme", "light");
      themeIconEl.innerHTML = THEME_ICONS.moon;
    } else {
      document.documentElement.removeAttribute("data-theme");
      themeIconEl.innerHTML = THEME_ICONS.sun;
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore
    }
  }

  const savedTheme = (() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.theme) === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  })();
  applyTheme(savedTheme);

  btnThemeToggle.addEventListener("click", () => {
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    applyTheme(isLight ? "dark" : "light");
  });

  // Heatmap Color Coding Management (Default: ON)
  function applyHeatmapState(enabled) {
    state.heatmapEnabled = enabled;
    btnHeatmapToggle.classList.toggle("active", enabled);
    btnHeatmapToggle.setAttribute("aria-pressed", String(enabled));
    try {
      localStorage.setItem(STORAGE_KEYS.heatmap, enabled ? "1" : "0");
    } catch {
      // Ignore
    }
  }

  const savedHeatmap = (() => {
    try {
      const val = localStorage.getItem(STORAGE_KEYS.heatmap);
      return val === null ? true : val === "1";
    } catch {
      return true;
    }
  })();
  applyHeatmapState(savedHeatmap);

  btnHeatmapToggle.addEventListener("click", () => {
    applyHeatmapState(!state.heatmapEnabled);
    renderFacesTable();
    renderCombosTable();
    renderBonus();
  });

  function getHeatmapColors(value) {
    const clamped = Math.min(STAT_MAX, Math.max(STAT_MIN, value));
    // Piecewise stops: [value, hue, sat, light]
    // Green range (the common one) has a step per value; red range is compressed.
    const stops = [
      [0, 150, 60, 16],
      [1, 145, 62, 24],
      [2, 138, 64, 32],
      [3, 128, 66, 40],
      [4, 116, 68, 46],
      [6, 96, 72, 50],
      [8, 70, 80, 50],
      [10, 52, 92, 52],
      [12, 36, 92, 50],
      [14, 20, 86, 44],
      [17, 6, 78, 36],
      [20, 0, 68, 26],
    ];

    let h = stops[0][1];
    let s = stops[0][2];
    let l = stops[0][3];

    for (let i = 0; i < stops.length - 1; i += 1) {
      const [v1, h1, s1, l1] = stops[i];
      const [v2, h2, s2, l2] = stops[i + 1];
      if (clamped >= v1 && clamped <= v2) {
        const t = (clamped - v1) / (v2 - v1);
        h = Math.round(h1 + t * (h2 - h1));
        s = Math.round(s1 + t * (s2 - s1));
        l = Math.round(l1 + t * (l2 - l1));
        break;
      }
    }

    const bg = `hsl(${h}, ${s}%, ${l}%)`;
    return { bg, color: "#ffffff" };
  }

  // Render header SVG icons
  document.querySelectorAll(".header-icon[data-icon]").forEach((el) => {
    const iconName = el.getAttribute("data-icon");
    if (HEADER_ICONS[iconName]) {
      el.innerHTML = HEADER_ICONS[iconName];
    }
  });

  // Tab Switching
  function switchTab(tabName) {
    state.activeTab = tabName;
    state.activeEdit = null;

    tabButtons.forEach((btn) => {
      const isTarget = btn.dataset.tab === tabName;
      btn.classList.toggle("active", isTarget);
      btn.setAttribute("aria-selected", String(isTarget));
    });

    Object.entries(tabPanels).forEach(([name, panel]) => {
      const isTarget = name === tabName;
      panel.classList.toggle("active", isTarget);
      panel.hidden = !isTarget;
    });

    // Show the dice at the top of every tab (tappable everywhere)
    const onDice = tabName === "dice";
    if (onDice) {
      traySlotDice.appendChild(diceTrayEl);
    } else {
      trayCardOther.appendChild(diceTrayEl);
    }
    trayCardOther.hidden = onDice;

    if (tabName === "faces") renderFacesTable();
    if (tabName === "combos") renderCombosTable();
  }

  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  // Exact Combination Detection
  function detectExactCombo(fixedDice) {
    const n = fixedDice.length;
    if (n < 2) return null;

    const countsMap = new Map();
    for (const val of fixedDice) {
      countsMap.set(val, (countsMap.get(val) || 0) + 1);
    }

    const freq = Array.from(countsMap.values()).sort((a, b) => b - a);
    const uniqueValues = Array.from(countsMap.keys());

    if (n === 2 && freq[0] === 2) {
      return "Pair";
    }
    if (n === 3 && freq[0] === 3) {
      return "Three of a kind";
    }
    if (n === 4 && freq[0] === 2 && freq[1] === 2) {
      return "Two Pair";
    }
    if (n === 4 && freq[0] === 4) {
      return "Four of a kind";
    }
    if (n === 5 && freq[0] === 3 && freq[1] === 2) {
      return "Full House";
    }
    if (n === 5 && freq[0] === 5) {
      return "Five of a kind";
    }
    if (n === 5 && uniqueValues.length === 3) {
      const allEven = uniqueValues.every((v) => v % 2 === 0);
      const allOdd = uniqueValues.every((v) => v % 2 === 1);
      if (allEven || allOdd) {
        return "Parity";
      }
    }

    return null;
  }

  function calculatePower(fixedDice, comboName) {
    const comboStats = state.combos[comboName];
    let rawStrength = comboStats.strength;
    let totalAccuracy = comboStats.accuracy;
    let totalGold = comboStats.gold;

    for (const faceVal of fixedDice) {
      const faceStats = state.faces[faceVal];
      rawStrength += faceStats.strength;
      totalAccuracy += faceStats.accuracy;
      totalGold += faceStats.gold;
    }

    // Equipment bonuses count before rounding and multiplication
    rawStrength += state.bonus.strength;
    totalAccuracy += state.bonus.accuracy;

    const finalStrength =
      rawStrength > 20 ? Math.floor(rawStrength / 10) * 10 : rawStrength;
    const score = finalStrength * totalAccuracy;

    return {
      finalStrength,
      rawStrength,
      totalAccuracy,
      totalGold,
      score,
    };
  }

  // Render Dice & Calculation
  function renderDiceTray() {
    diceTrayEl.innerHTML = "";
    let fixedCount = 0;

    state.dice.forEach((value, idx) => {
      const isFixed = state.fixed[idx];
      const isRolling = state.rolling[idx];
      if (isFixed) fixedCount += 1;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "die-btn";
      if (isFixed) btn.classList.add("fixed");
      if (isRolling) {
        btn.classList.add("rolling");
      }
      btn.setAttribute("aria-label", t("dieAria", idx + 1, value, isFixed));
      btn.setAttribute("aria-pressed", String(isFixed));
      btn.innerHTML = createDieSvg(value);

      btn.addEventListener("click", () => {
        if (state.isRolling) return;
        // Toggle fixed state of the tapped die; both groups re-sort themselves
        const locked = state.dice.filter((_, i) => state.fixed[i] && i !== idx);
        const free = state.dice.filter((_, i) => !state.fixed[i] && i !== idx);
        if (state.fixed[idx]) free.push(state.dice[idx]);
        else locked.push(state.dice[idx]);
        applyLayout(free, locked);
        renderDiceTray();
        renderCalculation();
        saveGame();
      });

      diceTrayEl.appendChild(btn);
    });

    btnDiceCount.textContent = t("diceBtn", state.diceCount);
    btnReroll.disabled = state.isRolling || fixedCount === state.diceCount;
    btnUndo.disabled = state.isRolling || state.undoStack.length === 0;
    btnNewHand.disabled = state.isRolling;
    btnEnterFaces.disabled = state.isRolling;
    btnDiceCount.disabled = state.isRolling;
  }

  // Renders the power calculation for a set of dice into the given elements
  function renderCalcInto(fixedDice, outputEl, badgeEl, goldRowEl) {
    const comboName = detectExactCombo(fixedDice);

    if (!comboName) {
      badgeEl.classList.add("hidden");
      badgeEl.textContent = "";
      goldRowEl.classList.add("hidden");
      goldRowEl.textContent = "";
      outputEl.innerHTML = `<p class="calc-warning">${t("calcWarning")}</p>`;
      return;
    }

    const { finalStrength, rawStrength, totalAccuracy, totalGold, score } = calculatePower(
      fixedDice,
      comboName
    );

    badgeEl.textContent = comboLabel(comboName);
    badgeEl.classList.remove("hidden");

    // Above 20 the strength is rounded down to tens: show the sum before rounding in brackets
    const strengthText = rawStrength > 20 ? `${finalStrength} (${rawStrength})` : String(finalStrength);

    outputEl.innerHTML = `
      <p class="calc-formula">
        <span>${t("formula", strengthText, totalAccuracy)}</span>
        <span class="power-score-highlight">${score}</span>
      </p>
    `;

    goldRowEl.textContent = t("goldEarned", totalGold);
    goldRowEl.classList.remove("hidden");
  }

  function renderCalculation() {
    const fixedDice = state.dice.filter((_, idx) => state.fixed[idx]);
    renderCalcInto(fixedDice, calcOutputEl, comboBadgeEl, calcGoldRowEl);
  }

  function pushUndoSnapshot() {
    state.undoStack.push({
      diceCount: state.diceCount,
      dice: [...state.dice],
      fixed: [...state.fixed],
    });
    if (state.undoStack.length > 20) {
      state.undoStack.shift();
    }
  }

  // Rolling with 0.5s Spin & Pop animation; lock final face 0.15s before end
  function rollDice(indicesToRoll) {
    if (state.isRolling || indicesToRoll.length === 0) return;

    state.isRolling = true;
    state.rolling = Array(state.diceCount).fill(false);
    // Rolled dice are placed in ascending order from left to right
    const rolled = indicesToRoll.map(() => randomDie()).sort((a, b) => a - b);
    indicesToRoll.forEach((idx, i) => {
      state.rolling[idx] = true;
      state.dice[idx] = rolled[i];
    });

    renderDiceTray();
    renderCalculation();

    const flickerTimer = window.setInterval(() => {
      for (const idx of indicesToRoll) {
        const dieBtn = diceTrayEl.children[idx];
        if (dieBtn) {
          dieBtn.innerHTML = createDieSvg(randomDie());
        }
      }
    }, 75);

    window.setTimeout(() => {
      window.clearInterval(flickerTimer);
      for (const idx of indicesToRoll) {
        const dieBtn = diceTrayEl.children[idx];
        if (dieBtn) {
          dieBtn.innerHTML = createDieSvg(state.dice[idx]);
        }
      }
    }, FLICKER_STOP_MS);

    window.setTimeout(() => {
      state.rolling = Array(state.diceCount).fill(false);
      state.isRolling = false;
      renderDiceTray();
      renderCalculation();
      saveGame();
    }, ROLL_DURATION_MS);
  }

  btnReroll.addEventListener("click", () => {
    const indices = [];
    for (let i = 0; i < state.diceCount; i += 1) {
      if (!state.fixed[i]) indices.push(i);
    }
    if (indices.length === 0) return;
    pushUndoSnapshot();
    rollDice(indices);
  });

  btnUndo.addEventListener("click", () => {
    if (state.isRolling || state.undoStack.length === 0) return;
    const prev = state.undoStack.pop();
    state.diceCount = prev.diceCount;
    state.dice = prev.dice;
    state.fixed = prev.fixed;
    state.rolling = Array(state.diceCount).fill(false);
    renderDiceTray();
    renderCalculation();
    saveGame();
  });

  btnNewHand.addEventListener("click", () => {
    state.undoStack = [];
    resetBonus();
    state.fixed = Array(state.diceCount).fill(false);
    const allIndices = Array.from({ length: state.diceCount }, (_, i) => i);
    rollDice(allIndices);
  });

  // Dice Count Modal
  function openDiceCountModal() {
    countOptionBtns.forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.count) === state.diceCount);
    });
    diceCountModalEl.classList.remove("hidden");
  }

  function closeDiceCountModal() {
    diceCountModalEl.classList.add("hidden");
  }

  btnDiceCount.addEventListener("click", openDiceCountModal);
  btnDiceCountCancel.addEventListener("click", closeDiceCountModal);

  diceCountModalEl.addEventListener("click", (e) => {
    if (e.target === diceCountModalEl) {
      closeDiceCountModal();
    }
  });

  countOptionBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextCount = Number(btn.dataset.count);
      if (nextCount !== state.diceCount) {
        const locked = state.dice.filter((_, i) => state.fixed[i]).slice(0, nextCount);
        const freeCount = nextCount - locked.length;
        const free = state.dice.filter((_, i) => !state.fixed[i]).slice(0, freeCount);
        while (free.length < freeCount) free.push(randomDie());
        state.diceCount = nextCount;
        applyLayout(free, locked);
        state.rolling = Array(nextCount).fill(false);
        state.undoStack = [];
      }
      closeDiceCountModal();
      renderDiceTray();
      renderCalculation();
      saveGame();
    });
  });

  // Enter Faces Modal
  function openEnterFacesModal() {
    state.modalSelection = [];
    modalSubtitleEl.textContent = t("enterFacesHint", state.diceCount);
    renderModalFaces();
    modalEl.classList.remove("hidden");
  }

  function closeEnterFacesModal() {
    modalEl.classList.add("hidden");
  }

  function renderModalFaces() {
    const targetCount = state.diceCount;
    const selection = state.modalSelection;
    const isFull = selection.length >= targetCount;

    modalTotalBadgeEl.textContent = `${selection.length} / ${targetCount}`;
    btnModalApply.disabled = selection.length !== targetCount;

    // Upper area: all 6 faces
    modalFacesListEl.innerHTML = "";
    for (let face = 1; face <= 6; face += 1) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "modal-die-btn";
      btn.innerHTML = createDieSvg(face);
      btn.disabled = isFull;
      btn.setAttribute("aria-label", t("addFaceAria", face));
      btn.addEventListener("click", () => {
        if (state.modalSelection.length < targetCount) {
          state.modalSelection.push(face);
          renderModalFaces();
        }
      });
      modalFacesListEl.appendChild(btn);
    }

    // Lower area: selected dice (tap to remove)
    modalSelectedListEl.innerHTML = "";
    selection.forEach((face, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "modal-die-btn selected";
      btn.innerHTML = createDieSvg(face);
      btn.setAttribute("aria-label", t("removeFaceAria", face));
      btn.addEventListener("click", () => {
        state.modalSelection.splice(idx, 1);
        renderModalFaces();
      });
      modalSelectedListEl.appendChild(btn);
    });
  }

  btnEnterFaces.addEventListener("click", openEnterFacesModal);
  btnModalCancel.addEventListener("click", closeEnterFacesModal);

  modalEl.addEventListener("click", (e) => {
    if (e.target === modalEl) {
      closeEnterFacesModal();
    }
  });

  btnModalApply.addEventListener("click", () => {
    if (state.modalSelection.length !== state.diceCount) return;
    pushUndoSnapshot();
    applyLayout(state.modalSelection, []);
    closeEnterFacesModal();
    renderDiceTray();
    renderCalculation();
    saveGame();
  });

  // Shared Inline Table Cell Renderer (Faces & Combos)
  function createEditableCell(tableType, rowKey, statKey, value) {
    const td = document.createElement("td");
    const isEditing =
      state.activeEdit &&
      state.activeEdit.table === tableType &&
      state.activeEdit.key === rowKey &&
      state.activeEdit.stat === statKey;

    if (isEditing) {
      const editor = document.createElement("div");
      editor.className = "inline-editor";

      const minusBtn = document.createElement("button");
      minusBtn.type = "button";
      minusBtn.className = "step-btn step-minus";
      minusBtn.textContent = "−";
      minusBtn.setAttribute("aria-label", t("decreaseAria", t(`stat_${statKey}`)));
      minusBtn.disabled = value <= STAT_MIN;
      minusBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        adjustStat(tableType, rowKey, statKey, -1);
      });

      const valSpan = document.createElement("span");
      valSpan.className = "inline-val";
      valSpan.textContent = String(value);

      const plusBtn = document.createElement("button");
      plusBtn.type = "button";
      plusBtn.className = "step-btn step-plus";
      plusBtn.textContent = "+";
      plusBtn.setAttribute("aria-label", t("increaseAria", t(`stat_${statKey}`)));
      plusBtn.disabled = value >= STAT_MAX;
      plusBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        adjustStat(tableType, rowKey, statKey, 1);
      });

      editor.appendChild(minusBtn);
      editor.appendChild(valSpan);
      editor.appendChild(plusBtn);
      td.appendChild(editor);
    } else {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "stat-cell-btn";
      btn.textContent = String(value);
      if (state.heatmapEnabled) {
        const { bg, color } = getHeatmapColors(value);
        btn.style.backgroundColor = bg;
        btn.style.color = color;
        btn.style.textShadow = "0 1px 2px rgba(0, 0, 0, 0.55)";
      }
      const rowLabel =
        tableType === "bonus" ? t("bonusTitle")
          : tableType === "combos" ? comboLabel(rowKey)
          : t("faceAria", rowKey);
      btn.setAttribute("aria-label", t("editAria", rowLabel, t(`stat_${statKey}`), value));
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        state.activeEdit = { table: tableType, key: rowKey, stat: statKey };
        // Only one editor is open at a time
        renderFacesTable();
        renderCombosTable();
        renderBonus();
      });
      td.appendChild(btn);
    }

    return td;
  }

  function adjustStat(tableType, rowKey, statKey, delta) {
    if (tableType === "bonus") {
      state.bonus[statKey] = Math.min(STAT_MAX, Math.max(STAT_MIN, state.bonus[statKey] + delta));
      renderBonus();
      renderCalculation();
      saveGame();
      return;
    }

    const targetObj = tableType === "faces" ? state.faces : state.combos;
    const current = targetObj[rowKey][statKey];
    const next = Math.min(STAT_MAX, Math.max(STAT_MIN, current + delta));
    if (next === current) return;

    targetObj[rowKey][statKey] = next;
    if (tableType === "faces") {
      saveTableState(STORAGE_KEYS.faces, state.faces);
      renderFacesTable();
    } else {
      saveTableState(STORAGE_KEYS.combos, state.combos);
      renderCombosTable();
    }
    renderCalculation();
  }

  function renderFacesTable() {
    facesTbodyEl.innerHTML = "";
    for (let face = 1; face <= 6; face += 1) {
      const tr = document.createElement("tr");

      const labelTd = document.createElement("td");
      labelTd.className = "col-label";
      const iconWrap = document.createElement("span");
      iconWrap.className = "face-row-icon";
      iconWrap.innerHTML = createDieSvg(face);
      iconWrap.setAttribute("aria-label", t("faceAria", face));
      labelTd.appendChild(iconWrap);
      tr.appendChild(labelTd);

      const rowStats = state.faces[face];
      tr.appendChild(createEditableCell("faces", face, "strength", rowStats.strength));
      tr.appendChild(createEditableCell("faces", face, "accuracy", rowStats.accuracy));
      tr.appendChild(createEditableCell("faces", face, "gold", rowStats.gold));

      facesTbodyEl.appendChild(tr);
    }
  }

  function renderCombosTable() {
    combosTbodyEl.innerHTML = "";
    for (const comboName of COMBO_NAMES) {
      const tr = document.createElement("tr");

      const labelTd = document.createElement("td");
      labelTd.className = "combo-name-cell";
      labelTd.textContent = comboLabel(comboName);
      tr.appendChild(labelTd);

      const rowStats = state.combos[comboName];
      tr.appendChild(createEditableCell("combos", comboName, "strength", rowStats.strength));
      tr.appendChild(createEditableCell("combos", comboName, "accuracy", rowStats.accuracy));
      tr.appendChild(createEditableCell("combos", comboName, "gold", rowStats.gold));

      combosTbodyEl.appendChild(tr);
    }
  }

  // Close active inline editor when tapping outside cells
  document.addEventListener("click", () => {
    if (!state.activeEdit) return;
    const table = state.activeEdit.table;
    state.activeEdit = null;
    if (table === "faces") renderFacesTable();
    if (table === "combos") renderCombosTable();
    if (table === "bonus") renderBonus();
  });

  // Equipment bonus fields, same look and behaviour as the table cells
  function renderBonus() {
    for (const stat of ["strength", "accuracy"]) {
      const cell = createEditableCell("bonus", "bonus", stat, state.bonus[stat]);
      document.getElementById(`bonus-${stat}`).replaceChildren(...cell.childNodes);
    }
  }

  function resetBonus() {
    state.bonus = { strength: 0, accuracy: 0 };
    if (state.activeEdit && state.activeEdit.table === "bonus") state.activeEdit = null;
    renderBonus();
  }

  // Reset confirmation modal
  function openConfirmResetModal(target) {
    pendingResetTarget = target;
    confirmResetMsgEl.textContent = t(target === "faces" ? "resetMsgFaces" : "resetMsgCombos");
    confirmResetModalEl.classList.remove("hidden");
  }

  function closeConfirmResetModal() {
    pendingResetTarget = null;
    confirmResetModalEl.classList.add("hidden");
  }

  btnConfirmCancel.addEventListener("click", closeConfirmResetModal);

  confirmResetModalEl.addEventListener("click", (e) => {
    if (e.target === confirmResetModalEl) {
      closeConfirmResetModal();
    }
  });

  btnConfirmOk.addEventListener("click", () => {
    if (pendingResetTarget === "faces") {
      state.faces = cloneDefaults(DEFAULT_FACES);
      state.activeEdit = null;
      saveTableState(STORAGE_KEYS.faces, state.faces);
      renderFacesTable();
      renderCalculation();
    } else if (pendingResetTarget === "combos") {
      state.combos = cloneDefaults(DEFAULT_COMBOS);
      state.activeEdit = null;
      saveTableState(STORAGE_KEYS.combos, state.combos);
      renderCombosTable();
      renderCalculation();
    }
    closeConfirmResetModal();
  });

  // Reset buttons
  btnResetFaces.addEventListener("click", (e) => {
    e.stopPropagation();
    openConfirmResetModal("faces");
  });

  btnResetCombos.addEventListener("click", (e) => {
    e.stopPropagation();
    openConfirmResetModal("combos");
  });

  // Version label in footer
  const versionEl = document.getElementById("app-version");
  if (versionEl && typeof APP_VERSION !== "undefined") {
    versionEl.textContent = APP_VERSION;
  }

  // Screen Wake Lock: keep the display on while the app is visible
  let wakeLock = null;
  async function requestWakeLock() {
    if (!("wakeLock" in navigator) || wakeLock || document.visibilityState !== "visible") return;
    try {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => {
        wakeLock = null;
      });
    } catch {
      wakeLock = null; // Not allowed (e.g. battery saver) - ignore
    }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") requestWakeLock();
  });
  document.addEventListener("pointerdown", requestWakeLock); // retry after a user gesture if the first request was refused
  requestWakeLock();

  // Service worker (enables real PWA installation + offline use)
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }

  // What-if: try a combination without touching the real dice
  let whatIfSelection = [];

  function renderWhatIf() {
    const max = state.diceCount;
    const isFull = whatIfSelection.length >= max;
    whatIfCountBadgeEl.textContent = `${whatIfSelection.length} / ${max}`;

    whatIfFacesListEl.innerHTML = "";
    for (let face = 1; face <= 6; face += 1) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "modal-die-btn";
      btn.innerHTML = createDieSvg(face);
      btn.disabled = isFull;
      btn.setAttribute("aria-label", t("addFaceAria", face));
      btn.addEventListener("click", () => {
        if (whatIfSelection.length < max) {
          whatIfSelection.push(face);
          whatIfSelection.sort((a, b) => a - b);
          renderWhatIf();
        }
      });
      whatIfFacesListEl.appendChild(btn);
    }

    whatIfSelectedListEl.innerHTML = "";
    whatIfSelection.forEach((face, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "modal-die-btn selected";
      btn.innerHTML = createDieSvg(face);
      btn.setAttribute("aria-label", t("removeFaceAria", face));
      btn.addEventListener("click", () => {
        whatIfSelection.splice(idx, 1);
        renderWhatIf();
      });
      whatIfSelectedListEl.appendChild(btn);
    });

    renderCalcInto(whatIfSelection, whatIfOutputEl, whatIfBadgeEl, whatIfGoldRowEl);
  }

  btnWhatIf.addEventListener("click", () => {
    whatIfSelection = [];
    whatIfSubtitleEl.textContent = t("whatIfHint", state.diceCount);
    renderWhatIf();
    whatIfModalEl.classList.remove("hidden");
  });
  btnWhatIfClose.addEventListener("click", () => whatIfModalEl.classList.add("hidden"));
  whatIfModalEl.addEventListener("click", (e) => {
    if (e.target === whatIfModalEl) whatIfModalEl.classList.add("hidden");
  });

  // Language selection
  function renderAll() {
    applyI18n();
    renderDiceTray();
    renderCalculation();
    renderFacesTable();
    renderCombosTable();
    renderBonus();
  }

  function openLangModal() {
    langModalEl.classList.remove("hidden");
  }

  function closeLangModal() {
    langModalEl.classList.add("hidden");
  }

  btnLang.addEventListener("click", (e) => {
    e.stopPropagation();
    openLangModal();
  });
  btnLangCancel.addEventListener("click", closeLangModal);
  langModalEl.addEventListener("click", (e) => {
    if (e.target === langModalEl) closeLangModal();
  });
  langOptionBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.lang;
      if (LANGS.includes(next)) {
        currentLang = next;
        try {
          localStorage.setItem(STORAGE_KEYS.lang, next);
        } catch {
          // Ignore
        }
        state.activeEdit = null;
        renderAll();
      }
      closeLangModal();
    });
  });

  // Gold purse (completely manual, independent of the dice calculation)
  const MAX_GOLD = 99999;
  const MAX_PAD_DIGITS = 5;
  let goldPadMode = "plus"; // "plus" | "minus"
  let goldPadDigits = "";

  function renderGold() {
    goldValueEl.textContent = String(state.gold);
  }

  function updateGoldPad() {
    const amount = goldPadDigits === "" ? 0 : Number(goldPadDigits);
    const isPlus = goldPadMode === "plus";
    goldPadAmountEl.textContent = (isPlus ? "+" : "\u2212") + (goldPadDigits === "" ? "0" : goldPadDigits);
    goldPadDisplayEl.classList.toggle("plus", isPlus);
    goldPadDisplayEl.classList.toggle("minus", !isPlus);
    const result = isPlus
      ? Math.min(MAX_GOLD, state.gold + amount)
      : Math.max(0, state.gold - amount);
    goldPadPreviewEl.textContent = `${state.gold} ${isPlus ? "+" : "\u2212"} ${amount} = ${result}`;
    btnGoldEnter.disabled = amount === 0;
  }

  function openGoldModal(mode) {
    goldPadMode = mode;
    goldPadDigits = "";
    goldModalTitleEl.textContent = t(mode === "plus" ? "goldAddTitle" : "goldSubTitle");
    updateGoldPad();
    goldModalEl.classList.remove("hidden");
  }

  function closeGoldModal() {
    goldModalEl.classList.add("hidden");
  }

  function goldPadPress(digit) {
    if (goldPadDigits === "0") goldPadDigits = "";
    if (goldPadDigits.length >= MAX_PAD_DIGITS) return;
    goldPadDigits += digit;
    updateGoldPad();
  }

  function goldPadDelete() {
    goldPadDigits = goldPadDigits.slice(0, -1);
    updateGoldPad();
  }

  function goldPadEnter() {
    const amount = goldPadDigits === "" ? 0 : Number(goldPadDigits);
    if (amount === 0) return;
    state.gold =
      goldPadMode === "plus"
        ? Math.min(MAX_GOLD, state.gold + amount)
        : Math.max(0, state.gold - amount);
    renderGold();
    saveGame();
    closeGoldModal();
  }

  btnGoldPlus.addEventListener("click", () => openGoldModal("plus"));
  btnGoldMinus.addEventListener("click", () => openGoldModal("minus"));
  keypadDigitBtns.forEach((btn) => {
    btn.addEventListener("click", () => goldPadPress(btn.dataset.digit));
  });
  btnGoldDelete.addEventListener("click", goldPadDelete);
  btnGoldEnter.addEventListener("click", goldPadEnter);
  btnGoldCancel.addEventListener("click", closeGoldModal);
  goldModalEl.addEventListener("click", (e) => {
    if (e.target === goldModalEl) closeGoldModal();
  });
  document.addEventListener("keydown", (e) => {
    if (goldModalEl.classList.contains("hidden")) return;
    if (/^[0-9]$/.test(e.key)) goldPadPress(e.key);
    else if (e.key === "Backspace") goldPadDelete();
    else if (e.key === "Enter") goldPadEnter();
    else if (e.key === "Escape") closeGoldModal();
  });

  // Save game / continue last game
  function saveGame() {
    try {
      localStorage.setItem(
        STORAGE_KEYS.game,
        JSON.stringify({
          diceCount: state.diceCount,
          dice: state.dice,
          fixed: state.fixed,
          undoStack: state.undoStack,
          gold: state.gold,
          bonus: state.bonus,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  function isValidHand(h) {
    return (
      h &&
      Number.isInteger(h.diceCount) &&
      h.diceCount >= 1 &&
      h.diceCount <= 5 &&
      Array.isArray(h.dice) &&
      Array.isArray(h.fixed) &&
      h.dice.length === h.diceCount &&
      h.fixed.length === h.diceCount &&
      h.dice.every((v) => Number.isInteger(v) && v >= 1 && v <= 6) &&
      h.fixed.every((f) => typeof f === "boolean")
    );
  }

  function loadSavedGame() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.game);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!isValidHand(parsed)) return null;
      const undoStack = Array.isArray(parsed.undoStack)
        ? parsed.undoStack.filter(isValidHand).slice(-20)
        : [];
      const gold =
        Number.isInteger(parsed.gold) && parsed.gold >= 0 ? Math.min(parsed.gold, MAX_GOLD) : 0;
      return { ...parsed, undoStack, gold };
    } catch {
      return null;
    }
  }

  function continueSavedGame(saved) {
    state.diceCount = saved.diceCount;
    applyLayout(
      saved.dice.filter((_, i) => !saved.fixed[i]),
      saved.dice.filter((_, i) => saved.fixed[i])
    );
    state.undoStack = saved.undoStack;
    state.gold = saved.gold || 0;
    for (const stat of ["strength", "accuracy"]) {
      const v = saved.bonus?.[stat];
      state.bonus[stat] = Number.isInteger(v) && v >= STAT_MIN && v <= STAT_MAX ? v : 0;
    }
    renderBonus();
    renderGold();
    state.rolling = Array(state.diceCount).fill(false);
    renderDiceTray();
    renderCalculation();
  }

  function startNewGame(count) {
    state.diceCount = count;
    state.undoStack = [];
    state.gold = START_GOLD;
    renderGold();
    resetBonus();
    applyLayout(Array.from({ length: count }, randomDie), []);
    state.rolling = Array(count).fill(false);
    renderDiceTray();
    renderCalculation();
    rollDice(Array.from({ length: count }, (_, i) => i));
  }

  // Reminder shown whenever a new game begins
  function showReminder() {
    reminderModalEl.classList.remove("hidden");
  }

  btnReminderOk.addEventListener("click", () => {
    reminderModalEl.classList.add("hidden");
  });

  let pendingSavedGame = null;

  function showStartModal(saved) {
    pendingSavedGame = saved;
    startPreviewEl.innerHTML = "";
    saved.dice.forEach((value, i) => {
      const die = document.createElement("span");
      die.className = "start-die" + (saved.fixed[i] ? " fixed" : "");
      die.innerHTML = createDieSvg(value);
      startPreviewEl.appendChild(die);
    });
    startModalEl.classList.remove("hidden");
  }

  btnStartContinue.addEventListener("click", () => {
    if (pendingSavedGame) continueSavedGame(pendingSavedGame);
    pendingSavedGame = null;
    startModalEl.classList.add("hidden");
  });

  btnStartNew.addEventListener("click", () => {
    const count = pendingSavedGame ? pendingSavedGame.diceCount : state.diceCount;
    pendingSavedGame = null;
    startModalEl.classList.add("hidden");

    // A new game also resets the Faces and Combos tables to their defaults
    state.faces = cloneDefaults(DEFAULT_FACES);
    state.combos = cloneDefaults(DEFAULT_COMBOS);
    state.activeEdit = null;
    saveTableState(STORAGE_KEYS.faces, state.faces);
    saveTableState(STORAGE_KEYS.combos, state.combos);
    renderFacesTable();
    renderCombosTable();

    startNewGame(count);
    showReminder();
  });

  // Initial Render
  applyI18n();
  renderGold();
  renderDiceTray();
  renderCalculation();
  renderFacesTable();
  renderCombosTable();
  renderBonus();

  // Offer to continue the last saved game
  const savedGame = loadSavedGame();
  if (savedGame) showStartModal(savedGame);
  else showReminder(); // very first start = new game
})();
