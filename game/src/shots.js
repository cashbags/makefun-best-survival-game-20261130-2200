// EMBERHOLD — screenshot scenes behind ?shot=cover|night|build|dawn.
// Each scene plays the real rules forward from a fresh world for a fixed
// number of steps, steered by a simple autopilot (gather what the build
// queue needs, build the camp in order, throw spears at what comes close,
// eat when hungry), so the frame is what a short game really looks like
// and the same seed always gives the same frame. Nothing here is a
// diorama: every structure on screen was paid for, every beast spawned
// by the dusk, every resource gathered by the same code the player uses.

import { CRAFTABLES, GATHER_RANGE, TILE } from './config.js';
import { canAfford, craft, placeStructure, STEP, stepWorld, throwSpear, useSelected } from './world.js';
import { SCREEN_PLAY } from './render.js';

const SHOT_SECONDS = { cover: 44, night: 74, build: 130, dawn: 258 };

// The camp, in the order the autopilot builds it. The snare sits late on
// purpose: an early snare kills the day scout before the cover shot can
// show a threat, and the lantern and shelter matter more at first.
const BUILD_QUEUE = ['campfire', 'torch', 'woodwall', 'woodwall', 'lantern', 'shelter', 'snare', 'stonewall', 'spiketrap'];

const NODE_RESOURCE = { pine: 'wood', boulder: 'stone', bush: 'berry', flax: 'fiber' };

