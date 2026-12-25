# Harpoon Rheostat

Harpoon Rheostat is a browser-based mechanical tether and circuit puzzle. Use a ceiling gantry and harpoon to move payloads, place bridge girders across gaps, adjust a rheostat to drive conveyors and power a magnetic gate, and guide polarity blocks into matching sockets.

## Levels

- **Level 1 — Training Factory:** learn harpoon latching, winching, bridge placement, conveyor control, and polarity links.
- **Level 2 — Industrial Challenge:** build two bridges, control two conveyor banks, open a resistance-powered gate, and avoid a polarity repulsor.

## Run locally

The game uses JavaScript modules, so serve this folder over HTTP instead of opening `index.html` directly as a file.

From this folder, run:

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

Then open <http://127.0.0.1:8000> in a browser. Stop the server with `Ctrl+C`.

Python 3 is required for this launch method. The game itself has no package installation or build step.

## Controls

| Input | Action |
| --- | --- |
| Left-click the playfield | Fire the harpoon; click a ceiling dock to move the gantry |
| Left-click while attached or while the harpoon is flying | Detach or cancel the harpoon |
| Right-click the playfield | Detach the harpoon |
| W / S | Reel the attached cable in / extend it |
| A / D | Lower / raise rheostat resistance |
| Left / Right Arrow | Decrease / increase the active conveyor bank throttle |
| Up / Down Arrow | Select conveyor bank 1 / 2 (Level 2) |
| 1 / 2 / 3 | Select a gantry dock |
| R | Restart the current level |
| F | Toggle fullscreen |
| Space / Esc | Pause or resume; Esc exits fullscreen first |

Equivalent controls for winching, resistance, conveyors, bank selection, restart, pause, and fullscreen are available through the on-screen interface.

## Project files

- `index.html` contains the game interface and loads `js/main.js` as an ES module.
- `css/styles.css` styles the interface and responsive canvas.
- `js/` contains the game loop, simulation, physics, renderer, input, UI, level definitions, and procedural Web Audio effects.
- `_backup_pre_upgrade/` preserves the prior source snapshot.

The game uses browser Canvas 2D and Web Audio APIs. No external assets or runtime libraries are required.
