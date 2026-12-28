from getpass import getpass

import bcrypt
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.core.validators import validate_email
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from api.models import AppUser, PasswordReset


class Command(BaseCommand):
    help = 'Create a workspace account or replace one account’s temporary password.'

    def add_arguments(self, parser):
        mode = parser.add_mutually_exclusive_group(required=True)
        mode.add_argument('--create', metavar='USERNAME')
        mode.add_argument('--reset-id', type=int, metavar='ID')
        parser.add_argument('--email')
        parser.add_argument('--role', choices=['ADMIN', 'MANAGER', 'VIEWER'])

    def handle(self, *args, **options):
        username = (options['create'] or '').strip()
        email = (options['email'] or '').strip().lower()
        if options['create'] is not None:
            if not 3 <= len(username) <= 30 or not options['role'] or len(email) > 150:
                raise CommandError('Specify a username (3–30 characters), --email and --role.')
            try:
                validate_email(email)
            except ValidationError:
                raise CommandError('Provide a valid account email.') from None
        elif options['email'] or options['role']:
            raise CommandError('A password reset cannot change email or role.')

        password = getpass('New unique temporary password: ')
        if len(password) < 12 or len(password.encode()) > 72:
            raise CommandError('Use 12 or more characters and at most 72 bytes.')
        if getpass('Confirm temporary password: ') != password:
            raise CommandError('Passwords do not match.')
        encoded = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
        with transaction.atomic():
            if username:
                if AppUser.objects.filter(
                    Q(username__iexact=username) | Q(email__iexact=username) |
                    Q(username__iexact=email) | Q(email__iexact=email)
                ).exists():
                    raise CommandError('One of these sign-in details is already in use.')
                user = AppUser(username=username, email=email, full_name=username, role=options['role'])
            else:
                user = AppUser.objects.select_for_update().filter(pk=options['reset_id']).first()
                if not user:
                    raise CommandError('Account ID not found.')
                PasswordReset.objects.filter(user=user).delete()
            user.password_hash = encoded
            user.must_change_password = True
            user.updated_at = timezone.now()
            user.save()
        self.stdout.write(f'Account {user.pk} must change its password on next sign-in.')
