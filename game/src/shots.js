// Deterministic screenshot scenes: each one plays the real rules forward
// from a fresh world with a simple autopilot (chase a point ahead on the
// centreline, brake for corners), so the frame is what a real race looks
// like and the same seed always gives the same frame.
import { STEP, TOTAL_LAPS } from './config.js';
import { CAR } from './config.js';
import { curvatureAhead, pointAhead, TRACK_LENGTH } from './track.js';
import { EVENT_FINISH, EVENT_LAP } from './world.js';
import { SCREEN_FINISH, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

/** The same steering the AI uses, driving the player's car. */
function autopilotInput(world, car) {
  const look = 90 + Math.abs(car.speed) * 0.45;
  const target = pointAhead(car.sampleIndex, look);
  let want = Math.atan2(target.y - car.y, target.x - car.x) - car.angle;
  while (want > Math.PI) want -= 2 * Math.PI;
  while (want < -Math.PI) want += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, want * 2.2));
  const corner = curvatureAhead(car.sampleIndex, 220);
  const targetSpeed = CAR.maxSpeed * (1 - Math.min(0.55, corner * 0.9));
  return {
    steer,
    throttle: car.speed < targetSpeed ? 1 : 0,
    brake: car.speed > targetSpeed + 40 ? 1 : 0,
    drift: false,
    nitro: corner < 0.05 && car.speed > 200,
  };
}

/** Run the world forward `seconds` with the autopilot driving the player. */
function simulate(world, seconds) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(SAMPLE, autopilotInput(world, world.state.player));
    if (events & EVENT_FINISH) break;
  }
}

/**
 * Stage `name` (title | race | finish | hud) on a fresh world and return
 * the screen to draw and the countdown value to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'title') {
    return { screen: SCREEN_TITLE };
  }
  world.start();
  if (name === 'race') {
    // Mid-race, lap 2, with the pack around: the track, the cars, the HUD.
    let elapsed = 0;
    while (elapsed < 60) {
      simulate(world, 0.5);
      elapsed += 0.5;
      if (world.state.player.lap === 2 && elapsed > 25) break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'hud') {
    // Lap 2 on a straight at full speed, so the HUD shows a big number.
    let elapsed = 0;
    while (elapsed < 60) {
      simulate(world, 0.5);
      elapsed += 0.5;
      const p = world.state.player;
      if (p.lap === 2 && Math.abs(p.speed) > 380 && curvatureAhead(p.sampleIndex, 220) < 0.08) break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'finish') {
    // Drive all three laps to the finish screen.
    for (let lap = 0; lap < TOTAL_LAPS; lap += 1) {
      simulate(world, 40);
      if (world.state.finished) break;
    }
    // The autopilot can be slow on the last lap; keep going if needed.
    let extra = 0;
    while (!world.state.finished && extra < 40) {
      simulate(world, 5);
      extra += 5;
    }
    return { screen: world.state.finished ? SCREEN_FINISH : SCREEN_PLAY };
  }
  return { screen: SCREEN_TITLE };
}

// Re-exported for main.js so the lap event constant is easy to reach.
export { EVENT_LAP };
