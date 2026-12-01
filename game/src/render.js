
// Everything the eye sees: the world, the survivor, the wolves, the night and
// its campfire light, and the HUD. Drawing only — no rules live here.

import { FONT, PALETTE, VIEW, WORLD } from './config.js';
import { clockText, darkness, dayProgress, isNight } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

/** Camera: keep the player centred, clamped to the world. */
export function cameraFor(player) {
  return {
    x: Math.max(0, Math.min(WORLD.width - VIEW.width, player.x - VIEW.width / 2)),
    y: Math.max(0, Math.min(WORLD.height - VIEW.height, player.y - VIEW.height / 2)),
  };
}

function drawGround(ctx, world, camera) {
  const tile = 160;
  const x0 = Math.max(0, Math.floor(camera.x / tile) * tile);
  const y0 = Math.max(0, Math.floor(camera.y / tile) * tile);
  for (let y = y0; y < camera.y + VIEW.height + tile; y += tile) {
    for (let x = x0; x < camera.x + VIEW.width + tile; x += tile) {
      const even = (Math.floor(x / tile) + Math.floor(y / tile)) % 2 === 0;
      ctx.fillStyle = even ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(x - camera.x, y - camera.y, tile, tile);
    }
  }
  // The pond.
  const p = world.pond;
  ctx.fillStyle = PALETTE.pondEdge;
  ctx.beginPath();
  ctx.ellipse(p.x - camera.x, p.y - camera.y, p.rx + 8, p.ry + 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.pond;
  ctx.beginPath();
  ctx.ellipse(p.x - camera.x, p.y - camera.y, p.rx, p.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(p.x - camera.x, p.y - camera.y, p.rx - 26, p.ry - 18, 0, 0.4, 2.4);
  ctx.stroke();
  // Grass tufts and flowers.
  ctx.strokeStyle = PALETTE.grassTuft;
  ctx.lineWidth = 2;
  for (const tuft of world.tufts) {
    const sx = tuft.x - camera.x;
    const sy = tuft.y - camera.y;
    if (sx < -20 || sx > VIEW.width + 20 || sy < -20 || sy > VIEW.height + 20) continue;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 5 * tuft.s, sy - 9 * tuft.s);
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx, sy - 11 * tuft.s);
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 5 * tuft.s, sy - 9 * tuft.s);
    ctx.stroke();
  }
  for (const flower of world.flowers) {
    const sx = flower.x - camera.x;
    const sy = flower.y - camera.y;
    if (sx < -10 || sx > VIEW.width + 10 || sy < -10 || sy > VIEW.height + 10) continue;
    ctx.fillStyle = flower.color;
    circle(ctx, sx, sy, 3.5);
  }
}

