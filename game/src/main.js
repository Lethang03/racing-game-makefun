// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, how-to, countdown, play, paused and finish.
//
// ?seed=N fixes the race. ?shot=title|race|finish|hud (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP, TOTAL_LAPS } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FINISH, EVENT_LAP } from './world.js';
import { ACTION_CONFIRM, ACTION_HELP, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COUNTDOWN, SCREEN_FINISH, SCREEN_HOWTO, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { SAMPLES, TRACK_LENGTH, pointAhead } from './track.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;
const COUNTDOWN_SECONDS = 3;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, createRandom(seed ^ 0x9e3779b9));
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best time then lasts this visit only.
  }
}

function fitCanvas() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  renderer.resize(w, h);
}

function runShot(name) {
  fitCanvas();
  const scene = stageShot(name, world);
  // The shot driver reads state through this handle, as in the live game.
  window.__game = {
    get screen() {
      return scene.screen;
    },
    get world() {
      return world;
    },
    samples: SAMPLES,
    trackLength: TRACK_LENGTH,
    pointAhead,
  };
  let painted = 0;
  function paint() {
    const view = {
      world: world.state,
      screen: scene.screen,
      now: performance.now() / 1000,
      bestMs: readBest(),
      bestLapMs: world.state.bestLap * 1000,
      position: world.positionOf(world.state.player),
      standings: world.standings(),
      countdown: 0,
      newBest: false,
    };
    renderer.draw(view);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let newBest = false;
  let countdown = 0;
  let lastBeep = 0;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function view() {
    return {
      world: world.state,
      screen,
      now: performance.now() / 1000,
      bestMs: best,
      bestLapMs: world.state.bestLap * 1000,
      position: world.positionOf(world.state.player),
      standings: world.standings(),
      countdown,
      newBest,
    };
  }

  function startCountdown() {
    world.reset();
    newBest = false;
    countdown = COUNTDOWN_SECONDS;
    lastBeep = COUNTDOWN_SECONDS + 1;
    screen = SCREEN_COUNTDOWN;
    announce('Get ready. Three, two, one, go.');
  }

  function startRace() {
    world.start();
    audio.go();
    screen = SCREEN_PLAY;
    announce('Racing. Three laps.');
  }

  function finishRace() {
    screen = SCREEN_FINISH;
    const total = world.state.time * 1000;
    if (!best || total < best) {
      best = total;
      newBest = true;
      saveBest(best);
    }
    audio.fanfare();
    const pos = world.positionOf(world.state.player);
    announce(pos === 1 ? `You win! Total time ${total} milliseconds.` : `Finished in position ${pos}.`);
  }

  function backToTitle() {
    world.reset();
    screen = SCREEN_TITLE;
    announce('Copperline GP. Press Enter or click to race.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_HELP && (screen === SCREEN_TITLE || screen === SCREEN_HOWTO)) {
      screen = screen === SCREEN_HOWTO ? SCREEN_TITLE : SCREEN_HOWTO;
      audio.click();
      return;
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_FINISH)) {
      startCountdown();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_HOWTO) startCountdown();
      else if (screen === SCREEN_FINISH) backToTitle();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Racing.');
      }
    }
  }

  function step() {
    if (screen === SCREEN_COUNTDOWN) return;
    const driving = input.driving();
    const events = world.step(STEP, driving);
    if (events & EVENT_LAP) audio.lap();
    if (events & EVENT_FINISH) finishRace();
    const player = world.state.player;
    audio.engine(Math.min(1, Math.abs(player.speed) / 440), driving.throttle ? 1 : 0, player.boosting);
    audio.skid(player.drifting || (player.offTrack && Math.abs(player.speed) > 120));
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_COUNTDOWN) {
      countdown -= Math.min(accumulator, MAX_FRAME);
      accumulator = 0;
      const whole = Math.ceil(countdown);
      if (whole !== lastBeep && whole > 0) {
        lastBeep = whole;
        audio.beep(false);
      }
      if (countdown <= 0) startRace();
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
      if (screen !== SCREEN_PLAY) accumulator = 0;
    } else {
      accumulator = 0;
    }
    renderer.draw(view());
  }

  // Leaving the tab pauses a running race rather than letting it run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  window.addEventListener('resize', fitCanvas);
  window.addEventListener('keydown', () => audio.unlock(), { once: true });
  window.addEventListener('mousedown', () => audio.unlock(), { once: true });

  // The playtest driver reads and steers through this handle.
  window.__game = {
    get screen() {
      return screen;
    },
    get world() {
      return world;
    },
    samples: SAMPLES,
    trackLength: TRACK_LENGTH,
    pointAhead,
    startCountdown,
    backToTitle,
  };

  fitCanvas();
  announce('Copperline GP. Press Enter or click to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
