// The world of Embervale: its terrain, gatherable nodes, built structures and
// wolves, plus the day/night clock. Pure state and rules — no drawing here.

import { CRAFT, DAY_FRACTION, DAY_LENGTH, GATHER, WOLF, WORLD } from './config.js';
import { floatBetween, intBetween, makeRng } from './rng.js';

export const NODE_TREE = 'tree';
export const NODE_ROCK = 'rock';
export const NODE_BUSH = 'bush';

const EDGE = 60;

/** A fresh, empty world state. */
export function createWorld(seed) {
  return {
    seed,
    time: 6, // seconds into the current day; day starts at dawn
    day: 1,
    nodes: [],
    fires: [],
    walls: [],
    wolves: [],
    pond: { x: 0, y: 0, rx: 0, ry: 0 },
    tufts: [],
    flowers: [],
    messages: [],
    spawnTimer: 4, // seconds until the next night wolf may arrive
    stats: { wood: 0, stone: 0, berries: 0, built: 0, wolvesBeaten: 0 },
  };
}

/** Scatter trees, rocks, bushes, grass and a pond with the world's seed. */
export function generateWorld(world) {
  const rng = makeRng(world.seed);
  world.nodes = [];
  world.tufts = [];
  world.flowers = [];
  world.pond = {
    x: floatBetween(rng, 500, WORLD.width - 500),
    y: floatBetween(rng, 420, WORLD.height - 420),
    rx: floatBetween(rng, 150, 210),
    ry: floatBetween(rng, 100, 140),
  };
  const clearOfPond = (x, y, pad) => {
    const dx = (x - world.pond.x) / (world.pond.rx + pad);
    const dy = (y - world.pond.y) / (world.pond.ry + pad);
    return dx * dx + dy * dy > 1;
  };
  const spot = (pad) => {
    for (let tries = 0; tries < 40; tries += 1) {
      const x = floatBetween(rng, EDGE, WORLD.width - EDGE);
      const y = floatBetween(rng, EDGE, WORLD.height - EDGE);
      if (clearOfPond(x, y, pad)) return { x, y };
    }
    return { x: WORLD.width / 2, y: WORLD.height / 2 };
  };
  for (let i = 0; i < 46; i += 1) {
    const p = spot(90);
    world.nodes.push({ kind: NODE_TREE, x: p.x, y: p.y, hp: GATHER.treeHits, maxHp: GATHER.treeHits, size: floatBetween(rng, 0.85, 1.25), sway: rng() * Math.PI * 2 });
  }
  for (let i = 0; i < 26; i += 1) {
    const p = spot(70);
    world.nodes.push({ kind: NODE_ROCK, x: p.x, y: p.y, hp: GATHER.rockHits, maxHp: GATHER.rockHits, size: floatBetween(rng, 0.8, 1.3), seed: rng() * 10 });
  }
  for (let i = 0; i < 20; i += 1) {
    const p = spot(70);
    world.nodes.push({ kind: NODE_BUSH, x: p.x, y: p.y, hp: GATHER.bushHits, maxHp: GATHER.bushHits, size: floatBetween(rng, 0.9, 1.2), seed: rng() * 10 });
  }
  for (let i = 0; i < 260; i += 1) {
    world.tufts.push({ x: floatBetween(rng, 20, WORLD.width - 20), y: floatBetween(rng, 20, WORLD.height - 20), s: floatBetween(rng, 0.7, 1.4), a: rng() * Math.PI });
  }
  for (let i = 0; i < 46; i += 1) {
    const p = spot(60);
    world.flowers.push({ x: p.x, y: p.y, color: ['#e86a8a', '#f2d13d', '#ffffff', '#c77dff'][intBetween(rng, 0, 3)] });
  }
}

/** 0..1 through the day; below DAY_FRACTION is daylight. */
export function dayProgress(world) {
  return world.time / DAY_LENGTH;
}

export function isNight(world) {
  return dayProgress(world) >= DAY_FRACTION;
}

/** 0 at noon, 1 at midnight: how dark the sky is. */
export function darkness(world) {
  const p = dayProgress(world);
  if (p < DAY_FRACTION) {
    const dawn = 0.06;
    const dusk = DAY_FRACTION - 0.06;
    if (p < dawn) return 0.55 * (1 - p / dawn);
    if (p > dusk) return 0.55 * ((p - dusk) / 0.06);
    return 0;
  }
  const n = (p - DAY_FRACTION) / (1 - DAY_FRACTION);
  return 0.55 + 0.35 * Math.sin(Math.min(1, n) * Math.PI);
}

