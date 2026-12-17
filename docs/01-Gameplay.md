# 01 · How Afterwake plays

[Design brief](README.md) · [Prototype defaults](07-Decisions.md) · [Next: presentation](02-Presentation.md)

**The first time, you turn because you're being chased. The second time, you want more of them behind you.** That change of mind is the test of the game.

In Bellwater Basin, a rider surfs a mirror sea above a drowned city. Your route glows for four seconds. Cross it and the water inside the shape goes clear, the streets below light up and the glass rays caught inside break together. The attack looks like the turn you actually took. No cursor, automatic gun, target lock or attack key.

Everything numerical here is a starting hypothesis for the first prototype. The [decision record](07-Decisions.md) arbitrates changes. No playtest results are implied.

## One great turn

Three Skates bank across your left shoulder. Hold **A** and they cut across the bend. A fourth is still outside. Straighten for a fraction of a second to bring it in, or keep turning for the sure catch? A fork of light appears on your return line. You're a board short. **Space.** The gap stitches shut. The water clears in the exact shape of your crooked teardrop. For a beat, the clocktower windows shine through it.

Now the rays behind you are gone. A fresh school arcs past the right side of the tower, and you're already moving toward it.

That's the repeating choice:

1. **Gather.** Pass alongside a school. Skates predict an intercept across the inside of your bend instead of queuing directly behind your board.
2. **Draw.** Place the far edge of the pocket beyond the group. Decide whether to tighten, open the turn to take in another ray, or leave a bad angle.
3. **Seal.** Steer through the luminous strand. Crossing is the action. A dash can save the return, but a normal turn must work without it.
4. **Read the result.** See which rays broke, which slipped out and where to go next, before the effect fades. Keep steering throughout.

**Why solo holds up:** the same flock offers a safe catch, a greedy chain or a route through its middle. The interesting resource is the shape and remaining time of your own wake. The solo player never needs a companion to supply another edge. In co-op, a friend can make a larger pocket possible by drawing the other side.

## Keyboard contract

The board always advances. Left and right mean **the rider's** left and right, even when the camera eases out. The bow has a bright directional notch and the wake marks the stern. Steering never changes reference frame mid-turn.

| Input | Physical result | Player use |
|---|---|---|
| No key | Straight at 12 m/s | Let the next school pass into your route. |
| A / D or ← / → | Carve left / right at 120°/s | A held key draws a circle in 3.00 s. |
| S or ↓ | Tighten: 9 m/s, 150°/s when steering | Cut inside a lane. A full turn takes 2.40 s. This is not reverse. |
| W or ↑ | Stretch: 16 m/s, 90°/s when steering | Get around a wide school. A full turn uses all 4 s of wake. |
| Space, on press | Dash at 22 m/s for 15 ticks (0.25 s); cooldown 144 ticks (2.4 s) from activation | Cover 5.5 m, 2.5 m farther than cruising. Steer through a gap or evade danger. |
| Escape | Pause solo; options without freezing an online room | Show whether the world is still moving. |
| Tab / arrows, Enter, Escape | Focus, choose, confirm, back | Everything including room entry, upgrades, retry and settings works without a pointer. |

Movement uses a 60 Hz fixed step. Opposite inputs cancel on their own axis. A speed mode changes on the next simulation step. Smooth the rider's lean, spray and sound, not the steering response. Dash temporarily overrides speed and uses the baseline steering rate. During its 15 movement ticks ordinary contact cannot take hull. The wake stays continuous. No auto-aim, teleport or second dash from key repeat. Show charge on the board, not just in a corner.

**Three shapes to master.** At constant speed, radius = speed / turn rate in radians per second. The tight, standard and stretched radii are about 3.44 m, 5.73 m and 10.19 m. Their ideal areas are about 37, 103 and 326 m². Even a tight circle comfortably clears the proposed 16 m² minimum. A stretched orbit has almost no slack: a brief tangent can cost the entire starting strand. A bigger loop earns nothing extra unless something is in it.

