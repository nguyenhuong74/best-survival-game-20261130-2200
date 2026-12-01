// The survivor: movement, hunger and health, the inventory, crafting, eating,
// the axe swing, and how wolves hunt. Rules only — drawing lives in render.js.

import { NEEDS, PLAYER, WOLF, WORLD } from './config.js';
import { nearestFireDistance } from './world.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    facing: 0, // radians, where the survivor looks
    moving: false,
    running: false,
    health: NEEDS.maxHealth,
    hunger: NEEDS.maxHunger,
    torch: false,
    swing: 0, // seconds left on the axe swing
    swingHit: false,
    hurtFlash: 0,
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0 },
    dead: false,
  };
}

/** Move the player with a normalised direction; returns true when it moved. */
export function movePlayer(player, dx, dy, dt, world) {
  const len = Math.hypot(dx, dy);
  if (len < 0.01) {
    player.moving = false;
    return false;
  }
  const speed = player.running ? PLAYER.runSpeed : PLAYER.walkSpeed;
  const nx = dx / len;
  const ny = dy / len;
  player.facing = Math.atan2(ny, nx);
  player.moving = true;
  let x = player.x + nx * speed * dt;
  let y = player.y + ny * speed * dt;
  x = Math.max(24, Math.min(WORLD.width - 24, x));
  y = Math.max(24, Math.min(WORLD.height - 24, y));
  // Walls are solid: slide along them instead of passing through.
  for (const wall of world.walls) {
    if (
      x + PLAYER.radius > wall.x && x - PLAYER.radius < wall.x + wall.w &&
      y + PLAYER.radius > wall.y && y - PLAYER.radius < wall.y + wall.h
    ) {
      const pushLeft = x + PLAYER.radius - wall.x;
      const pushRight = wall.x + wall.w - (x - PLAYER.radius);
      const pushTop = y + PLAYER.radius - wall.y;
      const pushBottom = wall.y + wall.h - (y - PLAYER.radius);
      const smallest = Math.min(pushLeft, pushRight, pushTop, pushBottom);
      if (smallest === pushLeft) x = wall.x - PLAYER.radius;
      else if (smallest === pushRight) x = wall.x + wall.w + PLAYER.radius;
      else if (smallest === pushTop) y = wall.y - PLAYER.radius;
      else y = wall.y + wall.h + PLAYER.radius;
    }
  }
  // The pond is wadeable at its rim but not its middle.
  const pdx = (x - world.pond.x) / world.pond.rx;
  const pdy = (y - world.pond.y) / world.pond.ry;
  if (pdx * pdx + pdy * pdy < 0.45) {
    x = player.x;
    y = player.y;
  }
  player.x = x;
  player.y = y;
  return true;
}

/** Hunger drains, starvation hurts, a full belly heals. */
export function stepNeeds(player, dt) {
  if (player.dead) return;
  const drain = NEEDS.hungerDrain * (player.running && player.moving ? 2 : 1);
  player.hunger = Math.max(0, player.hunger - drain * dt);
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - NEEDS.starveDrain * dt);
  } else if (player.hunger > 70) {
    player.health = Math.min(NEEDS.maxHealth, player.health + NEEDS.regenPerSecond * dt);
  }
  if (player.health <= 0) player.dead = true;
  player.hurtFlash = Math.max(0, player.hurtFlash - dt);
  player.swing = Math.max(0, player.swing - dt);
}

/** Eat one berry from the inventory. Returns a message for the HUD. */
export function eatBerry(player) {
  if (player.dead) return 'You are down.';
  if (player.inv.berry <= 0) return 'No berries — pick some from a bush.';
  if (player.hunger >= NEEDS.maxHunger && player.health >= NEEDS.maxHealth) {
    return 'Already full and healthy.';
  }
  player.inv.berry -= 1;
  player.hunger = Math.min(NEEDS.maxHunger, player.hunger + NEEDS.berryHunger);
  player.health = Math.min(NEEDS.maxHealth, player.health + NEEDS.berryHealth);
  return 'Ate a berry. Sweet and a little tart.';
}

/** Start an axe swing (the hit lands mid-swing, in stepCombat). */
export function startSwing(player) {
  if (player.dead || player.swing > 0) return;
  player.swing = PLAYER.swingSeconds;
  player.swingHit = false;
}

/** Resolve the axe swing against wolves and nodes in front of the player. */
export function stepCombat(world, player) {
  if (player.swing <= 0 || player.swingHit) return;
  // The hit lands halfway through the swing.
  if (player.swing > PLAYER.swingSeconds / 2) return;
  player.swingHit = true;
  const hx = player.x + Math.cos(player.facing) * 44;
  const hy = player.y + Math.sin(player.facing) * 44;
  for (const wolf of world.wolves) {
    if (Math.hypot(wolf.x - hx, wolf.y - hy) < 62) {
      wolf.hp -= PLAYER.axeDamage;
      wolf.flash = 0.25;
      if (wolf.hp <= 0) world.stats.wolvesBeaten += 1;
    }
  }
  world.wolves = world.wolves.filter((w) => w.hp > 0);
}

/** Wolves stalk the player, shy of campfire light, and bite when close. */
export function stepWolves(world, player, dt) {
  for (const wolf of world.wolves) {
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;
    const fireDist = nearestFireDistance(world, wolf.x, wolf.y);
    const speed = (world.time / 150 >= 0.6 ? WOLF.nightSpeed : WOLF.speed);
    let mx = dx / dist;
    let my = dy / dist;
    // A wolf will not step inside a campfire's keep-out ring.
    if (fireDist < WOLF.fireKeepOut) {
      const fx = world.fires.reduce((best, f) => {
        const d = Math.hypot(f.x - wolf.x, f.y - wolf.y);
        return d < Math.hypot(best.x - wolf.x, best.y - wolf.y) ? f : best;
      }, world.fires[0]);
      const away = Math.hypot(wolf.x - fx.x, wolf.y - fx.y) || 1;
      mx = (wolf.x - fx.x) / away;
      my = (wolf.y - fx.y) / away;
    }
    // Wolves circle a little instead of charging in a dead straight line.
    const wobble = Math.sin(world.time * 2 + wolf.phase) * 0.35;
    const wx = mx * Math.cos(wobble) - my * Math.sin(wobble);
    const wy = mx * Math.sin(wobble) + my * Math.cos(wobble);
    wolf.x += wx * speed * dt;
    wolf.y += wy * speed * dt;
    wolf.x = Math.max(24, Math.min(WORLD.width - 24, wolf.x));
    wolf.y = Math.max(24, Math.min(WORLD.height - 24, wolf.y));
    // A wall stops a wolf cold.
    for (const wall of world.walls) {
      if (wolf.x > wall.x - 10 && wolf.x < wall.x + wall.w + 10 && wolf.y > wall.y - 10 && wolf.y < wall.y + wall.h + 10) {
        wolf.x -= wx * speed * dt;
        wolf.y -= wy * speed * dt;
      }
    }
    if (dist < PLAYER.radius + WOLF.radius + 6 && wolf.cooldown <= 0 && !player.dead) {
      wolf.cooldown = WOLF.attackSeconds;
      player.health = Math.max(0, player.health - WOLF.damage);
      player.hurtFlash = 0.4;
      if (player.health <= 0) player.dead = true;
    }
  }
}
