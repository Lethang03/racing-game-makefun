// Copperline GP — shared tuning constants. Everything the physics, AI and
// renderer agree on lives here so a single number change retunes the game.
export const STEP = 1 / 60;
export const TOTAL_LAPS = 3;
export const BEST_KEY = 'copperline-gp-best-ms';

// World: the circuit lives in a 3800 x 2300 desert; the camera follows the
// player car, so the window only ever shows a slice of it.
export const WORLD = { width: 3800, height: 2300 };

// Car physics (pixels, seconds, radians).
export const CAR = {
  length: 34,
  width: 18,
  accel: 300,        // px/s^2 at full throttle
  brake: 520,        // px/s^2
  reverseAccel: 200,
  maxSpeed: 440,     // px/s on tarmac (~240 km/h on the HUD)
  maxReverse: 130,
  nitroMaxSpeed: 575,
  nitroDrain: 0.45,  // per second while boosting
  nitroRegen: 0.06,  // per second while not boosting
  drag: 0.35,        // 1/s proportional drag on tarmac
  offTrackDrag: 1.6, // extra drag in the dirt
  offTrackCap: 195,  // px/s speed cap in the dirt
  steerRate: 2.9,    // rad/s at full lock, low speed
  steerAtSpeed: 0.55,// fraction of steer rate kept at top speed
  grip: 8.0,         // how fast velocity aligns to heading (1/s)
  driftGrip: 2.2,    // grip while the handbrake is held
};

// The speed shown on the HUD is the car's px/s scaled to feel like km/h.
export const KMH = 0.55;

// AI rubber-banding, as a fraction of the player's progress.
export const AI = {
  skill: [0.94, 0.98, 1.02], // per-opponent top-speed factor
  catchUp: 0.05,             // extra speed when far behind the player
  slowDown: 0.05,            // lost speed when far ahead of the player
  lateral: [-26, 0, 24],     // lane offset from the centreline, per opponent
};

// Canvas colours for the desert circuit.
export const COLORS = {
  sand: '#d9a05b',
  sandDark: '#c78d4a',
  scrub: '#8a7a3a',
  rock: '#7d6a58',
  asphalt: '#3c3f46',
  asphaltEdge: '#2b2e34',
  kerbRed: '#d8443c',
  kerbWhite: '#f2ede2',
  lineWhite: '#f5f1e6',
  lineYellow: '#e8c33a',
  startBlack: '#141414',
  startWhite: '#ffffff',
  hudPanel: 'rgba(12, 14, 20, 0.72)',
  hudText: '#f5f1e6',
  hudAccent: '#ffb347',
};
