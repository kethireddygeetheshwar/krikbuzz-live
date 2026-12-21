# Replay and live handoff

```mermaid
sequenceDiagram
 participant F as Fan
 participant G as Gateway
 participant P as PostgreSQL
 participant S as Simulator
 F->>G: /ws?matchId=demo&since=120
 G->>G: Register buffering callback
 G->>P: Read single snapshot with high sequence H
 P-->>G: H = 130
 G->>P: Read 120 < seq <= 130 in ascending batches
 S->>P: Commit 131 and event version
 P-->>G: Outbox event 131
 G->>G: Buffer 131
 G-->>F: Balls 121 through 130
 G-->>F: sync snapshot 130
 G->>G: Flush newer buffered versions and drop duplicates
 G-->>F: Ball 131
 G->>G: Switch callback to direct delivery
```

The outbox version and the ball cursor serve different purposes. Every producer increments version while holding the same match row until commit. The gateway consumes versions in order, including commentary and chat, without relying on publication order from external workers. New sockets start buffering **before** the high-water read. Immutable ball rows allow later replay batches to use the same upper bound. The final drain and mode switch contain no await. An event already covered by the snapshot is ignored by sequence. A commit arriving after the drain is picked up by the next outbox read.

The first browser visit fetches the snapshot and requests the last 48 balls. Reconnect within the same session sends the last accepted sequence. The client ignores earlier or duplicate balls. An unexpected gap closes the socket, fetches all later deliveries through REST, merges by sequence and resubscribes. The server also closes noncontiguous streams. Missing outbox versions force disconnect and fresh replay. Chat history merges by message ID. Only synchronized clients display Live. A stale connection has an 8.5 second watchdog and the server checks pong responses every 15 seconds.

The gateway reads 128 balls per batch, waits above 512 KB queued replay and terminates sockets above 2 MB or with excessive buffered events. Replay is bounded in memory on the server. A client requesting the complete lifetime of the demo should process REST responses incrementally. Reconnecting clients should send their cursor.
