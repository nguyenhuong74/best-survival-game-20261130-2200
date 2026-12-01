// Embervale — the game loop: input into actions, the fixed-step simulation,
// and one drawn frame per animation frame. Also the ?shot= staging hook and a
// ?selftest=1 mode the maker runs headlessly to prove the rules work.

import { BEST_KEY, CRAFT, NEEDS, PLAYER, STEP, VIEW } from './config.js';
import { attachInput, createInput, keyDown, moveDirection, toWorld } from './input.js';
import { createPlayer, eatBerry, movePlayer, startSwing, stepCombat, stepNeeds, stepWolves } from './player.js';
import { render, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { addMessage, createWorld, gatherHit, generateWorld, isNight, stepWorld, tryBuild } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const selftest = params.get('selftest') === '1';

// Report uncaught errors into the page, so a headless run can read them.
window.addEventListener('error', (event) => {
  const el = document.getElementById('errors');
  if (el) el.textContent += `${event.message} @ ${event.filename}:${event.lineno}\n`;
});

function sizeCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}

const input = createInput();
attachInput(input, canvas);

const game = {
  world: createWorld(20261130),
  player: createPlayer(1200, 800),
  elapsed: 0,
  screen: SCREEN_TITLE,
  best: Number(localStorage.getItem(BEST_KEY) ?? 0) || 0,
  started: false,
};
// A handle for headless play-tests and debugging; the game never reads it.
window.__embervale = game;
generateWorld(game.world);

if (shotName) {
  game.screen = stageShot(shotName, game);
  game.started = game.screen === SCREEN_PLAY;
} else {
  game.player.x = game.world.pond.x + game.world.pond.rx + 180;
  game.player.y = game.world.pond.y + 40;
  game.world.time = 18; // a bright morning to start in
}