function drawTree(ctx, node, camera, time) {
  const sx = node.x - camera.x;
  const sy = node.y - camera.y;
  const sway = Math.sin(time * 0.8 + node.sway) * 2 * node.size;
  ctx.fillStyle = PALETTE.treeTrunk;
  ctx.fillRect(sx - 5 * node.size, sy - 6, 10 * node.size, 22);
  ctx.fillStyle = PALETTE.treeLeaf;
  circle(ctx, sx + sway, sy - 26 * node.size, 26 * node.size);
  ctx.fillStyle = PALETTE.treeLeafLight;
  circle(ctx, sx + sway - 8 * node.size, sy - 34 * node.size, 15 * node.size);
  if (node.hp <= 0) {
    // A stump where a tree was felled, slowly growing back.
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.beginPath();
    ctx.ellipse(sx, sy + 12, 12 * node.size, 6 * node.size, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, node, camera) {
  const sx = node.x - camera.x;
  const sy = node.y - camera.y;
  ctx.fillStyle = PALETTE.rockDark;
  ctx.beginPath();
  ctx.moveTo(sx - 20 * node.size, sy + 10);
  ctx.lineTo(sx - 8 * node.size, sy - 16 * node.size);
  ctx.lineTo(sx + 14 * node.size, sy - 12 * node.size);
  ctx.lineTo(sx + 20 * node.size, sy + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(sx - 14 * node.size, sy + 8);
  ctx.lineTo(sx - 6 * node.size, sy - 10 * node.size);
  ctx.lineTo(sx + 10 * node.size, sy - 8 * node.size);
  ctx.lineTo(sx + 14 * node.size, sy + 8);
  ctx.closePath();
  ctx.fill();
  if (node.hp <= 0) {
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.ellipse(sx, sy + 8, 14 * node.size, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBush(ctx, node, camera) {
  const sx = node.x - camera.x;
  const sy = node.y - camera.y;
  ctx.fillStyle = PALETTE.bush;
  circle(ctx, sx - 10 * node.size, sy, 13 * node.size);
  circle(ctx, sx + 10 * node.size, sy, 13 * node.size);
  circle(ctx, sx, sy - 8 * node.size, 14 * node.size);
  if (node.hp > 0) {
    ctx.fillStyle = PALETTE.berry;
    circle(ctx, sx - 8 * node.size, sy - 4, 3.5);
    circle(ctx, sx + 6 * node.size, sy - 10 * node.size, 3.5);
    circle(ctx, sx + 12 * node.size, sy + 2, 3.5);
    circle(ctx, sx - 2 * node.size, sy + 4, 3.5);
  }
}

function drawNodeHealth(ctx, node, camera) {
  if (node.hp <= 0 || node.hp >= node.maxHp) return;
  const sx = node.x - camera.x;
  const sy = node.y - camera.y - 52 * node.size;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(sx - 18, sy, 36, 5);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(sx - 18, sy, 36 * (node.hp / node.maxHp), 5);
}

function drawFire(ctx, fire, camera, time) {
  const sx = fire.x - camera.x;
  const sy = fire.y - camera.y;
  const flick = Math.sin(time * 9 + fire.x) * 2 + Math.sin(time * 13.7) * 1.5;
  ctx.fillStyle = '#5a4632';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 8, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.wallWoodDark;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(sx - 18, sy + 4);
  ctx.lineTo(sx + 18, sy + 10);
  ctx.moveTo(sx + 18, sy + 4);
  ctx.lineTo(sx - 18, sy + 10);
  ctx.stroke();
  const flame = (r, color, h) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(sx - r, sy + 6);
    ctx.quadraticCurveTo(sx - r * 0.7, sy - h * 0.6, sx + flick * 0.4, sy - h);
    ctx.quadraticCurveTo(sx + r * 0.7, sy - h * 0.6, sx + r, sy + 6);
    ctx.closePath();
    ctx.fill();
  };
  flame(13, PALETTE.fireOuter, 30);
  flame(9, PALETTE.fireMid, 24);
  flame(5, PALETTE.fireCore, 16);
}

function drawWall(ctx, wall, camera) {
  const sx = wall.x - camera.x;
  const sy = wall.y - camera.y;
  ctx.fillStyle = PALETTE.wallWood;
  ctx.fillRect(sx, sy, wall.w, wall.h);
  ctx.fillStyle = PALETTE.wallWoodDark;
  ctx.fillRect(sx, sy + wall.h - 4, wall.w, 4);
  ctx.fillRect(sx, sy, 4, wall.h);
  ctx.fillRect(sx + wall.w - 4, sy, 4, wall.h);
  ctx.fillStyle = '#5a3a20';
  circle(ctx, sx + 10, sy + wall.h / 2, 2);
  circle(ctx, sx + wall.w - 10, sy + wall.h / 2, 2);
}

function drawWolf(ctx, wolf, camera, time) {
  const sx = wolf.x - camera.x;
  const sy = wolf.y - camera.y;
  const bob = Math.sin(time * 10 + wolf.phase) * 1.5;
  ctx.fillStyle = wolf.flash > 0 ? '#ff8a7a' : PALETTE.wolf;
  ctx.beginPath();
  ctx.ellipse(sx, sy + bob, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sx + 18, sy - 6 + bob, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sx + 12, sy - 12 + bob);
  ctx.lineTo(sx + 16, sy - 20 + bob);
  ctx.lineTo(sx + 20, sy - 12 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.wolfEye;
  circle(ctx, sx + 21, sy - 8 + bob, 2);
  ctx.strokeStyle = wolf.flash > 0 ? '#ff8a7a' : PALETTE.wolfDark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx - 16, sy + 6);
  ctx.lineTo(sx - 24, sy + 12);
  ctx.stroke();
  if (wolf.hp < wolf.maxHp) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(sx - 16, sy - 30, 32, 4);
    ctx.fillStyle = PALETTE.danger;
    ctx.fillRect(sx - 16, sy - 30, 32 * (wolf.hp / wolf.maxHp), 4);
  }
}

function drawPlayer(ctx, player, camera, time) {
  const sx = player.x - camera.x;
  const sy = player.y - camera.y;
  const bob = player.moving ? Math.sin(time * 12) * 2 : Math.sin(time * 2) * 0.8;
  const cloak = player.hurtFlash > 0 ? '#ff8a7a' : PALETTE.playerCloak;
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 16, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(sx, sy - 18 + bob);
  ctx.quadraticCurveTo(sx + 15, sy + 2, sx + 13, sy + 16);
  ctx.lineTo(sx - 13, sy + 16);
  ctx.quadraticCurveTo(sx - 15, sy + 2, sx, sy - 18 + bob);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = PALETTE.playerHood;
  circle(ctx, sx, sy - 16 + bob, 10);
  ctx.fillStyle = PALETTE.playerSkin;
  circle(ctx, sx + Math.cos(player.facing) * 3, sy - 15 + bob + Math.sin(player.facing) * 2, 6);
  // Torch glow in hand when lit.
  if (player.torch) {
    ctx.strokeStyle = '#8a6b48';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(player.facing) * 12, sy + 4 + bob);
    ctx.lineTo(sx + Math.cos(player.facing) * 22, sy - 6 + bob);
    ctx.stroke();
    ctx.fillStyle = PALETTE.fireCore;
    circle(ctx, sx + Math.cos(player.facing) * 24, sy - 9 + bob, 4 + Math.sin(time * 11) * 1);
  }
  // Axe swing arc.
  if (player.swing > 0) {
    const progress = 1 - player.swing / 0.42;
    const angle = player.facing - 0.9 + progress * 1.9;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy, 40, angle - 0.25, angle + 0.25);
    ctx.stroke();
    ctx.fillStyle = '#c8c8d0';
    circle(ctx, sx + Math.cos(angle) * 40, sy + Math.sin(angle) * 40, 6);
  }
}

/** One reusable off-screen canvas for the night overlay, so no frame allocates. */
const nightCanvas = document.createElement('canvas');
nightCanvas.width = VIEW.width;
nightCanvas.height = VIEW.height;

function drawNight(ctx, world, player, camera, time) {
  const dark = darkness(world);
  if (dark <= 0.01) return;
  const night = nightCanvas;
  const nctx = night.getContext('2d');
  // The canvas is reused every frame: put the composite back, or the fill
  // below would erase instead of paint after the first frame's cut-outs.
  nctx.globalCompositeOperation = 'source-over';
  nctx.globalAlpha = 1;
  nctx.clearRect(0, 0, VIEW.width, VIEW.height);
  nctx.fillStyle = PALETTE.night;
  nctx.globalAlpha = dark;
  nctx.fillRect(0, 0, VIEW.width, VIEW.height);
  nctx.globalAlpha = 1;
  nctx.globalCompositeOperation = 'destination-out';
  const cutLight = (x, y, r) => {
    const g = nctx.createRadialGradient(x, y, 8, x, y, r);
    g.addColorStop(0, 'rgba(0, 0, 0, 1)');
    g.addColorStop(0.6, 'rgba(0, 0, 0, 0.75)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    nctx.fillStyle = g;
    nctx.beginPath();
    nctx.arc(x, y, r, 0, Math.PI * 2);
    nctx.fill();
  };
  for (const fire of world.fires) {
    const flick = 240 + Math.sin(time * 7 + fire.x) * 12;
    cutLight(fire.x - camera.x, fire.y - camera.y, flick);
  }
  if (player.torch) cutLight(player.x - camera.x, player.y - camera.y, 150);
  cutLight(player.x - camera.x, player.y - camera.y, 70);
  ctx.drawImage(night, 0, 0);
  // Stars prick through the dark.
  if (dark > 0.4) {
    ctx.fillStyle = `rgba(255, 255, 255, ${(dark - 0.4) * 1.4})`;
    for (let i = 0; i < 60; i += 1) {
      const sx = (i * 173.3) % VIEW.width;
      const sy = (i * 97.7) % (VIEW.height * 0.6);
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
}

function drawHud(ctx, world, player, screen) {
  const pad = 14;
  // Top-left: health and hunger.
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(pad, pad, 250, 64, 10);
  ctx.fill();
  ctx.stroke();
  bar(ctx, pad + 12, pad + 12, 170, 16, player.health / 100, '#e5484d', `♥ ${Math.ceil(player.health)}`);
  bar(ctx, pad + 12, pad + 36, 170, 16, player.hunger / 100, '#e8a13a', `🍖 ${Math.ceil(player.hunger)}`);
  // Top-right: day, clock, wolves.
  const night = isNight(world);
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(VIEW.width - pad - 210, pad, 210, 64, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`Day ${world.day}  ·  ${clockText(world)}`, VIEW.width - pad - 14, pad + 26);
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = night ? '#9db4ff' : '#ffd76a';
  ctx.fillText(night ? '🌙 Night — wolves hunt' : '☀️ Day — gather & build', VIEW.width - pad - 14, pad + 50);
  // Bottom-left: inventory.
  const items = [
    ['🪵 Wood', player.inv.wood],
    ['🪨 Stone', player.inv.stone],
    ['🫐 Berry', player.inv.berry],
    ['🌿 Fiber', player.inv.fiber],
  ];
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(pad, VIEW.height - pad - 46, 368, 46, 10);
  ctx.fill();
  ctx.stroke();
  ctx.font = `15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  items.forEach(([name, count], i) => {
    ctx.fillText(`${name} ${count}`, pad + 14 + i * 88, VIEW.height - pad - 18);
  });
  // Bottom-right: build menu.
  const recipes = [
    ['1', '🔥 Campfire', `5🪵 3🪨`],
    ['2', '🕯️ Torch', `2🪵 1🌿`],
    ['3', '🧱 Wall', `4🪵`],
  ];
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(VIEW.width - pad - 340, VIEW.height - pad - 46, 340, 46, 10);
  ctx.fill();
  ctx.stroke();
  ctx.font = `12px ${FONT}`;
  recipes.forEach(([key, name, cost], i) => {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`[${key}] ${name} ${cost}`, VIEW.width - pad - 330 + i * 112, VIEW.height - pad - 18);
  });
  // Recent messages, centre-top.
  ctx.textAlign = 'center';
  ctx.font = `15px ${FONT}`;
  world.messages.forEach((msg, i) => {
    ctx.globalAlpha = Math.max(0, 1 - msg.age / 5);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(msg.text, VIEW.width / 2, 100 + i * 22);
  });
  ctx.globalAlpha = 1;
  // Hint line.
  if (screen === SCREEN_PLAY && world.day === 1 && dayProgress(world) < 0.25) {
    ctx.fillStyle = 'rgba(242, 240, 230, 0.9)';
    ctx.font = `15px ${FONT}`;
    ctx.fillText('WASD move · Click to chop / mine / pick · E eat a berry · Build before nightfall!', VIEW.width / 2, VIEW.height - 64);
  }
  if (player.torch) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('Torch lit — wolves keep their distance a little longer', VIEW.width - pad, VIEW.height - 64);
  }
}

function drawTitle(ctx, world, best) {
  ctx.fillStyle = 'rgba(8, 12, 20, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('EMBERVALE', VIEW.width / 2, 210);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `24px ${FONT}`;
  ctx.fillText('Survive the Hollow Vale', VIEW.width / 2, 252);
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Gather wood, stone and berries by day. Build a campfire before dark.', VIEW.width / 2, 300);
  ctx.fillText('At night the wolves come out — and they are hungry too.', VIEW.width / 2, 326);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('Click or press Enter to begin', VIEW.width / 2, 400);
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('WASD / arrows — move · Mouse — gather & fight · E — eat · 1/2/3 — build · Shift — run', VIEW.width / 2, 446);
  if (best > 0) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = `16px ${FONT}`;
    ctx.fillText(`Best so far: ${best} day${best === 1 ? '' : 's'} survived`, VIEW.width / 2, 486);
  }
}

function drawGameOver(ctx, world, best) {
  ctx.fillStyle = 'rgba(20, 6, 6, 0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6a5e';
  ctx.font = `bold 54px ${FONT}`;
  ctx.fillText('THE VALE CLAIMS YOU', VIEW.width / 2, 240);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `22px ${FONT}`;
  ctx.fillText(`You survived ${world.day - 1} day${world.day - 1 === 1 ? '' : 's'} in Embervale.`, VIEW.width / 2, 300);
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`Wood ${world.stats.wood} · Stone ${world.stats.stone} · Berries ${world.stats.berries} · Built ${world.stats.built} · Wolves beaten ${world.stats.wolvesBeaten}`, VIEW.width / 2, 340);
  if (best > 0) {
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(`Best: ${best} day${best === 1 ? '' : 's'}`, VIEW.width / 2, 376);
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('Press R to try again', VIEW.width / 2, 430);
}

/** Draw one frame of the game. */
export function render(ctx, game, screen) {
  const { world, player } = game;
  const camera = cameraFor(player);
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawGround(ctx, world, camera);
  // Depth order: walls and fires sit on the ground; nodes, wolves, player by y.
  for (const wall of world.walls) drawWall(ctx, wall, camera);
  for (const fire of world.fires) drawFire(ctx, fire, camera, game.elapsed);
  const drawables = [];
  for (const node of world.nodes) drawables.push({ y: node.y, draw: () => {
    if (node.kind === 'tree') drawTree(ctx, node, camera, game.elapsed);
    else if (node.kind === 'rock') drawRock(ctx, node, camera);
    else drawBush(ctx, node, camera);
    drawNodeHealth(ctx, node, camera);
  } });
  for (const wolf of world.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(ctx, wolf, camera, game.elapsed) });
  drawables.push({ y: player.y, draw: () => drawPlayer(ctx, player, camera, game.elapsed) });
  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.draw();
  drawNight(ctx, world, player, camera, game.elapsed);
  drawHud(ctx, world, player, screen);
  if (screen === SCREEN_TITLE) drawTitle(ctx, world, game.best);
  if (screen === SCREEN_OVER) drawGameOver(ctx, world, game.best);
  if (player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(229, 60, 40, ${player.hurtFlash * 0.35})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}
