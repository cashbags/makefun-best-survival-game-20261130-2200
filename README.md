[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/cashbags/makefun-best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/cashbags/makefun-best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# EMBERHOLD — survive 7 nights in the Thornwood: 12 craftables, 3 beast kinds, 4 gathering grounds

You are Wren, last lantern-keeper of the Ember Isle. Gather by day. Build
by dusk. When the dark comes, the ember pups, the thorn hounds and the
night alpha come with it. Survive seven nights and see the dawn of the
eighth day.

A complete survival game that plays offline in a desktop browser, from its
own static files — no network, no library, plain canvas 2D, all art drawn
in code and all sound synthesized with WebAudio.

[Play the competition entry on make.fun](https://make.fun/bounty/best-survival-game-20261130-2200)

## The loop

- **Gather.** Four grounds grow four resources: pines give wood, boulders
  give stone, berry bushes give berries, flax gives fiber. Hold E beside
  a node. Nodes regrow every dawn. The keeper's clearing near the spawn
  holds a little of everything, so the first campfire never demands a
  cross-map trek.
- **Build.** Twelve craftables (keys 1–9, 0, -, =), placed with a mouse
  click: campfire, torch, wooden wall, stone wall, snare trap, spike trap,
  berry stew, roast meat, bandage, spear, lantern, shelter. Firelight
  holds the pups and hounds back; walls hold them off the camp; snares
  root them and spikes bite them; a shelter lets you sleep a night away
  and heal.
- **Survive.** Hunger drains over about four minutes; an empty belly eats
  health. Beasts fell drop meat — pick it up, roast it, eat it. Two ember
  pups scout the treeline each morning. At dusk the night's pack arrives:
  pups at first, hounds from the second night, and the night alpha from
  the third — it fears no fire. At dawn the night's beasts melt away and
  the next day begins.
- **Win or fall.** Reach the dawn of day 8 and the lanterns burn on. Fall
  to the beasts or to hunger and the thornwood keeps you.

## Controls

| Action | Key |
|---|---|
| Walk | WASD / arrow keys |
| Gather (hold) | E |
| Choose what to craft | 1–9, 0, -, = |
| Place a structure / throw a spear | Left click |
| Eat, heal, or sleep in a shelter | F |
| Mute | M |
| Restart after the end | R |

## The world

- **64 × 40 tiles, four grounds:** Meadow, Pinewood, Stonefield and
  Lakeshore, each with its own tint and its own resources, plus a lake
  along the east edge and two seeded ponds.
- **Day and night:** a 90-second day — 55 seconds of daylight, a dusk,
  a night, a dawn. The sun/moon dial in the HUD shows where the day
  stands, and the dark is a real darkness layer with warm light punched
  out around every fire, torch and lantern.
- **Weather:** ember motes drift by day, fireflies by night, and about a
  third of dawns bring rain.
- **Threats you can tell apart:** ember pups (small, orange, fast, afraid
  of fire), thorn hounds (purple, spined, keep a little distance from
  fire), the night alpha (big, dark, glowing eyes, afraid of nothing).
  Off-screen threats get a red arrow at the screen's edge, so the camera
  shows the danger before it arrives.

## Files

- `game/` — the playable game as static files: `index.html` plus
  `src/config.js` (every tunable number), `src/random.js` (seeded RNG),
  `src/world.js` (generation, the survival loop, beast AI),
  `src/input.js` (keyboard and mouse), `src/audio.js` (synthesized
  sound), `src/render.js` (canvas drawing and the HUD),
  `src/shots.js` (the staged screenshot scenes) and `src/main.js`
  (boot and the game loop).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the kit's library.
- `screenshots/` — four real Chromium captures of the game's own code:
  the day camp with a scout approaching, the night pack at the firelight,
  the camp being built, and the dawn of the third day.
- `DESIGN.md` — the design: the world, the loop, the balance numbers
  and the threat AI, in full.

## Play it locally

```sh
node serve.mjs
# open http://localhost:8080
```

## Determinism

Every roll in the game comes from one seeded generator, the simulation
runs on a fixed 1/30 s step, and no wall clock enters it anywhere — the
same seed always replays to the same state, and `main.ts` run twice
writes byte-identical output.

## Referral

Built on [make.fun](https://make.fun/r/qrg7fvky) — join with the code
`qrg7fvky`.
