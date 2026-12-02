// The race itself: car physics, AI opponents, lap counting, timing and the
// dust kicked up in the dirt. No rendering here — render.js reads this state.
import { AI, CAR, KMH, STEP, TOTAL_LAPS } from './config.js';
import { TRACK_LENGTH, TRACK_HALF_WIDTH, curvatureAhead, lateralOffset, nearestSample, pointAhead, SAMPLES } from './track.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_CHECKPOINT = 4;

const AI_NAMES = ['VEX', 'JUNO', 'MARA'];
const AI_COLORS = ['#2ec4b6', '#9b5de5', '#a7c957'];
const PLAYER_COLOR = '#ff7a1a';

/** A fresh car sitting on the start grid, facing along the track. */
function makeCar(x, y, angle, color, name, isPlayer) {
  return {
    x, y, angle,
    vx: 0, vy: 0,
    speed: 0,           // signed forward speed, px/s
    steer: 0,           // smoothed steering input, -1..1
    nitro: 1,           // 0..1 meter
    boosting: false,
    drifting: false,
    offTrack: false,
    sampleIndex: 0,
    progress: 0,        // unwrapped distance along the track, px
    lap: 1,
    lapStart: 0,        // progress value when the current lap began
    lapTimes: [],
    totalTime: 0,
    finished: false,
    finishTime: 0,
    color, name, isPlayer,
  };
}

