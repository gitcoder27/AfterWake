# Afterwake — art direction, camera, effects and sound

**Direction: The City Lights Below.** When the rider completes a loop, the sea inside that exact shape becomes a window. Streets light up beneath it. A school of glass rays cracks into stained-glass facets and the mirror closes. The rider has already started the next turn. A silent three-second clip should explain the relationship between the turn, the shape and the payoff.

## Art options and decision

| Direction | Image | Decision |
|---|---|---|
| **The City Lights Below** | Oil-blue mirror sea, apricot sun, drowned boulevards revealed by the shape you draw | **Choose this.** The spectacle comes directly from play. A simple city map can make each reveal feel like part of one coherent place. |
| Saltglass noon | Chalk sea, cobalt shadows, sharply faceted rays and hard reflections | Strong in stills; the bright surface competes with trails over a long session. Save for a future palette experiment. |
| The ink tide | Black water, silver engraved curls, calligraphic wakes | Borrow expressive shapes; surface crosshatching is visual noise once enemies and four wakes overlap. |

### Bellwater Basin

Most of the water stays calm so the rider looks fast. Give the city a continuous layout: lighting two overlapping loops should reveal the same boulevard, not a randomized miniature city. Broad roofs radiate from a submerged clocktower. The tower is a landmark, not a collision obstacle unless gameplay explicitly says so. Distant skyline layers and a low apricot sun should stay broad and quiet.

- **Foreground:** ivory rider, asymmetric forward nose and swallowtail fins. The difference between nose and tail must survive a small thumbnail at any angle. The board banks instantly on input; delayed shoulder lean and a small spray fan communicate weight without changing the authoritative trajectory.
- **Midground:** opaque smoked-glass rays shaped like folded paper. Two or three facet tones and a restrained grazing rim suggest depth. A soft surface mark grounds each creature. Wing phases vary across the school.
- **Distance:** sharp clock spire against soft sky; no decorative traffic, blinking windows or fake collectible highlights.
- **Underwater:** one world-aligned roof/street map. Outside closures it barely reads; otherwise it may mislead the player into avoiding a decorative feature.

## Visual language

Color is reinforcement, never the only signal. Check composited frames, not flat swatches alone.

| Role | Starting color | Shape / behavior |
|---|---|---|
| Ink outlines and backplates | `#06182A` | Solid, matte and still |
| Deep water | `#12425A` | Broad dim reflection, no thin bright stripes |
| Horizon | `#FFB979` | Soft horizontal fade |
| Rider and critical text | `#E9FFF5` | Solid spear with a split tail |
| Personal wake | `#48EFDB` | Single strand when too new; double rail when eligible; dark keyline |
| Ally wake | `#B5AAFF` | Broken outer edge, recurring rider-specific notch/glyph |
| Threat | `#FF805F` | Inward teeth, narrowing lane, directional edge indicator |
| Valid seal/reveal | `#FFDB78` | Closed perimeter, illuminated streets |
| Boss weak point | Ivory over gold | Two rings and visible clapper, projected to real ground-truth hit position |

**Cue priority:** player silhouette and live threats → current eligible wake → imminent intersection → teammates/score → decorative city. Use a lightly outlined join cue only for the best reachable segment. A split ring becomes an open V as the angle and distance get close. It is advisory: no guaranteed capture until confirmation. Tiny dim diamonds can indicate approximate occupancy only if they follow the simulation closely; omit if uncertain. Old strands unthread from their trailing end, not by flashing the full line.

At first Stitch contact, draw paired notches and a short countdown arc on the actual join. Show one strong shared-seal perimeter at confirmation, not two overlays. A teammate rescue uses a hollow shrinking ring if applicable; a disconnected rider is a slashed slot mark, never a rescue target or body obstacle. Hull loss is a plate fracture with an inward notch. Post-hit protection is a non-blinking segmented edge. Dash readiness is visible on the fins and redundantly in the HUD.

## Camera and motion

Default candidate **58° vertical FOV**; a **68° wide** variant is a test, not a requirement. Start around 12 m above the water, 27° pitch in straights, with board near 62% screen height. Camera position and pitch must be tuned together. On narrow aspect ratios, drop skyline before losing the next crossing; on ultrawide displays keep HUD in the central safe area.

- Use continuous chase behind the rider but do not rotate with every degree of rapid steering. On a tap, turn the board immediately and ease camera position. After 200–300 ms of sustained turn, test holding world heading while moving toward the loop centroid and pitching to about 48–56°. Fit board, near threats and likely intercept, not the full four-player party. Recover using shortest yaw and hysteresis.
- Always communicate actual heading even if the board faces the camera. A baseline circle about 11.5 m across and a tight circle about 6.9 m across are useful framing fixtures.
- No horizon roll, hard cuts, kill freeze or automatic spin toward the boss. Stable-camera mode keeps a higher consistent pitch and removes zoom/shake. Reduced effects is independent of camera stability.
- Show at most three offscreen cues, sorted by time to contact, and merge nearby warnings. Bright active lanes always overlay decoration. Fade the part of a large boss wing that would obscure the board or next wake segment.

| Actor | Silhouette | Motion and tell |
|---|---|---|
| Skate | Broad paper dart with thin tail | Staggered shallow wing strokes; front edge tightens as it pursues. |
| Needle | Long pin with split tail | Brief hold, then straight burst; dashed lane fills with converging teeth before release. |
| Shepherd | Two lobes and cut-out center | Slow, deliberate sweep; split fan shows which way it will divide a flock. |
| Bellkeeper | Huge smoked-glass manta and pearl bell | Slow wings independent of the moving bell. Mark the true projected weak point, even under its body. |

