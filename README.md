# GeoDasher

A neon rhythm platformer in the browser, inspired by Geometry Dash. All code, levels, art and music are its own.

## Play
- Simplest: open `index.html` in a browser.
- With online features: `npm start` (Node 18+), then open http://localhost:8080
- GitHub Pages: Settings → Pages → deploy from `main`, root folder. Online features need the server hosted elsewhere (set its URL in Settings).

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
- 5 levels (stars), 2 platformer levels (moons), 3 secret coins each, and a daily level
- Practice mode, ghost of your best run, death markers
- Editor with undo, play-from-here, level codes and publishing
- Device profiles, online accounts, cloud save, online levels, likes, leaderboards
- Orbs, icon shop, achievements, generated chiptune music

## Tests
`npm test` runs a bot that beats every built-in level (and reaches every coin) with the real physics,
checks 60 daily levels, and tests the server.

## Server notes
Data is stored in `server/data.json`. Passwords are hashed with scrypt. Level verification and leaderboard
times come from the player's browser, so they can be faked. Before a public launch add HTTPS,
server-side replay checks and a real database. Device profiles only separate progress on one browser;
they are not a security boundary.
