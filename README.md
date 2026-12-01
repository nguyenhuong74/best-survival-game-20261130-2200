# Embervale — best-survival-game-20261130-2200

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/nguyenhuong74/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/nguyenhuong74/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Embervale** is a complete top-down survival game set in the Hollow Vale, a
small hand-grown valley with a pond, pine woods, boulders and berry bushes.
You are a lone wanderer with an axe, an empty pack and one day of daylight
to get ready.

By day you **gather**: chop pines for wood, chip boulders for stone, pick
berry bushes for food and fiber. With what you carry you **build**: a
campfire whose light holds the wolves back, a torch to carry the dark with
you, and wooden walls to stand behind. **Health and hunger** are always
ticking — eat berries to stay fed, and a full belly slowly heals you.

When the sun goes down the vale changes. The sky darkens, stars come out,
and **wolves** slip out of the treeline and hunt you. Your axe can drive
them off, your campfire can keep them at a distance, but standing in the
open at midnight with an empty stomach is how the vale claims you. Survive
as many days as you can — the best run is remembered between visits.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no
network: the game is plain HTML and JavaScript under `game/`.

### Controls

- **WASD / arrow keys** — move (**Shift** to run, which burns hunger faster)
- **Mouse click** — chop, mine, pick, or swing your axe at a wolf
- **1** — build a campfire (5 wood, 3 stone) · **2** — craft a torch (2 wood, 1 fiber) · **3** — raise a wooden wall (4 wood)
- **E** — eat a berry · **R** — try again after the vale claims you

### Screenshots

The four screenshots under `screenshots/` are real renders of the game's own
code, staged by `game/src/shots.js` through `?shot=start|day|night|build`:
the title screen, gathering at midday, a night siege by the campfire, and
the finished camp in the late afternoon.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
