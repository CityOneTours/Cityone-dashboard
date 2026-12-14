import React from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { invoiceBalance } from '../lib/calc';
import { costingTotals } from '../lib/calc';
import { fmtDate, num } from '../lib/utils';
import { Badge } from '../lib/ui';

export function PrintHost() { return null; }
const money = (s, n) => `${s.currency?.symbol || 'AED'} ${num(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const color = (s) => { const h = (s.brandColor || '#EB1F27').replace('#', ''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const imageData = (url) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => { try { const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight; canvas.getContext('2d').drawImage(image, 0, 0); resolve({ data: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height }); } catch (e) { reject(e); } };
  image.onerror = reject;
  image.src = url;
});

async function customerPDF({ title, number, customer, phone, email, travelFrom, travelTo, rows, total, paid = 0, dueDate, settings, logoUrl }) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const [red, green, blue] = color(settings);
  const left = 42, right = 553;
  let y = 52;
  let logoWidth = 0;
  if (logoUrl) {
    try {
      const img = await imageData(logoUrl);
      const scale = Math.min(150 / img.width, 55 / img.height);
      const w = img.width * scale, h = img.height * scale;
      doc.addImage(img.data, 'PNG', left, y - 8, w, h);
      logoWidth = w;
    } catch (e) { /* keep company name when the image is unavailable */ }
  }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(25, 35, 55);
  doc.text(settings.contact?.company || settings.siteName || 'Cityone Tours', left + (logoWidth ? Math.min(logoWidth + 12, 165) : 0), y + 7);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(90);
  const companyX = left + (logoWidth ? Math.min(logoWidth + 12, 165) : 0);
  doc.text((settings.contact?.address || '').slice(0, 52), companyX, y + 20);
  doc.text([settings.contact?.phone, settings.contact?.email].filter(Boolean).join(' · ').slice(0, 62), companyX, y + 32);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(21); doc.setTextColor(red, green, blue); doc.text(title, right, y + 4, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(80); doc.text(number, right, y + 20, { align: 'right' });
  if (dueDate) doc.text(`Due: ${fmtDate(dueDate)}`, right, y + 34, { align: 'right' });
  y += 70; doc.setDrawColor(red, green, blue); doc.line(left, y, right, y); y += 22;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.text('CUSTOMER', left, y);
  doc.text('TRAVEL DATES', 330, y);
  y += 16; doc.setFont('helvetica', 'normal'); doc.setTextColor(35); doc.setFontSize(10);
  doc.text(String(customer || ''), left, y);
  doc.text(`${fmtDate(travelFrom)} – ${fmtDate(travelTo)}`, 330, y);
  y += 14; doc.setFontSize(8.5); doc.setTextColor(95);
  doc.text([phone, email].filter(Boolean).join(' · ').slice(0, 58), left, y);
  y += 25;
  autoTable(doc, {
    startY: y,
    head: [['Day', 'Description']],
    body: rows.map((r) => [r.day || '', r.desc || '']),
    styles: { fontSize: 9, cellPadding: 8, lineColor: [225, 231, 240], lineWidth: 0.5 },
    headStyles: { fillColor: [red, green, blue], textColor: 255 },
    columnStyles: { 0: { cellWidth: 65 } },
    margin: { left, right: 42 },
  });
  y = doc.lastAutoTable.finalY + 24;
  if (y > 735) { doc.addPage(); y = 54; }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(red, green, blue);
  doc.text(`Final package price: ${money(settings, total)}`, right, y, { align: 'right' });
  y += 32;
  if (y > 710) { doc.addPage(); y = 54; }
  if (settings.invoice?.terms) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(red, green, blue); doc.text('TERMS & CONDITIONS', left, y);
    doc.setFont('helvetica', 'normal'); doc.setTextColor(80); doc.text(doc.splitTextToSize(settings.invoice.terms, 510), left, y + 14);
  }
  doc.save(`${title === 'INVOICE' ? 'Invoice' : 'Quotation'}-${String(number).replace(/[^a-zA-Z0-9-]/g, '_')}.pdf`);
}

export async function openCustomerQuote(costing, variant, settings, logoUrl) {
  const total = costingTotals(costing, variant).total;
  return customerPDF({ title: 'QUOTATION', number: costing.opNo, customer: costing.customer, phone: costing.phone,
    email: costing.email, travelFrom: costing.travelFrom, travelTo: costing.travelTo,
    rows: variant.rows, total, settings, logoUrl });
}

export async function openInvoicePrint(inv, settings, logoUrl) {
  return customerPDF({ title: 'INVOICE', number: inv.invoiceNo, customer: inv.customer, phone: inv.phone,
    email: inv.email, travelFrom: inv.travelFrom, travelTo: inv.travelTo,
    rows: inv.rows, total: inv.total,
    paid: inv.paid, dueDate: inv.dueDate, settings, logoUrl });
}

export function InvoiceView({ inv, settings, logoUrl }) {
  const rows = inv.rows;
  return <div className="invoice-doc">
    <div className="invoice-doc-head"><div className="invoice-doc-brand">
      {logoUrl && <img className="brand-logo-img" src={logoUrl} alt={settings.siteName} />}
      <address><strong>{settings.contact?.company || settings.siteName}</strong><br />{settings.contact?.address}<br />{settings.contact?.phone}</address>
    </div><div className="invoice-doc-title"><h2>INVOICE</h2><div className="invoice-doc-meta">Invoice No: <b>{inv.invoiceNo}</b><br />Due date: <b>{fmtDate(inv.dueDate)}</b></div></div></div>
    <div className="invoice-doc-body"><div className="invoice-doc-parties"><div><h5>Bill to</h5><p><strong>{inv.customer}</strong><br />{inv.phone}</p></div><div><h5>Travel dates</h5><p>{fmtDate(inv.travelFrom)} – {fmtDate(inv.travelTo)}</p></div></div>
      <div className="table-wrap"><table className="table sm"><thead><tr><th>Day</th><th>Description</th></tr></thead><tbody>{rows.map((r, i) => <tr key={i}><td>{r.day}</td><td>{r.desc}</td></tr>)}</tbody></table></div>
      <div className="invoice-doc-totals"><div className="grand"><span>Final package price</span><b>{money(settings, inv.total)}</b></div></div>
    </div>
  </div>;
}
