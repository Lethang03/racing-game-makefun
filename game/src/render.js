// Everything the player sees: the desert circuit (pre-rendered once to an
// offscreen canvas), the cars, the HUD and every screen. Canvas only —
// every pixel is drawn by this code, no image assets.
import { CAR, COLORS, TOTAL_LAPS, WORLD } from './config.js';
import { SAMPLES, TRACK_HALF_WIDTH, TRACK_LENGTH, curvatureAhead } from './track.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_HOWTO = 'howto';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FINISH = 'finish';

export function formatMs(ms) {
  if (!ms || ms <= 0) return '--:--.--';
  const total = Math.floor(ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const c = Math.floor((total % 1000) / 10);
  return `${m}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}

function trackPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(SAMPLES[0].x, SAMPLES[0].y);
  for (let i = 1; i < SAMPLES.length; i += 1) ctx.lineTo(SAMPLES[i].x, SAMPLES[i].y);
  ctx.closePath();
}

export function createRenderer(canvas, random) {
  const ctx = canvas.getContext('2d');
  let W = 1280;
  let H = 480;

  // ---- the world, painted once -------------------------------------------
  const worldCanvas = document.createElement('canvas');
  worldCanvas.width = WORLD.width;
  worldCanvas.height = WORLD.height;
  const wctx = worldCanvas.getContext('2d');

  function paintWorld() {
    // Sand.
    wctx.fillStyle = COLORS.sand;
    wctx.fillRect(0, 0, WORLD.width, WORLD.height);
    // Speckles and scrub patches for texture.
    for (let i = 0; i < 2600; i += 1) {
      const x = random.next() * WORLD.width;
      const y = random.next() * WORLD.height;
      wctx.fillStyle = random.next() < 0.5 ? COLORS.sandDark : COLORS.scrub;
      wctx.globalAlpha = 0.16 + random.next() * 0.22;
      const r = 2 + random.next() * 7;
      wctx.beginPath();
      wctx.arc(x, y, r, 0, Math.PI * 2);
      wctx.fill();
    }
    wctx.globalAlpha = 1;
    // Track bed: dark edge, white pinstripe, asphalt, centre dashes.
    wctx.lineJoin = 'round';
    wctx.lineCap = 'round';
    wctx.strokeStyle = COLORS.asphaltEdge;
    wctx.lineWidth = TRACK_HALF_WIDTH * 2 + 8;
    trackPath(wctx);
    wctx.stroke();
    wctx.strokeStyle = COLORS.lineWhite;
    wctx.lineWidth = TRACK_HALF_WIDTH * 2;
    trackPath(wctx);
    wctx.stroke();
    wctx.strokeStyle = COLORS.asphalt;
    wctx.lineWidth = TRACK_HALF_WIDTH * 2 - 8;
    trackPath(wctx);
    wctx.stroke();
    wctx.strokeStyle = COLORS.lineYellow;
    wctx.lineWidth = 3;
    wctx.setLineDash([20, 26]);
    trackPath(wctx);
    wctx.stroke();
    wctx.setLineDash([]);

    // Red/white kerbs on the outside of the corners.
    for (let i = 0; i < SAMPLES.length; i += 8) {
      if (curvatureAhead(i, 160) < 0.12) continue;
      const s = SAMPLES[i];
      const nx = -Math.sin(s.angle);
      const ny = Math.cos(s.angle);
      // Outside of the corner is the side the track bends away from.
      const ahead = SAMPLES[(i + 12) % SAMPLES.length];
      let turn = ahead.angle - s.angle;
      while (turn > Math.PI) turn -= 2 * Math.PI;
      while (turn < -Math.PI) turn += 2 * Math.PI;
      const side = turn > 0 ? 1 : -1;
      const cx = s.x + nx * side * (TRACK_HALF_WIDTH + 2);
      const cy = s.y + ny * side * (TRACK_HALF_WIDTH + 2);
      wctx.save();
      wctx.translate(cx, cy);
      wctx.rotate(s.angle);
      wctx.fillStyle = Math.floor(i / 8) % 2 === 0 ? COLORS.kerbRed : COLORS.kerbWhite;
      wctx.fillRect(-7, -7, 14, 14);
      wctx.restore();
    }

    // Start/finish: a checkered band across the track at sample 0.
    const s0 = SAMPLES[0];
    const cols = 8;
    const rows = 2;
    const cw = (TRACK_HALF_WIDTH * 2) / cols;
    const ch = 9;
    wctx.save();
    wctx.translate(s0.x, s0.y);
    wctx.rotate(s0.angle);
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        wctx.fillStyle = (r + c) % 2 === 0 ? COLORS.startWhite : COLORS.startBlack;
        wctx.fillRect(-TRACK_HALF_WIDTH + c * cw, -rows * ch + r * ch, cw, ch);
      }
    }
    wctx.restore();

    // Cacti, rocks and scrub clear of the tarmac.
    for (let i = 0; i < 130; i += 1) {
      const x = 40 + random.next() * (WORLD.width - 80);
      const y = 40 + random.next() * (WORLD.height - 80);
      let clear = true;
      for (let s = 0; s < SAMPLES.length; s += 6) {
        const dx = SAMPLES[s].x - x;
        const dy = SAMPLES[s].y - y;
        if (dx * dx + dy * dy < (TRACK_HALF_WIDTH + 34) * (TRACK_HALF_WIDTH + 34)) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;
      const kind = random.next();
      if (kind < 0.4) {
        // Cactus.
        wctx.strokeStyle = '#4a7c3a';
        wctx.lineWidth = 7;
        wctx.lineCap = 'round';
        wctx.beginPath();
        wctx.moveTo(x, y + 14);
        wctx.lineTo(x, y - 16);
        wctx.moveTo(x, y - 2);
        wctx.lineTo(x - 11, y - 2);
        wctx.lineTo(x - 11, y - 12);
        wctx.moveTo(x, y + 4);
        wctx.lineTo(x + 11, y + 4);
        wctx.lineTo(x + 11, y - 6);
        wctx.stroke();
      } else if (kind < 0.75) {
        // Rock.
        wctx.fillStyle = COLORS.rock;
        wctx.beginPath();
        wctx.ellipse(x, y, 9 + random.next() * 10, 6 + random.next() * 6, random.next() * Math.PI, 0, Math.PI * 2);
        wctx.fill();
      } else {
        // Dry bush.
        wctx.strokeStyle = COLORS.scrub;
        wctx.lineWidth = 2;
        for (let b = 0; b < 6; b += 1) {
          const a = random.next() * Math.PI * 2;
          wctx.beginPath();
          wctx.moveTo(x, y);
          wctx.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12);
          wctx.stroke();
        }
      }
    }
  }

  paintWorld();

  // ---- drawing helpers ----------------------------------------------------
  function resize(w, h) {
    W = w;
    H = h;
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = COLORS.hudPanel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
  }

  function text(str, x, y, size, color, weight = 'bold', align = 'left') {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px "Arial Black", Arial, sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function drawCar(car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.roundRect(-CAR.length / 2 + 2, -CAR.width / 2 + 3, CAR.length, CAR.width, 5);
    ctx.fill();
    // Body.
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 6);
    ctx.fill();
    // Nose stripe and cockpit.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(CAR.length / 2 - 9, -CAR.width / 2 + 3, 4, CAR.width - 6);
    ctx.fillStyle = '#20242c';
    ctx.beginPath();
    ctx.roundRect(-4, -6, 11, 12, 3);
    ctx.fill();
    // Rear wing.
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(-CAR.length / 2 - 1, -CAR.width / 2 - 2, 5, CAR.width + 4);
    // Nitro flame.
    if (car.boosting) {
      ctx.fillStyle = '#7fd4ff';
      ctx.beginPath();
      ctx.moveTo(-CAR.length / 2 - 2, -5);
      ctx.lineTo(-CAR.length / 2 - 18 - Math.random() * 8, 0);
      ctx.lineTo(-CAR.length / 2 - 2, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Player marker: a small chevron above the car.
    if (car.isPlayer) {
      ctx.save();
      ctx.translate(car.x, car.y - 26);
      ctx.fillStyle = COLORS.hudAccent;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(-7, -4);
      ctx.lineTo(7, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawDust(dust) {
    for (const d of dust) {
      ctx.globalAlpha = Math.max(0, d.life / d.max) * 0.55;
      ctx.fillStyle = '#cbb28a';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size * (1.6 - d.life / d.max), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawMinimap(cars) {
    const mw = 210;
    const mh = 128;
    const x0 = 16;
    const y0 = H - mh - 16;
    panel(x0, y0, mw, mh);
    const sx = (mw - 16) / WORLD.width;
    const sy = (mh - 16) / WORLD.height;
    const s = Math.min(sx, sy);
    const ox = x0 + 8 + (mw - 16 - WORLD.width * s) / 2;
    const oy = y0 + 8 + (mh - 16 - WORLD.height * s) / 2;
    ctx.strokeStyle = COLORS.lineWhite;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < SAMPLES.length; i += 4) {
      const px = ox + SAMPLES[i].x * s;
      const py = oy + SAMPLES[i].y * s;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    for (const car of cars) {
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.arc(ox + car.x * s, oy + car.y * s, car.isPlayer ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (car.isPlayer) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  function drawHUD(view) {
    const st = view.world;
    const player = st.player;
    const pos = view.position;
    const kmh = Math.round(Math.abs(player.speed) * 0.55);
    // Top-left: lap, time, best.
    panel(16, 14, 250, 86);
    text(`LAP ${Math.min(TOTAL_LAPS, player.lap)}/${TOTAL_LAPS}`, 30, 38, 26, COLORS.hudText);
    text(`TIME ${formatMs(st.time * 1000)}`, 30, 66, 16, '#cfd3dc');
    text(`BEST ${formatMs(view.bestMs)}`, 30, 88, 16, '#cfd3dc');
    // Top-right: position.
    panel(W - 186, 14, 170, 86);
    text(`P${pos}`, W - 100, 44, 34, COLORS.hudAccent, 'bold', 'center');
    text(`OF 4`, W - 100, 76, 15, '#cfd3dc', 'bold', 'center');
    // Top-centre: standings strip.
    const standings = view.standings;
    let sx = W / 2 - 150;
    panel(sx - 8, 14, 316, 30);
    for (let i = 0; i < standings.length; i += 1) {
      const s = standings[i];
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(sx + 8, 29, 6, 0, Math.PI * 2);
      ctx.fill();
      text(`${i + 1}. ${s.name}`, sx + 18, 29, 13, s.isPlayer ? COLORS.hudAccent : '#e8e4d8');
      sx += 78;
    }
    // Bottom-right: speed + nitro.
    panel(W - 216, H - 116, 200, 100);
    text(`${kmh}`, W - 116, H - 82, 44, COLORS.hudText, 'bold', 'center');
    text('km/h', W - 116, H - 50, 14, '#cfd3dc', 'bold', 'center');
    ctx.fillStyle = '#22252c';
    ctx.beginPath();
    ctx.roundRect(W - 200, H - 28, 168, 10, 5);
    ctx.fill();
    ctx.fillStyle = player.nitro > 0.25 ? '#57c7ff' : '#ff5a4e';
    ctx.beginPath();
    ctx.roundRect(W - 200, H - 28, 168 * player.nitro, 10, 5);
    ctx.fill();
    // Nitro label drawn small above the bar.
    ctx.fillStyle = '#9aa0ab';
    ctx.font = 'bold 10px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NITRO — SHIFT', W - 116, H - 34);
    // Off-track warning.
    if (player.offTrack && Math.abs(player.speed) > 30) {
      text('OFF TRACK — SLOWING DOWN', W / 2, H - 40, 20, '#ffb347', 'bold', 'center');
    }
    // Centre flash message (GO!, LAP 2, FINAL LAP).
    if (st.message && st.time < st.messageUntil) {
      const alpha = Math.min(1, (st.messageUntil - st.time) / 0.4);
      ctx.globalAlpha = alpha;
      text(st.message, W / 2, H / 2 - 120, 52, COLORS.hudAccent, 'bold', 'center');
      ctx.globalAlpha = 1;
    }
    drawMinimap(st.cars);
  }

  function dim(alpha) {
    ctx.fillStyle = `rgba(8, 10, 16, ${alpha})`;
    ctx.fillRect(0, 0, W, H);
  }

  function drawTitle(view) {
    // Full-circuit overview behind the title.
    const s = Math.min((W - 80) / WORLD.width, (H - 60) / WORLD.height);
    const ox = (W - WORLD.width * s) / 2;
    const oy = (H - WORLD.height * s) / 2;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(s, s);
    ctx.drawImage(worldCanvas, 0, 0);
    for (const car of view.world.cars) drawCar(car);
    ctx.restore();
    dim(0.55);
    text('COPPERLINE GP', W / 2, 108, 72, '#ffb347', 'bold', 'center');
    text('A DESERT CIRCUIT SPRINT  ·  3 LAPS  ·  4 CARS  ·  ONE CHECKERED FLAG', W / 2, 158, 17, '#e8e4d8', 'bold', 'center');
    panel(W / 2 - 330, 190, 660, 118);
    text('W / ↑  accelerate      S / ↓  brake & reverse', W / 2, 214, 17, COLORS.hudText, 'bold', 'center');
    text('A D / ← →  steer        SPACE  drift        SHIFT  nitro', W / 2, 244, 17, COLORS.hudText, 'bold', 'center');
    text('P  pause     H  how to     M  sound on/off     R  restart', W / 2, 274, 17, COLORS.hudText, 'bold', 'center');
    text('Stay on the tarmac — the dirt slows you down. Beat the 3 rivals.', W / 2, 296, 15, '#cfd3dc', 'bold', 'center');
    const blink = Math.floor(view.now * 2) % 2 === 0;
    if (blink) text('PRESS ENTER OR CLICK TO RACE', W / 2, 352, 26, '#ffffff', 'bold', 'center');
    if (view.bestMs) text(`BEST TIME  ${formatMs(view.bestMs)}`, W / 2, 396, 18, COLORS.hudAccent, 'bold', 'center');
    text('An original game — code-drawn art, synthesized sound, no network.', W / 2, 440, 13, '#9aa0ab', 'bold', 'center');
  }

  function drawHowTo(view) {
    dim(0.72);
    panel(W / 2 - 340, 60, 680, 360);
    text('HOW TO RACE', W / 2, 92, 30, COLORS.hudAccent, 'bold', 'center');
    const lines = [
      ['GOAL', 'Finish 3 laps before VEX, JUNO and MARA. First across the line wins.'],
      ['DRIVING', 'W / Up speeds up, S / Down brakes (hold to reverse), A D steer.'],
      ['DRIFT', 'Hold SPACE through a corner to slide — fast, but loose.'],
      ['NITRO', 'Hold SHIFT on a straight for a boost. The meter refills over time.'],
      ['OFF TRACK', 'Sand and scrub drag your car down. Get back on the tarmac.'],
      ['LAPS', 'Cross the checkered line after each full loop. Lap times count.'],
      ['PAUSE', 'P or Esc pauses. R restarts the race from the grid.'],
    ];
    let y = 132;
    for (const [k, v] of lines) {
      text(k, W / 2 - 310, y, 16, COLORS.hudAccent, 'bold', 'left');
      text(v, W / 2 - 200, y, 15, COLORS.hudText, 'bold', 'left');
      y += 34;
    }
    text('PRESS H OR ENTER TO GO BACK', W / 2, 386, 18, '#ffffff', 'bold', 'center');
  }

  function drawCountdown(view) {
    const v = view.countdown;
    const label = v > 0.2 ? String(Math.ceil(v)) : 'GO!';
    text(label, W / 2, H / 2 - 40, 120, v > 0.2 ? '#ffffff' : '#7ee081', 'bold', 'center');
    text('GET READY — W TO ACCELERATE', W / 2, H / 2 + 60, 20, '#e8e4d8', 'bold', 'center');
  }

  function drawPaused() {
    dim(0.6);
    text('PAUSED', W / 2, H / 2 - 30, 64, '#ffffff', 'bold', 'center');
    text('P — RESUME      R — RESTART      ENTER — RESUME', W / 2, H / 2 + 40, 20, '#e8e4d8', 'bold', 'center');
  }

  function drawFinish(view) {
    dim(0.8);
    // Checkered banner.
    const bw = 560;
    const bx = W / 2 - bw / 2;
    for (let i = 0; i < 14; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#fff' : '#141414';
      ctx.fillRect(bx + i * (bw / 14), 56, bw / 14, 18);
    }
    const won = view.position === 1;
    text(won ? 'YOU WIN!' : `FINISHED P${view.position}`, W / 2, 118, 56, won ? '#ffd166' : '#ffffff', 'bold', 'center');
    text(`RACE COMPLETE  ·  ${TOTAL_LAPS} LAPS AROUND COPPERLINE`, W / 2, 158, 16, '#e8e4d8', 'bold', 'center');
    panel(W / 2 - 300, 182, 600, 168);
    let y = 208;
    for (const s of view.standings) {
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(W / 2 - 272, y, 7, 0, Math.PI * 2);
      ctx.fill();
      text(`${s.pos}. ${s.name}`, W / 2 - 256, y, 17, s.isPlayer ? COLORS.hudAccent : COLORS.hudText, 'bold', 'left');
      text(s.finished ? formatMs(s.time * 1000) : `LAP ${s.lap}/${TOTAL_LAPS}`, W / 2 + 272, y, 17, COLORS.hudText, 'bold', 'right');
      y += 32;
    }
    text(`BEST LAP  ${formatMs(view.bestLapMs)}`, W / 2, 318, 16, '#cfd3dc', 'bold', 'center');
    if (view.newBest) text('★ NEW BEST TIME ★', W / 2, 348, 22, '#ffd166', 'bold', 'center');
    text('R — RACE AGAIN      ENTER — TITLE', W / 2, 396, 20, '#ffffff', 'bold', 'center');
  }

  /** Paint one frame. `view` carries the world, screen and HUD values. */
  function draw(view) {
    const st = view.world;
    const player = st.player;
    ctx.clearRect(0, 0, W, H);
    if (view.screen === SCREEN_TITLE || view.screen === SCREEN_HOWTO) {
      drawTitle(view);
      if (view.screen === SCREEN_HOWTO) drawHowTo(view);
      return;
    }
    if (view.screen === SCREEN_FINISH) {
      // Keep the track behind the results: camera on the finish line.
      drawWorldView(SAMPLES[0].x, SAMPLES[0].y, 1);
      drawFinish(view);
      return;
    }
    // Race views: camera follows the player.
    drawWorldView(player.x, player.y, 1);
    if (view.screen === SCREEN_COUNTDOWN) drawCountdown(view);
    if (view.screen === SCREEN_PLAY) drawHUD(view);
    if (view.screen === SCREEN_PAUSED) {
      drawHUD(view);
      drawPaused();
    }
  }

  function drawWorldView(cx, cy, zoom) {
    const vw = W / zoom;
    const vh = H / zoom;
    const sx = Math.max(0, Math.min(WORLD.width - vw, cx - vw / 2));
    const sy = Math.max(0, Math.min(WORLD.height - vh, cy - vh / 2));
    // Paint the visible slice of the pre-rendered world.
    ctx.drawImage(worldCanvas, sx, sy, vw, vh, 0, 0, vw * zoom, vh * zoom);
    // Cars and dust in screen space, offset by the camera origin.
    ctx.save();
    ctx.translate(-sx * zoom, -sy * zoom);
    ctx.scale(zoom, zoom);
    drawDust(viewDust);
    for (const car of viewCars) drawCar(car);
    ctx.restore();
  }

  // Cars/dust are supplied per frame through these module-level slots so
  // drawWorldView can stay small.
  let viewCars = [];
  let viewDust = [];

  return {
    resize,
    draw(view) {
      viewCars = view.world.cars;
      viewDust = view.world.dust;
      draw(view);
    },
  };
}
