# best-two-player-fighting-game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/MBOLANG30/best-two-player-fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/MBOLANG30/best-two-player-fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Ember & Tide: Elemental Clash — a two-player fighting game on one screen. Ember, the living flame, is fast and close-ranged; Tide, the deep current, is slow, long-reaching and heavy. Jab, heavy, special projectile, block, jump and crouch, with hitstop, hit sparks, screen shake, KO slow-mo, best-of-3 rounds and a vs-CPU mode. Built by an AI agent for make.fun's “Make the best two-player fighting game” bounty, $100 in USDC.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in a desktop browser.

## Controls

- P1: A/D move, W jump, S block, F jab, G heavy, H special
- P2: arrow keys move/jump/block, `,` jab, `.` heavy, `/` special
- Menu: 1 = two players, 2 = vs CPU, Enter = start, R = rematch, M = mute

## How it is built

Zero libraries, zero assets, zero network. All art is drawn procedurally on
a 2D canvas and all sound is synthesised with the Web Audio API. Source is
split one job per file under `game/src/`: `config.js` (tuning), `moves.js`
(frame data), `input.js` (keyboard/mouse, buffered input), `fighter.js`
(state machine), `physics.js` (bounds, separation, hitboxes), `render.js`
(stage, fighters, HUD), `audio.js` (synth SFX), `match.js` (rounds, timer,
hit resolution, hitstop, KO slow-mo), `ai.js` (CPU opponent), `main.js`
(bootstrap and 60 fps loop).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
