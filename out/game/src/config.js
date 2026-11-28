// Every tuning number of TIDEBOUND in one place: the world's size, the blocks the ground is made of,
// the diver's body, the sea that eats the ground and the air in the diver's lungs. Tiles are the unit
// of length; seconds the unit of time.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** The drawing surface, in pixels; the canvas is scaled to the window. */
export const VIEW = { width: 1280, height: 720 };
/** One tile on screen, in pixels. */
export const TILE = 32;
/** The world, in tiles. `surface` is the row the rolling ground is generated around. */
export const WORLD = { width: 72, height: 44, surface: 14 };
/** How many sunstones a world hides. */
export const SUNSTONES = 12;

/**
 * The tide: the sea sleeps through the grace period, then its surface climbs one row at a time, each
 * row a little quicker than the last. `start` sits on the deepest hollow floor, so the hollows flood
 * first and the hills stand out of the water longest. Balanced so a careful run wins in three to four
 * minutes: the deep sunstones are a first-minute dive, the beacon hill stays dry for about two and a
 * half minutes, and the world is only fully under at around four and a half.
 */
export const SEA = {
  start: 18,
  top: -4,
  grace: 45,
  first: 14,
  quickest: 8,
  accel: 0.97,
  warning: 1.4,
};

/** Seconds a block lasts under water before it crumbles. Soft ground goes long before stone does. */
export const DISSOLVE = { soft: 6, stone: 20 };

/** Seconds the diver's lungs last under water: a dive to a deep sunstone and back, with little spare. */
export const BREATH = 8;

/** What a sunstone is worth, what a second of time is worth, and the time a win is scored against. */
export const SCORE = { sunstone: 100, second: 5, par: 240 };

/** Every this many seconds each loose block with air under it falls one tile. */
export const FALL_EVERY = 0.12;

export const AIR = 0;
export const MOSS = 1;
export const LOAM = 2;
export const CHALK = 3;
export const SAND = 4;
export const DRIFTWOOD = 5;
export const SUNSTONE = 6;
export const BEACON = 7;
export const DEEP = 8;

/**
 * Each block kind: its name, its flat colour, whether it is solid, whether it falls when nothing holds
 * it, whether water eats it quickly (`soft`), and whether it is eternal.
 */
export const BLOCKS = [
  { name: 'Air', color: null, solid: false, loose: false, soft: false, eternal: true },
  { name: 'Moss', color: '#4c8f63', solid: true, loose: false, soft: true, eternal: false },
  { name: 'Loam', color: '#7d5638', solid: true, loose: false, soft: true, eternal: false },
  { name: 'Chalk', color: '#93a0ad', solid: true, loose: false, soft: false, eternal: false },
  { name: 'Sand', color: '#cfb97e', solid: true, loose: true, soft: true, eternal: false },
  { name: 'Driftwood', color: '#8d6b4b', solid: true, loose: false, soft: true, eternal: false },
  { name: 'Sunstone', color: '#ffc94d', solid: false, loose: false, soft: false, eternal: true },
  { name: 'Beacon', color: '#6de7c8', solid: false, loose: false, soft: false, eternal: true },
  { name: 'Deeprock', color: '#212530', solid: true, loose: false, soft: false, eternal: true },
];

/** The blocks the diver can place, in hotbar order (keys 1 to 3); moss digs out as loam. */
export const HOTBAR = [LOAM, SAND, CHALK];

export const PLAYER = {
  width: 0.75,
  height: 1.7,
  speed: 6,
  jump: 11.5,
  gravity: 32,
  reach: 4.5,
  swim: 6.4,
  waterGravity: 0.2,
  waterSpeed: 0.65,
  waterFall: 7,
};
export const BEST_KEY = 'tidebound-best';
