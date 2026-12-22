# Verification and traceability

The local production build completed with type checking. The browser entry was 85.78 kB gzipped. The optional Three.js chunk was 139.45 kB gzipped and triggered Vite's 500 kB uncompressed warning. Vite also warned about Lucide's use-client directive in this client-only bundle.

**Executed results** include 13 passing Vitest cases, 8 passing Playwright cases, a separate PostgreSQL 17 test and a [50-client benchmark](LOAD_TEST_REPORT.md). The first test cycle exposed a false rejection of normal fan chat. The corrected filter passes both normal and abusive examples. Browser tests use a fresh database and an isolated seeded admin. No test rankings are injected into the public match.

| Requirement | Reproduction and coverage |
| --- | --- |
| Auth, expiry, role escalation, stale/invalid credentials, duplicate email | npm test, health and auth case. npm run e2e, profile and admin cases |
| Health, demo listing, invalid cursor, unknown match and disallowed origin | npm test, HTTP contract checks |
| Persistent sequence, lease contention and restart | npm test, disk database reopen. tests/postgres.ts, two PostgreSQL pools |
| Rotation, extras, free hits, run-outs, wickets, rates, target and looping | npm test, scoring and innings cases |
| WebSocket ordering and reconnect | npm test, concurrent simulation during replay. npm run load, real sockets. npm run e2e, offline recovery |
| Sub-three-second generation and latency | npm run load, maximum interval and maximum latency assertions |
| Prediction deadlines, concurrent duplicates, bucket distance, idempotency, ranking | npm test, prediction cases. npm run e2e, saved prediction through leaderboard |
| Moderation, validation, chat broadcast, 422 and 429 | npm test, socket and chat case. npm run e2e, blocked and accepted messages |
| Free routing and price caps, deferred commentary, duplicate prevention, fake provider failure and timeout | npm test, pending commentary and provider tests. tests/postgres.ts, concurrent claims |
| Questions, missing data, supported statistics and unsupported future results | npm test, grounding and provider cases. npm run e2e, assistant and source checks |
| Landing, navigation, mobile layout and reduced motion | npm run e2e, nine routes at 360, 375, 390, 430, 768, 1024, 1280 and 1440 px. Checked page width, desktop and phone screenshots |
| Score updates, live feed, loading and errors | npm run e2e, changing delivery ID, delayed fetch, blocked chat and socket interruption |
| What If simulations | npm test, equal draws, state isolation, chase threshold, ties, free hits and last wicket. npm run e2e, cached score recovery, scenario controls, goal slider, actual next ball and refresh |
| 3D ball and match replay | npm run e2e, drag and keyboard controls, camera selection, pinned delivery through a score update, live follow, expanded view, runs chart, touch and reduced motion |
| Admin, offline PWA, highlights | npm run e2e, manual delivery, offline reload and reconnect. npm test and tests/postgres.ts, stored highlights |
| Hosted build and public routes | node tests/smoke.mjs https://krikbuzz-live-production.up.railway.app |

On the initial Railway smoke test the health check passed. The socket replayed sequences 35–37 and then received 38–40 live in order. Chrome rendered a 61/5 score after 6.3 overs and Ask the Match reported 9.38 runs per over. Those are historical test observations, not a current score.

**Limitations.** Visual checks and basic keyboard controls do not establish full screen-reader conformance. Real microphone input, OS notifications, external AI completions, managed Redis, distributed failover, long-run storage growth and Docker Compose startup were not certified. Docker Desktop's local engine was unavailable. The PostgreSQL test used an independent local PostgreSQL 17.12 server. The hosted deployment uses Railway's PostgreSQL service.
