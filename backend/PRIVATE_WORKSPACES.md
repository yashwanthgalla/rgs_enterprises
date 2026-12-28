# Private workspaces

Each person needs a separate sign-in. An administrator can edit only the records belonging to that account. Two people using the same credentials still see the same workspace. Roles control which features a person can use within their own workspace.

Django uses the numeric ID in `auth_users` for ownership. A change of username, display name or email keeps the same workspace. Hubs, staff, assets, invoices and settings have an owner. Bills, rent, revenue, broadband and salary entries follow their parent. A missing owner or conflicting parent hides the record. New records get their owner from the authenticated request.

## Before opening the upgraded application

1. Take the old API and its preview deployments offline. Replace the database password, Django secret and JWT secret. Revoke any exposed mail credentials, replace shared logins, review account emails and check for unexpected access. Old commits and copies can still contain previous credentials and invoice details. Rebuilding the frontend cannot remove those copies.
2. Take a protected database backup and test the upgrade on a restored copy. Keep the original CCTV encryption secret in a private vault if old camera records must be read. Verify the target database and schema before running SQL.
3. From the backend directory, install the project dependencies with `python -m pip install -r requirements.txt` in a virtual environment. Set the backend variables using [the environment example](.env.example). Generate distinct secrets and a dedicated Fernet key in a trusted terminal. Keep these values private.

```sh
python -c "import secrets; print(secrets.token_urlsafe(48))"
python -c "import secrets; print(secrets.token_urlsafe(48))"
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

Use the three values for `DJANGO_SECRET_KEY`, `JWT_SECRET` and `FERNET_KEY`, respectively. Keep the Fernet key stable and backed up. If needed, set `LEGACY_CCTV_SECRET` to the previous Django secret temporarily. Replace old camera passwords on the devices and save the new credentials through Surveillance. Confirm that old camera values have been replaced, including archived records, before retiring the legacy secret.

Set `DATABASE_URL` to the private PostgreSQL connection string. Use the table owner for the migration. Django needs a trusted server-side role with access to these tables and sequences that can operate under row-level security, such as their owner. The SQL enables row-level security and removes browser role grants. The Django API enforces the per-account checks. Direct Supabase clients for these tables will lose access. Review any custom grants, views or functions separately.

Use `DEBUG=False`, the actual backend hostname in `ALLOWED_HOSTS` and the exact frontend origins in `CORS_ALLOWED_ORIGINS`. Configure Brevo and a verified sender for OTPs, bill notifications and mailing. Test with mail delivery disabled or a controlled test inbox in staging.

## Upgrade the existing database

Run from the backend directory. These SQL files target an existing public schema containing `auth_users`, `hubs`, `hub_staff`, `hub_assets`, `hub_bills`, `hub_broadband`, `hub_yearly_revenues`, `hub_monthly_rents`, `hub_rent_entries` and `app_settings`. A fresh database needs that base schema first. Django migrations alone do not create these unmanaged models. Do not run the older `godown` script against this schema.

1. Review username and email duplicates, including case differences and usernames that are another account's email. Resolve any conflicts with the people involved. Verify that each retained email belongs to the right person.
2. Run [private_workspaces.sql](migrations_sql/private_workspaces.sql) as one transaction, using the SQL editor or the following command with a configured psql connection.

```sh
psql -v ON_ERROR_STOP=1 -f migrations_sql/private_workspaces.sql
```

3. Review accounts and hubs while the application remains offline. The upgrade leaves existing data unassigned. Never guess who owned a shared record.

```sql
SELECT id, username, role FROM auth_users ORDER BY id;
SELECT id, code, name, owner_id FROM hubs ORDER BY id;
```

4. Replace every shared or exposed password. The management command prompts privately for a unique temporary password, revokes older sessions for that account and requires a password change on first sign-in. Substitute the actual reviewed ID or a new username, role and email. Use the create command only when the person needs a new account.

```sh
python manage.py workspace_account --reset-id ACCOUNT_ID
python manage.py workspace_account --create USERNAME --role ADMIN --email USER_EMAIL
```

5. In a **private copy** of [assign_legacy_owners.sql](migrations_sql/assign_legacy_owners.sql), fill in the two commented INSERT statements as needed. Use one reviewed hub ID and account ID per row. Linked staff, assets and invoices follow that hub. Map unlinked staff, assets, invoices and settings individually. Assign at most one settings row per account before the first settings request creates a new one. Execute the entire copy in one session. Keep the mapping outside Git. Unmapped records remain in the database and invisible through the API.
6. Review counts before and after mapping. Inspect any remaining rows and keep unconfirmed data unassigned.

```sql
SELECT owner_id, count(*) FROM hubs GROUP BY owner_id;
SELECT owner_id, count(*) FROM hub_staff GROUP BY owner_id;
SELECT owner_id, count(*) FROM hub_assets GROUP BY owner_id;
SELECT owner_id, count(*) FROM tax_invoices GROUP BY owner_id;
SELECT owner_id, count(*) FROM app_settings GROUP BY owner_id;
```

## Deploy and verify

Set `EXECUTIVE_USER_IDS` to a comma-separated list of approved numeric admin IDs for invoices and mailing. An empty list denies both features. New invoices start without shared bank, address or GST details. The editor can reuse details from a previous invoice for the same hub and state in the signed-in account.

Deploy the Django entry point `rgs_backend.wsgi:application` with the new configuration. Set the frontend `VITE_API_URL` to the upgraded backend ending in `/api/v1` before building. Publish both versions together. The client checks for `privateWorkspaces: true` at `/api/v1/health` before sign-in or session restoration. If sign-in is paused, check the API version and frontend URL. Retire previous deployment URLs, clear old site data on shared devices and require fresh sign-in. Use separate staging credentials and a staging API for previews.

```sh
# backend
python -m pip install -r requirements.txt
python manage.py check
python -m pytest -q

# frontend
cd ../frontend
npm ci
npm run build
npm run lint
```

Before releasing traffic, sign in as two different users. Create a hub, payment and invoice for the first user. Confirm the second user's directory, dashboard, staff, exports and direct detail URLs show none of that information. Change settings, sign out, switch users in the same tab and refresh. Check that bill delivery goes only to the owning account. Confirm the approved users can access their assigned legacy data.

If checks fail, keep traffic paused. The upgrade changes uniqueness rules and adds ownership columns. Restore the protected backup to a separate environment for recovery and reconcile any writes since the backup. Re-enabling an older unscoped API would reopen access across accounts.
