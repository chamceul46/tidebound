// The diver: a box that walks, jumps, falls and swims through the block grid, stopped by solid cells
// on each axis in turn, plus the reach test for which cell the mouse points at and the head cell the
// sea has to reach to take the diver's breath.
import { PLAYER } from './config.js';

export function createPlayer(world, tide) {
  const body = { x: 0, y: 0, vx: 0, vy: 0, onGround: false, facing: 1, inWater: false };

  function spawn(x) {
    body.x = x + 0.5 - PLAYER.width / 2;
    body.y = world.topAt(x) - PLAYER.height - 0.01;
    body.vx = 0;
    body.vy = 0;
    body.inWater = false;
  }

  function blocked(x, y) {
    const x0 = Math.floor(x);
    const x1 = Math.floor(x + PLAYER.width - 1e-4);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + PLAYER.height - 1e-4);
    for (let cy = y0; cy <= y1; cy += 1) for (let cx = x0; cx <= x1; cx += 1) if (world.solid(cx, cy)) return true;
    return false;
  }

  /** The cell the top of the head is in: where drowning is decided. */
  function headCell() {
    return { x: Math.floor(body.x + PLAYER.width / 2), y: Math.floor(body.y + 0.25) };
  }

  /** Advance one step with `move` (-1, 0, 1) and `jump`; water slows the walk and turns the jump into a swim. */
  function update(dt, move, jump) {
    const wet = tide.wet(Math.floor(body.x + PLAYER.width / 2), Math.floor(body.y + PLAYER.height * 0.5));
    body.inWater = wet;
    body.vx = move * PLAYER.speed * (wet ? PLAYER.waterSpeed : 1);
    if (move !== 0) body.facing = move;
    if (jump && wet) body.vy = -PLAYER.swim;
    else if (jump && body.onGround) body.vy = -PLAYER.jump;
    body.vy = Math.min(body.vy + PLAYER.gravity * (wet ? PLAYER.waterGravity : 1) * dt, wet ? PLAYER.waterFall : 30);

    const nx = body.x + body.vx * dt;
    if (!blocked(nx, body.y)) body.x = nx;
    else body.vx = 0;

    const ny = body.y + body.vy * dt;
    body.onGround = false;
    if (!blocked(body.x, ny)) body.y = ny;
    else {
      if (body.vy > 0) {
        body.y = Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001;
        body.onGround = true;
      } else body.y = Math.ceil(ny);
      body.vy = 0;
    }
    if (blocked(body.x, body.y)) body.y -= 1; // a block fell onto the diver: step up out of it
  }

  /** Whether a cell is within reach of the diver's middle. */
  function reaches(cx, cy) {
    const mx = body.x + PLAYER.width / 2;
    const my = body.y + PLAYER.height / 2;
    return Math.hypot(cx + 0.5 - mx, cy + 0.5 - my) <= PLAYER.reach;
  }

  /** Whether a cell overlaps the diver's box (no placing a block inside yourself). */
  function overlaps(cx, cy) {
    return cx + 1 > body.x && cx < body.x + PLAYER.width && cy + 1 > body.y && cy < body.y + PLAYER.height;
  }

  return { body, spawn, update, reaches, overlaps, headCell };
}
