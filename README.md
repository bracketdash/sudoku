# Sudoku

1. Go here: https://bracketdash.github.io/sudoku/
2. There's a puzzle waiting. Tap a square, then a number; the last key on the pad erases. With **Notes** on, a number goes in small, for what a square could be. A number twice in a row, column or box turns red. *New puzzle* brings another, and *Start over* takes off your numbers.
3. Pick the kind you like:
   - **9 × 9**, **6 × 6** or **4 × 4**: the mini sizes are great for younger players.
   - **Diagonals need 1 to 9 too** (X-Sudoku): both long diagonals hold every number once.
   - **Four shaded boxes need 1 to 9 too** (Windoku, also called Hyper Sudoku; 9 × 9 only).
4. The page rings the next square you can fill, pencils in its number, and says why: "It's the only square in the top-middle box where an 8 can go." When getting there takes a few steps of ruling numbers out, it lists those first and marks the squares they mention. If a number you put in isn't right, it says that instead.
5. Tap **Fill in the 8** to take the hint, **Auto** to watch it fill in one after another, or **Solve** to fill in every square at once. The solver's numbers are colored so you can tell them from yours.
6. Turn on *Show what each square could be* to see that for every empty square.
7. Turn off *Show hints* to play without any of that. Auto is still there for watching. Turn on *Auto goes on to another puzzle* to keep it going, and use the arrow at the top right to speed it up.
8. To copy in a puzzle from a book or a newspaper, pick **Set up** and type its numbers. It says when only one answer fits; if none does, it marks the squares most likely to be wrong. Then pick **Play** to work it out yourself, or tap **Solve**. You can also paste a whole puzzle written as digits, with `0` or `.` for blanks.

The puzzle's own numbers can't be changed while you play. Undo goes back a step, and the game is saved in your browser.

On a keyboard, the arrow keys move between squares, digits fill them in, N turns notes on and off, and Backspace, Delete, 0 or . clears them.

## How the hints work

The hints use the techniques people use, in roughly this order: a number with only one place left in a box, row or column; a square with only one number left; a number confined to where a box and a line overlap; pairs and triples of squares (or numbers) that lock each other in; and X-wings. Each hint lists only the steps that lead to it. A few very hard puzzles need tricks beyond these; then the solver says so and takes the next number from the solution.

The Example puzzles only need the first three techniques, so every step can be explained.

## Built with

[Playset](https://bracketdash.github.io/playset/) draws the page: its stylesheet, the Auto button, the help window and the light / dark / system switch. Its utils plugin saves the puzzle with its undo history and moves between cells with the arrow keys; the engine uses it to shuffle and to go through sets of cells and digits when looking for pairs and triples. All of it loads from jsDelivr, and the switch for how fast Auto goes comes from [Hatchlings](https://github.com/bracketdash/hatchlings), so the folder is just the page, `app.js` (the page's code), `engine.js` (the rules, the solver, the hints and the puzzle maker) and `styles.css`. Open `index.html` straight from disk, or see it live.

Tests: `npm install`, then `npm test`. `tests/engine.test.js` checks the layouts, reading pasted puzzles, the hints, the solver and the puzzle maker. `tests/page.test.js` checks that `index.html` asks for the newest copy of each file. Run `npm run stamp` after changing one, so nobody's browser mixes the new page with an old file it had saved.
