-- Target Database for Enriched Data
-- This will receive data from source with joined fields

DROP DATABASE IF EXISTS mapstash_target;
CREATE DATABASE mapstash_target;

\c mapstash_target;

-- Enriched orders table (includes user full_name instead of user_id)
CREATE TABLE orders_enriched (
    id SERIAL PRIMARY KEY,
    order_number VARCHAR(50) UNIQUE NOT NULL,
    user_full_name VARCHAR(100) NOT NULL,  -- This will come from users.full_name via FK
    user_email VARCHAR(100),                -- This will come from users.email
    user_phone VARCHAR(20),                 -- This will come from users.phone
    order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    total_amount DECIMAL(10, 2) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    source_order_id INTEGER UNIQUE,         -- Reference to original order
    synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Order summary with aggregated data
CREATE TABLE order_summary_by_user (
    id SERIAL PRIMARY KEY,
    user_full_name VARCHAR(100) NOT NULL,
    user_email VARCHAR(100),
    total_orders INTEGER DEFAULT 0,
    total_spent DECIMAL(12, 2) DEFAULT 0.00,
    last_order_date TIMESTAMP,
    synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Sample query to verify structure
SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
    AND table_name IN ('orders_enriched', 'order_summary_by_user')
ORDER BY table_name, ordinal_position;
