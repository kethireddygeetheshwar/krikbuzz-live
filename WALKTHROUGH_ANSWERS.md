# Engineering walkthrough

## How does What If isolate one delivery?

Open the What If tab and compare a dot with a six during the first innings. The average finishing scores differ by exactly six runs. Both choices use one legal ball, keep the same striker rotation and leave the same number of wickets. Each pair then draws the same future deliveries. Change the dot to a wicket and the innings may end earlier, especially with nine wickets down.

The browser waits for a synced score, pins it and runs a Web Worker. In `src/scenarios.ts`, each trial clones the innings, applies the chosen outcome with `deliver`, then uses `randomEvent` until the innings ends. Each pair uses the same seed derived from the delivery sequence and trial index. All six choices are computed once, so moving the goal or swapping choices only changes the comparison. The worker never writes to the match or the points table. Frequencies reflect the demo's fixed event rules and sample size. Player form and real match conditions are outside the model.

## How does a reconnecting fan receive every ball?

The client retains the last accepted ball sequence. A new socket registers its buffer before the gateway reads the committed match snapshot. If the cursor is 120 and that snapshot is 130, the database supplies 121 through 130 in order. Incoming events accumulate during these reads. The gateway sends the snapshot, drains the buffer in event-version order, drops sequences already delivered and changes to direct sending synchronously. A later commit is visible in the next outbox poll even if Redis misses the wake-up. A transport failure simply starts this process again. See [the detailed protocol](REALTIME_RECONNECTION.md).

```mermaid
sequenceDiagram
 participant Fan
 participant Gateway
 participant DB
 Fan->>Gateway: since=120
 Gateway->>Gateway: Start buffering
 Gateway->>DB: Snapshot then replay through 130
 DB-->>Gateway: Concurrent event 131
 Gateway-->>Fan: 121..130, sync
 Gateway-->>Fan: Buffered 131 once
 Gateway->>Gateway: Continue live
```

## How do you stop the AI inventing statistics?

The question parser selects supported calculations on the persisted aggregate. For example, 61 runs after 39 legal balls gives 61 × 6 / 39 = 9.38. The backend constructs the full factual result. The optional formatter can add only a permitted prefix. Even a plausible changed number fails exact validation and the deterministic statement wins. Unknown questions receive an explicit refusal. Commentary uses a separate constrained vocabulary and innings summaries reorder three verified facts.

## What breaks first at 100,000 fans?

A hot match multiplies serialization, socket buffers, TLS and egress costs. At 5 KB per event, one fan-out to 100,000 clients is about 500 MB before protocol overhead. At one delivery every 2.4 seconds that is roughly 208 MB/s just for score events. An over ending can also cause a synchronized standings query burst.

Use regional gateway pools behind WebSocket-capable load balancers. Size file descriptors, connection limits, bandwidth and memory from measured per-connection costs. Serialize deltas once per gateway, batch or drop stale noncritical updates, and disconnect slow consumers with replay cursors. Partition streams by match and distribute hot matches to multiple subscriber groups. Replace frequent polling at that scale with a durable stream and transactional outbox relay. Monitor Redis throughput or introduce partitioned brokers. Cache standings and snapshots, batch prediction writes and use read replicas only with a checked replay high-water mark. Track regional p99 delivery, reconnect success, slow sockets, event-loop lag, database lock time and stream lag. Test failure scenarios under load before setting service objectives.

## Short follow-ups

- **Consistency.** The match row serializes sequence allocation, scoring and event versions. Readers see committed changes. Delivery rows are immutable.
- **Leadership.** A database-clock deadline grants one transaction the next tick. There is no permanent process owner. Another worker can take the next due tick.
- **Cricket.** Six legal deliveries make an over. Wides and no-balls consume prediction attempts but no legal slot. Byes bypass batter and bowler totals. Run-outs never credit the bowler.
- **Prediction races.** The same locked row defines the next window for the API and the simulator. A unique key defeats concurrent duplicates. Conditional settlement keeps points idempotent.
- **Chat.** Per-user row locking and a database-clock rolling count coordinate across app instances. Rejected messages consume quota.
- **Provider failure.** Leased workers retry expired jobs. Timeout and invalid output select local wording. Moderation falls back to a conservative filter.
- **Security.** Signup cannot assign a role. JWT expiry and database role checks guard writes and manual simulation. Socket visitors only receive public content.
- **Deployment.** A long-lived Node service hosts Vite assets, APIs, workers and the gateway. PostgreSQL persists state across restarts. Redis is optional. Browser score snapshots remain explicitly offline when disconnected.
