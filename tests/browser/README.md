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

To exercise the separate phone-sized, Android-style touch acceptance, including 320×568 / 390×844 portrait and 844×390 landscape, a real first seal, a second-finger dash, cancellation, rotation and tap pause/resume:

```sh
npm run build
BROWSER_PATH=/path/to/chromium npm run test:touch -- --capture
# Also supports --canvas, --static and --file path/to/Afterwake.html
```

It drives trusted Chromium touch contacts through Playwright/CDP. This emulates screen size and input, not a physical Android device, GPU, OS keyboard, or browser toolbar. The main `npm test` independently runs contact lifecycle and input-mask regression tests against the same production binder and deterministic gameplay simulation without requiring Chromium.

The focused onboarding and co-op debrief acceptance check also uses a local production build. It makes a real empty loop, learns a catch, retries without restarting the lesson, and waits for a natural First tide result with two riders:

```sh
node --test src/ui/onboarding.test.js src/ui/debrief.test.js
npm run build
BROWSER_PATH=/path/to/chromium npm run test:onboarding -- --canvas
```

The Node debrief fixture substitutes the browser surfaces and room transport while exercising the real app controller's state transitions; it is not a rendering or network timing test.

## Recovery regressions

With a built client and working Chromium:
```sh
BROWSER_PATH=/path/to/chromium npm run test:reliability
```
This suite deliberately interrupts a health probe, loses and restores a real
WebGL context, and interrupts one rider's local WebSocket before withholding
fresh frames briefly. It asserts the invite survives the probe retry, solo
time/hull/score freeze and require explicit resume, and co-op recovery status
persists until a fresh frame while the other rider continues. Use the usual
`--solo`, `--coop`, or `--canvas` switches to isolate applicable checks.

The scripts check for page errors, console errors, and unexpected external requests. They do not certify other browser engines, Internet connectivity, public deployment, difficulty balance or actual player enjoyment.