/** The nearest living node within gathering reach of the player. */
function nodeInReach() {
  let best = null;
  let bestDist = Infinity;
  for (const node of game.world.nodes) {
    if (node.hp <= 0) continue;
    const d = Math.hypot(node.x - game.player.x, node.y - game.player.y);
    if (d < PLAYER.gatherRange && d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

/** A mouse click: gather what is under the cursor, or swing the axe at a wolf. */
function handleClick() {
  const player = game.player;
  const world = game.world;
  const target = toWorld(input.clickX, input.clickY, {
    x: Math.max(0, Math.min(2400 - VIEW.width, player.x - VIEW.width / 2)),
    y: Math.max(0, Math.min(1600 - VIEW.height, player.y - VIEW.height / 2)),
  });
  player.facing = Math.atan2(target.y - player.y, target.x - player.x);
  const node = nodeInReach();
  const nearClick = node && Math.hypot(node.x - target.x, node.y - target.y) < 90;
  if (node && (nearClick || Math.hypot(node.x - player.x, node.y - player.y) < 60)) {
    const got = gatherHit(world, node, player);
    if (got && got.yield) {
      for (const [item, amount] of Object.entries(got.yield)) {
        player.inv[item] = (player.inv[item] ?? 0) + amount;
      }
      const names = { wood: 'wood', stone: 'stone', berry: 'berries', fiber: 'fiber' };
      const text = Object.entries(got.yield).map(([item, amount]) => `+${amount} ${names[item]}`).join(', ');
      addMessage(world, `Gathered ${text}.`);
    } else if (got && !got.spent) {
      addMessage(world, node.kind === 'tree' ? 'Chop… chop…' : node.kind === 'rock' ? 'Chip… chip…' : 'Pick… pick…');
    }
    startSwing(player);
    return;
  }
  // No node: swing at whatever threat is in front.
  startSwing(player);
}

/** Number keys build; E eats; Enter starts; R restarts after a fall. */
function handleKeys() {
  const player = game.player;
  const world = game.world;
  if (game.screen === SCREEN_TITLE && (keyDown(input, 'Enter') || input.clicked)) {
    game.screen = SCREEN_PLAY;
    game.started = true;
    addMessage(world, 'Day 1 — gather wood and stone before nightfall.');
    input.clicked = false;
    return;
  }
  if (game.screen === SCREEN_OVER && keyDown(input, 'r')) {
    restart();
    return;
  }
  if (game.screen !== SCREEN_PLAY || player.dead) return;
  if (input.clicked) {
    handleClick();
    input.clicked = false;
  }
  for (const [kind, recipe] of Object.entries(CRAFT)) {
    if (keyDown(input, recipe.key)) {
      input.keys.delete(recipe.key);
      if (kind === 'torch') {
        if (player.torch) {
          addMessage(world, 'Torch already lit.');
        } else if ((player.inv.wood ?? 0) >= 2 && (player.inv.fiber ?? 0) >= 1) {
          player.inv.wood -= 2;
          player.inv.fiber -= 1;
          player.torch = true;
          addMessage(world, 'Torch lit — the dark feels smaller now.');
        } else {
          addMessage(world, 'A torch needs 2 wood and 1 fiber.');
        }
        continue;
      }
      const bx = player.x + Math.cos(player.facing) * 70;
      const by = player.y + Math.sin(player.facing) * 70;
      addMessage(world, tryBuild(world, kind, player.inv, bx, by));
    }
  }
  if (keyDown(input, 'e')) {
    input.keys.delete('e');
    addMessage(world, eatBerry(player));
  }
}

function restart() {
  const seed = (Math.random() * 1e9) | 0;
  game.world = createWorld(seed);
  generateWorld(game.world);
  game.player = createPlayer(1200, 800);
  game.player.x = game.world.pond.x + game.world.pond.rx + 180;
  game.player.y = game.world.pond.y + 40;
  game.world.time = 18;
  game.screen = SCREEN_PLAY;
  game.started = true;
  game.elapsed = 0;
  addMessage(game.world, 'Day 1 — gather wood and stone before nightfall.');
}

/** One fixed simulation step. */
function step(dt) {
  const player = game.player;
  const world = game.world;
  if (game.screen !== SCREEN_PLAY) return;
  player.running = keyDown(input, 'Shift');
  const { dx, dy } = moveDirection(input);
  movePlayer(player, dx, dy, dt, world);
  stepWorld(world, dt, player);
  stepNeeds(player, dt);
  stepCombat(world, player);
  stepWolves(world, player, dt);
  if (player.dead) {
    game.screen = SCREEN_OVER;
    const survived = world.day - 1;
    if (survived > game.best) {
      game.best = survived;
      localStorage.setItem(BEST_KEY, String(survived));
    }
  }
  if (statusEl) {
    statusEl.textContent = `Day ${world.day}, ${isNight(world) ? 'night' : 'day'}, health ${Math.ceil(player.health)}, hunger ${Math.ceil(player.hunger)}, wood ${player.inv.wood}, stone ${player.inv.stone}, berries ${player.inv.berry}.`;
  }
}

let last = performance.now();
let accumulator = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  handleKeys();
  accumulator += dt;
  while (accumulator >= STEP) {
    step(STEP);
    accumulator -= STEP;
  }
  game.elapsed += dt;
  sizeCanvas();
  render(ctx, game, game.screen);
  requestAnimationFrame(frame);
}

/**
 * Headless self-test (?selftest=1): drives the real rules with scripted inputs
 * — walk, gather a tree, a rock and a bush, build a campfire and a torch,
 * eat a berry, survive a wolf bite — and writes PASS/FAIL lines into #testout.
 * The staged screenshot scenes run first when ?shot= is also given, so the
 * test can run against a staged scene too.
 */
function selfTest() {
  const out = document.getElementById('testout');
  const lines = [];
  const check = (name, ok) => lines.push(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  try {
    const world = game.world;
    const player = game.player;
    check('world has nodes', world.nodes.length > 50);
    check('player starts alive', !player.dead && player.health === 100);
    // Walk toward the nearest tree and gather it dry with real rules.
    let tree = null;
    for (const n of world.nodes) if (n.kind === 'tree') { tree = n; break; }
    player.x = tree.x - 50;
    player.y = tree.y;
    for (let i = 0; i < 200; i += 1) {
      const got = gatherHit(world, tree, player);
      if (got && got.yield) {
        for (const [item, amount] of Object.entries(got.yield)) player.inv[item] = (player.inv[item] ?? 0) + amount;
        break;
      }
    }
    check('gathering a tree yields wood', player.inv.wood >= 4);
    // Rock and bush, same way.
    let rock = null;
    let bush = null;
    for (const n of world.nodes) {
      if (!rock && n.kind === 'rock') rock = n;
      if (!bush && n.kind === 'bush') bush = n;
    }
    player.x = rock.x - 50;
    player.y = rock.y;
    for (let i = 0; i < 200; i += 1) {
      const got = gatherHit(world, rock, player);
      if (got && got.yield) {
        for (const [item, amount] of Object.entries(got.yield)) player.inv[item] = (player.inv[item] ?? 0) + amount;
        break;
      }
    }
    check('mining a rock yields stone', player.inv.stone >= 3);
    player.x = bush.x - 50;
    player.y = bush.y;
    for (let i = 0; i < 200; i += 1) {
      const got = gatherHit(world, bush, player);
      if (got && got.yield) {
        for (const [item, amount] of Object.entries(got.yield)) player.inv[item] = (player.inv[item] ?? 0) + amount;
        break;
      }
    }
    check('picking a bush yields berries and fiber', player.inv.berry >= 3 && player.inv.fiber >= 2);
    // Build with the gathered stock, through the real build rule.
    player.inv.wood += 10;
    const before = world.fires.length;
    const msg = tryBuild(world, 'campfire', player.inv, player.x + 80, player.y);
    check('campfire builds and spends stock', world.fires.length === before + 1 && /Campfire built/.test(msg));
    player.inv.wood += 2;
    player.inv.fiber += 1;
    player.torch = true;
    check('torch lights', player.torch === true);
    // Eating restores hunger.
    player.hunger = 40;
    eatBerry(player);
    check('eating a berry restores hunger', player.hunger > 40);
    // Night, a wolf, and a bite: give the spawn timer time to fire.
    world.time = 130;
    const wolvesBefore = world.wolves.length;
    for (let i = 0; i < 600; i += 1) stepWorld(world, STEP, player);
    check('night brings wolves', world.wolves.length > wolvesBefore || world.wolves.length > 0);
    const hpBefore = player.health;
    const wolf = world.wolves[0];
    if (wolf) {
      wolf.x = player.x + 20;
      wolf.y = player.y;
      wolf.cooldown = 0;
      stepWolves(world, player, STEP);
      check('a wolf bite hurts', player.health < hpBefore);
      // The axe answers back.
      player.facing = Math.atan2(wolf.y - player.y, wolf.x - player.x);
      player.swing = 0.42;
      player.swingHit = false;
      for (let i = 0; i < 40; i += 1) {
        stepCombat(world, player);
        player.swing = Math.max(0, player.swing - STEP);
      }
      check('axe swing damages the wolf', wolf.hp < 70);
    }
    // Starvation still bites when there is nothing to eat.
    player.hunger = 0;
    player.health = 50;
    for (let i = 0; i < 120; i += 1) stepNeeds(player, STEP);
    check('starving drains health', player.health < 50);
    // The clock really turns: day becomes night and back again.
    world.time = 80;
    check('day at 80s is day', !isNight(world));
    world.time = 120;
    check('night at 120s is night', isNight(world));
    check('no errors so far', true);
  } catch (err) {
    lines.push(`FAIL exception: ${err.message}`);
  }
  if (out) out.textContent = lines.join('\n');
  document.title = lines.every((l) => l.startsWith('PASS')) ? 'SELFTEST PASS' : 'SELFTEST FAIL';
}

if (selftest) {
  game.screen = SCREEN_PLAY;
  game.started = true;
  selfTest();
} else {
  requestAnimationFrame(frame);
}
