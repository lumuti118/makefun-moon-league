# MOON LEAGUE

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/lumuti118/makefun-moon-league/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/lumuti118/makefun-moon-league/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A bot for the make.fun bounty
[Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600):
soccer on the Moon, where the ball never lands.

## The one rule

A goal only counts when the ball curves around a crater rim. Low gravity
stretches every kick into a slow arc; the craters bend each shot. You win by
slingshotting the ball around the rim and into the net before the clock runs
out. A straight shot at goal hits the rim shield and bounces back:
NO BEND — NO GOAL.

## How to play

- Move the captain (ringed astronaut) with arrows or W A S D.
- Space kicks: the ball lofts and arcs, and the craters bend it.
- 3v3, 90-second matches, Moon (gold) attacks right, Rival (red) attacks left.
- Every match reshuffles the craters and Earth's phase (seeded: `?seed=N` fixes them).
- P pauses; Space or click starts and restarts.

## Run it

Node 22+, no dependencies, nothing to install. Serve the game and open it:

```sh
node serve.ts
```

Then open http://localhost:8080. Or run the entrypoint, which copies `game/` and
`screenshots/` to the output directory and writes `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of the game's own code (`?shot=start|play|end&seed=1`).
