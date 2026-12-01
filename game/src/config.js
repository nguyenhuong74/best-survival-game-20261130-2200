// Embervale — tuning numbers and colours, all in one place.
// The world is a fixed logical area; the renderer scales it to the window,
// so no rule below depends on the screen size.

export const WORLD = { width: 2400, height: 1600 };

export const VIEW = { width: 1280, height: 720 };

/** Fixed simulation step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** One full day/night cycle, in seconds. Day is the first 60%, night the rest. */
export const DAY_LENGTH = 150;
export const DAY_FRACTION = 0.6;

export const PLAYER = {
  radius: 16,
  walkSpeed: 210,
  runSpeed: 320,
  gatherRange: 78,
  swingSeconds: 0.42,
  swingArc: 1.9,
  axeDamage: 34,
};

export const NEEDS = {
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger points lost per second while walking; doubled while running. */
  hungerDrain: 0.55,
  /** Health lost per second while starving. */
  starveDrain: 2.5,
  /** Health regained per second while well fed (hunger above 70). */
  regenPerSecond: 1.2,
  berryHunger: 26,
  berryHealth: 6,
};

export const GATHER = {
  treeHits: 3,
  treeWood: 4,
  rockHits: 3,
  rockStone: 3,
  bushHits: 2,
  bushBerries: 3,
  bushFiber: 2,
  regrowSeconds: 45,
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: '1' },
  torch: { wood: 2, fiber: 1, label: 'Torch', key: '2' },
  wall: { wood: 4, label: 'Wooden wall', key: '3' },
};

export const WOLF = {
  radius: 15,
  speed: 165,
  nightSpeed: 195,
  damage: 11,
  health: 70,
  attackSeconds: 0.9,
  /** Wolves keep this far from a lit campfire. */
  fireKeepOut: 150,
  maxAtNight: 4,
};

export const FIRE = { lightRadius: 240, torchRadius: 150, flicker: 14 };

export const PALETTE = {
  grassA: '#5d8a46',
  grassB: '#547e3f',
  grassTuft: '#6b9a52',
  dirt: '#8a6b48',
  treeTrunk: '#6b4a2b',
  treeLeaf: '#2f6b2a',
  treeLeafLight: '#3f8a35',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  bush: '#2c5e2a',
  berry: '#d93a4e',
  pond: '#3f7fa8',
  pondEdge: '#2f6a8f',
  playerCloak: '#c96a2e',
  playerHood: '#8a4a1e',
  playerSkin: '#e8c39a',
  wolf: '#5a5f6b',
  wolfDark: '#3d414c',
  wolfEye: '#ffcf3f',
  fireCore: '#ffd23f',
  fireMid: '#ff7b2e',
  fireOuter: '#e53d1e',
  wallWood: '#9a6b3f',
  wallWoodDark: '#7a5230',
  night: '#0a1230',
  panel: 'rgba(12, 18, 26, 0.78)',
  panelEdge: 'rgba(255, 255, 255, 0.16)',
  text: '#f2f0e6',
  muted: '#b9bfae',
  danger: '#ff5a4e',
  good: '#7ed957',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best survival (days) is kept between visits (this browser only). */
export const BEST_KEY = 'embervale.bestDays';
