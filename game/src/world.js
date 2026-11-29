// EMBERHOLD — the world: generation, the survival loop and the threat.
// Everything the game simulates lives here and nowhere else: the clock and
// the day/night rhythm, hunger and health, gathering, the twelve
// craftables, beast AI, traps, spears and the win/lose conditions. The
// renderer only draws this state; the input layer only fills an input
// object. The simulation is deterministic: one seed, one fixed step, no
// wall clock, so the same inputs always replay to the same state.

import {
  BEASTS, beastsForNight, BUILD_RANGE, CRAFTABLES, DAY_END, DAY_LENGTH,
  DAYS_TO_WIN, DUSK_END, GATHER_RANGE, GATHER_SECONDS, GROUNDS,
  HUNGER_DRAIN, NIGHT_END, NODE_COUNTS, NODES, PLAYER_MAX_HP,
  PLAYER_MAX_HUNGER, PLAYER_RADIUS, PLAYER_SPEED, SNARE_DAMAGE,
  SNARE_ROOT_SECONDS, SPEAR_DAMAGE, SPEAR_SPEED, SPIKE_DAMAGE,
  STARVING_HP_DRAIN, STRUCTURES, TILE, WORLD_H, WORLD_PX_H, WORLD_PX_W,
  WORLD_W,
} from './config.js';
import { makeRng } from './random.js';

export const STEP = 1 / 30;

function groundIndexAt(tx) {
  for (let i = 0; i < GROUNDS.length; i += 1) {
    if (tx >= GROUNDS[i].x0 && tx < GROUNDS[i].x1) return i;
  }
  return 0;
}

function tileKey(tx, ty) {
  return `${tx},${ty}`;
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  // Water: the eastern strip is the lake, plus two seeded ponds.
  const water = new Set();
  for (let ty = 0; ty < WORLD_H; ty += 1) {
    for (let tx = 60; tx < WORLD_W; tx += 1) water.add(tileKey(tx, ty));
  }
  const ponds = [];
  for (let i = 0; i < 2; i += 1) {
    const cx = rng.int(6, 54);
    const cy = rng.int(6, 34);
    const r = rng.range(2, 3.5);
    ponds.push({ cx, cy, r });
    for (let ty = 0; ty < WORLD_H; ty += 1) {
      for (let tx = 0; tx < WORLD_W; tx += 1) {
        const dx = tx - cx;
        const dy = ty - cy;
        if (dx * dx + dy * dy < r * r) water.add(tileKey(tx, ty));
      }
    }
  }
  // Resource nodes, placed on dry land inside their home ground.
  const nodes = [];
  const nodeSpots = { pine: [], boulder: [], bush: [], flax: [] };
  const groundNodes = {
    meadow: ['bush', 'flax', 'bush', 'flax'],
    pinewood: ['pine', 'pine', 'flax', 'pine'],
    stonefield: ['boulder', 'pine', 'boulder', 'flax'],
    lakeshore: ['bush', 'flax', 'bush', 'pine'],
  };
  for (const [kind, count] of Object.entries(NODE_COUNTS)) {
    for (let i = 0; i < count; i += 1) {
      let tx = 0;
      let ty = 0;
      let ok = false;
      for (let tries = 0; tries < 40 && !ok; tries += 1) {
        tx = rng.int(2, WORLD_W - 3);
        ty = rng.int(2, WORLD_H - 3);
        if (water.has(tileKey(tx, ty))) continue;
        const ground = GROUNDS[groundIndexAt(tx)].key;
        if (!groundNodes[ground].includes(kind)) continue;
        if (nodes.some((n) => Math.abs(n.tx - tx) < 2 && Math.abs(n.ty - ty) < 2)) continue;
        ok = true;
      }
      if (!ok) continue;
      const node = { kind, tx, ty, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, amount: NODES[kind].amount };
      nodes.push(node);
      nodeSpots[kind].push(node);
    }
  }
  // The keeper's clearing: a small cluster of every resource near the
  // spawn, so the first campfire does not demand a cross-map trek before
  // the player has even learned to gather. The far grounds still hold
  // the bulk of each resource; the clearing only opens the game.
  const clearing = [
    ['pine', 6, 18], ['pine', 10, 22], ['boulder', 12, 18],
    ['bush', 6, 22], ['bush', 11, 17], ['flax', 9, 23],
  ];
  for (const [kind, tx, ty] of clearing) {
    if (water.has(tileKey(tx, ty))) continue;
    if (nodes.some((n) => n.tx === tx && n.ty === ty)) continue;
    nodes.push({ kind, tx, ty, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, amount: NODES[kind].amount });
  }
  // Ember motes and fireflies: seeded decoration, placed once.
  const motes = [];
  for (let i = 0; i < 90; i += 1) {
    motes.push({ x: rng.range(0, WORLD_PX_W), y: rng.range(0, WORLD_PX_H), s: rng.range(0.3, 1), p: rng.range(0, Math.PI * 2) });
  }
  const state = {
    seed,
    day: 1,
    time: 8,
    timePlayed: 0,
    player: { x: 8 * TILE, y: 20 * TILE, hp: PLAYER_MAX_HP, hunger: 82, facing: 1, moving: false, gatherProgress: 0, gatherKind: null, hurtFlash: 0 },
    inventory: { wood: 0, stone: 0, fiber: 0, berry: 5, meat: 0, spear: 0, stew: 0, roast: 0, bandage: 0 },
    nodes,
    nodeSpots,
    structures: [],
    beasts: [],
    projectiles: [],
    drops: [],
    water,
    ponds,
    motes,
    stats: { gathered: 0, built: 0, felled: 0, crafted: 0, eaten: 0 },
    status: 'playing',
    messages: [],
    selected: 0,
    spawnedTonight: false,
    scoutSpawned: false,
    sleptTonight: false,
    rain: false,
  };
  return { state, rng };
}

