import type { TaxInvoice, TaxInvoiceStateCode } from '../types';

export interface StateInvoiceTemplate {
  stateCode: TaxInvoiceStateCode;
  state: 'Karnataka' | 'Andhra Pradesh' | 'Telangana';
  prefix: string;
  sampleReference: string;
  baselineSeq: number;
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
  defaultInvoiceFor: string;
  defaultHsnCode: string;
  defaultNotes: string;
  panNumber: string;
  bankName: string;
  bankAccount: string;
  ifscCode: string;
}

export const COMMON_VENDOR_BANK = {
  vendorName: 'RGS Enterprises',
  billedToName: 'Flipkart India Private Limited',
  hsnCode: '998599',
  panNumber: 'FLAPS7309C',
  bankName: 'CANARA BANK',
  bankAccount: '120042240312',
  ifscCode: 'CNRB0008642',
};

export const INVOICE_STATE_TEMPLATES: Record<TaxInvoiceStateCode, StateInvoiceTemplate> = {
  TG: {
    stateCode: 'TG',
    state: 'Telangana',
    prefix: 'RGSTG',
    sampleReference: 'RGSTG0046',
    baselineSeq: 46,
    billedToName: 'Flipkart India Private Limited',
    billedToAddress:
      'Building No,/Flat No: Survey No 696\nRoad/Street: Gundlapochampalli Village\nCity/Town Village: Medchal Mandal\nDistrict: Medchal Malkajgiri',
    billedToState: 'Telangana',
    billedToPincode: '501401',
    billedToGstin: '36AABCF8078M1Z2',
    vendorName: 'RGS Enterprises',
    vendorAddress:
      'Floor No.: Ground Floor\nBuilding No./FlatNo.: H No- 350\nName Of Premises/Building: Ramachandrapuram\nRoad/Street: LIG Colony Road\nCity/Town/Village: Hyderabad\nDistrict: Sangareddy\nState: Telangana.',
    vendorState: 'Telangana',
    vendorPincode: '502032',
    vendorGstin: '36FLAPS7309C1Z4',
    defaultInvoiceFor: 'OSH',
    defaultHsnCode: '998599',
    defaultNotes: 'Warehouse maintenance charges.',
    panNumber: 'FLAPS7309C',
    bankName: 'CANARA BANK',
    bankAccount: '120042240312',
    ifscCode: 'CNRB0008642',
  },
  KA: {
    stateCode: 'KA',
    state: 'Karnataka',
    prefix: 'RGSKA',
    sampleReference: 'RGSKA0013',
    baselineSeq: 13,
    billedToName: 'Flipkart India Private Limited',
    billedToAddress:
      'Building No./Flat No.: ALYSSA, BEGONIA AND CLOVER\nName Of Premises/Building: EMBASSY TECH VILLAGE OUTER RING ROAD\nRoad/Street: DEVARABEESANAHALLI VILLAGE VARTHUR HOBLI\nCity/Town/Village: BENGALURU\nDistrict: Bengaluru Rural\nState: Karnataka',
    billedToState: 'KARNATAKA',
    billedToPincode: '560103',
    billedToGstin: '29AABCF8078M1ZX',
    vendorName: 'RGS Enterprises',
    vendorAddress:
      'Building No./Flat No.: No.13\nName Of Premises/Building: Malleswara Nilaya.\nRoad/Street: Nimbekaipura Road\nLocality/Sub Locality: Anjanadri RR residency layout, Huskur Village\nCity/Town/Village: Bengaluru\nDistrict: Bengaluru Urban\nState: Karnataka\nPIN Code: 560049',
    vendorState: 'Karnataka',
    vendorPincode: '560049',
    vendorGstin: '29FLAPS7309C1ZZ',
    defaultInvoiceFor: 'OSH',
    defaultHsnCode: '998599',
    defaultNotes: 'Hub Maintenance Charges for the month',
    panNumber: 'FLAPS7309C',
    bankName: 'CANARA BANK',
    bankAccount: '120042240312',
    ifscCode: 'CNRB0008642',
  },
  AP: {
    stateCode: 'AP',
    state: 'Andhra Pradesh',
    prefix: 'RGSAP',
    sampleReference: 'RGSAP0048',
    baselineSeq: 48,
    billedToName: 'Flipkart India Private Limited',
    billedToAddress:
      'Building No./Flat No.: Survey No- 62/2b 62/3b-1 73/1\nRoad/Street: Vedurupavuluru\nCity/Town/Village: Ganavaram Mandal, Vijaywada\nDistrict: Krishna\nState: Andhra Pradesh',
    billedToState: 'Andhra Pradesh',
    billedToPincode: '521107',
    billedToGstin: '37AABCF8078M1Z0',
    vendorName: 'RGS Enterprises',
    vendorAddress:
      'House No.: 1-33-177\nArea: Sai mandir Bypass Area - KPL\nRoad: Saimandir Bypass Road\nRevenue Ward: 1-33\nVTC: Kondapalle\nP.O.: Kandapalli\nDistrict: N. T. R.\nState: Andhra Pradesh',
    vendorState: 'Andhra Pradesh',
    vendorPincode: '521228',
    vendorGstin: '37FLAPS7309C1Z2',
    defaultInvoiceFor: 'OSH',
    defaultHsnCode: '998599',
    defaultNotes: 'Warehouse maintenance charges',
    panNumber: 'FLAPS7309C',
    bankName: 'CANARA BANK',
    bankAccount: '120042240312',
    ifscCode: 'CNRB0008642',
  },
};

