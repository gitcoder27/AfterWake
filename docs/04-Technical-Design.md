# Afterwake: technical design

**Engineering target, not a benchmark.** Build a game that gives the same answer to “did that count?” at 30, 60 and 144 FPS, in solo and in a private room. All capacities and timing choices below are starting tests. [Decision record](07-Decisions.md) owns tuning; [implementation plan](06-Implementation-Plan.md) owns scope.

## 1. What the game actually simulates

The camera sees a 3D sea. The referee sees lines and points on a flat map. The board can bank over a wave and a ray can leap, but their shadows mark the positions that count. The bell’s visible target must stay attached to its capture point. A wave crest cannot hide a valid catch or invent one.

| Choice | Why start here | Evidence that would justify changing it |
|---|---|---|
| TypeScript rules shared by browser and room service; Vite-style client, Three.js/WebGL 2 renderer, a small long-running TypeScript WebSocket service | One game kernel, small pools of actors and explicit geometry. Reuse the familiar workflow, not Lumen Horde assets or systems. | Profile a thin custom water/ribbon pass if the scene graph dominates. Do not require WebGPU for the first playable build. Pin tool versions only after smoke tests. |
| 60 Hz simulation, independent drawing | At 22 m/s the board advances about 0.367 m each step. At 30 Hz that is 0.733 m, nearly the entire assist radius. | If measured room cost is excessive, first lower AI planning frequency, not rider motion or contact precision. |
| Local solo referee; server referee online | No round trip to play alone. No player owns the fate of a shared enclosure. | Peer-hosting needs migration and a different trust model. Lockstep makes a slow partner affect steering. Neither is worth starting with. |
| Simple, explicit polygons | A rider sees one illuminated area, including its exact edge. | Consider splitting tangled shapes into faces only if playtests show repeated deliberate figure-eights failing. Never substitute a convex hull: it captures the bay of a crescent. |

### Small independent modules

- **Rules** own tick constants, tuning, spawn scripts, seeded randomness and immutable run version. **Sim** consumes state plus commands and produces the next state and ordered events. No browser, renderer, clock, socket or unseeded random calls inside.
- **Geometry** consumes two-axis samples, returns contact stations, validated rings, point membership and rejection codes. It has no notion of damage, sound, color, ownership of rewards or network delay.
- **Session** drives the sim locally or in a room. **Protocol** validates and packs commands, snapshots and events. The same recorded command tape must run in a browser-free test.
- **View** reads snapshots and events. It owns camera, pose, quality, visual interpolation and sound. It never returns a collision answer. **Harness** inspects fixtures, hashes, costs, raw accepted rings and the difference between predicted and confirmed hits.

## 2. Clock and movement contract

Use integer ticks and a monotonic time accumulator. Solo advances at most five steps per render callback. On blur or a long stall, clear held actions, stop the solo clock, discard wall-time debt and require explicit resume. Never advance an absent player through seconds of damage. Online, the room clock keeps authority; a lagging view requests fresh state instead of replaying unseen combat at high speed. A congested server takes bounded catch-up batches, signals overload and stops admitting rooms before it sacrifices collision steps.

**Coordinates.** Store signed integer X/Z positions, 256 units per meter, in a tested envelope of ±256 m. A heading unit is 1/120° with 43,200 units per full turn. The three base steering increments are 240, 300 and 180 units per tick (normal, tighten, stretch). Use the midpoint heading for the step, then commit the full turn. Ship one checked integer sine/cosine table, scale 32,767; accumulate speed × 256 × direction on each axis, emit whole units by signed truncation against 60 × 32,767, carry the remainder. Include remainders in replay and reconciliation. Keep easing in the picture, not the drive train.

Map remappable physical keys to actions before the sim. Sample held controls once per tick. Opposing directions cancel. Accept only rising dash edges when ready. For activation T, dash lasts T through T+14, preserves normal turn control and protects against hostile contact. Next legal activation is T+144. Never teleport during a burst. Sample every step, including a dash; any future movement over 0.40 m in one step must be subdivided, time-ordered and rebudgeted before shipping.