**Feeling the difference:** the first useful trick is the *hook*. Pass a school on a straight, carve three quarters of a circle, then release the turn to cut straight across your old line. Next, practice *switchbacks*: as the first pocket bursts, reverse the turn to scoop an approaching school on the other side. Two seals, two shapes, no figure-eight special case. The expert move is to start a wide turn **ahead** of a moving bell, returning just as its marked center slides inside.

> **Hook test for the first build.** In open water, cruise straight 36 ticks (7.2 m), hold A for 135 ticks (270°), then release for 30 ticks (6 m). The ideal path crosses the original straight at a right angle about 5.73 m behind the start of the bend. The old line is about 3.20 s old at contact, safely inside its lifetime. Expect one seal even with assistance off. Mirror with D. Test at several render rates. This is a design calculation, not an observed result.

## Opening lesson without a tutorial screen

| Moment | What happens | What to watch |
|---|---|---|
| Launch | Already on the water, open lane, tower in the distance. Show the carve keys beside two wakes of foam. | Can a new player identify the bow and begin to turn? |
| First held turn | Three slow Skates visibly bank into the pocket on the chosen side. Mirror their approach for A or D. Let the school cross the bend on a visible path; no snapping actors into a polygon. | Is holding a single turn sufficient to earn a real catch? |
| First return | A notched ring picks out one reachable strand. Its split ends draw together; the seal gives a short chord and the street reveal. Keep the next route visible. | Target a **first catch by 15 s**. No steering assist that plays the turn for them. |
| If still circling or going straight | After a missed opportunity show just **“Hold ← or →. Cross your glow.”** Use bound keys. If a loop closed empty, show **“Put the rays inside.”** Remove the hint on success. | Distinguish failure to steer, failure to join, and catching nothing. |
| Second school | It cuts across the exit instead of following the first circle. Stop mirroring the player's decisions. Offer a smaller opening off to one side, then a wider group. | Can the rider earn **a second independent catch by 45 s** without coaching? |

Do not repeat the first-turn choreography throughout a run. Playtest the opening in both directions, with no sound and with effects reduced. If the first catch needs a dash, a second player or a tooltip explaining polygon geometry, redesign the opening.

## What counts as a loop

**Player-facing rule:** cross the bright part of your own wake. It can meet you across a tiny, visible gap. The frayed end is about to disappear. It is safe to abandon a bad loop.

- Keep the previous 4 s of actual movement. At 60 Hz the longest normal dash step is about 0.37 m. Keep gameplay sample spacing at or below 0.40 m; simplifying the visible ribbon cannot change a hit.
- Test the full movement segment against the wake, not only the board's final point. A valid self-seal separates the two visits by at least **0.80 s / 48 ticks**, encloses at least **16 m²**, and identifies one simple pocket. A genuine single-point crossing qualifies without an extra angle test. Overlap, retracing a line or touching your own just-laid spray does not.
- For a narrowly missed crossing, bridge at most **1.0 m** to an eligible strand. Accept relative headings of **25°–155°** (0° means same direction), or an almost parallel return below 25° after at least **300° of net turn** in either direction. The latter makes a smooth held circle reliable without treating a lane change as a catch. Draw the connector; never move the board to fake contact.
- Test the marked center of each ray on the water plane. A center on the confirmed boundary counts. Wings, reflections, spray and the height of a jumping model never decide a hit. Count only the resolved pocket, not its bounding box. A bell uses its own marked center.
- A valid personal seal spends the old wake, even when empty. Restart from the actual seal point, retaining any travel left in the same step. A rejected join spends nothing; keep steering and try another line. Shared **Stitch** needs two distinct true crossings, without near-join assistance. It spends the pair's joint, not either rider's personal route. See [solo and co-op](03-Solo-and-Coop.md) and [technical design](04-Technical-Design.md).

