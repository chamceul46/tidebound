// Drawing: a procedural texture for every block, shaded darker the deeper it sits; the sea, its animated
// surface and the mist over it; the diver, the crumbling ground's particles and the screen shake; the HUD
// (sunstones, clock, flood gauge, lungs) and the title, pause, win and drowned screens over the world.
import { AIR, BEACON, BLOCKS, BREATH, CHALK, DEEP, DRIFTWOOD, HOTBAR, LOAM, MOSS, PLAYER, SAND, SEA, SUNSTONE, TILE, VIEW } from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const SKY_DAY = ['#101d33', '#274a5f', '#3e6b74'];
const SKY_STORM = ['#05080f', '#16232e', '#243a44'];

export function formatTime(seconds) {
  const s = Math.floor(seconds);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** A tiny seeded generator, so a block's texture is the same every run and every seed. */
function seeded(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rgbOf(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** `hex` moved toward white (up to +1) or black (down to -1). */
function shade(hex, amount) {
  const [r, g, b] = rgbOf(hex);
  const mix = (v) => Math.round(Math.max(0, Math.min(255, amount >= 0 ? v + (255 - v) * amount : v * (1 + amount))));
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

/** Between two hex colours. */
function blend(a, b, t) {
  const [r1, g1, b1] = rgbOf(a);
  const [r2, g2, b2] = rgbOf(b);
  const mix = (x, y) => Math.round(x + (y - x) * t);
  return `rgb(${mix(r1, r2)}, ${mix(g1, g2)}, ${mix(b1, b2)})`;
}

/** One tile's face, painted once into an offscreen canvas: speckles, grain, strata. */
function makeTexture(id) {
  const size = TILE;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d');
  const base = BLOCKS[id].color;
  const random = seeded(id * 7919 + 13);
  c.fillStyle = base;
  c.fillRect(0, 0, size, size);

  const speckle = (count, min, max, spread) => {
    for (let i = 0; i < count; i += 1) {
      c.fillStyle = shade(base, (random() - 0.5) * spread);
      const w = min + Math.floor(random() * max);
      c.fillRect(Math.floor(random() * size), Math.floor(random() * size), w, w);
    }
  };

  if (id === MOSS) {
    c.fillStyle = shade(base, 0.18);
    c.fillRect(0, 0, size, 4);
    for (let i = 0; i < 26; i += 1) {
      c.fillStyle = shade(base, random() < 0.5 ? 0.28 : -0.24);
      const x = Math.floor(random() * size);
      c.fillRect(x, 1 + Math.floor(random() * 4), 1, 2 + Math.floor(random() * 3));
    }
    speckle(30, 1, 3, 0.34);
  } else if (id === LOAM) {
    speckle(58, 1, 3, 0.4);
    for (let i = 0; i < 8; i += 1) {
      c.fillStyle = shade(base, -0.3);
      c.fillRect(Math.floor(random() * (size - 4)), Math.floor(random() * (size - 4)), 3, 2);
    }
  } else if (id === CHALK) {
    for (let band = 0; band < 5; band += 1) {
      c.fillStyle = shade(base, band % 2 === 0 ? -0.16 : 0.1);
      c.fillRect(0, Math.floor(random() * size), size, 1 + Math.floor(random() * 2));
    }
    speckle(40, 1, 2, 0.26);
    c.fillStyle = shade(base, -0.28);
    c.fillRect(6 + Math.floor(random() * 8), 8, 1, 10);
  } else if (id === SAND) {
    speckle(95, 1, 2, 0.3);
    for (let i = 0; i < 14; i += 1) {
      c.fillStyle = shade(base, 0.24);
      c.fillRect(Math.floor(random() * size), Math.floor(random() * size), 1, 1);
    }
  } else if (id === DRIFTWOOD) {
    for (let line = 0; line < 5; line += 1) {
      const x = 3 + line * 6 + Math.floor(random() * 3);
      c.fillStyle = shade(base, line % 2 === 0 ? -0.24 : 0.16);
      for (let y = 0; y < size; y += 3) c.fillRect(x + Math.round(Math.sin(y * 0.4 + line) * 1.5), y, 1, 3);
    }
    c.fillStyle = shade(base, -0.34);
    c.beginPath();
    c.ellipse(11, 21, 3, 2, 0, 0, Math.PI * 2);
    c.fill();
  } else if (id === DEEP) {
    speckle(34, 1, 3, 0.5);
    c.fillStyle = shade(base, 0.14);
    c.fillRect(0, 14, size, 1);
  }

  c.strokeStyle = 'rgba(0, 0, 0, 0.14)';
  c.lineWidth = 1;
  c.strokeRect(0.5, 0.5, size - 1, size - 1);
  return canvas;
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d');
  const textures = [];
  for (const id of [MOSS, LOAM, CHALK, SAND, DRIFTWOOD, DEEP]) textures[id] = makeTexture(id);

  function drawSky(rise) {
    const sky = g.createLinearGradient(0, 0, 0, VIEW.height);
    sky.addColorStop(0, blend(SKY_DAY[0], SKY_STORM[0], rise));
    sky.addColorStop(0.52, blend(SKY_DAY[1], SKY_STORM[1], rise));
    sky.addColorStop(1, blend(SKY_DAY[2], SKY_STORM[2], rise));
    g.fillStyle = sky;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    const glow = g.createRadialGradient(VIEW.width * 0.76, 96, 8, VIEW.width * 0.76, 96, 260);
    glow.addColorStop(0, `rgba(255, 214, 150, ${0.5 * (1 - rise * 0.85)})`);
    glow.addColorStop(0.45, `rgba(150, 190, 205, ${0.18 * rise})`);
    glow.addColorStop(1, 'rgba(255, 214, 150, 0)');
    g.fillStyle = glow;
    g.fillRect(VIEW.width * 0.76 - 280, 0, 560, 400);
  }

  function drawTiles(game, time) {
    const { world, camera } = game;
    const surface = world.state.surface;
    const x0 = Math.floor(camera.x / TILE);
    const y0 = Math.floor(camera.y / TILE);
    for (let y = y0; y <= y0 + VIEW.height / TILE + 1; y += 1) {
      for (let x = x0; x <= x0 + VIEW.width / TILE + 1; x += 1) {
        const id = world.get(x, y);
        if (id === AIR) continue;
        const sx = Math.round(x * TILE - camera.x);
        const sy = Math.round(y * TILE - camera.y);
        if (id === SUNSTONE) {
          drawSunstone(sx, sy, time, x, y);
          continue;
        }
        if (id === BEACON) {
          drawBeaconCell(sx, sy, time);
          continue;
        }
        g.drawImage(textures[id], sx, sy);
        const depth = y - (surface[x] ?? y);
        if (depth > 0) {
          g.fillStyle = `rgba(4, 10, 18, ${Math.min(0.52, depth * 0.042)})`;
          g.fillRect(sx, sy, TILE, TILE);
        }
      }
    }
  }

  function drawSunstone(sx, sy, time, x, y) {
    const pulse = 0.6 + 0.4 * Math.sin(time * 3 + x * 0.9 + y * 0.4);
    const cx = sx + TILE / 2;
    const cy = sy + TILE / 2;
    const halo = g.createRadialGradient(cx, cy, 2, cx, cy, TILE * 1.6);
    halo.addColorStop(0, `rgba(255, 206, 92, ${0.55 * pulse})`);
    halo.addColorStop(1, 'rgba(255, 206, 92, 0)');
    g.fillStyle = halo;
    g.fillRect(cx - TILE * 1.6, cy - TILE * 1.6, TILE * 3.2, TILE * 3.2);
    g.fillStyle = '#ffdf8a';
    g.beginPath();
    g.moveTo(cx, cy - 11);
    g.lineTo(cx + 9, cy);
    g.lineTo(cx, cy + 11);
    g.lineTo(cx - 9, cy);
    g.closePath();
    g.fill();
    g.fillStyle = '#fff6d8';
    g.fillRect(cx - 2, cy - 4, 4, 4);
    for (let i = 0; i < 3; i += 1) {
      const spark = Math.sin(time * 5 + i * 2.1 + x) * 0.5 + 0.5;
      if (spark < 0.55) continue;
      g.fillStyle = `rgba(255, 250, 220, ${(spark - 0.55) * 2})`;
      g.fillRect(cx - 12 + i * 12, cy - 12 + ((i * 7) % 24), 2, 2);
    }
  }

  function drawBeaconCell(sx, sy, time) {
    const pulse = 0.55 + 0.45 * Math.sin(time * 2.4);
    g.fillStyle = '#1d3c3c';
    g.fillRect(sx + 4, sy, TILE - 8, TILE);
    g.fillStyle = `rgba(109, 231, 200, ${0.7 + 0.3 * pulse})`;
    g.fillRect(sx + 10, sy + 2, TILE - 20, TILE - 4);
    g.fillStyle = 'rgba(180, 255, 238, 0.5)';
    g.fillRect(sx + 14, sy + 6, 4, TILE - 12);
  }

  function drawBeaconLight(game, time) {
    const { world, camera } = game;
    const beacon = world.state.beacon;
    if (!beacon) return;
    const cx = beacon.x * TILE + TILE / 2 - camera.x;
    const topY = beacon.top * TILE - camera.y;
    const beam = g.createLinearGradient(cx, topY - 360, cx, topY);
    beam.addColorStop(0, 'rgba(109, 231, 200, 0)');
    beam.addColorStop(1, `rgba(109, 231, 200, ${0.22 + 0.08 * Math.sin(time * 2)})`);
    g.fillStyle = beam;
    g.fillRect(cx - TILE * 0.9, topY - 360, TILE * 1.8, 360);
  }

  function drawSea(game, time) {
    const { camera, tide } = game;
    const x0 = Math.floor(camera.x / TILE) - 1;
    const y0 = Math.floor(camera.y / TILE) - 1;
    const x1 = x0 + VIEW.width / TILE + 2;
    const y1 = y0 + VIEW.height / TILE + 2;
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) {
        const fullness = tide.fillAt(x, y);
        if (fullness <= 0.01) continue;
        const sx = Math.round(x * TILE - camera.x);
        const sy = Math.round(y * TILE - camera.y);
        const height = TILE * fullness;
        g.fillStyle = 'rgba(48, 132, 172, 0.52)';
        g.fillRect(sx, sy + TILE - height, TILE, height);
        g.fillStyle = 'rgba(96, 186, 214, 0.16)';
        g.fillRect(sx, sy + TILE - height, TILE, Math.min(8, height));
      }
    }

    // The surface: a gentle sine along the open sea's own surface row, broken wherever the water's top is
    // somewhere else (under an overhang, or down a shaft), so no spike cuts across the flooded ground.
    const surfaceRow = Math.floor(tide.flood.level);
    const runs = [];
    let run = [];
    for (let x = x0; x <= x1; x += 1) {
      let top = -1;
      for (let y = y0; y <= y1; y += 1) {
        if (tide.fillAt(x, y) >= 0.55) {
          top = y;
          break;
        }
      }
      if (top === surfaceRow) {
        const sx = Math.round(x * TILE - camera.x);
        const height = TILE * tide.fillAt(x, top);
        const sy = top * TILE + TILE - height - camera.y;
        run.push({ x: sx, y: sy + Math.sin(sx * 0.014 + time * 1.6) * 2.2 });
      } else if (run.length > 0) {
        runs.push(run);
        run = [];
      }
    }
    if (run.length > 0) runs.push(run);
    for (const points of runs) {
      if (points.length < 2) continue;
      g.strokeStyle = 'rgba(178, 238, 248, 0.6)';
      g.lineWidth = 2.5;
      g.beginPath();
      points.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
      g.stroke();
      g.strokeStyle = 'rgba(226, 252, 255, 0.22)';
      g.lineWidth = 1;
      g.beginPath();
      points.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y + 4) : g.lineTo(p.x, p.y + 4)));
      g.stroke();
    }
  }

  /** Faint mist and bubbles rising off the flood, so the sea reads as alive and cold. */
  function drawMist(game, time) {
    const { tide, camera } = game;
    if (!tide.flood.active) return;
    const seaY = tide.flood.level * TILE - camera.y;
    if (seaY < -160 || seaY > VIEW.height + 160) return;
    for (let i = 0; i < 34; i += 1) {
      const phase = (time * 0.11 + hash(i * 7 + 5)) % 1;
      const x = hash(i * 3 + 1) * VIEW.width + Math.sin(time * 0.55 + i) * 26;
      const y = seaY - phase * 150 + 6;
      const radius = (10 + hash(i + 11) * 24) * (0.45 + phase * 0.8);
      const alpha = (1 - phase) * 0.1;
      g.fillStyle = `rgba(196, 232, 242, ${alpha})`;
      g.beginPath();
      g.arc(x, y, radius, 0, Math.PI * 2);
      g.fill();
    }
  }

  function drawParticles(game) {
    const { particles } = game.effects;
    const { camera } = game;
    for (const p of particles) {
      const alpha = Math.max(0, Math.min(1, p.life / p.max));
      g.globalAlpha = alpha * 0.9;
      g.fillStyle = p.color;
      const size = Math.max(1, p.size * (0.4 + alpha * 0.8));
      g.fillRect(p.x * TILE - camera.x - size / 2, p.y * TILE - camera.y - size / 2, size, size);
    }
    g.globalAlpha = 1;
  }

  function drawPlayer(game) {
    const b = game.player.body;
    const px = b.x * TILE - game.camera.x;
    const py = b.y * TILE - game.camera.y;
    g.fillStyle = '#e8f1f4';
    g.fillRect(px, py, PLAYER.width * TILE, PLAYER.height * TILE);
    g.fillStyle = '#2f7f96';
    g.fillRect(px + 4, py + PLAYER.height * TILE * 0.55, PLAYER.width * TILE - 8, PLAYER.height * TILE * 0.4);
    g.fillStyle = '#132029';
    g.fillRect(px + (b.facing > 0 ? PLAYER.width * TILE - 8 : 4), py + 8, 4, 4);
  }

  function drawAim(game, mouse) {
    const cell = game.cellAt(mouse.x, mouse.y);
    if (!game.player.reaches(cell.x, cell.y)) return;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.strokeRect(cell.x * TILE - game.camera.x + 1, cell.y * TILE - game.camera.y + 1, TILE - 2, TILE - 2);
  }

  function drawGauge(game) {
    const { run, tide, player, world } = game;
    const x = VIEW.width - 56;
    const top = 96;
    const bottom = VIEW.height - 96;
    const span = bottom - top;
    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    const seaHeight = clamp01((world.height - tide.flood.level) / world.height);
    const flash = game.effects.gaugeFlash;

    if (flash > 0) {
      g.fillStyle = `rgba(255, 209, 102, ${0.18 * flash})`;
      g.fillRect(x - 6, top - 6, 34, span + 12);
    }
    g.fillStyle = 'rgba(6, 16, 26, 0.55)';
    g.fillRect(x, top, 22, span);
    g.fillStyle = 'rgba(64, 170, 205, 0.9)';
    g.fillRect(x + 2, bottom - seaHeight * span, 18, seaHeight * span);
    g.strokeStyle = flash > 0 ? `rgba(255, 209, 102, ${0.4 + 0.6 * flash})` : 'rgba(255, 255, 255, 0.35)';
    g.lineWidth = flash > 0 ? 2 : 1;
    g.strokeRect(x + 0.5, top + 0.5, 21, span);

    const diverHeight = clamp01((world.height - player.body.y) / world.height);
    const markerY = bottom - diverHeight * span;
    g.fillStyle = '#ffd166';
    g.beginPath();
    g.moveTo(x - 8, markerY);
    g.lineTo(x - 1, markerY - 6);
    g.lineTo(x - 1, markerY + 6);
    g.closePath();
    g.fill();

    g.fillStyle = 'rgba(230, 244, 248, 0.85)';
    g.font = `11px ${FONT}`;
    g.textAlign = 'center';
    g.fillText('TIDE', x + 11, top - 10);
    g.textAlign = 'left';
  }

  function drawBreath(game) {
    const { run } = game;
    if (run.breath >= BREATH) return;
    const ratio = run.breath / BREATH;
    const width = 220;
    const x = VIEW.width / 2 - width / 2;
    const y = VIEW.height - 118;
    g.fillStyle = 'rgba(0, 0, 0, 0.45)';
    g.fillRect(x - 2, y - 2, width + 4, 16);
    g.fillStyle = ratio > 0.5 ? '#6de7c8' : ratio > 0.25 ? '#ffd166' : '#ff6b57';
    g.fillRect(x, y, width * ratio, 12);
    g.fillStyle = 'rgba(255, 255, 255, 0.8)';
    g.font = `12px ${FONT}`;
    g.textAlign = 'center';
    g.fillText('BREATH', VIEW.width / 2, y - 8);
    g.textAlign = 'left';
  }

  function drawHud(game) {
    const { run, tide } = game;
    g.fillStyle = '#ffffff';
    g.font = `bold 22px ${FONT}`;
    g.textAlign = 'left';
    g.fillText(`Sunstones ${run.sunstones} / 12    Time ${formatTime(run.time)}`, 20, 36);
    g.font = `15px ${FONT}`;
    g.fillStyle = 'rgba(224, 240, 244, 0.85)';
    g.fillText(tide.flood.active ? `The sea climbs: ${tide.flood.rows} rows up` : 'The tide is still sleeping', 20, 60);

    if (run.warning) {
      const flash = 0.45 + 0.55 * Math.abs(Math.sin(run.time * 5));
      g.textAlign = 'center';
      g.font = `bold 30px ${FONT}`;
      g.fillStyle = `rgba(255, 209, 102, ${flash})`;
      g.fillText('THE TIDE IS COMING', VIEW.width / 2, 168);
      g.textAlign = 'left';
    }

    HOTBAR.forEach((id, i) => {
      const x = VIEW.width / 2 - 96 + i * 64;
      const y = VIEW.height - 72;
      g.fillStyle = 'rgba(0, 0, 0, 0.5)';
      g.fillRect(x, y, 56, 56);
      g.drawImage(textures[id], x + 12, y + 8, 32, 32);
      g.strokeStyle = i === run.slot ? '#ffffff' : '#555555';
      g.lineWidth = 3;
      g.strokeRect(x, y, 56, 56);
      g.fillStyle = '#ffffff';
      g.font = `14px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(String(run.carried[id]), x + 28, y + 54);
    });
    g.textAlign = 'left';

    if (run.message) {
      g.textAlign = 'center';
      g.font = `bold 20px ${FONT}`;
      g.fillStyle = 'rgba(255, 244, 214, 0.95)';
      g.fillText(run.message, VIEW.width / 2, 110);
      g.textAlign = 'left';
    }

    g.font = `13px ${FONT}`;
    g.fillStyle = run.muted ? 'rgba(255, 157, 136, 0.9)' : 'rgba(200, 224, 232, 0.6)';
    g.fillText(run.muted ? 'M: muted' : 'M: sound on', 20, VIEW.height - 22);

    drawGauge(game);
    drawBreath(game);
  }

  function card(lines, shadeColor) {
    g.fillStyle = shadeColor ?? 'rgba(4, 12, 20, 0.72)';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    g.textAlign = 'center';
    lines.forEach(([text, size, y, color]) => {
      g.fillStyle = color ?? '#ffffff';
      g.font = `${size >= 40 ? 'bold ' : ''}${size}px ${FONT}`;
      g.fillText(text, VIEW.width / 2, y);
    });
    g.textAlign = 'left';
  }

  /** Paint the whole frame for `game` in its mode, `best` the best score kept (0 for none). */
  function draw(game, mouse, best) {
    const { run, tide, effects } = game;
    const rise = Math.max(0, Math.min(1, (SEA.start - tide.flood.level) / (SEA.start - SEA.top)));
    drawSky(rise);

    const offset = effects.shakeOffset(run.time);
    g.save();
    g.translate(offset.x, offset.y);
    drawTiles(game, run.time);
    drawBeaconLight(game, run.time);
    drawSea(game, run.time);
    drawMist(game, run.time);
    drawPlayer(game);
    drawParticles(game);
    g.restore();

    const head = game.player.headCell();
    if (tide.wet(head.x, head.y)) {
      g.fillStyle = 'rgba(18, 74, 108, 0.28)';
      g.fillRect(0, 0, VIEW.width, VIEW.height);
    }

    if (run.mode === MODE_PLAY) {
      drawAim(game, mouse);
      drawHud(game);
    } else if (run.mode === MODE_TITLE) {
      card([
        ['TIDEBOUND', 88, 232, '#e9f7f6'],
        ['The tide always wins. Take the sunstones before it takes the ground.', 24, 292, '#cfe8ea'],
        ['A / D walk   W or Space swim and jump   left click dig   right click place   1 to 3 pick a block', 17, 340],
        ['P pauses   R starts a new world   M mutes the sound', 17, 366],
        ['Every block below the water line crumbles: soft ground in six seconds, chalk in twenty.', 17, 392],
        ['Gather all twelve sunstones, then step into the beacon on the highest hill.', 17, 418],
        ['Press Space or click to begin', 26, 476, '#ffd166'],
        [best > 0 ? `Best score ${best}` : '', 18, 508],
      ]);
    } else if (run.mode === MODE_PAUSED) {
      drawHud(game);
      card([
        ['Paused', 48, 330],
        ['The sea waits with you: press P or Space to go on, R to start a new world.', 22, 380],
      ]);
    } else if (run.mode === MODE_WON) {
      card([
        ['The beacon burns', 56, 268, '#9df5e2'],
        [`All twelve sunstones in ${formatTime(run.time)}`, 28, 328],
        [`Score ${run.score}`, 40, 386, '#ffd166'],
        ['Press Space or R to take the tide on again', 22, 452],
      ]);
    } else if (run.mode === MODE_LOST) {
      card([
        [run.cause || 'The tide took you', 56, 268, '#ff9d88'],
        [`${run.sunstones} of 12 sunstones in ${formatTime(run.time)}`, 26, 328],
        [`Score ${run.score}`, 40, 386, '#ffd166'],
        ['Press Space or R to try again', 22, 452],
      ]);
    }
  }

  return { draw };
}

/** A stable 0..1 from an integer, for the mist's placement. */
function hash(n) {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}
