# Architecture

```mermaid
flowchart LR
  C[React client] <-->|HTTP and WebSocket| A[Node and Express]
  S[Simulator worker] --> P[(PostgreSQL)]
  A <--> P
  P --> O[Committed events]
  O --> G[Gateway per process]
  G --> C
  W[Commentary and summary workers] <--> P
  W -. optional .-> L[OpenRouter]
  A -. moderation and formatting .-> L
  R[Optional Redis wake-up] --> G
```

**Process model.** Node serves the Vite assets, REST and read-only sockets together. Same-origin hosting simplifies routing and reconnects. React renders the latest snapshot. Browser timers never score or lock predictions. The desktop hero renders a procedural leather ball with raised stitches. The replay scene builds a stadium and illustrates a trajectory from the selected delivery. The simulator stores outcomes only, so these paths are illustrative. Selecting a delivery pins the replay independently of the live score. Both scenes load Three.js on demand and release their resources on navigation. Static views support devices without WebGL. Reduced motion disables autoplay.

**Simulation.** Each process has a non-overlapping 200 ms poll. A due match row locked for update grants one delivery. The transaction advances the database deadline by 2.3 seconds. A competing PostgreSQL writer rechecks the condition after waiting. Crash before commit rolls back the lease. A later process resumes the stored state. A manual admin delivery uses the same row lock and resets the deadline. There is no pause switch for this always-live demo.

**Scoring.** The pure transition logic in `src/game.ts` rotates strike on odd completed runs and legal sixth balls. Wides and no-balls leave the legal count unchanged. The automatic penalty alone cannot change ends. Byes and leg-byes count toward the team. Bowler figures exclude byes, leg-byes and run-out wickets. Run rate uses runs × 6 / legal balls. No-ball free hits survive illegal deliveries. Five bowlers rotate through 20 overs. The chase ends at the target, ten wickets or 120 legal balls. A tie is recorded without a super over. Rain rules, reviews, penalty runs, injury substitutions and every possible combined extra/dismissal are outside this simulator.

**Predictions.** The command and simulator lock the same row. Only the upcoming unstarted over is eligible. This includes the first over of the next innings while the last scheduled over is underway. The first attempt, even if illegal, closes its window. One pick per fan, round, innings and over. A truncated last over is settled on its actual total. Future unplayed overs are void. A conditional update writes 10 for exact, 3 for distance one and 0 for distance two. Readers aggregate those rows instead of incrementing counters. Final ball events trigger standings refresh.

**Work queues.** A pending commentary row accompanies every committed ball. Workers claim expiring leases with SKIP LOCKED, make external calls outside transactions, then conditionally finalize the record and enqueue its event. Summaries have their own queue. External delivery is at least once after worker failure. Unique rows prevent duplicate published commentary. An optional Redis wake-up reduces cross-instance polling latency. The database outbox remains authoritative.

**Operations.** Monitor age of last delivery, pending jobs, socket disconnects, PostgreSQL storage, rejected chat attempts and HTTP error rates. Admin metrics expose a process-local client count and a rolling moderation count. The application has no managed metrics collector. Production needs retention planning and alerting before sustained use.
