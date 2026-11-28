// The sea: the row its surface stands on and how fast that row climbs, which cells it reaches (a flood
// fill from the surface down through open air, so it pours down shafts and spreads sideways into
// tunnels), how full each cell looks while it pours in, and the ground it slowly eats.
import { AIR, BLOCKS, DISSOLVE, SEA } from './config.js';

export function createTide(world) {
  const w = world.width;
  const h = world.height;
  const reached = new Uint8Array(w * h); // 1 where the sea reaches
  const pressed = new Uint8Array(w * h); // 1 where solid ground meets the water and starts to go
  const fill = new Float32Array(w * h); // 0..1 how full the cell looks while the water pours in
  const soak = new Float32Array(w * h); // seconds the block in this cell has been under water
  const queue = new Int32Array(w * h);
  const flood = { time: 0, level: SEA.start, rows: 0, gap: SEA.first, wait: SEA.first, warning: 0, wetCells: 0, active: false };
  let dirty = true;
  let sinceFill = 1;

  const index = (x, y) => y * w + x;

  function reset() {
    reached.fill(0);
    pressed.fill(0);
    fill.fill(0);
    soak.fill(0);
    Object.assign(flood, { time: 0, level: SEA.start, rows: 0, gap: SEA.first, wait: SEA.first, warning: 0, wetCells: 0, active: false });
    dirty = true;
    sinceFill = 1;
    refresh();
  }

  /**
   * Work out which cells the sea stands in: a flood fill from the current surface row, down and
   * sideways through air only. Water never climbs, so anything sealed under the sea bed stays dry.
   */
  function refresh() {
    reached.fill(0);
    pressed.fill(0);
    if (!flood.active) {
      dirty = false;
      flood.wetCells = 0;
      return;
    }
    const row = Math.max(0, Math.min(h - 1, Math.floor(flood.level)));
    let tail = 0;
    for (let x = 0; x < w; x += 1) {
      if (world.get(x, row) !== AIR) continue;
      const i = row * w + x;
      if (reached[i]) continue;
      reached[i] = 1;
      queue[tail] = i;
      tail += 1;
    }
    let head = 0;
    while (head < tail) {
      const i = queue[head];
      head += 1;
      const x = i % w;
      const y = (i - x) / w;
      if (y + 1 < h) {
        const j = i + w;
        if (!reached[j] && world.get(x, y + 1) === AIR) {
          reached[j] = 1;
          queue[tail] = j;
          tail += 1;
        }
      }
      if (x > 0) {
        const j = i - 1;
        if (!reached[j] && world.get(x - 1, y) === AIR) {
          reached[j] = 1;
          queue[tail] = j;
          tail += 1;
        }
      }
      if (x < w - 1) {
        const j = i + 1;
        if (!reached[j] && world.get(x + 1, y) === AIR) {
          reached[j] = 1;
          queue[tail] = j;
          tail += 1;
        }
      }
    }
    // Solid ground the water stands against is submerged too: that is what crumbles.
    for (let k = 0; k < tail; k += 1) {
      const i = queue[k];
      const x = i % w;
      const y = (i - x) / w;
      const sides = [
        [x, y + 1],
        [x - 1, y],
        [x + 1, y],
      ];
      for (const [nx, ny] of sides) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const block = BLOCKS[world.get(nx, ny)];
        if (block.solid && !block.eternal) pressed[index(nx, ny)] = 1;
      }
    }
    flood.wetCells = tail;
    dirty = false;
  }

  /** Let the wet cells fill and the dry ones drain, so a newly opened tunnel visibly pours. */
  function pour(dt) {
    for (let i = 0; i < reached.length; i += 1) {
      const target = reached[i];
      const level = fill[i];
      if (target && level < 1) fill[i] = Math.min(1, level + dt * 2.6);
      else if (!target && level > 0) fill[i] = Math.max(0, level - dt * 4.5);
    }
  }

  /**
   * The ground under the sea crumbles: soft ground after a few seconds, chalk after a long soak. Returns
   * the cells it took, so the caller can throw a puff of their colour.
   */
  function dissolve(dt) {
    const eaten = [];
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = index(x, y);
        if (!pressed[i]) {
          soak[i] = 0;
          continue;
        }
        const block = BLOCKS[world.get(x, y)];
        if (!block.solid || block.eternal) {
          soak[i] = 0;
          continue;
        }
        soak[i] += dt;
        if (soak[i] >= (block.soft ? DISSOLVE.soft : DISSOLVE.stone)) {
          eaten.push([x, y, world.get(x, y)]);
          world.set(x, y, AIR);
          soak[i] = 0;
        }
      }
    }
    if (eaten.length > 0) dirty = true;
    return eaten;
  }

  /** One step of the sea: the clock, the climb, the fill and the crumbling ground. */
  function update(dt) {
    flood.time += dt;
    if (flood.warning > 0) flood.warning = Math.max(0, flood.warning - dt);
    if (!flood.active && flood.time >= SEA.grace) {
      flood.active = true;
      flood.warning = SEA.warning;
      dirty = true;
    }
    if (flood.active && flood.level > SEA.top) {
      flood.wait -= dt;
      if (flood.wait <= 0) {
        flood.level -= 1;
        flood.rows += 1;
        flood.gap = Math.max(SEA.quickest, flood.gap * SEA.accel);
        flood.wait = flood.gap;
        flood.warning = SEA.warning;
        dirty = true;
      }
    }
    sinceFill += dt;
    if (dirty || sinceFill >= 0.1) {
      refresh();
      sinceFill = 0;
    }
    pour(dt);
    const eaten = dissolve(dt);
    return { warning: flood.warning > 0, level: flood.level, rows: flood.rows, eaten };
  }

  /** Whether the sea stands in this cell. */
  function wet(x, y) {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return reached[index(x, y)] === 1;
  }

  /** How full a cell looks, 0..1: what the renderer paints. */
  function fillAt(x, y) {
    if (x < 0 || y < 0 || x >= w || y >= h) return 0;
    return fill[index(x, y)];
  }

  /** Jump the sea to a row (used by the screenshot scenes to skip the wait). */
  function setLevel(row) {
    flood.active = true;
    flood.time = SEA.grace;
    flood.level = row;
    flood.rows = Math.max(0, SEA.start - row); // the counter must tell the same story as the level
    flood.wait = flood.gap;
    dirty = true;
    refresh();
  }

  reset();
  return { flood, reset, update, wet, fillAt, setLevel };
}