export function daylight(state) {
  const t = state.time;
  if (t < DAY_END) return 1;
  if (t < DUSK_END) return 1 - ((t - DAY_END) / (DUSK_END - DAY_END)) * 0.85;
  if (t < NIGHT_END) return 0.15;
  return 0.15 + ((t - NIGHT_END) / (DAY_LENGTH - NIGHT_END)) * 0.85;
}

export function isNight(state) {
  return daylight(state) < 0.5;
}

export function isWater(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return true;
  return world.state.water.has(tileKey(tx, ty));
}

export function structureAt(world, tx, ty) {
  return world.state.structures.find((s) => s.tx === tx && s.ty === ty) || null;
}

function isWallKind(kind) {
  return kind === 'woodwall' || kind === 'stonewall';
}

export function blockedAt(world, tx, ty) {
  if (isWater(world, tx, ty)) return true;
  const s = structureAt(world, tx, ty);
  return s !== null && isWallKind(s.kind);
}

function circleHitsBlocked(world, x, y, radius) {
  const x0 = Math.floor((x - radius) / TILE);
  const x1 = Math.floor((x + radius) / TILE);
  const y0 = Math.floor((y - radius) / TILE);
  const y1 = Math.floor((y + radius) / TILE);
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      if (!blockedAt(world, tx, ty)) continue;
      const cx = Math.max(tx * TILE, Math.min(x, (tx + 1) * TILE));
      const cy = Math.max(ty * TILE, Math.min(y, (ty + 1) * TILE));
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy < radius * radius) return true;
    }
  }
  return false;
}

function moveCircle(world, entity, dx, dy, radius) {
  const nx = entity.x + dx;
  if (!circleHitsBlocked(world, nx, entity.y, radius)) entity.x = nx;
  const ny = entity.y + dy;
  if (!circleHitsBlocked(world, entity.x, ny, radius)) entity.y = ny;
  entity.x = Math.max(radius, Math.min(WORLD_PX_W - radius, entity.x));
  entity.y = Math.max(radius, Math.min(WORLD_PX_H - radius, entity.y));
}

