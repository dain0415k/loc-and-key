# Evaluation

Loc & Key has not been used by a real class yet. This page covers the two things that can be checked
before that: whether the flag rule finds broken lines, and how a real pilot would measure learning.

## 1. Does the flag rule find broken lines? (simulated playtests)

**These are simulated players, not real learners.** The simulation only tests the report's logic.
Run it yourself: `node tools-simulate.mjs` (same numbers every run).

**Setup.** Each simulated class plays a team's version of Episode 2 in which exactly one of the three
instruction lines is mistranslated. The broken line sends some share of readers (40%, 60% or 80%) to one
wrong object, half the time the same object that confused readers of the original. On every line, players
also make ordinary mistakes depending on how hard the puzzle is: easy (92% right), medium (80%) or hard
(60%), with most mistakes going to one tempting wrong object. A pool of 8 players of the Korean original
is the comparison. 4,000 classes per setting.

**Rules compared** (5 playtesters, a translation that misleads 60% of readers, mixed difficulty):

| Rule | Finds the broken line | Flags a line that was fine |
|---|---|---|
| **FLAGGED (Loc & Key)**: 40% on the same wrong object, 30 points above the original | **78%** | **9%** |
| FLAGGED or CHECK | 85% | 16% |
| 40% wrong on any objects, 25 points above the original (first version of the rule) | 80% | 13% |
| 40% wrong, no comparison with the original | 96% | 33% |
| Any wrong first move | 100% | 65% |

On hard puzzles (60% right in the original), the rule without the comparison flags a fine line 67% of the
time; the Loc & Key rule flags it 15% of the time. **The comparison with the original is what keeps hard
puzzles from being blamed on the translation.**

**By class size** (FLAGGED, mixed difficulty):

| Playtesters | Misleads 40% | Misleads 60% | Misleads 80% | Fine line flagged |
|---|---|---|---|---|
| 3 | 42% | 63% | 86% | 8% |
| 4 | 51% | 72% | 90% | 9% |
| 5 | 53% | 78% | 93% | 9% |
| 6 | 47% | 73% | 92% | 5% |
| 8 | 44% | 75% | 93% | 4% |

**What changed because of this.** The first version of the rule counted wrong moves on any object.
The simulation showed that requiring the *same* wrong object cuts false flags from 13% to 9% for almost
the same detection, so the rule now does that, and scattered wrong moves get a weaker CHECK mark instead.
The teacher guide now asks for 5 or 6 playtesters per version.

**What this means in class.** A flag means "look here first", not "this sentence is wrong". About 1 in 11
fine lines will still be flagged with 5 playtesters, and a line that misleads only a few readers is often
missed. The team's retest of version 1.1 is the check: a real fix makes the wrong first moves go away.

**Limits.** Real learners do not behave like the model: they may copy each other, rush, or misread for
reasons that have nothing to do with the sentence. Real playtests should be used to tune the thresholds.

## 2. Does it help learners write sentences that work? (pilot plan)

- **Design:** two classes at the same level. One does a three-lesson Loc & Key unit (see TEACHER-GUIDE.md);
  the other translates the same sentences on a worksheet with teacher corrections, for the same time.
- **Main measure, two weeks later:** students write directions to a hidden object in a picture, and a
  partner from the other class tries to follow them. Score: share of directions that led the partner to the
  right object on the first try. A pre-test of the same kind before the unit gives the starting point.
- **Process:** share of flagged lines that teams fix without being told the answer (v1.1 retest shows it),
  and whether their notes name the kind of meaning that broke (location, order, negation...).
- **Experience:** a short survey on whether students felt their writing had a reader, and the teacher's
  setup time.
- **Success would look like:** the Loc & Key class improving more from pre-test to transfer test, with
  most flagged lines fixed on the first patch.
