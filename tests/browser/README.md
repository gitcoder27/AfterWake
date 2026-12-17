# Browser acceptance

From the project root with locked dependencies installed, use a Playwright-compatible Chromium executable (`BROWSER_PATH`) or the locally installed Playwright Chromium:

```sh
npm run build
BROWSER_PATH=/path/to/chromium node tests/browser/smoke.mjs --finish --capture
```

The default suite launches a new loopback instance of the production server, checks menus and accessibility preferences, plays First tide offline after initial load, then creates one private room with two isolated browser contexts. The test uses real key input and reads opt-in `?debug=1` observations. It does not modify the clock, inject gameplay state, change the seed, or join anyone else's room.

- No flags: plays through the first upgrade and a same-seed instant retry, then checks co-op. `--finish` also waits for a natural win/loss and retries from results instead of pressing R mid-run.
- `--solo` or `--coop`: run only one part. `AW_PORT` changes the loopback port from 44751.
- `--coop --seats 4`: the first guest pastes a private invite, two more open the actual link. Checks that the invite is removed from the address bar, ready-up works and all clients see the same score.
- `--static`: start Vite preview, check the no-room-server state and play solo. `--file path/to/Afterwake.html`: test a single-file build directly with networking off, no HTTP process. Use only one of these modes at a time.
- `--capture`: save screenshots in ignored `tests/browser/artifacts/`. Treat local lobby screenshots as private until the temporary server shuts down.
- `--canvas`: disable WebGL and check the Canvas 2D fallback.
- `AW_SWIFTSHADER=1`: explicitly request software WebGL for trusted local builds where no GPU is available. The engine and host graphics backend are logged separately. Live-game RAF median/p95 are scheduling diagnostics at the reported viewport, **not** a physical display or target-hardware benchmark.

The script checks for page errors, console errors, and unexpected external requests. It doesn't certify other browser engines, Internet connectivity, public deployment, difficulty balance or actual player enjoyment.
