# Database migrations

`../schema.sql` is the idempotent baseline (creates only what is missing). Any later change to an
existing table goes here as a numbered script, applied once, in order, by hand or by CI:

```
migrations/001_add_enquiry_and_quote_indexes.sql
migrations/002_add_enquiries_created_at_index.sql
```

Rules: additive first (new column/index), never `DROP`/`TRUNCATE` in a migration without a backup and
a reviewer; keep each script safe to inspect (`SHOW CREATE TABLE`) before running. Take a backup
(`mysqldump`) before applying to production.

## Running them

```
cd backend/node-api
npm run migrate          # applies every migration not yet recorded in the schema_migrations table, in order
npm run migrate:status   # lists applied / pending
```

The runner takes a MySQL advisory lock (two instances deploying at once cannot both migrate), records each
file in `schema_migrations` only after it succeeded, and stops at the first failure. It uses the same
`DB_*` settings as the API (including `DB_SSL`). Make every migration idempotent (see 001) so it is also
safe on databases created from the current `schema.sql`.
