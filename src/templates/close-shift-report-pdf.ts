import PDFDocument from 'pdfkit';
import { format } from 'date-fns';

import type { CloseShiftUserReport } from '@/modules/v1/pos/session/close-shift-report.types';
import { fetchImageBuffer } from '@/templates/ticket-pdf/utils/fetch-image';

/** Same hosted logo used in booking emails. */
const CLOSE_SHIFT_REPORT_LOGO_URL =
  'https://bmtkwotdjxt8.compat.objectstorage.ap-mumbai-1.oraclecloud.com/nuvio/uploads/images/logo-light-1-1777141567986-328923668.png';

function formatMoneyLatin(amount: number, currencyCode: string): string {
  const code = (currencyCode || 'AED').trim().toUpperCase();
  return `${code} ${Number(amount || 0).toFixed(2)}`;
}

function formatDateTime(value: string): string {
  return format(new Date(value), 'dd-MM-yyyy HH:mm');
}

function drawCell(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  options: {
    align?: 'left' | 'center' | 'right';
    bold?: boolean;
    fontSize?: number;
    fillColor?: string;
    backgroundColor?: string;
  } = {},
): void {
  const {
    align = 'left',
    bold = false,
    fontSize = 9,
    fillColor = '#1a1a1a',
    backgroundColor,
  } = options;

  if (backgroundColor) {
    doc.save();
    doc.rect(x, y, w, h).fillAndStroke(backgroundColor, '#d9d9d9');
    doc.restore();
  } else {
    doc.rect(x, y, w, h).stroke('#d9d9d9');
  }

  doc
    .font(bold ? 'Helvetica-Bold' : 'Helvetica')
    .fontSize(fontSize)
    .fillColor(fillColor)
    .text(text, x + 8, y + (h - fontSize) / 2 - 1, {
      width: w - 16,
      align,
      ellipsis: true,
    });
}

function drawSectionTitle(
  doc: PDFKit.PDFDocument,
  y: number,
  margin: number,
  contentW: number,
  title: string,
): number {
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor('#111111')
    .text(title, margin, y, { width: contentW });
  return y + 18;
}