/** Human clock for the HUD: day length maps onto a 24h dial starting at 06:00. */
export function clockText(world) {
  const hours = (6 + dayProgress(world) * 24) % 24;
  const h = Math.floor(hours);
  const m = Math.floor((hours - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function addMessage(world, text) {
  world.messages.push({ text, age: 0 });
  if (world.messages.length > 4) world.messages.shift();
}

/** Distance from a point to the nearest lit campfire, or Infinity. */
export function nearestFireDistance(world, x, y) {
  let best = Infinity;
  for (const fire of world.fires) {
    const d = Math.hypot(fire.x - x, fire.y - y);
    if (d < best) best = d;
  }
  return best;
}

/** Spawn a wolf at the world edge, at night. */
export function spawnWolf(world, player) {
  const rng = makeRng(world.seed * 7919 + world.day * 131 + world.wolves.length * 17 + Math.floor(world.time));
  const angle = rng() * Math.PI * 2;
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;
  const x = cx + Math.cos(angle) * 900;
  const y = cy + Math.sin(angle) * 650;
  addWolf(world, Math.max(40, Math.min(WORLD.width - 40, x)), Math.max(40, Math.min(WORLD.height - 40, y)));
  void player;
}

/** Place a wolf at an exact spot (a staged scene, or a test). */
export function addWolf(world, x, y) {
  const rng = makeRng(world.seed * 104729 + world.wolves.length * 31 + Math.floor(x + y));
  world.wolves.push({
    x,
    y,
    hp: WOLF.health,
    maxHp: WOLF.health,
    cooldown: 0,
    flash: 0,
    phase: rng() * Math.PI * 2,
  });
}

/** Advance the clock, regrow nodes, age messages, and keep the night stocked with wolves. */
export function stepWorld(world, dt, player) {
  world.time += dt;
  if (world.time >= DAY_LENGTH) {
    world.time -= DAY_LENGTH;
    world.day += 1;
    addMessage(world, `Day ${world.day} — you survived another night.`);
  }
  for (const node of world.nodes) {
    if (node.hp <= 0) {
      node.regrow = (node.regrow ?? 0) - dt;
      if (node.regrow <= 0) node.hp = node.maxHp;
    }
  }
  for (const msg of world.messages) msg.age += dt;
  world.messages = world.messages.filter((m) => m.age < 5);
  for (const wolf of world.wolves) {
    wolf.cooldown = Math.max(0, wolf.cooldown - dt);
    wolf.flash = Math.max(0, wolf.flash - dt);
  }
  if (isNight(world)) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0) {
      world.spawnTimer = 7;
      if (world.wolves.length < WOLF.maxAtNight) spawnWolf(world, player);
    }
  }
  // Dawn sends the wolves back to the treeline.
  if (!isNight(world) && world.wolves.length > 0 && dayProgress(world) < 0.02) {
    world.wolves = [];
    addMessage(world, 'The wolves melt back into the forest.');
  }
}

/** What a gather hit yields, and whether the node is spent. Returns null when out of range. */
export function gatherHit(world, node, player) {
  const d = Math.hypot(node.x - player.x, node.y - player.y);
  if (d > 110 || node.hp <= 0) return null;
  node.hp -= 1;
  if (node.hp > 0) return { spent: false, yield: null };
  node.regrow = GATHER.regrowSeconds;
  if (node.kind === NODE_TREE) {
    world.stats.wood += GATHER.treeWood;
    return { spent: true, yield: { wood: GATHER.treeWood } };
  }
  if (node.kind === NODE_ROCK) {
    world.stats.stone += GATHER.rockStone;
    return { spent: true, yield: { stone: GATHER.rockStone } };
  }
  world.stats.berries += GATHER.bushBerries;
  return { spent: true, yield: { berry: GATHER.bushBerries, fiber: GATHER.bushFiber } };
}

/** Try to build a structure; returns a message for the HUD. */
export function tryBuild(world, kind, inv, x, y) {
  const recipe = CRAFT[kind];
  if (!recipe) return 'Nothing to build.';
  for (const [item, need] of Object.entries(recipe)) {
    if (item === 'label' || item === 'key') continue;
    if ((inv[item] ?? 0) < need) return `Need ${need} ${item} for a ${recipe.label.toLowerCase()}.`;
  }
  for (const [item, need] of Object.entries(recipe)) {
    if (item === 'label' || item === 'key') continue;
    inv[item] -= need;
  }
  if (kind === 'campfire') {
    world.fires.push({ x, y, lit: true, age: 0 });
    world.stats.built += 1;
    return 'Campfire built — its light keeps wolves at bay.';
  }
  if (kind === 'wall') {
    world.walls.push({ x: x - 34, y: y - 8, w: 68, h: 16 });
    world.stats.built += 1;
    return 'Wooden wall raised.';
  }
  return 'Built.';
}
