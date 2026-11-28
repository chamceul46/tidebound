// The screenshot scenes behind ?shot=start|play|end, each a real frame of this game. start is the title
// over a dry world; play stands the diver on a ridge with the sea halfway up and a sunstone still out;
// end is the win, with all twelve in hand at the beacon.
import { PLAYER, STEP, SUNSTONES } from './config.js';
import { MODE_PLAY, MODE_TITLE } from './game.js';

const IDLE = { move: 0, jump: false, slot: -1, dig: false, place: false, mouse: { x: 0, y: 0 } };

/** Hold the controls for `seconds` of play, stopping if the run ends. */
function play(game, seconds, controls) {
  for (let t = 0; t < seconds && game.run.mode === MODE_PLAY; t += STEP) game.step(STEP, { ...IDLE, ...controls });
}

/** Put the diver's feet on the ground at a column and snap the camera to them. */
function standAt(game, x) {
  const body = game.player.body;
  body.x = x + 0.5 - PLAYER.width / 2;
  body.y = game.world.topAt(x) - PLAYER.height - 0.01;
  body.vx = 0;
  body.vy = 0;
  game.follow(1);
}

/** The column near `x` whose ground is closest in height to `row`, for a shot that stands level. */
function levelColumn(game, x, row) {
  let best = x;
  let bestGap = Infinity;
  for (const offset of [-4, 4, -5, 5, -3, 3, -6, 6]) {
    const column = x + offset;
    if (column < 2 || column > game.world.width - 3) continue;
    const gap = Math.abs(game.world.topAt(column) - row);
    if (gap < bestGap) {
      bestGap = gap;
      best = column;
    }
  }
  return best;
}

/**
 * Set `game` to the named scene (start, play or end; any other name is start), returning the best
 * score the screen shows.
 */
export function stageShot(name, game) {
  game.reset();
  if (name !== 'play' && name !== 'end') {
    game.run.mode = MODE_TITLE;
    return 0;
  }
  game.run.mode = MODE_PLAY;
  play(game, 0.4, {});

  if (name === 'play') {
    // A sunstone lying on the surface near the middle of the world, the diver a few tiles along the
    // same ridge, the sea at the middle of the frame, and a few seconds of pour to fill it in.
    const world = game.world;
    const onSurface = world.state.sunstones.filter(([x, y]) => y === world.topAt(x) - 1 && y <= 13);
    const pool = onSurface.length > 0 ? onSurface : world.state.sunstones;
    const nearMiddle = (stone) => Math.abs(stone[0] - world.width / 2);
    const [sx, sy] = pool.reduce((best, stone) => (nearMiddle(stone) < nearMiddle(best) ? stone : best), pool[0]);
    standAt(game, levelColumn(game, sx, sy + 1));
    game.tide.setLevel(14);
    play(game, 6, {});
    // The clock reads where the sea really would be at that height: a minute and a half in.
    game.run.time = 96;
    return 0;
  }

  // The win: twelve sunstones in hand, the diver inside the beacon, an honest-looking clock.
  game.run.sunstones = SUNSTONES;
  game.run.time = 188;
  const beacon = game.world.state.beacon;
  standAt(game, beacon.x);
  game.player.body.y = beacon.top + 1.4;
  game.step(STEP, IDLE);
  return 0;
}
