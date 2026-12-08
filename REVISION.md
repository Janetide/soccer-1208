# Pocket Cup — revision pass

The entry was built, then played end to end in a real browser (Playwright,
real keyboard and mouse events, full matches), and revised on what the
play-test found. Two rounds of real defects, all fixed and re-tested.

## Round 1 — found by the first full play-test (9/13 checks passed)

1. **Possession ping-ponged every second.** The steal needed only 0.38 s of
   contact and the presser sprinted at 330 against a 218 dribble, so the
   ball changed hands constantly and a straight dribble never survived.
   Fixed in `config.js` / `players.js`: steal time 0.38 → 0.8 s, steal
   radius 30 measured to the carrier, pressing speed capped at 265.
2. **The controlled player was the presser.** When the human gave no input,
   the closest defender to the ball was usually the controlled player, who
   stood still — so nobody pressed and the away goalkeeper kept the ball
   for 8+ seconds after a parry. Fixed in `players.js` / `match.js`:
   `closestPresser` takes an `exclude` argument and the controlled player
   is never the presser; a teammate does the pressing.
3. **The goalkeeper dribbled upfield.** A keeper who trapped a loose ball
   ran at the other goal like a forward. Fixed in `match.js`: a goalkeeper
   with the ball distributes it at once.
4. **The keeper saved almost every shot.** `keeperSave` rolled once per
   *frame* while the ball was near, so a shot faced a fresh save roll every
   16 ms. Fixed in `players.js`: one roll per shot (`shotId`), and the
   odds now come from where the ball will cross the line versus where the
   keeper stands — straight at the keeper is saved often, far post rarely.
5. **A goal only counted 38 units past the line.** A ball aimed at the far
   post crossed the line inside the mouth, then drifted to the woodwork in
   the goal-depth zone and was called out. Fixed in `physics.js`: the goal
   counts the instant the ball's centre crosses the line inside the mouth
   and under the bar.
6. **A dribbler could push the ball out of bounds.** An owned ball was
   placed 20 units ahead of its owner with no bounds check, so it sat
   behind the goal line while play went on. Fixed in `physics.js`: an owned
   ball is clamped to the pitch.
7. **AI carriers never shot or passed.** They only dribbled into the
   nearest defender. Fixed in `match.js`: an AI carrier shoots inside
   190 units of goal and passes when a defender is within 42.
8. **main.ts did not parse.** An edit dropped two closing braces in the
   refusal report. Fixed; `main.ts` now runs twice in a row, including
   over a read-only previous output.

After round 1 the full play-test passed 15/16; the one failure was the
goal-flow check, which the goal-line fix (5) resolved.

## Round 2 — found by reading the screenshots

1. **The controls hint was unreadable.** It sat on the bottom crowd row
   and the dots swallowed the letters. Fixed in `render.js`: the hint now
   sits on a dark pill of its own.
2. **The ball was hard to spot shrunk.** Fixed in `config.js` /
   `render.js`: ball radius 9 → 10, plus a faint white halo.
3. **The pass in the cover shot did not read as a pass.** Passer and
   receiver stood too close together. Fixed in `main.js`: the play scene
   spreads them (520,280) → (800,400) with the ball mid-flight between.

After round 2 the full play-test passed 16/16 and the screenshots were
re-captured from the revised code.

## What was not changed

The brief was followed throughout: the game is original (Ember Foxes vs
Harbor Gulls, no commercial names or art), static files only, keyboard and
mouse, screenshots show pitch, two goals, two teams, ball, scoreboard and
clock, and the match can end (90:00 clock, first to 5, full-time screen).
