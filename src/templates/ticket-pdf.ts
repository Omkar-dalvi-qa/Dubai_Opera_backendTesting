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
  const marginX = 22;

  // ── Layout constants (tuned to match reference) ──────────────────────────
  const topSectionY = 100;   // Y where customer name starts
  const ticketY     = 290;   // Y where the bordered ticket box starts
  const ticketX     = 20;
  const ticketWidth = pageWidth - 40;
  const ticketHeight = 230;
  const ticketCornerRadius = 10;

  const maroon = '#8b2f2c';
  const dark   = '#1a1a1a';
  const grey   = '#666666';

  const showDateTime = formatTicketDateTime(product.event_date, product.event_start_time);

  doc.save();

  // ── 1. LOGOS ─────────────────────────────────────────────────────────────
  const logoPath = assetPath('Dubai_Opera_Logo.png');
  if (fs.existsSync(logoPath)) {
    doc.image(logoPath, 20, 18, { width: 90 });
  }

  const seasonPath = assetPath('season_25-26.png');
  if (fs.existsSync(seasonPath)) {
    doc.image(seasonPath, pageWidth - 95, 10, { width: 78 });
  }

  // ── 2. BACKGROUND decorative image (circular pattern behind top section) ─
  const bgPath = assetPath('ticket-bg.png');
  if (fs.existsSync(bgPath)) {
    // Place it behind the top-right area (circles pattern from reference)
    doc.image(bgPath, 130, 90, { width: pageWidth - 145 });
  }

  // Background motif behind left heading text block.
  const arabesquePath = assetPath('arabesque_faded_100.png');
  if (fs.existsSync(arabesquePath)) {
    const arabesqueMarginX = 12;
    doc.save();
    doc.opacity(0.45);
    doc.image(arabesquePath, arabesqueMarginX, topSectionY - 12, {
      width: pageWidth - arabesqueMarginX * 2,
    });
    doc.restore();
  }

  // ── 3. TOP SECTION – "Toney George IS GOING TO …" ───────────────────────
  // Customer name – Bold + Maroon
  doc
    .font('Helvetica-Bold')
    .fontSize(13)
    .fillColor(maroon)
    .text(customerName || 'Customer', marginX, topSectionY, { width: 240 });

  // IS GOING TO – Normal + Dark
  doc
    .font('Helvetica')
    .fontSize(12)
    .fillColor(dark)
    .text('IS GOING TO', marginX, topSectionY + 22, { width: 240 });

  // Show name – Bold + Maroon
  doc
    .font('Helvetica-Bold')
    .fontSize(13)
    .fillColor(maroon)
    .text(product.product_name || 'Booking Confirmed', marginX, topSectionY + 44, { width: 240 });

  // ON – Normal + Dark
  doc
    .font('Helvetica')
    .fontSize(12)
    .fillColor(dark)
    .text('ON', marginX, topSectionY + 70, { width: 240 });

  // Date/Time – Bold + Maroon
  doc
    .font('Helvetica-Bold')
    .fontSize(13)
    .fillColor(maroon)
    .text(showDateTime, marginX, topSectionY + 90, { width: 250 });

  // AT – Normal + Dark
  doc
    .font('Helvetica')
    .fontSize(12)
    .fillColor(dark)
    .text('AT', marginX, topSectionY + 114, { width: 240 });

  // Venue – Bold + Maroon
  doc
    .font('Helvetica-Bold')
    .fontSize(13)
    .fillColor(maroon)
    .text('DUBAI OPERA AUDITORIUM', marginX, topSectionY + 134, { width: 280 });

  // ── 4. TICKET BOX ────────────────────────────────────────────────────────
  doc
    .lineWidth(2)
    .strokeColor('#2b2b2b')
    .moveTo(ticketX + ticketCornerRadius, ticketY)
    .lineTo(ticketX + ticketWidth - ticketCornerRadius, ticketY)
    .arc(
      ticketX + ticketWidth,
      ticketY,
      ticketCornerRadius,
      Math.PI,
      Math.PI / 2,
      false,
    )
    .lineTo(ticketX + ticketWidth, ticketY + ticketHeight - ticketCornerRadius)
    .arc(
      ticketX + ticketWidth,
      ticketY + ticketHeight,
      ticketCornerRadius,
      -Math.PI / 2,
      -Math.PI,
      false,
    )
    .lineTo(ticketX + ticketCornerRadius, ticketY + ticketHeight)
    .arc(
      ticketX,
      ticketY + ticketHeight,
      ticketCornerRadius,
      0,
      -Math.PI / 2,
      false,
    )
    .lineTo(ticketX, ticketY + ticketCornerRadius)
    .arc(
      ticketX,
      ticketY,
      ticketCornerRadius,
      Math.PI / 2,
      0,
      false,
    )
    .stroke();

  // Vertical wavy dividers (bezier curves)
  const centerX        = ticketX + ticketWidth / 2;
  const leftSectionEnd = centerX - 80;
  const rightSectionStart = centerX + 80;

  doc
    .moveTo(leftSectionEnd, ticketY)
    .bezierCurveTo(
      leftSectionEnd - 50, ticketY + ticketHeight / 3,
      leftSectionEnd - 50, ticketY + (2 * ticketHeight) / 3,
      leftSectionEnd, ticketY + ticketHeight,
    )
    .stroke();

  doc
    .moveTo(rightSectionStart, ticketY)
    .bezierCurveTo(
      rightSectionStart + 50, ticketY + ticketHeight / 3,
      rightSectionStart + 50, ticketY + (2 * ticketHeight) / 3,
      rightSectionStart, ticketY + ticketHeight,
    )
    .stroke();

  // ── 4a. LEFT PANEL – Door / Section / Seat ───────────────────────────────
  const leftPad = ticketX + 20;

  doc.font('Helvetica-Bold').fontSize(11).fillColor(dark).text('DOOR', leftPad, ticketY + 20);
  doc.font('Helvetica-Bold').fontSize(13).fillColor(maroon).text('DOOR 5', leftPad, ticketY + 38);

  doc.font('Helvetica-Bold').fontSize(11).fillColor(dark).text('SECTION', leftPad, ticketY + 70);
  doc.font('Helvetica-Bold').fontSize(13).fillColor(maroon).text('ROYAL', leftPad, ticketY + 88, { width: 120 });
  doc.font('Helvetica-Bold').fontSize(13).fillColor(maroon).text('CIRCLE VIP', leftPad, ticketY + 104, { width: 120 });

  doc.font('Helvetica-Bold').fontSize(11).fillColor(dark).text('SEAT', leftPad, ticketY + 140);
  doc.font('Helvetica-Bold').fontSize(13).fillColor(maroon).text(
    formatSeats(product.seats),
    leftPad,
    ticketY + 158,
    { width: 120 },
  );

  // ── 4b. CENTRE PANEL ─────────────────────────────────────────────────────
  const centreW = 200;
  const centreLeft = centerX - centreW / 2;

  // "Seregama FZE" – Bold Maroon
  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .fillColor(maroon)
    .text('Seregama FZE', centreLeft, ticketY + 16, { width: centreW, align: 'center' });

  // "Presents" – Normal Black
  doc
    .font('Helvetica')
    .fontSize(12)
    .fillColor('#000000')
    .text('Presents', centreLeft, ticketY + 36, { width: centreW, align: 'center' });

  // Show name – Bold Maroon
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor(maroon)
    .text(product.product_name || '-', centreLeft, ticketY + 56, { width: centreW, align: 'center' });

  // "Show Start Time" – Bold Black
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor('#000000')
    .text('Show Start Time', centreLeft, ticketY + 84, { width: centreW, align: 'center' });

  // DateTime – Bold Maroon
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor(maroon)
    .text(showDateTime, centreLeft, ticketY + 104, { width: centreW, align: 'center' });

  // Door open notice – Normal Black small
  doc
    .font('Helvetica')
    .fontSize(7)
    .fillColor('#000000')
    .text(
      'The doors will open 30 minutes prior to the show start time',
      centreLeft - 10,
      ticketY + 128,
      { width: centreW + 20, align: 'center' },
    );

  // Late comers – Normal Red small
  doc
    .font('Helvetica')
    .fontSize(7)
    .fillColor('#ff0000')
    .text(
      'Late comers will not be allowed in after the show has begun',
      centreLeft - 10,
      ticketY + 140,
      { width: centreW + 20, align: 'center' },
    );

  // "OUR DEAR GUEST" – Bold Black
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor('#000000')
    .text('OUR DEAR GUEST', centreLeft, ticketY + 160, { width: centreW, align: 'center' });

  // Customer name – Bold Maroon
  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .fillColor(maroon)
    .text(customerName || 'Customer', centreLeft, ticketY + 178, { width: centreW, align: 'center' });

  // ── 4c. RIGHT PANEL – Ticket type / QR / AED ─────────────────────────────
  const rightPad = rightSectionStart + 30;
  const rightW   = ticketX + ticketWidth - rightPad - 14;

  // "TICKET TYPE" label – Bold Dark
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor(dark)
    .text('TICKET TYPE', rightPad, ticketY + 20, { width: rightW, align: 'center' });

  // Ticket class value – Bold Maroon
  doc
    .font('Helvetica-Bold')
    .fontSize(13)
    .fillColor(maroon)
    .text(product.product_class || '-', rightPad, ticketY + 38, { width: rightW, align: 'center' });

  // QR code
  const qrX = rightPad + Math.max(0, (rightW - 84) / 2);
  const qrY = ticketY + 72;
  if (qrBuffer) {
    doc.image(qrBuffer, qrX, qrY, { width: 84, height: 84 });
  } else {
    doc.rect(qrX, qrY, 84, 84).stroke();
  }

  // AED label – Bold Grey
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor(grey)
    .text('AED', rightPad, ticketY + 164, { width: rightW, align: 'center' });

  // Amount – Bold Maroon
  doc
    .font('Helvetica-Bold')
    .fontSize(13)
    .fillColor(maroon)
    .text('0.00', rightPad, ticketY + 182, { width: rightW, align: 'center' });

  // ── 5. FOOTER META (below ticket box) ────────────────────────────────────
  const metaY = ticketY + ticketHeight + 8;
  doc
    .font('Helvetica')
    .fontSize(7)
    .fillColor('#000000')
    .text(`Booking No: ${bookingRef || '-'}`, 26, metaY);
  doc.fontSize(7).text(`Purchased: ${product.event_date || '-'}`, 26, metaY + 10);
  doc.fontSize(7).text('PAX: 1', 26, metaY + 20);

  // ── 6. BOTTOM POSTER ─────────────────────────────────────────────────────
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