**Show the opportunity before the result.** Project the current inputs a short distance ahead, about 0.45 s initially, aging the wake during the projection. Mark only one feasible crossing, not simply the nearest or oldest point. A split ring becomes an open V at the possible join. Tiny occupancy diamonds suggest a school inside; they never guarantee a moving target will stay there. On a confirmed seal, trace the real outline. A narrow miss leaves a brief broken seam; an expired strand unthreads; an empty valid loop gives a quiet hollow note and a clean outline. Reserve the glass break, full city reveal and score for actual hits. If the player sees a solid connection but receives nothing, log a defect, not a skill issue.

## Rewards that change the next decision

Show **one run score**, shared in co-op. No timer-based multiplier to lose while helping someone. Score rewards a clean group catch more than several small ones.

| Seal outcome, before upgrades | Award |
|---|---|
| Empty | 0. No hull loss, no extra lockout. |
| One or two ordinary rays directly enclosed | 100 per ray. |
| Three or more ordinary rays directly enclosed | **Chorus**: 150 per direct ray instead. Shatter up to two more ordinary rays within 3 m outside the perimeter. Show a separate filament from the seam to each bonus catch. |
| Indirect shatter, including a Chorus bonus or delayed Echo | 50 each. Cannot start another Chorus, trigger another Echo, hit a bell or rescue a rider. |
| Exposed Bellkeeper bell enclosed by a direct seal | 500 once per valid bell. The bell does not count toward the three-ray threshold. |

Bonus targets are the nearest eligible centers to the perimeter, with stable IDs deciding ties. Resolve every direct claim before indirect awards. Use distinct targets only; self-seals take priority over shared contacts involving the same spent strands. A teammate cannot take credit twice for the same victim.

**Worked decision:** two sure Skates now are worth 200. Wait for a third and the pocket pays 450, or **550** if two bonus rays are in reach. If one of the three slips out, it's back to 200. The player can see the trade on the water. A good debrief is “I should have turned a little later,” not “I forgot to equip a better spell.”

## Threats, survivability and the edge

| Actor | Read it | Beat it |
|---|---|---|
| Skate | Paper-dart silhouette, moves in a school, banks into the bend. | Fill the pocket before returning. If a school trails the exact wake forever, fix its intercept rather than increase spawn counts. |
| Needle | Long spear and a dashed lane that stops tracking before the charge. | Seal early or dash across the committed lane. A warning behind the camera needs a matching edge cue and enough time to steer away. |
| Shepherd | Wide split fins; the school visibly starts to fork. | Take one side now or stretch around both. Add only once ordinary schools are readable. |
| Bellkeeper | A moving double ring on the water under the active bell. | Lead the ring rather than aiming at the decorative boss body. A direct loop around the marked center wins one exposed bell, not the entire encounter. |

**No cheap contact.** Three hull. Opening protection ends 3 s after the first catch or at 15 s, whichever comes first. Losing one hull grants 75 ticks (1.25 s) of immunity. Simultaneous contacts cannot remove multiple hull. Resolve a valid shatter before damage on the same tick. Show the source and the end of protection; don't spin the rider, cancel a wake or force a camera cut. No invisible hazard or punishment for touching another rider's trail. In the control trial a loss goes directly to retry. Test the single **Last Light** recovery only in the longer slice; see [recovery rules](03-Solo-and-Coop.md).

**Bellwater Basin:** radius 65 m, with a visible rolling lip in the outer 12 m. It curves travel back inward smoothly. The player should be able to choose a side by steering early. Never bounce the camera, teleport across a seam, inflict wall damage or let a rendered barrier hide the live line. At 16 m/s a radial approach has only 0.75 s in the lip. Test a last-moment outward dash and held outward steering together. The projected join must account for the bend. The submerged clocktower is a bearing, not an unseen collision.

**Avoid the one-key win.** A held circle is a valid move forever. A school should cross its pocket once, then move on. Deliver the next opportunity across the exit, not into the same circle. Later a clearly telegraphed lane can cut across that route. Compare a fixed-turn run with one that changes direction and leads schools on the same seed. If the stationary orbit earns similar catches, change the schools first. Do not silently cap points, stop recognizing circles or spawn punishment directly on the rider.

