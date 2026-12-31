"""Regression tests for the API used by the web client and Vercel."""
import re
from unittest.mock import patch

import bcrypt
from django.apps import apps
from django.core.management import call_command
from django.db import connection
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from .models import AppUser, Godown, Employee, Expense, FinanceRent, RentEntry


@override_settings(ROOT_URLCONF='rgs_backend.urls', EXECUTIVE_USER_IDS={1, 2})
class PrivateWorkspaceTests(TestCase):
    @classmethod
    def setUpClass(cls):
        # The deployed schema is managed by SQL, not Django migrations.
        cls.models = list(apps.get_app_config('api').get_models())
        with connection.schema_editor() as editor:
            for model in cls.models:
                editor.create_model(model)
        super().setUpClass()

    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        with connection.schema_editor() as editor:
            for model in reversed(cls.models):
                editor.delete_model(model)

    @classmethod
    def setUpTestData(cls):
        for pk, name in enumerate(('alice', 'bob', 'viewer'), 1):
            AppUser.objects.create(
                id=pk, username=name, full_name=name, email=f'{name}@example.org',
                role='VIEWER' if name == 'viewer' else 'ADMIN', must_change_password=False,
                password_hash=bcrypt.hashpw(b'Local-Test-Only', bcrypt.gensalt(4)).decode(),
            )
        Godown.objects.create(name='Unassigned', code='TS#99')

    def login(self, name):
        client = APIClient()
        response = client.post('/api/v1/auth/login', {
            'username': name, 'password': 'Local-Test-Only',
        }, format='json')
        self.assertEqual(response.status_code, 200, response.content)
        token = response.json()['data']['token']
        client.credentials(HTTP_AUTHORIZATION='Bearer ' + token)
        return client

    def setUp(self):
        self.a = self.login('alice')
        self.b = self.login('bob')
        self.hub = self.create(self.a, 'hubs', {
            'name': 'Private depot', 'currentTenant': 'Acme', 'city': 'Hyderabad',
            'state': 'Telangana', 'monthlyRent': 275, 'owner': 2, 'ownerId': 2,
            'cctvPassword': 'local-camera', 'broadbandDetails': [{'userId': 'line'}],
        })
        self.pk = self.hub['id']
        self.today = timezone.now().date().isoformat()
        self.employee = self.create(self.a, 'employees', {
            'fullName': 'Private worker', 'role': 'Driver', 'joiningDate': self.today,
            'godownId': self.pk,
        })['id']

    def create(self, client, endpoint, data):
        response = client.post('/api/v1/' + endpoint, data, format='json')
        self.assertEqual(response.status_code, 201, response.content)
        return response.json()['data']

    def read(self, client, endpoint):
        response = client.get('/api/v1/' + endpoint)
        self.assertEqual(response.status_code, 200, response.content)
        return response.json()['data']

    def test_hubs_aliases_cctv_and_codes(self):
        self.assertEqual(self.hub['code'], 'TS#01')
        self.assertEqual(self.read(self.a, 'hubs/TS%2301')['id'], self.pk)
        for route in ('hubs', 'godowns'):
            self.assertEqual(self.read(self.b, route + '?show_deleted=true')['totalElements'], 0)
            self.assertEqual(self.read(self.b, route + '/all'), [])
            self.assertEqual(self.read(self.b, route + '/cities'), [])
            for method in ('get', 'patch', 'delete'):
                self.assertEqual(getattr(self.b, method)(f'/api/{route}/{self.pk}').status_code, 404)
            for suffix in ('/summary', ''):
                self.assertEqual(self.b.get(f'/api/{route}/TS%2301{suffix}').status_code, 404)
            url = f'/api/{route}/{self.pk}/cctv/reveal/'
            self.assertEqual(self.b.post(url, {'adminPassword': 'Local-Test-Only'}).status_code, 404)
            self.assertEqual(self.a.post(url, {'adminPassword': 'Local-Test-Only'}).json()['data']['cctvPassword'], 'local-camera')
        other = self.create(self.b, 'hubs', {'name': 'Other', 'currentTenant': 'Second'})
        self.assertEqual(other['code'], self.hub['code'])
        self.assertEqual(self.b.delete(f"/api/hubs/{other['id']}").status_code, 200)
        self.assertEqual(self.read(self.a, 'hubs/all')[0]['code'], 'TS#01')

    def test_cross_account_parents_and_upserts(self):
        for route, obj in [
            ('finance/rent', {'hubId': self.pk, 'period': self.today[:7]}),
            ('finance/total-revenue', {'hubId': self.pk, 'financialYear': '2026'}),
            ('hub-broadband', {'hubId': self.pk}),
            ('expenses', {'godownId': self.pk, 'title': 'Power', 'billDate': self.today, 'amount': 2, 'category': 'POWER'}),
            ('employees', {'godownId': self.pk, 'role': 'Driver', 'fullName': 'B', 'joiningDate': self.today}),
            ('assets', {'godownId': self.pk, 'name': 'Router', 'category': 'IT'}),
            ('rent-entries', {'godownId': self.pk, 'rentMonth': '2020-02', 'dueDate': self.today, 'dueAmount': 10}),
            ('salary-payments', {'employeeId': self.employee, 'paymentMonth': self.today[:7], 'amount': 80}),
        ]:
            with self.subTest(route=route):
                response = self.b.post('/api/v1/' + route, obj, format='json')
                self.assertIn(response.status_code, (400, 404), response.content)
        self.assertFalse(FinanceRent.objects.exists())
        mine = self.create(self.b, 'employees', {'role': 'Driver', 'fullName': 'B', 'joiningDate': self.today})
        response = self.b.patch(f"/api/employees/{mine['id']}", {'godownId': self.pk}, format='json')
        self.assertEqual(response.status_code, 400)
        self.assertIsNone(Employee.objects.get(pk=mine['id']).godown_id)

    @patch('api.views.send_bill_notification_email')
    def test_aggregate_lists_exports_payments_and_linked_rows(self, send):
        expense = self.create(self.a, 'expenses', {
            'godownId': self.pk, 'title': 'Private bill', 'billDate': self.today, 'amount': 42, 'category': 'POWER',
        })
        self.assertEqual(send.call_args.kwargs['to_email'], 'alice@example.org')
        rent = RentEntry.objects.get(godown_id=self.pk)
        revenue = self.create(self.a, 'finance/total-revenue', {'hubId': self.pk, 'financialYear': '2026', 'rent': 900})
        payment = self.create(self.a, 'finance/rent', {'hubId': self.pk, 'period': self.today[:7], 'rent': 10})
        asset = self.create(self.a, 'assets', {'godownId': self.pk, 'name': 'Router', 'category': 'IT'})
        self.create(self.a, 'salary-payments', {'employeeId': self.employee, 'paymentMonth': self.today[:7], 'amount': 80})
        self.assertEqual(len(self.read(self.a, 'salary-payments')), 1)
        for route in ('employees', 'assets', 'hub-broadband', 'rent-entries', 'expenses',
                      'salary-payments', 'finance/rent', 'finance/total-revenue', 'dashboard/reminders',
                      f'salary-payments/employee/{self.employee}', f'expenses/hub/{self.pk}'):
            self.assertEqual(self.read(self.b, route), [], route)
        for path in (f"employees/{self.employee}", f"assets/{asset['id']}", f"expenses/{expense['id']}",
                     f"finance/total-revenue/{revenue['id']}", f"finance/rent/{payment['id']}",
                     "hub-broadband/" + str(self.read(self.a, 'hub-broadband')[0]['id'])):
            self.assertEqual(self.b.delete('/api/' + path).status_code, 404, path)
        for path in (f"expenses/{expense['id']}/pay", f"rent-entries/{rent.pk}/pay"):
            self.assertEqual(self.b.post('/api/' + path).status_code, 404)
        self.assertEqual(Expense.objects.get().status, 'PENDING')
        self.assertEqual(self.read(self.a, 'dashboard/stats')['monthlyExpenses'], 42)
        for key in ('monthlyExpenses', 'totalStaff', 'totalAssets', 'monthlyTotalRevenue', 'pendingRent'):
            self.assertEqual(self.read(self.b, 'dashboard/stats')[key], 0)
        self.assertEqual(self.read(self.b, 'dashboard/cashflow-trend')[-1]['expenses'], 0)
        self.assertEqual(self.read(self.b, 'reports/summary')['totalRevenue'], 0)
        self.assertNotIn('Private depot', str(self.read(self.b, 'reports/godown-pnl')))
        export = '/api/v1/reports/export-csv'
        self.assertIn(b'Private depot', self.a.get(export).content)
        self.assertNotIn(b'Private depot', self.b.get(export).content)
        self.assertEqual(self.b.get(f'{export}?type=single&hubId={self.pk}').status_code, 404)

    def test_invoices_have_independent_sequences(self):
        url = 'finance/tax-invoices'
        data = {
            'hubName': 'Independent', 'billingMonth': self.today[:7], 'billDate': self.today,
            'billingPeriod': 'Month', 'lineDescription': 'Rent', 'amountBeforeTax': '100',
            'billedToAddress': 'A', 'billedToState': 'KA', 'billedToPincode': '1',
            'billedToGstin': 'X', 'vendorAddress': 'B', 'vendorState': 'KA',
            'vendorPincode': '2', 'vendorGstin': 'Y',
        }
        first = self.create(self.a, url, {**data, 'bankAccount': 'Alice-only'})
        self.assertEqual(first['bankAccount'], 'Alice-only')
        self.assertEqual(self.read(self.b, url), [])
        self.assertEqual(self.b.get(f"/api/{url}/{first['id']}").status_code, 404)
        second = self.create(self.b, url, data)
        self.assertEqual(first['invoiceNumber'], second['invoiceNumber'])
        self.assertEqual(second['bankAccount'], '')
        response = self.b.put(f"/api/{url}/{second['id']}", {'hubId': self.pk}, format='json')
        self.assertEqual(response.status_code, 400)

    def test_private_settings_roles_and_token_identity(self):
        anon = APIClient()
        self.assertIs(anon.get('/api/v1/health').json()['privateWorkspaces'], True)
        self.assertEqual(anon.get('/api/settings').status_code, 401)
        self.assertEqual(self.a.patch('/api/settings', {'companyName': 'Only A'}, format='json').status_code, 200)
        self.assertNotEqual(self.read(self.b, 'settings')['companyName'], 'Only A')
        self.assertEqual(self.read(self.a, 'settings')['companyName'], 'Only A')
        viewer = self.login('viewer')
        self.assertEqual(viewer.post('/api/hubs', {}).status_code, 403)
        viewer.patch('/api/auth/profile', {'fullName': 'Yashwanth'}, format='json')
        self.assertEqual(viewer.get('/api/finance/tax-invoices').status_code, 403)
        self.a.patch('/api/auth/profile', {'username': 'renamed'}, format='json')
        self.b.patch('/api/auth/profile', {'username': 'alice'}, format='json')
        self.assertEqual(self.read(self.a, 'auth/me')['id'], 1)
        self.assertEqual(self.read(self.b, 'auth/me')['id'], 2)
        token = self.a._credentials['HTTP_AUTHORIZATION'].split()[1]
        self.assertEqual(anon.get('/api/hubs', {'token': token}).status_code, 401)

    @patch('api.views.send_brevo_email')
    def test_reset_is_single_use_and_revokes_existing_session(self, send):
        anon = APIClient()
        email = 'alice@example.org'
        response = anon.post('/api/auth/forgot-password/send-otp', {'email': email})
        code = re.search(r'\d{6}', send.call_args.kwargs['text_content']).group()
        data = {'email': email, 'sessionToken': response.json()['data']['sessionToken'],
                'otp': code, 'newPassword': 'Replaced-pass-123'}
        url = '/api/auth/forgot-password/verify-reset'
        self.assertEqual(anon.post(url, {**data, 'email': 'bob@example.org'}).status_code, 400)
        self.assertEqual(anon.post(url, data).status_code, 200)
        self.assertEqual(anon.post(url, data).status_code, 400)
        self.assertEqual(self.a.get('/api/hubs').status_code, 401)
        self.assertEqual(self.b.get('/api/hubs').status_code, 200)

    @patch('api.management.commands.workspace_account.getpass', return_value='Only-For-Test-23!')
    def test_operator_reset_blocks_old_session_and_requires_new_password(self, prompt):
        call_command('workspace_account', '--reset-id', '1')
        self.assertEqual(self.a.get('/api/hubs').status_code, 401)
        self.assertEqual(self.b.get('/api/hubs').status_code, 200)
        client = APIClient()
        login = client.post('/api/auth/login', {'username': 'alice', 'password': prompt.return_value})
        client.credentials(HTTP_AUTHORIZATION='Bearer ' + login.json()['data']['token'])
        self.assertTrue(self.read(client, 'auth/me')['mustChangePassword'])
        self.assertEqual(client.get('/api/hubs').status_code, 403)
        self.assertEqual(client.patch('/api/auth/profile', {'newPassword': prompt.return_value}).status_code, 400)
        updated = client.patch('/api/auth/profile', {'newPassword': 'Replaced-only-123!'})
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(client.get('/api/hubs').status_code, 401)
        client.credentials(HTTP_AUTHORIZATION='Bearer ' + updated.json()['data']['token'])
        self.assertEqual(self.read(client, 'hubs/all')[0]['id'], self.pk)
        self.assertIn('no-store', client.get('/api/hubs').headers['Cache-Control'])
        call_command('workspace_account', '--create', 'new-user', '--role', 'MANAGER',
                     '--email', 'new-user@example.org')
        self.assertTrue(AppUser.objects.get(username='new-user').must_change_password)

    def test_sai_babu_user_credentials_provisioning_and_isolation(self):
        AppUser.objects.create(
            username='Sai Babu P',
            full_name='Sai Babu P',
            email='rgsenterprise2026@gmail.com',
            role='ADMIN',
            must_change_password=False,
            password_hash=bcrypt.hashpw(b'Local-Test-Only', bcrypt.gensalt(4)).decode(),
        )
        sai = self.login('Sai Babu P')
        viewer = self.login('viewer')

        self.assertFalse(self.read(self.a, 'auth/me')['canManageUsers'])
        self.assertFalse(self.read(self.b, 'auth/me')['canManageUsers'])
        self.assertFalse(self.read(viewer, 'auth/me')['canManageUsers'])
        self.assertTrue(self.read(sai, 'auth/me')['canManageUsers'])

        for other in (self.a, self.b, viewer):
            self.assertEqual(other.get('/api/v1/admin/users').status_code, 403)
            self.assertEqual(other.post('/api/v1/admin/users', {'username': 'x', 'password': 'TempPass1'}, format='json').status_code, 403)
            self.assertEqual(other.post('/api/v1/admin/users/2/reset-password', {'password': 'TempPass1'}, format='json').status_code, 403)
            self.assertEqual(other.delete('/api/v1/admin/users/2').status_code, 403)

        created_resp = sai.post('/api/v1/admin/users', {'username': 'ops-staff', 'password': 'TempPass1'}, format='json')
        self.assertEqual(created_resp.status_code, 201, created_resp.content)
        created = created_resp.json()['data']
        self.assertEqual(created['username'], 'ops-staff')
        self.assertEqual(created['fullName'], 'ops-staff')
        self.assertEqual(created['role'], 'ADMIN')
        self.assertIsNone(created['email'])
        self.assertTrue(created['mustChangePassword'])

        self.assertEqual(sai.post('/api/v1/admin/users', {'username': 'ops-staff', 'password': 'TempPass1'}, format='json').status_code, 400)
        self.assertEqual(sai.post('/api/v1/admin/users', {'username': 'shortpw', 'password': '123'}, format='json').status_code, 400)

        staff_client = APIClient()
        staff_login = staff_client.post('/api/v1/auth/login', {'username': 'ops-staff', 'password': 'TempPass1'}, format='json')
        self.assertEqual(staff_login.status_code, 200, staff_login.content)
        self.assertTrue(staff_login.json()['data']['user']['mustChangePassword'])
        self.assertFalse(staff_login.json()['data']['user']['canManageUsers'])
        staff_client.credentials(HTTP_AUTHORIZATION='Bearer ' + staff_login.json()['data']['token'])
        self.assertEqual(staff_client.get('/api/v1/admin/users').status_code, 403)

        updated = staff_client.put('/api/v1/auth/profile', {'newPassword': 'CustomWishPass99!'}, format='json')
        self.assertEqual(updated.status_code, 200, updated.content)
        self.assertFalse(updated.json()['data']['user']['mustChangePassword'])
        self.assertEqual(staff_client.get('/api/v1/hubs').status_code, 401)

        relogin = APIClient().post('/api/v1/auth/login', {'username': 'ops-staff', 'password': 'CustomWishPass99!'}, format='json')
        self.assertEqual(relogin.status_code, 200, relogin.content)
        self.assertFalse(relogin.json()['data']['user']['mustChangePassword'])

        reset = sai.post(f"/api/v1/admin/users/{created['id']}/reset-password", {'password': 'ResetTemp1'}, format='json')
        self.assertEqual(reset.status_code, 200, reset.content)
        self.assertTrue(reset.json()['data']['mustChangePassword'])

        sai_id = self.read(sai, 'auth/me')['id']
        self.assertEqual(sai.delete(f'/api/v1/admin/users/{sai_id}').status_code, 400)
        self.assertEqual(sai.delete('/api/v1/admin/users/1').status_code, 400)
        self.assertEqual(sai.delete(f"/api/v1/admin/users/{created['id']}").status_code, 200)

    @override_settings(EXECUTIVE_USER_IDS=set())
    @patch('api.views.send_brevo_email', return_value=True)
    def test_invoice_and_mailing_restricted_to_sai_babu_and_yashwanth(self, send_mail):
        for uname, full_name, email, role in (
            ('Sai Babu P', 'Sai Babu P', 'rgsenterprise2026@gmail.com', 'ADMIN'),
            ('yashwanth', 'Naga Yashwanth Galla', 'nagayashwanthgalla@gmail.com', 'ADMIN'),
            ('B Chandrasekhar', 'B Chandrasekhar', 'bschandrasekhar4@gmail.com', 'ADMIN'),
            ('gprabhakar', 'G Prabhakar', 'gprabhakar024@gmail.com', 'ADMIN'),
            ('ops-manager', 'Ops Manager', 'ops@example.org', 'MANAGER'),
        ):
            AppUser.objects.create(
                username=uname,
                full_name=full_name,
                email=email,
                role=role,
                must_change_password=False,
                password_hash=bcrypt.hashpw(b'Local-Test-Only', bcrypt.gensalt(4)).decode(),
            )

        sai = self.login('Sai Babu P')
        yash = self.login('yashwanth')
        chandra = self.login('B Chandrasekhar')
        prabhakar = self.login('gprabhakar')
        manager = self.login('ops-manager')
        viewer = self.login('viewer')

        self.assertTrue(self.read(sai, 'auth/me')['isExecutive'])
        self.assertTrue(self.read(yash, 'auth/me')['isExecutive'])
        for denied in (self.a, self.b, chandra, prabhakar, manager, viewer):
            self.assertFalse(self.read(denied, 'auth/me')['isExecutive'])
            self.assertEqual(denied.get('/api/v1/finance/tax-invoices').status_code, 403)
            self.assertEqual(denied.get('/api/v1/finance/tax-invoices/next-number?state=Telangana').status_code, 403)
            self.assertEqual(
                denied.post(
                    '/api/v1/mailing/send',
                    {'to': 'recipient@example.org', 'subject': 'Test', 'message': 'Body'},
                    format='json',
                ).status_code,
                403,
            )

        for allowed in (sai, yash):
            self.assertEqual(allowed.get('/api/v1/finance/tax-invoices').status_code, 200)
            self.assertEqual(allowed.get('/api/v1/finance/tax-invoices/next-number?state=Telangana').status_code, 200)
            res = allowed.post(
                '/api/v1/mailing/send',
                {'to': 'recipient@example.org', 'subject': 'Executive Memo', 'message': '<p>Hello</p>'},
                format='json',
            )
            self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(send_mail.call_count, 2)

    def test_activity_logs_visible_only_to_sai_babu_and_isolated(self):
        AppUser.objects.create(
            username='Sai Babu P',
            full_name='Sai Babu P',
            email='rgsenterprise2026@gmail.com',
            role='ADMIN',
            must_change_password=False,
            password_hash=bcrypt.hashpw(b'Local-Test-Only', bcrypt.gensalt(4)).decode(),
        )
        sai = self.login('Sai Babu P')
        viewer = self.login('viewer')

        self.create(self.b, 'hubs', {
            'name': 'Bob Secret Hub',
            'currentTenant': 'Tenant X',
            'city': 'Vijayawada',
            'state': 'Andhra Pradesh',
            'monthlyRent': 500,
            'cctvPassword': 'never-log-this-password',
        })

        # Bob's hub must NOT appear in Sai Babu's own workspace or dashboard.
        self.assertEqual(self.read(sai, 'hubs/all'), [])
        stats = self.read(sai, 'dashboard/stats')
        self.assertEqual(stats.get('totalGodowns', stats.get('totalHubs', 0)), 0)

        # Only Sai Babu P can read activity logs.
        for other in (self.a, self.b, viewer):
            self.assertEqual(other.get('/api/v1/admin/activity-logs').status_code, 403)

        logs = self.read(sai, 'admin/activity-logs?search=Bob+Secret+Hub')
        self.assertGreaterEqual(len(logs), 1)
        entry = logs[0]
        self.assertEqual(entry['action'], 'CREATE')
        self.assertEqual(entry['entityType'], 'hub')
        self.assertEqual(entry['actorUsername'], 'bob')
        self.assertNotIn('never-log-this-password', str(entry))
