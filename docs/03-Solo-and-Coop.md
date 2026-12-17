# Afterwake · Solo and private co-op

**Design target:** “I could have done that alone. I could never have drawn *that particular shape* alone.”

A rider crosses a friend's wake just as a flock splits. The two peel away, one taking a short inside turn, the other swinging around the last ray. The inside rider gets across first. The other sweeps through their line a moment later. A gold seam races around both arcs, the flock fractures and the streets of Bellwater Basin light up under their drawing. Neither rider stopped steering, held a special key or waited for permission.

This is **Stitch**. Test it with two people only after the solo loop earns a second run. The numbers below are starting hypotheses, not playtest results.

## 1. One game, two reasons to come back

| | Solo, locally simulated | Private room, two to four friends |
|---|---|---|
| The interesting decision | Close early for safety or let the flock stretch your route for a Chorus. | Cut back now for a personal loop or trust a friend to draw the other half. |
| What a player owns | Their heading, dash, live wake, upgrades and route. | Exactly the same. A teammate cannot move your board, spend your dash, change your upgrade or erase your wake. |
| How to win | Trap the moving bells yourself. Try the same seed again for a cleaner line. | Any one rider can finish the encounter. A shared seal can hit a bell but never skip an exposure. |
| Recovery | Pause on focus loss. Retry without creating a room or contacting a server. | The simulation continues. Friends can shorten a recovery; nobody has to become a medic. |

**Why not the alternatives?** A buddy bot would make it hard to tell whether *my* line worked. A permanent tether punishes a slower friend. A join key adds a coordination tax when both hands are already carving. Start with independent riders and two spatial crossings. If the cue fails, improve its timing and the camera before adding another button.

**Solo must stand on its own.** On the opening pass, give the rider a tight cluster within reach of a normal carve. On a later pass, leave a straggler outside the obvious circle: take the easy closure, or dash wide and risk losing the start of the wake. Give a solo rider all route-changing choices, all boss windows and the full city reveal. No XP bonus for filling seats, teammate-only rewards, fake partners or co-op prompts on a loss.

## 2. Teach Stitch without a tutorial room

After the riders have learned a personal loop, let a loose flock drift across both paths. On their first real crossing, show two matching notches on the water and sound the first half of a chord. For the next crossing, emphasize one useful stretch of the other rider's line. One hint, once: **“Cross their wake again.”** The second crossing answers the chord. If they miss, the marks drain away without a buzzer or lost points.

Keep the local wake solid with a double rail. Friends have broken edges and repeated seat shapes, not just different colors. Show the nearest eligible paired strand prominently, not three arrows or lines to distant players. An immediate hazard or a personal join takes visual priority. Dim unrelated celebrations; never hide an incoming lane. Offer a local **Quiet crew effects** setting. No text chat, mic, pointer or camera lock is needed.

### The two-contact rule

1. **Open at P.** A rider actually crosses a friend's live centerline. Store the crossing point and position in **each** path, including its own sample time. The earlier path may already be old. The marker drains as soon as the older strand approaches its four-second expiry. Overlap, parallel riding, spawning together and a near miss do not open a Stitch. The personal 1 m assist does not apply.
2. **Seal at Q.** Either rider can cross the other's *newer* strand. Both arcs must still exist, each spanning at least 48 simulation ticks (0.8 s) between its own P and Q. Q must be more than 2 m from P. Walk the first arc forward and the second backward, joining at the two intersections. Accept a simple enclosure of at least 16 m² using the normal containment rules. No invisible chord to the current position of either rider.
3. **Resolve once.** The crossing rider supplies any applicable upgrade, not both builds. Award one team event with two participant marks, never two scores. Use the ordinary Chorus, ripple and boss rules. A target killed by overlapping events is removed once. An empty valid enclosure still gets quiet confirmation.
4. **Release.** Leave both personal wakes intact. Use only samples after the Q tick for this pair. Both boards must leave the 2 m disk around Q before a fresh P. A personal seal resets that rider's wake and cancels all anchors that depended on it. Losing an anchor never costs hull or score.

Track one open P per unordered pair, at most six in a four-rider room. No exclusive partner slot. A stale anchor, disconnected rider, broken trail or expired sample cannot pay out later. Resolve personal seals before competing shared contacts. Use the [technical geometry rules](04-Technical-Design.md) for ordering, duplicate crossings and invalid shapes. Only the server confirms online hits; a predicted glint is not a scored shatter.

**Handoff fixture for the simulator.** On open water take east as 0°. Rider 1 crosses P heading +70° and carves right with S for 28 ticks, straight with S for 23, then right with S for 28. Rider 2 passes P 11 ticks later heading −60° and carves left at normal speed for 60 ticks. Extend both paths straight past the meeting point. With constant-rate turns, expect Q roughly 10 m east of P. Rider 2 starts the Stitch; Rider 1 finishes it. Use measured segment intersections, not a hardcoded Q. Mirror it, swap the rider IDs, and test a time-shifted miss. This is a proposed fixture, not a recorded run.

## 3. Keep the sea busy, not crowded

Scale **ordinary flock size** at each spawn, not health, turn rate or boss requirements. Count connected, controllable riders. Round halves up, respect the global 96-foe cap including the boss and discard excess, never bank a later burst.