**Boundary test.** Radius 65 m, visible current from 53 m. Ease an outward course toward the nearer inward tangent. Latch the chosen turn side on entry (steering preference breaks a head-on tie), so the current cannot oscillate. First safety experiment: if still outward at 56 m, guarantee 3° per tick toward the inside, even in a burst. At 22 m/s that turn radius is about 7 m. A worst-case radial approach starting at 56.4 m peaks near √(56.4² + 7²) + 7 ≈ 63.8 m under continuous steering. This is a sanity check, not a proof for discrete motion. Sweep all angles, conflicting inputs and burst phases. Reject a build with wall clipping, a false line across the map, or unavoidable damage from the current.

### Resolve one tick in this order

1. Apply membership changes, input and scheduled transitions. Expire stale wake portions and invalidate dead references. Generate the encounter decisions for this tick in stable entity-ID order.
2. Advance every rider, ray and bell to its tick-end position. Produce all swept edges before evaluating any rider. Freeze these positions and target eligibility for all enclosures this tick.
3. Select personal seals. Exclude their consumed trails from pair contacts. Evaluate remaining pairs, then commit cuts, anchors and pair watermarks. No iteration-order advantage from who moved first.
4. Award direct captures and rescues, then indirect effects, then hostile contact from surviving attackers. Use relative swept-motion checks for fast hostile contact, so invulnerability and catches matter without tunneling. Process knockout, recovery, score and end-of-run transitions once.
5. Emit ordered event IDs and a state checkpoint when due. Render interpolation, pose and audio never change a tick.

## 3. A precise wake rule

Each rider owns a ring of **240 edges / 241 points** at baseline. At tick T retain the path from T−240 through T inclusive, with no earlier edge, and never connect different life epochs. Identify an edge by (rider slot, epoch, end tick, substep), not its reusable buffer index. A station records an edge plus a fractional distance along it. Exact station order is separate from its rounded display position.

At four riders a new edge per head against every live edge is at most 4 × 960 = 3,840 elementary comparisons per tick before culling. Begin with this bounded scan and an expanded bounding-box filter. If profiling demands it, index small cells and compare the optimized output to the scan. **A broad phase can remove work, never change a winner.**

### Classify contacts before awarding anything

1. For a moving edge A→B and old edge C→D, use the signs of the four 2D orientation determinants. Strictly opposite signs for both pairs mean a proper crossing. Keep the two line parameters as rational numerators over positive denominators. Sort before rounding. Skip zero-length edges; collinear overlap or riding back along a line is never a crossing.
2. Count a historical vertex once by giving it to its incoming edge. At an exact vertex, examine incident directions on both paths. A crossing alternates the two owners' rays in cyclic order around that vertex. A touch that returns to the same side does not. If an outgoing direction is missing at a moving head, hold one candidate until the next step; confirm only if the required samples remain live. No inferred direction across an expired tail. The held full-turn assist below covers returning to the beginning of a solo circle.
3. Use the moving fraction as contact time. When both riders lay the intersecting edges this tick, a crossing exists only at the **later** arrival fraction. Deduplicate by ordered pair of stations. Compare fractions by cross multiplication; break ties with ordered rider IDs, then newest eligible historical station. Remember the contact time separately from the tick when an endpoint is confirmed.
4. Keep integer products in the exact range. A coordinate difference of at most 131,072 yields an orientation magnitude at most 2³⁵. The sum of fewer than 500 shoelace terms is also safely below 2⁵³. This does **not** license multiplying two full-range determinants as ordinary numbers. Use bounded local operands or exact wide-integer comparisons for fractions, projection distances and ties. No 32-bit bitwise coercion for areas or products. Round each accepted intersection once to the nearest coordinate unit, ties away from zero. All consumers use that same ring.

