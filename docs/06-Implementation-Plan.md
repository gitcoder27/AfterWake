# Afterwake — implementation plan

Read the [brief](README.md) and [decision record](07-Decisions.md) before beginning. This plan sequences work and evidence, not calendar dates or staffing promises. Advance on demonstrated feel and performance, not just completion of tasks.

## Build order

| Gate | Scope | Acceptance | Out of scope |
|---|---|---|---|
| G0: control feel | One small plane, proxy board, camera and keyboard state, instant restart, dry debug wake. Try stable chase and one wider preset. | Player can intentionally figure-eight, release held keys on blur, and restart without a mouse. Within one brief playtest, they can point at their live wake and understand their steering. Controls remain consistent across frame rates. | Art pipeline, new moves, networking. |
| G1: first loop | Single-rider fixed-step sim, closure, one enemy flock, one teachable near-join, deterministic sample and snapshot events, small VFX and audio cue. | 8 of a first group of 10 new laptop players close a first loop by 20 seconds unaided (the 15-second design target plus a test margin); ≥7 close a second by 45 seconds. Players can tell a rejected overlap from a successful grab. Audit repeat crossings and near-miss false positives. | Boss, hidden score combo rules, co-op. |
| G2: one great minute | 60–90 seconds, Bellwater Basin excerpt, one upgrade decision, one visually spectacular closure, compact results and one-key retry. | Observe voluntary retry before asking for opinions. Aim for ≥7 of 10 solo first-timers to restart unprompted. Stable prototype frame-time and no cue loss in low/reduced-effects modes. | Meta progression, many rooms, campaign. |
| G3: slice | Three minutes, two enemy behaviors, two drafts, first moving weak-point encounter, sound layers; cold load and readability audits. | Clean start-to-results on all target browser families; classifiable causes of losses; two upgrades measurably change routes. One session downloadable build or private shared playtest path only if asked. | Multiple biomes, lengthy cinematics, idle progression. |
| G4: private co-op | Two-player rooms/invites, authoritative closure, Stitch, disconnect/rejoin, quality/latency tests; then raise cap to four and tune. | No invisible partner crossing credits, no duplicate scoring, no required player role. At 150 ms RTT a late pulse and every provisional cue resolve the same way for all clients. Two-player playtest can reproduce Stitch without voice. | Public lobbies, chat, matchmaking, migration of rooms across regions. |
| G5: v1 candidate | Target 6–8 minute run, enough event variation, player-facing settings, stable pacing, replay seed, appropriately sized hosting. | Solo holds up in an order-balanced solo/co-op playtest; regressions and performance gates below pass; delivery and audience decisions explicitly approved. | PvP, daily events, public rankings, monetization. |

Small samples are decision signals, not statistical proof. If G1 or G2 misses, spend no time on more content: change one mechanic or one cue, run the same protocol again, and document the result.

## Work breakdown and integration contracts

**A. Freeze the contract**: write an input-action map, units, coordinate convention, fixed-step rate, who owns which state, actor IDs, ring-buffer limits, and events (loop formed, enemy hit, upgrade chosen, KO, revived, arena complete). Sim tests run with no renderer or sockets. Keep repository scaffolding for a new repo only; do not mutate the reference game.

**B. Physics and surface feel**: implement auto propulsion, steering modes, burst and cooldown, instantaneous simulation mode changes with visual easing, keyboard menu focus, configurable keys, and focus-loss neutral input. Camera reads interpolated transform plus smoothed heading, not raw key state. Add contrast and reduced-motion toggles before playtest. First-person camera is not a setting for v1.

**C. Closure engine**: build and test trail samples and swept segment intersections before art. Rejected closures carry dev-only reasons. Valid closures generate one stable ID and one authoritative/simple polygon. Compare exact crossings and accessibility-radius assistance on a fixed suite. Never score from a rendered pixel mask. Handle line overlaps, nearly collinear chords, wake expiry during closure, wrapped ring pointers and deterministic tie-breaks.

**D. Swarm and encounter**: use one predictable follower plus one clearly different pressure role. Keep dangerous things visible in world coordinates; do not rely on hue. Boss weak points obey the same inside-polygon rule. Publish timed beat fixtures and constant tuning in data. Designers own the first successful catch and result readability.

**E. Presentation**: get a readable water horizon, board silhouette, wake and living city reveal in place before reflective flourishes. Design defensive art tiers: if the GPU falters, the game looks simpler but communicates identical decisions. Add sound tied to gameplay events rather than per enemy or frame. Verify user-gesture sound start and persistent volume controls.

**F. Session experience**: provide Solo → Start, Friends → Create/Join, visible input help, pause/leave/reconnect, result clarity and repeat. A loss does not delete preferences. Don't require sign-in for offline play. Delay room hosting until a local simulation and playtest prove fun. Keep this phase opt-in and invite-only by default.

