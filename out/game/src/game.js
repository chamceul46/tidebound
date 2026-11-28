// The rules of a run: the world, the diver and the sea, the sunstones gathered, the clock, the lungs,
// and how a run ends (all twelve sunstones carried to the beacon, or the tide taking the diver). One
// step advances the sea, the crumbling ground, the body, and the dig or place the mouse asked for.
import { AIR, BEACON, BLOCKS, BREATH, CHALK, HOTBAR, LOAM, PLAYER, SAND, SCORE, SUNSTONE, SUNSTONES, TILE, VIEW } from './config.js';
import { createWorld } from './world.js';
import { createTide } from './tide.js';
import { createPlayer } from './player.js';
import { createEffects } from './effects.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

export function createGame(random) {
  const world = createWorld(random);
  const tide = createTide(world);
  const player = createPlayer(world, tide);
  const effects = createEffects();
  const run = {
    mode: MODE_TITLE,
    time: 0,
    sunstones: 0,
    slot: 0,
    carried: { [LOAM]: 8, [SAND]: 4, [CHALK]: 0 },
    dug: 0,
    placed: 0,
    breath: BREATH,
    warning: false,
    rows: 0,
    message: '',
    cause: '',
    score: 0,
    splashes: 0,
    muted: false,
  };
  const camera = { x: 0, y: 0 };

  function reset() {
    world.generate();
    tide.reset();
    player.spawn(Math.floor(world.width / 2));
    Object.assign(run, {
      time: 0,
      sunstones: 0,
      slot: 0,
      carried: { [LOAM]: 8, [SAND]: 4, [CHALK]: 0 },
      dug: 0,
      placed: 0,
      breath: BREATH,
      warning: false,
      rows: 0,
      message: '',
      cause: '',
      score: 0,
      splashes: 0,
    });
    follow(1);
  }

  /** Ease the camera toward the diver, kept inside the world. */
  function follow(rate) {
    const b = player.body;
    const tx = (b.x + 0.4) * TILE - VIEW.width / 2;
    const ty = (b.y + 0.8) * TILE - VIEW.height / 2;
    camera.x += (tx - camera.x) * rate;
    camera.y += (ty - camera.y) * rate;
    camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, camera.x));
    camera.y = Math.max(0, Math.min(world.height * TILE - VIEW.height, camera.y));
  }

  /** The cell under a point of the screen. */
  function cellAt(px, py) {
    return { x: Math.floor((px + camera.x) / TILE), y: Math.floor((py + camera.y) / TILE) };
  }

  function digAt(cx, cy) {
    if (!player.reaches(cx, cy)) return false;
    const id = world.dig(cx, cy);
    if (id === AIR) return false;
    run.dug += 1;
    if (id in run.carried) run.carried[id] += 1;
    return true;
  }

  function placeAt(cx, cy) {
    const id = HOTBAR[run.slot];
    if (run.carried[id] <= 0 || !player.reaches(cx, cy) || player.overlaps(cx, cy)) return false;
    if (!world.place(cx, cy, id)) return false;
    run.carried[id] -= 1;
    run.placed += 1;
    return true;
  }

  /** Walk into a sunstone and it is yours. */
  function gather() {
    const b = player.body;
    const x0 = Math.floor(b.x);
    const x1 = Math.floor(b.x + PLAYER.width - 1e-4);
    const y0 = Math.floor(b.y);
    const y1 = Math.floor(b.y + PLAYER.height - 1e-4);
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (world.get(x, y) !== SUNSTONE) continue;
        world.set(x, y, AIR);
        run.sunstones += 1;
        run.message = run.sunstones === SUNSTONES ? 'The last sunstone: get to the beacon' : `Sunstone ${run.sunstones} of ${SUNSTONES}`;
      }
    }
  }

  /** Whether the diver is inside the beacon's pillar. */
  function onBeacon() {
    const b = player.body;
    const x0 = Math.floor(b.x);
    const x1 = Math.floor(b.x + PLAYER.width - 1e-4);
    const y0 = Math.floor(b.y);
    const y1 = Math.floor(b.y + PLAYER.height - 1e-4);
    for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) if (world.get(x, y) === BEACON) return true;
    return false;
  }

  function win() {
    run.mode = MODE_WON;
    run.cause = 'The beacon burns';
    run.score = run.sunstones * SCORE.sunstone + Math.max(0, Math.round(SCORE.par - run.time)) * SCORE.second;
  }

  function lose(reason) {
    run.mode = MODE_LOST;
    run.cause = reason;
    run.score = run.sunstones * SCORE.sunstone;
  }

  /** One step of play. */
  function step(dt, controls) {
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;
    const sea = tide.update(dt);
    run.warning = sea.warning;
    if (sea.rows > run.rows) effects.flashGauge();
    run.rows = sea.rows;
    for (const [x, y, id] of sea.eaten) {
      effects.puff(x + 0.5, y + 0.5, BLOCKS[id].color);
      const b = player.body;
      if (Math.abs(x - b.x) < 12 && Math.abs(y - b.y) < 11) effects.shakeAt(0.42);
    }
    world.settle(dt);
    const wasInWater = player.body.inWater;
    player.update(dt, controls.move, controls.jump);
    if (!wasInWater && player.body.inWater) {
      const b = player.body;
      effects.splash(b.x + PLAYER.width / 2, b.y + PLAYER.height * 0.75);
      run.splashes += 1;
    }
    gather();

    const head = player.headCell();
    if (tide.wet(head.x, head.y)) {
      run.breath = Math.max(0, run.breath - dt);
      if (run.breath <= 0) {
        lose('The tide took you');
        return;
      }
    } else run.breath = BREATH;

    if (controls.slot >= 0) run.slot = controls.slot;
    const cell = cellAt(controls.mouse.x, controls.mouse.y);
    if (controls.dig) digAt(cell.x, cell.y);
    if (controls.place) placeAt(cell.x, cell.y);

    if (onBeacon()) {
      if (run.sunstones >= SUNSTONES) win();
      else run.message = `The beacon is dark: ${SUNSTONES - run.sunstones} sunstones still out`;
    }
    effects.update(dt);
    follow(0.12);
  }

  reset();
  return { world, tide, player, run, camera, effects, reset, step, follow, cellAt, digAt, placeAt, blockName: (id) => BLOCKS[id].name };
}