### Personal seals

- The two visits must be at least 48 ticks apart. Use fractional station times at this threshold, not just sample indices. Look for valid proper crossings first, earliest swept time first. An exact transverse crossing has no extra angle penalty.
- If none qualifies, test a clearly cued **near-join**. Find closest points on the two segments from clamped endpoint projections. The perpendicular distance of an interior projection is compared as squared cross product divided by squared edge length. Require gap ≤1 m and heading separation 25°–155°. A nearly parallel return below 25° is allowed only after at least 300° of absolute **net signed** turn along that arc. Wiggling left and right must not add up. Do not convert a rejected touch, retrace or overlap into a nearby assisted hit. A lone tail endpoint completing a full carve is eligible. Choose the smallest valid gap, then earliest sweep, then newest old edge.
- Form the ring from the old station forward along the actual live trail to the moving station. Close only the measured gap. Show that short join, never teleport the board. On success cut the old wake at the moving station, advance its epoch and retain only the already-travelled suffix to the current head. The gap is not part of the new wake. Empty seals still consume the used path, with no invented catches.

### Stitch: two riders, two independent paths

1. For each remaining unordered pair keep at most one opening **P**. The first eligible proper crossing saves both epoch/edge/fraction stations. P expires when **either** station leaves its ring. An expired P cannot be extended by moving the other rider. Disconnect, knockout, respawn or a personal cut invalidates affected references.
2. Process at most one contact per pair per tick, earliest crossing first. A second proper crossing **Q** must be later than P **on each path**, not merely later on the room clock. Each arc must span at least 48 ticks from its own P station to its Q station. Compare fractional station times, not ring indices. Q is strictly more than 2 m from P. Walk A from P to Q and B from Q back to P; neither head outside that interval contributes a shortcut. No proximity-only contact.
3. Ignore duplicate or older contacts. If a distinct newer crossing fails minimum duration, separation or shape, retire the tangled attempt and let this crossing become a new P if otherwise eligible. No penalty, hit or reward. The paired marker shows the new expiry. On success move both **pair-specific** cutoffs to Q. Require both heads to leave the 2 m Q disk before accepting two fresh crossings beyond those cutoffs. The two personal wakes survive. No third party can spend a pair's anchor.
4. The later-arriving rider supplies the relevant upgrade, lower stable slot on an exact tie. Both get participation, one event gets credit. Test the two-arc handoff in [Solo and co-op](03-Solo-and-Coop.md) in both directions.

### Validate the ring and resolve overlaps

Remove duplicate adjacent points and redundant straight-through vertices. Reject reversals, repeated nonadjacent vertices, crossings, nonadjacent touches, overlaps and fewer than three distinct vertices. Two neighboring edges may share only their joint. Use bounding-box rejection and exact segment tests on a candidate ring, never on every possible path every frame. Start with a simple pairwise validator; profile the four-rider tangle fixture. If needed, bucket edge bounds into 2 m cells, deduplicate tested pairs and prove identical answers against the reference.

Require absolute doubled shoelace area ≥ **2,097,152** in coordinate units (2 × 16 × 256²). Normalize orientation and starting vertex for stable event serialization. Use a bounding box, explicit point-on-segment test, then an odd/even horizontal ray with half-open vertical intervals so a vertex counts once. **Boundary counts as inside.** Query the current ray core, exposed bell center and rescue-ring center, not a sprite radius. No bitmap readback, guessed circle or stale enemy position.

Resolve all direct events before any splash. Sort personal then shared, within each class by actual contact time then participant IDs. Assign each ordinary target to the first qualifying event exactly once. Determine Chorus from that event's newly credited ordinary targets only. Claim a bell at most once per exposure and a rescue once per downed life. Resolve secondary effects in parent event order, breaking distance ties by target ID. A ripple considers only still-live exterior cores within the configured distance to the polygon edges. For an Echo, save an immutable copy of that ring and due tick, then test **current** ordinary cores at that tick. No indirect recursion, bell, rescue or duplicate kill. Never read a recycled wake to reconstruct a delayed effect.

