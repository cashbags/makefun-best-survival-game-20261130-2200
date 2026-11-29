# EMBERHOLD — design notes

## The premise

A lantern-keeper alone in a thornwood. The fantasy is small and specific:
one person, one light, one camp, seven nights. Everything in the game
serves that image — the keeper carries a lantern everywhere, the camp is
built around a fire, the threats are creatures of the dark, and the win
is simply seeing another dawn. The name says what the game is: you hold
the embers, and the embers hold the night back.

## The world

The map is 64 by 40 tiles of 48 pixels, about 3072 by 1920. Four grounds
run west to east — Meadow, Pinewood, Stonefield, Lakeshore — each with its
own ground tint and its own resources, so the player must cross the map
instead of camping one spot. The east edge is a lake, and two seeded ponds
break up the middle. Water blocks movement for the player and the beasts
alike, which makes the ponds real obstacles rather than decoration.

Resource nodes are placed by a seeded generator: 26 pines, 16 boulders,
18 berry bushes, 16 flax tufts, each only on dry land inside a ground that
grows it. On top of that, the keeper's clearing near the spawn holds two
pines, one boulder, two bushes and one flax tuft. That cluster exists
because the first campfire is the game's first lesson, and a lesson that
demands a cross-map trek before the player has learned to gather is a
lesson that teaches nothing. The far grounds still hold the bulk of each
resource; the clearing only opens the game.

## The loop

Gather leads to crafting, crafting answers a danger, and the day-night
rhythm decides what is safe. The three currencies are time, hunger and
materials, and every choice spends one to save another: a spear costs the
wood and stone a wall would have used; a stew costs the berries a bandage
would have used; leaving the firelight to gather at dusk risks health
for materials.

- **Gathering.** Hold E beside a node for 1.1 seconds and take 2 of its
  resource. A node holds 5 or 6 and regrows every dawn. Gathering is the
  only way to get wood, stone, fiber and berries; meat comes only from
  beasts, which makes hunting the only route to the best food.
- **Hunger.** Full to empty in four minutes of play. Berries alone do not
  feed the keeper — they must be cooked into stew (3 berries, +40 hunger)
  or hunted meat roasted (2 meat, +55 hunger, +8 health). An empty belly
  drains 2 health a second, so hunger is a clock the player can hear
  ticking: the HUD warns "HUNGRY — eat!" under 25.
- **Health.** 100 points. A pup bites for 6, a hound for 12, the alpha
  for 22. Bandages (2 fiber, 1 berry) heal 30. Sleeping in a shelter at
  night skips to dawn and heals 25, once a night — the shelter is the
  game's answer to a bad night, priced at 8 wood and 4 fiber so it is a
  real decision, not a free reset.

## The day

One day is 90 seconds: 55 of daylight, 10 of dusk, 20 of night, 5 of
dawn. The numbers are tuned so a day feels like a day: long enough to
gather and build something, short enough that dusk always feels close.
The sun/moon dial in the HUD shows the day's progress at a glance.

- **Morning (time 25):** two ember pups scout the treeline, spawning
  450–750 pixels from the keeper. They are the day's threat and the
  cover shot's: visible, approaching, killable, but not yet the pack.
- **Dusk (time 60):** the night's pack spawns at dry edge tiles — 2 plus
  the day number, capped at 8. Pups on the first night, hounds joining
  from the second, the alpha from the third. The day's scouts melt away
  as the pack arrives, so the hunt is one night's pack, never an
  accumulation of every day that passed.
- **Dawn (time 85–90, then the day boundary):** the night's beasts flee
  for the treeline, and at the day boundary the nocturnal ones are gone
  for good, the nodes regrow, and about a third of dawns bring rain.

## The threat AI

Each beast kind has one job and one fear, and the player can read both
from the screen.

- **Ember pup** (20 hp, 122 px/s, 6 damage): fast, weak, afraid of
  firelight within 165 pixels of a lit fire. It circles the light and
  bites whatever strays out of it. One spear kills it.
- **Thorn hound** (42 hp, 142 px/s, 12 damage): faster than the keeper's
  walk is comfortable, keeps 105 pixels from a lit fire, spined so it
  reads as the middle threat. Two spears kill it.
