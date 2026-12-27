# GeoDasher

A neon rhythm platformer in the browser, inspired by Geometry Dash. All code, levels, art and music are its own.

## Play
Open `index.html`, or run the Windows `.exe` built by GitHub Actions.

## Controls
| Action | Keys |
|---|---|
| Jump / fly | Space, W, Up, click, tap |
| Move (platformer) | A/D, arrows, on-screen buttons |
| Pause / restart | Esc or P / R |
| Practice checkpoint: place / remove | Z / X |
| Editor | Drag to paint, right-click erases, Shift-drag or wheel to scroll, Ctrl+wheel zoom, Ctrl+Z/Y |

## Features
- Modes: cube, ship, ball, UFO, wave, robot, spider, swing. Orbs, pads, gravity, size and speed portals
- 9 levels (stars), 2 platformer levels (moons), 320 skins, news, creator profiles, daily rewards, 3 secret coins each, and a daily level
- Practice mode, ghost of your best run, death markers
- Editor with undo, play-from-here, level codes and publishing
- Online accounts, cloud save, online levels, likes, leaderboards
- Orbs, icon shop, achievements, generated chiptune music

## Tests
`npm test` runs a bot through every level and coin, at ~60 ms input steps so nothing needs frame-perfect timing, plus 60 daily levels.

## Code
- `engine/engine.c`: the physics, compiled to WebAssembly with `npm run engine` (needs clang and wasm-ld) into `js/wasm.js`.
- `js/`: menus, drawing, sound and editor.
- `supabase/schema.sql`: the database and the `gd_api` function. The game's address and publishable key are in `js/config.js`.

## Windows .exe
Every push builds it: **Actions → Build Windows exe → Artifacts**. `GeoDasher-Setup.exe` installs the game with desktop and Start menu shortcuts; `GeoDasher.exe` runs without installing.

## Accounts and owner
Register in **Account**. The owner is the pre-made `MxrMC` account (`owner = true` in the `gd_users` table); change its password after the first login.
The owner can rate levels, post news, delete any level or comment, and has every icon.
A paused free Supabase project takes the online features offline until it is restored.

## Songs
Set a Newgrounds song ID in the editor's Settings. In the .exe, **♪ Song** opens the Newgrounds page and
captures the file when you press its Download button. In a browser, download it yourself and pick the file.
Only songs the artist lets you download will work; follow each song's licence and credit the artist.

