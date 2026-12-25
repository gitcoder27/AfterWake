# Afterwake

A 3D surf survival game with keyboard and touch controls. Carve across your own wake and the water opens onto the drowned city below. Catch glass rays inside the loop. With a friend, cross each other's wakes twice to close a shared Stitch.

## Play

- **Solo** works without a server after the page or downloadable standalone HTML loads. Enter or choose Play solo. Hold A/D or Left/Right to carve, W/Up to stretch, S/Down to tighten, Space to dash. Press 1/2 to choose an offered upgrade. Esc/P pauses solo; M toggles sound; F toggles fullscreen when the browser allows it. Retry keeps the run seed. The settings include lowered render quality, reduced motion, and contrast controls.
- **Phone or tablet:** use the bottom left/right arrows to carve a circle, hold Tight or Wide with a steering thumb to adjust your turn, and tap Dash with another finger. Let go to straighten. The game clears held touch controls when a contact is cancelled, you rotate or leave the page, or a menu or upgrade opens.
- **Private co-op** needs the optional Afterwake Node server. Use Create room, share the private invite only with intended players, then ready/start. Standalone and static-only delivery do not host rooms. There's no public room directory or chat.
- Modes: First tide is the 75-second practice run, Basin run is a three-minute arena and boss run, and Long vigil is a six-minute survival run. Your own browser keeps local settings, best scores, and a single flag that stops the first-catch lesson once learned. No login or tracking required for solo.

## Run a local copy

Use Node.js 24 or a compatible Node version, then:

```sh
npm ci
npm run build
npm start
```

Open the loopback address printed by the server (default http://127.0.0.1:4173). Open two visible windows on the same origin to test an invite; a hidden tab is treated as away. `npm run dev` is a Vite solo preview; it does not start the room server. To create the downloadable file:

```sh
node scripts/standalone.mjs dist Afterwake.html
```

For friends on other networks, the same build needs a reachable Node host with HTTPS and same-origin WebSocket upgrades. Keep production origins and audience explicit; the loopback server is not a deployment. No room membership or invitations are created by installing this project.

## Project map

- `src/sim/`: shared deterministic gameplay and loop geometry.
- `src/render/`: original procedural 3D scenery and effects.
- `src/input/`, `src/ui/`, `src/audio/`, `src/main.js`: keyboard and touch controls, sound and integration.
- `server/`, `src/net/`: optional authoritative room transport.
- `tests/browser/`: browser acceptance.
- [Design pack](docs/README.md): design baseline. Its numbers were proposals, not performance claims.

No files from Lumen Horde are needed to run this game. See release notes for what was actually verified.
