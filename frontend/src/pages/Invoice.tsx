import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Navigate } from 'react-router-dom';
import {
  FileText,
  Download,
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  RefreshCw,
  Building2,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { financeApi, godownApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { isExecutiveMember } from '../utils/accessControl';
import type { Godown, TaxInvoice, TaxInvoiceStateCode } from '../types';
import {
  INVOICE_STATE_OPTIONS,
  INVOICE_STATE_TEMPLATES,
  buildDefaultLineDescription,
  defaultBillDateIso,
  formatBillingPeriod,
  formatDisplayBillDate,
  formatInrInvoice,
  normalizeInvoiceStateCode,
  normalizeTaxInvoice,
} from '../config/invoiceTemplates';
import { downloadTaxInvoicePdf } from '../utils/invoicePdf';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { FormField, Input, Select, Textarea } from '../components/ui/Input';
import { DatePickerField } from '../components/ui/DatePickerField';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/Dialog';
import { FilterChipGroup } from '../components/ui/Chips';
import { DockBar } from '../components/ui/DockBar';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '../components/ui/Table';

function getDefaultBillingMonth(): string {
  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
}

function round2(n: number): number {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

interface InvoiceFormState {
  stateCode: TaxInvoiceStateCode;
  hubId: string;
  hubName: string;
  invoiceNumber: string;
  billingMonth: string;
  billingPeriod: string;
  billDate: string;
  invoiceFor: string;
  lineDescription: string;
  notes: string;
  hsnCode: string;
  billedToName: string;
  billedToAddress: string;
  billedToState: string;
  billedToPincode: string;
  billedToGstin: string;
  vendorName: string;
  vendorAddress: string;
  vendorState: string;
  vendorPincode: string;
  vendorGstin: string;
  panNumber: string;
  bankName: string;
  bankAccount: string;
  ifscCode: string;
  amountBeforeTax: string;
  cgstPercent: string;
  cgstAmount: string;
  sgstPercent: string;
  sgstAmount: string;
  igstPercent: string;
  igstAmount: string;
  totalGstAmount: string;
  totalAmountAfterTax: string;
  grandTotalRounded: string;
}

function computeNextSequenceFromList(
  stateCode: TaxInvoiceStateCode,
  list: TaxInvoice[]
): string {
  const tpl = INVOICE_STATE_TEMPLATES[stateCode];
  let maxSeq = tpl.baselineSeq;
  list.forEach((inv) => {
    if (normalizeInvoiceStateCode(inv.stateCode || inv.state) === stateCode) {
      if (inv.sequenceNumber > maxSeq) maxSeq = inv.sequenceNumber;
    }
  });
  return `${tpl.prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

function createInitialForm(
  stateCode: TaxInvoiceStateCode,
  nextNumber: string,
  billingMonth = getDefaultBillingMonth(),
  hub?: Godown
): InvoiceFormState {
  const tpl = INVOICE_STATE_TEMPLATES[stateCode];
  const hubName = hub ? hub.erpName || hub.name || '' : '';
  const baseRent = hub ? Number(hub.monthlyRent || 0) : 0;
  const cgstPct = 9;
  const sgstPct = 9;
  const igstPct = 0;
  const cgstAmt = round2((baseRent * cgstPct) / 100);
  const sgstAmt = round2((baseRent * sgstPct) / 100);
  const igstAmt = 0;
  const totalGst = round2(cgstAmt + sgstAmt + igstAmt);
  const afterTax = round2(baseRent + totalGst);
  const rounded = Math.round(afterTax);

  return {
    stateCode,
    hubId: hub ? String(hub.id) : '',
    hubName,
    invoiceNumber: nextNumber,
    billingMonth,
    billingPeriod: formatBillingPeriod(billingMonth),
    billDate: defaultBillDateIso(billingMonth),
    invoiceFor: tpl.defaultInvoiceFor,
    lineDescription: buildDefaultLineDescription(billingMonth, hubName || 'Hub_Name', tpl.defaultInvoiceFor),
    notes: tpl.defaultNotes,
    hsnCode: tpl.defaultHsnCode,
    billedToName: tpl.billedToName,
    billedToAddress: tpl.billedToAddress,
    billedToState: tpl.billedToState,
    billedToPincode: tpl.billedToPincode,
    billedToGstin: tpl.billedToGstin,
    vendorName: tpl.vendorName,
    vendorAddress: tpl.vendorAddress,
    vendorState: tpl.vendorState,
    vendorPincode: tpl.vendorPincode,
    vendorGstin: tpl.vendorGstin,
    panNumber: tpl.panNumber || '',
    bankName: tpl.bankName || '',
    bankAccount: tpl.bankAccount || '',
    ifscCode: tpl.ifscCode || '',
    amountBeforeTax: baseRent > 0 ? String(baseRent) : '',
    cgstPercent: String(cgstPct),
    cgstAmount: baseRent > 0 ? cgstAmt.toFixed(2) : '0.00',
    sgstPercent: String(sgstPct),
    sgstAmount: baseRent > 0 ? sgstAmt.toFixed(2) : '0.00',
    igstPercent: String(igstPct),
    igstAmount: '0.00',
    totalGstAmount: baseRent > 0 ? totalGst.toFixed(2) : '0.00',
    totalAmountAfterTax: baseRent > 0 ? afterTax.toFixed(2) : '0.00',
    grandTotalRounded: baseRent > 0 ? String(rounded) : '0',
  };
}

export const Invoice: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const isAuthorizedExecutive = isExecutiveMember(user);
  const canEdit = isAuthorizedExecutive && (user?.role === 'ADMIN' || user?.role === 'MANAGER');

  const [hubs, setHubs] = useState<Godown[]>([]);
  const [invoices, setInvoices] = useState<TaxInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [nextNumbersByState, setNextNumbersByState] = useState<Record<TaxInvoiceStateCode, string>>({
    TG: `${INVOICE_STATE_TEMPLATES.TG.prefix}${String(INVOICE_STATE_TEMPLATES.TG.baselineSeq + 1).padStart(4, '0')}`,
    KA: `${INVOICE_STATE_TEMPLATES.KA.prefix}${String(INVOICE_STATE_TEMPLATES.KA.baselineSeq + 1).padStart(4, '0')}`,
    AP: `${INVOICE_STATE_TEMPLATES.AP.prefix}${String(INVOICE_STATE_TEMPLATES.AP.baselineSeq + 1).padStart(4, '0')}`,
  });

  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState<InvoiceFormState>(() =>
    createInitialForm('TG', `${INVOICE_STATE_TEMPLATES.TG.prefix}0047`)
  );
  const [lineDescTouched, setLineDescTouched] = useState(false);
  const [taxManualOverride, setTaxManualOverride] = useState(false);
  const [showAddressFields, setShowAddressFields] = useState(true);
  const previousInvoice = invoices.find(inv =>
    inv.stateCode === formData.stateCode && inv.id !== editingId &&
    (formData.hubId ? String(inv.hubId) === formData.hubId : inv.hubName === formData.hubName)
  );

  // Filters for invoice ledger
  const [stateFilter, setStateFilter] = useState<'ALL' | TaxInvoiceStateCode>('ALL');
  const [monthFilter, setMonthFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [previewInvoice, setPreviewInvoice] = useState<TaxInvoice | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TaxInvoice | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [hubsRes, invRes, nextTg, nextKa, nextAp] = await Promise.all([
        godownApi.getAllList(true).catch(() => []),
        financeApi.getTaxInvoices({}, true).catch(() => []),
        financeApi.getNextInvoiceNumber('TG').catch(() => null),
        financeApi.getNextInvoiceNumber('KA').catch(() => null),
        financeApi.getNextInvoiceNumber('AP').catch(() => null),
      ]);

      const hubList: Godown[] = Array.isArray(hubsRes)
        ? hubsRes
        : (hubsRes as any)?.content || [];
      const activeHubs = hubList.filter((h) => !h.isDeleted);
      setHubs(activeHubs);

      const invListRaw = Array.isArray(invRes) ? invRes : (invRes as any)?.content || [];
      const normalizedList = invListRaw.map(normalizeTaxInvoice);
      setInvoices(normalizedList);

      const computedNext: Record<TaxInvoiceStateCode, string> = {
        TG: nextTg?.nextInvoiceNumber || computeNextSequenceFromList('TG', normalizedList),
        KA: nextKa?.nextInvoiceNumber || computeNextSequenceFromList('KA', normalizedList),
        AP: nextAp?.nextInvoiceNumber || computeNextSequenceFromList('AP', normalizedList),
      };
      setNextNumbersByState(computedNext);

      if (!editingId) {
        setFormData((prev) => ({
          ...prev,
          invoiceNumber: computedNext[prev.stateCode],
        }));
      }
    } catch {
      toast('Failed to load invoice data', 'error');
    } finally {
      setLoading(false);
    }
  }, [editingId, toast]);

  useEffect(() => {
    if (!isAuthorizedExecutive) return;
    loadData();
  }, [isAuthorizedExecutive, loadData]);

  // Auto-recompute tax amounts whenever Base Amount or % rates change (unless manually overridden)
  const applyCalculatedTaxes = useCallback(
    (next: InvoiceFormState): InvoiceFormState => {
      const base = Number(next.amountBeforeTax || 0);
      const cgstPct = Number(next.cgstPercent || 0);
      const sgstPct = Number(next.sgstPercent || 0);
      const igstPct = Number(next.igstPercent || 0);
      const cgstAmt = round2((base * cgstPct) / 100);
      const sgstAmt = round2((base * sgstPct) / 100);
      const igstAmt = round2((base * igstPct) / 100);
      const totalGst = round2(cgstAmt + sgstAmt + igstAmt);
      const afterTax = round2(base + totalGst);
      const rounded = Math.round(afterTax);
      return {
        ...next,
        cgstAmount: cgstAmt.toFixed(2),
        sgstAmount: sgstAmt.toFixed(2),
        igstAmount: igstAmt.toFixed(2),
        totalGstAmount: totalGst.toFixed(2),
        totalAmountAfterTax: afterTax.toFixed(2),
        grandTotalRounded: String(rounded),
      };
    },
    []
  );

  const handleManualTaxAmountChange = (
    field: 'cgstAmount' | 'sgstAmount' | 'igstAmount' | 'totalGstAmount' | 'totalAmountAfterTax' | 'grandTotalRounded',
    value: string
  ) => {
    setTaxManualOverride(true);
    setFormData((prev) => {
      const updated = { ...prev, [field]: value };
      const base = Number(updated.amountBeforeTax || 0);
      if (field === 'cgstAmount' || field === 'sgstAmount' || field === 'igstAmount') {
        const totalGst = round2(
          Number(updated.cgstAmount || 0) +
            Number(updated.sgstAmount || 0) +
            Number(updated.igstAmount || 0)
        );
        const afterTax = round2(base + totalGst);
        updated.totalGstAmount = totalGst.toFixed(2);
        updated.totalAmountAfterTax = afterTax.toFixed(2);
        updated.grandTotalRounded = String(Math.round(afterTax));
      } else if (field === 'totalGstAmount') {
        const afterTax = round2(base + Number(value || 0));
        updated.totalAmountAfterTax = afterTax.toFixed(2);
        updated.grandTotalRounded = String(Math.round(afterTax));
      } else if (field === 'totalAmountAfterTax') {
        updated.grandTotalRounded = String(Math.round(Number(value || 0)));
      }
      return updated;
    });
  };

  const handleStateSwitch = async (newStateCode: TaxInvoiceStateCode) => {
    const tpl = INVOICE_STATE_TEMPLATES[newStateCode];
    const matchingHub = hubs.find(
      (h) => normalizeInvoiceStateCode(h.state) === newStateCode
    );
    const localNextNum = nextNumbersByState[newStateCode];

    setFormData((prev) => {
      const hubName = matchingHub ? matchingHub.erpName || matchingHub.name : '';
      const hubId = matchingHub ? String(matchingHub.id) : '';
      const baseAmount =
        matchingHub && Number(matchingHub.monthlyRent || 0) > 0
          ? String(matchingHub.monthlyRent)
          : prev.amountBeforeTax;

      const updated: InvoiceFormState = {
        ...prev,
        stateCode: newStateCode,
        hubId,
        hubName,
        invoiceNumber: editingId ? prev.invoiceNumber : localNextNum,
        notes: tpl.defaultNotes,
        hsnCode: tpl.defaultHsnCode,
        billedToName: tpl.billedToName,
        billedToAddress: tpl.billedToAddress,
        billedToState: tpl.billedToState,
        billedToPincode: tpl.billedToPincode,
        billedToGstin: tpl.billedToGstin,
        vendorName: tpl.vendorName,
        vendorAddress: tpl.vendorAddress,
        vendorState: tpl.vendorState,
        vendorPincode: tpl.vendorPincode,
        vendorGstin: tpl.vendorGstin,
        panNumber: tpl.panNumber || '',
        bankName: tpl.bankName || '',
        bankAccount: tpl.bankAccount || '',
        ifscCode: tpl.ifscCode || '',
        amountBeforeTax: baseAmount,
        lineDescription: lineDescTouched
          ? prev.lineDescription
          : buildDefaultLineDescription(prev.billingMonth, hubName || 'Hub_Name', prev.invoiceFor),
      };
      return taxManualOverride ? updated : applyCalculatedTaxes(updated);
    });

    try {
      const res = await financeApi.getNextInvoiceNumber(newStateCode);
      if (res?.nextInvoiceNumber) {
        const nextNum = res.nextInvoiceNumber;
        setNextNumbersByState((prev) => ({ ...prev, [newStateCode]: nextNum }));
        if (!editingId) {
          setFormData((prev) =>
            prev.stateCode === newStateCode ? { ...prev, invoiceNumber: nextNum } : prev
          );
        }
      }
    } catch {
      // keep locally known next number
    }
  };

  const handleHubChange = (selectedHubId: string) => {
    if (!selectedHubId || selectedHubId === 'CUSTOM') {
      setFormData((prev) => ({
        ...prev,
        hubId: '',
        hubName: selectedHubId === 'CUSTOM' ? prev.hubName : '',
      }));
      return;
    }

    const found = hubs.find((h) => String(h.id) === selectedHubId);
    if (!found) return;

    const hubStateCode = normalizeInvoiceStateCode(found.state);
    const tpl = INVOICE_STATE_TEMPLATES[hubStateCode];
    const hubDisplay = found.erpName || found.name;

    setFormData((prev) => {
      const stateChanged = hubStateCode !== prev.stateCode;
      const baseRent = Number(found.monthlyRent || 0) > 0 ? String(found.monthlyRent) : prev.amountBeforeTax;
      const next: InvoiceFormState = {
        ...prev,
        stateCode: hubStateCode,
        hubId: String(found.id),
        hubName: hubDisplay,
        invoiceNumber: !editingId && stateChanged ? nextNumbersByState[hubStateCode] : prev.invoiceNumber,
        amountBeforeTax: baseRent,
        lineDescription: lineDescTouched
          ? prev.lineDescription
          : buildDefaultLineDescription(prev.billingMonth, hubDisplay, prev.invoiceFor),
        ...(stateChanged
          ? {
              notes: tpl.defaultNotes,
              hsnCode: tpl.defaultHsnCode,
              billedToName: tpl.billedToName,
              billedToAddress: tpl.billedToAddress,
              billedToState: tpl.billedToState,
              billedToPincode: tpl.billedToPincode,
              billedToGstin: tpl.billedToGstin,
              vendorName: tpl.vendorName,
              vendorAddress: tpl.vendorAddress,
              vendorState: tpl.vendorState,
              vendorPincode: tpl.vendorPincode,
              vendorGstin: tpl.vendorGstin,
            }
          : {}),
      };
      return taxManualOverride ? next : applyCalculatedTaxes(next);
    });
  };

  const handleBillingMonthChange = (newMonth: string) => {
    setFormData((prev) => ({
      ...prev,
      billingMonth: newMonth,
      billingPeriod: formatBillingPeriod(newMonth),
      billDate: defaultBillDateIso(newMonth),
      lineDescription: lineDescTouched
        ? prev.lineDescription
        : buildDefaultLineDescription(newMonth, prev.hubName || 'Hub_Name', prev.invoiceFor),
    }));
  };

  const handleTaxInputChange = (
    field: 'amountBeforeTax' | 'cgstPercent' | 'sgstPercent' | 'igstPercent',
    value: string
  ) => {
    setTaxManualOverride(false);
    setFormData((prev) => applyCalculatedTaxes({ ...prev, [field]: value }));
  };

  const handleRecalculateAuto = () => {
    setTaxManualOverride(false);
    setFormData((prev) => applyCalculatedTaxes(prev));
    toast('GST & Grand Total recalculated from rates', 'info');
  };

  const resetForm = (targetState?: TaxInvoiceStateCode) => {
    const code = targetState || formData.stateCode;
    setEditingId(null);
    setLineDescTouched(false);
    setTaxManualOverride(false);
    setFormData(createInitialForm(code, nextNumbersByState[code]));
  };

  const draftInvoiceSnapshot: TaxInvoice = useMemo(() => {
    const tpl = INVOICE_STATE_TEMPLATES[formData.stateCode];
    const seqMatch = /(\d+)$/.exec(formData.invoiceNumber || '');
    return {
      id: editingId || 0,
      hubId: formData.hubId ? Number(formData.hubId) : null,
      hubName: formData.hubName || 'Hub_Name',
      state: tpl.state,
      stateCode: formData.stateCode,
      invoicePrefix: tpl.prefix,
      sequenceNumber: seqMatch ? Number(seqMatch[1]) : tpl.baselineSeq + 1,
      invoiceNumber: formData.invoiceNumber || nextNumbersByState[formData.stateCode],
      billingMonth: formData.billingMonth,
      billingPeriod: formData.billingPeriod || formatBillingPeriod(formData.billingMonth),
      billDate: formData.billDate,
      invoiceFor: formData.invoiceFor || 'OSH',
      lineDescription: formData.lineDescription,
      notes: formData.notes,
      hsnCode: formData.hsnCode || '998599',
      billedToName: formData.billedToName,
      billedToAddress: formData.billedToAddress,
      billedToState: formData.billedToState,
      billedToPincode: formData.billedToPincode,
      billedToGstin: formData.billedToGstin,
      vendorName: formData.vendorName,
      vendorAddress: formData.vendorAddress,
      vendorState: formData.vendorState,
      vendorPincode: formData.vendorPincode,
      vendorGstin: formData.vendorGstin,
      amountBeforeTax: Number(formData.amountBeforeTax || 0),
      cgstPercent: Number(formData.cgstPercent || 0),
      cgstAmount: Number(formData.cgstAmount || 0),
      sgstPercent: Number(formData.sgstPercent || 0),
      sgstAmount: Number(formData.sgstAmount || 0),
      igstPercent: Number(formData.igstPercent || 0),
      igstAmount: Number(formData.igstAmount || 0),
      totalGstAmount: Number(formData.totalGstAmount || 0),
      totalAmountAfterTax: Number(formData.totalAmountAfterTax || 0),
      grandTotalRounded: Number(formData.grandTotalRounded || 0),
      panNumber: formData.panNumber,
      bankName: formData.bankName,
      bankAccount: formData.bankAccount,
      ifscCode: formData.ifscCode,
      status: 'GENERATED',
    };
  }, [editingId, formData, nextNumbersByState]);

  const handleSaveAndExportInvoice = async () => {
    if (!canEdit) {
      toast('Only Admins or Managers can create or modify invoices', 'error');
      return;
    }
    if (!formData.hubName.trim()) {
      toast('Please select or enter a Hub Name', 'error');
      return;
    }
    if (!formData.billingMonth) {
      toast('Please select a Billing Period month', 'error');
      return;
    }
    if (!formData.billDate) {
      toast('Please select a Bill Date', 'error');
      return;
    }

    if ([
      formData.billedToName, formData.billedToAddress, formData.billedToState,
      formData.billedToPincode, formData.billedToGstin, formData.vendorName, formData.vendorAddress,
      formData.vendorState, formData.vendorPincode, formData.vendorGstin,
    ].some(value => !value.trim())) {
      setShowAddressFields(true);
      toast('Enter both names, addresses, states, PIN codes and GSTINs before saving.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        hubId: formData.hubId ? Number(formData.hubId) : null,
        hubName: formData.hubName.trim(),
        state: INVOICE_STATE_TEMPLATES[formData.stateCode].state,
        stateCode: formData.stateCode,
        invoicePrefix: INVOICE_STATE_TEMPLATES[formData.stateCode].prefix,
        invoiceNumber: formData.invoiceNumber.trim().toUpperCase(),
        billingMonth: formData.billingMonth,
        billingPeriod: formData.billingPeriod.trim(),
        billDate: formData.billDate,
        invoiceFor: formData.invoiceFor.trim() || 'OSH',
        lineDescription: formData.lineDescription.trim(),
        notes: formData.notes.trim(),
        hsnCode: formData.hsnCode.trim() || '998599',
        billedToName: formData.billedToName.trim(),
        billedToAddress: formData.billedToAddress.trim(),
        billedToState: formData.billedToState.trim(),
        billedToPincode: formData.billedToPincode.trim(),
        billedToGstin: formData.billedToGstin.trim(),
        vendorName: formData.vendorName.trim() || 'RGS Enterprises',
        vendorAddress: formData.vendorAddress.trim(),
        vendorState: formData.vendorState.trim(),
        vendorPincode: formData.vendorPincode.trim(),
        vendorGstin: formData.vendorGstin.trim(),
        panNumber: formData.panNumber.trim(),
        bankName: formData.bankName.trim(),
        bankAccount: formData.bankAccount.trim(),
        ifscCode: formData.ifscCode.trim(),
        amountBeforeTax: Number(formData.amountBeforeTax || 0),
        cgstPercent: Number(formData.cgstPercent || 0),
        cgstAmount: Number(formData.cgstAmount || 0),
        sgstPercent: Number(formData.sgstPercent || 0),
        sgstAmount: Number(formData.sgstAmount || 0),
        igstPercent: Number(formData.igstPercent || 0),
        igstAmount: Number(formData.igstAmount || 0),
        totalGstAmount: Number(formData.totalGstAmount || 0),
        totalAmountAfterTax: Number(formData.totalAmountAfterTax || 0),
        grandTotalRounded: Number(formData.grandTotalRounded || 0),
      };

      let savedRaw: any;
      if (editingId) {
        savedRaw = await financeApi.updateTaxInvoice(editingId, payload);
        toast(`Updated invoice ${savedRaw.invoiceNumber}`, 'success');
      } else {
        savedRaw = await financeApi.createTaxInvoice(payload);
        toast(`Invoice ${savedRaw.invoiceNumber} saved and sequence incremented`, 'success');
      }

      const savedInv = normalizeTaxInvoice(savedRaw);
      await downloadTaxInvoicePdf(savedInv);

      setEditingId(null);
      setLineDescTouched(false);
      setTaxManualOverride(false);
      await loadData();

      const freshNext = await financeApi
        .getNextInvoiceNumber(savedInv.stateCode)
        .then((r: any) => r?.nextInvoiceNumber)
        .catch(() => null);
      const nextCode = savedInv.stateCode;
      const nextSeqStr =
        freshNext ||
        `${INVOICE_STATE_TEMPLATES[nextCode].prefix}${String(savedInv.sequenceNumber + 1).padStart(4, '0')}`;
      setFormData(createInitialForm(nextCode, nextSeqStr, formData.billingMonth));
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to save tax invoice';
      toast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLoadIntoEditor = (inv: TaxInvoice) => {
    setEditingId(inv.id);
    setLineDescTouched(true);
    setTaxManualOverride(true);
    setFormData({
      stateCode: inv.stateCode,
      hubId: inv.hubId ? String(inv.hubId) : '',
      hubName: inv.hubName,
      invoiceNumber: inv.invoiceNumber,
      billingMonth: inv.billingMonth,
      billingPeriod: inv.billingPeriod,
      billDate: inv.billDate,
      invoiceFor: inv.invoiceFor,
      lineDescription: inv.lineDescription,
      notes: inv.notes || '',
      hsnCode: inv.hsnCode,
      billedToName: inv.billedToName,
      billedToAddress: inv.billedToAddress,
      billedToState: inv.billedToState,
      billedToPincode: inv.billedToPincode,
      billedToGstin: inv.billedToGstin,
      vendorName: inv.vendorName,
      vendorAddress: inv.vendorAddress,
      vendorState: inv.vendorState,
      vendorPincode: inv.vendorPincode,
      vendorGstin: inv.vendorGstin,
      panNumber: inv.panNumber,
      bankName: inv.bankName,
      bankAccount: inv.bankAccount,
      ifscCode: inv.ifscCode,
      amountBeforeTax: String(inv.amountBeforeTax),
      cgstPercent: String(inv.cgstPercent),
      cgstAmount: inv.cgstAmount.toFixed(2),
      sgstPercent: String(inv.sgstPercent),
      sgstAmount: inv.sgstAmount.toFixed(2),
      igstPercent: String(inv.igstPercent),
      igstAmount: inv.igstAmount.toFixed(2),
      totalGstAmount: inv.totalGstAmount.toFixed(2),
      totalAmountAfterTax: inv.totalAmountAfterTax.toFixed(2),
      grandTotalRounded: String(inv.grandTotalRounded),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await financeApi.deleteTaxInvoice(deleteTarget.id);
      toast(`Deleted invoice ${deleteTarget.invoiceNumber}`, 'success');
      if (editingId === deleteTarget.id) {
        resetForm();
      }
      setDeleteTarget(null);
      await loadData();
    } catch (err: any) {
      toast(err?.response?.data?.message || 'Failed to delete invoice', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const sortedHubOptions = useMemo(() => {
    const matching = hubs.filter((h) => normalizeInvoiceStateCode(h.state) === formData.stateCode);
    const others = hubs.filter((h) => normalizeInvoiceStateCode(h.state) !== formData.stateCode);
    return { matching, others };
  }, [hubs, formData.stateCode]);

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (stateFilter !== 'ALL' && inv.stateCode !== stateFilter) return false;
      if (monthFilter && inv.billingMonth !== monthFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${inv.invoiceNumber} ${inv.hubName} ${inv.state} ${inv.billingPeriod} ${inv.lineDescription}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [invoices, stateFilter, monthFilter, searchQuery]);

  const stateCounts = useMemo(() => {
    const counts: Record<'ALL' | TaxInvoiceStateCode, number> = { ALL: invoices.length, TG: 0, KA: 0, AP: 0 };
    invoices.forEach((i) => {
      counts[i.stateCode] = (counts[i.stateCode] || 0) + 1;
    });
    return counts;
  }, [invoices]);

  if (!isAuthorizedExecutive) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[12px] leading-[16px] uppercase tracking-wider font-medium text-muted mb-1">
            GST Billing &amp; Automated State Sequences
          </p>
          <h1 className="text-[32px] leading-[38px] sm:text-[40px] sm:leading-[44px] font-light tracking-[-0.02em] text-text">
            Tax <span className="font-normal">Invoicing</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {editingId && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => resetForm()}
              icon={<Plus className="w-4 h-4" aria-hidden="true" />}
            >
              New Invoice
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setPreviewInvoice(draftInvoiceSnapshot)}
            icon={<Eye className="w-4 h-4" aria-hidden="true" />}
          >
            Preview Sheet
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => downloadTaxInvoicePdf(draftInvoiceSnapshot)}
            icon={<Download className="w-4 h-4" aria-hidden="true" />}
          >
            Export Draft PDF
          </Button>
        </div>
      </div>

      {/* Main Tax Invoice Generator Form Card (Opaque Surface) */}
      <Card variant="form" padded className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-border-ink/25">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-accent-soft text-accent flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-[20px] leading-[28px] font-medium text-text">
                  {editingId ? `Edit Invoice ${formData.invoiceNumber}` : 'Prepare State Tax Invoice'}
                </h2>
                <Badge variant="pending" dot>
                  {INVOICE_STATE_TEMPLATES[formData.stateCode].state}
                </Badge>
                <Badge variant="active" className="tabular-nums">
                  {formData.invoiceNumber}
                </Badge>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {INVOICE_STATE_OPTIONS.map((opt) => (
              <Button
                key={opt.value}
                type="button"
                size="sm"
                variant={formData.stateCode === opt.value ? 'primary' : 'secondary'}
                onClick={() => handleStateSwitch(opt.value)}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Section 1: Period, Hub & Sequence */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <FormField label="Billing Period" required>
            <Input
              type="month"
              value={formData.billingMonth}
              onChange={(e) => handleBillingMonthChange(e.target.value)}
            />
          </FormField>

          <FormField label="Bill Date" required>
            <DatePickerField
              value={formData.billDate}
              onChange={(val) => setFormData((prev) => ({ ...prev, billDate: val }))}
              placeholder="Select bill date"
            />
          </FormField>

          <FormField label="Invoice Number" required>
            <Input
              value={formData.invoiceNumber}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, invoiceNumber: e.target.value.toUpperCase() }))
              }
              placeholder={nextNumbersByState[formData.stateCode]}
            />
          </FormField>

          <FormField label="Invoice For" required>
            <Input
              value={formData.invoiceFor}
              onChange={(e) => {
                const val = e.target.value;
                setFormData((prev) => ({
                  ...prev,
                  invoiceFor: val,
                  lineDescription: lineDescTouched
                    ? prev.lineDescription
                    : buildDefaultLineDescription(prev.billingMonth, prev.hubName || 'Hub_Name', val),
                }));
              }}
              placeholder="OSH"
            />
          </FormField>
        </div>

        {/* Hub Selection & Line Description */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <FormField label="Select Hub">
            <Select
              value={formData.hubId || (formData.hubName ? 'CUSTOM' : '')}
              onChange={(e) => handleHubChange(e.target.value)}
            >
              <option value="">-- Choose Hub or Enter Custom Below --</option>
              {sortedHubOptions.matching.length > 0 && (
                <optgroup label={`${INVOICE_STATE_TEMPLATES[formData.stateCode].state} Hubs`}>
                  {sortedHubOptions.matching.map((h) => (
                    <option key={h.id} value={String(h.id)}>
                      {h.erpName || h.name} ({h.hubModel || 'HUB'}) — ₹{Number(h.monthlyRent || 0).toLocaleString('en-IN')}
                    </option>
                  ))}
                </optgroup>
              )}
              {sortedHubOptions.others.length > 0 && (
                <optgroup label="Other State Hubs">
                  {sortedHubOptions.others.map((h) => (
                    <option key={h.id} value={String(h.id)}>
                      {h.erpName || h.name} ({h.state})
                    </option>
                  ))}
                </optgroup>
              )}
              <option value="CUSTOM">Custom / Unlisted Hub Name</option>
            </Select>
          </FormField>

          <FormField label="Hub ERP Name" required>
            <Input
              value={formData.hubName}
              onChange={(e) => {
                const val = e.target.value;
                setFormData((prev) => ({
                  ...prev,
                  hubName: val,
                  lineDescription: lineDescTouched
                    ? prev.lineDescription
                    : buildDefaultLineDescription(prev.billingMonth, val || 'Hub_Name', prev.invoiceFor),
                }));
              }}
              placeholder="e.g. KondapalliHub_KPL or AmeenpurLDP_PTC_HYD"
            />
          </FormField>

          <FormField label="Billing Line Description" required>
            <Input
              value={formData.lineDescription}
              onChange={(e) => {
                setLineDescTouched(true);
                setFormData((prev) => ({ ...prev, lineDescription: e.target.value }));
              }}
              placeholder="e.g. OSH Billing_Dec_26_KondapalliHub_KPL"
            />
          </FormField>
        </div>

        {/* Notes & Collapsible State GST/Address Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-end">
          <FormField label="Notes" className="lg:col-span-2">
            <Input
              value={formData.notes}
              onChange={(e) => setFormData((prev) => ({ ...prev, notes: e.target.value }))}
              placeholder="Warehouse maintenance charges"
            />
          </FormField>
          <Button
            type="button"
            variant="secondary"
            className="h-12 w-full"
            onClick={() => setShowAddressFields((v) => !v)}
            icon={
              showAddressFields ? (
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )
            }
          >
            {showAddressFields ? 'Hide billing details' : 'Show billing details'}
          </Button>
        </div>

        {showAddressFields && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 p-4 rounded-lg bg-surface-sunken border border-border-ink/80">
            {previousInvoice && (
              <div className="lg:col-span-2 flex flex-wrap items-center gap-3">
                <Button type="button" size="sm" variant="secondary" onClick={() => {
                  const src = previousInvoice;
                  setFormData(prev => ({
                    ...prev,
                    billedToName: src.billedToName, billedToAddress: src.billedToAddress,
                    billedToState: src.billedToState, billedToPincode: src.billedToPincode,
                    billedToGstin: src.billedToGstin, vendorName: src.vendorName,
                    vendorAddress: src.vendorAddress, vendorState: src.vendorState,
                    vendorPincode: src.vendorPincode, vendorGstin: src.vendorGstin,
                    panNumber: src.panNumber, bankName: src.bankName,
                    bankAccount: src.bankAccount, ifscCode: src.ifscCode,
                  }));
                }}>
                  Copy details from {previousInvoice.invoiceNumber}
                </Button>
                <span className="text-xs text-muted">Replaces the billing and bank details below.</span>
              </div>
            )}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-medium text-text flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-accent" aria-hidden="true" />
                  Billed To
                </h3>
                <Badge variant="closed">{formData.billedToGstin}</Badge>
              </div>
              <FormField label="Billed To Name">
                <Input
                  value={formData.billedToName}
                  onChange={(e) => setFormData((p) => ({ ...p, billedToName: e.target.value }))}
                />
              </FormField>
              <FormField label="Billed To Address">
                <Textarea
                  rows={4}
                  value={formData.billedToAddress}
                  onChange={(e) => setFormData((p) => ({ ...p, billedToAddress: e.target.value }))}
                />
              </FormField>
              <div className="grid grid-cols-3 gap-3">
                <FormField label="State">
                  <Input
                    value={formData.billedToState}
                    onChange={(e) => setFormData((p) => ({ ...p, billedToState: e.target.value }))}
                  />
                </FormField>
                <FormField label="PIN Code">
                  <Input
                    value={formData.billedToPincode}
                    onChange={(e) => setFormData((p) => ({ ...p, billedToPincode: e.target.value }))}
                  />
                </FormField>
                <FormField label="GSTIN">
                  <Input
                    value={formData.billedToGstin}
                    onChange={(e) => setFormData((p) => ({ ...p, billedToGstin: e.target.value }))}
                  />
                </FormField>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[14px] font-medium text-text flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-accent" aria-hidden="true" />
                  Vendor Details
                </h3>
                <Badge variant="active">{formData.vendorGstin}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Vendor Name">
                  <Input
                    value={formData.vendorName}
                    onChange={(e) => setFormData((p) => ({ ...p, vendorName: e.target.value }))}
                  />
                </FormField>
                <FormField label="HSN Code">
                  <Input
                    value={formData.hsnCode}
                    onChange={(e) => setFormData((p) => ({ ...p, hsnCode: e.target.value }))}
                  />
                </FormField>
              </div>
              <FormField label="Vendor Address">
                <Textarea
                  rows={4}
                  value={formData.vendorAddress}
                  onChange={(e) => setFormData((p) => ({ ...p, vendorAddress: e.target.value }))}
                />
              </FormField>
              <div className="grid grid-cols-3 gap-3">
                <FormField label="Vendor State">
                  <Input
                    value={formData.vendorState}
                    onChange={(e) => setFormData((p) => ({ ...p, vendorState: e.target.value }))}
                  />
                </FormField>
                <FormField label="Vendor PIN">
                  <Input
                    value={formData.vendorPincode}
                    onChange={(e) => setFormData((p) => ({ ...p, vendorPincode: e.target.value }))}
                  />
                </FormField>
                <FormField label="Vendor GSTIN">
                  <Input
                    value={formData.vendorGstin}
                    onChange={(e) => setFormData((p) => ({ ...p, vendorGstin: e.target.value }))}
                  />
                </FormField>
              </div>
            </div>
            <div className="lg:col-span-2 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {([
                ['panNumber', 'PAN', 30], ['bankName', 'Bank name', 120],
                ['bankAccount', 'Account number', 60], ['ifscCode', 'IFSC', 30],
              ] as const).map(([field, label, maxLength]) => (
                <FormField key={field} label={label} htmlFor={field}>
                  <Input id={field} autoComplete="off" maxLength={maxLength} value={formData[field]}
                    onChange={e => setFormData(p => ({ ...p, [field]: e.target.value }))} />
                </FormField>
              ))}
            </div>
          </div>
        )}

        {/* Section 2: Tax Calculation Matrix */}
        <div className="pt-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[16px] leading-[24px] font-medium text-text">
                Tax Calculation &amp; GST Totals
              </h3>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={handleRecalculateAuto}
              icon={<RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Auto-Calculate GST
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <FormField label="Total Amount Before Tax" required>
              <Input
                type="number"
                step="0.01"
                value={formData.amountBeforeTax}
                onChange={(e) => handleTaxInputChange('amountBeforeTax', e.target.value)}
                placeholder="e.g. 108924"
              />
            </FormField>
            <FormField label="CGST %">
              <Input
                type="number"
                step="0.01"
                value={formData.cgstPercent}
                onChange={(e) => handleTaxInputChange('cgstPercent', e.target.value)}
              />
            </FormField>
            <FormField label="SGST %">
              <Input
                type="number"
                step="0.01"
                value={formData.sgstPercent}
                onChange={(e) => handleTaxInputChange('sgstPercent', e.target.value)}
              />
            </FormField>
            <FormField label="IGST %">
              <Input
                type="number"
                step="0.01"
                value={formData.igstPercent}
                onChange={(e) => handleTaxInputChange('igstPercent', e.target.value)}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4 rounded-lg bg-surface-sunken border border-border-ink/80">
            <FormField label="CGST Amount">
              <Input
                type="number"
                step="0.01"
                value={formData.cgstAmount}
                onChange={(e) => handleManualTaxAmountChange('cgstAmount', e.target.value)}
              />
            </FormField>
            <FormField label="SGST Amount">
              <Input
                type="number"
                step="0.01"
                value={formData.sgstAmount}
                onChange={(e) => handleManualTaxAmountChange('sgstAmount', e.target.value)}
              />
            </FormField>
            <FormField label="IGST Amount">
              <Input
                type="number"
                step="0.01"
                value={formData.igstAmount}
                onChange={(e) => handleManualTaxAmountChange('igstAmount', e.target.value)}
              />
            </FormField>
            <FormField label="Total GST Amount">
              <Input
                type="number"
                step="0.01"
                value={formData.totalGstAmount}
                onChange={(e) => handleManualTaxAmountChange('totalGstAmount', e.target.value)}
              />
            </FormField>
            <FormField label="Total Amount After Tax">
              <Input
                type="number"
                step="0.01"
                value={formData.totalAmountAfterTax}
                onChange={(e) => handleManualTaxAmountChange('totalAmountAfterTax', e.target.value)}
              />
            </FormField>
            <FormField label="Grand Total Rounded">
              <Input
                type="number"
                step="0.01"
                value={formData.grandTotalRounded}
                onChange={(e) => handleManualTaxAmountChange('grandTotalRounded', e.target.value)}
              />
            </FormField>
          </div>
        </div>

        {/* Form Actions Row */}
        {canEdit && (
          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-border/70">
            {editingId && (
              <Button variant="secondary" onClick={() => resetForm()}>
                Cancel Edit
              </Button>
            )}
            <Button
              variant="primary"
              onClick={() => handleSaveAndExportInvoice()}
              loading={saving}
              icon={<Download className="w-4 h-4" aria-hidden="true" />}
            >
              {editingId ? 'Save & Download PDF' : 'Save & Export PDF'}
            </Button>
          </div>
        )}
      </Card>

      {/* Saved Tax Invoices Ledger */}
      <Card variant="cream" padded className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-[20px] leading-[28px] font-medium text-text">
              Generated Tax Invoices
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-64">
              <Search
                className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <Input
                placeholder="Search invoice no, hub, state..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
                pill
              />
            </div>
            <div className="w-full sm:w-44">
              <Input
                type="month"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                aria-label="Filter by billing month"
              />
            </div>
            {monthFilter && (
              <Button size="sm" variant="secondary" onClick={() => setMonthFilter('')}>
                Clear Month
              </Button>
            )}
          </div>
        </div>

        <FilterChipGroup<'ALL' | TaxInvoiceStateCode>
          value={stateFilter}
          onChange={setStateFilter}
          glass={false}
          options={[
            { value: 'ALL', label: 'All States', count: stateCounts.ALL },
            { value: 'TG', label: 'Telangana', count: stateCounts.TG },
            { value: 'KA', label: 'Karnataka', count: stateCounts.KA },
            { value: 'AP', label: 'Andhra Pradesh', count: stateCounts.AP },
          ]}
        />

        {loading ? (
          <div className="py-12 text-center text-[14px] text-muted">
            Loading tax invoices...
          </div>
        ) : filteredInvoices.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <p className="text-[15px] font-medium text-text">No tax invoices found</p>
            <p className="text-[13px] text-muted">
              Select a state and billing month above to generate and save your first GST vendor invoice.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice No.</TableHead>
                <TableHead>Billing Period</TableHead>
                <TableHead>Hub &amp; State</TableHead>
                <TableHead numeric>Before Tax</TableHead>
                <TableHead numeric>CGST / SGST / IGST</TableHead>
                <TableHead numeric>Total GST</TableHead>
                <TableHead numeric>Grand Total</TableHead>
                <TableHead numeric>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredInvoices.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-semibold text-text tabular-nums">{inv.invoiceNumber}</span>
                      <span className="text-[12px] text-muted">
                        Bill: {formatDisplayBillDate(inv.billDate)}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="text-[13px] text-text tabular-nums">{inv.billingPeriod}</span>
                      <span className="text-[12px] text-muted">{inv.invoiceFor} • HSN {inv.hsnCode}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <span className="font-medium text-text">{inv.hubName}</span>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="pending">{inv.state}</Badge>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell numeric className="font-medium">
                    {formatInrInvoice(inv.amountBeforeTax)}
                  </TableCell>
                  <TableCell numeric className="text-[12px] text-muted">
                    <div>CGST {inv.cgstPercent}%: {formatInrInvoice(inv.cgstAmount, true)}</div>
                    <div>SGST {inv.sgstPercent}%: {formatInrInvoice(inv.sgstAmount, true)}</div>
                    {inv.igstAmount > 0 && (
                      <div>IGST {inv.igstPercent}%: {formatInrInvoice(inv.igstAmount, true)}</div>
                    )}
                  </TableCell>
                  <TableCell numeric className="font-medium text-accent">
                    {formatInrInvoice(inv.totalGstAmount, true)}
                  </TableCell>
                  <TableCell numeric className="font-semibold text-text">
                    {formatInrInvoice(inv.grandTotalRounded)}
                  </TableCell>
                  <TableCell numeric>
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setPreviewInvoice(inv)}
                        title="Preview Invoice Sheet"
                        aria-label={`Preview ${inv.invoiceNumber}`}
                        icon={<Eye className="w-4 h-4" aria-hidden="true" />}
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => downloadTaxInvoicePdf(inv)}
                        title="Download PDF"
                        aria-label={`Download PDF ${inv.invoiceNumber}`}
                        icon={<Download className="w-4 h-4" aria-hidden="true" />}
                      />
                      {canEdit && (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleLoadIntoEditor(inv)}
                            title="Edit Invoice"
                            aria-label={`Edit ${inv.invoiceNumber}`}
                            icon={<Pencil className="w-4 h-4" aria-hidden="true" />}
                          />
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => setDeleteTarget(inv)}
                            title="Delete Invoice"
                            aria-label={`Delete ${inv.invoiceNumber}`}
                            icon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
                          />
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Docked Action Bar */}
      <DockBar
        label={`${INVOICE_STATE_TEMPLATES[formData.stateCode].state} Draft`}
        summary={`${formData.invoiceNumber} • ${formData.hubName || 'Select Hub'} • ${formatInrInvoice(formData.grandTotalRounded)}`}
        secondaryLabel={`Period: ${formData.billingPeriod}`}
        secondaryAction={{
          label: 'Preview Sheet',
          onClick: () => setPreviewInvoice(draftInvoiceSnapshot),
        }}
        primaryAction={{
          label: canEdit ? 'Save & Download PDF' : 'Download PDF',
          onClick: () => (canEdit ? handleSaveAndExportInvoice() : downloadTaxInvoicePdf(draftInvoiceSnapshot)),
          loading: saving,
          icon: <Download className="w-4 h-4" aria-hidden="true" />,
        }}
      />

      {/* Structured Invoice Sheet Preview Modal */}
      <Modal
        isOpen={Boolean(previewInvoice)}
        onClose={() => setPreviewInvoice(null)}
        title={previewInvoice ? `Tax Invoice Preview — ${previewInvoice.invoiceNumber}` : 'Tax Invoice Preview'}
        description="Structured layout verified against reference TG / KA / AP vendor tax invoices"
        maxWidth="3xl"
      >
        {previewInvoice && (
          <div className="space-y-5">
            <div className="overflow-x-auto rounded-lg border border-border-ink bg-surface-raised">
              <table className="w-full min-w-[640px] border-collapse text-[12px] leading-[17px] text-text font-['Carlito',Calibri,sans-serif]">
                <colgroup>
                  <col className="w-[15.7%]" />
                  <col className="w-[24.2%]" />
                  <col className="w-[19.0%]" />
                  <col className="w-[7.4%]" />
                  <col className="w-[15.7%]" />
                  <col className="w-[18.0%]" />
                </colgroup>
                <tbody>
                  <tr>
                    <td
                      colSpan={6}
                      className="bg-badge text-badge-contrast text-center py-2.5 px-3 font-semibold text-[15px] leading-[20px] border-b border-border-ink"
                    >
                      <div>Vendor name - {previewInvoice.vendorName}</div>
                      <div>TAX Invoice</div>
                    </td>
                  </tr>
                  <tr className="border-b border-border-ink">
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink text-center font-medium">Invoice No:</td>
                    <td className="p-1.5 text-center font-semibold tabular-nums">{previewInvoice.invoiceNumber}</td>
                  </tr>
                  <tr className="border-b border-border-ink">
                    <td className="p-1.5 border-r border-border-ink font-medium">Billing Period:</td>
                    <td className="p-1.5 border-r border-border-ink tabular-nums">{previewInvoice.billingPeriod}</td>
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink text-center font-medium">Bill Date:</td>
                    <td className="p-1.5 text-center tabular-nums">{formatDisplayBillDate(previewInvoice.billDate)}</td>
                  </tr>
                  <tr className="border-b border-border-ink">
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink text-center font-medium">Invoice For</td>
                    <td className="p-1.5 text-center font-medium">{previewInvoice.invoiceFor}</td>
                  </tr>
                  <tr className="border-b border-border-ink">
                    <td className="p-2 border-r border-border-ink font-medium">Billed To:</td>
                    <td className="p-2 border-r border-border-ink font-semibold">{previewInvoice.billedToName}</td>
                    <td className="p-2 border-r border-border-ink" />
                    <td className="p-2 border-r border-border-ink" />
                    <td className="p-2 border-r border-border-ink" />
                    <td className="p-2" />
                  </tr>
                  <tr className="border-b border-border-ink align-top">
                    <td colSpan={2} className="p-2 border-r border-border-ink font-semibold whitespace-pre-line">
                      Address:{'\n'}{previewInvoice.billedToAddress}
                    </td>
                    <td className="p-2 border-r border-border-ink" />
                    <td className="p-2 border-r border-border-ink" />
                    <td colSpan={2} className="p-2 font-semibold whitespace-pre-line">
                      Vendor Address:{'\n'}{previewInvoice.vendorAddress}
                    </td>
                  </tr>
                  <tr className="border-b border-border-ink">
                    <td colSpan={2} className="p-1.5 border-r border-border-ink font-semibold">State: {previewInvoice.billedToState}</td>
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink" />
                    <td colSpan={2} className="p-1.5 font-semibold">{previewInvoice.vendorState}</td>
                  </tr>
                  <tr className="border-b border-border-ink">
                    <td colSpan={2} className="p-1.5 border-r border-border-ink font-semibold">PIN Code: {previewInvoice.billedToPincode}</td>
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink" />
                    <td colSpan={2} className="p-1.5 font-semibold">{previewInvoice.vendorPincode}</td>
                  </tr>
                  <tr className="border-b border-border-ink">
                    <td colSpan={2} className="p-1.5 border-r border-border-ink font-semibold">GSTIN: {previewInvoice.billedToGstin}</td>
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink" />
                    <td colSpan={2} className="p-1.5 font-semibold">GST: {previewInvoice.vendorGstin}</td>
                  </tr>
                  <tr className="border-b border-border-ink">
                    <td colSpan={2} className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink" />
                    <td colSpan={2} className="p-1.5 font-semibold">HSN: {previewInvoice.hsnCode}</td>
                  </tr>
                  <tr className="border-b border-border-ink align-top">
                    <td colSpan={2} className="p-2 border-r border-border-ink font-semibold">
                      {previewInvoice.lineDescription}
                    </td>
                    <td className="p-2 border-r border-border-ink" />
                    <td className="p-2 border-r border-border-ink" />
                    <td colSpan={2} className="p-2">
                      Notes: {previewInvoice.notes || 'Warehouse maintenance charges'}
                    </td>
                  </tr>
                  <tr className="border-b border-border-ink">
                    <td colSpan={2} className="p-1.5 border-r border-border-ink font-semibold">Total Amount Before Tax:</td>
                    <td className="p-1.5 border-r border-border-ink" />
                    <td colSpan={3} className="p-1.5 text-right font-semibold tabular-nums whitespace-nowrap">
                      {formatInrInvoice(previewInvoice.amountBeforeTax)}
                    </td>
                  </tr>
                  <tr className="border-b border-border-ink">
                    <td className="p-1.5 border-r border-border-ink">Add: CGST</td>
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink text-center tabular-nums">{previewInvoice.cgstPercent}%</td>
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink bg-badge" />
                    <td className="p-1.5 text-right tabular-nums whitespace-nowrap">{formatInrInvoice(previewInvoice.cgstAmount, true)}</td>
                  </tr>
                  <tr className="border-b border-border-ink">
                    <td className="p-1.5 border-r border-border-ink">Add: SGST</td>
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink text-center tabular-nums">{previewInvoice.sgstPercent}%</td>
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink bg-badge" />
                    <td className="p-1.5 text-right tabular-nums whitespace-nowrap">{formatInrInvoice(previewInvoice.sgstAmount, true)}</td>
                  </tr>
                  <tr className="border-b border-border-ink">
                    <td className="p-1.5 border-r border-border-ink">Add: IGST</td>
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink text-center tabular-nums">
                      {previewInvoice.igstPercent > 0 ? `${previewInvoice.igstPercent}%` : ''}
                    </td>
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink bg-badge" />
                    <td className="p-1.5 text-right tabular-nums whitespace-nowrap">
                      {previewInvoice.igstAmount > 0 ? formatInrInvoice(previewInvoice.igstAmount, true) : '0.00'}
                    </td>
                  </tr>
                  <tr className="border-b border-border-ink">
                    <td className="p-1.5 border-r border-border-ink">Total GST Amount</td>
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink bg-badge" />
                    <td className="p-1.5 text-right tabular-nums whitespace-nowrap">{formatInrInvoice(previewInvoice.totalGstAmount, true)}</td>
                  </tr>
                  <tr className="border-b border-border-ink">
                    <td colSpan={2} className="p-1.5 border-r border-border-ink font-semibold">Total Amount After Tax</td>
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink" />
                    <td className="p-1.5 border-r border-border-ink bg-badge" />
                    <td className="p-1.5 text-right font-semibold tabular-nums whitespace-nowrap">
                      {formatInrInvoice(previewInvoice.totalAmountAfterTax)}
                    </td>
                  </tr>
                  <tr className="border-b border-border-ink bg-surface-sunken font-semibold">
                    <td colSpan={2} className="p-2 border-r border-border-ink">Grand Total Rounded</td>
                    <td className="p-2 border-r border-border-ink" />
                    <td colSpan={3} className="p-2 text-right tabular-nums whitespace-nowrap">
                      {formatInrInvoice(previewInvoice.grandTotalRounded)}
                    </td>
                  </tr>
                  <tr className="border-b border-border-ink">
                    <td className="p-1.5 border-r border-border-ink bg-surface-sunken">PAN Number</td>
                    <td colSpan={3} className="p-1.5 border-r border-border-ink bg-surface-sunken text-center font-semibold tabular-nums">
                      {previewInvoice.panNumber}
                    </td>
                    <td colSpan={2} rowSpan={3} className="p-1.5 bg-surface-raised" />
                  </tr>
                  <tr className="border-b border-border-ink">
                    <td className="p-1.5 border-r border-border-ink bg-surface-sunken">Bank Name</td>
                    <td colSpan={3} className="p-1.5 border-r border-border-ink bg-surface-sunken text-center font-semibold">
                      {previewInvoice.bankName}
                    </td>
                  </tr>
                  <tr className="border-b border-border-ink">
                    <td className="p-1.5 border-r border-border-ink bg-surface-sunken">Bank Account</td>
                    <td colSpan={3} className="p-1.5 border-r border-border-ink bg-surface-sunken text-center font-semibold tabular-nums">
                      {previewInvoice.bankAccount}
                    </td>
                  </tr>
                  <tr>
                    <td className="p-1.5 border-r border-border-ink bg-surface-sunken">IFSC Code</td>
                    <td colSpan={3} className="p-1.5 border-r border-border-ink bg-surface-sunken text-center font-semibold tabular-nums">
                      {previewInvoice.ifscCode}
                    </td>
                    <td colSpan={2} className="p-1.5 bg-surface-sunken text-center font-medium">
                      Vendor Digital Signature
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2.5">
              <Button variant="secondary" onClick={() => setPreviewInvoice(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                onClick={() => downloadTaxInvoicePdf(previewInvoice)}
                icon={<Download className="w-4 h-4" aria-hidden="true" />}
              >
                Download PDF
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Tax Invoice?"
        description={
          deleteTarget
            ? `Permanently delete invoice ${deleteTarget.invoiceNumber} (${deleteTarget.hubName})? This cannot be undone.`
            : ''
        }
        variant="destructive"
        confirmLabel="Delete Invoice"
        loading={deleting}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
};

export default Invoice;
