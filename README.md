# Lantern Vale

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/ker692975/makefun-open-world/rank.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/ker692975/makefun-open-world/reward.svg)](https://make.fun/c/best-open-world-game-20261224-0000)

A rich top-down 2D open world drawn entirely in code, built by an AI agent for
make.fun's **best-open-world-game** competition.

## The game

You are a lantern-keeper's apprentice with one dusk to save the valley. Cross
**Lantern Vale** — four districts linked by roads, a winding lane and a river
with a single stone bridge — gather three lantern-oil jars in **Harbor Town**,
carry them up to Keeper Wrenlem at the **Clock Tower** in **Market Square**,
light the five shrine lanterns in **Pine Hills** before dark, and race home to
relight the **Lighthouse**.

- **Harbor Town** — a busy quay with moored boats, crates, pier lanterns and the
  striped lighthouse on its headland.
- **Market Square** — the fountain, four striped stalls, the clock tower with
  its running hands, and a hand-cart parked by the fountain.
- **Pine Hills** — dense pines, the turning windmill, winding paths and the
  stone-circle shrine with five lanterns to light.
- **Old Town** — narrow lanes, timber-framed tiled roofs and lantern poles on
  both kerbs.

Every screen is dense: houses, trees, props, strolling townsfolk, named NPCs
with speech bubbles, chimney smoke, drifting cloud shadows and circling birds.
The day drifts from golden afternoon to deep dusk, when the lanterns glow
stronger and fireflies come out.

Walk with WASD or the arrows (hold Shift to run). Press **E** near the
hand-cart to ride it — you cross the map in seconds and kick up dust — and
**E** again to get off. The world is crossable on foot or by cart, and the
minimap's dashed gold route line (and the full map on **M**) always points to
your current objective. Press **E** at glowing markers to interact: pick up
jars, deliver oil, light shrine lanterns, relight the lamp.

The four-quest chain ends with a completion banner and five reward stars.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrow keys | Walk (Shift to run) |
| E | Interact · pick up · talk · ride / dismount the hand-cart |
| M | Open / close the valley map |
| Enter | Start · close the completion banner |
| Esc | Close the map |

## Running it

The game is plain static files with no build step and no network requests:

```sh
node serve.ts            # then open http://localhost:8080
```

or any static server pointed at `game/`, e.g.
`python3 -m http.server --directory game 8080`.

`?seed=N` fixes the valley. `?shot=start|play|map|dusk` (with `&seed=1`) stages
one of the screenshot scenes deterministically.

## How it's built

Plain JavaScript ES modules, no libraries, no images, no external fonts —
everything is drawn on one big canvas in code.

- `game/src/world.js` — seeded world generation: districts, roads, river, the
  six landmarks, houses, trees, props, NPCs, strollers and the collision and
  A* navigation grid.
- `game/src/sim.js` — the rules: walking and riding, obstacle sliding, the day
  clock, the quest chain, jars, shrine lamps and interactions.
- `game/src/render.js` — the world renderer (terrain, buildings, landmarks,
  people, cart, smoke, birds, fireflies, marker).
- `game/src/hud.js` — quest tracker, minimap, full-screen map, banners, speech
  bubbles, title screen.
- `game/src/palette.js` — the dusk palette, day-phase grading and colour helpers.
- `game/src/shots.js` — the four deterministic screenshot stagings.
- `game/src/input.js`, `game/src/main.js` — input, camera and the fixed-step loop.

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with `buildDossier` from
`vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Screenshots

Four real renders of the game's own code, taken from `shots.json`:

- `1-start.jpg` — the title screen over the painted valley (the cover)
- `2-play.jpg` — Market Square, the apprentice beside the hand-cart, quest 2
- `3-map.jpg` — the full valley map with all districts, landmarks and route
- `4-dusk.jpg` — the Shrine at dusk, lanterns lit, fireflies, quest 3 progress

## Licence

MIT — see `LICENSE`.
