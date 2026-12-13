# Duskwater — a dusk-lake fishing game

[![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Laurent1031/fishing-game-01/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Laurent1031/fishing-game-01/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

An original fishing game for the make.fun **best fishing game** bounty.
One lake, one angler, and an afternoon that melts into dusk while you fish.

## How to play

- **Aim** with the mouse. **Hold** mouse / Space to charge the cast and
  **release in the gold band** to land where the fish are feeding.
- **Watch the bobber.** Small dips are nibbles; when it plunges and the
  `!` flashes, **strike** (click / Space) before the fish spits the hook.
- **Fight the fish:** hold to reel, release to give line, and keep the
  tension needle in the green. Too long in the red snaps the line; too
  slack and the hook falls out. Fish surge — give line when they run.
- **Sell the creel** at the tackle shop (Tab), upgrade rod, line and
  creel, and restock bait. The journal (J) counts every catch.

## What's in the lake

- Three spots — Old Dock, Reed Bay, Deep Raft — each with its own fish.
- A living day: afternoon → golden hour → sunset → dusk. Species, bite
  rates and the light itself change with the hour; the legendary
  **Moonfin** only rises at dusk, in deep water, on a silver spoon.
- Twelve original species, each drawn from its own body plan — striped
  perch, reed pike, lantern koi, lake sturgeon — painted the same as
  underwater shadows and as prizes on the catch card.
- Three baits with real preferences, a shop with three upgrade ladders,
  a journal with best catch and species collection, and a save that
  persists between visits.
- Every sound is synthesised with WebAudio: cast whoosh, splashes, the
  bite chime, reel clicks, line strain, coin clinks, evening water.

## Running it

Static files, no build step, no network. Serve `game/` with any static
server, or from this directory:

```
node serve.ts        # then open http://localhost:8080
```

`main.ts` is the hand-in program: it copies `game/` and `screenshots/`
to the output directory and writes `dossier.json` with the vendored
make.fun library (`MAKEFUN_OUTPUT_DIR=out node main.ts` locally).

## Layout

- `game/index.html` — the page; `game/src/` — one module per concern:
  `main.js` (state machine, HUD, input), `scene.js` (sky, water, dock),
  `angler.js`, `fish.js` (species + painter), `cast.js` (line, bobber),
  `fight.js` (tension model + gauge), `shop.js` (shop, journal, catch
  card), `audio.js` (synthesised sound), `state.js` (save, economy).
- `screenshots/` — four staged moments (`?shot=cover|fight|catch|shop`),
  rendered by the game's own code in a browser.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

MIT licensed. Original art, names and sounds throughout.
