# Afterwake | 05. Content and playtesting

**Build one minute someone chooses to repeat.** A player throws a tight circle around three Skates. The street grid below their exact loop goes gold. They see a second group just outside the light. On the next pass they steer *away* from the first group for a second to get both. That change of mind is the first sign we have a game.

This is an encounter specification and a set of tests, not playtest results. Times, distances and thresholds are starting values. The [decision record](07-Decisions.md) governs shared rules. The [implementation gates](06-Implementation-Plan.md) decide when to expand.

## 1. Choose the arena for the attack

| Approach | What it gives us | Decision |
|---|---|---|
| Continuous downhill route | Speed, scenery and a clear finish | Skip. A turn back toward a trail would fight the route. |
| Featureless endless water | Perfect freedom | Use only for control tests. A player needs landmarks to plan a return. |
| **Bellwater Basin** | A visible horizon, recurring landmarks, and a city that remembers where you just drew | **Build this.** Change the paths of the flocks before adding more districts. |

The arena is a circle of water with a 65 m radius. Only the water plane is playable. Nothing in the submerged city catches a board. The clocktower sits below the center; the hands and radial avenues make motion readable even in low detail. The sunward broken viaduct, twin chimneys and stepped rooftops make three distinct bearings. No map required.

- **Inner 18 m, clock face:** clean space for a first turn and the boss reveal. No permanent danger or mandatory objective.
- **18–53 m, avenues:** long bands of streetlights mark approaches. Stagger incoming groups at different distances so a rider can reach one immediately or sweep across both.
- **53–65 m, tidal lip:** visible ripples forecast a gentle turn toward the tangent and then inward. No damage, seam jump or free closure. Never require a rider to cross the lip to reach a critical target.

The starting heading points down one avenue. A quiet practice beacon beneath the water shows the center of the opening pocket. It is a landmark, not a pickup, checkpoint or special way to close. Keep the Skates and the rider's own wake more prominent than the beacon.

### The first carve

1. Start in motion. Three Skates appear ahead. Let the player's first sustained turn choose the teaching side, left or right. After about 0.18 s, send the flock into that turn's pocket once. Don't steer the rider, snap a target into place or award a scripted hit.
2. At ordinary speed, the turn radius is about 5.7 m. Have the three centers glide into a cluster within 1.5 m of the anticipated turn center. They fold in visibly, then coast. A tight turn has about 3.4 m radius; test both directions at both speeds. Only the first flock uses this help.
3. Crossing the live wake must use the real rules. Give the same short grace as in [gameplay](01-Gameplay.md): through 3 s after the first catch or 15 s from the start, whichever comes first. No surprise damage at expiry. Telegraph the first real threat.
4. The next flock follows a visible street line and does **not** bend to guarantee the capture. Ask whether the rider can deliberately repeat the action. An empty but valid loop is useful feedback, not a kill.

## 2. The cast

All three ordinary foes are vulnerable to a single direct enclosure. Distinguish them by shape and movement, never by recoloring a tougher copy. Start with the following behavior fixtures; tune the route and warning before increasing speed.

| Role | Read and action | Player's choice | First build |
|---|---|---|---|
| **Skate** | A folded paper dart. A group glides across an avenue, compresses for about 2 s, then fans behind the rider. Lingerers swing into view before a damaging approach. | Close while packed, or stretch to catch the next group. | G1 |
| **Needle** | A long spear silhouette. It points at a fixed lane with paired dashed rails and inward teeth for 1.25 s, then travels straight for 30 m in 1.25 s. It cannot home after locking. The rails are warning, not damage. It dives out after passing. | Carve around its starting point, dash out of the lane, or turn back across its route. | G3 |
| **Shepherd** | A flat twin-lobed fan escorts six Skates. Two sweeping fins signal a split for 1.5 s. The two trios then diverge to centers about 7 m apart over 2 s. Catching the Shepherd before the split keeps the group together. | Take the leader early for one compact catch, take a safe half, or hold a wider arc for both. | G5 only |

