// The block grid: generation from a seed (rolling hills over a loam crust and chalk, sand pockets,
// winding caves, a few driftwood pilings, the beacon on the highest hill and twelve sunstones), then
// reading, writing, digging, placing, and the sand that falls when nothing holds it up.
import { AIR, BEACON, BLOCKS, CHALK, DEEP, DRIFTWOOD, FALL_EVERY, LOAM, MOSS, SAND, SUNSTONE, SUNSTONES, WORLD } from './config.js';

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function createWorld(random) {
  const w = WORLD.width;
  const h = WORLD.height;
  const cells = new Uint8Array(w * h);
  const state = { cells, surface: new Int16Array(w), sunstones: [], beacon: null, caves: [], fallClock: 0 };

  const index = (x, y) => y * w + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : DEEP);
  const set = (x, y, id) => {
    if (inside(x, y)) cells[index(x, y)] = id;
  };
  const solid = (x, y) => BLOCKS[get(x, y)].solid;

  function generate() {
    cells.fill(AIR);
    state.sunstones.length = 0;
    state.caves.length = 0;
    state.beacon = null;
    state.fallClock = 0;

    // The ground: a drifting walk for the small rolls, then one deliberate hill and one deliberate
    // hollow, so every world has a high place for the beacon and a low place the sea reaches first.
    let drift = 0;
    for (let x = 0; x < w; x += 1) {
      drift = drift * 0.82 + (random() - 0.5) * 2.4;
      state.surface[x] = clamp(Math.round(WORLD.surface + drift), WORLD.surface - 4, WORLD.surface + 4);
    }
    const hillX = Math.floor(w * (0.5 + random() * 0.25));
    const hillH = 6 + Math.floor(random() * 3);
    const hillR = 8 + Math.floor(random() * 4);
    const lowX = Math.floor(w * (0.15 + random() * 0.25));
    const lowD = 3 + Math.floor(random() * 3);
    const lowR = 8 + Math.floor(random() * 4);
    for (let x = 0; x < w; x += 1) {
      const up = Math.max(0, 1 - Math.abs(x - hillX) / hillR);
      const down = Math.max(0, 1 - Math.abs(x - lowX) / lowR);
      state.surface[x] = clamp(state.surface[x] - Math.round(up * up * hillH) + Math.round(down * down * lowD), 5, h - 12);
    }
    for (let x = 0; x < w; x += 1) {
      const top = state.surface[x];
      for (let y = top; y < h; y += 1) {
        const depth = y - top;
        set(x, y, depth === 0 ? MOSS : depth < 4 ? LOAM : CHALK);
      }
      set(x, h - 1, DEEP);
    }

    // Caves: winding, two tiles tall, always well below the surface so the sea has somewhere to pour.
    for (let cave = 0; cave < 8; cave += 1) {
      let x = 2 + Math.floor(random() * (w - 4));
      let y = state.surface[x] + 5 + Math.floor(random() * 10);
      let heading = random() < 0.5 ? -1 : 1;
      const steps = 28 + Math.floor(random() * 34);
      for (let step = 0; step < steps; step += 1) {
        if (random() < 0.25) heading = random() < 0.5 ? -1 : 1;
        x = clamp(x + heading, 1, w - 2);
        if (random() < 0.4) y += random() < 0.5 ? -1 : 1;
        y = clamp(y, state.surface[x] + 4, h - 4);
        set(x, y, AIR);
        set(x, y - 1, AIR);
        state.caves.push([x, y]);
        state.caves.push([x, y - 1]);
      }
    }

    // Sand pockets in the crust: loose ground that slumps when the loam under it goes.
    for (let pocket = 0; pocket < 8; pocket += 1) {
      const cx = Math.floor(random() * w);
      const cy = state.surface[cx] + 3 + Math.floor(random() * 6);
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) if (get(cx + dx, cy + dy) === CHALK) set(cx + dx, cy + dy, SAND);
      }
    }

    // A few driftwood pilings left standing on the ground by an older sea.
    for (let piling = 0; piling < 5; piling += 1) {
      const cx = 2 + Math.floor(random() * (w - 5));
      const base = state.surface[cx] - 1;
      set(cx, base, DRIFTWOOD);
      if (random() < 0.6) set(cx, base - 1, DRIFTWOOD);
    }

    // The beacon: three tiles of glowing pylon on the highest ground in the world.
    let bx = 0;
    for (let x = 1; x < w; x += 1) if (state.surface[x] < state.surface[bx]) bx = x;
    bx = clamp(bx, 1, w - 2);
    const beaconTop = state.surface[bx] - 3;
    for (let y = beaconTop; y <= state.surface[bx] - 1; y += 1) set(bx, y, BEACON);
    state.beacon = { x: bx, top: beaconTop };

    /** Drop a sunstone into a cell that is open ground or solid rock; never over anything else. */
    function putSunstone(x, y) {
      if (state.sunstones.length >= SUNSTONES || !inside(x, y)) return false;
      const id = get(x, y);
      if (id !== AIR && id !== CHALK) return false;
      set(x, y, SUNSTONE);
      state.sunstones.push([x, y]);
      return true;
    }

    // Most of them out in the open: one on the highest ridge of each quarter of the world.
    for (let band = 0; band < 4; band += 1) {
      const from = Math.floor((band * w) / 4);
      const to = Math.floor(((band + 1) * w) / 4);
      let bestX = -1;
      for (let x = from; x < to; x += 1) {
        if (Math.abs(x - bx) < 2) continue;
        if (get(x, state.surface[x] - 1) !== AIR) continue;
        if (bestX === -1 || state.surface[x] < state.surface[bestX]) bestX = x;
      }
      if (bestX !== -1) putSunstone(bestX, state.surface[bestX] - 1);
    }

    // A few in the shallow caves, low enough to flood early: dive for them before the sea arrives.
    const caveSpots = state.caves.slice();
    for (let i = caveSpots.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      const swap = caveSpots[i];
      caveSpots[i] = caveSpots[j];
      caveSpots[j] = swap;
    }
    let shallow = 0;
    for (const [x, y] of caveSpots) {
      if (shallow >= 4) break;
      if (y - state.surface[x] > 12) continue;
      if (putSunstone(x, y)) shallow += 1;
    }

    // And a few buried deep in the chalk: eight to fifteen rows down, reachable on one lungful if the
    // diver goes straight for them.
    let deep = 0;
    for (let attempt = 0; attempt < 400 && deep < 4; attempt += 1) {
      const x = 2 + Math.floor(random() * (w - 4));
      const top = state.surface[x];
      const y = top + 8 + Math.floor(random() * 8);
      if (y > h - 3 || get(x, y) !== CHALK) continue;
      if (state.sunstones.some(([sx, sy]) => Math.abs(sx - x) < 3 && Math.abs(sy - y) < 3)) continue;
      if (putSunstone(x, y)) deep += 1;
    }

    // Whatever is left over finds a home in the chalk, so a world always hides all twelve.
    for (let attempt = 0; attempt < 4000 && state.sunstones.length < SUNSTONES; attempt += 1) {
      const x = 1 + Math.floor(random() * (w - 2));
      putSunstone(x, state.surface[x] + 3 + Math.floor(random() * (h - state.surface[x] - 6)));
    }
  }

  /** Dig the cell; returns the block that was there (moss digs out as loam), AIR when nothing was dug. */
  function dig(x, y) {
    const id = get(x, y);
    if (id === AIR || id === DEEP || id === SUNSTONE || id === BEACON || !inside(x, y)) return AIR;
    set(x, y, AIR);
    return id === MOSS ? LOAM : id;
  }

  /** Place block `id` in an empty cell; false when the cell is taken. */
  function place(x, y, id) {
    if (!inside(x, y) || get(x, y) !== AIR) return false;
    set(x, y, id);
    return true;
  }

  /** Every loose block with air under it drops one tile. Returns how many fell. */
  function settle(dt) {
    state.fallClock += dt;
    if (state.fallClock < FALL_EVERY) return 0;
    state.fallClock -= FALL_EVERY;
    let fell = 0;
    for (let y = h - 2; y >= 0; y -= 1) {
      for (let x = 0; x < w; x += 1) {
        const id = get(x, y);
        if (!BLOCKS[id].loose || get(x, y + 1) !== AIR) continue;
        set(x, y + 1, id);
        set(x, y, AIR);
        fell += 1;
      }
    }
    return fell;
  }

  /** The top solid cell of column x. */
  function topAt(x) {
    for (let y = 0; y < h; y += 1) if (solid(x, y)) return y;
    return h - 1;
  }

  generate();
  return { state, get, set, solid, dig, place, settle, topAt, generate, width: w, height: h };
}
