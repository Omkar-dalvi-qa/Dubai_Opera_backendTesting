import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import moment from 'moment';

type TicketProductInfo = {
  product_name: string;
  product_class: string;
  event_date: string;
  event_start_time: string;
  seats: string[];
};

type TicketPdfInput = {
  customerName: string;
  bookingRef: string;
  amount: string;
  currency: string;
  paymentDate: string;
  productInfo: TicketProductInfo[];
  showTitle?: string;
  ticketSummary?: string;
};

function assetPath(filename: string): string {
  return path.join(process.cwd(), 'public', 'assets', filename);
}

function formatSeats(seats: string[]): string {
  if (!Array.isArray(seats) || seats.length === 0) return '-';
  return seats.join(', ');
}

function formatTicketDateTime(eventDate: string, eventStartTime: string): string {
  const combined = `${eventDate || ''} ${eventStartTime || ''}`.trim();
  const parsed = moment(combined, ['DD/MMMM/YYYY hh:mm A', 'YYYY-MM-DD HH:mm', moment.ISO_8601], true);
  if (parsed.isValid()) {
    return parsed.format('ddd, DD MMM, YYYY hh:mm A');
  }
  return combined || '-';
}

async function loadQrBuffer(text: string): Promise<Buffer> {
  return QRCode.toBuffer(text, {
    type: 'png',
    margin: 1,
    width: 120,
    color: {
      dark: '#000000',
      light: '#ffffff',
    },
  });
}

