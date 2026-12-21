# Database schema

[Executable DDL](src/schema.sql) runs on startup. Local PGlite and the PostgreSQL connection pool use the same parameterized statements. Bootstrap a fresh database once before scaling replicas. Production upgrades beyond the initial schema need reviewed migrations and a backup. CREATE IF NOT EXISTS will not change an existing column.

| Relation | Identity and data |
| --- | --- |
| users | UUID, unique lowercased email, display name, bcrypt hash, checked role, creation time |
| matches | Text key demo, status, sequence, event version, due time, timestamps and JSONB aggregate with first/current innings, round and result |
| innings | Composite match, round and inning key, batting and bowling sides, target and finished flag |
| balls | Primary key (match,seq), innings foreign key, over number, immutable delivery JSONB and timestamp. Sequence in JSON must match its key |
| predictions | Identity and unique (fan,match,round,inning,over_no), checked bucket and points, actual runs, void flag and timestamps |
| chat | Identity, match, user FK, accepted body, moderation decision and database timestamp |
| attempts | Identity, fan and database time with blocked flag. No message content. Hourly-scale monitoring with deletion after 24 hours |
| commentary | One-to-one ball FK, body, status, lease and creation time |
| summaries | Ending sequence, round, team, three verified facts, worker lease and formatting status |
| events | Increasing match version and JSONB payload. One match per installation |

The deliveries store batter, bowler, batterRuns, extras, extraType, totalRuns, isLegalDelivery, legalBallNumber, isWicket, wicketType, dismissedPlayer and over totals. The snapshot is an intentional read optimization. Over, replay, message history, pending commentary, unscored pick and rolling rate queries use dedicated indexes. The score snapshot and sequence are updated in the same transaction as the underlying delivery. A new round reuses the match ID and increments round. Sequence never resets.

The temporary outbox retains roughly 500–600 events. Ball history remains available after outbox pruning. Chat history responses return at most 100 records. Plan storage growth and backups. Do not purge old balls without first adding archival replay. The database is the recovery source. Redis carries no personal data or authoritative state.