## 4. Authority and feedback on a real connection

| Message | Necessary fields and behavior |
|---|---|
| Handshake | Protocol, rules hash, build, room/run identity, authorized seat, server tick and complete keyframe. Decline incompatible builds before joining. Invite and seat credentials remain separate from gameplay streams. |
| Input | Increasing sequence, estimated apply tick, held control bits, unique dash-edge number. Send at 30 Hz and on transitions within limits. Commands for upgrades carry a choice-window ID. Never accept a client position, victim, enclosure, timer or score. |
| State | Every three ticks (20 Hz): tick, applied input acknowledgement, local kinematics including fractions, actor changes/removals, latest wake samples and epoch resets, active anchors, timers and phase. Delta records name their baseline. Full state on join, reconnect, missing baseline or explicit repair. |
| Events | Ordered by (run ID, tick, ordinal). Each seal carries the quantized ring, participant IDs, effect type and authoritative outcome. Retain a short deduplication window. Keyframes carry the event high-water mark and any pending effects. Never replay old sounds or points on reconnect. |

**Timing.** Estimate clock offset from round trips. Queue validated future inputs at most six ticks ahead. Apply slightly late ones at the next open tick, not retroactively; stale actions older than twelve ticks are discarded and acknowledged as such. Hold the last valid steering for at most six silent ticks, then go neutral. Honor a release or blur promptly. Rate-limit packets per seat, enforce legal key bits and cooldowns, and deduplicate dash edges by number. Use a room heartbeat for the separate one-second detach and twenty-second return policies. Do not tie seat expiry to a paused gameplay clock.

**What the player sees.** Predict the local board and provisional wake immediately. Restore the latest authoritative local state on acknowledgement and replay unacknowledged controls in order. Blend small picture corrections over roughly 80 ms. Snap on epoch changes or major differences, discarding the wrong trail instead of dragging a line across the sea. Interpolate remote poses about two snapshots behind; render confirmed trail history in world coordinates with age from the room clock. Never confirm a catch from delayed poses. A predicted glint can fade. The bright city, score, chord and hit credit require confirmation.

**Backpressure.** Start with one encrypted ordered socket. Measure queued bytes and sample age, not just ping. Coalesce unsent state **before** writing; never drop the baseline required by a later delta. If the queue exceeds a provisional 64 KiB, stop adding obsolete snapshots, show a sync cue and repair with a complete keyframe once clear. Disconnect a persistently stalled link through the normal return flow. Aim for ≤40 KiB/s per rider downstream during ordinary play: 96 actors × about 12 bytes × 20 Hz is already 23,040 bytes/s before trails, players and events. Measure keyframe and simultaneous closure spikes separately. If ordered delivery causes repeated stalls, compare an unreliable state channel while keeping events reliable, rather than hiding lag with extra assist.

## 5. The rendering and performance contract

A chase camera reads interpolated position, filtered heading and the nearest meaningful crossing. It may widen to reveal a target, never rotate steering. Bank the board, not the horizon. Build the wake as a preallocated ribbon from gameplay samples. Smooth its edges, not its centerline. A 27-tick (0.45 s) steering forecast including boundary assistance and sample expiry can light one candidate using the same geometry thresholds; the forecast does not extend the live trail. Keep enemy warnings and seat markings legible above water highlights.

Draw a single sea plane with analytic sky color, low-frequency normals and a submerged street texture in world coordinates. Instance the flock by silhouette. Triangulate a confirmed simple ring **once** for the city reveal; compare triangle-area sum to the source. If a mesh fails, keep the outline and log the fixture locally. Never cancel a real hit because a cosmetic mesh failed. Pool ribbons, voices, shards and reveal buffers. If several seals arrive together, all earn outlines. Prioritize the local catch, then newest successful catches, for the two detailed city masks. Empty seals never get a full city reveal.