export const INVOICE_STATE_OPTIONS: Array<{ value: TaxInvoiceStateCode; label: string; prefix: string }> = [
  { value: 'TG', label: 'Telangana (RGSTG)', prefix: 'RGSTG' },
  { value: 'KA', label: 'Karnataka (RGSKA)', prefix: 'RGSKA' },
  { value: 'AP', label: 'Andhra Pradesh (RGSAP)', prefix: 'RGSAP' },
];

export function normalizeInvoiceStateCode(rawState?: string): TaxInvoiceStateCode {
  const s = (rawState || '').trim().toLowerCase();
  if (s === 'ka' || s === 'rgska' || s.includes('karnataka')) return 'KA';
  if (s === 'ap' || s === 'rgsap' || s.includes('andhra')) return 'AP';
  return 'TG';
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Formats YYYY-MM (e.g. "2026-11") into "01-11-2026 to 30-11-2026".
 */
export function formatBillingPeriod(billingMonth: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec((billingMonth || '').trim());
  if (!m) return billingMonth || '';
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (month < 1 || month > 12) return billingMonth;
  const lastDay = new Date(year, month, 0).getDate();
  const mm = String(month).padStart(2, '0');
  const ddEnd = String(lastDay).padStart(2, '0');
  return `01-${mm}-${year} to ${ddEnd}-${mm}-${year}`;
}

/**
 * Returns the 1st of the following month as YYYY-MM-DD (matching reference invoices, e.g. Nov 2026 -> 2026-12-01).
 */
export function defaultBillDateIso(billingMonth: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec((billingMonth || '').trim());
  if (!m) return new Date().toISOString().slice(0, 10);
  const year = Number(m[1]);
  const month = Number(m[2]); // 1..12 -> JS Date month is 0-indexed so passing `month` gives next month!
  const nextMonthDate = new Date(year, month, 1);
  const y = nextMonthDate.getFullYear();
  const mm = String(nextMonthDate.getMonth() + 1).padStart(2, '0');
  return `${y}-${mm}-01`;
}

/**
 * Formats YYYY-MM-DD (e.g. "2026-12-01") into "01-Dec-2026".
 */
export function formatDisplayBillDate(isoDate?: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((isoDate || '').trim());
  if (!m) return isoDate || '';
  const year = m[1];
  const monthIdx = Number(m[2]) - 1;
  const day = m[3];
  const mon = SHORT_MONTHS[monthIdx] || m[2];
  return `${day}-${mon}-${year}`;
}

/**
 * Builds standard RGS billing line item description like "OSH Billing_Dec_26_Kodapalli_HUB".
 */
export function buildDefaultLineDescription(
  billingMonth: string,
  hubName: string,
  invoiceFor = 'OSH'
): string {
  const m = /^(\d{4})-(\d{2})$/.exec((billingMonth || '').trim());
  let monTag = 'Month';
  let yrTag = new Date().getFullYear().toString().slice(-2);
  if (m) {
    // Reference invoices bill Nov period in Dec_26; use bill month (next month) for "Billing_Dec_26"
    const year = Number(m[1]);
    const month = Number(m[2]);
    const nextDate = new Date(year, month, 1);
    monTag = SHORT_MONTHS[nextDate.getMonth()] || 'Jan';
    yrTag = String(nextDate.getFullYear()).slice(-2);
  }
  const cleanHub = (hubName || 'Hub_Name').trim();
  const prefix = (invoiceFor || 'OSH').trim();
  return `${prefix} Billing_${monTag}_${yrTag}_${cleanHub}`;
}

/**
 * Formats a number using Indian grouping with "INR " prefix, matching reference invoices.
 */
export function formatInrInvoice(amount: number | string | null | undefined, forceTwoDecimals = false): string {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return 'INR 0.00';
  const hasFraction = Math.abs(num - Math.round(num)) > 0.004;
  const formatted = num.toLocaleString('en-IN', {
    minimumFractionDigits: forceTwoDecimals || hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return `INR ${formatted}`;
}

export function normalizeTaxInvoice(raw: any): TaxInvoice {
  const stateCode = normalizeInvoiceStateCode(raw.stateCode || raw.state);
  const tpl = INVOICE_STATE_TEMPLATES[stateCode];
  return {
    id: Number(raw.id || 0),
    hubId: raw.hubId !== undefined && raw.hubId !== null ? Number(raw.hubId) : null,
    hubName: raw.hubName || '',
    state: raw.state || tpl.state,
    stateCode,
    invoicePrefix: raw.invoicePrefix || tpl.prefix,
    sequenceNumber: Number(raw.sequenceNumber || 0),
    invoiceNumber: raw.invoiceNumber || '',
    billingMonth: raw.billingMonth || '',
    billingPeriod: raw.billingPeriod || formatBillingPeriod(raw.billingMonth || ''),
    billDate: raw.billDate || '',
    invoiceFor: raw.invoiceFor || 'OSH',
    lineDescription: raw.lineDescription || '',
    notes: raw.notes || '',
    hsnCode: raw.hsnCode || tpl.defaultHsnCode,
    billedToName: raw.billedToName || tpl.billedToName,
    billedToAddress: raw.billedToAddress || tpl.billedToAddress,
    billedToState: raw.billedToState || tpl.billedToState,
    billedToPincode: raw.billedToPincode || tpl.billedToPincode,
    billedToGstin: raw.billedToGstin || tpl.billedToGstin,
    vendorName: raw.vendorName || tpl.vendorName,
    vendorAddress: raw.vendorAddress || tpl.vendorAddress,
    vendorState: raw.vendorState || tpl.vendorState,
    vendorPincode: raw.vendorPincode || tpl.vendorPincode,
    vendorGstin: raw.vendorGstin || tpl.vendorGstin,
    amountBeforeTax: Number(raw.amountBeforeTax || 0),
    cgstPercent: Number(raw.cgstPercent ?? 9),
    cgstAmount: Number(raw.cgstAmount || 0),
    sgstPercent: Number(raw.sgstPercent ?? 9),
    sgstAmount: Number(raw.sgstAmount || 0),
    igstPercent: Number(raw.igstPercent ?? 0),
    igstAmount: Number(raw.igstAmount || 0),
    totalGstAmount: Number(raw.totalGstAmount || 0),
    totalAmountAfterTax: Number(raw.totalAmountAfterTax || 0),
    grandTotalRounded: Number(raw.grandTotalRounded || 0),
    panNumber: raw.panNumber || COMMON_VENDOR_BANK.panNumber,
    bankName: raw.bankName || COMMON_VENDOR_BANK.bankName,
    bankAccount: raw.bankAccount || COMMON_VENDOR_BANK.bankAccount,
    ifscCode: raw.ifscCode || COMMON_VENDOR_BANK.ifscCode,
    status: raw.status || 'GENERATED',
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}