**Fairness rules:** approaching regular foes show a narrowing outline and direction at least 1 s before first damaging contact. Give a fresh warning after any harmless phase, including a draft. A diver or unannounced off-screen arrival cannot damage a rider. A locked lane never changes direction to follow a dash. Check at least one ordinary steering exit at warning time; if the only exit would require a dash or crossing the lip, omit that attack. Never retarget a live warning. One dangerous lane at a time in the slice. For a testable Skate baseline, start a pocket 16–24 m ahead, crossing at 7 m/s, slowing to 2 m/s while bunched. Use a warned 1 s straight sweep at 11 m/s after the fan, then regroup or dive. Never steer a damaging sweep after launch. Test ordinary contact within 0.8 m of the marked center with swept movement, not wingtip hits. A Shepherd steers the school but does not add contact damage while signaling.

**Population rules:** schedule ordinary group sizes, not individual random arrivals. Apply the [co-op scaling](03-Solo-and-Coop.md) once to each ordinary Skate batch: ×1 / 1.6 / 2.2 / 2.8 for one to four riders, rounding halves up. Split extra Skates into small independent pockets; a Shepherd still escorts only six. No additional Needle lanes, Shepherds or bells just because friends joined. Give the next lure to a rider who has seen fewer opportunities. Ordinary Skates that survive 12 s signal a dive and depart without awarding points. At most **96 active enemies including boss parts**; reserve boss slots first, discard surplus arrivals and never repay a backlog. A low graphics setting reduces decorative shimmer, not the enemy count.

## 3. Bellwater score sheet

Use authored beats. A seed chooses the mirrored approaches and the order of two rehearsed patterns, **not** randomized collision rules or invisibly adaptive enemies. Times below are elapsed simulation time; local pause does not advance them. For a test, keep one reference seed and publish the exact build and pattern order with the results.

| Slice clock | Beat and solo spawn recipe | What the rider should discover |
|---|---|---|
| 0:00–0:20 | **First light.** Opening trio, then three at :07 and four at :14, on alternating approaches. | Cross once, then do it on purpose. |
| 0:20–0:25 | **First choice.** Echo or Fork. | Pick how the wake breaks. |
| 0:25–0:40 | **Sisters.** At :25 and :33 a leading trio followed by two more 1.5 s later along its street. Send the late pair through the former pocket, not beside it. | Turn now and let the rear wave swim into the aftershock, or hold for a Chorus. |
| 0:40–1:00 | **Cross streets.** At :40 and :49, send two trios from opposite sides toward centers about 7 m apart. One last trio at :55. | Take the near pocket safely or adjust the exit to close around both. **G2 ends here** with results, no boss. |
| 1:00–1:22 | **A thin line.** One clearly isolated Needle at 1:01; four Skates at 1:05 and 1:13. A second Needle at 1:15 cuts across the wider route. | The wake beats every ordinary enemy, but the timing changes. |
| 1:22–1:27 | **Second choice.** Quickfin or Shell. | Choose a quicker escape or a single mistake forgiven. |
| 1:27–1:55 | **Choose a side.** At 1:27, 1:36 and 1:45 alternate Sisters and Cross streets. Place one Needle 3 s into each pattern, announcing a lane through only one pocket. | Rehearse the choice with an actual consequence. This is a good moment for two friends to Stitch. |
| 1:55–2:00 | **The tower strikes.** Existing foes dive. The giant manta passes under the clock face, and the two rings on its bell surface in the rider's path. | Read the new target without a cutscene or a turn stolen from the player. |
| 2:00–3:00 | **Bellkeeper.** Up to five 12 s passes. Clear as soon as the third distinct ring is struck. | Use the same skill on a moving point under pressure. |

**Replay permutations:** the reference route leads left with Sisters at 1:27, then Cross streets, then Sisters. An alternate leads right and swaps the order. At 0:40 the first side is mirrored with the seed; at 1:00 the order of the Needle lessons stays fixed. First-carve teaching responds to player input regardless of seed. A retry repeats the authored pattern, not the precise enemy positions when the rider steers differently.

