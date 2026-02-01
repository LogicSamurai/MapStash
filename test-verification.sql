-- ==========================================
-- VERIFICATION QUERIES
-- Run these AFTER pipeline execution
-- ==========================================

\c mapstash_target;

-- 1. Check if data was loaded
SELECT COUNT(*) as total_records
FROM customers_clean;
-- Expected: 5

-- 2. View transformed data
SELECT
    id,
    full_name,              -- Should be: "John Doe" (proper case, merged)
    email_address,          -- Should be lowercase, trimmed
    phone_number,           -- Should be trimmed
    location_city,          -- Should be trimmed
    account_status,         -- Should be UPPERCASE, trimmed
    is_active_customer,
    DATE(source_created_date) as created_date,  -- Should be date only
    ingestion_timestamp     -- Should be recent
FROM customers_clean
ORDER BY id;

-- 3. Compare source vs target (side-by-side)
SELECT
    s.id,
    s.first_name as source_first,
    s.last_name as source_last,
    s.email as source_email,
    s.status as source_status,
    t.full_name as target_name,
    t.email_address as target_email,
    t.account_status as target_status
FROM mapstash_source.customers_raw s
LEFT JOIN mapstash_target.customers_clean t ON s.id = t.id
ORDER BY s.id;

-- 4. Verify specific transformations
SELECT
    id,
    full_name,
    -- Expected: Proper case with space between names
    CASE
        WHEN full_name ~ '^[A-Z][a-z]+ [A-Z][a-z]+$' THEN '✓ Name format correct'
        ELSE '✗ Name format incorrect'
    END as name_check,
    email_address,
    -- Expected: Lowercase, no extra spaces
    CASE
        WHEN email_address = lower(trim(email_address)) THEN '✓ Email cleaned'
        ELSE '✗ Email not cleaned'
    END as email_check,
    account_status,
    -- Expected: UPPERCASE
    CASE
        WHEN account_status = upper(trim(account_status)) THEN '✓ Status cleaned'
        ELSE '✗ Status not cleaned'
    END as status_check
FROM customers_clean;

-- 5. Expected Results (for comparison)
-- This is what the data SHOULD look like after transformation:

/*
EXPECTED OUTPUT:

id | full_name       | email_address           | phone_number | location_city | account_status | is_active_customer | source_created_date
---+------------------+-------------------------+--------------+---------------+----------------+--------------------+--------------------
 1 | John Doe         | john.email@example.com  | 555-1234     | New York      | ACTIVE         | true               | 2024-01-15
 2 | Jane Smith       | jane@test.com           | 555-5678     | Los Angeles   | INACTIVE       | false              | 2024-02-10
 3 | Bob Johnson      | bob.j@mail.com          | 555-9012     | Chicago       | PENDING         | true               | 2024-03-05
 4 | Alice Williams   | alice.w@example.com     | 555-3456     | Houston       | ACTIVE         | true               | 2024-01-20
 5 | Charlie Brown    | charlie@test.com        | 555-7890     | Phoenix       | INACTIVE       | false              | 2024-02-28

TRANSFORMATIONS APPLIED:
✓ Merged first_name + last_name → full_name
✓ Lowercased email
✓ Trimmed all whitespace
✓ Uppercased status
✓ Converted timestamp to date
*/

-- 6. Check for any failed records
SELECT COUNT(*) as failed_count
FROM customers_clean
WHERE ingestion_timestamp IS NULL;
-- Expected: 0

-- 7. Verify all source records were processed
WITH source_count AS (
    SELECT COUNT(*) as count FROM mapstash_source.customers_raw
),
target_count AS (
    SELECT COUNT(*) as count FROM customers_clean
)
SELECT
    s.count as source_records,
    t.count as target_records,
    CASE
        WHEN s.count = t.count THEN '✓ All records processed'
        ELSE '✗ Missing records!'
    END as verification
FROM source_count s, target_count t;
-- Expected: All records processed

-- 8. Check data quality after transformation
SELECT
    COUNT(*) as total_records,
    COUNT(CASE WHEN full_name IS NOT NULL THEN 1 END) as has_name,
    COUNT(CASE WHEN email_address ~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' THEN 1 END) as valid_email,
    COUNT(CASE WHEN account_status IN ('ACTIVE', 'INACTIVE', 'PENDING') THEN 1 END) as valid_status,
    COUNT(CASE WHEN source_created_date IS NOT NULL THEN 1 END) as has_date
FROM customers_clean;
-- Expected: All counts should equal total_records (5)

-- 9. Pipeline run history (if tracked)
-- Check if run was logged
SELECT
    pipeline_id,
    status,
    records_read,
    records_written,
    records_failed,
    started_at,
    completed_at,
    duration_ms
FROM pipeline_runs
WHERE pipeline_id = 'pipeline_xyz789'
ORDER BY started_at DESC
LIMIT 5;

-- 10. Quick test summary
DO $$
DECLARE
    v_source_count INT;
    v_target_count INT;
    v_transformation_score INT;
BEGIN
    SELECT COUNT(*) INTO v_source_count FROM mapstash_source.customers_raw;
    SELECT COUNT(*) INTO v_target_count FROM customers_clean;

    RAISE NOTICE '========================================';
    RAISE NOTICE 'MAPSTASH PIPELINE TEST RESULTS';
    RAISE NOTICE '========================================';
    RAISE NOTICE 'Source Records: %', v_source_count;
    RAISE NOTICE 'Target Records: %', v_target_count;

    IF v_source_count = v_target_count THEN
        RAISE NOTICE '✓ RECORD COUNT: PASS';
    ELSE
        RAISE NOTICE '✗ RECORD COUNT: FAIL (missing % records)', v_source_count - v_target_count;
    END IF;

    -- Check transformation quality
    SELECT COUNT(*) INTO v_transformation_score
    FROM customers_clean
    WHERE
        full_name ~ '^[A-Z][a-z]+ [A-Z][a-z]+$'
        AND email_address = lower(trim(email_address))
        AND account_status = upper(trim(account_status));

    RAISE NOTICE 'Properly Transformed: % / %', v_transformation_score, v_target_count;

    IF v_transformation_score = v_target_count THEN
        RAISE NOTICE '✓ DATA TRANSFORMATION: PASS';
    ELSE
        RAISE NOTICE '✗ DATA TRANSFORMATION: FAIL';
    END IF;

    RAISE NOTICE '========================================';
END $$;
