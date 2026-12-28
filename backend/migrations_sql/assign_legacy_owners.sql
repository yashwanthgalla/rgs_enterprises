-- Fill the two temporary tables with REVIEWED numeric IDs. Run as table owner
-- after private_workspaces.sql, before reopening the API. Empty maps do nothing.
BEGIN;
CREATE TEMP TABLE hub_owners (
    hub_id bigint PRIMARY KEY,
    account_id bigint NOT NULL
) ON COMMIT DROP;

-- INSERT INTO hub_owners (hub_id, account_id) VALUES (..., ...);
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM hub_owners m LEFT JOIN hubs h ON h.id = m.hub_id
        WHERE h.id IS NULL OR (h.owner_id IS NOT NULL AND h.owner_id <> m.account_id)
    ) THEN
        RAISE EXCEPTION 'Missing or conflicting hub. Check the ownership map.';
    END IF;
END $$;
UPDATE hubs h SET owner_id = m.account_id
FROM hub_owners m WHERE h.id = m.hub_id AND h.owner_id IS NULL;

-- Required children inherit through hub_id. Also assign the optional children
-- associated with the reviewed hubs. Previously assigned rows are never moved.
DO $$
DECLARE tbl text;
BEGIN
    FOREACH tbl IN ARRAY ARRAY['hub_staff', 'hub_assets', 'tax_invoices'] LOOP
        EXECUTE format(
            'UPDATE %I child SET owner_id = h.owner_id
             FROM hubs h JOIN hub_owners m ON h.id = m.hub_id AND h.owner_id = m.account_id
             WHERE child.hub_id = h.id AND child.owner_id IS NULL', tbl
        );
    END LOOP;
END $$;

-- Assign each unlinked record individually, including any legacy branding.
CREATE TEMP TABLE standalone_owners (
    table_name text CHECK (table_name IN ('hub_staff','hub_assets','tax_invoices','app_settings')),
    row_id bigint NOT NULL,
    account_id bigint NOT NULL,
    PRIMARY KEY (table_name, row_id)
) ON COMMIT DROP;
-- INSERT INTO standalone_owners (table_name, row_id, account_id) VALUES ('app_settings', ..., ...);
DO $$
DECLARE item record; changed int;
BEGIN
    FOR item IN SELECT * FROM standalone_owners LOOP
        EXECUTE format('UPDATE %I SET owner_id = $1 WHERE id = $2 AND owner_id IS NULL %s',
            item.table_name, CASE WHEN item.table_name = 'app_settings' THEN '' ELSE 'AND hub_id IS NULL' END)
            USING item.account_id, item.row_id;
        GET DIAGNOSTICS changed = ROW_COUNT;
        IF changed <> 1 THEN
            RAISE EXCEPTION 'Check mapping for % row %', item.table_name, item.row_id;
        END IF;
    END LOOP;
END $$;
COMMIT;
