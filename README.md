# Granary Astrolabe

A 2D orbital arcade game built with HTML5, CSS3, JavaScript, and `<canvas>`.

## Project Structure

```text
GRANARY astrolabe/
├── index.html   # Page markup, canvas, HUD, and overlays
├── style.css    # Theme styling, layout, and responsive rules
├── game.js      # Game engine, rendering, input, audio, and loop
└── README.md    # Project overview and instructions
```

## Features

- Concentric rotating brass astrolabe rings with engraved degree ticks and zodiac dial
- Responsive full-viewport `<canvas>` with `devicePixelRatio` scaling
- Keyboard, mouse, and scroll-wheel controls
- Progressive Cycles / Seasons (`SPRING`, `SUMMER`, `AUTUMN`, `SOLSTICE`)
- Combo multiplier, Solar Pulse radial beam, and Equinox Blast shockwave
- Procedural Web Audio sound effects with mute toggle
- Persistent high score via `localStorage`

## Controls

| Action | Keys / Input |
| :--- | :--- |
| Orbit Ring | `A` / `D`, `←` / `→`, or Mouse move |
| Shift Ring | `W` / `S`, `↑` / `↓`, Scroll wheel, or Click near a ring |
| Solar Pulse | `Space` or Left Click |
| Equinox Blast | `Shift`, `E`, or Right Click |
| Pause | `P` or `Esc` |
| Toggle Audio | `M` |

## Run Locally

Open `index.html` in any modern web browser, or serve the folder with a local static server:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.
