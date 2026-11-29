// EMBERHOLD — configuration: the numbers that define the game.
// One place holds every tunable value so the balance can be read at a
// glance: the world size, the day length, the hunger clock, the twelve
// craftables, the three beast kinds and the four gathering grounds.

export const TILE = 48;
export const WORLD_W = 64;
export const WORLD_H = 40;
export const WORLD_PX_W = WORLD_W * TILE;
export const WORLD_PX_H = WORLD_H * TILE;

export const VIEW_W = 1280;
export const VIEW_H = 720;

// One full day is 90 seconds of play: 55 seconds of daylight, a 10 second
// dusk, 20 seconds of night, then a 5 second dawn. Seven nights must be
// survived; dawn of the eighth day is the win.
export const DAY_LENGTH = 90;
export const DAYS_TO_WIN = 7;
export const DAY_END = 55;
export const DUSK_END = 65;
export const NIGHT_END = 85;

export const PLAYER_SPEED = 150;
export const PLAYER_RADIUS = 16;
export const PLAYER_MAX_HP = 100;
export const PLAYER_MAX_HUNGER = 100;
// Hunger falls from full to empty in four minutes of play.
export const HUNGER_DRAIN = PLAYER_MAX_HUNGER / 240;
export const STARVING_HP_DRAIN = 2;
export const GATHER_SECONDS = 1.1;
export const GATHER_RANGE = 64;
export const BUILD_RANGE = 230;

// The four gathering grounds, west to east. Each ground grows its own
// resources, so the player must cross the map instead of camping one spot.
export const GROUNDS = [
  { key: 'meadow', name: 'Meadow', x0: 0, x1: 16, tint: '#6f9a4e' },
  { key: 'pinewood', name: 'Pinewood', x0: 16, x1: 32, tint: '#4d7a44' },
  { key: 'stonefield', name: 'Stonefield', x0: 32, x1: 48, tint: '#7d8a72' },
  { key: 'lakeshore', name: 'Lakeshore', x0: 48, x1: 64, tint: '#5d8a6a' },
];

// What each resource node gives, and how much of it a node holds.
export const NODES = {
  pine: { resource: 'wood', yield: 2, amount: 6, label: 'Pine' },
  boulder: { resource: 'stone', yield: 2, amount: 6, label: 'Boulder' },
  bush: { resource: 'berry', yield: 2, amount: 5, label: 'Berry bush' },
  flax: { resource: 'fiber', yield: 2, amount: 5, label: 'Flax tuft' },
};
export const NODE_COUNTS = { pine: 26, boulder: 16, bush: 18, flax: 16 };

// The twelve craftables, in craft-bar order. Keys 1-9, 0, -, = select them.
// Structures are placed on a tile with a mouse click; consumables are used
// with F; the spear is thrown with a mouse click.
export const CRAFTABLES = [
  { key: '1', id: 'campfire', name: 'Campfire', kind: 'structure', cost: { wood: 5, stone: 3 }, blurb: 'Light that holds the dark back' },
  { key: '2', id: 'torch', name: 'Torch', kind: 'structure', cost: { wood: 2, fiber: 1 }, blurb: 'A small standing flame' },
  { key: '3', id: 'woodwall', name: 'Wooden wall', kind: 'structure', cost: { wood: 4 }, blurb: 'Beasts must walk around it' },
  { key: '4', id: 'stonewall', name: 'Stone wall', kind: 'structure', cost: { stone: 4 }, blurb: 'Tough, and twice the wood' },
  { key: '5', id: 'snare', name: 'Snare trap', kind: 'structure', cost: { fiber: 3, wood: 1 }, blurb: 'Roots a beast, then snaps shut' },
  { key: '6', id: 'spiketrap', name: 'Spike trap', kind: 'structure', cost: { wood: 3, stone: 2 }, blurb: 'Three charges of sharp wood' },
  { key: '7', id: 'stew', name: 'Berry stew', kind: 'food', cost: { berry: 3 }, hunger: 40, heal: 0, blurb: 'Warm, sweet, filling' },
  { key: '8', id: 'roast', name: 'Roast meat', kind: 'food', cost: { meat: 2 }, hunger: 55, heal: 8, blurb: 'Cooked over your own fire' },
  { key: '9', id: 'bandage', name: 'Bandage', kind: 'food', cost: { fiber: 2, berry: 1 }, hunger: 0, heal: 30, blurb: 'Woven flax and berry sap' },
  { key: '0', id: 'spear', name: 'Spear', kind: 'tool', cost: { wood: 3, stone: 2 }, blurb: 'Throw it at what hunts you' },
  { key: '-', id: 'lantern', name: 'Lantern', kind: 'structure', cost: { wood: 4, fiber: 2, stone: 1 }, blurb: 'Wide light, wide safety' },
  { key: '=', id: 'shelter', name: 'Shelter', kind: 'structure', cost: { wood: 8, fiber: 4 }, blurb: 'Sleep the night away, heal 25' },
];

// Structures: how much punishment they take, how far their light reaches,
// and what they do to a beast that touches them.
export const STRUCTURES = {
  campfire: { hp: 60, light: 175, label: 'Campfire' },
  torch: { hp: 20, light: 120, label: 'Torch' },
  woodwall: { hp: 40, light: 0, label: 'Wooden wall' },
  stonewall: { hp: 90, light: 0, label: 'Stone wall' },
  snare: { hp: 10, light: 0, label: 'Snare trap' },
  spiketrap: { hp: 30, light: 0, label: 'Spike trap', charges: 3 },
  lantern: { hp: 40, light: 245, label: 'Lantern' },
  shelter: { hp: 80, light: 0, label: 'Shelter' },
};

// The three beast kinds. Pups prowl by day and fear firelight; hounds hunt
// at night and keep a little distance from fire; the night alpha fears
// nothing and only wakes from the third night on.
export const BEASTS = {
  pup: { name: 'Ember pup', hp: 20, speed: 122, damage: 6, attackRange: 30, attackCooldown: 1.1, lightFear: 165, meat: 1, color: '#e07840' },
  hound: { name: 'Thorn hound', hp: 42, speed: 142, damage: 12, attackRange: 32, attackCooldown: 1.4, lightFear: 105, meat: 2, color: '#8a5a9a' },
  alpha: { name: 'Night alpha', hp: 120, speed: 96, damage: 22, attackRange: 38, attackCooldown: 1.8, lightFear: 0, meat: 4, color: '#3a3f6e' },
};
export const SPEAR_DAMAGE = 25;
export const SPEAR_SPEED = 900;
export const SNARE_DAMAGE = 12;
export const SNARE_ROOT_SECONDS = 2;
export const SPIKE_DAMAGE = 15;

// How many beasts the dusk brings, and of which kind, per night.
export function beastsForNight(day) {
  const count = Math.min(2 + day, 8);
  const kinds = [];
  for (let i = 0; i < count; i += 1) {
    if (day >= 3 && i === 0) kinds.push('alpha');
    else if (day >= 2 && i % 2 === 0) kinds.push('hound');
    else kinds.push('pup');
  }
  return kinds;
}
