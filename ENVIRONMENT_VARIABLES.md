# Environment settings

Use a local `.env` with npm start or inject variables into the container. No browser-visible secrets are required.

| Setting | Default or rule |
| --- | --- |
| NODE_ENV | Set production for the hosted service. Production requires APP_ORIGIN, JWT_SECRET and DATABASE_URL |
| PORT | 3000. Use the same internal port for the Railway domain |
| HOST | 127.0.0.1 locally and 0.0.0.0 in production |
| APP_ORIGIN | Canonical origin with scheme and optional port, without a trailing slash. Local default allows same-host HTTP and HTTPS |
| DATABASE_URL | PostgreSQL connection string. Use the private database reference in Railway. Omit for local embedded PostgreSQL |
| DATA_DIR | Local database directory, default data |
| JWT_SECRET | Generate once and keep private. Minimum 32 characters in production. Local omission gives an ephemeral key |
| ADMIN_EMAIL, ADMIN_PASSWORD | Optional new account for startup seeding. Existing accounts are unchanged |
| OPENROUTER_API_KEY | Optional. Absence selects local rules |
| OPENROUTER_MODEL | Defaults to openrouter/free. A specific provider/model:free is also accepted. Paid model names fall back to the free router |
| REDIS_URL | Optional Pub/Sub endpoint shared by gateways. Use isolated Redis credentials per deployment |
| TRUST_PROXY | Set to 1 only for one trusted reverse proxy. Off by default |
| POSTGRES_PASSWORD | Compose only. Use random hex to avoid URI escaping |
| TEST_DATABASE_URL | Disposable empty database for tests/postgres.ts only |

Generate a random value separately for each secret and store it directly in your secret manager. Example command for a local terminal

```sh
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```
