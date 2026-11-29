// EMBERHOLD — boot and the game loop. The page reads ?shot=cover|night|
// build|dawn&seed=N for a staged screenshot (the world plays itself
// forward, then the frame is frozen for the capture) and otherwise runs
// the game: title screen, fixed-step simulation, canvas rendering, and
// synthesized sound on the events the simulation reports.

import { VIEW_H, VIEW_W } from './config.js';
import { createInput, keyDown, keyUp, selectKeyIndex } from './input.js';
import { craft, createWorld, placeStructure, STEP, stepWorld, throwSpear, useSelected } from './world.js';
import { render, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';
import { ensureAudio, sfx, toggleMute } from './audio.js';
import { CRAFTABLES } from './config.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW_W;
lightCanvas.height = VIEW_H;

let world = createWorld(seed);
let screen = SCREEN_TITLE;
let input = createInput();
// Test hook: lets an automated play-test read the live state (position,
// inventory, beasts) without touching the game. It changes nothing about
// how the game plays.
window.__emberhold = { state: () => world.state, screen: () => screen };
let lastStats = { ...world.state.stats };
let lastDay = world.state.day;
let lastLight = 1;
let lastHp = world.state.player.hp;

function camera() {
  const p = world.state.player;
  const cx = Math.max(VIEW_W / 2, Math.min(3072 - VIEW_W / 2, p.x));
  const cy = Math.max(VIEW_H / 2, Math.min(1920 - VIEW_H / 2, p.y));
  return { x: cx - VIEW_W / 2, y: cy - VIEW_H / 2 };
}

function playSfxForChanges() {
  const s = world.state;
  if (s.stats.gathered > lastStats.gathered) sfx.gather();
  if (s.stats.built > lastStats.built) sfx.build();
  if (s.stats.crafted > lastStats.crafted) sfx.craft();
  if (s.stats.felled > lastStats.felled) sfx.hit();
  if (s.stats.eaten > lastStats.eaten) sfx.eat();
  if (s.player.hp < lastHp) sfx.hurt();
  if (s.day !== lastDay) sfx.dawn();
  const light = s.time < 55 ? 1 : s.time < 65 ? 0.5 : 0.15;
  if (lastLight > 0.5 && light <= 0.5) sfx.dusk();
  lastStats = { ...s.stats };
  lastDay = s.day;
  lastLight = light;
  lastHp = s.player.hp;
  if (s.status === 'won') sfx.win();
  if (s.status === 'lost') sfx.lose();
}

function worldMouse(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = VIEW_W / rect.width;
  const scaleY = VIEW_H / rect.height;
  const cam = camera();
  return {
    x: (event.clientX - rect.left) * scaleX + cam.x,
    y: (event.clientY - rect.top) * scaleY + cam.y,
  };
}

function startGame() {
  ensureAudio();
  world = createWorld(seed);
  input = createInput();
  lastStats = { ...world.state.stats };
  lastDay = world.state.day;
  lastLight = 1;
  lastHp = world.state.player.hp;
  screen = SCREEN_PLAY;
}

if (shotName) {
  // Staged screenshot: play the world forward, freeze it, draw once.
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  render(ctx, world.state, screen, lightCanvas);
  document.title = `EMBERHOLD — shot ${shotName}`;
} else {
  render(ctx, world.state, screen, lightCanvas);
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (screen === SCREEN_PLAY && world.state.status === 'playing') {
      acc += dt;
      while (acc >= STEP) {
        stepWorld(world, input, STEP);
        acc -= STEP;
      }
      playSfxForChanges();
      if (world.state.status === 'won') screen = SCREEN_WIN;
      if (world.state.status === 'lost') screen = SCREEN_OVER;
    }
    render(ctx, world.state, screen, lightCanvas);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  if (screen === SCREEN_TITLE && (event.code === 'Enter' || event.code === 'Space')) {
    startGame();
    return;
  }
  if ((screen === SCREEN_OVER || screen === SCREEN_WIN) && event.code === 'KeyR') {
    startGame();
    return;
  }
  if (screen !== SCREEN_PLAY) return;
  if (event.code === 'KeyF') {
    ensureAudio();
    useSelected(world);
    return;
  }
  if (event.code === 'KeyM') {
    toggleMute();
    return;
  }
  const index = selectKeyIndex(event.code);
  if (index >= 0 && index < CRAFTABLES.length) {
    world.state.selected = index;
    return;
  }
  keyDown(input, event.code);
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
});

window.addEventListener('keyup', (event) => keyUp(input, event.code));

canvas.addEventListener('mousedown', (event) => {
  ensureAudio();
  if (screen === SCREEN_TITLE) {
    startGame();
    return;
  }
  if (screen !== SCREEN_PLAY || world.state.status !== 'playing') return;
  const w = worldMouse(event);
  const selected = CRAFTABLES[world.state.selected];
  if (!selected) return;
  if (selected.id === 'spear') {
    throwSpear(world, w.x, w.y);
    sfx.spear();
  } else if (selected.kind === 'structure') {
    if (placeStructure(world, world.state.selected, w.x, w.y)) sfx.build();
  }
});

canvas.addEventListener('contextmenu', (event) => event.preventDefault());
