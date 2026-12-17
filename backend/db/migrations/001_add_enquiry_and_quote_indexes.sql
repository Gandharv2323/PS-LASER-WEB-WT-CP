-- 001: indexes for the two hot lookups.
--   enquiries (status, created_at)  admin list: WHERE status = ? ORDER BY created_at DESC  (no filesort)
--   quotes (customer_phone)         "my quotes" lookup by phone
--
-- Additive and idempotent: each ALTER runs only if the index is missing, so this is safe on a database
-- built from the current schema.sql (which already has them), on an older one, and on re-runs.
-- Works on MySQL 8 and MariaDB (neither needs ADD INDEX IF NOT EXISTS).
-- Follow-up (still open, needs a deliberate decision): idx_enquiries_status is now redundant
-- (idx_enquiries_status_created covers its leftmost column) and can be dropped later.

SET @schema = DATABASE();

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.statistics
    WHERE table_schema = @schema AND table_name = 'enquiries' AND index_name = 'idx_enquiries_status_created') = 0,
  'ALTER TABLE enquiries ADD INDEX idx_enquiries_status_created (status, created_at)',
  'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ddl = IF(
  (SELECT COUNT(*) FROM information_schema.statistics
    WHERE table_schema = @schema AND table_name = 'quotes' AND index_name = 'idx_quotes_customer_phone') = 0,
  'ALTER TABLE quotes ADD INDEX idx_quotes_customer_phone (customer_phone)',
  'DO 0');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;
