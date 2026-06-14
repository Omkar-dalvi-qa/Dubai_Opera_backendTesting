import PDFDocument from 'pdfkit';
import { format } from 'date-fns';

import type { CloseShiftUserReport } from '@/modules/v1/pos/session/close-shift-report.types';
import { config } from '@/config/env';

function formatMoneyLatin(amount: number, currencyCode: string): string {
  const code = (currencyCode || 'AED').trim().toUpperCase();
  return `${code} ${Number(amount || 0).toFixed(2)}`;
}

function formatDateTime(value: string): string {
  return format(new Date(value), 'dd-MM-yyyy HH:mm');
}

function drawLabelValueRow(
  doc: PDFKit.PDFDocument,
  y: number,
  margin: number,
  contentW: number,
  label: string,
  value: string,
): number {
  doc.font('Helvetica').fontSize(10).fillColor('#666666').text(label, margin, y, {
    width: contentW * 0.45,
    align: 'left',
  });
  doc.font('Helvetica').fontSize(10).fillColor('#111111').text(value, margin, y, {
    width: contentW,
    align: 'right',
  });
  return y + 16;
}

export async function generateCloseShiftReportPDF(
  report: CloseShiftUserReport,
): Promise<Buffer> {
  const logoUrl = `${config.FRONTEND_URL || 'http://localhost:3000'}/mainlogo.png`;

  let logoBuffer: Buffer | null = null;
  try {
    const response = await fetch(logoUrl);
    if (response.ok) {
      logoBuffer = Buffer.from(await response.arrayBuffer());
    }
  } catch {
    logoBuffer = null;
  }

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0 });
    const chunks: Buffer[] = [];

    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageW = doc.page.width;
    const margin = 48;
    const contentW = pageW - margin * 2;
    let y = margin;

    if (logoBuffer) {
      const logoW = 120;
      const logoX = (pageW - logoW) / 2;
      doc.image(logoBuffer, logoX, y, { width: logoW });
      y += 52;
    }

    doc
      .font('Helvetica-Bold')
      .fontSize(16)
      .fillColor('#111111')
      .text('Close Shift Report', margin, y, { width: contentW, align: 'center' });
    y += 22;

    doc
      .font('Helvetica')
      .fontSize(11)
      .fillColor('#666666')
      .text(`Welcome to ${report.organization_name}`, margin, y, {
        width: contentW,
        align: 'center',
      });
    y += 24;

    doc
      .moveTo(margin, y)
      .lineTo(margin + contentW, y)
      .dash(3, { space: 3 })
      .stroke('#cccccc');
    y += 14;

    const stationLabel = report.station_code
      ? `${report.station_name} (${report.station_code})`
      : report.station_name;

    y = drawLabelValueRow(doc, y, margin, contentW, 'Location', report.location_name);
    y = drawLabelValueRow(doc, y, margin, contentW, 'Station', stationLabel);
    y = drawLabelValueRow(doc, y, margin, contentW, 'Cashier', report.cashier_name);
    y = drawLabelValueRow(doc, y, margin, contentW, 'Session', report.session_code);
    y = drawLabelValueRow(doc, y, margin, contentW, 'Opened', formatDateTime(report.opening_time));
    y = drawLabelValueRow(doc, y, margin, contentW, 'Closed', formatDateTime(report.closing_time));

    y += 8;
    doc
      .moveTo(margin, y)
      .lineTo(margin + contentW, y)
      .dash(3, { space: 3 })
      .stroke('#cccccc');
    y += 16;

    doc.font('Helvetica-Bold').fontSize(13).fillColor('#111111').text('Event Summary', margin, y);
    y += 20;

    if (report.events.length === 0) {
      doc
        .font('Helvetica')
        .fontSize(11)
        .fillColor('#666666')
        .text('No event tickets or addons sold during this session.', margin, y, {
          width: contentW,
          align: 'center',
        });
      y += 30;
    } else {
      for (const event of report.events) {
        const boxPadding = 10;
        const boxStartY = y;
        let innerY = y + boxPadding;

        doc.font('Helvetica-Bold').fontSize(11).fillColor('#111111');
        const titleHeight = doc.heightOfString(event.event_name, { width: contentW - boxPadding * 2 });
        doc.text(event.event_name, margin + boxPadding, innerY, {
          width: contentW - boxPadding * 2,
        });
        innerY += titleHeight + 8;

        innerY = drawLabelValueRow(
          doc,
          innerY,
          margin + boxPadding,
          contentW - boxPadding * 2,
          'Tickets booked',
          String(event.tickets_booked),
        );
        innerY = drawLabelValueRow(
          doc,
          innerY,
          margin + boxPadding,
          contentW - boxPadding * 2,
          'Addons sold',
          String(event.addons_sold),
        );
        innerY = drawLabelValueRow(
          doc,
          innerY,
          margin + boxPadding,
          contentW - boxPadding * 2,
          'Event sales',
          formatMoneyLatin(event.event_sales_total, report.currency_code),
        );

        const boxHeight = innerY - boxStartY + boxPadding;
        doc
          .roundedRect(margin, boxStartY, contentW, boxHeight, 6)
          .lineWidth(1)
          .stroke('#e5e5e5');

        y = boxStartY + boxHeight + 12;
      }
    }

    y += 4;
    doc
      .moveTo(margin, y)
      .lineTo(margin + contentW, y)
      .dash(3, { space: 3 })
      .stroke('#cccccc');
    y += 16;

    y = drawLabelValueRow(
      doc,
      y,
      margin,
      contentW,
      'Total tickets',
      String(report.totals.tickets_booked),
    );
    y = drawLabelValueRow(
      doc,
      y,
      margin,
      contentW,
      'Total addons',
      String(report.totals.addons_sold),
    );

    doc.font('Helvetica-Bold').fontSize(12).fillColor('#111111');
    doc.text('Total sales', margin, y, { width: contentW * 0.45, align: 'left' });
    doc.text(
      formatMoneyLatin(report.totals.sales_amount, report.currency_code),
      margin,
      y,
      { width: contentW, align: 'right' },
    );

    doc.end();
  });
}
