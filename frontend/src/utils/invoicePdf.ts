import { jsPDF } from 'jspdf';
import type { TaxInvoice } from '../types';
import { formatDisplayBillDate, formatInrInvoice } from '../config/invoiceTemplates';

const YELLOW_BG: [number, number, number] = [255, 255, 0];     // #FFFF00
const GRAY_BG: [number, number, number] = [231, 230, 230];     // #E7E6E6
const WHITE_BG: [number, number, number] = [255, 255, 255];    // #FFFFFF
const BORDER_COLOR: [number, number, number] = [20, 20, 20];
const TEXT_COLOR: [number, number, number] = [10, 10, 10];

interface CellStyle {
  fill?: [number, number, number];
  bold?: boolean;
  align?: 'left' | 'center' | 'right';
  fontSize?: number;
  vAlign?: 'top' | 'middle';
  paddingX?: number;
  paddingY?: number;
}

function drawBoxedText(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string | string[],
  style: CellStyle = {}
) {
  const {
    fill = WHITE_BG,
    bold = false,
    align = 'left',
    fontSize = 8.5,
    vAlign = 'middle',
    paddingX = 2.2,
    paddingY = 2.0,
  } = style;

  doc.setFillColor(fill[0], fill[1], fill[2]);
  doc.setDrawColor(BORDER_COLOR[0], BORDER_COLOR[1], BORDER_COLOR[2]);
  doc.setLineWidth(0.28);
  doc.rect(x, y, w, h, 'FD');

  const rawText = Array.isArray(text) ? text.join('\n') : String(text || '');
  if (!rawText) return;

  doc.setFont('helvetica', bold ? 'bold' : 'normal');
  doc.setFontSize(fontSize);
  doc.setTextColor(TEXT_COLOR[0], TEXT_COLOR[1], TEXT_COLOR[2]);

  const maxWidth = Math.max(6, w - paddingX * 2);
  const lines = doc.splitTextToSize(rawText, maxWidth) as string[];
  const lineHeight = fontSize * 0.42;

  let startY: number;
  if (vAlign === 'top') {
    startY = y + paddingY + lineHeight * 0.78;
  } else {
    const totalTextH = lines.length * lineHeight;
    startY = y + Math.max(paddingY, (h - totalTextH) / 2) + lineHeight * 0.78;
  }

  let anchorX = x + paddingX;
  if (align === 'center') anchorX = x + w / 2;
  if (align === 'right') anchorX = x + w - paddingX;

  lines.forEach((line, idx) => {
    const ly = startY + idx * lineHeight;
    if (ly <= y + h - 0.8) {
      doc.text(line, anchorX, ly, { align });
    }
  });
}

function measureTextHeight(doc: jsPDF, text: string, colWidth: number, fontSize = 8.2, minH = 7): number {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSize);
  const lines = doc.splitTextToSize(text || '', Math.max(10, colWidth - 4.4)) as string[];
  return Math.max(minH, lines.length * (fontSize * 0.42) + 4.5);
}

/**
 * Exports a Tax Invoice using the exact 6-column, 22-row structure and color fills
 * extracted from the original RGS Enterprises DOCX invoice templates.
 */
