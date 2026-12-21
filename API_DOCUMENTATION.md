# HTTP and socket contracts

The SPA and APIs share an origin. Requests with bodies use JSON. Authenticated calls send `Authorization: Bearer <token>`. The supported match ID is `demo`. Below, M stands for `/api/matches/demo`.

| Method and path | Access and input | Response |
| --- | --- | --- |
| GET /api/health | Public | {"status":"ok"} after a database read |
| POST /api/auth/signup | name, email, password | token and user {id,email,name,role} |
| POST /api/auth/login | email, password | Same as signup |
| GET /api/me | Bearer | User fields |
| GET /api/matches | Public | {matches:[{id,round,seq,current,first,result}]} |
| GET M/balls?since=120 | Public, nonnegative integer default 0 | {balls:[...]} with all later deliveries through the initial high-water mark, ascending |
| POST M/predictions | Bearer, {"innings":1,"over":5,"bucket":"6-10"} and optional round | {accepted:true} |
| GET M/predictions | Bearer | {predictions:[...]} newest 30 personal calls |
| GET M/leaderboard | Public | {leaderboard:[...]} with rank, id, name, points, total, correct, accuracy percent and recent points |
| POST M/chat | Bearer, {"text":"What a fantastic six!"} | {message:{id,userId,name,text,createdAt}} |
| GET M/chat | Public | {messages:[...]} latest 100, oldest first |
| POST M/ask | Public, {"question":"Who is the top scorer?"} | {answer,source,seq,round,innings} |
| GET M/summaries | Public | {summaries:[...]} last two complete innings |
| GET M/ai-status | Public | Free routing mode and last provider availability for this replica. No credentials. Individual answers and notes have their own source labels |
| GET M/admin | Admin bearer | seq, updated, pending, published, blocked, running, clients, provider, database |
| POST M/simulate | Admin bearer, empty JSON object | {ball} after commit |

Usernames are 2–40 characters including at least one letter. Passwords are at least eight characters and at most 72 UTF-8 bytes. Signup always produces a fan. Login and signup issue 12-hour signed tokens. Over and innings are one-based, bucket is exactly `0-5`, `6-10` or `11+`. Use round when submitting to reject stale calls across loops. Chat allows 1–300 trimmed characters. Questions allow 1–240. Timestamps on chat and deliveries are epoch milliseconds.

**Failures** return JSON with an error string for ordinary API validation, authentication and domain errors. 400 covers bad input, 401 invalid authentication, 403 denied access or origin, 404 unknown route, 409 duplicate or closed window, 422 moderation refusal, 429 rate limit and 500 internal error. An unsupported question returns 200 and the explicit insufficient-data reply.

## WebSocket

Connect to `/ws?matchId=demo&since=123` with ws locally or wss over HTTPS. This public stream accepts no client data messages. Send mutations via authenticated HTTP.

- `{"type":"ball","seq":124,"ball":{...}}` carries all delivery fields described in [the schema](DATABASE_SCHEMA.md). Live frames additionally carry the latest state. A replayed ball can include commentary and status. Its display number uses overNumber minus one and legalBallNumber. An illegal attempt shares a slot with the retry.
- `{"type":"sync","state":{...}}` gives the consistent snapshot after replay.
- `{"type":"commentary","seq":124,"text":"...","status":"local"}` patches the matching delivery. The status may also be ai.
- `{"type":"chat","message":{...}}` contains a published message. No tokens or emails appear in these frames.

The first accepted ball must have seq equal to since + 1. Ignore duplicates, recover gaps through REST and use [the handoff protocol](REALTIME_RECONNECTION.md).