export async function generateCloseShiftReportPDF(
  report: CloseShiftUserReport,
): Promise<Buffer> {
  const logoBuffer = await fetchImageBuffer(CLOSE_SHIFT_REPORT_LOGO_URL);

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0, bufferPages: true });
    const chunks: Buffer[] = [];

    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageW = doc.page.width;
    const pageH = doc.page.height;
    const margin = 40;
    const contentW = pageW - margin * 2;
    const footerY = pageH - 30;
    let y = margin;

    const stationLabel = report.station_code
      ? `${report.station_name} (${report.station_code})`
      : report.station_name;

    const generatedAt = format(new Date(), 'dd-MM-yyyy HH:mm');

    // ── Header ─────────────────────────────────────────────────────────────
    const headerH = 72;
    doc.rect(margin, y, contentW, headerH).fillAndStroke('#f7f7f7', '#d9d9d9');

    if (logoBuffer) {
      try {
        doc.image(logoBuffer, margin + 14, y + 12, { height: 48 });
      } catch (error) {
        console.error('Failed to render close shift report logo:', error);
      }
    }

    doc
      .font('Helvetica-Bold')
      .fontSize(18)
      .fillColor('#111111')
      .text('Close Shift Report', margin + 150, y + 16, {
        width: contentW - 160,
        align: 'right',
      });

    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#555555')
      .text(report.organization_name, margin + 150, y + 40, {
        width: contentW - 160,
        align: 'right',
      });

    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor('#777777')
      .text(`Generated: ${generatedAt}`, margin + 150, y + 54, {
        width: contentW - 160,
        align: 'right',
      });

    y += headerH + 20;

    // ── Session information table (2 x 4 grid) ─────────────────────────────
    y = drawSectionTitle(doc, y, margin, contentW, 'Session Information');

    const infoLabelW = 90;
    const infoValueW = (contentW - infoLabelW * 2) / 2;
    const infoRowH = 24;

    const infoRows: Array<[string, string, string, string]> = [
      ['Location', report.location_name, 'Session', report.session_code],
      ['Station', stationLabel, 'Cashier', report.cashier_name],
      ['Opened', formatDateTime(report.opening_time), 'Closed', formatDateTime(report.closing_time)],
    ];

    for (const [label1, value1, label2, value2] of infoRows) {
      const x1 = margin;
      const x2 = margin + infoLabelW;
      const x3 = margin + infoLabelW + infoValueW;
      const x4 = margin + infoLabelW + infoValueW + infoLabelW;

      drawCell(doc, x1, y, infoLabelW, infoRowH, label1, {
        bold: true,
        backgroundColor: '#f1f1f1',
        fillColor: '#555555',
      });
      drawCell(doc, x2, y, infoValueW, infoRowH, value1);
      drawCell(doc, x3, y, infoLabelW, infoRowH, label2, {
        bold: true,
        backgroundColor: '#f1f1f1',
        fillColor: '#555555',
      });
      drawCell(doc, x4, y, infoValueW, infoRowH, value2);
      y += infoRowH;
    }

    y += 22;

    // ── Event summary table ────────────────────────────────────────────────
    y = drawSectionTitle(doc, y, margin, contentW, 'Event Summary');

    const eventColWidths = [
      Math.round(contentW * 0.46),
      Math.round(contentW * 0.14),
      Math.round(contentW * 0.14),
      0,
    ];
    eventColWidths[3] =
      contentW -
      (eventColWidths[0] ?? 0) -
      (eventColWidths[1] ?? 0) -
      (eventColWidths[2] ?? 0);

    const tableHeaders = ['Event', 'Tickets Booked', 'Addons Sold', 'Event Sales'];
    const headerRowH = 26;
    let x = margin;

    for (let i = 0; i < tableHeaders.length; i++) {
      drawCell(doc, x, y, eventColWidths[i] as number, headerRowH, tableHeaders[i] as string, {
        bold: true,
        align: i === 0 ? 'left' : 'center',
        backgroundColor: '#ececec',
        fillColor: '#444444',
        fontSize: 9,
      });
      x += eventColWidths[i] as number;
    }
    y += headerRowH;

    const dataRowH = 28;

    if (report.events.length === 0) {
      drawCell(doc, margin, y, contentW, dataRowH, 'No event tickets or addons sold during this session.', {
        align: 'center',
        fillColor: '#666666',
      });
      y += dataRowH;
    } else {
      for (const event of report.events) {
        if (y + dataRowH > footerY - 120) {
          doc.addPage();
          y = margin;
        }

        const values = [
          event.event_name,
          String(event.tickets_booked),
          String(event.addons_sold),
          formatMoneyLatin(event.event_sales_total, report.currency_code),
        ];

        x = margin;
        for (let i = 0; i < values.length; i++) {
          drawCell(doc, x, y, eventColWidths[i] as number, dataRowH, values[i] as string, {
            align: i === 0 ? 'left' : 'center',
            fontSize: i === 0 ? 9 : 9,
          });
          x += eventColWidths[i] as number;
        }
        y += dataRowH;
      }
    }

    y += 24;

    // ── Totals summary (right-aligned box) ─────────────────────────────────
    const summaryW = 260;
    const summaryX = margin + contentW - summaryW;
    const summaryLabelW = 140;
    const summaryValueW = summaryW - summaryLabelW;
    const summaryRowH = 24;

    doc
      .font('Helvetica-Bold')
      .fontSize(11)
      .fillColor('#111111')
      .text('Totals', summaryX, y, { width: summaryW });
    y += 16;

    const summaryRows: Array<[string, string, boolean]> = [
      ['Total tickets', String(report.totals.tickets_booked), false],
      ['Total addons', String(report.totals.addons_sold), false],
      [
        'Total sales',
        formatMoneyLatin(report.totals.sales_amount, report.currency_code),
        true,
      ],
    ];

    for (const [label, value, bold] of summaryRows) {
      drawCell(doc, summaryX, y, summaryLabelW, summaryRowH, label, {
        bold,
        backgroundColor: bold ? '#f1f1f1' : undefined,
      });
      drawCell(doc, summaryX + summaryLabelW, y, summaryValueW, summaryRowH, value, {
        bold,
        align: 'right',
        backgroundColor: bold ? '#f1f1f1' : undefined,
      });
      y += summaryRowH;
    }

    // ── Footer ─────────────────────────────────────────────────────────────
    const pageCount = doc.bufferedPageRange().count;
    for (let pageIndex = 0; pageIndex < pageCount; pageIndex++) {
      doc.switchToPage(pageIndex);

      doc
        .moveTo(margin, footerY - 8)
        .lineTo(margin + contentW, footerY - 8)
        .stroke('#dddddd');

      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor('#888888')
        .text(
          `Close Shift Report | Session ${report.session_code} | ${report.cashier_name}`,
          margin,
          footerY,
          { width: contentW * 0.7, align: 'left' },
        );

      doc.text(`Page ${pageIndex + 1} of ${pageCount}`, margin, footerY, {
        width: contentW,
        align: 'right',
      });
    }

    doc.end();
  });
}