### Bellkeeper: three rings, five chances

The great manta is scenery for collision purposes. Its suspended pearl casts a **double ring with one solid center** on the water. Show three empty notches, then light one clock hand and ring one note per success. The one-line cue is *Loop the bell*. Never make the player intercept the whole manta.

| Each 12 s pass | Rule |
|---|---|
| 0–2 s: announce | Show a hollow target plus predicted direction. Pick an inward path near a living rider, roughly 14–20 m ahead with room for a normal turn. Prefer a rider who hasn't yet led a pass. The marked path stays inside 53 m; choose a safe alternative arc when the rider faces the edge. Once announced it will not home. |
| 2–10 s: expose | The center fills. A self-loop or completed Stitch enclosing its **current center** hits once, awards 500 once and shuts that pass's ring. Resolve by the authoritative seal tick, not the animation. Confetti, the edge of a painted ring, Chorus, Fork and Echo cannot hit. |
| 10–12 s: reset | The ring closes. A miss quietly traces where the point escaped. Show *2 bells left · 3 passes* rather than a generic health bar. A success leaves the city humming; active riders continue to surf. |

- **First success:** the pearl drifts along a street at 0.6 m/s. No accompanying attackers.
- **Second:** a 1.1 m/s diagonal. A trio crosses the far side during the approach.
- **Third:** a 1.5 m/s arc, with a single Needle warning through the *outside* escape at pass second 4. Keep the inner path open. Never spawn a lane on the ring itself.
- The next challenge depends on successes, not elapsed passes. A miss repeats the same difficulty. If the remaining passes cannot supply the missing hits, end immediately with the count and a useful reason. No 24 s wait for a mathematically lost run. A third hit ends the encounter immediately. Announce a time **limit**, not a promise that the run lasts exactly three minutes. For an early non-final hit, if more than 4 s would be empty, send an optional trio across the next avenue. Do not extend the pass.

Boss regression fixtures: catch on the first active tick; close on the first inactive tick; close around the shell but not the mark; two players capture on the same tick; a pending Echo overlaps the mark; miss twice then recover in the last pass; run out of chances. Each should produce one understandable outcome on all clients.

## 4. Two choices, four builds

Drafts are safe 5 s surf breaks shared by everyone, with personal choices. Incoming attackers peel away before the cards appear. Keep steering live. Never interpret held steering or dash keys as a pick. Display two remappable numbered shortcuts (1 and 2), show the default, accept a fresh choice through the deadline, and apply it at the boundary. If the deadline passes without a valid pick, including during a knockout, grant the displayed default. Every eligible rider receives exactly one choice, with no reroll or cost. Give a fresh warning before damage resumes.

| Offer | Card copy | Mechanical contract and limit |
|---|---|---|
| 1A **Echo**, default | “Your loop strikes twice.” | After a direct ordinary catch, pulse the same fixed polygon 0.9 s later. Only still-live ordinary centers inside it are hit. One outstanding pulse per rider; if busy, let the first finish. A dotted afterimage is never a new crossable wake. |
| 1B **Fork** | “Catch 3. Reach farther.” | A direct Chorus normally reaches up to two extras within 3 m. Fork replaces that limit with up to three within 5 m. Forked ribbons lead to the actual extra targets. No extra live paths or arbitrary split collision cases. |
| 2A **Quickfin** | “Catch 3. Dash sooner.” | On a direct Chorus subtract up to 0.8 s from an active dash cooldown. Never bank a charge, shorten the dash in progress or auto-fire a held key. |
| 2B **Shell**, default | “Block one hit.” | Absorb the next otherwise valid hit; show the shell crack, give normal hit immunity and consume it permanently for this run. No refresh on recovery. |

One credited event per closure. The rider completing the crossing supplies the upgrades for a Stitch. Both share recognition; the room only earns the points once. Perform direct hits before indirect ones. Use the ordinary stable target ordering. All indirect hits score 50 each and trigger no Chorus, upgrade, rescue or boss success.

