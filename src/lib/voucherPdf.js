import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { fmtDate } from './utils';
import { CITYONE_LOGO, voucherNo } from './vouchers';

const loadImage = (url) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext('2d').drawImage(img, 0, 0);
    resolve({ data: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height });
  };
  img.onerror = reject;
  img.src = url;
});

const brandColor = (settings) => {
  const n = parseInt((settings.brandColor || '#EB1F27').replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

// Cityone-branded service voucher. Always uses the Cityone logo and the company details
// from Website Settings → Contact, never the supplier's branding.
export async function downloadCityoneVoucher(v, settings) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const c = settings.contact || {};
  const company = c.company || 'Cityone Tours';
  const [r, g, b] = brandColor(settings);
  const L = 42;
  const R = 553;

  // Logo, left.
  let logoBottom = 60;
  try {
    const img = await loadImage(CITYONE_LOGO);
    const s = Math.min(170 / img.width, 70 / img.height);
    doc.addImage(img.data, 'PNG', L, 40, img.width * s, img.height * s);
    logoBottom = 40 + img.height * s;
  } catch (e) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(r, g, b);
    doc.text(company, L, 62);
  }

  // Company details, right.
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(25, 35, 55);
  doc.text(company, R, 46, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(90);
  let y = 60;
  const addr = doc.splitTextToSize(c.address || '', 230);
  addr.forEach((line) => { doc.text(line, R, y, { align: 'right' }); y += 11; });
  [c.phone && `Tel: ${c.phone}`, c.whatsapp && `WhatsApp: ${c.whatsapp}`, c.email, c.website].filter(Boolean)
    .forEach((line) => { doc.text(String(line), R, y, { align: 'right' }); y += 11; });

  // Title.
  y = Math.max(logoBottom, y) + 16;
  doc.setDrawColor(r, g, b); doc.setLineWidth(1.2); doc.line(L, y, R, y);
  y += 26;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.setTextColor(r, g, b);
  doc.text('SERVICE VOUCHER', L, y);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(80);
  doc.text(`No. ${voucherNo(v)}`, R, y - 4, { align: 'right' });
  doc.text(`Issued ${fmtDate(new Date().toISOString().slice(0, 10))}`, R, y + 8, { align: 'right' });
  y += 16;

  const dates = [v.serviceDate && fmtDate(v.serviceDate), v.serviceEndDate && fmtDate(v.serviceEndDate)].filter(Boolean).join(' – ') || '—';
  autoTable(doc, {
    startY: y,
    body: [
      ['Guest name', v.customer || '—'],
      ['Passengers', v.pax || '—'],
      ['Service type', v.voucherType || '—'],
      ['Service date(s)', dates],
      ['Description', v.description || '—'],
      ['Operation no. / Token', [v.opNo, v.token].filter(Boolean).join(' / ') || '—'],
      ['Supplier', v.supplierName || '—'],
      ['Supplier reference', v.reference || '—'],
      ['Remarks', v.notes || '—'],
    ],
    theme: 'grid',
    styles: { fontSize: 10, cellPadding: 7, textColor: 35, lineColor: [225, 231, 240], lineWidth: 0.5 },
    columnStyles: { 0: { cellWidth: 150, fontStyle: 'bold', fillColor: [246, 248, 252] } },
    margin: { left: L, right: 42 },
  });

  const endY = doc.lastAutoTable.finalY + 26;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(60);
  const terms = doc.splitTextToSize('Please present this voucher to the service provider on arrival. Changes to this booking must be confirmed by Cityone Tours before the service date.', R - L);
  doc.text(terms, L, endY);

  doc.setDrawColor(225, 231, 240); doc.line(L, 790, R, 790);
  doc.setFontSize(8); doc.setTextColor(110);
  const footer = [company, c.phone, c.email].filter(Boolean).join('  ·  ');
  doc.text(footer, 297, 806, { align: 'center' });

  doc.save(`${voucherNo(v)}-${(v.customer || 'voucher').replace(/[^a-z0-9]+/gi, '-')}.pdf`);
}
