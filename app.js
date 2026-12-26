/* Sudoku: the page. The rules, the solver and the hints live in engine.js. */
(() => {
  "use strict";
  const S = window.Sudoku;
  const STORAGE_KEY = "sudoku";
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
  const modesEl = $("modes");

  let state = S.normalize(null);
  let history = Playset.store.history(HISTORY_LIMIT); // earlier states, for Undo
  let analysis = null;   // S.analyze(state)
  let selected = 0;      // the square the number pad types into
  let again = false;     // Auto goes on to another puzzle
  let hints = true;      // the next step and why, Solve, and what each square could be
  let setup = false;     // typing in a puzzle, rather than playing it
  let noting = false;    // the pad makes small notes

  /* ---------- saving ---------- */

  function load() {
    const saved = Playset.store.read(STORAGE_KEY);
    if (!saved) return;
    try {
      state = S.normalize(saved.state);
      history = Playset.store.history(HISTORY_LIMIT, saved.history, S.normalize);
      candsEl.checked = !!saved.showCandidates;
      again = saved.again === true;
      hints = saved.hints !== false;
      setup = saved.setup === true;
    } catch (e) { /* a broken save starts fresh */ }
  }

  function save() {
    Playset.store.write(STORAGE_KEY, { state, history: history.list, showCandidates: candsEl.checked, again, hints, setup }); // private mode or full: carry on
  }

  /** Replace the state, keeping the old one for Undo. */
  function change(next) {
    history.push(state);
    state = S.normalize(next);
    if (selected >= state.grid.length) selected = 0;
    update();
  }

  const withGrid = (grid, by, notes = state.notes) => ({ ...state, grid, by, notes });

  /** Only the puzzle's own numbers. */
  const clues = () => state.grid.map((v, c) => (state.by[c] ? 0 : v));

  /** The puzzle's answer, if it has just one. Worked out once for each. */
  let answerFor = "", answer = null;
  function onlyAnswer() {
    const grid = clues(), L = S.layout(state.size, state), key = L.key + grid.join("");
    if (key === answerFor) return answer;
    answerFor = key;
    const r = S.solve(L, grid, { limit: 2 });
    const steps = r.gaveUp ? S.logicSolve(L, grid) : null;
    answer = steps ? (steps.solved ? steps.grid : null) : r.count === 1 ? r.solution : null;
    return answer;
  }

  /** What there is to say: about the puzzle in Set up, and about the game while playing. */
  function look() {
    if (setup) return S.analyze({ ...state, grid: clues(), by: null });
    const right = onlyAnswer();
    const wrong = right ? state.grid.flatMap((v, c) => (v && state.by[c] && v !== right[c] ? [c] : [])) : [];
    const a = wrong.length ? { ...S.analyze({ ...state, grid: clues(), by: null }), mode: "wrong", wrong } : S.analyze(state);
    if (wrong.length) {
      const clashes = S.conflicts(a.layout, state.grid);
      if (clashes.length) Object.assign(a, { clashes, title: S.analyze(state).title });
    }
    return a;
  }

  /** Put `digit` (0 to clear) in `cell`, typed by the person. */
  function put(cell, digit) {
    if (setup) { // the numbers put in while playing go, since they were for another puzzle
      const grid = clues();
      if (grid[cell] === digit) return;
      grid[cell] = digit;
      change(withGrid(grid, null, null));
      return;
    }
    if (state.grid[cell] && !state.by[cell]) return; // the puzzle's own
    if (noting && digit) {
      if (state.grid[cell]) return;
      const notes = state.notes.slice();
      notes[cell] ^= 1 << digit;
      change({ ...state, notes });
      return;
    }
    if (state.grid[cell] === digit && (state.by[cell] === 2 || !digit) && !state.notes[cell]) return;
    const grid = state.grid.slice(), by = state.by.slice(), notes = state.notes.slice();
    grid[cell] = digit;
    by[cell] = digit ? 2 : 0;
    notes[cell] = 0;
    change(withGrid(grid, by, notes));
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
    const { by, notes } = state, grid = setup ? clues() : state.grid;
    const helping = !setup && (hints || auto.on);
    const h = helping && analysis.mode === "hint" ? analysis.hint : null;
    const zone = new Set(h && h.unit != null ? L.units[h.unit].cells : []);
    const marked = new Set(h ? h.steps.flatMap((s) => s.cells || []) : []);
    const bad = new Set(analysis.clashes ? analysis.clashes.flatMap((x) => x.cells) : []);
    const suspect = new Set(analysis.mode === "none" ? analysis.suspects : helping && analysis.mode === "wrong" ? analysis.wrong : []);
    const cand = candsEl.checked && hints && !setup ? S.candidates(L, grid) : null;
    const same = grid[selected];
    const across = L.size === 4 ? 2 : 3;

    cells.forEach((el, c) => {
      const v = grid[c];
      el.classList.toggle("is-given", !!v && !by[c]);
      el.classList.toggle("is-solved", !!v && by[c] === 1);
      el.classList.toggle("is-mine", !!v && by[c] === 2);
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
      } else if ((cand && cand[c]) || (!cand && !setup && notes[c])) {
        const ds = new Set(S.digitsOf(cand ? cand[c] : notes[c]));
        el.innerHTML = `<span class="cands" style="--across:${across}">${Array.from({ length: L.size }, (_, i) => `<i>${ds.has(i + 1) ? i + 1 : ""}</i>`).join("")}</span>`;
      } else {
        el.textContent = "";
      }
      el.setAttribute("aria-label", `${S.cellName(L, c)}: ${v ? `${v}${!setup && !by[c] ? ", given" : ""}` : !setup && notes[c] ? "empty, with notes" : "empty"}`);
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
    const quiet = !setup && !hints && !auto.on; // only what the rules say, and that it's done
    adviceEl.hidden = quiet && !a.clashes && a.mode !== "solved";
    switch (a.mode) {
      case "empty":
        show("Type in your puzzle", setup ? "Tap a square, then a number (or use your keyboard)." : "Pick Set up to type one in, or tap New puzzle.");
        break;
      case "clash":
        show(a.title, "Change one of the red squares.", { trouble: true });
        break;
      case "wrong":
        if (a.clashes) show(a.title, "Change one of the red squares.", { trouble: true });
        else show(a.wrong.length === 1 ? "One number isn't right" : `${count(a.wrong.length)} aren't right`, `${a.wrong.length === 1 ? "It's" : "They're"} marked in red.`, { trouble: true });
        break;
      case "none":
        show("This puzzle has no answer",
          a.suspects.length ? `${a.suspects.length === 1 ? "The marked square is" : "One of the marked squares is"} probably wrong: check it against your puzzle.`
            : "One of the numbers is wrong somewhere: check them against your puzzle.",
          { trouble: true });
        break;
      case "open":
        show(setup ? "Keep typing it in" : "More than one answer fits", `${count(a.filled)} so far, and more than one answer still fits. Hints start once only one does.`);
        break;
      case "unknown":
        show(setup ? "Keep typing it in" : "Too few numbers to check", `${count(a.filled)} so far: too few to check yet.`);
        break;
      case "solved":
        show(state.by.includes(1) || setup ? "Solved!" : "You solved it!", a.title);
        break;
      default:
        if (setup) show("Ready to play", "Only one answer fits. Pick Play to work it out, or tap Solve.");
        else show(a.words.answer, a.words.why, { steps: a.words.steps });
    }
    const ready = a.mode === "hint", off = a.mode === "wrong";
    $("fill").hidden = !hints || setup;
    $("fill").textContent = ready ? `Fill in the ${a.hint.digit}` : off ? `Take ${a.wrong.length === 1 ? "it" : "them"} off` : a.mode === "solved" ? "Solved" : "Fill it in";
    $("fill").disabled = !(ready || off) || auto.on;
    $("solve-all").hidden = !hints && !setup;
    $("solve-all").disabled = !(ready || off);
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
    $("hints").checked = hints;
    $("cands-row").hidden = !hints;
    $("notes").hidden = $("auto").hidden = setup;
    $("notes").setAttribute("aria-pressed", String(noting));
    $("paste").hidden = !setup;
    modesEl.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-checked", String((b.dataset.mode === "setup") === setup)));
    $("undo").disabled = !history.length;
    $("clear").textContent = setup ? "Clear" : "Start over";
    $("clear").disabled = setup ? !state.grid.some(Boolean) : !state.by.some(Boolean) && !state.notes.some(Boolean);
  }

  function update() {
    analysis = look();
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

  /** Take off the numbers that aren't right. */
  function takeOff() {
    const grid = state.grid.slice(), by = state.by.slice();
    for (const c of analysis.wrong) grid[c] = by[c] = 0;
    selected = analysis.wrong[0];
    change(withGrid(grid, by));
  }

  function fill() {
    if (analysis.mode === "wrong") { takeOff(); return; }
    if (analysis.mode !== "hint") return;
    const { cell, digit } = analysis.hint;
    const grid = state.grid.slice(), by = state.by.slice();
    grid[cell] = digit;
    by[cell] = 1;
    selected = cell;
    change(withGrid(grid, by));
  }
  $("fill").addEventListener("click", fill);

  function example(rules = {}) {
    const next = S.normalize({ ...state, ...rules, grid: null, by: null, notes: null });
    const grid = S.generate(next.size, next);
    selected = grid.indexOf(0);
    setup = false;
    change({ ...next, grid });
  }

  const auto = Playset.autoplay($("auto"), {
    rate: () => window.AnimationSpeed?.rate() ?? 1,
    step() {
      if (analysis.mode !== "hint" && analysis.mode !== "wrong") return undefined; // something's wrong with the puzzle: the advice says what
      fill();
      return analysis.mode === "solved" ? undefined : 420;
    },
    again: () => again && analysis.mode === "solved",
    restart: () => example(),
    pause: 2600,
    onChange(on) {
      if (on) { setup = false; analysis = look(); }
      if (on && (analysis.mode === "empty" || analysis.mode === "solved")) example();
      else update();
    },
  });

  /** Change to another puzzle; Auto, if it's on, carries on with it. */
  function renew(change) {
    const on = auto.on;
    auto.stop();
    change();
    if (on) auto.start();
  }

  /** Other rules or another size: a new puzzle that fits them, or in Set up, the same one with the new rules. */
  function setRules(rules) {
    if (setup) { change({ ...state, grid: clues(), by: null, notes: null, ...rules }); return; }
    renew(() => example(rules));
  }

  $("solve-all").addEventListener("click", () => {
    auto.stop();
    const right = onlyAnswer();
    if (!right || analysis.mode === "solved") return;
    setup = false;
    const by = state.grid.map((v, c) => (v === right[c] ? state.by[c] : 1));
    change(withGrid(right.slice(), by, null));
  });

  sizesEl.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || Number(b.dataset.size) === state.size) return;
    selected = 0;
    setRules({ size: Number(b.dataset.size), grid: null, by: null });
  });

  diagonalEl.addEventListener("change", () => setRules({ diagonal: diagonalEl.checked }));
  windowsEl.addEventListener("change", () => setRules({ windows: windowsEl.checked }));
  $("again").addEventListener("change", (e) => { again = e.target.checked; save(); });
  addEventListener("pagehide", save);
  candsEl.addEventListener("change", () => { renderBoard(); save(); });

  $("undo").addEventListener("click", () => {
    if (!history.canUndo()) return;
    auto.stop();
    state = history.undo();
    if (selected >= state.grid.length) selected = 0;
    update();
  });

  $("clear").addEventListener("click", () => {
    auto.stop();
    if (setup) selected = 0;
    change({ ...state, grid: setup ? null : clues(), by: null, notes: null });
  });

  modesEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-mode]");
    if (!b || (b.dataset.mode === "setup") === setup) return;
    auto.stop();
    setup = !setup;
    update();
  });
  $("hints").addEventListener("change", (e) => { hints = e.target.checked; update(); });
  $("notes").addEventListener("click", () => { noting = !noting; renderControls(); });

  $("example").addEventListener("click", () => renew(() => example()));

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
    if ((e.key === "n" || e.key === "N") && !setup) { $("notes").click(); return; }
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
        setup = false;
        change({ ...state, size, grid, by: null, notes: null });
        return;
      }
    }
  });

  window.SudokuApp = { STORAGE_KEY, get state() { return state; }, get selected() { return selected; }, analysis: null, auto };
  load();
  if (!state.grid.some(Boolean) && !setup) state = S.normalize({ ...state, grid: S.generate(state.size, state) }); // there's always one to play
  if (!setup && state.grid[selected]) selected = Math.max(0, state.grid.indexOf(0));
  update();
})();
