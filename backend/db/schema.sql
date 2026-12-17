SET NAMES utf8mb4;
-- PS Laser shared MySQL/MariaDB schema.
-- Used by: php-estimator (Unit I), laravel-admin (Unit I), servlet-jsp (Unit III),
-- spring-api (Unit IV), node-api (Unit VI). The Next.js site and React portal read
-- it through those APIs.
--
-- SAFE TO RE-RUN: this file only ever CREATEs what is missing (IF NOT EXISTS). It never drops,
-- truncates or alters existing data, so running it against a live database is harmless.
--
--   Fresh local database:   mysql -uroot < backend/db/schema.sql
--                           mysql -uroot pslaser < backend/db/seed.sql      (DEV ONLY, see seed.sql)
--   Wipe + rebuild locally: mysql -uroot < backend/db/reset-dev.sql         (DESTRUCTIVE, dev only)
--   Production:             run schema.sql only; never seed.sql / reset-dev.sql.
--   Changing a table later: add a numbered, reviewed script under backend/db/migrations/.

CREATE DATABASE IF NOT EXISTS pslaser CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE pslaser;

-- Laravel-compatible users table (name/email/password/remember_token/timestamps),
-- shared by every backend. Passwords are bcrypt ($2y$), which PHP password_verify,
-- Spring Security BCryptPasswordEncoder and Node bcryptjs all accept.
CREATE TABLE IF NOT EXISTS users (
  id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name              VARCHAR(120) NOT NULL,
  email             VARCHAR(190) NOT NULL UNIQUE,
  phone             VARCHAR(20)  NULL,
  email_verified_at TIMESTAMP NULL,
  password          VARCHAR(255) NOT NULL,
  role              ENUM('admin','staff','customer') NOT NULL DEFAULT 'customer',
  remember_token    VARCHAR(100) NULL,
  created_at        TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS machines (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug        VARCHAR(80)  NOT NULL UNIQUE,
  name        VARCHAR(160) NOT NULL,
  short_name  VARCHAR(80)  NOT NULL,
  category    VARCHAR(60)  NOT NULL,
  specs       TEXT         NOT NULL COMMENT 'one spec per line',
  image       VARCHAR(255) NOT NULL,
  sort_order  INT NOT NULL DEFAULT 0,
  created_at  TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS services (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug        VARCHAR(80)  NOT NULL UNIQUE,
  title       VARCHAR(160) NOT NULL,
  description TEXT         NOT NULL,
  image       VARCHAR(255) NOT NULL,
  sort_order  INT NOT NULL DEFAULT 0,
  created_at  TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS materials (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code             VARCHAR(10)  NOT NULL UNIQUE,
  name             VARCHAR(60)  NOT NULL,
  max_thickness_mm DECIMAL(5,2) NOT NULL,
  density_g_cm3    DECIMAL(5,2) NOT NULL
) ENGINE=InnoDB;

-- Estimator rate card. SAMPLE values for development only — PS Laser must set
-- real prices (Laravel admin edits this table). Never shown to customers as final.
CREATE TABLE IF NOT EXISTS rates (
  id                 BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  material_code      VARCHAR(10)  NOT NULL,
  thickness_from_mm  DECIMAL(5,2) NOT NULL,
  thickness_to_mm    DECIMAL(5,2) NOT NULL,
  cut_rate_per_m     DECIMAL(10,2) NOT NULL COMMENT 'INR per metre of cut',
  pierce_rate        DECIMAL(10,2) NOT NULL COMMENT 'INR per pierce/start',
  material_rate_per_kg DECIMAL(10,2) NOT NULL,
  is_sample          TINYINT(1) NOT NULL DEFAULT 1,
  updated_at         TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rates_material FOREIGN KEY (material_code) REFERENCES materials(code)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS settings (
  `key`   VARCHAR(80) PRIMARY KEY,
  `value` VARCHAR(255) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS enquiries (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  phone         VARCHAR(20)  NOT NULL,
  email         VARCHAR(190) NULL,
  service_slug  VARCHAR(80)  NULL,
  machine_slug  VARCHAR(80)  NULL,
  message       TEXT         NOT NULL,
  source        ENUM('next','php','spring','node') NOT NULL DEFAULT 'next',
  status        ENUM('new','contacted','quoted','won','lost') NOT NULL DEFAULT 'new',
  created_at    TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_enquiries_status (status),
  INDEX idx_enquiries_status_created (status, created_at),  -- keep in sync with migrations/001
  INDEX idx_enquiries_created (created_at)                  -- keep in sync with migrations/002
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS uploads (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  enquiry_id    BIGINT UNSIGNED NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_path   VARCHAR(255) NOT NULL,
  mime          VARCHAR(100) NULL,
  size_bytes    INT UNSIGNED NOT NULL,
  created_at    TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_uploads_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS quotes (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  quote_no       VARCHAR(30)  NOT NULL UNIQUE,
  enquiry_id     BIGINT UNSIGNED NULL,
  customer_name  VARCHAR(120) NULL,
  customer_phone VARCHAR(20)  NULL,
  material_code  VARCHAR(10)  NOT NULL,
  thickness_mm   DECIMAL(5,2) NOT NULL,
  length_mm      DECIMAL(8,2) NOT NULL,
  width_mm       DECIMAL(8,2) NOT NULL,
  cut_length_mm  DECIMAL(10,2) NOT NULL,
  pierces        INT NOT NULL DEFAULT 1,
  bends          INT NOT NULL DEFAULT 0,
  powder_coat    TINYINT(1) NOT NULL DEFAULT 0,
  quantity       INT NOT NULL DEFAULT 1,
  amount_inr     DECIMAL(12,2) NOT NULL,
  is_estimate    TINYINT(1) NOT NULL DEFAULT 1,
  source         VARCHAR(20) NOT NULL DEFAULT 'php',
  created_at     TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_quotes_customer_phone (customer_phone),  -- keep in sync with migrations/001
  CONSTRAINT fk_quotes_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries(id) ON DELETE SET NULL,
  CONSTRAINT fk_quotes_material FOREIGN KEY (material_code) REFERENCES materials(code)
) ENGINE=InnoDB;

