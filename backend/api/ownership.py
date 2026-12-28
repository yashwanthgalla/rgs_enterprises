"""Account boundaries shared by API queries and writable relationships."""
from django.db.models import Q

from .models import (
    AppSettings, Asset, Employee, Expense, FinanceRent, FinanceTotalRevenue,
    Godown, HubBroadband, RentEntry, SalaryPayment, TaxInvoice,
)


def owned(model, user):
    """Required parents confer ownership. Standalone rows need their own owner.

    An account-less legacy row must never match, even on an anonymous request.
    Reject mismatched optional parents before select_related or serialization.
    """
    if not user or not user.is_authenticated or not user.pk:
        return model.objects.none()
    if model in (Godown, AppSettings):
        return model.objects.filter(owner_id=user.pk)
    if model in (Employee, Asset, TaxInvoice):
        relation = 'hub' if model is TaxInvoice else 'godown'
        return model.objects.filter(
            Q(**{f'{relation}__isnull': True}) | Q(**{f'{relation}__owner_id': user.pk}),
            owner_id=user.pk,
        )
    if model in (FinanceRent, FinanceTotalRevenue, HubBroadband):
        return model.objects.filter(hub__owner_id=user.pk)
    if model in (Expense, RentEntry):
        return model.objects.filter(godown__owner_id=user.pk)
    if model is SalaryPayment:
        return model.objects.filter(employee__in=owned(Employee, user))
    raise ValueError(f'No ownership rule for {model.__name__}')