- **Night alpha** (120 hp, 96 px/s, 22 damage): slow, heavy, afraid of
  nothing. It walks through the firelight to reach the keeper, which is
  why turtling by the fire stops working on the third night. Five spears
  kill it, or the keeper outruns it — 150 against 96 — until dawn.

Beasts steer toward the keeper and slide around water and walls; a beast
pinned by a pond slides sideways, then the other way, rather than
pressing into the obstacle forever. Traps trigger on the beast's tile: a
snare roots for 2 seconds and deals 12 (a pup survives it, wounded — the
snare holds, the keeper finishes), a spike trap deals 15 and has three
charges. Thrown spears fly at 900 pixels a second and arc over the low
walls. A felled beast drops its meat on the ground, and the keeper picks
it up by walking over it.

The fear rule is the game's spine: pups and hounds will not close with a
keeper standing in the light of a lit fire. The only way they reach you
is if you leave the light. That makes the fire a real place of safety
rather than a decoration, and it makes the alpha — which ignores light —
the answer to turtling.

## The craftables

Twelve, in craft-bar order, each with a cost the player can read before
choosing: campfire (5 wood, 3 stone), torch (2 wood, 1 fiber), wooden
wall (4 wood), stone wall (4 stone), snare trap (3 fiber, 1 wood), spike
trap (3 wood, 2 stone), berry stew (3 berry), roast meat (2 meat),
bandage (2 fiber, 1 berry), spear (3 wood, 2 stone), lantern (4 wood,
2 fiber, 1 stone), shelter (8 wood, 4 fiber). Structures are placed with
a mouse click within 230 pixels of the keeper; food and bandages are used
with F; the spear is thrown with a click. A structure can never be
charged twice: crafting covers food and tools only, placing covers
structures only.

## The screenshots

Four staged scenes, each played forward from a fresh world by an
autopilot that gathers, builds, eats and throws spears under the real
rules, so every frame is a real game state rather than a diorama.

- **1-cover:** day 1, late morning. The campfire, torch, snare and walls
  stand, the lantern is lit, and two scouts close in. The frame must
  show the keeper, the world, the HUD (health, hunger, inventory), a
  gathered resource, a built structure and a threat, all at once.
- **2-night:** night 1, deep in the dark. The firelight holds the pack
  at its edge; the HUD's sun/moon dial sits on the night side.
- **3-build:** day 2, midday. The camp is eight structures strong with
  the shelter up, and the pantry shows gathered stock.
- **4-dawn:** dawn of day 3. The full nine-structure camp in first
  light, the night's pack melting away, meat on the ground from the
  night's kills.

## Balance notes from testing

- The spear originally flew at 520 and the pup fear turned off within 80
  pixels of the keeper, which let hounds walk through the firelight and
  maul a keeper standing at the fire. Both were wrong: the spear now
  flies at 900 with a 40-pixel hit radius, and fear applies whenever a
  beast is inside a lit fire's radius, whatever the keeper's distance.
- Beasts used to spawn in the lake strip and behind ponds, where they
  pressed against the water forever. Spawns now land on dry edge tiles,
  and a pinned beast slides sideways, then the other way.
- The night's pack used to accumulate across days because dawn only made
  beasts walk away. Now dawn removes the nocturnal pack outright, and
  dusk removes the day's scouts, so each night is exactly one pack.
- The autopilot's spear top-up used to eat the campfire's stone: it
  crafted a spear at 2 stone, so the third stone for the fire never
  arrived. Spears are now topped up only after the campfire stands.
- The keeper's clearing exists because the first playtests spent the
  whole first minute walking to far nodes. The early game now builds a
  campfire, a torch and a wall inside the first minute, which is the pace
  the screenshots need.

## Determinism

One seed drives every roll: the world, the ponds, the nodes, the weather
and the spawns. The simulation steps at a fixed 1/30 second and reads no
wall clock, so the same seed and the same inputs replay to the same
state byte for byte. The staged screenshots are deterministic for the
same reason: the autopilot's decisions come only from the state.
