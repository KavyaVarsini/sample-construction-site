# sample-construction-site

A 2D cartoon-style construction site resource and crew management simulation built with HTML5 Canvas, CSS, and vanilla JavaScript.

## Features

- **Single-Screen 2D Canvas (`960 × 540`)** with responsive 16:9 scaling and scroll-prevention during gameplay.
- **Five Functional Zones:** HUD Information Area, Worker Waiting Area, Material Storage Area, Active Construction Task Area, and Completed Task Area.
- **Animated Worker Crew:** `Sam`, `Maya`, and `Leo` with idle, walking, and working animations, assigned/unassigned states, smooth movement, obstacle avoidance, and waiting behavior.
- **Material Inventory System:** Tracks `Bricks`, `Cement`, `Steel`, and `Wooden Planks` with live Remaining (`R`), Used (`U`), and Available (`A`) counts.
- **Two Balanced Levels:**
  - **Level 1 (Beginner Site):** 3 simple tasks, no moving obstacles, no time limit, generous materials, and a 5-step interactive tutorial.
  - **Level 2 (Commercial Complex):** 5 interdependent tasks, limited 3-worker crew, tighter material stock, moving blockers (supply cart, mini-loader, temporary hazard barrier), restricted zones, and a 120s countdown timer.
- **Game States & UI:** Main Menu (with level select, instructions toggle, sound toggle, and restart), Level Intro, Playing, Paused (`P`/`ESC` or HUD Pause button), Victory (with score breakdown & efficiency grade `S/A/B/C`), and Failure (with incomplete task list).
- **Audio & Visual Feedback:** Synthesized Web Audio API sound effects (no external audio files) and subtle particle bursts on material allocation and task completion.

## Project Structure

```text
construction_site/
├── index.html   # Main HTML page with #game-container and 960×540 <canvas>
├── style.css    # Responsive centering, framing, and scroll prevention
├── script.js    # Complete game engine, rendering, UI, audio, and levels
├── assets/      # Directory reserved for optional future assets
└── README.md    # Project documentation
```

## Local Execution Instructions

1. Clone or open this repository locally.
2. Open `index.html` directly in any modern desktop browser (Chrome, Edge, Firefox, Safari).
   - Optionally, serve the folder with a local static server such as VS Code Live Server or `npx serve .`.

## Gameplay Instructions

1. On the **Main Menu**, choose **Level 1 (Easy)** or **Level 2 (Hard)** and click **START GAME** (or press `Enter`).
2. **Assign a worker:** Click a worker in the blue Waiting Area, then click a task row in `CONSTRUCTION TASKS`.
3. **Allocate materials:** Click a material chip at the top (`Bricks`, `Cement`, `Steel`, or `Wooden Planks`), then click a task that requires it.
4. **Unassign a worker:** Right-click any assigned worker (or select them and click their task row again).
5. **Pause / Resume:** Click the `||` button in the top-right HUD corner or press `P` / `ESC`.
6. Complete all required tasks before time runs out (Level 2) to earn your final score and efficiency rating!

## Known Limitations

- Designed primarily for desktop mouse input (click and right-click).
- Uses procedural Canvas 2D drawings and synthesized Web Audio API SFX rather than external sprite sheets or audio files.
