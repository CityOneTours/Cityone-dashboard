import React from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { evalAmount, invoiceBalance, rowTotal } from '../lib/calc';
import { fmtDate, num } from '../lib/utils';
import { Badge } from '../lib/ui';

export function PrintHost() {
  return null;
}

const DEFAULT_LOGO = '/cityone-logo.jpg';

const money = (settings, value) =>
  `${settings.currency?.symbol || 'AED'} ${num(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function brandRgb(settings) {
  const hex = (settings.brandColor || '#EB1F27').replace('#', '');
  const full = hex.length === 3
    ? hex.split('').map((character) => character + character).join('')
    : hex;
  const value = Number.parseInt(full, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

async function addPdfLogo(doc, sources, x, y) {
  for (const source of sources) {
    if (!source) continue;

    try {
      const image = await loadImage(source);
      const width = image.naturalWidth || image.width;
      const height = image.naturalHeight || image.height;
      if (!width || !height) continue;

      const maxWidth = 110;
      const maxHeight = 50;
      const scale = Math.min(maxWidth / width, maxHeight / height);
      const drawWidth = width * scale;
      const drawHeight = height * scale;

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(image, 0, 0);

      doc.addImage(
        canvas.toDataURL('image/png'),
        'PNG',
        x,
        y,
        drawWidth,
        drawHeight
      );

      return drawHeight;
    } catch {
      // Try the default Cityone logo if the selected image cannot be loaded.
    }
  }

  return 0;
}

export async function openInternalInvoicePrint(inv, settings, logoUrl) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const contact = settings.contact || {};
  const [red, green, blue] = brandRgb(settings);

  const pageWidth = doc.internal.pageSize.getWidth();
  const left = 42;
  const right = pageWidth - 42;
  const contentWidth = right - left;

  const logoHeight = await addPdfLogo(
    doc,
    [logoUrl, DEFAULT_LOGO],
    left,
    39
  );

  let companyY;

  if (logoHeight) {
    companyY = 39 + logoHeight + 17;
  } else {
    doc.setFillColor(red, green, blue);
    doc.roundedRect(left, 42, 44, 44, 8, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(255, 255, 255);
    doc.text('C', left + 22, 71, { align: 'center' });
    companyY = 103;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(20, 20, 20);
  doc.text('Cityone Tours', left, companyY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  doc.setTextColor(110);
  let contactY = companyY + 13;

  if (contact.address) {
    const lines = doc.splitTextToSize(contact.address, 255);
    doc.text(lines, left, contactY);
    contactY += lines.length * 11;
  }

  const contactLine = [contact.phone, contact.email]
    .filter(Boolean)
    .join('  ·  ');

  if (contactLine) {
    doc.text(doc.splitTextToSize(contactLine, 255), left, contactY);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(red, green, blue);
  doc.text('INVOICE', right, 58, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90);

  const metadata = [
    ['Invoice No', inv.invoiceNo],
    ['Bill No', inv.billNo],
    ['Issue date', fmtDate(inv.issueDate)],
    ['Due date', fmtDate(inv.dueDate)],
  ];

  let metadataY = 74;
  metadata.forEach(([label, value]) => {
    doc.text(`${label}: ${value || '—'}`, right, metadataY, {
      align: 'right',
    });
    metadataY += 13;
  });

  let y = Math.max(contactY + 23, metadataY + 10, 150);

  doc.setDrawColor(red, green, blue);
  doc.setLineWidth(1.6);
  doc.line(left, y, right, y);
  y += 22;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(red, green, blue);
  doc.text('BILL TO', left, y);
  doc.text('OPERATION DETAILS', left + contentWidth / 2, y);
  y += 15;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.6);
  doc.setTextColor(30);
  doc.text(String(inv.customer || '—'), left, y);
  doc.text(`Op No: ${inv.opNo || '—'}`, left + contentWidth / 2, y);
  y += 13;

  doc.setTextColor(90);
  doc.text(
    [inv.phone, inv.email].filter(Boolean).join('  ·  ') || '—',
    left,
    y
  );
  doc.text(`Token: ${inv.token || '—'}`, left + contentWidth / 2, y);
  y += 13;

  doc.text(
    `Travel: ${fmtDate(inv.travelFrom)} – ${fmtDate(inv.travelTo)}`,
    left,
    y
  );
  doc.text(
    `Package: ${inv.variantLabel || '—'}`,
    left + contentWidth / 2,
    y
  );
  y += 13;

  doc.text(
    `Travellers: ${inv.adults || 0} adult(s), ${inv.children || 0} child(ren)`,
    left,
    y
  );

  y += 22;

  const outbound = inv.businessType === 'Outbound';
  const rows = inv.rows || [];

  const body = outbound
    ? rows.map((row) => [row.day, row.desc])
    : inv.showBreakdown
      ? rows.map((row) => [
          row.day,
          row.desc,
          money(settings, evalAmount(row.rate)),
          String(row.pax),
          money(settings, rowTotal(row)),
        ])
      : [[
          '',
          `${inv.variantLabel || 'Package'} — land package`,
          '',
          '',
          money(settings, inv.net),
        ]];

  autoTable(doc, {
    startY: y,
    head: [
      outbound
        ? ['Day', 'Description']
        : ['Day', 'Description', 'Rate / adult', 'Pax', 'Total'],
    ],
    body,
    styles: {
      fontSize: 9,
      cellPadding: 7,
      lineColor: [232, 236, 244],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [red, green, blue],
      textColor: 255,
      fontStyle: 'bold',
    },
    alternateRowStyles: { fillColor: [250, 251, 253] },
    columnStyles: outbound
      ? { 0: { cellWidth: 48 } }
      : {
          0: { cellWidth: 48 },
          2: { cellWidth: 78, halign: 'right' },
          3: { cellWidth: 38, halign: 'right' },
          4: { cellWidth: 82, halign: 'right' },
        },
    margin: { left, right: pageWidth - right },
  });

  let totalsY = doc.lastAutoTable.finalY + 16;
  const boxWidth = 230;
  const boxX = right - boxWidth;

  const totals = outbound
    ? [
        ['Final package rate', money(settings, inv.total), true],
        ['Amount received', money(settings, inv.paid), false],
        ['Balance due', money(settings, invoiceBalance(inv)), true],
      ]
    : [
        ['Total land package (NET)', money(settings, inv.net), false],
        [`Markup ${inv.markup || 0}%`, money(settings, inv.markupAmt), false],
        ['Total package', money(settings, inv.total), true],
        ['Per person price', money(settings, inv.pp), false],
        ['Amount received', money(settings, inv.paid), false],
        ['Balance due', money(settings, invoiceBalance(inv)), true],
      ];

  doc.setDrawColor(228);
  doc.roundedRect(
    boxX,
    totalsY - 12,
    boxWidth,
    totals.length * 16 + 12,
    6,
    6
  );

  totals.forEach(([label, value, bold]) => {
    if (bold) {
      doc.setFillColor(255, 235, 235);
      doc.rect(boxX, totalsY - 10, boxWidth, 15, 'F');
    }

    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(9.4);
    doc.setTextColor(
      bold ? red : 70,
      bold ? green : 70,
      bold ? blue : 70
    );
    doc.text(label, boxX + 10, totalsY);
    doc.text(value, right - 8, totalsY, { align: 'right' });
    totalsY += 16;
  });

  totalsY += 10;

  const status = String(inv.status || 'Pending');
  const statusColor =
    status === 'Paid'
      ? [18, 152, 107]
      : status === 'Partially Paid'
        ? [124, 58, 237]
        : [183, 20, 27];

  doc.setFillColor(...statusColor);
  doc.roundedRect(left, totalsY - 11, 92, 17, 8, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.6);
  doc.setTextColor(255, 255, 255);
  doc.text(status.toUpperCase(), left + 46, totalsY, {
    align: 'center',
  });
  totalsY += 22;

  if (inv.payments?.length) {
    autoTable(doc, {
      startY: totalsY,
      head: [['Date', 'Method', 'Reference', 'Amount']],
      body: inv.payments.map((payment) => [
        fmtDate(payment.date),
        payment.method || '—',
        payment.ref || '—',
        money(settings, payment.amount),
      ]),
      styles: { fontSize: 8.6, cellPadding: 6 },
      headStyles: { fillColor: [70, 78, 94] },
      margin: { left, right: pageWidth - right },
    });
    totalsY = doc.lastAutoTable.finalY + 14;
  }

  if (totalsY > doc.internal.pageSize.getHeight() - 85) {
    doc.addPage();
    totalsY = 52;
  }

  const columnWidth = contentWidth / 2 - 10;

  if (settings.invoice?.terms) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.6);
    doc.setTextColor(red, green, blue);
    doc.text('TERMS & CONDITIONS', left, totalsY);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(120);
    doc.setFontSize(8.2);
    doc.text(
      doc.splitTextToSize(settings.invoice.terms, columnWidth),
      left,
      totalsY + 12
    );
  }

  if (settings.invoice?.bank) {
    const bankX = left + contentWidth / 2 + 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.6);
    doc.setTextColor(red, green, blue);
    doc.text('BANK DETAILS', bankX, totalsY);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(120);
    doc.setFontSize(8.2);
    doc.text(
      doc.splitTextToSize(settings.invoice.bank, columnWidth),
      bankX,
      totalsY + 12
    );
  }

  const safeCustomer = String(inv.customer || 'Customer')
    .replace(/[^a-z0-9_-]+/gi, '_');

  doc.save(`Internal-${inv.invoiceNo}-${safeCustomer}.pdf`);
}

export function InternalInvoiceView({ inv, settings, logoUrl }) {
  const fmt = (value) => money(settings, value);
  const outbound = inv.businessType === 'Outbound';
  const previewLogo = logoUrl || DEFAULT_LOGO;

  return (
    <div className="invoice-doc">
      <div className="invoice-doc-head">
        <div className="invoice-doc-brand">
          <img
            className="brand-logo-img"
            src={previewLogo}
            alt="Cityone Tours"
            onError={(event) => {
              if (!event.currentTarget.dataset.triedDefault) {
                event.currentTarget.dataset.triedDefault = 'true';
                event.currentTarget.src = DEFAULT_LOGO;
              } else {
                event.currentTarget.style.display = 'none';
              }
            }}
          />
          <address>
            <strong
              style={{
                display: 'block',
                color: 'var(--ink)',
                fontStyle: 'normal',
                fontSize: 13,
              }}
            >
              Cityone Tours
            </strong>
            {settings.contact?.address}
            <br />
            {[settings.contact?.phone, settings.contact?.email]
              .filter(Boolean)
              .join('  ·  ')}
          </address>
        </div>

        <div className="invoice-doc-title">
          <h2>INVOICE</h2>
          <div className="invoice-doc-meta">
            <div>Invoice No: <b>{inv.invoiceNo}</b></div>
            <div>Bill No: <b>{inv.billNo}</b></div>
            <div>Issue date: <b>{fmtDate(inv.issueDate)}</b></div>
            <div>Due date: <b>{fmtDate(inv.dueDate)}</b></div>
          </div>
        </div>
      </div>

      <div className="invoice-doc-body">
        <div className="invoice-doc-parties">
          <div>
            <h5>Bill to</h5>
            <p>
              <strong>{inv.customer}</strong>
              {[inv.phone, inv.email].filter(Boolean).join('  ·  ')}
            </p>
          </div>

          <div>
            <h5>Operation details</h5>
            <p>
              Op No: <strong style={{ display: 'inline' }}>{inv.opNo}</strong>
              {' · '}Token: {inv.token}
              <br />
              Travel: {fmtDate(inv.travelFrom)} – {fmtDate(inv.travelTo)}
              <br />
              {inv.variantLabel} · {inv.adults} adult(s), {inv.children} child(ren)
            </p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="table sm">
            <thead>
              {outbound ? (
                <tr>
                  <th>Day</th>
                  <th>Description</th>
                </tr>
              ) : (
                <tr>
                  <th>Day</th>
                  <th>Description</th>
                  <th>Rate / adult</th>
                  <th>Pax</th>
                  <th>Total</th>
                </tr>
              )}
            </thead>
            <tbody>
              {outbound ? (
                (inv.rows || []).map((row) => (
                  <tr key={row.id}>
                    <td>{row.day}</td>
                    <td>{row.desc}</td>
                  </tr>
                ))
              ) : inv.showBreakdown ? (
                (inv.rows || []).map((row) => (
                  <tr key={row.id}>
                    <td>{row.day}</td>
                    <td>{row.desc}</td>
                    <td>{fmt(evalAmount(row.rate))}</td>
                    <td>{row.pax}</td>
                    <td>{fmt(rowTotal(row))}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td>—</td>
                  <td>{inv.variantLabel} — land package</td>
                  <td>—</td>
                  <td>—</td>
                  <td>{fmt(inv.net)}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="invoice-doc-totals">
          {!outbound && (
            <>
              <div>
                <span>Total land package (NET)</span>
                <b>{fmt(inv.net)}</b>
              </div>
              <div>
                <span>Markup {inv.markup}%</span>
                <b>{fmt(inv.markupAmt)}</b>
              </div>
            </>
          )}
          <div className="grand">
            <span>Total package</span>
            <b>{fmt(inv.total)}</b>
          </div>
          {!outbound && (
            <div>
              <span>Per person price</span>
              <b>{fmt(inv.pp)}</b>
            </div>
          )}
          <div>
            <span>Amount received</span>
            <b>{fmt(inv.paid)}</b>
          </div>
          <div className="grand">
            <span>Balance due</span>
            <b>{fmt(invoiceBalance(inv))}</b>
          </div>
        </div>

        <div className="invoice-doc-status">
          <span>Status</span>
          <Badge>{inv.status}</Badge>
        </div>

        {(settings.invoice?.terms || settings.invoice?.bank) && (
          <div className="invoice-doc-foot">
            {settings.invoice?.terms && (
              <div>
                <h6>Terms & conditions</h6>
                {settings.invoice.terms}
              </div>
            )}
            {settings.invoice?.bank && (
              <div>
                <h6>Bank details</h6>
                {settings.invoice.bank
                  .split('\n')
                  .map((line, index) => <div key={index}>{line}</div>)}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}