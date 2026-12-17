-- !!! DESTRUCTIVE: DEV ONLY !!!
-- Drops the whole `pslaser` database and rebuilds it empty from schema.sql.
-- Every enquiry, quote and upload record is lost. NEVER run this against production.
--
--   mysql -uroot < backend/db/reset-dev.sql
--   mysql -uroot pslaser < backend/db/seed.sql      (optional demo data)
--
-- (Run from the repository root so the relative path below resolves.)
DROP DATABASE IF EXISTS pslaser;
SOURCE backend/db/schema.sql;
