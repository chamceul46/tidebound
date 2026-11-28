// Boot and the one loop: input is read every frame, the game advances in fixed 1/60 s steps and the
// renderer paints what is there. Title, play, paused, won and drowned screens. Sound is triggered here,
// from what the run's counters did since the last frame, so the rules stay free of audio.
//
// ?seed=N fixes the world. ?shot=start|play|end (with &seed=N) stages that scene instead of running
// the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, BREATH, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const ALARM_GAP = 0.7;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const game = createGame(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function runShot(name) {
  const best = stageShot(name, game);
  const mouse = { x: VIEW.width / 2 + 40, y: VIEW.height / 2 + 30 };
  let painted = 0;
  function paint() {
    renderer.draw(game, mouse, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, VIEW);
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let heard = { dug: 0, placed: 0, sunstones: 0, splashes: 0, mode: game.run.mode, alarm: 0 };

  function finish() {
    if (game.run.mode !== MODE_LOST && game.run.score > best) {
      best = game.run.score;
      try {
        window.localStorage.setItem(BEST_KEY, String(best));
      } catch {
        // Storage can be off: the best score then lasts this visit only.
      }
    }
  }

  /** Play whatever the run did since the last frame. */
  function listen(seconds) {
    const { run } = game;
    if (run.dug > heard.dug) sound.dig();
    if (run.placed > heard.placed) sound.place();
    if (run.sunstones > heard.sunstones) sound.chime();
    if (run.splashes > heard.splashes) sound.splash();
    if (run.mode !== heard.mode) {
      if (run.mode === MODE_WON) sound.win();
      else if (run.mode === MODE_LOST) sound.drown();
    }
    if (run.mode === MODE_PLAY && game.player.body.inWater && run.breath < BREATH) {
      heard.alarm += seconds;
      if (heard.alarm >= ALARM_GAP) {
        sound.alarm();
        heard.alarm = 0;
      }
    } else heard.alarm = 0;
    heard = { dug: run.dug, placed: run.placed, sunstones: run.sunstones, splashes: run.splashes, mode: run.mode, alarm: heard.alarm };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const seconds = Math.min((now - last) / 1000, MAX_FRAME);
    accumulator += seconds;
    last = now;
    const actions = input.takeActions();
    const { run } = game;
    if (actions & ACTION_MUTE) run.muted = sound.toggle();
    const restart = (actions & ACTION_RESTART) !== 0;
    const confirm = (actions & ACTION_CONFIRM) !== 0;
    if (restart || (confirm && (run.mode === MODE_TITLE || run.mode === MODE_WON || run.mode === MODE_LOST || run.mode === MODE_PAUSED))) {
      // R takes a fresh world from anywhere, end screens included; Space does the same on a screen.
      game.reset();
      run.mode = MODE_PLAY;
      input.takeClicks();
    } else if (actions & ACTION_PAUSE && run.mode === MODE_PLAY) run.mode = MODE_PAUSED;
    else if (actions & ACTION_PAUSE && run.mode === MODE_PAUSED) run.mode = MODE_PLAY;
    while (accumulator >= STEP) {
      const clicks = input.takeClicks();
      const before = run.mode;
      game.step(STEP, { move: input.move(), jump: input.jump(), slot: input.takeSlot(), dig: clicks.dig, place: clicks.place, mouse: input.mouse });
      if (before === MODE_PLAY && run.mode !== MODE_PLAY && run.mode !== MODE_PAUSED) finish();
      accumulator -= STEP;
    }
    listen(seconds);
    renderer.draw(game, input.mouse, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE_PLAY) game.run.mode = MODE_PAUSED;
  });
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
