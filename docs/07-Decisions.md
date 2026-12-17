# Afterwake — decision record

This is the tie-breaker for initial prototype defaults, not a promise to ship these numbers. Record an experiment before changing the values that two different systems depend on. When building, keep them in one versioned ruleset; do not copy constants between client and server.

## Product defaults

- **Concept:** third-person chase-camera surf survival. Keyboard only, desktop browser, local solo and private invite-based 2–4 player rooms. No bots required for solo. The target experience is 6–8 minutes; first test 60–90 seconds, then a three-minute vertical slice.
- **Opening district:** Bellwater Basin. One oil-blue mirror sea above submerged streets, with a distinctive central clocktower, 65 m starting radius and a readable 12 m steering lip. The first visual payoff is **The City Lights Below**: the actual loop opens a window and briefly illuminates the city beneath. A kill effect never claims an enemy outside the authoritative capture polygon was hit unless a separately identified effect applies.
- **First targets:** Skates form the friendly-to-read flock; Needles telegraph a straight lane; Shepherds split a flock. Bellkeeper is the moving weak-point finale for the three-minute slice. No second biome until these silhouettes work from the chase camera.
- **Solo wins before scope expands:** the game is worth playing without co-op, accounts, goals of the day, a store, or a long campaign. Work multiplayer architecture early but don't expand the beta until the one-minute hook passes.

## Input and timing baseline

All distances refer to arc-length or horizontal world-plane meters, never display pixels.

| Item | Initial hypothesis |
|---|---|
| Forward | Automatic 12 m/s. A/D carve at up to 120°/s. Full baseline circle about 3 seconds. |
| Tighten | Hold S: 9 m/s / 150°/s; tighter radius for a worn-down or crowded lane. |
| Stretch | Hold W: 16 m/s / 90°/s; greater reach but a wide full circle uses almost the whole wake window. Mutually pressed W/S return to neutral. |
| Dash | Space: 22 m/s for 15 fixed ticks (0.25 s at 60 Hz), 144-tick cooldown (2.4 s) from activation. During those 15 ticks ordinary contact cannot take hull; steer at the baseline 120°/s. Holding a key does not stack activations. |
| Retained movement | Live wake age at most 4 s; bounded per-rider samples. Subdivide segments to ≤0.40 m wherever faster dashes would skip a seam. Never extend gameplay reach because rendering has fewer samples. |
| Strong closure | An exact crossing of eligible centerlines or an explicitly cued near-join. Candidate older strand ≥0.8 s; new enclosed area ≥16 m². Assist within 1.0 m, with crossing-angle range 25°–155° or enough accumulated turn to justify a nearly parallel full carve (≥300°). Reject plain collinear overlap, backtracking and endpoint chatter. Use the Technical Design for geometry/tie breaks, and test fixtures before locking values. |
| After a seal | A self-loop consumes its used shape once and restarts that rider’s live wake at the physical seal point. A Stitch uses a pair cutoff without consuming either personal wake: two exact, distinct crossings, endpoints >2 m apart, two arcs each spanning at least 48 ticks, and a simple polygon of at least 16 m². No proximity-only Stitch endpoints. |
| Survival | Start with three hull. First catch plus 3 seconds of grace, capped at the first 15 seconds. 1.25 seconds of safety after a hit. Evaluate valid shatters before damage on that tick; multiple contacts cannot erase multiple hull at once. No Last Light recovery required for the hook; fuller modes test one shared wipe reserve (“Last Light”) with a fast recovery, two hull restored, and 1.25 seconds of safety. An individual co-op knockout can recover earlier through a rescue loop or return after six seconds while a teammate stays afloat. |
| Score and feedback | Before upgrades: 100 per direct ordinary shatter; three or more direct ordinary hits make a Chorus (150 each), with at most two outside effects within 3 m for 50 each. No recursive shatters or duplicate kill credit. A direct Bellkeeper bell hit is 500; never splash its weak point. Sounds and scoring use the same event IDs. |

## Simulation, camera and rendering baseline

- **60 Hz** fixed gameplay simulation local and authoritative online. **20 Hz** state snapshots, **30 Hz** regular input plus immediate key edges where rate-limited. Presentation runs independently at display refresh and corrects gently. No physics result depends on rendering or browser refresh.
- First perf target: **60 FPS** at 1080p on a representative integrated-GPU laptop after warmup, with lower resolution and effects as needed. Measure frame-time distribution, not averaged FPS alone. There is a playable 30 FPS quality fallback. Profile real hardware separately from software/headless Chromium.
- Design caps begin around **96 active foes**, **90 draws per frame**, **180k rendered triangles**, **768 medium / 480 low particles**, and **two overlapping city-reveal masks**. Test worst case (two loops + boss + four clients). Simplify visual decorations before reducing authoritative hazards or unfairly changing online rules.
- Camera view stays behind and slightly above the board, stabilizes horizon, and avoids mandatory roll. Test a default near 58° vertical FOV and a wider preset near 68° rather than hardcoding an industry default. Camera drift and lateral sweeps should help reveal the desired crossing. Reduced motion omits roll/shake/zoom impulses, preserves actionable cues.
- Use a fake mirror and local mask reveal, not a full duplicate scene or GPU-readbacks for gameplay. No strobe or full-screen success flash. Shape and rhythm duplicate every essential color signal.
- Start with TypeScript for shared rules, Vite-style builds and a WebGL renderer familiar to the team. Choose exact renderer/server package versions at implementation after checking compatibility and startup budgets. Lumen Horde is a reference, not a required code dependency.

## Decisions deferred until playtest

| Question | Current preference | What would change it |
|---|---|---|
| How early should the camera teach closure? | A quiet in-world join cue, no modal instructions. | First-time players can steer but leave without discovering the attack. Compare animated wake cue versus one line of text at the first opportunity. |
| Should the wake assist be disabled for experts? | Same assist for now, explicit cue; optional harder scoring later. | Skilled riders can produce accidental assists they cannot turn off. Try training controls or optional seeded challenge variants, without fragmenting default rules. |
| Is Last Light necessary? | One team/solo reserve candidate after the hook, fast re-entry. | Defeats become meaningless, or solo failure feels punitive while team revives are free. Tune one shared risk threshold rather than layering currencies or special roles. |
| How many upgrades should ship? | Two decisions in the slice; more only if distinct route choices. | Playtesters cannot tell builds apart, or one option dominates. Change the choice effects, not pool size. |
| What counts as competitive? | Personal run feedback and same-seed retry; no leaderboard. | Players ask to compare, online integrity costs are understood. Do a separate design review before ranked play or public data. |
| Touch or gamepad at launch? | Keyboard-first desktop. No mouse is needed, gamepad/touch not required. | Real touch/controller demand plus a prototype that preserves the precision and control parity of a closure. |

## Prototype grades

- **A: clearly teachable** — new players can create intentional loops without coach narration, loss reasons are visible, and solo replay is voluntary.
- **B: striking but unclear** — test wake/camera variants; do not add enemies, unlocks or competitive systems yet.
- **C: technically fragile** — reproducible deterministic issues, slow frames or overlap errors; rework geometry/effects before making more content.

Keep this as a living log. Add date, files/test seed, decision, evidence and next review trigger for each change. No one has validated these targets on a real device yet.