**What changes on the water:** Echo + Quickfin rewards a dash through a leading trio and cutting back over its followers. Echo + Shell lets a beginner take a safe first pocket while late arrivals fall into it. Fork + Quickfin asks a confident rider to chain broad approaches. Fork + Shell lets a rider risk the crowded center once. Compare these routes with the same seed. If players cannot tell the difference, replace the weaker card before adding another one.

**Worked check:** a direct catch of three gives 450. With two ordinary targets 2 m outside and a third 4 m outside, base Chorus adds 100. Fork adds 150 **instead**. Echo may hit that third target for 50 only if it actually enters the polygon by the pulse. A direct catch of two never becomes a Chorus through indirect hits.

## 5. Results, replay and the longer run

**End the minute cleanly.** In the hook, surviving the minute ends the trial; show catches, not a fake boss win. In the slice, end on three bells, exhausted chances, or a terminal wipe under the [recovery rules](03-Solo-and-Coop.md). The result shows the outcome, the outline and count of the biggest direct catch, and one specific next goal. Examples: *2 of 3 bells. Turn ahead of the moving ring.* Or *Best catch: 5. Six were on the crossing streets.* Only state a count or cause the simulation actually recorded.

Default solo action: **Play again** (Enter retries this tide) after release of any held menu key. Return to the first steerable tick in under one second on a warm client, with no lobby or account check. Offer *New tide* as a separate keyboard action. In friends mode use the room's rematch flow. A new run resets hull, reserves, effects, drafts, cooldowns, targets, wake history, score, session input and pending events. Retain settings, accessibility choices and local bests for the same version, seed and party size. Absence of storage must never block play.

**A worthwhile reward costs no new interface.** After a first three-bell clear, hold the illuminated streets in the results background. After a personal best, show the improvement beside the same measure. Keep all movement, difficulty and upgrades available on run one. No power grind or pity currency.

### G5 extension: earn the extra three minutes

Keep the three-minute run as a control. Only try the longer cut after the short one works. Start with six minutes and keep the same four upgrades.

| Long-cut time | New demand |
|---|---|
| 0:00–1:55 | Use the rehearsed slice unchanged, including both picks. |
| 1:55–2:55 | First split. Introduce Shepherd + six at 1:55 with no Needle; show one tight and one wide follow-up at 2:15 and 2:35. Fill the intervening approaches with one ordinary trio 9 s after each introduction. |
| 2:55–3:55 | Chase the lit avenue. Rotate the leading street each 15 s, alternating Sisters and Cross streets. A secondary pair travels the neighboring avenue 5 s later. Risk a longer move for the second pocket, never a mandatory gate. |
| 3:55–4:55 | Put the lessons together. Alternate two 15 s Shepherd passes and two 15 s split-free flocks. Add one warned Needle 5 s into each, always preserving a steering exit. Drop the last Needle if players cannot read the next reveal. |
| 4:55–6:00 | Same tower reveal and five-pass Bellkeeper. Do not double boss health to fill time. |

Test the short and long cuts on opposite orders with matched players. If the middle feels repetitive, remove a minute or keep the short cut. Only approach eight minutes if another tested route decision warrants it.

**Do not build yet:** another ocean, boss immunities, a second live wake collision graph, an overhead command screen, weapon trees, mandatory co-op switches, public leaderboards, login rewards, daily streaks or a shop. Extra production should buy a decision players can feel while steering.

## 6. Playtests with stop rules

These are small formative tests. Record counts and exceptions, not claims of statistical certainty. Recruit people who have not seen the idea for each discovery test. Include casual and frequent keyboard players, several laptop keyboards, muted runs and reduced-effects users. Offer accessibility settings from the start. Do not exclude someone for failing to finish. Stop immediately for discomfort.

### G1/G2: will they discover the attack and choose another minute?