export function lightSources(state) {
  const lights = [{ x: state.player.x, y: state.player.y, r: 95, warm: true }];
  for (const s of state.structures) {
    const def = STRUCTURES[s.kind];
    if (def.light > 0) lights.push({ x: s.x, y: s.y, r: def.light, warm: true });
  }
  return lights;
}

export function toast(state, text) {
  // A repeated message refreshes its timer instead of stacking: five
  // "Crafted Berry stew" toasts in a row bury the screen.
  const last = state.messages[state.messages.length - 1];
  if (last && last.text === text) {
    last.until = state.timePlayed + 4;
    return;
  }
  state.messages.push({ text, until: state.timePlayed + 4 });
  if (state.messages.length > 4) state.messages.shift();
}

export function canAfford(state, craftable) {
  return Object.entries(craftable.cost).every(([res, n]) => (state.inventory[res] || 0) >= n);
}

export function craft(state, index) {
  const c = CRAFTABLES[index];
  // Structures are never crafted: they are placed on a tile with a click,
  // which charges their cost once. Crafting here covers food and tools only,
  // so a structure can never be charged twice for one build.
  if (!c || c.kind === 'structure' || !canAfford(state, c)) return false;
  for (const [res, n] of Object.entries(c.cost)) state.inventory[res] -= n;
  state.stats.crafted += 1;
  if (c.kind === 'food' || c.kind === 'tool') {
    const key = c.id === 'spear' ? 'spear' : c.id;
    state.inventory[key] = (state.inventory[key] || 0) + 1;
    toast(state, `Crafted ${c.name} — press F to use it`);
  }
  return true;
}

export function placeStructure(world, index, worldX, worldY) {
  const state = world.state;
  const c = CRAFTABLES[index];
  if (!c || c.kind !== 'structure') return false;
  const tx = Math.floor(worldX / TILE);
  const ty = Math.floor(worldY / TILE);
  const dx = worldX - state.player.x;
  const dy = worldY - state.player.y;
  if (dx * dx + dy * dy > BUILD_RANGE * BUILD_RANGE) {
    toast(state, 'Too far to build there');
    return false;
  }
  if (isWater(world, tx, ty) || structureAt(world, tx, ty)) {
    toast(state, 'Nothing fits on that tile');
    return false;
  }
  if (!canAfford(state, c)) {
    toast(state, `Need ${Object.entries(c.cost).map(([r, n]) => `${n} ${r}`).join(', ')}`);
    return false;
  }
  for (const [res, n] of Object.entries(c.cost)) state.inventory[res] -= n;
  const def = STRUCTURES[c.id];
  state.structures.push({
    kind: c.id, tx, ty, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE,
    hp: def.hp, charges: def.charges || 0,
  });
  state.stats.built += 1;
  toast(state, `Built ${c.name}`);
  return true;
}

export function throwSpear(world, worldX, worldY) {
  const state = world.state;
  if ((state.inventory.spear || 0) <= 0) {
    toast(state, 'No spear — craft one (key 0)');
    return false;
  }
  const dx = worldX - state.player.x;
  const dy = worldY - state.player.y;
  const len = Math.hypot(dx, dy) || 1;
  state.inventory.spear -= 1;
  state.projectiles.push({
    x: state.player.x, y: state.player.y,
    vx: (dx / len) * SPEAR_SPEED, vy: (dy / len) * SPEAR_SPEED, life: 1.4,
  });
  return true;
}

export function useSelected(world) {
  const state = world.state;
  const c = CRAFTABLES[state.selected];
  if (!c) return false;
  // Sleeping in a shelter only works at night, and only once a night.
  if (c.id === 'shelter' || c.kind === 'structure') {
    const near = state.structures.find((s) => s.kind === 'shelter' && Math.hypot(s.x - state.player.x, s.y - state.player.y) < 90);
    if (near && isNight(state) && !state.sleptTonight) {
      state.sleptTonight = true;
      state.time = NIGHT_END + 0.5;
      state.player.hp = Math.min(PLAYER_MAX_HP, state.player.hp + 25);
      toast(state, 'You sleep till dawn — +25 health');
      return true;
    }
  }
  if (c.kind !== 'food') return false;
  const key = c.id;
  if ((state.inventory[key] || 0) <= 0) {
    toast(state, `No ${c.name} — craft one first`);
    return false;
  }
  state.inventory[key] -= 1;
  state.player.hunger = Math.min(PLAYER_MAX_HUNGER, state.player.hunger + (c.hunger || 0));
  state.player.hp = Math.min(PLAYER_MAX_HP, state.player.hp + (c.heal || 0));
  state.stats.eaten += 1;
  toast(state, `Ate ${c.name} (+${c.hunger || 0} hunger${c.heal ? `, +${c.heal} health` : ''})`);
  return true;
}

