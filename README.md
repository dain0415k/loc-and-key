# Loc & Key

Language learners localize a short escape room into the language they are learning. Classmates play it, and the game shows which sentence sent players the wrong way. The team patches that line and ships v1.1. No AI grades the language: a sentence works when the people who read it do the right thing.

**Play the demo:** https://dain0415k.github.io/loc-and-key/ (new here? press "Take the 2-minute tour")

Entry for ConstructEd 2026.

## What the demo has

1. **Play.** The greenhouse room from Episode 2, in Team 4's English version. After each instruction the game logs the first object you click.
2. **Playtest report.** For each instruction, how many players went to a wrong object first, compared with players of the Korean original. A line is flagged when at least 3 players read it, at least 40% went the same wrong way, and that share is at least 25 points above the original.
3. **Translate & patch.** Rewrite a line and see it in the game's own text box. Checks stop a line that overflows the box, drops `{coins}` or still has Korean in it.
4. **Teacher.** Wrong first moves across the class, grouped by kind of sentence (location, comparison, order, condition, negation), with a suggestion for the next lesson.

The class, teams and players in the demo are made-up sample data.

## Use it with a real class, no server

1. A team publishes its version and copies the **playtest link** from the Play tab. The link carries the team's lines.
2. Each playtester opens the link on their own device, plays once and gets a short **result code** such as `LK-4kq-cfi-1b0q0v-0`: which object they touched first after each instruction, how long it took, and which lines confused them. No names.
3. The team pastes the codes into **Playtest report → Add playtest codes**. Codes from another version are rejected.

Plays and drafts stay in each browser (localStorage). [TEACHER-GUIDE.md](TEACHER-GUIDE.md) has a three-lesson plan and a transfer task for checking learning.

## Accessibility

Every object can be used without a mouse (the "Without a mouse" menu under the room, and N for the next line). Dialogue and messages are announced to screen readers. The room is drawn at the screen's pixel density.

## How reliable is the report?

`node tools-simulate.mjs` tests the flag rule on 4,000 simulated classes per setting (made-up players, not real learners). With 5 playtesters and a mistranslated line that misleads 60% of readers, the line is flagged 78% of the time and a line that was translated fine 9% of the time. Without the comparison with the original version, fine lines are flagged 33% of the time. Details and the pilot plan for real classes are in [EVALUATION.md](EVALUATION.md).

## Run it

Plain HTML, CSS and JavaScript modules, no build step. Serve the folder with any static server, for example `npx serve .`, and open the page.

```
npm test
```

runs the tests for the episode logic, the publish checks, the flag rule and the playtest links and codes (Node 20+).

## Files

- `episode.js`: the room's lines, tags and what each instruction must make clear
- `game.js`: the room as a small state machine that logs first moves
- `checks.js`: publish checks (fits the box, keeps placeholders, no leftover Korean)
- `analytics.js`: the playtest report and flag rule
- `tools-simulate.mjs`: simulated playtests for the flag rule
- `share.js`: playtest links and result codes
- `scene.js`: draws the room on a canvas
- `app.js`: the four tabs
- `sample-class.json` / `sample.js`: made-up sample class

MIT License.
