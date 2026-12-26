# GeoDasher

A neon rhythm platformer in the browser, inspired by Geometry Dash. All code, levels, art and music are its own.

## Play
- Simplest: open `index.html` in a browser.
- With online features: `npm start` (Node 22.13+), then open http://localhost:8080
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
- 9 levels (stars), 2 platformer levels (moons), 320 skins, news, creator profiles, daily rewards, 3 secret coins each, and a daily level
- Practice mode, ghost of your best run, death markers
- Editor with undo, play-from-here, level codes and publishing
- Device profiles, online accounts, cloud save, online levels, likes, leaderboards
- Orbs, icon shop, achievements, generated chiptune music

## Tests
`npm test` runs a bot that beats every built-in level (and reaches every coin) with the real physics,
checks 60 daily levels, and tests the server.

## Windows .exe
Every push builds it: **Actions → Build Windows exe → latest run → GeoDasher-windows**.
Or locally: `npm install && npm run exe`. It is unsigned, so Windows SmartScreen may warn (More info → Run anyway).

## Free online server (Cloudflare Workers + D1)
1. Create a free account at cloudflare.com and open **Workers & Pages** once to pick your `workers.dev` name.
2. Copy your Account ID, and create an API token from the **Edit Cloudflare Workers** template, adding **D1: Edit**.
3. In this repo: **Settings → Secrets and variables → Actions**, add secrets `CLOUDFLARE_API_TOKEN`,
   `CLOUDFLARE_ACCOUNT_ID` and `OWNER_KEY` (a long random password only you know).
4. Merge into `main` (or run **Actions → Deploy server**). The log shows your address.
5. Add an Actions **variable** `SERVER_URL` with that address and re-run the exe build.

## Become the owner
In **Account → Online account**, register the name `MxrMC` (or `Mxr`, `MxrGH`) and enter your `OWNER_KEY`.
The owner gets a crown, every icon, the **★ Rate** button, and can delete any level or comment.
Do this right after deploying. Never share the key.

## Songs
Set a Newgrounds song ID in the editor's Settings. In the .exe, **♪ Song** opens the Newgrounds page and
captures the file when you press its Download button. In a browser, download it yourself and pick the file.
Only songs the artist lets you download will work; follow each song's licence and credit the artist.

## Server notes
Level verification and leaderboard times come from the player's game, so they can be faked.
The free plan has daily limits; when reached, online features pause until the next day (UTC).