function nearestNode(state, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const n of state.nodes) {
    if (n.amount <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

function nearestBeast(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const b of state.beasts) {
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

function dryEdgeSpawn(world) {
  // Spawn on a dry tile at the map's edge: a beast dropped in the lake
  // can never reach the player, so the water is walked inward from.
  for (let tries = 0; tries < 24; tries += 1) {
    const edge = world.rng.int(0, 3);
    let tx = 0;
    let ty = 0;
    if (edge === 0) { tx = world.rng.int(2, WORLD_W - 3); ty = 2; }
    if (edge === 1) { tx = world.rng.int(2, WORLD_W - 3); ty = WORLD_H - 3; }
    if (edge === 2) { tx = 2; ty = world.rng.int(2, WORLD_H - 3); }
    if (edge === 3) { tx = WORLD_W - 3; ty = world.rng.int(2, WORLD_H - 3); }
    if (!isWater(world, tx, ty)) return { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
  }
  return { x: 2 * TILE, y: 2 * TILE };
}

function scoutSpawnNear(world) {
  // A scout appears at the treeline near the keeper — close enough to be
  // a threat within seconds, not a dot on the far edge of the map.
  const state = world.state;
  for (let tries = 0; tries < 24; tries += 1) {
    const ang = world.rng.range(0, Math.PI * 2);
    const d = world.rng.range(450, 750);
    const x = state.player.x + Math.cos(ang) * d;
    const y = state.player.y + Math.sin(ang) * d;
    const tx = Math.floor(x / TILE);
    const ty = Math.floor(y / TILE);
    if (!isWater(world, tx, ty)) return { x, y };
  }
  return dryEdgeSpawn(world);
}

function spawnNightBeasts(world) {
  const state = world.state;
  // The day's scouts melt away as the night beasts arrive: the hunt is
  // one night's pack, never an accumulation of every day that passed.
  state.beasts = state.beasts.filter((b) => b.nocturnal);
  const kinds = beastsForNight(state.day);
  for (const kind of kinds) {
    const at = dryEdgeSpawn(world);
    const def = BEASTS[kind];
    state.beasts.push({
      kind, x: at.x, y: at.y, hp: def.hp, root: 0, attackCd: 0,
      wander: world.rng.range(0, Math.PI * 2), flee: false, nocturnal: true,
    });
  }
  state.spawnedTonight = true;
  toast(state, `Night ${state.day} — something moves in the thornwood…`);
}

function damageBeast(world, beast, amount) {
  beast.hp -= amount;
  if (beast.hp > 0) return;
  const state = world.state;
  const def = BEASTS[beast.kind];
  state.stats.felled += 1;
  for (let i = 0; i < def.meat; i += 1) {
    state.drops.push({
      kind: 'meat', x: beast.x + world.rng.range(-24, 24), y: beast.y + world.rng.range(-24, 24), amount: 1,
    });
  }
  toast(state, `${def.name} down — meat dropped`);
}

function stepBeasts(world, dt) {
  const state = world.state;
  const player = state.player;
  for (const beast of state.beasts) {
    const def = BEASTS[beast.kind];
    if (beast.attackCd > 0) beast.attackCd -= dt;
    if (beast.root > 0) {
      beast.root -= dt;
      continue;
    }
    const dx = player.x - beast.x;
    const dy = player.y - beast.y;
    const dist = Math.hypot(dx, dy) || 1;
    let mx = dx / dist;
    let my = dy / dist;
    // Firelight fear: pups and hounds shy away from a lit fire and will
    // not close with a keeper standing in its light — the only way they
    // reach you is if you leave the light. The alpha fears nothing.
    if (def.lightFear > 0) {
      for (const s of state.structures) {
        const sdef = STRUCTURES[s.kind];
        if (sdef.light <= 0) continue;
        const ld = Math.hypot(beast.x - s.x, beast.y - s.y);
        if (ld < def.lightFear) {
          mx = (beast.x - s.x) / (ld || 1);
          my = (beast.y - s.y) / (ld || 1);
          break;
        }
      }
    }
    // Dawn sends the night's beasts fleeing for the treeline. The day
    // scout is diurnal: it hunts in daylight and never flees from the sun.
    if (beast.flee || (beast.nocturnal && daylight(state) > 0.6)) {
      beast.flee = true;
      const ex = beast.x < WORLD_PX_W / 2 ? -1 : 1;
      mx = ex;
      my = 0;
    }
    const bx = beast.x;
    const by = beast.y;
    moveCircle(world, beast, mx * def.speed * dt, my * def.speed * dt, 15);
    // Pinned by water or a wall: slide sideways instead of pressing into
    // the obstacle forever, so a beast walks around a pond to reach you.
    // Try one side, then the other — a pond's corner blocks a single side.
    if (Math.hypot(beast.x - bx, beast.y - by) < 0.1) {
      moveCircle(world, beast, -my * def.speed * dt, mx * def.speed * dt, 15);
    }
    if (Math.hypot(beast.x - bx, beast.y - by) < 0.1) {
      moveCircle(world, beast, my * def.speed * dt, -mx * def.speed * dt, 15);
    }
    if (dist < def.attackRange && beast.attackCd <= 0 && !beast.flee) {
      beast.attackCd = def.attackCooldown;
      player.hp -= def.damage;
      player.hurtFlash = 0.35;
      const kx = (dx / dist) * 26;
      const ky = (dy / dist) * 26;
      moveCircle(world, player, kx, ky, PLAYER_RADIUS);
      toast(state, `${def.name} bites for ${def.damage}!`);
    }
    // Traps on the beast's tile trigger.
    const tx = Math.floor(beast.x / TILE);
    const ty = Math.floor(beast.y / TILE);
    const s = structureAt(world, tx, ty);
    if (s && s.kind === 'snare') {
      damageBeast(world, beast, SNARE_DAMAGE);
      beast.root = SNARE_ROOT_SECONDS;
      state.structures.splice(state.structures.indexOf(s), 1);
      toast(state, 'Snare snaps shut!');
    } else if (s && s.kind === 'spiketrap' && s.charges > 0) {
      s.charges -= 1;
      damageBeast(world, beast, SPIKE_DAMAGE);
      if (s.charges <= 0) state.structures.splice(state.structures.indexOf(s), 1);
      toast(state, 'Spikes bite!');
    }
  }
  // Beast separation so they do not stack on one tile.
  for (let i = 0; i < state.beasts.length; i += 1) {
    for (let j = i + 1; j < state.beasts.length; j += 1) {
      const a = state.beasts[i];
      const b = state.beasts[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 34) {
        const push = (34 - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
  state.beasts = state.beasts.filter((b) => b.hp > 0 && b.x > -80 && b.x < WORLD_PX_W + 80 && b.y > -80 && b.y < WORLD_PX_H + 80);
}

export function stepWorld(world, input, dt) {
  const state = world.state;
  if (state.status !== 'playing') return;
  state.timePlayed += dt;
  const prevTime = state.time;
  state.time += dt;
  if (state.time >= DAY_LENGTH) {
    state.time -= DAY_LENGTH;
    state.day += 1;
    state.spawnedTonight = false;
    state.scoutSpawned = false;
    state.sleptTonight = false;
    // Dawn regrows every depleted node, and the rain clears. The night's
    // beasts melt back into the thornwood at first light: a new day starts
    // clean, and the night's hunt never accumulates across days.
    for (const n of state.nodes) n.amount = NODES[n.kind].amount;
    state.beasts = state.beasts.filter((b) => !b.nocturnal);
    state.rain = world.rng.next() < 0.35;
    if (state.day > DAYS_TO_WIN) {
      state.status = 'won';
      return;
    }
    toast(state, `Day ${state.day} — the thornwood wakes`);
  }
  // Dusk brings the night's beasts, once per night.
  if (!state.spawnedTonight && prevTime < DAY_END + 5 && state.time >= DAY_END + 5) spawnNightBeasts(world);
  // Two ember pups scout the treeline each morning, so the day is never
  // entirely safe — and so the daylight hours already hold a threat.
  if (!state.scoutSpawned && prevTime < 25 && state.time >= 25) {
    state.scoutSpawned = true;
    for (let i = 0; i < 2; i += 1) {
      const at = scoutSpawnNear(world);
      state.beasts.push({ kind: 'pup', x: at.x, y: at.y, hp: BEASTS.pup.hp, root: 0, attackCd: 0, wander: 0, flee: false, nocturnal: false });
    }
    toast(state, 'Ember pups sniff at the treeline…');
  }

  const player = state.player;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
  // Hunger drains; an empty belly eats health.
  player.hunger = Math.max(0, player.hunger - HUNGER_DRAIN * dt);
  if (player.hunger <= 0) player.hp -= STARVING_HP_DRAIN * dt;

  // Movement: keyboard, with facing for the sprite.
  let mx = 0;
  let my = 0;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  const len = Math.hypot(mx, my);
  player.moving = len > 0;
  if (len > 0) {
    mx /= len;
    my /= len;
    if (Math.abs(mx) > 0.2) player.facing = mx > 0 ? 1 : -1;
    moveCircle(world, player, mx * PLAYER_SPEED * dt, my * PLAYER_SPEED * dt, PLAYER_RADIUS);
  }

  // Gathering: hold E beside a node and the ring fills.
  const node = nearestNode(state, player.x, player.y, GATHER_RANGE);
  if (input.gather && node) {
    player.gatherKind = node.kind;
    player.gatherProgress += dt / GATHER_SECONDS;
    if (player.gatherProgress >= 1) {
      player.gatherProgress = 0;
      const def = NODES[node.kind];
      state.inventory[def.resource] += def.yield;
      node.amount -= 1;
      state.stats.gathered += def.yield;
    }
  } else {
    player.gatherProgress = 0;
    player.gatherKind = null;
  }

  // Meat drops are picked up by walking over them.
  for (const drop of state.drops) {
    if (Math.hypot(drop.x - player.x, drop.y - player.y) < 30) {
      state.inventory.meat += drop.amount;
      drop.amount = 0;
    }
  }
  state.drops = state.drops.filter((d) => d.amount > 0);

  // Thrown spears fly, and bite the first beast they meet.
  for (const p of state.projectiles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    const tx = Math.floor(p.x / TILE);
    const ty = Math.floor(p.y / TILE);
    // A thrown spear arcs over the low walls — only water swallows it.
    if (isWater(world, tx, ty)) p.life = 0;
    for (const beast of state.beasts) {
      if (beast.hp > 0 && Math.hypot(beast.x - p.x, beast.y - p.y) < 40) {
        damageBeast(world, beast, SPEAR_DAMAGE);
        p.life = 0;
        break;
      }
    }
  }
  state.projectiles = state.projectiles.filter((p) => p.life > 0);

  stepBeasts(world, dt);

  state.messages = state.messages.filter((m) => m.until > state.timePlayed);
  if (player.hp <= 0) {
    player.hp = 0;
    state.status = 'lost';
  }
}

export function dayLabel(state) {
  return `Day ${Math.min(state.day, DAYS_TO_WIN)} of ${DAYS_TO_WIN}`;
}

export function timeLabel(state) {
  const t = state.time;
  if (t < DAY_END) return 'Morning light';
  if (t < DUSK_END) return 'Dusk — they are coming';
  if (t < NIGHT_END) return 'Night';
  return 'Dawn';
}
