-- 002: enquiries (created_at)
--   admin list WITHOUT a status filter: SELECT ... FROM enquiries ORDER BY created_at DESC, id DESC LIMIT n
--   Index 001 (status, created_at) cannot serve this (status is its leading column), so without this index the
--   whole table is sorted on every page load. InnoDB appends the primary key (id) to every secondary index,
--   so (created_at) also satisfies the "id DESC" tie-breaker: read backwards, no filesort.
--
-- Additive and idempotent (same pattern as 001): safe on a database built from the current schema.sql
-- (which already has it), on an older one, and on re-runs. Works on MySQL 8 and MariaDB.

SET @schema = DATABASE();

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.statistics
    WHERE table_schema = @schema AND table_name = 'enquiries' AND index_name = 'idx_enquiries_created') = 0,
  'ALTER TABLE enquiries ADD INDEX idx_enquiries_created (created_at)',
  'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
