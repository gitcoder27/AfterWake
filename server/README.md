# Private rooms

The game works solo without a server. The optional Node process serves the
built game and runs the same simulation on behalf of 2–4 riders per room.

## Try a room locally

From the project root with Node.js 24:

```sh
npm ci
npm run build
npm start
```

Open **http://127.0.0.1:4173** in two visible windows, not two tabs of the
same window. A hidden game releases its controls and detaches after a second.
In one window choose **Private room → Create room → Copy**. In the other,
open that link and choose **Join**, or paste it in the private-invite field.
Ready up in both windows. The host picks the mode and starts. One keyboard
controls the focused window. For simultaneous steering use separate devices
on a private HTTPS host.

A loopback link is local to this machine. Neither Vite's dev/preview server
nor the downloadable HTML runs private rooms. A static site supports solo
only; the private-room screen checks for the service before it offers hosting.

## Hosting for friends

Use one long-running Node process behind a TLS reverse proxy that you control.
For example, replace the example origin with the precise external scheme, host
and port (if nonstandard). Do not include a trailing slash or path:

```sh
PUBLIC_ORIGIN=https://game.example.org HOST=127.0.0.1 PORT=4173 npm start
```

Forward the HTTPS host at its root to this process, including WebSocket
upgrades at **/ws**. Forward the browser's actual Origin header unchanged.
Keep the plain Node port private. The HTTPS origin is a configuration value,
not a deployment command. Without it the service accepts only loopback
browser origins on its bound port. There is no query-string server override.
A same-origin **GET /healthz** returns a protocol marker, never room details.

Treat invites as secrets. Anyone with a valid invite can request a seat in
that lobby until it is locked, full, replaced or expired. Link fragments are
removed from the address bar by the client and never sent in request URLs.
Credentials go in socket messages only. Do not capture WebSocket bodies in
logs. This is an invitation mechanism, not user authentication: if the host
must restrict who can create rooms, put access control in front of both the
page and socket. Keep one process per origin; there's no shared storage.
The default service caps at eight rooms, 64 sockets and 60 upgrade attempts
per source address per minute. A reverse proxy sharing one source address
shares that allowance. These caps are safeguards, not tested capacity claims.

## Lifecycle

- Invitations and idle lobbies expire after ten minutes. The lobby host can
  rotate an invite, lock entry, or remove a guest and invalidate their URL.
  All seated riders must be present and ready. No joining a running game.
- Protocol 2 includes the targeted rider in compact enemy snapshots. Refresh clients after updating both client and server; version 1 clients must not join version 2 rooms.
- Controls and increasing sequence numbers are the only movement authority
  the client submits. The server steps at 60 Hz; it batches events and sends
  complete, compact presentation frames at 20 Hz. The client interpolates
  remote poses and predicts a few movement ticks, never catches or scores.
- A short socket interruption gets an automatic return attempt with a separate
  rotating in-memory credential. After a second away, the wake and anchors
  are cleared. A seat is held for up to 20 seconds. A deliberate leave gives
  up the seat immediately. The game freezes if all riders are away. If one
  remains they can finish. A rematch requires fresh readiness.
- Refreshing/closing the page discards its credential. Restarting the service
  ends all rooms. There is no persistent account, spectator feed or history.

## Verification

```sh
node --test server/*.test.js
```

These tests start ephemeral loopback listeners. They exercise real WebSocket
clients, room permissions, shared state, movement, disconnect/return, malformed
requests and the browser connector. Additional server fixtures advance wall
time and the real game kernel to test expiry, upgrades and rematches without
waiting through a whole match. They do not verify a public deployment.