| Active riders | 1 | 2 | 3 | 4 |
|---|---:|---:|---:|---:|
| Ordinary spawn multiplier | 1.0 | 1.6 | 2.2 | 2.8 |
| Example: five Skates | 5 | 8 | 11 | 14 |

Favor riders who have gone longest without a reachable flock. Split a large wave into readable clusters rather than piling enemies on the leader. Keep warning lanes, exposure duration and the three Bellkeeper hits unchanged. If someone drops out, do not redirect a committed strike onto their friend. Let it finish along its warned path. Rebalance future spawns, not enemies already in view.

No friendly damage, body blocking, exclusive pickups, forced formation or individual last-hit ranking. Each rider makes their own choice during the same timed safe window. A missed choice accepts the shown default for that seat only. A rider who never Stitches can still win. Show a shared run score plus personal highlights such as largest catch, not a “weakest teammate.”

## 4. Recover without a spectator tax

No reserve in the initial solo hook test. From the three-minute slice onward, test these rules with three hull. Resolve simultaneous hits as a batch before checking for a wipe.

| Situation | Response to prototype |
|---|---|
| One rider down, someone else afloat | Clear the downed wake and place a hollow six-second ring at the last safe point. Enclosing its center with a valid personal or shared loop brings them back immediately. Otherwise return automatically after six seconds. Indirect effects cannot rescue. One ring triggers at most once. |
| Everyone down, including solo | Spend **Last Light** once per run, not per seat. Briefly hold hazards. Restore the last rider down after 1.5 s; break same-tick ties by stable seat order. Other rings retain their remaining timers. |
| Everyone down again | End immediately, even if a rescue timer was close. Show the decisive hazard, best catch and retry. No waiting for disconnected seats. |

Return with two hull, a blank wake and 1.25 s of safety. Choose clear water near the ring, facing a safe lane, not a boss telegraph. No score or upgrade for rescuing. A downed rider sees the remaining wait and coming direction, not a forced camera ride on another board. If groups can alternate deaths indefinitely without deliberate play, test returning with one hull before adding currencies or longer waits.

## 5. Private rooms and interruptions

- **Create → copy invite → ready.** Keyboard-operable throughout. A private invitation admits a guest, not a controller of the room. Show seat shapes and readiness. Start only opted-in seats. In the lobby only, the host can lock entry, replace an invite or remove a guest. Removal invalidates that seat's return credential and rotates the invite. Nobody can pause, restart or end another rider's run.
- **Arriving late.** Freeze the roster for the run. A new guest sees “Run in progress” and an option to wait for the next lobby or play solo. No forced spectating, live board access or hot insertion in a boss fight. Rematch requires a fresh ready action per rider. One remaining rider may finish alone.
- **Lost focus or connection.** Release held inputs immediately on blur; clear stale inputs on the server. After one second hidden or without contact, detach the board, clear its path and anchors and slash the seat glyph. A detached seat is neither a survivor nor a rescue target. If nobody is connected, freeze the room while the last return window is open.
- **Return.** Reserve that seat for 20 seconds. A valid resume restores the authoritative hull, timers, choices and run state, never a fresh life or dash. Resync before steering; restart the trail on clear water. If down, respect the original recovery clock. After expiry, offer the next lobby. No reconnect resurrects an ended match.
- **Host departure.** The server continues the run. On explicit departure or seat expiry, pass lobby privileges to the earliest remaining connected seat and invalidate old privileges. If the service fails, explain that the room ended and offer local Solo, not a fictitious restored result.

Use an unlisted, random invite with at least 128 bits of entropy. Expire it after ten minutes or on room closure. Keep the secret out of request URLs and logs: read the fragment, replace the current history entry and send the token in an encrypted request body. Use separate rotating per-seat resume secrets; never put them in the shared link. Limit join attempts, validate membership and refuse full or stale rooms. No directory, public profiles or direct peer connections. Hold room state in memory; discard abandoned rooms after the return window, idle lobbies after ten minutes. Keep preferences and best runs local. No persistent input trails, identities or analytics by default. For playtests, ask first and record only the timing and event counts needed.

## 6. Tests that can change the design

- **Discoverability:** in five unfamiliar pairs without voice, aim for four to make an intentional Stitch by 90 s and three to repeat it with the other closer by the end. If accidental seals dominate, test a more legible P marker before enlarging hitboxes.
- **Parity:** alternate solo-first and pair-first sessions on matched seeds. Ask separately whether each person wants another run. Flag a solo enjoyment gap over one point on a seven-point scale, a replay gap over 15 percentage points, or a rider repeatedly going 20 s without a viable catch. Small tests guide changes, not claims of parity.
- **Correctness:** replay the handoff at 0 and 150 ms round trip. Test simultaneous personal joins, expired P, bow ties, duplicated packets, four overlapping seals and one exposed bell. All clients must agree on event IDs, removals, hull and team score.
- **Resilience:** disconnect the host during a Stitch, hide a tab during an upgrade, rejoin before and after expiry, replay an old invite after removal, and lose all sockets. No phantom seal, duplicated power, stale input, private spectator access or run held open indefinitely.
- **Readability:** repeat with sound off, reduced effects and four riders in the same lane. Each tester must identify their own path, the next danger and a possible crossing. If they cannot, reduce ally effects before shrinking warnings.