1. **Fresh cohort of 10 per gate.** At G1 use the opening without the draft. At G2 use the complete minute. Read: *“This is a keyboard game. Try it as you normally would. You can stop whenever you want. I won't explain it while you play.”* Allow the game's own prompts, but give no hint about circles or crossing. Start the clock at the first steerable tick, not page load.
2. Observe the first valid self-loop, first direct shatter, next independent valid loop, and first unassisted catch after the opening. Mark any assist or prompt separately. Holding one turn indefinitely does not demonstrate a second intentional attack: look for repositioning toward a new group. If a player asks for help, log the blocker before helping and mark any subsequent success as coached.
3. At the result, wait silently for 20 s. A voluntary restart requires a fresh input and another steering action. Count neither a held key nor a restart requested by the facilitator. Early exits stay in the denominator.
4. Only then ask: *“What did you do to break the rays?” “Where would you turn next?” “What did the upgrade change?” “Was there a moment you wanted to stop?”* Compare the explanation with what happened. Do not ask whether they loved it.
5. **Advance:** aim for a productive first loop by 15 s. Require at least 8/10 closing a loop by 20 s, 7/10 making a second independent catch by 45 s and 7/10 choosing another solo run at G2. Also require at least 7/10 able to explain the direct capture. Good closure counts with poor catch counts mean the approach paths, not the scoring values, need work.

**If it misses:** players turn but never see the join → compare camera widths on the same seed. They close empty loops → slow the first pocket's drift. They understand but do not replay → replace one repeated pack with a visible two-pocket gamble. Change one variable and repeat with fresh players before adding content.

### G3: does a win feel earned?

- Give 10 players up to three tries. After their first result ask *“What ended the run? Show where you'd aim next time.”* At least 8/10 should identify the right cause. Of those reaching Bellkeeper, at least 80% should identify the marked point without explanation. If fewer than six reach the boss, assess approach difficulty first and use a separate boss fixture for diagnosis only.
- On a second seed, compare both draft alternatives with order reversed for half the players. Ask *“Which group did you turn toward differently?”* Look for an actual changed line: late followers captured at the old footprint, a wider Chorus, a second dash earlier than usual, or taking a deliberate risk with Shell. A popular default alone proves nothing. If fewer than half can point to a difference, revise the weaker offer.
- Check for dominant non-play: hold left all run, orbit the lip, or ignore both choices. If that reliably clears the boss or beats deliberate play, change target approaches before nerfing the accessible steering.

### G4/G5: is solo actually as enjoyable?

Use 12 friend pairs as a working target. Six pairs play separately first, six together first. Use equivalent mirrored routes and swap which comes first within each order group. Both modes get the same short warm-up and one measured run. Follow the [separate no-voice Stitch test](03-Solo-and-Coop.md) with unfamiliar pairs before relying on coordination.

After each run ask privately: *“How much did you enjoy that run, 1 to 7?” “Would you choose one more now?” “Which move felt like yours?” “When did you run out of things to do?”* Record both answers before anyone sees a friend's choice. Offer an actual optional replay block **after** both measured runs to avoid unequal practice. Separate stated interest from actual restarts and don't count an unavailable friend as a rejection.

For each person, compare solo with their own co-op score. Examine both play orders, the median paired difference, the percentage saying yes in each mode, and actual optional restarts. Keep the pair grouping visible. **Hold expansion** if solo median enjoyment is below 5/7, trails co-op by more than one point, or its replay interest trails by more than 15 percentage points. Also investigate any rider repeatedly spending 20 s in active play without a viable catch. Equal but low ratings fail. A promising small test justifies a larger one, not a public parity claim.

### Minimum evidence sheet

For consented tests, record an anonymous session code, build/rules version, seed, mode, input layout, device class, settings, event times, capture type and size, choices/defaults, loss reason, retry decision, short participant quote and next change. Keep exact crossings distinct from assisted joins, solo from team events, and intended plays from accidental ones. Separate frame stalls or disconnects from design observations but report their counts. No account history, room secrets, uploaded raw keystrokes, video or permanent analytics needed.

**Release blockers independent of fun scores:** invisible damage, contradictory score or bell counts, unavoidable spawn traps, uncontrolled key repeat, effects hiding the live wake, motion discomfort without an effective alternative, or missing technical and browser gates. Fix those first. The right next milestone is a clean run someone starts again without being asked.