function drawTicketBody(
  doc: PDFKit.PDFDocument,
  product: TicketProductInfo,
  qrBuffer: Buffer,
  bookingRef: string,
  customerName: string,
): void {
  const pageWidth = doc.page.width;
  const pageHeight = doc.page.height;

  const marginX = 30;
  const topSectionY = 120;

  const ticketY = 325;
  const ticketX = 20;
  const ticketWidth = pageWidth - 40;
  const ticketHeight = 230;

  const maroon = '#8b2f2c';
  const dark = '#1a1a1a';
  const grey = '#666';

  const showDateTime = formatTicketDateTime(product.event_date, product.event_start_time);

  doc.save();

  /* ---------- LOGOS ---------- */

  const logoPath = assetPath('Dubai_Opera_Logo.png');
  if (fs.existsSync(logoPath)) {
    doc.image(logoPath, 20, 18, { width: 85 });
  }

  const seasonPath = assetPath('season_25-26.png');
  if (fs.existsSync(seasonPath)) {
    doc.image(seasonPath, pageWidth - 85, 15, { width: 60 });
  }

  /* ---------- BACKGROUNDS ---------- */

  const bgPath = assetPath('ticket-bg.png');
  if (fs.existsSync(bgPath)) {
    doc.image(bgPath, 130, 110, { width: pageWidth - 150 });
  }

  // ✅ RESTORED ARABESQUE
  const arabesquePath = assetPath('arabesque_faded_100.png');
  if (fs.existsSync(arabesquePath)) {
    doc.save();
    doc.opacity(0.4);
    doc.image(arabesquePath, 10, topSectionY - 10, {
      width: pageWidth - 20,
    });
    doc.restore();
  }

  /* ---------- TOP TEXT ---------- */

  doc.font('Helvetica-Bold').fontSize(13).fillColor(maroon)
    .text(customerName || 'Customer', marginX, topSectionY);

  doc.font('Helvetica').fontSize(12).fillColor(dark)
    .text('IS GOING TO', marginX, topSectionY + 22);

  doc.font('Helvetica-Bold').fontSize(13).fillColor(maroon)
    .text(product.product_name || '-', marginX, topSectionY + 44);

  doc.font('Helvetica').fontSize(12).fillColor(dark)
    .text('ON', marginX, topSectionY + 70);

  doc.font('Helvetica-Bold').fontSize(13).fillColor(maroon)
    .text(showDateTime, marginX, topSectionY + 90);

  doc.font('Helvetica').fontSize(12).fillColor(dark)
    .text('AT', marginX, topSectionY + 114);

  doc.font('Helvetica-Bold').fontSize(13).fillColor(maroon)
    .text('DUBAI OPERA AUDITORIUM', marginX, topSectionY + 134);

  /* ---------- TICKET BOX (ROUNDED RESTORED) ---------- */

  const r = 10;

  doc.lineWidth(2).strokeColor('#2b2b2b');

  doc
    .moveTo(ticketX + r, ticketY)

    // top
    .lineTo(ticketX + ticketWidth - r, ticketY)

    // top-right
    .arc(ticketX + ticketWidth - r, ticketY + r, r, -Math.PI / 2, 0)

    // right
    .lineTo(ticketX + ticketWidth, ticketY + ticketHeight - r)

    // bottom-right
    .arc(ticketX + ticketWidth - r, ticketY + ticketHeight - r, r, 0, Math.PI / 2)

    // bottom
    .lineTo(ticketX + r, ticketY + ticketHeight)

    // bottom-left
    .arc(ticketX + r, ticketY + ticketHeight - r, r, Math.PI / 2, Math.PI)

    // left
    .lineTo(ticketX, ticketY + r)

    // top-left
    .arc(ticketX + r, ticketY + r, r, Math.PI, (3 * Math.PI) / 2)

    .stroke();

  /* ---------- CURVES (GAP INCREASED) ---------- */

  const centerX = ticketX + ticketWidth / 2;

  const leftSectionEnd = centerX - 110;
  const rightSectionStart = centerX + 110;

  doc.moveTo(leftSectionEnd, ticketY)
    .bezierCurveTo(
      leftSectionEnd - 70,
      ticketY + ticketHeight / 3,
      leftSectionEnd - 70,
      ticketY + (2 * ticketHeight) / 3,
      leftSectionEnd,
      ticketY + ticketHeight
    )
    .stroke();

  doc.moveTo(rightSectionStart, ticketY)
    .bezierCurveTo(
      rightSectionStart + 70,
      ticketY + ticketHeight / 3,
      rightSectionStart + 70,
      ticketY + (2 * ticketHeight) / 3,
      rightSectionStart,
      ticketY + ticketHeight
    )
    .stroke();

  /* ---------- LEFT SECTION (SHIFTED) ---------- */

  const leftPad = ticketX + 30;

  doc.font('Helvetica-Bold').fontSize(11).fillColor(dark)
    .text('DOOR', leftPad, ticketY + 20);
  doc.fontSize(13).fillColor(maroon)
    .text('DOOR 5', leftPad, ticketY + 38);

  doc.fontSize(11).fillColor(dark)
    .text('SECTION', leftPad, ticketY + 70);
  doc.fontSize(13).fillColor(maroon)
    .text('ROYAL', leftPad, ticketY + 88);
  doc.text('CIRCLE VIP', leftPad, ticketY + 104);

  doc.fontSize(11).fillColor(dark)
    .text('SEAT', leftPad, ticketY + 140);
  doc.fontSize(13).fillColor(maroon)
    .text(formatSeats(product.seats), leftPad, ticketY + 158);

  /* ---------- CENTER ---------- */

  const centreWidth = 240;
  const centreLeft = centerX - centreWidth / 2;

  doc.font('Helvetica-Bold').fontSize(12).fillColor(maroon)
    .text('Saregama FZE', centreLeft, ticketY + 16, { width: centreWidth, align: 'center' });

  doc.font('Helvetica').fontSize(12).fillColor('#000')
    .text('Presents', centreLeft, ticketY + 36, { width: centreWidth, align: 'center' });

  doc.font('Helvetica-Bold').fontSize(11).fillColor(maroon)
    .text(product.product_name || '-', centreLeft, ticketY + 56, { width: centreWidth, align: 'center' });

  doc.font('Helvetica-Bold').fontSize(11).fillColor('#000')
    .text('Show Start Time', centreLeft, ticketY + 84, { width: centreWidth, align: 'center' });

  doc.font('Helvetica-Bold').fontSize(11).fillColor(maroon)
    .text(showDateTime, centreLeft, ticketY + 104, { width: centreWidth, align: 'center' });

  doc.font('Helvetica').fontSize(7).fillColor('#000')
    .text('The doors will open 30 minutes prior to the show start time',
      centreLeft - 10, ticketY + 128,
      { width: centreWidth + 20, align: 'center' });

  doc.font('Helvetica').fontSize(7).fillColor('red')
    .text('Late comers will not be allowed in after the show has begun',
      centreLeft - 10, ticketY + 140,
      { width: centreWidth + 20, align: 'center' });

  doc.font('Helvetica-Bold').fontSize(11).fillColor('#000')
    .text('OUR DEAR GUEST', centreLeft, ticketY + 160, { width: centreWidth, align: 'center' });

  doc.font('Helvetica-Bold').fontSize(12).fillColor(maroon)
    .text(customerName || '-', centreLeft, ticketY + 178, { width: centreWidth, align: 'center' });

  /* ---------- RIGHT SECTION (SHIFTED) ---------- */

  const rightPad = rightSectionStart + 45;
  const rightWidth = ticketX + ticketWidth - rightPad - 10;

  doc.font('Helvetica-Bold').fontSize(11).fillColor(dark)
    .text('TICKET TYPE', rightPad, ticketY + 20, { width: rightWidth, align: 'center' });

  doc.fontSize(13).fillColor(maroon)
    .text(product.product_class || '-', rightPad, ticketY + 38, { width: rightWidth, align: 'center' });

  const qrX = rightPad + (rightWidth - 84) / 2;
  doc.image(qrBuffer, qrX, ticketY + 72, { width: 84 });

  doc.fontSize(11).fillColor(grey)
    .text('AED', rightPad, ticketY + 164, { width: rightWidth, align: 'center' });

  doc.fontSize(13).fillColor(maroon)
    .text('0.00', rightPad, ticketY + 182, { width: rightWidth, align: 'center' });

  /* ---------- FOOTER ---------- */

  const metaY = ticketY + ticketHeight + 8;

  doc.font('Helvetica').fontSize(7).fillColor('#000')
    .text(`Booking No: ${bookingRef || '-'}`, 26, metaY);

  doc.text(`Purchased: ${product.event_date || '-'}`, 26, metaY + 10);
  doc.text('PAX: 1', 26, metaY + 20);

  /* ---------- POSTER ---------- */

  const posterPath = assetPath('ticket-poster.png');
  if (fs.existsSync(posterPath)) {
    doc.image(posterPath, 20, pageHeight - 145, { width: pageWidth - 40 });
  }

  doc.restore();
}

export async function generateTicketPDFOpera(ticketData: TicketPdfInput): Promise<Buffer> {
  const products = Array.isArray(ticketData?.productInfo) ? ticketData.productInfo : [];
  const qrText =
    [ticketData?.bookingRef, ticketData?.customerName].filter(Boolean).join(' | ') || 'ticket';
  const qrBuffer = await loadQrBuffer(qrText);

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0 });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    if (products.length === 0) {
      drawTicketBody(
        doc,
        {
          product_name: ticketData?.showTitle || 'Booking Confirmed',
          product_class: ticketData?.ticketSummary || '-',
          event_date: ticketData?.paymentDate || '-',
          event_start_time: '-',
          seats: [],
        },
        qrBuffer,
        ticketData?.bookingRef,
        ticketData?.customerName,
      );
      doc.end();
      return;
    }

    products.forEach((product: TicketProductInfo, index: number) => {
      if (index > 0) {
        doc.addPage({ size: 'A4', margin: 0 });
      }
      drawTicketBody(doc, product, qrBuffer, ticketData?.bookingRef, ticketData?.customerName);
    });

    doc.end();
  });
}
