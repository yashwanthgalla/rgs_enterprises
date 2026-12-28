-- Upgrade the unmanaged, public-schema tables used by rgs_backend.
-- Run as table owner during a maintenance window. No implicit legacy owner.
BEGIN;
SET LOCAL search_path = public, pg_catalog;
SET LOCAL lock_timeout = '10s';

-- Older installations created this optional table on the first invoice request.
CREATE TABLE IF NOT EXISTS tax_invoices (
    id BIGSERIAL PRIMARY KEY,
    hub_id BIGINT REFERENCES hubs(id) ON DELETE SET NULL,
    hub_name VARCHAR(255) NOT NULL,
    state VARCHAR(100) NOT NULL,
    state_code VARCHAR(10) NOT NULL,
    invoice_prefix VARCHAR(20) NOT NULL,
    sequence_number INTEGER NOT NULL,
    invoice_number VARCHAR(50) NOT NULL,
    billing_month VARCHAR(7) NOT NULL,
    billing_period VARCHAR(80) NOT NULL,
    bill_date DATE NOT NULL,
    invoice_for VARCHAR(100),
    line_description TEXT NOT NULL,
    notes TEXT,
    hsn_code VARCHAR(30),
    billed_to_name VARCHAR(255),
    billed_to_address TEXT NOT NULL,
    billed_to_state VARCHAR(100) NOT NULL,
    billed_to_pincode VARCHAR(20) NOT NULL,
    billed_to_gstin VARCHAR(30) NOT NULL,
    vendor_name VARCHAR(255),
    vendor_address TEXT NOT NULL,
    vendor_state VARCHAR(100) NOT NULL,
    vendor_pincode VARCHAR(20) NOT NULL,
    vendor_gstin VARCHAR(30) NOT NULL,
    amount_before_tax NUMERIC(14,2) DEFAULT 0,
    cgst_percent NUMERIC(5,2) DEFAULT 9,
    cgst_amount NUMERIC(14,2) DEFAULT 0,
    sgst_percent NUMERIC(5,2) DEFAULT 9,
    sgst_amount NUMERIC(14,2) DEFAULT 0,
    igst_percent NUMERIC(5,2) DEFAULT 0,
    igst_amount NUMERIC(14,2) DEFAULT 0,
    total_gst_amount NUMERIC(14,2) DEFAULT 0,
    total_amount_after_tax NUMERIC(14,2) DEFAULT 0,
    grand_total_rounded NUMERIC(14,2) DEFAULT 0,
    pan_number VARCHAR(30),
    bank_name VARCHAR(120),
    bank_account VARCHAR(60),
    ifsc_code VARCHAR(30),
    status VARCHAR(30),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_tax_invoices_state_month ON tax_invoices (state_code, billing_month);
CREATE TABLE IF NOT EXISTS hub_salary_payments (
    id bigserial PRIMARY KEY,
    employee_id bigint NOT NULL REFERENCES hub_staff(id) ON DELETE CASCADE,
    payment_month varchar(7) NOT NULL,
    amount numeric(14,2) NOT NULL,
    payment_date date,
    status varchar(50) NOT NULL DEFAULT 'PAID',
    payment_mode varchar(50),
    transaction_ref varchar(100),
    notes text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (employee_id, payment_month)
);

CREATE TABLE IF NOT EXISTS account_password_resets (
    user_id bigint PRIMARY KEY REFERENCES auth_users(id) ON DELETE CASCADE,
    token_digest varchar(64) NOT NULL,
    code_digest varchar(64) NOT NULL,
    expires_at timestamptz NOT NULL,
    attempts smallint NOT NULL DEFAULT 0
);

ALTER TABLE hubs ADD COLUMN IF NOT EXISTS owner_id bigint REFERENCES auth_users(id);
ALTER TABLE hub_staff ADD COLUMN IF NOT EXISTS owner_id bigint REFERENCES auth_users(id);
ALTER TABLE hub_assets ADD COLUMN IF NOT EXISTS owner_id bigint REFERENCES auth_users(id);
ALTER TABLE tax_invoices ADD COLUMN IF NOT EXISTS owner_id bigint REFERENCES auth_users(id);
ALTER TABLE app_settings ADD COLUMN IF NOT EXISTS owner_id bigint REFERENCES auth_users(id);

-- Retain uniqueness per account, even for simultaneous requests.
CREATE UNIQUE INDEX IF NOT EXISTS hubs_owner_code ON hubs(owner_id, code);
CREATE UNIQUE INDEX IF NOT EXISTS tax_invoices_owner_number ON tax_invoices(owner_id, invoice_number);
CREATE UNIQUE INDEX IF NOT EXISTS settings_owner ON app_settings(owner_id);
CREATE INDEX IF NOT EXISTS staff_owner ON hub_staff(owner_id);
CREATE INDEX IF NOT EXISTS assets_owner ON hub_assets(owner_id);
CREATE UNIQUE INDEX IF NOT EXISTS auth_username_ci ON auth_users(lower(username));
CREATE UNIQUE INDEX IF NOT EXISTS auth_email_ci ON auth_users(lower(email))
    WHERE email IS NOT NULL AND email <> '';

-- Handle custom names of old, single-column UNIQUE constraints and indexes.
-- A dependent foreign key causes a safe rollback. Never drop it with CASCADE.
DO $$
DECLARE item record;
BEGIN
    FOR item IN
        SELECT t.relname AS tbl, i.relname AS idx, c.conname AS constraint_name
        FROM pg_index x
        JOIN pg_class t ON t.oid = x.indrelid
        JOIN pg_class i ON i.oid = x.indexrelid
        JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = x.indkey[0]
        LEFT JOIN pg_constraint c ON c.conindid = i.oid AND c.contype = 'u'
        WHERE x.indisunique AND NOT x.indisprimary AND x.indnkeyatts = 1
          AND ((t.oid = 'public.hubs'::regclass AND a.attname = 'code')
            OR (t.oid = 'public.tax_invoices'::regclass AND a.attname = 'invoice_number'))
    LOOP
        IF item.constraint_name IS NOT NULL THEN
            EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I', item.tbl, item.constraint_name);
        ELSE
            EXECUTE format('DROP INDEX public.%I', item.idx);
        END IF;
    END LOOP;
END $$;

-- Supabase clients must use Django. Its auth_users are not Supabase Auth users.
-- Run Django as the trusted table owner or a dedicated role with BYPASSRLS.
DO $$
DECLARE tbl text; client_role text;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'auth_users', 'account_password_resets', 'hubs', 'hub_broadband',
        'hub_yearly_revenues', 'hub_monthly_rents', 'hub_rent_entries',
        'hub_assets', 'hub_staff', 'hub_salary_payments', 'hub_bills',
        'tax_invoices', 'app_settings'
    ] LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC', tbl);
        FOREACH client_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = client_role) THEN
                EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', tbl, client_role);
            END IF;
        END LOOP;
    END LOOP;
END $$;
COMMIT;
