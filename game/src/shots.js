// The screenshot scenes behind ?shot=day|night|build|start. Each one plays the
// real rules forward from a fresh world with a fixed seed, steered by a simple
// autopilot (walk to the nearest node of the wanted kind, gather it, then build),
// so every frame is what a short game really looks like and the same seed
// always gives the same frame.

import { DAY_LENGTH, STEP } from './config.js';
import { createPlayer, movePlayer, stepCombat, stepNeeds, stepWolves } from './player.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { addMessage, addWolf, createWorld, generateWorld, gatherHit, isNight, spawnWolf, stepWorld, tryBuild } from './world.js';

/** The nearest living node of a kind, or null. */
function nearestNode(world, kind, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const node of world.nodes) {
    if (node.kind !== kind || node.hp <= 0) continue;
    const d = Math.hypot(node.x - x, node.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

/** One fixed step of the autopilot: walk at a target, gather when in range. */
function autopilotStep(game, target, dt) {
  const { world, player } = game;
  if (!target) return;
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 70) {
    movePlayer(player, dx, dy, dt, world);
  } else {
    player.facing = Math.atan2(dy, dx);
    const got = gatherHit(world, target, player);
    if (got && got.yield) {
      for (const [item, amount] of Object.entries(got.yield)) {
        player.inv[item] = (player.inv[item] ?? 0) + amount;
      }
    }
  }
}

function advance(game, seconds, steer) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    steer(game, STEP);
    stepWorld(game.world, STEP, game.player);
    stepNeeds(game.player, STEP);
    stepCombat(game.world, game.player);
    stepWolves(game.world, game.player, STEP);
    game.elapsed += STEP;
  }
}

/** Put the player beside a node of the given kind and gather it dry. */
function gatherOne(game, kind) {
  const { world, player } = game;
  // Keep the staging clock in the morning: gathering takes game-minutes, and
  // the night it would cross brings wolves that would eat the staged player.
  world.time = 18;
  const node = nearestNode(world, kind, player.x, player.y);
  if (!node) return;
  advance(game, 30, (g, dt) => autopilotStep(g, node, dt));
}

/** Walk the player to a spot near the world centre, clear of the pond. */
function centrePlayer(game) {
  const { world, player } = game;
  player.x = world.pond.x + world.pond.rx + 180;
  player.y = world.pond.y + 40;
}

/**
 * Restore the survivor after staging: full health, a sensible hunger, alive,
 * on day 1, and — unless the scene is a night one — with no wolves around.
 * Staging plays the real rules forward, and the night it crosses can bite.
 */
function tidy(game, hunger, keepWolves) {
  const { world, player } = game;
  player.health = 100;
  player.hunger = hunger;
  player.dead = false;
  world.day = 1;
  if (!keepWolves) world.wolves = [];
}

/**
 * Set the game to the named scene and return the screen to draw over it.
 * Unknown names stage the title scene.
 */
export function stageShot(name, game) {
  const world = createWorld(7);
  generateWorld(world);
  game.world = world;
  game.player = createPlayer(1200, 800);
  game.elapsed = 0;
  game.screen = SCREEN_PLAY;

  if (name === 'start') {
    world.time = DAY_LENGTH * 0.12; // late morning, bright and green
    centrePlayer(game);
    addMessage(world, 'Welcome to Embervale.');
    game.screen = SCREEN_TITLE;
    return game.screen;
  }

  if (name === 'day') {
    gatherOne(game, 'tree');
    gatherOne(game, 'bush');
    gatherOne(game, 'rock');
    world.time = DAY_LENGTH * 0.2; // midday sun
    centrePlayer(game);
    // Mid-chop on a fresh tree, axe raised, so the scene shows gathering.
    const tree = nearestNode(world, 'tree', game.player.x, game.player.y);
    if (tree) {
      game.player.x = tree.x - 60;
      game.player.y = tree.y + 20;
      game.player.facing = Math.atan2(tree.y - game.player.y, tree.x - game.player.x);
      tree.hp = 1;
      game.player.swing = 0.3;
    }
    addMessage(world, 'Chopped a pine — +4 wood.');
    tidy(game, 85, false);
    return SCREEN_PLAY;
  }

  if (name === 'night') {
    // A well-stocked survivor: gather, then build a campfire and light a torch.
    gatherOne(game, 'tree');
    gatherOne(game, 'tree');
    gatherOne(game, 'rock');
    gatherOne(game, 'bush');
    world.time = DAY_LENGTH * 0.82; // deep night
    game.player.inv.wood += 4;
    game.player.inv.stone += 2;
    centrePlayer(game);
    tryBuild(world, 'campfire', game.player.inv, game.player.x + 90, game.player.y - 30);
    game.player.torch = true;
    game.player.inv.berry += 3;
    spawnWolf(world, game.player);
    spawnWolf(world, game.player);
    // Two more wolves placed where the camera can see them, closing in on
    // the firelight — close enough to threaten, too far to have bitten yet.
    addWolf(world, game.player.x + 330, game.player.y - 150);
    addWolf(world, game.player.x - 310, game.player.y + 170);
    advance(game, 1.5, () => {});
    addMessage(world, 'Night falls — the wolves are circling.');
    tidy(game, 78, true);
    return SCREEN_PLAY;
  }

  if (name === 'build') {
    gatherOne(game, 'tree');
    gatherOne(game, 'tree');
    gatherOne(game, 'tree');
    gatherOne(game, 'rock');
    gatherOne(game, 'bush');
    world.time = DAY_LENGTH * 0.45; // golden late afternoon
    game.player.inv.wood += 8;
    game.player.inv.stone += 4;
    centrePlayer(game);
    const px = game.player.x;
    const py = game.player.y;
    tryBuild(world, 'campfire', game.player.inv, px + 60, py - 60);
    tryBuild(world, 'wall', game.player.inv, px - 120, py + 70);
    tryBuild(world, 'wall', game.player.inv, px - 40, py + 70);
    tryBuild(world, 'wall', game.player.inv, px + 40, py + 70);
    game.player.inv.berry += 5;
    game.player.inv.fiber += 2;
    game.player.torch = true;
    addMessage(world, 'Camp built — fire, walls, and supper ready.');
    tidy(game, 88, false);
    return SCREEN_PLAY;
  }

  if (name === 'end') {
    world.time = DAY_LENGTH * 0.7;
    game.player.health = 0;
    game.player.dead = true;
    game.screen = SCREEN_OVER;
    return SCREEN_OVER;
  }

  world.time = DAY_LENGTH * 0.12;
  centrePlayer(game);
  game.screen = SCREEN_TITLE;
  return SCREEN_TITLE;
}
