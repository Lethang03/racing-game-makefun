# Copperline GP

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Lethang03/racing-game-makefun/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Lethang03/racing-game-makefun/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A top-down desert circuit racer built for the
[make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000).

You race **3 laps** around the Copperline circuit — a closed loop of sweepers
and hairpins cut through the desert — against three rivals (**VEX**, **JUNO**
and **MARA**). Cross the checkered line first to win. The dirt slows you
down, so stay on the tarmac; hold **SPACE** to drift the corners and
**SHIFT** for a nitro boost down the straights.

## How to play

| Control | Action |
| --- | --- |
| W / ↑ | Accelerate |
| S / ↓ | Brake, hold to reverse |
| A D / ← → | Steer |
| SPACE | Drift (handbrake) |
| SHIFT | Nitro boost |
| P / Esc | Pause |
| H | How to play |
| M | Sound on/off |
| R | Restart race |

The HUD shows your lap, race time, best time, position, a live standings
strip, speed in km/h, the nitro meter and a minimap. Your best total time is
saved in the browser.

## Play it

No build step, no network: serve `game/` with any static server and open
`index.html` in a desktop browser.

```sh
node serve.ts   # then open http://localhost:8080
```

## How it is built

- `game/` — the game as static files: `index.html` plus ES modules under
  `game/src/` (`main.js`, `world.js`, `render.js`, `track.js`, `input.js`,
  `audio.js`, `shots.js`, `config.js`, `random.js`). All art is drawn in
  code on canvas; all sound is synthesized with WebAudio.
- `main.ts` — the Node 22 program that hands the entry in: it copies
  `game/` and `screenshots/` to the output directory and writes
  `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game's own code at 1280×480.

## License

MIT — see [LICENSE](LICENSE).