function nearestNodeOf(state, resource) {
  let best = null;
  let bestD = Infinity;
  for (const n of state.nodes) {
    if (n.amount <= 0) continue;
    if (NODE_RESOURCE[n.kind] !== resource) continue;
    const d = Math.hypot(n.x - state.player.x, n.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

function nearestBeast(state) {
  let best = null;
  let bestD = Infinity;
  for (const b of state.beasts) {
    const d = Math.hypot(b.x - state.player.x, b.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

function moveToward(input, from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx > 12) input.right = true;
  if (dx < -12) input.left = true;
  if (dy > 12) input.down = true;
  if (dy < -12) input.up = true;
}

function freeTileNear(world, px, py) {
  const state = world.state;
  const baseTx = Math.floor(px / TILE);
  const baseTy = Math.floor(py / TILE);
  const offsets = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [0, 2]];
  for (const [ox, oy] of offsets) {
    const tx = baseTx + ox;
    const ty = baseTy + oy;
    if (tx < 1 || ty < 1 || tx >= 63 || ty >= 39) continue;
    if (state.water.has(`${tx},${ty}`)) continue;
    if (state.structures.some((s) => s.tx === tx && s.ty === ty)) continue;
    if (state.nodes.some((n) => n.tx === tx && n.ty === ty)) continue;
    return { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
  }
  return null;
}

function buildNextInQueue(world) {
  const state = world.state;
  const built = {};
  for (const s of state.structures) built[s.kind] = (built[s.kind] || 0) + 1;
  // The campfire comes first and waits for nothing: until it stands, no
  // cheaper item in the queue is even considered, because firelight is
  // what keeps the night's beasts at arm's length.
  const hasFire = (built.campfire || 0) > 0;
  // Build the first item on the list that can be afforded right now: an
  // expensive wall must never block a cheap snare behind it in the queue.
  for (const kind of BUILD_QUEUE) {
    if (!hasFire && kind !== 'campfire') continue;
    const want = BUILD_QUEUE.filter((k) => k === kind).length;
    if ((built[kind] || 0) >= want) continue;
    const index = CRAFTABLES.findIndex((c) => c.id === kind);
    const c = CRAFTABLES[index];
    const afford = Object.entries(c.cost).every(([res, n]) => (state.inventory[res] || 0) >= n);
    if (!afford) continue;
    const spot = freeTileNear(world, state.player.x, state.player.y);
    if (!spot) continue;
    return placeStructure(world, index, spot.x, spot.y);
  }
  return false;
}


function autopilot(world, input, clock) {
  const state = world.state;
  const player = state.player;
  input.up = false;
  input.down = false;
  input.left = false;
  input.right = false;
  input.gather = false;

  // Eat when hungry and food is on hand.
  if (player.hunger < 45 && (state.inventory.stew || 0) > 0) {
    state.selected = CRAFTABLES.findIndex((c) => c.id === 'stew');
    useSelected(world);
    return;
  }
  if (player.hunger < 30 && (state.inventory.roast || 0) > 0) {
    state.selected = CRAFTABLES.findIndex((c) => c.id === 'roast');
    useSelected(world);
    return;
  }
  if (player.hp < 45 && (state.inventory.bandage || 0) > 0) {
    state.selected = CRAFTABLES.findIndex((c) => c.id === 'bandage');
    useSelected(world);
    return;
  }
  // Cook what the pantry allows.
  if ((state.inventory.berry || 0) >= 3 && player.hunger < 65) {
    craft(state, CRAFTABLES.findIndex((c) => c.id === 'stew'));
  }
  const beast = nearestBeast(state);
  const beastDist = beast ? Math.hypot(beast.x - player.x, beast.y - player.y) : Infinity;
  const fire = state.structures.find((s) => s.kind === 'campfire');
  const fireDist = fire ? Math.hypot(fire.x - player.x, fire.y - player.y) : Infinity;
  const night = isNightState(state);
  // By day the keeper only throws in self-defence, so the scouts live
  // long enough to be seen; by night it hunts at full spear range.
  // By day the keeper only throws when it is actually hurt, so the scouts
  // live long enough to be seen; by night it hunts at full spear range.
  const throwRange = night ? 260 : 120;
  // A beast on top of the keeper: back away from it — but circle the fire,
  // never kite out of the light the hounds fear. The target is away from
  // the beast and toward the fire at once.
  if (beast && beastDist < 85) {
    if (fire) {
      moveToward(input, player, {
        x: player.x + (player.x - beast.x) + (fire.x - player.x),
        y: player.y + (player.y - beast.y) + (fire.y - player.y),
      });
    } else {
      moveToward(input, beast, player);
    }
    if ((state.inventory.spear || 0) > 0 && beastDist < throwRange && (night || player.hp < 60) && clock.lastThrow + 0.5 < state.timePlayed) {
      clock.lastThrow = state.timePlayed;
      throwSpear(world, beast.x, beast.y);
    }
    return;
  }
  // At night the keeper holds the firelight: gather nothing, throw spears.
  // It stands well inside the fire's fear radius, where pups and hounds
  // cannot close with it.
  if (night) {
    if (fire && fireDist > 80) {
      moveToward(input, player, fire);
      return;
    }
    // Keep a spear in hand whenever the pantry allows it.
    const si = CRAFTABLES.findIndex((c) => c.id === 'spear');
    if ((state.inventory.spear || 0) === 0 && canAfford(state, CRAFTABLES[si])) craft(state, si);
    if (beast && beastDist < 280) {
      if ((state.inventory.spear || 0) === 0) {
        craft(state, CRAFTABLES.findIndex((c) => c.id === 'spear'));
      } else if (beastDist < 260 && clock.lastThrow + 0.5 < state.timePlayed) {
        clock.lastThrow = state.timePlayed;
        throwSpear(world, beast.x, beast.y);
      }
    }
    return;
  }
  // A beast close by in daylight gets a spear only when the keeper is
  // hurt, if one is on hand; else make one for the night — but only once
  // the campfire stands, so the spear never eats the fire's stone.
  if (beast && beastDist < 280) {
    if ((state.inventory.spear || 0) > 0 && beastDist < 120 && player.hp < 60 && clock.lastThrow + 0.5 < state.timePlayed) {
      clock.lastThrow = state.timePlayed;
      throwSpear(world, beast.x, beast.y);
    } else if ((state.inventory.spear || 0) === 0 && fire) {
      craft(state, CRAFTABLES.findIndex((c) => c.id === 'spear'));
    }
  }
  // Meat on the ground is food: walk over a drop and take it before
  // anything else, while the day is still safe.
  const drop = state.drops.find((d) => Math.hypot(d.x - player.x, d.y - player.y) < 320);
  if (drop) {
    moveToward(input, player, drop);
    return;
  }
  // Build the camp before anything else, whenever it can be afforded.
  if (buildNextInQueue(world)) return;

  // Then keep two spears ready — but only once the campfire stands. Before
  // the fire, every stone belongs to the campfire: a spear top-up that eats
  // the second stone means the third never arrives and the fire never burns.
  if (fire && (state.inventory.spear || 0) < 2) {
    const si = CRAFTABLES.findIndex((c) => c.id === 'spear');
    if (canAfford(state, CRAFTABLES[si])) {
      craft(state, si);
    } else if ((state.inventory.spear || 0) === 0) {
      const res = (state.inventory.stone || 0) < 2 ? 'stone' : (state.inventory.wood || 0) < 3 ? 'wood' : null;
      if (res) {
        const node = nearestNodeOf(state, res);
        if (node) {
          const d = Math.hypot(node.x - player.x, node.y - player.y);
          if (d < GATHER_RANGE - 6) input.gather = true;
          else moveToward(input, player, node);
          return;
        }
      }
    }
  }

  // Gather what the queue still needs, in the order the queue consumes
  // them: until the campfire stands, nothing matters but its wood and
  // stone; after that, the fiber the traps and the shelter eat, then
  // berries for the pot, then stone, then top-ups.
  const need = [];
  const hasFire = state.structures.some((s) => s.kind === 'campfire');
  if (!hasFire) {
    if ((state.inventory.wood || 0) < 5) need.push('wood');
    if ((state.inventory.stone || 0) < 3) need.push('stone');
  } else {
    // Food first: a keeper who cannot eat cannot survive the third night,
    // whatever the camp looks like. Then timber, fiber and stone.
    if ((state.inventory.berry || 0) < 8) need.push('berry');
    if ((state.inventory.wood || 0) < 12) need.push('wood');
    if ((state.inventory.fiber || 0) < 10) need.push('fiber');
    if ((state.inventory.stone || 0) < 10) need.push('stone');
    if ((state.inventory.wood || 0) < 24) need.push('wood');
    if ((state.inventory.stone || 0) < 14) need.push('stone');
    if ((state.inventory.fiber || 0) < 12) need.push('fiber');
  }
  for (const resource of need) {
    const node = nearestNodeOf(state, resource);
    if (!node) continue;
    const d = Math.hypot(node.x - player.x, node.y - player.y);
    if (d < GATHER_RANGE - 6) {
      input.gather = true;
      return;
    }
    moveToward(input, player, node);
    return;
  }
  // Nothing needed: drift toward the campfire and wait out the night.
  if (fire) moveToward(input, player, fire);
}
function isNightState(state) {
  const t = state.time;
  return t >= 60 && t < 85;
}

export function stageShot(name, world) {
  const seconds = SHOT_SECONDS[name] ?? SHOT_SECONDS.cover;
  const input = { up: false, down: false, left: false, right: false, gather: false };
  const clock = { lastThrow: -10 };
  for (let i = 0; i < seconds / STEP; i += 1) {
    autopilot(world, input, clock);
    stepWorld(world, input, STEP);
    if (world.state.status !== 'playing') break;
  }
  return { screen: SCREEN_PLAY };
}
