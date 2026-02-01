-- Source Database with Foreign Key Relationships
-- This simulates a typical e-commerce scenario

DROP DATABASE IF EXISTS mapstash_source;
CREATE DATABASE mapstash_source;

\c mapstash_source;

-- Users table (main table)
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Categories table (another related table)
CREATE TABLE categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Orders table (main table with multiple FKs)
CREATE TABLE orders (
    id SERIAL PRIMARY KEY,
    order_number VARCHAR(50) UNIQUE NOT NULL,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    total_amount DECIMAL(10, 2) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Order items table (links orders to products)
CREATE TABLE order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price DECIMAL(10, 2) NOT NULL,
    subtotal DECIMAL(10, 2) GENERATED ALWAYS AS (quantity * unit_price) STORED
);

-- Insert sample data
INSERT INTO users (username, email, full_name, phone) VALUES
    ('john_doe', 'john@example.com', 'John Doe', '555-0101'),
    ('jane_smith', 'jane@example.com', 'Jane Smith', '555-0102'),
    ('bob_wilson', 'bob@example.com', 'Bob Wilson', '555-0103'),
    ('alice_brown', 'alice@example.com', 'Alice Brown', '555-0104'),
    ('charlie_davis', 'charlie@example.com', 'Charlie Davis', '555-0105');

INSERT INTO categories (name, description) VALUES
    ('Electronics', 'Electronic devices and accessories'),
    ('Clothing', 'Apparel and fashion items'),
    ('Books', 'Books and publications'),
    ('Home & Garden', 'Home improvement and garden supplies');

INSERT INTO orders (order_number, user_id, order_date, total_amount, status) VALUES
    ('ORD-001', 1, '2024-01-15 10:30:00', 1500.00, 'completed'),
    ('ORD-002', 2, '2024-01-16 14:20:00', 890.50, 'shipped'),
    ('ORD-003', 1, '2024-01-17 09:15:00', 450.00, 'delivered'),
    ('ORD-004', 3, '2024-01-18 16:45:00', 2100.00, 'processing'),
    ('ORD-005', 4, '2024-01-19 11:30:00', 125.00, 'pending'),
    ('ORD-006', 5, '2024-01-20 13:00:00', 780.00, 'shipped'),
    ('ORD-007', 2, '2024-01-21 10:00:00', 3200.00, 'completed');

INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES
    (1, 101, 2, 750.00),
    (1, 102, 1, 150.00),
    (2, 103, 3, 250.00),
    (3, 104, 1, 450.00),
    (4, 105, 5, 420.00),
    (5, 106, 1, 125.00),
    (6, 107, 2, 390.00),
    (7, 108, 4, 800.00);

-- Verify foreign keys are set up correctly
SELECT
    tc.table_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name
FROM
    information_schema.table_constraints AS tc
    JOIN information_schema.key_column_usage AS kcu
      ON tc.constraint_name = kcu.constraint_name
      AND tc.table_schema = kcu.table_schema
    JOIN information_schema.constraint_column_usage AS ccu
      ON ccu.constraint_name = tc.constraint_name
      AND ccu.table_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY'
    AND tc.table_schema = 'public'
ORDER BY tc.table_name;
