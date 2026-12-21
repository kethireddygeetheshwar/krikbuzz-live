# Deploying Krikbuzz Live

## Persistent service

Use one long-lived container and PostgreSQL. The Dockerfile builds the browser bundle and offline cache, prunes development packages, then runs the TypeScript server using Node 24 as the unprivileged node user. The same origin serves the SPA, REST and WebSockets. Avoid request-only runtimes for this process.

1. Create a private PostgreSQL service and an app service in the same Railway environment. Attach persistent storage to PostgreSQL. Keep automatic sleeping off.
2. Set DATABASE_URL to the Railway reference `${{Postgres.DATABASE_URL}}`. Set a unique random JWT_SECRET, NODE_ENV=production, PORT=3000 and the exact HTTPS APP_ORIGIN. Set TRUST_PROXY=1 when the service is behind the single trusted ingress.
3. Connect the GitHub main branch. Use the repository Dockerfile and railway.toml. Generate a domain to port 3000. The readiness path is `/api/health`. The browser derives `wss://<host>/ws?matchId=demo&since=<seq>` from its location.
4. On the first launch the server runs [schema.sql](src/schema.sql), creates the demo row and optionally seeds an admin with bcrypt. Run the first bootstrap with one instance. After creating a new admin, remove the admin seed settings on the next rollout. For an email collision use a fresh address. There is no public promotion route.
5. Check the live URL with `node tests/smoke.mjs https://your-domain` using a machine with Chrome and development dependencies. Confirm the sequence moves and a disconnected viewer can replay. Follow storage usage and credit balance. A trial deployment is temporary. Keep project billing within the authorized plan.

Production deployment uses one app replica and one PostgreSQL service. No Redis service or hosted AI key is required for the default path. Optional Redis wake-ups and AI require separate configuration. Verify Redis connectivity and provider spending limits before enabling them.

## Local container test

Set random hex POSTGRES_PASSWORD and JWT_SECRET in .env. Run `docker compose up --build` with a running engine. Visit http://127.0.0.1:3000. The database is internal and uses a named volume. To stop while keeping data run `docker compose down`. The regular npm path needs no Docker daemon.

## Upgrades and recovery

Back up PostgreSQL before applying changes. Apply reviewed additive migrations first. Keep old and new binaries compatible during rollout. Verify health, sequence continuity, pending jobs and scoped authentication. Revert the application release on failure. Restore a tested backup separately if a schema rollback requires it. Any restored database with lower cursors requires browsers to reload. The local PGlite directory is intended for a single development process.
