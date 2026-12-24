/* Sudoku Solver: the page. The rules, the solver and the hints live in engine.js. */
(() => {
  "use strict";
  const S = window.Sudoku;
  const STORAGE_KEY = "sudokusolver";
  const HISTORY_LIMIT = 200;

  const $ = (id) => document.getElementById(id);
  const boardEl = $("board");
  const padEl = $("pad");
  const adviceEl = $("advice");
  const answerEl = $("answer");
  const stepsEl = $("steps");
  const whyEl = $("why");
  const sizesEl = $("sizes");
  const diagonalEl = $("diagonal");
  const windowsEl = $("windows");
  const candsEl = $("show-candidates");

  let state = S.normalize(null);
  let history = Playset.store.history(HISTORY_LIMIT); // earlier states, for Undo
  let analysis = null;   // S.analyze(state)
  let selected = 0;      // the square the number pad types into
  let again = false;     // Auto goes on to another puzzle

  /* ---------- saving ---------- */

  function load() {
    const saved = Playset.store.read(STORAGE_KEY);
    if (!saved) return;
    try {
      state = S.normalize(saved.state);
      history = Playset.store.history(HISTORY_LIMIT, saved.history, S.normalize);
      candsEl.checked = !!saved.showCandidates;
      again = saved.again === true;
    } catch (e) { /* a broken save starts fresh */ }
  }

  function save() {
    Playset.store.write(STORAGE_KEY, { state, history: history.list, showCandidates: candsEl.checked, again }); // private mode or full: carry on
  }

  /** Replace the state, keeping the old one for Undo. */
  function change(next) {
    history.push(state);
    state = S.normalize(next);
    if (selected >= state.grid.length) selected = 0;
    update();
  }

  function withGrid(grid, by) {
    return { ...state, grid, by };
  }

  /** Put `digit` (0 to clear) in `cell`, typed by the person. */
  function put(cell, digit) {
    if (state.grid[cell] === digit && !state.by[cell]) return;
    const grid = state.grid.slice(), by = state.by.slice();
    grid[cell] = digit;
    by[cell] = 0;
    change(withGrid(grid, by));
  }

  /* ---------- the board ---------- */

  let cells = [];
  let builtFor = "";

  function build() {
    const L = analysis.layout;
    if (builtFor === L.key) return;
    builtFor = L.key;
    boardEl.textContent = "";
    boardEl.dataset.size = L.size;
    // A narrow spacer track between boxes, so the boxes stand apart.
    const tracks = (box) => Array.from({ length: L.size }, (_, i) => (i && i % box === 0 ? "var(--box-gap) var(--cell)" : "var(--cell)")).join(" ");
    boardEl.style.gridTemplateColumns = tracks(L.boxW);
    boardEl.style.gridTemplateRows = tracks(L.boxH);
    const onDiagonal = new Set(), inWindow = new Set();
    L.units.forEach((u) => {
      if (u.kind === "diagonal") u.cells.forEach((c) => onDiagonal.add(c));
      if (u.kind === "window") u.cells.forEach((c) => inWindow.add(c));
    });
    cells = [];
    for (let c = 0; c < L.cells; c++) {
      const r = Math.floor(c / L.size), k = c % L.size;
      const el = document.createElement("button");
      el.type = "button";
      el.className = "ps-cell cell";
      el.dataset.cell = c;
      el.style.gridRow = r + Math.floor(r / L.boxH) + 1;
      el.style.gridColumn = k + Math.floor(k / L.boxW) + 1;
      el.classList.toggle("on-diagonal", onDiagonal.has(c));
      el.classList.toggle("in-window", inWindow.has(c));
      boardEl.appendChild(el);
      cells.push(el);
    }
    padEl.textContent = "";
    padEl.style.setProperty("--ps-keys-cols", L.size === 9 ? 5 : L.size + 1); // 9 × 9 in two rows; the others in one
    for (let d = 1; d <= L.size; d++) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ps-key";
      b.dataset.digit = d;
      b.innerHTML = `<span>${d}</span><small></small>`;
      padEl.appendChild(b);
    }
    const erase = document.createElement("button");
    erase.type = "button";
    erase.className = "ps-key erase";
    erase.dataset.digit = 0;
    erase.setAttribute("aria-label", "Erase");
    erase.innerHTML = '<span><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">' +
      '<path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg></span><small>erase</small>';
    padEl.appendChild(erase);
  }

  function renderBoard() {
    const L = analysis.layout;
    const { grid, by } = state;
    const h = analysis.mode === "hint" ? analysis.hint : null;
    const zone = new Set(h && h.unit != null ? L.units[h.unit].cells : []);
    const marked = new Set(h ? h.steps.flatMap((s) => s.cells || []) : []);
    const bad = new Set(analysis.mode === "clash" ? analysis.clashes.flatMap((x) => x.cells) : []);
    const suspect = new Set(analysis.mode === "none" ? analysis.suspects : []);
    const cand = candsEl.checked ? S.candidates(L, grid) : null;
    const same = grid[selected];
    const across = L.size === 4 ? 2 : 3;

    cells.forEach((el, c) => {
      const v = grid[c];
      el.classList.toggle("is-given", !!v && !by[c]);
      el.classList.toggle("is-solved", !!v && !!by[c]);
      el.classList.toggle("is-selected", c === selected);
      el.classList.toggle("is-suggested", !!h && h.cell === c);
      el.classList.toggle("is-error", bad.has(c));
      el.classList.toggle("suspect", suspect.has(c));
      el.classList.toggle("zone", zone.has(c) && h.cell !== c);
      el.classList.toggle("marked", marked.has(c));
      el.classList.toggle("same", !!same && v === same && c !== selected);
      if (v) {
        el.textContent = v;
      } else if (h && h.cell === c) {
        el.innerHTML = `<span class="ghost">${h.digit}</span>`;
      } else if (cand && cand[c]) {
        const ds = new Set(S.digitsOf(cand[c]));
        el.innerHTML = `<span class="cands" style="--across:${across}">${Array.from({ length: L.size }, (_, i) => `<i>${ds.has(i + 1) ? i + 1 : ""}</i>`).join("")}</span>`;
      } else {
        el.textContent = "";
      }
      el.setAttribute("aria-label", `${S.cellName(L, c)}: ${v || "empty"}`);
      el.tabIndex = c === selected ? 0 : -1;
    });

    const counts = new Array(L.size + 1).fill(0);
    grid.forEach((v) => { counts[v]++; });
    padEl.querySelectorAll(".ps-key").forEach((b) => {
      const d = Number(b.dataset.digit);
      if (!d) return;
      const left = L.size - counts[d];
      b.querySelector("small").textContent = left > 0 ? `${left} left` : "done";
      b.classList.toggle("is-used", left <= 0);
    });
  }

  /* ---------- the advice ---------- */

  function show(answer, why, { steps = [], trouble = false } = {}) {
    answerEl.textContent = answer;
    whyEl.textContent = why;
    stepsEl.textContent = "";
    steps.forEach((t) => {
      const li = document.createElement("li");
      li.textContent = t;
      stepsEl.appendChild(li);
    });
    stepsEl.hidden = !steps.length;
    adviceEl.classList.toggle("trouble", trouble);
  }

  const count = (n) => `${n} number${n === 1 ? "" : "s"}`;

  function renderAdvice() {
    const a = analysis;
    switch (a.mode) {
      case "empty":
        show("Type in your puzzle", "Tap a square, then a number (or use your keyboard). Or tap Example for one to try.");
        break;
      case "clash":
        show(a.title, "Change one of the red squares.", { trouble: true });
        break;
      case "none":
        show("This puzzle has no answer",
          a.suspects.length ? `${a.suspects.length === 1 ? "The marked square is" : "One of the marked squares is"} probably wrong: check it against your puzzle.`
            : "One of the numbers is wrong somewhere: check them against your puzzle.",
          { trouble: true });
        break;
      case "open":
        show("Keep typing it in", `${count(a.filled)} so far, and more than one answer still fits. Hints start once only one does.`);
        break;
      case "unknown":
        show("Keep typing it in", `${count(a.filled)} so far: too few to check yet.`);
        break;
      case "solved":
        show("Solved!", a.title);
        break;
      default:
        show(a.words.answer, a.words.why, { steps: a.words.steps });
    }
    const ready = a.mode === "hint";
    $("fill").textContent = ready ? `Fill in the ${a.hint.digit}` : a.mode === "solved" ? "Solved" : "Fill it in";
    $("fill").disabled = !ready || auto.on;
    $("solve-all").disabled = !ready;
    adviceEl.classList.toggle("steady", auto.on);
    adviceEl.setAttribute("aria-live", auto.on ? "off" : "polite");
  }

  /* ---------- the controls ---------- */

  function renderControls() {
    sizesEl.querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(Number(b.dataset.size) === state.size)));
    diagonalEl.checked = state.diagonal;
    windowsEl.checked = state.windows;
    $("windows-row").hidden = state.size !== 9;
    document.querySelectorAll(".range").forEach((el) => { el.textContent = `1 to ${state.size}`; });
    $("again").checked = again;
    $("undo").disabled = !history.length;
    $("clear").disabled = !state.grid.some(Boolean);
  }

  function update() {
    analysis = S.analyze(state);
    build();
    renderBoard();
    renderAdvice();
    renderControls();
    if (!auto.on || analysis.mode === "solved") save(); // (it saves when it stops, too)
    window.SudokuApp.analysis = analysis;
  }

  boardEl.addEventListener("click", (e) => {
    const el = e.target.closest(".cell");
    if (!el) return;
    auto.stop();
    selected = Number(el.dataset.cell);
    renderBoard();
  });

  padEl.addEventListener("click", (e) => {
    const b = e.target.closest(".ps-key");
    if (!b) return;
    auto.stop();
    put(selected, Number(b.dataset.digit));
  });

  function fill() {
    if (analysis.mode !== "hint") return;
    const { cell, digit } = analysis.hint;
    const grid = state.grid.slice(), by = state.by.slice();
    grid[cell] = digit;
    by[cell] = 1;
    selected = cell;
    change(withGrid(grid, by));
  }
  $("fill").addEventListener("click", fill);

  function example() {
    const grid = S.generate(state.size, state);
    selected = grid.indexOf(0);
    change({ ...state, grid, by: null });
  }

  let next = 0;
  const auto = Autoplay($("auto"), {
    rate: () => window.AnimationSpeed?.rate() ?? 1,
    step() {
      if (analysis.mode !== "hint") return undefined; // something's wrong with the puzzle: the advice says what
      fill();
      if (analysis.mode !== "solved") return 420;
      if (again) {
        clearTimeout(next);
        next = setTimeout(function go() {
          if (document.querySelector("dialog[open]")) { next = setTimeout(go, 500); return; }
          example();
          auto.start();
        }, 2600);
      }
      return undefined;
    },
    onChange(on) {
      if (on) clearTimeout(next); // (it also stops by itself at the end, with the next one on its way)
      if (on && (analysis.mode === "empty" || analysis.mode === "solved")) example();
      else update();
    },
  });

  $("solve-all").addEventListener("click", () => {
    auto.stop();
    if (analysis.mode !== "hint") return;
    const grid = state.grid.slice(), by = state.by.slice();
    analysis.solution.forEach((v, c) => { if (!grid[c]) { grid[c] = v; by[c] = 1; } });
    change(withGrid(grid, by));
  });

  sizesEl.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || Number(b.dataset.size) === state.size) return;
    clearTimeout(next);
    selected = 0;
    change({ ...state, size: Number(b.dataset.size), grid: null, by: null });
    if (auto.on) example();
  });

  diagonalEl.addEventListener("change", () => { change({ ...state, diagonal: diagonalEl.checked }); if (auto.on) example(); });
  windowsEl.addEventListener("change", () => { change({ ...state, windows: windowsEl.checked }); if (auto.on) example(); });
  $("again").addEventListener("change", (e) => { again = e.target.checked; if (!again) clearTimeout(next); save(); });
  addEventListener("pagehide", save);
  candsEl.addEventListener("change", () => { renderBoard(); save(); });

  $("undo").addEventListener("click", () => {
    if (!history.canUndo()) return;
    clearTimeout(next);
    auto.stop();
    state = history.undo();
    if (selected >= state.grid.length) selected = 0;
    update();
  });

  $("clear").addEventListener("click", () => {
    clearTimeout(next);
    auto.stop();
    selected = 0;
    change({ ...state, grid: null, by: null });
  });

  $("example").addEventListener("click", () => { clearTimeout(next); example(); });

  /* ---------- keyboard and pasting ---------- */

  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest && e.target.closest("input, select, textarea")) return;
    const to = Playset.grid.arrow(selected, e.key, state.size); // stops at the edge
    if (to >= 0) {
      selected = to;
      renderBoard();
      if (boardEl.contains(document.activeElement)) cells[selected].focus();
      e.preventDefault();
      return;
    }
    if (/^[1-9]$/.test(e.key) && Number(e.key) <= state.size) { auto.stop(); put(selected, Number(e.key)); e.preventDefault(); return; }
    if (["0", ".", " ", "Backspace", "Delete"].includes(e.key)) {
      if (e.key === " " && e.target.closest && e.target.closest("button:not(.cell)")) return;
      auto.stop();
      put(selected, 0);
      e.preventDefault();
    }
  });

  document.addEventListener("paste", (e) => {
    const text = (e.clipboardData || window.clipboardData).getData("text");
    for (const size of [state.size, 9, 6, 4]) {
      const grid = S.parse(text, size);
      if (grid) {
        e.preventDefault();
        auto.stop();
        selected = 0;
        change({ ...state, size, grid, by: null });
        return;
      }
    }
  });

  window.SudokuApp = { STORAGE_KEY, get state() { return state; }, get selected() { return selected; }, analysis: null, auto };
  load();
  update();
})();
