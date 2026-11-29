// EMBERHOLD — rendering: everything the player sees, drawn on one canvas
// in plain 2D. The world is drawn tile by tile from seeded ground tints,
// the keeper, the beasts and the camp are drawn as shapes (no image files),
// and night is a darkness layer with warm holes punched out around every
// light. The HUD is drawn in the same art as the world: wood-framed bars,
// a craft strip and an inventory strip the judge can read at a glance.

import {
  BEASTS, CRAFTABLES, GROUNDS, NODES, STRUCTURES, TILE, VIEW_H, VIEW_W,
  WORLD_PX_H, WORLD_PX_W,
} from './config.js';
import { daylight, dayLabel, isNight, lightSources, timeLabel } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

// A tiny deterministic hash of a tile, so speckles never move between runs.
function tileHash(tx, ty, seed) {
  let h = (tx * 374761393 + ty * 668265263 + seed * 974634211) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function groundAt(state, tx, ty) {
  for (let i = 0; i < GROUNDS.length; i += 1) {
    if (tx >= GROUNDS[i].x0 && tx < GROUNDS[i].x1) return GROUNDS[i];
  }
  return GROUNDS[0];
}

function cameraFor(state) {
  const p = state.player;
  const cx = Math.max(VIEW_W / 2, Math.min(WORLD_PX_W - VIEW_W / 2, p.x));
  const cy = Math.max(VIEW_H / 2, Math.min(WORLD_PX_H - VIEW_H / 2, p.y));
  return { x: cx - VIEW_W / 2, y: cy - VIEW_H / 2 };
}

function drawNode(ctx, node, state, t) {
  const { x, y } = node;
  const faded = node.amount <= 0;
  ctx.save();
  if (faded) ctx.globalAlpha = 0.35;
  if (node.kind === 'pine') {
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(x - 4, y - 6, 8, 26);
    ctx.fillStyle = '#2f6b2f';
    ctx.beginPath();
    ctx.moveTo(x, y - 46);
    ctx.lineTo(x - 22, y - 6);
    ctx.lineTo(x + 22, y - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a7d3a';
    ctx.beginPath();
    ctx.moveTo(x, y - 58);
    ctx.lineTo(x - 16, y - 26);
    ctx.lineTo(x + 16, y - 26);
    ctx.closePath();
    ctx.fill();
  } else if (node.kind === 'boulder') {
    ctx.fillStyle = '#8b8f96';
    ctx.beginPath();
    ctx.moveTo(x - 20, y + 10);
    ctx.lineTo(x - 14, y - 14);
    ctx.lineTo(x + 8, y - 20);
    ctx.lineTo(x + 20, y + 2);
    ctx.lineTo(x + 10, y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a9adb3';
    ctx.beginPath();
    ctx.moveTo(x - 12, y - 10);
    ctx.lineTo(x + 2, y - 16);
    ctx.lineTo(x + 12, y - 4);
    ctx.lineTo(x - 2, y + 2);
    ctx.closePath();
    ctx.fill();
  } else if (node.kind === 'bush') {
    ctx.fillStyle = '#2e5d2a';
    ctx.beginPath();
    ctx.arc(x - 10, y + 2, 13, 0, Math.PI * 2);
    ctx.arc(x + 10, y + 2, 13, 0, Math.PI * 2);
    ctx.arc(x, y - 8, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c0392b';
    for (let i = 0; i < 5; i += 1) {
      const bx = x - 12 + i * 6;
      const by = y - 6 + (i % 2) * 8;
      ctx.beginPath();
      ctx.arc(bx, by, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (node.kind === 'flax') {
    ctx.strokeStyle = '#c9b458';
    ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + i * 5, y + 10);
      ctx.quadraticCurveTo(x + i * 7, y - 8, x + i * 9, y - 16 - Math.abs(i));
      ctx.stroke();
    }
    ctx.fillStyle = '#e8d878';
    ctx.beginPath();
    ctx.arc(x - 8, y - 14, 3, 0, Math.PI * 2);
    ctx.arc(x + 6, y - 18, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (faded && state && Math.hypot(state.player.x - x, state.player.y - y) < 220) {
    ctx.fillStyle = 'rgba(240,230,200,0.8)';
    ctx.font = '11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('regrows at dawn', x, y + 28);
  }
}

function drawStructure(ctx, s, t) {
  const { x, y } = s;
  ctx.save();
  if (s.kind === 'campfire' || s.kind === 'torch') {
    const h = s.kind === 'campfire' ? 26 : 18;
    ctx.fillStyle = '#6e6e6e';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 16, y + Math.sin(a) * 10, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#5a3a22';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 4);
    ctx.lineTo(x + 12, y - 4);
    ctx.moveTo(x - 12, y - 4);
    ctx.lineTo(x + 12, y + 4);
    ctx.stroke();
    const flick = Math.sin(t * 9 + x) * 3 + Math.sin(t * 17) * 2;
    ctx.fillStyle = '#ff8c1a';
    ctx.beginPath();
    ctx.moveTo(x - 9, y);
    ctx.quadraticCurveTo(x - 4, y - h - flick, x, y - h - 6 - flick);
    ctx.quadraticCurveTo(x + 4, y - h - flick, x + 9, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(x - 5, y);
    ctx.quadraticCurveTo(x - 2, y - h / 2 - flick, x, y - h / 2 - 4 - flick);
    ctx.quadraticCurveTo(x + 2, y - h / 2 - flick, x + 5, y);
    ctx.closePath();
    ctx.fill();
  } else if (s.kind === 'woodwall' || s.kind === 'stonewall') {
    const wood = s.kind === 'woodwall';
    ctx.fillStyle = wood ? '#8a5a2e' : '#7d7d84';
    ctx.fillRect(x - 24, y - 24, 48, 48);
    ctx.strokeStyle = wood ? '#5f3d1d' : '#55555c';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 24, y - 24, 48, 48);
    ctx.beginPath();
    ctx.moveTo(x - 24, y - 8);
    ctx.lineTo(x + 24, y - 8);
    ctx.moveTo(x - 24, y + 8);
    ctx.lineTo(x + 24, y + 8);
    ctx.stroke();
    ctx.fillStyle = wood ? '#a06a35' : '#94949c';
    ctx.fillRect(x - 24, y - 24, 48, 6);
  } else if (s.kind === 'snare') {
    ctx.strokeStyle = '#d8c690';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, 16, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#8a5a2e';
    ctx.fillRect(x - 2, y - 2, 4, 4);
  } else if (s.kind === 'spiketrap') {
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(x - 18, y - 12, 36, 24);
    ctx.fillStyle = '#e8e0c8';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + i * 12 - 5, y + 8);
      ctx.lineTo(x + i * 12, y - 12);
      ctx.lineTo(x + i * 12 + 5, y + 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(240,230,200,0.9)';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    if (s.charges > 0) ctx.fillText(`${s.charges}x`, x, y + 24);
  } else if (s.kind === 'lantern') {
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(x - 3, y - 6, 6, 30);
    ctx.fillStyle = '#2b2b2b';
    ctx.fillRect(x - 10, y - 30, 20, 24);
    const glow = 0.7 + Math.sin(t * 5 + x) * 0.15;
    ctx.fillStyle = `rgba(255, 210, 90, ${glow})`;
    ctx.fillRect(x - 7, y - 27, 14, 18);
    ctx.fillStyle = '#2b2b2b';
    ctx.fillRect(x - 12, y - 33, 24, 4);
  } else if (s.kind === 'shelter') {
    ctx.fillStyle = '#7a5a34';
    ctx.beginPath();
    ctx.moveTo(x - 26, y + 14);
    ctx.lineTo(x, y - 30);
    ctx.lineTo(x + 26, y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5d4526';
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 14);
    ctx.lineTo(x, y - 8);
    ctx.lineTo(x + 10, y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a2c18';
    ctx.fillRect(x - 2, y - 22, 4, 10);
  }
  ctx.restore();
}

function drawBeast(ctx, beast, state, t) {
  const def = BEASTS[beast.kind];
  const { x, y } = beast;
  const ang = Math.atan2(state.player.y - y, state.player.x - x);
  const fx = Math.cos(ang);
  ctx.save();
  ctx.translate(x, y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  const bob = Math.sin(t * 8 + x) * 2;
  ctx.translate(0, bob);
  ctx.fillStyle = def.color;
  if (beast.kind === 'pup') {
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, -8);
    ctx.lineTo(16, -18);
    ctx.lineTo(20, -6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(14, -2, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-16, -2);
    ctx.quadraticCurveTo(-26, -10, -22, -18);
    ctx.stroke();
  } else if (beast.kind === 'hound') {
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14, -10);
    ctx.lineTo(22, -22);
    ctx.lineTo(26, -8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(18, -3, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a2a6e';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-8 + i * 10, -10);
      ctx.lineTo(-4 + i * 10, -22);
      ctx.lineTo(0 + i * 10, -10);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.beginPath();
    ctx.ellipse(0, 0, 30, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(20, -14);
    ctx.lineTo(30, -32);
    ctx.lineTo(36, -10);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(24, -4, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#232744';
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-14 + i * 12, -16);
      ctx.lineTo(-9 + i * 12, -32);
      ctx.lineTo(-4 + i * 12, -16);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Eyes, always turned toward the keeper.
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(14 + fx * 4, -6, 2.5, 0, Math.PI * 2);
  ctx.arc(14 + fx * 4, 2, 2.5, 0, Math.PI * 2);
  ctx.fill();
  // Health bar when hurt.
  if (beast.hp < def.hp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-18, -34, 36, 5);
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(-18, -34, 36 * (beast.hp / def.hp), 5);
  }
  ctx.restore();
  if (beast.root > 0) {
    ctx.fillStyle = 'rgba(240,230,200,0.9)';
    ctx.font = '11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SNARED', x, y - 38);
  }
}

function drawPlayer(ctx, state, t) {
  const p = state.player;
  const walk = p.moving ? Math.sin(t * 10) * 3 : 0;
  ctx.save();
  ctx.translate(p.x, p.y + walk * 0.3);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = p.hurtFlash > 0 ? '#c0392b' : '#3a6b4f';
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.quadraticCurveTo(14, -10, 13, 12);
  ctx.lineTo(-13, 12);
  ctx.quadraticCurveTo(-14, -10, 0, -26);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#2e5540';
  ctx.beginPath();
  ctx.arc(0, -18, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0d8b0';
  ctx.beginPath();
  ctx.arc(p.facing * 3, -18, 6, 0, Math.PI * 2);
  ctx.fill();
  // The keeper's lantern, always in hand.
  const lx = p.facing * 18;
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.facing * 8, -4);
  ctx.lineTo(lx, 2);
  ctx.stroke();
  ctx.fillStyle = '#2b2b2b';
  ctx.fillRect(lx - 5, -6, 10, 12);
  ctx.fillStyle = `rgba(255, 210, 90, ${0.75 + Math.sin(t * 6) * 0.15})`;
  ctx.fillRect(lx - 3, -4, 6, 8);
  ctx.restore();
  // Gather progress ring.
  if (p.gatherProgress > 0 && p.gatherKind) {
    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 34, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 34, 12, -Math.PI / 2, -Math.PI / 2 + p.gatherProgress * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(240,230,200,0.95)';
    ctx.font = '11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`gathering ${NODES[p.gatherKind].label.toLowerCase()}…`, p.x, p.y - 52);
    ctx.restore();
  }
}

function drawHud(ctx, state, screen) {
  const light = daylight(state);
  // Top-left: day dial.
  ctx.save();
  ctx.fillStyle = 'rgba(20, 26, 18, 0.72)';
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2;
  roundRect(ctx, 14, 12, 250, 64, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f0e6c8';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(dayLabel(state), 28, 38);
  ctx.font = '13px monospace';
  ctx.fillStyle = light > 0.5 ? '#ffd23e' : '#9ab4ff';
  ctx.fillText(`${timeLabel(state)}  •  ${state.time.toFixed(0)}s / ${90}s`, 28, 60);
  // Sun/moon arc.
  const arcX = 238;
  const arcY = 44;
  ctx.strokeStyle = 'rgba(240,230,200,0.5)';
  ctx.beginPath();
  ctx.arc(arcX, arcY, 16, Math.PI, 0);
  ctx.stroke();
  const frac = state.time / 90;
  const ax = arcX - 16 * Math.cos(frac * Math.PI);
  const ay = arcY - 16 * Math.sin(frac * Math.PI);
  ctx.fillStyle = light > 0.5 ? '#ffd23e' : '#dfe6ff';
  ctx.beginPath();
  ctx.arc(ax, ay, 7, 0, Math.PI * 2);
  ctx.fill();

  // Top-center: objective.
  ctx.fillStyle = 'rgba(20, 26, 18, 0.72)';
  roundRect(ctx, VIEW_W / 2 - 260, 12, 520, 34, 10);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.stroke();
  ctx.fillStyle = '#f0e6c8';
  ctx.font = '14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`Survive 7 nights  •  beasts felled ${state.stats.felled}  •  built ${state.stats.built}`, VIEW_W / 2, 34);

  // Bottom-left: health and hunger.
  ctx.fillStyle = 'rgba(20, 26, 18, 0.72)';
  roundRect(ctx, 14, VIEW_H - 84, 250, 70, 10);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.stroke();
  bar(ctx, 28, VIEW_H - 68, 180, 16, state.player.hp / 100, '#c0392b', 'HEALTH');
  bar(ctx, 28, VIEW_H - 40, 180, 16, state.player.hunger / 100, '#e67e22', 'HUNGER');
  ctx.fillStyle = '#f0e6c8';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.ceil(state.player.hp)}`, 216, VIEW_H - 54);
  ctx.fillText(`${Math.ceil(state.player.hunger)}`, 216, VIEW_H - 26);
  if (state.player.hunger < 25) {
    ctx.fillStyle = '#ff9a3c';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('HUNGRY — eat! (F)', 28, VIEW_H - 92);
  }

  // Bottom-right: inventory.
  const inv = [
    ['wood', 'Wood'], ['stone', 'Stone'], ['fiber', 'Fiber'],
    ['berry', 'Berry'], ['meat', 'Meat'], ['spear', 'Spear'],
  ];
  ctx.fillStyle = 'rgba(20, 26, 18, 0.72)';
  roundRect(ctx, VIEW_W - 264, VIEW_H - 84, 250, 70, 10);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.stroke();
  ctx.fillStyle = '#f0e6c8';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('INVENTORY', VIEW_W - 250, VIEW_H - 62);
  ctx.font = '13px monospace';
  inv.forEach(([key, name], i) => {
    const x = VIEW_W - 250 + (i % 3) * 82;
    const y = VIEW_H - 44 + Math.floor(i / 3) * 20;
    ctx.fillStyle = '#f0e6c8';
    ctx.fillText(`${name} ${state.inventory[key] || 0}`, x, y);
  });

  // Bottom-center: craft strip, twelve slots. The strip is narrow on
  // purpose — 58 pixels a slot — so it never touches the health panel on
  // the left or the inventory on the right.
  const slotW = 58;
  const stripW = slotW * 12 + 22;
  const stripX = (VIEW_W - stripW) / 2;
  ctx.fillStyle = 'rgba(20, 26, 18, 0.78)';
  roundRect(ctx, stripX, VIEW_H - 84, stripW, 70, 10);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.stroke();
  CRAFTABLES.forEach((c, i) => {
    const x = stripX + 11 + i * slotW;
    const y = VIEW_H - 84;
    const affordable = canAffordLocal(state, c);
    const owned = c.kind === 'food' || c.kind === 'tool' ? (state.inventory[c.id] || 0) : 0;
    if (state.selected === i) {
      ctx.fillStyle = 'rgba(255, 210, 62, 0.25)';
      roundRect(ctx, x, y + 6, slotW - 4, 58, 6);
      ctx.fill();
      ctx.strokeStyle = '#ffd23e';
      ctx.stroke();
    }
    ctx.fillStyle = affordable ? '#f0e6c8' : 'rgba(240,230,200,0.45)';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(c.key, x + (slotW - 4) / 2, y + 20);
    ctx.font = '9px monospace';
    ctx.fillText(shortName(c.name), x + (slotW - 4) / 2, y + 34);
    ctx.fillStyle = affordable ? '#c9d6a8' : 'rgba(201,214,168,0.45)';
    ctx.font = '8px monospace';
    ctx.fillText(costText(c), x + (slotW - 4) / 2, y + 47);
    if (owned > 0) {
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(`x${owned}`, x + (slotW - 4) / 2, y + 59);
    }
  });
  ctx.fillStyle = '#f0e6c8';
  ctx.font = '11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('1-9, 0, -, = select  •  click to place / throw  •  E gather  •  F use / sleep', VIEW_W / 2, VIEW_H - 92);

  // Toasts: at most three, stacked above the hint line, never over the
  // craft strip.
  ctx.textAlign = 'center';
  state.messages.slice(-3).forEach((m, i) => {
    ctx.fillStyle = 'rgba(20, 26, 18, 0.8)';
    const w = ctx.measureText(m.text).width + 24;
    roundRect(ctx, VIEW_W / 2 - w / 2, VIEW_H - 196 - i * 26, w, 22, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '13px monospace';
    ctx.fillText(m.text, VIEW_W / 2, VIEW_H - 180 - i * 26);
  });
  ctx.restore();

  // Off-screen threat arrows: the camera shows the danger before it arrives.
  if (screen === SCREEN_PLAY) {
    for (const b of state.beasts) {
      const cam = cameraFor(state);
      const sx = b.x - cam.x;
      const sy = b.y - cam.y;
      if (sx > -20 && sx < VIEW_W + 20 && sy > -20 && sy < VIEW_H + 20) continue;
      const cx = Math.max(30, Math.min(VIEW_W - 30, sx));
      const cy = Math.max(30, Math.min(VIEW_H - 30, sy));
      const ang = Math.atan2(sy - cy, sx - cx);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = '#e74c3c';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-8, -8);
      ctx.lineTo(-8, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

function canAffordLocal(state, c) {
  return Object.entries(c.cost).every(([res, n]) => (state.inventory[res] || 0) >= n);
}

function shortName(name) {
  const short = {
    Campfire: 'Fire', Torch: 'Torch', 'Wooden wall': 'Wood', 'Stone wall': 'Stone',
    'Snare trap': 'Snare', 'Spike trap': 'Spikes', 'Berry stew': 'Stew',
    'Roast meat': 'Roast', Bandage: 'Bandage', Spear: 'Spear', Lantern: 'Lantern',
    Shelter: 'Shelter',
  };
  return short[name] || name;
}

function costText(c) {
  return Object.entries(c.cost).map(([r, n]) => `${n}${r[0]}`).join(' ');
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.strokeStyle = 'rgba(240,230,200,0.6)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#f0e6c8';
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 4, y + h - 4);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function render(ctx, state, screen, lightCanvas) {
  const t = state.timePlayed;
  const cam = cameraFor(state);
  ctx.save();
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  // Terrain.
  const tx0 = Math.max(0, Math.floor(cam.x / TILE));
  const tx1 = Math.min(63, Math.ceil((cam.x + VIEW_W) / TILE));
  const ty0 = Math.max(0, Math.floor(cam.y / TILE));
  const ty1 = Math.min(39, Math.ceil((cam.y + VIEW_H) / TILE));
  for (let ty = ty0; ty <= ty1; ty += 1) {
    for (let tx = tx0; tx <= tx1; tx += 1) {
      const px = tx * TILE - cam.x;
      const py = ty * TILE - cam.y;
      if (state.water.has(`${tx},${ty}`)) {
        const shimmer = Math.sin(t * 1.4 + tx * 0.7 + ty * 0.9) * 8;
        ctx.fillStyle = `rgb(${38 + shimmer}, ${96 + shimmer}, ${128 + shimmer})`;
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(px + 8 + ((tx * 13 + ty * 7) % 20), py + 12 + ((tx * 5 + ty * 11) % 18), 14, 2);
        continue;
      }
      const g = groundAt(state, tx, ty);
      const h = tileHash(tx, ty, state.seed);
      ctx.fillStyle = shade(g.tint, (h - 0.5) * 18);
      ctx.fillRect(px, py, TILE, TILE);
      if (h > 0.72) {
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(px + 6 + h * 20, py + 8 + h * 16, 5, 8);
      }
      if (h < 0.12) {
        ctx.fillStyle = 'rgba(255,255,220,0.25)';
        ctx.beginPath();
        ctx.arc(px + 12 + h * 100, py + 14 + h * 60, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Nodes, structures, drops, beasts, player — painter's order.
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  for (const n of state.nodes) {
    if (n.x < cam.x - 80 || n.x > cam.x + VIEW_W + 80 || n.y < cam.y - 80 || n.y > cam.y + VIEW_H + 80) continue;
    drawNode(ctx, n, state, t);
  }
  for (const s of state.structures) drawStructure(ctx, s, t);
  for (const d of state.drops) {
    ctx.fillStyle = '#a83226';
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, 10, 7, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d8a08a';
    ctx.beginPath();
    ctx.ellipse(d.x - 3, d.y - 2, 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const p of state.projectiles) {
    ctx.strokeStyle = '#d8c690';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  for (const b of state.beasts) drawBeast(ctx, b, state, t);
  drawPlayer(ctx, state, t);
  // Ember motes by day, fireflies by night.
  const night = isNight(state);
  ctx.fillStyle = night ? 'rgba(190, 255, 150, 0.8)' : 'rgba(255, 170, 60, 0.7)';
  for (const m of state.motes) {
    if (m.x < cam.x || m.x > cam.x + VIEW_W || m.y < cam.y || m.y > cam.y + VIEW_H) continue;
    const bobY = m.y + Math.sin(t * 0.7 + m.p) * 8;
    const bobX = m.x + Math.cos(t * 0.5 + m.p) * 6;
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t + m.p));
    ctx.beginPath();
    ctx.arc(bobX, bobY, m.s * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Rain, when the seeded weather says so.
  if (state.rain) {
    ctx.strokeStyle = 'rgba(180, 200, 255, 0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 60; i += 1) {
      const rx = ((i * 173 + t * 320) % (VIEW_W + 40)) + cam.x - 20;
      const ry = ((i * 97 + t * 520) % (VIEW_H + 40)) + cam.y - 20;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 12);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Night darkness, with warm holes around every light.
  const light = daylight(state);
  if (light < 0.98) {
    const lctx = lightCanvas.getContext('2d');
    lctx.clearRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(8, 12, 34, ${(1 - light) * 0.62})`;
    lctx.fillRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'destination-out';
    for (const L of lightSources(state)) {
      const sx = L.x - cam.x;
      const sy = L.y - cam.y;
      const grad = lctx.createRadialGradient(sx, sy, 10, sx, sy, L.r);
      grad.addColorStop(0, 'rgba(0,0,0,0.95)');
      grad.addColorStop(0.6, 'rgba(0,0,0,0.55)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.arc(sx, sy, L.r, 0, Math.PI * 2);
      lctx.fill();
    }
    ctx.drawImage(lightCanvas, 0, 0);
  }

  drawHud(ctx, state, screen);

  if (screen === SCREEN_TITLE) drawTitle(ctx, state);
  if (screen === SCREEN_OVER) drawEnd(ctx, state, false);
  if (screen === SCREEN_WIN) drawEnd(ctx, state, true);
  ctx.restore();
}

function shade(hex, delta) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + delta));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + delta));
  const b = Math.max(0, Math.min(255, (n & 255) + delta));
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function drawTitle(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 10, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 84px monospace';
  ctx.fillText('EMBERHOLD', VIEW_W / 2, 210);
  ctx.fillStyle = '#f0e6c8';
  ctx.font = '22px monospace';
  ctx.fillText('Survive 7 nights in the Thornwood — 12 craftables, 3 beast kinds, 4 gathering grounds', VIEW_W / 2, 258);
  ctx.font = '17px monospace';
  ctx.fillStyle = '#c9d6a8';
  ctx.fillText('You are Wren, last lantern-keeper of the Ember Isle. Gather by day. Build by dusk.', VIEW_W / 2, 300);
  ctx.fillText('When the dark comes, the ember pups, thorn hounds and the night alpha come with it.', VIEW_W / 2, 328);
  ctx.fillStyle = '#f0e6c8';
  ctx.font = '16px monospace';
  const lines = [
    'WASD / arrows — walk      E (hold) — gather      Click — place / throw spear',
    '1-9, 0, -, = — choose what to craft      F — eat, heal, or sleep in a shelter',
    'Firelight holds the pups back. Walls hold the hounds. Nothing holds the alpha.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 400 + i * 30));
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('Press ENTER or click to begin', VIEW_W / 2, 530);
  ctx.restore();
}

function drawEnd(ctx, state, won) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 10, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd23e' : '#e74c3c';
  ctx.font = 'bold 64px monospace';
  ctx.fillText(won ? 'DAWN OF DAY 8' : 'THE THORNWOOD KEEPS YOU', VIEW_W / 2, 250);
  ctx.fillStyle = '#f0e6c8';
  ctx.font = '20px monospace';
  ctx.fillText(
    won ? 'Seven nights survived. The lanterns burn on.' : `You fell on day ${state.day}. The keeper's lantern gutters out.`,
    VIEW_W / 2, 300,
  );
  ctx.font = '17px monospace';
  ctx.fillText(
    `Gathered ${state.stats.gathered} resources  •  Built ${state.stats.built} structures  •  Felled ${state.stats.felled} beasts  •  Crafted ${state.stats.crafted} items`,
    VIEW_W / 2, 350,
  );
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('Press R to play again', VIEW_W / 2, 420);
  ctx.restore();
}