| First profiling target | How to judge it |
|---|---|
| 60 FPS at 1920×1080 output, initially 1600×900 internal on a named integrated-GPU laptop after warmup | Target p95 frame interval ≤18 ms, p99 ≤33.4 ms. Keep main-thread work near 6 ms and GPU work near 10 ms at p95. These can overlap; measure actual frame delivery as well. |
| ≤90 draws, 180k visible triangles, 768 medium / 480 low particles, two detailed masks | Capture a quiet route, dense chase, boss with two simultaneous seals, and four-rider overload. Count all passes. A beautiful idle view does not qualify. |
| 96 active foes including boss; ≤2 ms p95 for one full room simulation tick on declared host | Time closure-heavy ticks separately. At 60 Hz a 2 ms tick spends 120 ms of CPU per room per second before networking and runtime overhead. Measure concurrency under load, do not sell this arithmetic as capacity. |
| Sustained fallback near 30 FPS | Trim distant shimmer, particles, halos, reflection detail and then internal resolution to 1280×720. Low ceiling: 65 draws, 100k triangles, one detailed mask. Keep UI sharp. Drop one tier after two bad seconds; restore only after ten good ones. At fallback aim for p95 ≤35 ms. Never reduce simulation frequency, hazard count or live wake length per client. |

Test sound off, reduced motion and lowest effects before adding spectacle. Handle WebGL context loss as an interruption: pause local play, reconstruct graphics from authoritative state or offer retry. An online rider follows the ordinary resync rules. Unsupported rendering should lead to a clear explanation, not a blank canvas.

## 6. Build proof and delivery

| Gate | Reproducible evidence before advancing |
|---|---|
| G0: controls | A scripted held carve at normal speed traverses 360° in 180 ticks without assistance; tighten in 144, stretch in 240. Verify identical movement at different draw rates, dash ticks 14/15 and 143/144, blur, key rollover and outward boundary sweeps. |
| G1: geometry | At the geometry-unit level a 4 m square passes exactly; shrink one side by one coordinate unit and it fails. Test edge, vertex, one unit outside, concave bay, bow tie, endpoint touch vs crossing, held-turn return, a 1 m gap and one unit beyond, expired stations, a ring wrapping twice and a dash through a thin line. Reverse and mirror paths; replay with rider iteration shuffled. |
| G2–G3: presentation and solo | Record accepted commands, initial state, rules hash, seed, AI random streams and external transitions for scripted fixtures. Hash sorted canonical state every 60 ticks and compare event lists on server and target browser families. Include carry values, active anchors and pending Echo rings. On divergence, find the first tick and field. Test offline reload, cold/warm startup, repeat runs and GPU recovery. |
| G4: private rooms | Begin with two clients, then three and four. Test 0/80/150/250 ms round trips, jitter, a stalled socket, duplicate commands, reconnect, simultaneous overlaps, expired P and one contested bell. Compare event IDs, victim sets, resulting hull, choices and score after convergence. Replaying the **accepted** command tape must reproduce authority. Network delay can change when a command is accepted. |
| G5: release candidate | Run a sustained multi-room soak and repeated local restarts. Record frame percentiles, room tick tails, memory plateau, dropped frames, bytes, input-to-motion and predicted-to-confirmed corrections. Human-readable catches and voluntary replay still gate release even if the harness passes. |

**Delivery split.** Bundle browser code, assets and a versioned offline cache for solo. Verify offline after the first successful full load; a fresh device needs the initial download. Activate updates between runs. Private co-op additionally needs a running room process behind HTTPS/WSS with connection upgrade support. Route a room to one owner, validate origin, command size, rate and membership, drain active rooms on rollout, and keep credentials out of logs. No database, account or public matchmaking is required for this baseline. Static hosting alone cannot run this referee. Treat testing on an isolated local service and deploying any reachable service as separate decisions.
