# WebSocket benchmark

Measured on Windows with a 12th Gen Intel Core i7-12700H and Node v26.13.1. The app ran in a separate Node process with a new disk-backed PGlite database. Fifty ws clients shared one local load generator. No Redis or external model calls were used.

| Measure | Observed |
| --- | ---: |
| Concurrent clients | 50 |
| Live receptions in the full-group sample | 500 |
| Median delivery latency | 14 ms |
| P95 latency | 21 ms |
| Maximum latency | 25 ms |
| Largest interval between generated balls | 2,474 ms |
| Final checked sequence | 15 |
| Missing / duplicate events | 0 / 0 |
| Successful reconnects attempted | 1 of 1 |
| Replayed after disconnect | 4 |
| Server CPU time as fraction of one core | 5.77% |
| End-of-run server RSS | 283.31 MiB |
| P95 snapshot query, sampled every 500 ms | 4.29 ms |

Run `npm run load` to reproduce. The 24.6 second full-group sample starts after all sockets synchronize. The test then drops one client for 7.5 seconds, reconnects it from its last seen sequence and waits three seconds before checking all streams. The generator measures the time from the delivery's application timestamp, before persistence, until it parses the frame. Both processes share the same clock. Historical replay is excluded from live latency. CPU and RSS cover the server process including embedded PostgreSQL. RSS is one sample, not peak use.

The sample met the one-second target locally. This does not measure internet latency, a match-length soak, a flood of logins or 100,000 fans. The public Railway verification was a separate smoke test. The next capacity tests should vary the replay backlog, prediction writes, chat bursts and regional clients, then inject process loss and database failover.
