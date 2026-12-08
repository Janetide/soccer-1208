# Pocket Cup — checklist

Play-tested in headless Chromium (Playwright, real keyboard/mouse events)
against the game served from `game/` on localhost. Final run: **16/16
checks passed** (2026-12-08, after the revision pass).

## Play-test results (final run)

| # | Check | Result |
|---|-------|--------|
| 1 | Title screen loads | PASS |
| 2 | Enter starts kickoff | PASS |
| 3 | Kickoff advances to play, clock runs | PASS |
| 4 | Controlled player moves right with D (player 4: x 499 → 717) | PASS |
| 5 | Home regains the ball after the dribble | PASS |
| 6 | Space passes the ball (passes 1 → 2) | PASS |
| 7 | Teammate traps the pass | PASS |
| 8 | X shoots: fast (820), lifting ball (z 19) | PASS |
| 9 | Click passes toward the click point (passes 12 → 13) | PASS |
| 10 | P pauses | PASS |
| 11 | P resumes | PASS |
| 12 | Shot from in front of goal scores (phase goal, 1–0) | PASS |
| 13 | Goal celebration returns to kickoff | PASS |
| 14 | Short match (?duration=15) reaches full time (15.02 s) | PASS |
| 15 | Enter restarts from full time | PASS |
| 16 | No page errors during the whole test | PASS |

Earlier runs caught real defects (steal balance, idle presser, goalkeeper
dribbling, per-frame save rolls, goal-line depth, owned ball out of
bounds, AI never shooting) — see REVISION.md for what changed.

## Hand-in checks

- `main.ts` runs clean twice in a row, including over a read-only previous
  output (grader runs it twice): exit 0, `dossier.json` 531,212 bytes,
  text 63,269 chars (cap 163,840).
- Screenshots: 4 JPEGs, 1280×800, 80–97 KiB each (cap 256 KiB):
  `1-play.jpg` (cover), `2-goal.jpg`, `3-title.jpg`, `4-fulltime.jpg`.
- `vendor/makefun-game.ts` byte-identical to the kit
  (sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129).
- README carries the competition's three live make.fun badges, all wrapped
  in links to the bounty page; the three badge URLs were fetched and
  returned HTTP 200 (no shields.io anywhere).
- No network request from the game: every file it loads is under `game/`
  or a `data:` URI; no `http:` reference in any game file.
- No previous competition's build files were read while building this.
- Not yet done (parent's job): create the GitHub repo, push, set About,
  bundle, check, submit.
