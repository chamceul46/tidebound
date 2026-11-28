// The small screen effects: puffs where ground crumbles, splashes where the diver breaks the water, the
// shake those make and the flash on the flood gauge. Particles live in tile coordinates, so they follow
// the camera; their random numbers come from a seeded generator, so a staged screenshot is repeatable.
import { createRandom } from './random.js';

const MAX_PARTICLES = 260;

export function createEffects() {
  const particles = [];
  const random = createRandom(0x7de6b0);
  let shake = 0;
  let gauge = 0;

  function burst(x, y, count, options) {
    for (let i = 0; i < count && particles.length < MAX_PARTICLES; i += 1) {
      const life = options.life * (0.6 + random() * 0.7);
      particles.push({
        x,
        y,
        vx: (random() - 0.5) * options.spread,
        vy: -random() * options.up,
        life,
        max: life,
        size: options.size * (0.55 + random() * 0.8),
        color: options.color,
        gravity: options.gravity ?? 7,
      });
    }
  }

  /** A block the sea just ate: a puff of its own colour, thrown up and out. */
  function puff(x, y, color) {
    burst(x, y, 7, { spread: 2.4, up: 2.6, life: 0.6, size: 3.4, color });
  }

  /** The diver breaking the surface: a ring of spray that falls back. */
  function splash(x, y) {
    for (let i = 0; i < 16; i += 1) {
      const life = 0.5 + random() * 0.4;
      particles.push({
        x,
        y,
        vx: (random() - 0.5) * 5.5,
        vy: -2.4 - random() * 3.4,
        life,
        max: life,
        size: 2.4 + random() * 2.6,
        color: random() < 0.5 ? '#cbf3ff' : '#7cc7dd',
        gravity: 12,
      });
    }
  }

  function shakeAt(amount) {
    shake = Math.max(shake, amount);
  }

  function flashGauge() {
    gauge = 1;
  }

  function update(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    shake = Math.max(0, shake - dt * 2.4);
    gauge = Math.max(0, gauge - dt * 1.3);
  }

  /** The camera's wobble this frame, in pixels. */
  function shakeOffset(time) {
    if (shake <= 0) return { x: 0, y: 0 };
    const amount = shake * 5.5;
    return { x: Math.sin(time * 61) * amount, y: Math.cos(time * 47) * amount };
  }

  return {
    particles,
    puff,
    splash,
    shakeAt,
    flashGauge,
    update,
    shakeOffset,
    get gaugeFlash() {
      return gauge;
    },
    get shaking() {
      return shake;
    },
  };
}
