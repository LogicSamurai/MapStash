-- ==========================================
-- TEST DATABASE SETUP FOR MAPSTASH
-- ==========================================

-- Create test databases
CREATE DATABASE mapstash_source;
CREATE DATABASE mapstash_target;

\c mapstash_source;

-- ==========================================
-- SOURCE TABLE (raw, messy data)
-- ==========================================

CREATE TABLE customers_raw (
    id SERIAL PRIMARY KEY,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    email VARCHAR(255),
    phone VARCHAR(50),
    address TEXT,
    city VARCHAR(100),
    country VARCHAR(100),
    status VARCHAR(50),
    created_at TIMESTAMP,
    updated_at TIMESTAMP,
    raw_json JSONB,
    is_active BOOLEAN
);

-- Insert MESSY test data (needs cleaning)
INSERT INTO customers_raw (first_name, last_name, email, phone, address, city, country, status, created_at, updated_at, raw_json, is_active) VALUES
('  John  ', '  DOE  ', '  JOHN.EMAIL@EXAMPLE.COM  ', '  555-1234  ', '123 Main St', 'New York', 'USA', 'active', '2024-01-15 10:30:00', '2024-01-20 15:45:00', '{"meta": "test"}', true),
('  jane  ', '  smith  ', '  JANE@TEST.COM  ', '  555-5678  ', '456 Oak Ave', 'Los Angeles', 'USA', 'INACTIVE', '2024-02-10 08:20:00', '2024-02-15 12:30:00', '{"meta": "test2"}', false),
('  BOB  ', '  JOHNSON  ', '  BOB.J@MAIL.COM  ', '  555-9012  ', '789 Pine Rd', 'Chicago', 'USA', '  pending  ', '2024-03-05 14:00:00', '2024-03-10 09:15:00', '{"meta": "test3"}', true),
('  Alice  ', '  Williams  ', '  ALICE.W@EXAMPLE.COM  ', '  555-3456  ', '321 Elm St', 'Houston', 'USA', 'ACTIVE', '2024-01-20 11:45:00', '2024-01-25 16:20:00', '{"meta": "test4"}', true),
('  charlie  ', '  brown  ', '  CHARLIE@TEST.COM  ', '  555-7890  ', '654 Maple Dr', 'Phoenix', 'USA', 'inactive', '2024-02-28 09:10:00', '2024-03-05 14:25:00', '{"meta": "test5"}', false);

\c mapstash_target;

-- ==========================================
-- TARGET TABLE (clean, transformed data)
-- ==========================================

CREATE TABLE customers_clean (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(200),           -- TRANSFORMED: first + last
    email_address VARCHAR(255),        -- TRANSFORMED: lowercase, trimmed
    phone_number VARCHAR(50),          -- TRANSFORMED: formatted
    location_city VARCHAR(100),        -- TRANSFORMED: proper case
    location_country VARCHAR(100),
    account_status VARCHAR(50),         -- TRANSFORMED: uppercase, trimmed
    is_active_customer BOOLEAN,
    source_created_date DATE,          -- TRANSFORMED: date only
    source_updated_at TIMESTAMP,
    ingestion_timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    data_source VARCHAR(50) DEFAULT 'mapstash'
);

-- Create indexes for performance
CREATE INDEX idx_customers_clean_email ON customers_clean(email_address);
CREATE INDEX idx_customers_clean_status ON customers_clean(account_status);
CREATE INDEX idx_customers_clean_city ON customers_clean(location_city);

-- ==========================================
-- QUERIES TO VERIFY TRANSFORMATION
-- ==========================================

-- View source data (messy)
\c mapstash_source;
SELECT * FROM customers_raw ORDER BY id;

-- View target data (should be clean after pipeline run)
\c mapstash_target;
SELECT * FROM customers_clean ORDER BY id;

-- Compare counts
SELECT 'source_count' as name, COUNT(*) as count FROM mapstash_source.customers_raw
UNION ALL
SELECT 'target_count', COUNT(*) FROM mapstash_target.customers_clean;

-- Verify transformations
SELECT
    id,
    full_name,
    email_address,
    account_status,
    source_created_date,
    ingestion_timestamp
FROM mapstash_target.customers_clean;