**G. Networking**: document authoritative command schema and snapshot version. Local prediction is presentation only until acknowledged. Validate input rates, room token length, membership, caps, build version, lifecycle and timeout behavior. Private test environment first, without public discovery. Build a headless multi-client harness before planning hosting.

**H. Test and polish**: use repeatable run seeds, raw input replays, rendering probes, browser tests, focus/key matrix, network fault simulation, and actual human play. Keep measureable visual fidelity comparisons through fixed scenes rather than subjective performance claims.

## First implementation tickets

| ID | Ticket | Depends on | Done looks like |
|---|---|---|---|
| AW-01 | Fixed-step solo sim + keyboard translation | G0 decisions | Sim replay gives same checksum; no web globals in sim. |
| AW-02 | Chase camera and feel sandbox | AW-01 transform contract | Two camera presets and captured cone/framing comparisons; Tab, Escape and remapped keys work. |
| AW-03 | Trail sampling + swept closure candidate | AW-01 | Rotation consumes known arc at a deterministic cut point; debug overlay marks valid/invalid seams. |
| AW-04 | Resolve enemy hits from polygons | AW-03 | Exact boundary behavior, stable hit ordering, no double hits, documented multipliers. |
| AW-05 | 60-second authored first run | AW-02, 04 | First swarm, baseline upgrade, results and reset; fresh profile can play without reading an overlay. |
| AW-06 | Signature water and glass break | AW-03 event shape, AW-05 | Reveal localized to the actual polygon; readable at low and reduced settings. |
| AW-07 | Browser/geometry/latency harness | AW-01, 03 | CI-grade fixed scenarios; allow reproducible render and GC spikes, no fabricated FPS number. |
| AW-08 | Co-op transport proof | AW-07, G2 pass | Private two-client room shares events; solo remains functional offline. |
| AW-09 | Stitch + revive + reconnect | AW-08 | Same polygon outcome on every client; bounded KO and departed-wake rules. |
| AW-10 | Full slice and release readiness | AW-06, 09; G1/G2 signals | Boss, whole 3-minute slice, two-player then four-player checks, privacy and quality review. |

## Verification and handoff checklist

- Unit: geometry fixtures, rare edge combinations, score and upgrade rules, packed state sizes, valid lifecycle transitions, identical simulation hashes for same input. Fuzz benign crossings and malformed application commands in isolated tests; don't use a live service for stress tests.
- Browser: cold start; keyboard-only focus; simultaneous keys; held keys when tab hidden; two consecutive loops; upgrade; death → retry; offline solo; software rendering as a fallback smoke; real GPU profiles for shipping decisions. Test keyboard layouts and reduced motion, low vision/wake identity, closed captions for important sound cues.
- Multiplayer: invite create/join/rematch, return after brief disconnect, host disappearance, reconnect token expiration, no hidden public history; 2/3/4 participants and previous-solo intact. Simulate latency and stalls, compare authoritative loop IDs and event outcomes. No provider or public live queue is needed for tests.
- Performance: record median and P95 frame time, peak draw calls, GPU tier and resolution, test timestamp/commit, warm vs cold start, per-room server tick cost and actual bytes sent. Limit frame telemetry to explicit local or consented playtests.
- Promotion: each tested change lands with current decisions, score behavior, fixture seed, known issues, and what wasn't run. A synthetic browser pass is not a human playtest; a fast machine isn't representative of a laptop.

## Risk register

| Risk | Signal | Mitigation / owner role |
|---|---|---|
| Closing loops feels accidental | Players can't predict when the wake joins | Gameplay + engine: brighten one eligible segment, show aim of the assisted snap, fuzz invalid geometry. Keep generous but understandable. |
| Chase camera hides flanks or reconnect seam | Players curl camera manually or lose track of board | Camera/art: stable horizon, angle/zoom tuning, offscreen threat edge cues. Never move an obstacle to solve camera framing invisibly. |
| Solo gets repetitive | No extra retry after two clean rounds | Content: two wave roles and one upgrade that makes broad vs tight decisions; remove shallow bonuses before adding items. |
| Co-op crowds out agency | Teammate farms every kill or blocks loops | Gameplay/network: no body collision, shared scores without exclusive control, compare contribution and duration, keep fallback without any partner. |
| GPU pressure exceeds budget | Frame spikes as glass shatters | Art/engine: bounded ribbon vertices and shard pools, no full-scene per-frame reflections, dynamic render scale and perf gates. |
| Timing assumption conflicts with browser reality | Resize/tab suspend produces simulation catch-up or stray inputs | Engine/QA: fixed maximum substeps, clear input on blur, pause solo and handle network suspension explicitly. |
| Multiplayer hosting scope grows | A private invite needs an account or manual VM operations | Product/engine: prototype one room transport in a small private staging host; separate authorization and deployment from ordinary play. |

### Conditions to greenlight the first coding pass

Confirm the central promise and provisional controls, choose target laptop/browser test hardware, reproduce the boundary turn case on paper, and allocate the first playtest. Deciding a hosting provider, competitive leaderboard, or store page is not needed.