export function createWorld(random) {
  const state = {
    random,
    cars: [],
    player: null,
    time: 0,
    running: false,
    finished: false,
    winner: null,
    bestLap: 0,
    dust: [],
    countdown: 0,
    message: '',
    messageUntil: 0,
  };

  function gridSlot(i) {
    // Grid slots behind the start line: two rows, staggered.
    const s = SAMPLES[0];
    const back = 46 + Math.floor(i / 2) * 52;
    const side = i % 2 === 0 ? -26 : 26;
    const bx = s.x - Math.cos(s.angle) * back - Math.sin(s.angle) * side;
    const by = s.y - Math.sin(s.angle) * back + Math.cos(s.angle) * side;
    return { x: bx, y: by, angle: s.angle };
  }

  function reset() {
    state.cars = [];
    state.time = 0;
    state.running = false;
    state.finished = false;
    state.winner = null;
    state.bestLap = 0;
    state.dust = [];
    state.countdown = 0;
    state.message = '';
    state.messageUntil = 0;
    const p = gridSlot(0);
    const player = makeCar(p.x, p.y, p.angle, PLAYER_COLOR, 'YOU', true);
    state.player = player;
    state.cars.push(player);
    for (let i = 0; i < 3; i += 1) {
      const g = gridSlot(i + 1);
      const ai = makeCar(g.x, g.y, g.angle, AI_COLORS[i], AI_NAMES[i], false);
      ai.skill = AI.skill[i];
      ai.lane = AI.lateral[i];
      state.cars.push(ai);
    }
    for (const car of state.cars) {
      const near = nearestSample(car.x, car.y);
      car.sampleIndex = near.index;
      // The grid sits just behind the start line, so unwrapped progress
      // starts negative: crossing the line the first time starts lap 1,
      // it does not complete one.
      car.progress = near.sample.dist - TRACK_LENGTH;
      car.lapStart = 0;
    }
  }

  /** Steer a car toward a target point, returning -1..1. */
  function steerToward(car, tx, ty) {
    let want = Math.atan2(ty - car.y, tx - car.x) - car.angle;
    while (want > Math.PI) want -= 2 * Math.PI;
    while (want < -Math.PI) want += 2 * Math.PI;
    return Math.max(-1, Math.min(1, want * 2.2));
  }

  /** The AI driver: chase a point ahead on its lane, brake for corners. */
  function driveAI(car, dt) {
    const look = 90 + Math.abs(car.speed) * 0.45;
    const target = pointAhead(car.sampleIndex, look);
    const nx = target.x - Math.sin(target.angle) * car.lane;
    const ny = target.y + Math.cos(target.angle) * car.lane;
    const steer = steerToward(car, nx, ny);
    const corner = curvatureAhead(car.sampleIndex, 220);
    let targetSpeed = CAR.maxSpeed * car.skill * (1 - Math.min(0.55, corner * 0.9));
    // Rubber-band: keep the pack honest without teleporting anyone.
    const gap = state.player.progress - car.progress;
    if (gap > 500) targetSpeed *= 1 + AI.catchUp;
    else if (gap < -500) targetSpeed *= 1 - AI.slowDown;
    const throttle = car.speed < targetSpeed ? 1 : 0;
    const brake = car.speed > targetSpeed + 40 ? 1 : 0;
    return { steer, throttle, brake, nitro: false, drift: false };
  }

  /** One physics step for one car. Returns true while the car is drifting. */
  function stepCar(car, input, dt) {
    const near = nearestSample(car.x, car.y, car.sampleIndex);
    car.sampleIndex = near.index;
    const halfCar = 12;
    car.offTrack = near.dist > TRACK_HALF_WIDTH - halfCar;

    // Steering smooths toward the input; grip falls away at speed and while drifting.
    const steerTarget = input.steer;
    car.steer += (steerTarget - car.steer) * Math.min(1, dt * 10);
    const speedRatio = Math.min(1, Math.abs(car.speed) / CAR.maxSpeed);
    const steerRate = CAR.steerRate * (1 - speedRatio * (1 - CAR.steerAtSpeed));
    car.angle += car.steer * steerRate * dt * (car.speed >= 0 ? 1 : -1) * Math.min(1, Math.abs(car.speed) / 60 + 0.25);

    // Longitudinal forces.
    const topSpeed = car.boosting && car.nitro > 0 ? CAR.nitroMaxSpeed : CAR.maxSpeed;
    if (input.throttle) car.speed += CAR.accel * dt;
    if (input.brake) {
      car.speed -= (car.speed > 20 ? CAR.brake : CAR.reverseAccel) * dt;
    }
    if (input.nitro && car.nitro > 0.02 && car.speed > 120) {
      car.boosting = true;
      car.nitro = Math.max(0, car.nitro - CAR.nitroDrain * dt);
    } else {
      car.boosting = false;
      car.nitro = Math.min(1, car.nitro + CAR.nitroRegen * dt);
    }
    // Drag, plus a hard shove down when the car leaves the tarmac.
    car.speed -= car.speed * CAR.drag * dt;
    if (car.offTrack) {
      car.speed -= car.speed * CAR.offTrackDrag * dt;
      if (car.speed > CAR.offTrackCap) car.speed = Math.max(CAR.offTrackCap, car.speed - 600 * dt);
      if (car.speed < -CAR.offTrackCap) car.speed = -CAR.offTrackCap;
    }
    if (car.speed > topSpeed) car.speed = Math.max(topSpeed, car.speed - 500 * dt);
    if (car.speed < -CAR.maxReverse) car.speed = -CAR.maxReverse;
    if (!input.throttle && !input.brake && Math.abs(car.speed) < 8) car.speed = 0;

    // Velocity follows the heading, with a little slide while drifting.
    car.drifting = !!input.drift && Math.abs(car.speed) > 140;
    const grip = car.drifting ? CAR.driftGrip : CAR.grip;
    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    const targetVx = fx * car.speed;
    const targetVy = fy * car.speed;
    car.vx += (targetVx - car.vx) * Math.min(1, grip * dt);
    car.vy += (targetVy - car.vy) * Math.min(1, grip * dt);
    car.x += car.vx * dt;
    car.y += car.vy * dt;

    // Dust when sliding or off the tarmac.
    if ((car.drifting || car.offTrack) && Math.abs(car.speed) > 60 && state.random.next() < 0.5) {
      state.dust.push({
        x: car.x - fx * 16 + state.random.range(-8, 8),
        y: car.y - fy * 16 + state.random.range(-8, 8),
        life: state.random.range(0.4, 0.9),
        max: 0.9,
        size: state.random.range(5, 11),
      });
    }

    // Lap progress: unwrap the distance along the loop.
    const dist = near.sample.dist;
    const prev = car.progress % TRACK_LENGTH;
    let delta = dist - prev;
    if (delta > TRACK_LENGTH / 2) delta -= TRACK_LENGTH;
    if (delta < -TRACK_LENGTH / 2) delta += TRACK_LENGTH;
    car.progress += delta;
    return car.drifting;
  }

  /** Position of a car in the race, 1..4, by total progress. */
  function positionOf(car) {
    let pos = 1;
    for (const other of state.cars) {
      if (other !== car && other.progress > car.progress) pos += 1;
    }
    return pos;
  }

  function showMessage(text, seconds = 1.6) {
    state.message = text;
    state.messageUntil = state.time + seconds;
  }

  /** Advance the race by one fixed step. `input` is the player's controls. */
  function step(dt, input) {
    if (!state.running) return 0;
    state.time += dt;
    let events = 0;
    const player = state.player;

    stepCar(player, input, dt);
    for (let i = 1; i < state.cars.length; i += 1) {
      stepCar(state.cars[i], driveAI(state.cars[i], dt), dt);
    }

    // Dust fades.
    for (let i = state.dust.length - 1; i >= 0; i -= 1) {
      state.dust[i].life -= dt;
      if (state.dust[i].life <= 0) state.dust.splice(i, 1);
    }

    // Lap counting for every car: a lap ends when unwrapped progress passes
    // the next multiple of the track length.
    for (const car of state.cars) {
      const lapsDone = Math.floor(car.progress / TRACK_LENGTH);
      const lap = Math.max(1, Math.min(TOTAL_LAPS, lapsDone + 1));
      if (lap > car.lap) {
        const lapTime = state.time - (car.lapTimes.length ? car.lapTimes.reduce((a, b) => a + b, 0) : 0);
        car.lapTimes.push(lapTime);
        if (car.isPlayer) {
          if (!state.bestLap || lapTime < state.bestLap) state.bestLap = lapTime;
          events |= EVENT_LAP;
          if (lap <= TOTAL_LAPS) showMessage(lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${lap}`);
        }
        car.lap = lap;
        car.lapStart = lapsDone * TRACK_LENGTH;
      }
      if (lapsDone >= TOTAL_LAPS && !car.finished) {
        car.finished = true;
        car.finishTime = state.time;
        // The final lap's time counts too, so best lap can come from lap 3.
        const finalLapTime = state.time - car.lapTimes.reduce((a, b) => a + b, 0);
        car.lapTimes.push(finalLapTime);
        if (car.isPlayer && (!state.bestLap || finalLapTime < state.bestLap)) state.bestLap = finalLapTime;
        if (car.isPlayer) {
          events |= EVENT_FINISH;
          state.finished = true;
          state.running = false;
          state.winner = positionOf(player) === 1 ? player : state.cars.find((c) => c.finished && positionOf(c) === 1);
        }
      }
    }
    return events;
  }

  function start() {
    state.running = true;
    state.time = 0;
    showMessage('GO!', 1);
  }

  function standings() {
    return [...state.cars]
      .sort((a, b) => b.progress - a.progress)
      .map((car, i) => ({
        pos: i + 1,
        name: car.name,
        color: car.color,
        lap: Math.min(TOTAL_LAPS, car.lap),
        time: car.finished ? car.finishTime : state.time,
        finished: car.finished,
        isPlayer: car.isPlayer,
      }));
  }

  reset();
  return {
    state,
    reset,
    step,
    start,
    standings,
    positionOf,
    lateralOffset: (car) => lateralOffset(car.x, car.y, car.sampleIndex),
    speedKmh: (car) => Math.round(Math.abs(car.speed) * KMH),
  };
}
