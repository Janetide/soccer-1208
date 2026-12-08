# Pocket Cup — Five-a-side Soccer

[![Competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/Janetide/soccer-1208/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/Janetide/soccer-1208/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

An original five-a-side soccer game for the [best soccer game bounty](https://make.fun/c/best-soccer-game-20261207-1600): the Ember Foxes against the Harbor Gulls, two minutes on the clock, first to five wins early. You play for the Foxes.

## How to play

Open `game/index.html` in a desktop browser — the game is plain static files, no build step, no network.

- **WASD / Arrow keys** — move the player you control (ringed, with the yellow arrow)
- **Space** — pass to the best-placed teammate
- **X** — shoot at goal (shots rise over defenders)
- **Shift** — sprint (drains stamina; a tired player slows down)
- **Click the pitch** — pass toward that spot, or run there when you don't have the ball
- **Right-click** — shoot
- **Tab** — switch to another Fox
- **P** — pause, **M** — mute, **Enter** — kick off / play again

## What's in the game

- A full match: kickoff, goals with a crowd that jumps and confetti, kick-ins, corners and goal kicks, and a full-time whistle at 90:00 (two real minutes)
- Passing that leads a teammate, chipped passes over defenders, shots that lift, goalkeepers that dive at fast shots, pressing defenders that can steal the ball
- Stamina: sprinting drains it, resting restores it — shape the move instead of chasing the ball
- A scoreboard with the clock, a stamina bar for your player, and synthesized sounds (boot, whistle, crowd) made with WebAudio — no audio files
- Four real screenshots of the game's own code in `screenshots/`

## Layout

- `game/index.html` — the page
- `game/src/main.js` — the game loop and the deterministic screenshot scenes (`?shot=play|goal|title|fulltime|kickoff&seed=1`)
- `game/src/match.js` — the match state machine: title, kickoff, play, goal, restarts, full time
- `game/src/players.js` — the players and their AI: support runs, pressing, goalkeeping
- `game/src/physics.js` — the ball: rolling, friction, lift, posts, goals
- `game/src/render.js` — everything drawn: pitch, goals, crowd, players, scoreboard
- `game/src/config.js` — every tuning number in one place
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized sounds
- `game/src/random.js` — seeded random
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's library, unchanged

## Run it

```sh
# Play it locally (serves game/ on http://localhost:8080)
node serve.ts
# Hand it in (outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed.