Captured rays fold in their existing facet lines, then separate along them. That continuity sells the glass better than a generic shower of sparks.

## The capture sequence

| Time from **confirmation** | Picture | Sound |
|---|---|---|
| 0–60 ms | Rails meet, thin gold seam snaps around validated polygon | Dry contact plus a small low impact |
| 60–180 ms | Reflection darkens only inside the polygon; streets ignite outward | Struck-glass note |
| 180–400 ms | Caught rays separate into facets; larger direct catch lights more windows | Fragments decay into an open chord |
| 400–650 ms | City fades and a narrow ripple clears the boundary | Short water return, then quiet |

These timings never stop steering. Empty seals give a restrained seam and soft water note. A Chorus traces a filament to **each extra** shatter rather than pretending the loop enclosed it. A Stitch resolves in one city window with both player marks and a paired chord. Bellkeeper hits light one clock segment without hiding the next weak point. Predicted online closure shows only a pale seam or subtle contact tick. Kill/score/city/rescue presentation waits for an authoritative event; deduplicate by ID and dissolve rejected previews quietly.

## How it stays fast

1. **Sky and sea:** analytical gradient/sun, instanced skyline layers and fake reflected silhouettes. A flat sea mesh with low-frequency normals is plenty. Fade the sun reflection before the active play area. No second camera, ray tracing or SSR as a v1 dependency.
2. **City:** roof-depth and street-emissive map sampled in world coordinates even when no full geometry is present. Reduce to a two-tone procedural pattern on low. The mask uses a validated polygon and bounded triangulation; it does not recompute gameplay.
3. **School:** instance shared opaque facet meshes. Per-instance pose and phase drive vertex motion. Starting LOD ≈100–180 triangles close, 24–48 mid, distant silhouettes. Use screen-size hysteresis. The Bellkeeper should look glassy without compositing a screen-filling transparent sheet.
4. **Trails and shards:** bounded reusable ribbon strip per rider, dark edge, thin optional halo, clamp miter joints. Sim uses its full sampling contract on all quality levels; don't use display samples for validity. Pool glass/spray quads and spend the nearest effects on the capture perimeter. Avoid full-resolution bloom as a requirement.
5. **HUD:** draw after effects; don't degrade legibility with render scale. No big text in the next trajectory; placement resolves near centroid only when clear.

| Starting ceiling | Default | Low mode |
|---|---:|---:|
| Rendering plan | Aim for 60 fps on midrange integrated laptop; profile at 1080p output | Lower internal resolution, stable 30 if 60 isn't feasible |
| Draw calls / visible triangles | 90 / 180,000 | 65 / 100,000 |
| Cosmetic particles | 768 | 480 or lower |
| Detailed city masks | 2 | 1 |
| Physics and hazard visibility | Identical | Identical |

These are hypotheses and ceilings, not observed FPS claims. Reduce distant shimmer, spray, shards, halos, reflection detail and internal resolution in that order. Never remove the authoritative seam, live threat tells, active rescue, rider facing or hull cues. Start at a composed scene near 1600×900 inside 1080p output, with a lower-resolution fallback. Count render work in the actual chase view as well as worst-case turns.

## Audio

Three identities: soft foil water noise, bowed-glass turn tone, and the clock bell that answers a seal. A sparse pulse near 120 BPM is trial tempo. A plucked low tone, a breathy glass pad and syncopated dry percussion carry cruise. Increase counter-rhythm with nearby actionable danger, not global entity count. Give Chorus an answering chord rather than a runaway pitch ladder; give the boss a separately identifiable lower rhythm and high clapper. Resolve quickly on results; retry never waits for audio. Quantize music layers, never attack/dash warnings or player input feedback.

Reserve high-priority voices for danger, hull loss and rescue; give own closure/dash crisp central placement; soften teammate decoration and drop distant shards first. Pool roughly 20 effect voices to start and group a swarm shatter as one instrument. Begin audio on a user gesture and let a muted or blocked context stay silent without affecting play. Provide separate music/effects/warning gain and a quiet mix. Do not replay stale effects when resuming focus.

## HUD, readability and acceptance

- Before play: live basin and one focused start action. Teach one gesture at a time in-world. Show actual remapped bindings.
- During play: three hull plates and dash indicator; objective plus score; team strip only when relevant. Every actionable sound has a visual equivalent; optional compact directional captions for warning/rescue.
- After play: display a small outline of the most memorable loop and its catch result. Put **Play again** first. If displaying best Stitch, credit both riders.
- Keyboard: Tab/focus, Escape/back, ready/leave/retry, remap, presets with no Pointer Lock. No requirement to read an animated announcement. High contrast uses thicker cues, muted water and grayscale shape identity; test large control text at 200%.
- Reduced effects: no global flash, red screen pulse, screen shake or flicker. Replace moving light and shard sprays with a short outlined reveal. Stable camera can be enabled separately.
- Review clips: 20 silent opening seconds, ordinary and tight circle, interrupted turn, four riders with overlapping captures and a wind-up, Bellkeeper overhead, low-graphics plus grayscale, rejected online prediction, and a 10-minute render/voice stress loop. Compare who sees their current path and threat before asking whether it looked beautiful. If players only remember the effects, the feedback didn't teach the mechanic.
