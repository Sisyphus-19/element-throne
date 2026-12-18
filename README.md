# 元素王座 Element Throne

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/sisyphus-19/element-throne/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/sisyphus-19/element-throne/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000)

A complete, original card game for the [make.fun](https://make.fun) "Make the best card game" bounty.
It plays offline in a desktop browser from static files — no network requests, no build step.

## How to play

Fire beats grass, grass beats water, water beats fire. A countering card's value doubles (×2).

- A match is best-of-five games. Each game both sides hold 5 cards and play 5 rounds, one card each.
- Higher effective value wins the round point; winning two rounds in a row earns a combo bonus point.
- Special cards (at most one per hand): **Throne** 10 with no element, **Invert** 3 reversing the
  counter ring for one round, **Shield** 2 denying the opponent's point when it loses.
- You may redraw your hand once per match. The Throne Warden AI tries to counter the element you
  played last round — the table tells you so, so you can bait and switch.
- Mouse: click a card. Keyboard: `1`–`5` focus, `Enter` confirm, `R` redraw, `M` mute, `T` title.
- Three difficulties, synthesized sound, particles and card animations — all from files in `game/`.

## Run it

Open `game/index.html` in desktop Chrome, or serve it locally:

```sh
node serve.ts        # http://localhost:8080
```

Entry program (Node 22): `main.ts` copies `game/` and `screenshots/` to `/output` and writes
`dossier.json` with `vendor/makefun-game.ts` from the make.fun kit, unchanged.

## Layout

- `game/index.html` — page shell and styles
- `game/src/cards.js` — elements, specials, dealing, suit art
- `game/src/rules.js` — counter ring, round resolution, readable AI
- `game/src/state.js` — match state machine (games, rounds, streaks, redraw)
- `game/src/render.js` — title, table, win and loss screens
- `game/src/effects.js` — synthesized sound and particles
- `game/src/input.js` — mouse and keyboard
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=title|table|win|loss`)
- `screenshots/` — real renders of the game

MIT licensed. Built for [make.fun](https://make.fun/bounty/best-card-game-20261218-0000).