## A chase camera that can read a circle

A rigid camera attached to the bow would spin 360° in three seconds. Instead, keep third-person speed on the straight and let the rider turn **inside the frame** during a carve. Camera changes never alter steering or scoring.

1. **Straight.** Follow from above and behind, board around 62% down the frame. Keep a rear strip of water visible, with an initial target of roughly 9 m. Start with the field-of-view presets in [defaults](07-Decisions.md). Aim slightly ahead of the bow, with the tower as a stable bearing.
2. **Carve.** After about 0.2 s of sustained steering, hold the camera's world yaw, tilt toward the sea and ease outward. Fit the board, likely join and nearby pocket in the safe frame. Favor the crossing over a distant ally or a decorative landmark. Maintain the heading notch when the board faces the viewer.
3. **Exit.** Hold the readable angle through the shatter. Once the rider travels straight for about 0.3 s, return behind the board on the shortest arc. Start by limiting realignment to 90°/s. A brief countersteer must not trigger a whip back and forth.
4. **Stable view.** Offer a higher, steadier angle without repeated pulls, zoom bursts, shake or roll. Preserve all wake and threat marks. Never require steering the camera.

Test a tight circle, an abrupt reversal, an empty pocket, a dash through a seam and a two-player rescue at both narrow and wide aspect ratios. If people steer the wrong way when the bow faces them, compare a small projected path off the bow against a partially following camera. Do not fix it by changing the meaning of A and D mid-turn.

### Accessibility in the first playable build

- Provide remapping with visible conflicts, arrow-key equivalents and clear focus. A held turn alone can make an attack. Nothing essential requires holding three keys, double tapping or using a mouse. Never steal browser shortcuts outside focused play.
- Clear movement on blur, tab hide or menu entry. Require released keys before accepting menu actions or a new dash. Pause local solo on blur. In a room show the live status and apply the [interruption rules](03-Solo-and-Coop.md).
- Support low-motion, reduced-flash, higher-contrast and independent audio controls. Wake age changes shape, ally wakes have identifying patterns, and lane direction survives muted audio. Keep the live wake legible with reflections, particles and glow disabled.
- During testing, watch a person complete start → catch → choice → loss → retry using only the keyboard and then explain why their last attempt failed. A menu that technically accepts keys but hides focus is a failed test.

## Alternatives worth trying, one at a time

| Prototype first | Challenger | Decision test |
|---|---|---|
| A visible, generous automatic seal | Exact crossings only | Replay the same near-miss inputs under both rules. Ask riders which seals they meant. Keep assistance if it saves intended returns without making ordinary parallel travel score. |
| World-yaw hold in a turn | Partial heading follow, capped during carves | Compare reversed inputs, hidden seams and reported discomfort. More speed sensation is not a win if players cannot place the return. |
| Auto-forward plus optional speed modes | One fixed speed and just left, right, dash | Hide speed controls for a second cohort. If players learn faster and still make distinct route choices, introduce W/S later rather than front-loading them. |
| Three-catch Chorus | Same catches with only a clean sound and no outward ripple | Compare whether riders deliberately wait for a third ray and whether they can name why an outside ray broke. Confusion means simplify the ripple before adding upgrades. |
| Authored first school, then crossing flocks | Constant direct pursuit | Compare the first intentional catch, voluntary solo retry and the fixed-circle exploit. Keep the version that makes the player move to improve. |

**First verdict:** before investing in more enemies or upgrade trees, watch whether someone willingly starts the next run and aims for a better shape. With permission, compare the playtest input trace with what the player expected and saw. Do not record unrelated keystrokes. A dazzling first shatter is useful only if the second one is deliberate.

[Continue to presentation](02-Presentation.md) · [Playtest plan](05-Content-and-Playtesting.md) · [Back to brief](README.md)
