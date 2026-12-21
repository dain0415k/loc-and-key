# Loc & Key

Language learners localize a short escape room into the language they are learning. Classmates play it, and the game shows which sentence sent players the wrong way. The team patches that line and ships v1.1. No AI grades the language: a sentence works when the people who read it do the right thing.

**Play the demo:** https://dain0415k.github.io/loc-and-key/

Entry for ConstructEd 2026.

## What the demo has

1. **Play.** The greenhouse room from Episode 2, in Team 4's English version. After each instruction the game logs the first object you click.
2. **Playtest report.** For each instruction, how many players went to a wrong object first, compared with players of the Korean original. A line is flagged when at least 3 players read it, at least 40% went the same wrong way, and that share is at least 25 points above the original.
3. **Translate & patch.** Rewrite a line and see it in the game's own text box. Checks stop a line that overflows the box, drops `{coins}` or still has Korean in it.
4. **Teacher.** Wrong first moves across the class, grouped by kind of sentence (location, comparison, order, condition, negation), with a suggestion for the next lesson.

The class, teams and players are made-up sample data. Your plays and translations stay in your browser (localStorage).

## Run it

Plain HTML, CSS and JavaScript modules, no build step. Serve the folder with any static server, for example `npx serve .`, and open the page.

```
npm test
```

runs the tests for the episode logic, the publish checks and the flag rule (Node 20+).

## Files

- `episode.js`: the room's lines, tags and what each instruction must make clear
- `game.js`: the room as a small state machine that logs first moves
- `checks.js`: publish checks (fits the box, keeps placeholders, no leftover Korean)
- `analytics.js`: the playtest report and flag rule
- `scene.js`: draws the room on a canvas
- `app.js`: the four tabs
- `sample-class.json` / `sample.js`: made-up sample class

MIT License.
