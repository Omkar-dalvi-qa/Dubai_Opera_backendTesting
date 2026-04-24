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
  const topSectionY = 100;
  const ticketY = 270;
  const ticketX = 20;
  const ticketWidth = pageWidth - 40;
  const ticketHeight = 230;
  const maroon = '#8b2f2c';
  const dark = '#1a1a1a';
  const showDateTime = formatTicketDateTime(product.event_date, product.event_start_time);

  doc.save();
  doc.font('Helvetica');

  const logoPath = assetPath('Dubai_Opera_Logo.png');
  if (fs.existsSync(logoPath)) {
    doc.image(logoPath, 20, 18, { width: 78 });
  }

  const seasonPath = assetPath('season_25-26.png');
  if (fs.existsSync(seasonPath)) {
    doc.image(seasonPath, pageWidth - 95, 10, { width: 70 });
  }

  doc
    .fontSize(12)
    .fillColor(maroon)
    .text(customerName || 'Customer', marginX, topSectionY, { width: 220 });

  doc.fontSize(12).fillColor(dark).text('IS GOING TO', marginX, topSectionY + 32, { width: 220 });

  doc
    .fontSize(12)
    .fillColor(maroon)
    .text(product.product_name || 'Booking Confirmed', marginX, topSectionY + 58, { width: 240 });

  doc.fontSize(12).fillColor(dark).text('ON', marginX, topSectionY + 84, { width: 220 });

  doc
    .fontSize(12)
    .fillColor(maroon)
    .text(showDateTime, marginX, topSectionY + 108, {
      width: 250,
    });

  doc.fontSize(12).fillColor(dark).text('AT', marginX, topSectionY + 134, { width: 220 });

  doc
    .fontSize(12)
    .fillColor(maroon)
    .text('DUBAI OPERA AUDITORIUM', marginX, topSectionY + 158, { width: 250 });

  const bgPath = assetPath('ticket-bg.png');
  if (fs.existsSync(bgPath)) {
    doc.image(bgPath, 130, 95, { width: pageWidth - 150 });
  }

  doc
    .lineWidth(2)
    .strokeColor('#2b2b2b')
    .roundedRect(ticketX, ticketY, ticketWidth, ticketHeight, 10)
    .stroke();

  const centerX = ticketX + ticketWidth / 2;
  const leftSectionEnd = centerX - 80;
  const rightSectionStart = centerX + 80;

  doc
    .moveTo(leftSectionEnd, ticketY)
    .bezierCurveTo(leftSectionEnd + 50, ticketY + ticketHeight / 3, leftSectionEnd + 50, ticketY + (2 * ticketHeight) / 3, leftSectionEnd, ticketY + ticketHeight)
    .stroke();

  doc
    .moveTo(rightSectionStart, ticketY)
    .bezierCurveTo(rightSectionStart - 50, ticketY + ticketHeight / 3, rightSectionStart - 50, ticketY + (2 * ticketHeight) / 3, rightSectionStart, ticketY + ticketHeight)
    .stroke();

  doc
    .fontSize(11)
    .fillColor('#666')
    .text('DOOR', ticketX + 28, ticketY + 24);
  doc.fontSize(12).fillColor(maroon).text('DOOR 5', ticketX + 28, ticketY + 46);
  doc.fontSize(11).fillColor('#666').text('SECTION', ticketX + 28, ticketY + 74);
  doc.fontSize(12).fillColor(maroon).text('ROYAL', ticketX + 28, ticketY + 96, { width: 120 });
  doc.fontSize(12).fillColor(maroon).text('CIRCLE VIP', ticketX + 28, ticketY + 112, { width: 120 });
  doc.fontSize(11).fillColor('#666').text('SEAT', ticketX + 28, ticketY + 146);
  doc.fontSize(12).fillColor(maroon).text(formatSeats(product.seats), ticketX + 28, ticketY + 168, { width: 120 });

  doc.fontSize(11).fillColor(maroon).text('Saregama FZE', centerX - 70, ticketY + 18, { width: 140, align: 'center' });
  doc.fontSize(11).fillColor('#000').text('Presents', centerX - 70, ticketY + 36, { width: 140, align: 'center' });
  doc.fontSize(10).fillColor(maroon).text(product.product_name || '-', centerX - 100, ticketY + 58, {
    width: 200,
    align: 'center',
  });
  doc.fontSize(10).fillColor('#000').text('Show Start Time', centerX - 70, ticketY + 90, { width: 140, align: 'center' });
  doc.fontSize(10).fillColor(maroon).text(showDateTime, centerX - 90, ticketY + 112, {
    width: 140,
    align: 'center',
  });
  doc.fontSize(7).fillColor('#000').text('The doors will open 30 minutes prior to the show start time', centerX - 92, ticketY + 132, {
    width: 184,
    align: 'center',
  });
  doc.fontSize(7).fillColor('#ff0000').text('Late comers will not be allowed in after the show has begun', centerX - 92, ticketY + 144, {
    width: 184,
    align: 'center',
  });
  doc.fontSize(10).fillColor('#000').text('OUR DEAR GUEST', centerX - 70, ticketY + 162, { width: 140, align: 'center' });
  doc.fontSize(10).fillColor(maroon).text(customerName || 'Customer', centerX - 70, ticketY + 182, {
    width: 140,
    align: 'center',
  });

  doc.fontSize(11).fillColor('#666').text('TICKET TYPE', rightSectionStart + 22, ticketY + 24);
  doc.fontSize(12).fillColor(maroon).text(product.product_class || '-', rightSectionStart + 22, ticketY + 46, {
    width: 110,
  });

  if (qrBuffer) {
    doc.image(qrBuffer, rightSectionStart + 12, ticketY + 70, { width: 84, height: 84 });
  } else {
    doc.rect(rightSectionStart + 12, ticketY + 70, 84, 84).stroke();
  }

  doc.fontSize(11).fillColor('#666').text('AED', rightSectionStart + 48, ticketY + 162, { width: 60, align: 'center' });
  doc.fontSize(12).fillColor(maroon).text('0.00', rightSectionStart + 48, ticketY + 180, { width: 60, align: 'center' });

  doc.fontSize(7).fillColor('#000').text(`Booking No: ${bookingRef || '-'}`, 26, ticketY + ticketHeight + 6);
  doc.fontSize(7).fillColor('#000').text(`Purchased: ${product.event_date || '-'}`, 26, ticketY + ticketHeight + 14);
  doc.fontSize(7).fillColor('#000').text('PAX: 1', 26, ticketY + ticketHeight + 22);

  const posterPath = assetPath('ticket-poster.png');
  if (fs.existsSync(posterPath)) {
    doc.image(posterPath, 20, pageHeight - 140, { width: pageWidth - 40 });
  }

  doc.restore();
}

export async function generateTicketPDFOpera(ticketData: TicketPdfInput): Promise<Buffer> {
  const products = Array.isArray(ticketData?.productInfo) ? ticketData.productInfo : [];
  const qrText = [ticketData?.bookingRef, ticketData?.customerName].filter(Boolean).join(' | ') || 'ticket';
  const qrBuffer = await loadQrBuffer(qrText);

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0 });
    const chunks: Buffer[] = [];

    doc.on('data', chunk => chunks.push(chunk));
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