export function downloadTaxInvoicePdf(invoice: TaxInvoice) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 12;
  const tableWidth = pageWidth - margin * 2; // 186mm

  // Exact proportions from DOCX <w:tblGrid>: [1515, 2332, 1833, 710, 1515, 1744] / 9649
  const rawWeights = [1515, 2332, 1833, 710, 1515, 1744];
  const totalWeight = rawWeights.reduce((a, b) => a + b, 0);
  const colW = rawWeights.map((w) => (w / totalWeight) * tableWidth);

  const xPos = [margin];
  for (let i = 0; i < colW.length; i++) {
    xPos.push(xPos[i] + colW[i]);
  }
  const spanW = (startCol: number, span: number) =>
    colW.slice(startCol, startCol + span).reduce((a, b) => a + b, 0);

  let y = 14;
  const stdH = 6.8;

  // R00: [span 6] Yellow Title Banner
  const titleH = 11.5;
  drawBoxedText(
    doc,
    xPos[0],
    y,
    tableWidth,
    titleH,
    [`Vendor name - ${invoice.vendorName || 'RGS Enterprises'}`, 'TAX Invoice'],
    {
      fill: YELLOW_BG,
      bold: true,
      align: 'center',
      fontSize: 11.5,
    }
  );
  y += titleH;

  // R01: [0] | [1] | [2] | [3] | [4: Invoice No:] | [5: RGSAP0036]
  drawBoxedText(doc, xPos[0], y, colW[0], stdH, '');
  drawBoxedText(doc, xPos[1], y, colW[1], stdH, '');
  drawBoxedText(doc, xPos[2], y, colW[2], stdH, '');
  drawBoxedText(doc, xPos[3], y, colW[3], stdH, '');
  drawBoxedText(doc, xPos[4], y, colW[4], stdH, 'Invoice No:', { align: 'center', fontSize: 8.5 });
  drawBoxedText(doc, xPos[5], y, colW[5], stdH, invoice.invoiceNumber, { align: 'center', fontSize: 8.5 });
  y += stdH;

  // R02: [0: Billing Period:] | [1: 01-11-2026 to 30-11-2026] | [2] | [3] | [4: Bill Date:] | [5: 01-Dec-2026]
  drawBoxedText(doc, xPos[0], y, colW[0], stdH, 'Billing Period:', { fontSize: 8.5 });
  drawBoxedText(doc, xPos[1], y, colW[1], stdH, invoice.billingPeriod, { fontSize: 8.5 });
  drawBoxedText(doc, xPos[2], y, colW[2], stdH, '');
  drawBoxedText(doc, xPos[3], y, colW[3], stdH, '');
  drawBoxedText(doc, xPos[4], y, colW[4], stdH, 'Bill Date:', { align: 'center', fontSize: 8.5 });
  drawBoxedText(doc, xPos[5], y, colW[5], stdH, formatDisplayBillDate(invoice.billDate), { align: 'center', fontSize: 8.5 });
  y += stdH;

  // R03: [0] | [1] | [2] | [3] | [4: Invoice For] | [5: OSH]
  drawBoxedText(doc, xPos[0], y, colW[0], stdH, '');
  drawBoxedText(doc, xPos[1], y, colW[1], stdH, '');
  drawBoxedText(doc, xPos[2], y, colW[2], stdH, '');
  drawBoxedText(doc, xPos[3], y, colW[3], stdH, '');
  drawBoxedText(doc, xPos[4], y, colW[4], stdH, 'Invoice For', { align: 'center', fontSize: 8.5 });
  drawBoxedText(doc, xPos[5], y, colW[5], stdH, invoice.invoiceFor || 'OSH', { align: 'center', fontSize: 8.5 });
  y += stdH;

  // R04: [0: Billed To:] | [1: Flipkart India Private Limited] | [2] | [3] | [4] | [5]
  const billedToRowH = 9.5;
  drawBoxedText(doc, xPos[0], y, colW[0], billedToRowH, 'Billed To:', { fontSize: 8.5 });
  drawBoxedText(doc, xPos[1], y, colW[1], billedToRowH, invoice.billedToName || 'Flipkart India Private Limited', {
    bold: true,
    fontSize: 8.5,
  });
  drawBoxedText(doc, xPos[2], y, colW[2], billedToRowH, '');
  drawBoxedText(doc, xPos[3], y, colW[3], billedToRowH, '');
  drawBoxedText(doc, xPos[4], y, colW[4], billedToRowH, '');
  drawBoxedText(doc, xPos[5], y, colW[5], billedToRowH, '');
  y += billedToRowH;

  // R05: [0..1 (span 2): Billed To Address] | [2] | [3] | [4..5 (span 2): Vendor Address]
  const leftAddrW = spanW(0, 2);
  const rightAddrW = spanW(4, 2);
  const billedAddressText = `Address:\n${invoice.billedToAddress}`;
  const vendorAddressText = `Vendor Address:\n${invoice.vendorAddress}`;
  const addrH = Math.max(
    measureTextHeight(doc, billedAddressText, leftAddrW, 8.2, 34),
    measureTextHeight(doc, vendorAddressText, rightAddrW, 8.2, 34)
  );
  drawBoxedText(doc, xPos[0], y, leftAddrW, addrH, billedAddressText, { bold: true, fontSize: 8.0, vAlign: 'top' });
  drawBoxedText(doc, xPos[2], y, colW[2], addrH, '');
  drawBoxedText(doc, xPos[3], y, colW[3], addrH, '');
  drawBoxedText(doc, xPos[4], y, rightAddrW, addrH, vendorAddressText, { bold: true, fontSize: 8.0, vAlign: 'top' });
  y += addrH;

  // R06: [0..1: State] | [2] | [3] | [4..5: Vendor State]
  drawBoxedText(doc, xPos[0], y, leftAddrW, stdH, `State: ${invoice.billedToState}`, { bold: true, fontSize: 8.5 });
  drawBoxedText(doc, xPos[2], y, colW[2], stdH, '');
  drawBoxedText(doc, xPos[3], y, colW[3], stdH, '');
  drawBoxedText(doc, xPos[4], y, rightAddrW, stdH, invoice.vendorState, { bold: true, fontSize: 8.5 });
  y += stdH;

  // R07: [0..1: PIN Code] | [2] | [3] | [4..5: Vendor PIN]
  drawBoxedText(doc, xPos[0], y, leftAddrW, stdH, `PIN Code: ${invoice.billedToPincode}`, { bold: true, fontSize: 8.5 });
  drawBoxedText(doc, xPos[2], y, colW[2], stdH, '');
  drawBoxedText(doc, xPos[3], y, colW[3], stdH, '');
  drawBoxedText(doc, xPos[4], y, rightAddrW, stdH, invoice.vendorPincode, { bold: true, fontSize: 8.5 });
  y += stdH;

  // R08: [0..1: GSTIN] | [2] | [3] | [4..5: Vendor GSTIN]
  drawBoxedText(doc, xPos[0], y, leftAddrW, stdH, `GSTIN: ${invoice.billedToGstin}`, { bold: true, fontSize: 8.5 });
  drawBoxedText(doc, xPos[2], y, colW[2], stdH, '');
  drawBoxedText(doc, xPos[3], y, colW[3], stdH, '');
  drawBoxedText(doc, xPos[4], y, rightAddrW, stdH, `GST: ${invoice.vendorGstin}`, { bold: true, fontSize: 8.5 });
  y += stdH;

  // R09: [0..1: empty] | [2] | [3] | [4..5: HSN]
  drawBoxedText(doc, xPos[0], y, leftAddrW, stdH, '');
  drawBoxedText(doc, xPos[2], y, colW[2], stdH, '');
  drawBoxedText(doc, xPos[3], y, colW[3], stdH, '');
  drawBoxedText(doc, xPos[4], y, rightAddrW, stdH, `HSN: ${invoice.hsnCode || '998599'}`, { bold: true, fontSize: 8.5 });
  y += stdH;

  // R10: [0..1: Line Description] | [2] | [3] | [4..5: Notes]
  const notesText = invoice.notes ? `Notes: ${invoice.notes}` : 'Notes: Warehouse maintenance charges';
  const descH = Math.max(
    measureTextHeight(doc, invoice.lineDescription, leftAddrW, 8.8, 15),
    measureTextHeight(doc, notesText, rightAddrW, 8.5, 15)
  );
  drawBoxedText(doc, xPos[0], y, leftAddrW, descH, invoice.lineDescription, { bold: true, fontSize: 8.8, vAlign: 'top' });
  drawBoxedText(doc, xPos[2], y, colW[2], descH, '');
  drawBoxedText(doc, xPos[3], y, colW[3], descH, '');
  drawBoxedText(doc, xPos[4], y, rightAddrW, descH, notesText, { fontSize: 8.5, vAlign: 'top' });
  y += descH;

  // R11: [0..1: Total Amount Before Tax:] | [2: ""] | [3..5 (span 3): INR amount]
  drawBoxedText(doc, xPos[0], y, leftAddrW, stdH, 'Total Amount Before Tax:', { bold: true, fontSize: 8.5 });
  drawBoxedText(doc, xPos[2], y, colW[2], stdH, '');
  drawBoxedText(doc, xPos[3], y, spanW(3, 3), stdH, formatInrInvoice(invoice.amountBeforeTax), {
    bold: true,
    align: 'right',
    fontSize: 8.5,
  });
  y += stdH;

  // R12: Add: CGST | "" | 9% | "" | YELLOW (col 4) | INR amount (col 5)
  drawBoxedText(doc, xPos[0], y, colW[0], stdH, 'Add: CGST', { fontSize: 8.5 });
  drawBoxedText(doc, xPos[1], y, colW[1], stdH, '');
  drawBoxedText(doc, xPos[2], y, colW[2], stdH, `${invoice.cgstPercent}%`, { align: 'center', fontSize: 8.5 });
  drawBoxedText(doc, xPos[3], y, colW[3], stdH, '');
  drawBoxedText(doc, xPos[4], y, colW[4], stdH, '', { fill: YELLOW_BG });
  drawBoxedText(doc, xPos[5], y, colW[5], stdH, formatInrInvoice(invoice.cgstAmount, true), {
    align: 'right',
    fontSize: 8.5,
  });
  y += stdH;

  // R13: Add: SGST | "" | 9% | "" | YELLOW (col 4) | INR amount (col 5)
  drawBoxedText(doc, xPos[0], y, colW[0], stdH, 'Add: SGST', { fontSize: 8.5 });
  drawBoxedText(doc, xPos[1], y, colW[1], stdH, '');
  drawBoxedText(doc, xPos[2], y, colW[2], stdH, `${invoice.sgstPercent}%`, { align: 'center', fontSize: 8.5 });
  drawBoxedText(doc, xPos[3], y, colW[3], stdH, '');
  drawBoxedText(doc, xPos[4], y, colW[4], stdH, '', { fill: YELLOW_BG });
  drawBoxedText(doc, xPos[5], y, colW[5], stdH, formatInrInvoice(invoice.sgstAmount, true), {
    align: 'right',
    fontSize: 8.5,
  });
  y += stdH;

  // R14: Add: IGST | "" | "" / % | "" | YELLOW (col 4) | 0.00 / INR (col 5)
  drawBoxedText(doc, xPos[0], y, colW[0], stdH, 'Add: IGST', { fontSize: 8.5 });
  drawBoxedText(doc, xPos[1], y, colW[1], stdH, '');
  drawBoxedText(
    doc,
    xPos[2],
    y,
    colW[2],
    stdH,
    invoice.igstPercent > 0 ? `${invoice.igstPercent}%` : '',
    { align: 'center', fontSize: 8.5 }
  );
  drawBoxedText(doc, xPos[3], y, colW[3], stdH, '');
  drawBoxedText(doc, xPos[4], y, colW[4], stdH, '', { fill: YELLOW_BG });
  drawBoxedText(
    doc,
    xPos[5],
    y,
    colW[5],
    stdH,
    invoice.igstAmount > 0 ? formatInrInvoice(invoice.igstAmount, true) : '0.00',
    { align: 'right', fontSize: 8.5 }
  );
  y += stdH;

  // R15: Total GST Amount | "" | "" | "" | YELLOW (col 4) | INR amount (col 5)
  drawBoxedText(doc, xPos[0], y, colW[0], stdH, 'Total GST Amount', { fontSize: 8.5 });
  drawBoxedText(doc, xPos[1], y, colW[1], stdH, '');
  drawBoxedText(doc, xPos[2], y, colW[2], stdH, '');
  drawBoxedText(doc, xPos[3], y, colW[3], stdH, '');
  drawBoxedText(doc, xPos[4], y, colW[4], stdH, '', { fill: YELLOW_BG });
  drawBoxedText(doc, xPos[5], y, colW[5], stdH, formatInrInvoice(invoice.totalGstAmount, true), {
    align: 'right',
    fontSize: 8.5,
  });
  y += stdH;

  // R16: [0..1: Total Amount After Tax] | [2] | [3] | [4: YELLOW] | [5: INR amount]
  drawBoxedText(doc, xPos[0], y, leftAddrW, stdH, 'Total Amount After Tax', { bold: true, fontSize: 8.5 });
  drawBoxedText(doc, xPos[2], y, colW[2], stdH, '');
  drawBoxedText(doc, xPos[3], y, colW[3], stdH, '');
  drawBoxedText(doc, xPos[4], y, colW[4], stdH, '', { fill: YELLOW_BG });
  drawBoxedText(doc, xPos[5], y, colW[5], stdH, formatInrInvoice(invoice.totalAmountAfterTax), {
    bold: true,
    align: 'right',
    fontSize: 8.5,
  });
  y += stdH;

  // R17: [0..1: Grand Total Rounded (GRAY)] | [2: GRAY] | [3..5 (span 3): INR amount (GRAY)]
  const grandRowH = 7.8;
  drawBoxedText(doc, xPos[0], y, leftAddrW, grandRowH, 'Grand Total Rounded', {
    fill: GRAY_BG,
    bold: true,
    fontSize: 8.8,
  });
  drawBoxedText(doc, xPos[2], y, colW[2], grandRowH, '', { fill: GRAY_BG });
  drawBoxedText(doc, xPos[3], y, spanW(3, 3), grandRowH, formatInrInvoice(invoice.grandTotalRounded), {
    fill: GRAY_BG,
    bold: true,
    align: 'right',
    fontSize: 8.8,
  });
  y += grandRowH;

  // R18-R21: Bank Details [col 0] + [col 1..3 (span 3)] shaded GRAY_BG; Signature box [col 4..5] WHITE over R18..R20 + GRAY_BG label in R21
  const bankDetails: Array<[string, string]> = [
    ['PAN Number', invoice.panNumber || 'FLAPS7309C'],
    ['Bank Name', invoice.bankName || 'CANARA BANK'],
    ['Bank Account', invoice.bankAccount || '120042240312'],
  ];

  // Draw merged blank white signature box spanning R18-R20 in col 4..5
  drawBoxedText(doc, xPos[4], y, spanW(4, 2), stdH * 3, '', { fill: WHITE_BG });

  const bankValW = spanW(1, 3);
  bankDetails.forEach(([label, val]) => {
    drawBoxedText(doc, xPos[0], y, colW[0], stdH, label, { fill: GRAY_BG, fontSize: 8.5 });
    drawBoxedText(doc, xPos[1], y, bankValW, stdH, val, {
      fill: GRAY_BG,
      bold: true,
      align: 'center',
      fontSize: 8.5,
    });
    y += stdH;
  });

  // R21: IFSC Code | Value | Vendor Digital Signature (all shaded GRAY_BG)
  drawBoxedText(doc, xPos[0], y, colW[0], stdH, 'IFSC Code', { fill: GRAY_BG, fontSize: 8.5 });
  drawBoxedText(doc, xPos[1], y, bankValW, stdH, invoice.ifscCode || 'CNRB0008642', {
    fill: GRAY_BG,
    bold: true,
    align: 'center',
    fontSize: 8.5,
  });
  drawBoxedText(doc, xPos[4], y, spanW(4, 2), stdH, 'Vendor Digital Signature', {
    fill: GRAY_BG,
    align: 'center',
    fontSize: 8.5,
  });

  const safeHub = (invoice.hubName || 'Hub').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  const fileName = `${invoice.invoiceNumber}_${safeHub || 'Tax_Invoice'}.pdf`;
  doc.save(fileName);
}
