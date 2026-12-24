# Sudoku Solver

1. Go here: https://bracketdash.github.io/sudoku/
2. Type in your puzzle as it stands: tap a square, then a number (or use your keyboard). You can also paste a whole puzzle written as digits, with `0` or `.` for blanks.
3. Once only one answer fits, the helper rings the next square you can fill, pencils in its number, and says why: "It's the only square in the top-middle box where an 8 can go."
4. When getting there takes a few steps of ruling numbers out, it lists those steps first and marks the squares they mention.
5. Tap **Fill in the 8** to take the hint, **Auto** to watch it fill in one after another, or **Solve** to fill in every square at once. The helper's numbers are colored so you can tell them from yours.
6. Pick the puzzle you're playing:
   - **9 × 9**, **6 × 6** or **4 × 4**: the mini sizes are great for younger players.
   - **Diagonals need 1 to 9 too** (X-Sudoku): both long diagonals hold every number once.
   - **Four shaded boxes need 1 to 9 too** (Windoku, also called Hyper Sudoku; 9 × 9 only).
7. Turn on *Show what each square could be* to see the pencil marks for every empty square.
8. Tap **Example** for a fresh puzzle to try, in whatever size and rules are picked. Undo goes back a step, and the puzzle is saved in your browser.
9. With no puzzle in, **Auto** starts on an example. Turn on *Auto goes on to another puzzle* to keep it going, and use the arrow at the top right to speed it up.

If a number clashes with another in the same row, column or box, both turn red. If the numbers don't clash but no answer fits, the helper marks the squares most likely to be wrong.

On a keyboard, the arrow keys move between squares, digits fill them in, and Backspace, Delete, 0 or . clears them.

## How the hints work

The hints use the techniques people use, in roughly this order: a number with only one place left in a box, row or column; a square with only one number left; a number confined to where a box and a line overlap; pairs and triples of squares (or numbers) that lock each other in; and X-wings. Each hint lists only the steps that lead to it. A few very hard puzzles need tricks beyond these; then the helper says so and takes the next number from the solution.

The Example puzzles only need the first three techniques, so every step can be explained.

## Built with

[Playset](https://bracketdash.github.io/playset/) draws the page: its stylesheet, the help window and the light / dark / system switch. Its utils plugin saves the puzzle with its undo history and moves between cells with the arrow keys; the engine uses it to shuffle and to go through sets of cells and digits when looking for pairs and triples. All of it loads from jsDelivr, and the switch for how fast Auto goes comes from [Hatchlings](https://github.com/bracketdash/hatchlings), so the folder is just the page, `app.js` (the page's code), `engine.js` (the rules, the solver, the hints and the puzzle maker), `autoplay.js` (the Auto button) and `styles.css`. Open `index.html` straight from disk, or see it live.

Tests: `npm install`, then `npm test`. `tests/engine.test.js` checks the layouts, reading pasted puzzles, the hints, the solver and the puzzle maker. `tests/page.test.js` checks that `index.html` asks for the newest copy of each file. Run `npm run stamp` after changing one, so nobody's browser mixes the new page with an old file it had saved.
