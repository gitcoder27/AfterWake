# Afterwake — game design and implementation brief

**Status:** v0.1 design baseline, 17 December 2026. Nothing has been built or playtested yet. Names, control values, frame budgets and run lengths are hypotheses until the relevant test passes.

> You are being chased. To strike back, draw a circle with the very route you use to escape.

Afterwake is a desktop-browser **third-person 3D surf survival game** for one rider or two to four friends. Speed across a midnight mirror sea above a drowned city. Glass rays gather in your wake. Re-cross the glowing trail you just drew and the trapped rays shatter; the exact shape you carved lights up the streets below. A small loop feels slick. A greedy loop feels like you almost shouldn't have got away with it.

## What we're committing to

- **Movement is the attack.** No mouse aiming, attack buttons, skill hotbars, inventory or mandatory targeting. You make attacks by choosing where to move. Space is a short movement burst.
- **The first payoff comes quickly.** The initial swarm is close, slow, and big enough to make one readable closure rewarding. Target the first loop in 15 seconds and a second independent loop within 45 seconds. These are playtest targets, not promises.
- **Solo is complete.** Offline, no bots required, the same boss rules, and meaningful route and upgrade choices. Friends add coordination through shared loops, not chores or mandatory roles.
- **Camera earns its keep.** Third-person chase view, slightly elevated and stabilized. A player should see their board, the next threat and a possible crossing without needing camera keys.
- **Spectacle is local.** The trapped polygon itself is the showpiece. Use silhouettes, color and audio timing before adding mass effects. The game needs to stay readable with reflections, particles and flashes reduced.
- **Recovery beats menus.** One-key retries and keyboard-operated menus. A player can get straight back to the same challenge and understand what went wrong.
- **Original game.** Learn from Lumen Horde's movement-driven combat and distinct solo/co-op benefits, not its catalog, setting, art, characters or assets. Nothing is to be changed in that repo. The name's availability for public release has not been checked.

## Decisions and measurements

| Decision | First test | Evidence needed to change it |
|---|---|---|
| Chase camera over first-person or top-down | Stabilized elevated chase; one slightly wider preset | If riders cannot see the join or co-op partner without an overhead map, widen or pull back before adding more controls. |
| Simple self-cross over press-to-cast | Cross or make a narrow assisted join without a separate button | If deliberate joins feel random, tune the visible cue and validation. Test a hold-to-seal fallback only after two cue/geometry variants. |
| One primary ability and short runs | Auto-forward, carve, tighten, surge, dash | Keep a new action only if it creates a route decision without raising input burden. |
| Two-player Stitch after solo feels good | Two riders join an enclosure at two distinct contacts | If partners find it easier to ignore each other, simplify the shared cue before adding reward multipliers. |
| Render polish from authored shapes, not load | One glass swarm and one localized city-reveal | Preserve legibility first; reduce decoration, mirrors and particles before lowering simulation fidelity. |

### Scope ladder

| Stage | Player-facing outcome |
|---|---|
| 60–90 second hook | One arena, one rider, one swarm, one beacon, one upgrade choice, fast reset. No online requirement for this stage. |
| Three-minute vertical slice | Two enemy roles, two decisions, the first moving weak-point boss, complete start → play → results → retry. Same area also runs as a private two-player match. |
| Six-to-eight-minute v1 target | One polished district, richer event mix, enough viable upgrades to make route choices change, one complete boss, offline solo and invite-only 2–4 co-op. Unlock more content only if playtests show organic replay. |

## Read in this order

1. [Gameplay and controls](01-Gameplay.md): what playing moment to moment feels like.
2. [Presentation: art, VFX, audio and UX](02-Presentation.md): what a player needs to see and hear, and what makes it look like Afterwake.
3. [Solo and online co-op](03-Solo-and-Coop.md): mode fairness, Stitch, room and interruption behavior.
4. [Technical design](04-Technical-Design.md): simulation, loop geometry, rendering, networking, and budgets.
5. [Content and playtesting](05-Content-and-Playtesting.md): encounters, upgrades, pacing, validation.
6. [Implementation plan](06-Implementation-Plan.md): build order, tasks, checkpoints, risks, and launch gates.
7. [Decision record](07-Decisions.md): cross-document defaults and unresolved questions. Use this file to reconcile any competing prototype numbers.

The goal of the next phase is **one good loop, then one great minute**. Do not start by building menus, unlock currencies, or a full ocean campaign.
