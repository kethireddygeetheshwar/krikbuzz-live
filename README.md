# Krikbuzz Live

**Every ball. Every moment. Every fan.**

[Open Krikbuzz Live](https://krikbuzz-live-production.up.railway.app) · [Enter the match centre](https://krikbuzz-live-production.up.railway.app/#live) · [Health check](https://krikbuzz-live-production.up.railway.app/api/health)

Follow a continuous **simulated** India–Australia T20, call the next over, chat with fans and ask about the score. The match uses simulated deliveries and player lineups. No official score provider or tournament affiliation is implied.

![Krikbuzz Live showing a simulated match on the landing page](docs/landing.jpg)

## What if the next ball were a six?

Open [What If?](https://krikbuzz-live-production.up.railway.app/#whatif) and compare a six with a wicket from the same score. Pick any two outcomes. Each square represents one of 500 simulated finishes per choice. Move the first-innings goal to see how often India reaches it. During the chase, compare Australia's wins, ties and losses.

The match keeps playing above the comparison. Watch for the actual next ball, then choose **Use latest score** to start again. The percentages describe this simulator's outcomes only. Running an experiment costs no prediction points and makes no AI calls.

![Side-by-side simulated finishes for two next-ball choices](docs/whatif.jpg)

## Explore the 3D replay

Drag the ball on the desktop home page to spin it. In [Live Match](https://krikbuzz-live-production.up.railway.app/#live), select any of the last six deliveries to replay it while the score keeps updating. Switch between the side, bowler and overhead cameras, or drag the view. Choose **Latest** to follow new deliveries again.

The replay uses each simulated result to illustrate a possible ball path. The simulator does not record tracking coordinates.

![Krikbuzz Live match centre with a 3D delivery replay and runs by over](docs/replay.jpg)

## Run the project

Use Node.js 24 LTS or Node 26, npm and a modern browser. From the repository root run

```sh
npm ci
npm run build
npm start
```

Open [the home page](http://127.0.0.1:3000) or [the live centre](http://127.0.0.1:3000/#live). The server starts a file-backed PGlite database in `data/` when no database URL is supplied. First startup initializes PostgreSQL and seeds the demo. Only run one process per embedded directory. `npm run dev` builds and starts the same service. Rebuild after browser edits.

To enable admin access, copy `.env.example` to `.env`, set a new ADMIN_EMAIL and a unique ADMIN_PASSWORD before launch, then log in. Existing accounts cannot be promoted by setting that email. To retain tokens across local restarts supply a random JWT_SECRET. See [environment settings](ENVIRONMENT_VARIABLES.md).

## Try a match

1. Watch the over notation and last six deliveries. Open Commentary to see extras and dismissals. The Scorecard includes batting, bowling, over totals and completed innings highlights.
2. Sign up. Pick 0–5, 6–10 or 11+ on Predictions. Wait for the specified over to finish. The leaderboard aggregates scored predictions across demo rounds.
3. Open Fan Zone in another tab. Each tab signs in separately. Chat is public to spectators. Avoid sharing personal information.
4. Ask “Who is the top scorer?” or “What happened in the previous over?” Statistics come from the persisted match. Without an OpenRouter key, match notes and answers are deterministic. A configured model can compose constrained commentary, screen messages, format answers and curate highlights.
5. After the first online load, reopen the scorecard offline. The last snapshot stays visible with its connection warning. Wicket alerts require browser permission and an open client. Chrome speech recognition, when available, fills the question field for review.

## Verify

```sh
npm test
npm run e2e
npm run load
node tests/smoke.mjs http://127.0.0.1:3000
```

Build before browser tests. Playwright uses installed Chrome. The smoke test expects a running server. For a disposable empty PostgreSQL database set TEST_DATABASE_URL and run `node tests/postgres.ts`. Never point that test at a shared database. The load test starts its own server. Generated files go under ignored local directories.

## Engineering notes

- [Architecture](ARCHITECTURE.md), [database](DATABASE_SCHEMA.md), [API](API_DOCUMENTATION.md) and [reconnection](REALTIME_RECONNECTION.md)
- [AI guardrails](AI_GUARDRAILS.md), [security](SECURITY.md) and [deployment](DEPLOYMENT.md)
- [Test matrix](TESTING_REPORT.md), [50-client results](LOAD_TEST_REPORT.md) and [walkthrough answers](WALKTHROUGH_ANSWERS.md)

## Scope

The service is deliberately scoped to the demo match. The standings are real user results. No demo fans or pre-filled chats are seeded. The scorecard header and the hero use original generated stadium and ball artwork. The K mark and flag graphics are drawn in SVG. Inter and Anton ship locally via Fontsource. Three.js loads separately for the interactive ball and replay. The score and delivery details also work without WebGL.
