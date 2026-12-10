# When the Mountain Calls — ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/corocyber99/makefun-ascii-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/corocyber99/makefun-ascii-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop browser roguelike drawn in ASCII. One adventurer (@)
crosses a seeded mountain pass of nine connected regions on keyboard turns.
Each seed sets exactly one quest — recover a relic, break a curse, or drive
out a beast. A true clue points the way, gear found in the pass gates the
danger (crampons for the icefall, rope for the chasm, lantern for the dark),
and the pass changes behind you on the way home. Death ends the run.

Ordinary encounters are tactical: every foe telegraphs its intent (strike,
charge, spit, guard, stalk) and the tile it will hit is painted red, so
stepping away, throwing a stone to interrupt, baiting a guard, shoving foes
onto scree, or flashing the lantern all change how a fight ends.

## Run it

Open `game/index.html` in a desktop browser (or serve `game/` statically).
No network requests; everything is local. The grader entrypoint is:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

- Move / bump-attack: arrow keys, WASD, HJKL, diagonals YUBN
- `F` throw a stone at the nearest visible foe (interrupts its intent)
- `Q` gear trick (lantern flash / rope pull near a foe)
- `.` wait and watch intents
- Type a seed and press **New run**; the same seed always builds the same pass

## Layout

- `game/js/rng.js` — deterministic seeded RNG
- `game/js/world.js` — nine-region pass, quest, clue, gear gates
- `game/js/engine.js` — turn engine, telegraphed intents, FOV, changed return
- `game/js/render.js` — ASCII map + HUD
- `game/js/main.js` — keyboard input and seed entry
- `main.ts` — grader entrypoint: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` with `buildDossier` from
  `vendor/makefun-game.ts` (make.fun's game library, vendored unchanged)

Original work; no third-party art or libraries. MIT licensed (see LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
