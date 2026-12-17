# Afterwake 0.1 — first playable release

- Play solo from the private browser build or the standalone HTML. No external assets, account, lobby server, or network request is needed for offline solo.
- Three run lengths: First tide (75 seconds), Basin run (3 minutes), and Long vigil (6 minutes). The longer modes have moving Bellkeeper weak-point windows; Vigil introduces more complex swarms. Real-time rendering uses WebGL 2 and has a Canvas fallback.
- A solo wake seal, Chorus and direct boss marks use the same tested geometry regardless of renderer. Early hints, draft choices, instant same-seed retry, muted play, reduced motion, and contrast/quality switches are available.
- Private rooms are built into the optional Node server, **not** the static hosted solo build. See [the room guide](server/README.md) for local and HTTPS self-hosting. Share invitations only with intended guests. Do not publish a multiplayer endpoint accidentally.

## What was tested

The design documents describe targets and proposed expansions, not shipped features or measured hardware outcomes. Automated checks exercise geometry, loop rewards, first-run directions, upgrades, practice completion and boss victory with accepted inputs, Stitch, recovery, reproducible seeded runs, and multiplayer room lifecycle. Chromium checks exercise the keyboard interface, live rendering, offline use, scoring and local multiplayer. Software-rendered cloud testing does not establish frame rates on a physical device or wide-area room quality. See the test entry points in [README](README.md).

## Not in this release

Public matchmaking, hosted co-op on the solo link, accounts, external analytics, paid unlocks, a leaderboard, or a hardware-performance guarantee. The central loop should be playtested with first-timers before adding more content.
