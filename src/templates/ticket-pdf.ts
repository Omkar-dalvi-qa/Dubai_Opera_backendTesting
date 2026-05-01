import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import moment from 'moment';
import sharp from 'sharp';

type TicketProductInfo = {
  product_name: string;
  product_class: string;
  event_date: string;
  event_start_time: string;
  seats: string[];
  gate_name: string;              
  zone_name: string;              
  zone_type: string;
  screen_name: string;
  total_price: number;           
  event_organiser_name: string;
  ticket_count: number;
  event_thumbnail_url?: string | null;
};

type TicketPdfInput = {
  customerName: string;
  bookingRef: string;
  amount: string;
  currency: string;
  paymentDate: string;
  eventProductInfo: TicketProductInfo[];
  showTitle?: string;
  ticketSummary?: string;
};

function formatSeats(seats: string[]): { rows: string[]; hiddenSeatCount: number } {
  if (!Array.isArray(seats) || seats.length === 0) {
    return { rows: ['-'], hiddenSeatCount: 0 };
  }

  const rows: string[] = [];
  const visibleSeats = seats.slice(0, 8);

  for (let index = 0; index < visibleSeats.length; index += 2) {
    rows.push(visibleSeats.slice(index, index + 2).join(', '));
  }

  return {
    rows,
    hiddenSeatCount: seats.length - visibleSeats.length,
  };
}

function drawFittedText(
  doc: PDFKit.PDFDocument,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  maxHeight: number,
  initialFontSize = 13,
  minFontSize = 8
) {
  let fontSize = initialFontSize;

  doc.fontSize(fontSize);

  while (fontSize > minFontSize) {
    const height = doc.heightOfString(text, {
      width: maxWidth,
    });

    if (height <= maxHeight) break;

    fontSize -= 0.5;
    doc.fontSize(fontSize);
  }

  doc.text(text, x, y, {
    width: maxWidth,
    align: 'left',
  });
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

async function drawTicketBody(
  doc: any,
  product: TicketProductInfo,
  qrBuffer: Buffer,
  bookingRef: string,
  customerName: string,
  currencyCode: string,
  paymentDate: string
): Promise<void> {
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
  const organiserName = String(product.event_organiser_name ?? '').trim();
  const hasOrganiserName = organiserName !== '' && organiserName !== '-';
  const eventTitleY = topSectionY + 50;
  const eventLabelY = topSectionY + 75;
  const eventDateY = topSectionY + 100;
  const atLabelY = topSectionY + 125;
  const screenNameY = topSectionY + 150;

  doc.save();

  /* ---------- LOGOS ---------- */

  const logoUrl = 'https://bmtkwotdjxt8.compat.objectstorage.ap-mumbai-1.oraclecloud.com/nuvio/uploads/images/dubai_opera_logo-1777214351541-340571561.png';
  try {
    const logoRes = await fetch(logoUrl);
    const logoBuffer = Buffer.from(await logoRes.arrayBuffer());
    doc.image(logoBuffer, 20, 18, { width: 85 });
  } catch (err) {
    console.error('Failed to load Dubai Opera logo:', err);
  }

  const seasonUrl = 'https://bmtkwotdjxt8.compat.objectstorage.ap-mumbai-1.oraclecloud.com/nuvio/uploads/images/season_25-26-1777214422248-430231773.png';
  try {
    const seasonRes = await fetch(seasonUrl);
    const seasonBuffer = Buffer.from(await seasonRes.arrayBuffer());
    doc.image(seasonBuffer, pageWidth - 85, 15, { width: 60 });
  } catch (err) {
    console.error('Failed to load season image:', err);
  }

  /* ---------- BACKGROUNDS ---------- */

  const arabesqueUrl = 'https://bmtkwotdjxt8.compat.objectstorage.ap-mumbai-1.oraclecloud.com/nuvio/uploads/images/arabesque_faded_100-1777214692031-758046440.png';
  try {
    const arabesqueRes = await fetch(arabesqueUrl);
    const arabesqueBuffer = Buffer.from(await arabesqueRes.arrayBuffer());
    doc.save();
    doc.opacity(0.4);
    doc.image(arabesqueBuffer, 10, topSectionY - 10, {
      width: pageWidth - 20,
    });
    doc.restore();
  } catch (err) {
    console.error('Failed to load arabesque image:', err);
  }

  /* ---------- TOP TEXT ---------- */

  doc.font('Helvetica-Bold').fontSize(13).fillColor(maroon)
    .text(customerName || 'Customer', marginX, topSectionY);

  doc.font('Helvetica').fontSize(12).fillColor(dark)
    .text('IS GOING TO', marginX, topSectionY + 25);

  doc.font('Helvetica-Bold').fontSize(13).fillColor(maroon)
    .text(product.product_name || '-', marginX, eventTitleY);

  doc.font('Helvetica').fontSize(12).fillColor(dark)
    .text('ON', marginX, eventLabelY);

  doc.font('Helvetica-Bold').fontSize(13).fillColor(maroon)
    .text(showDateTime, marginX, eventDateY);

  doc.font('Helvetica').fontSize(12).fillColor(dark)
    .text('AT', marginX, atLabelY);

  doc.font('Helvetica-Bold').fontSize(13).fillColor(maroon)
    .text(product.screen_name || '-', marginX, screenNameY);

  /* ---------- TICKET BOX (ROUNDED RESTORED) ---------- */

  const r = 15;

  doc.lineWidth(2).strokeColor('#2b2b2b');

  doc
    .moveTo(ticketX + r, ticketY)

    // top-left (kept exactly as requested)
    .arc(ticketX, ticketY, r, 0, Math.PI / 2)

    // left
    .lineTo(ticketX, ticketY + ticketHeight - r)

    // bottom-left (same style family as top-left, rotated)
    .arc(ticketX, ticketY + ticketHeight, r, -Math.PI / 2, 0)

    // bottom
    .lineTo(ticketX + ticketWidth - r, ticketY + ticketHeight)

    // bottom-right (same style family as top-left, rotated)
    .arc(ticketX + ticketWidth, ticketY + ticketHeight, r, Math.PI, -Math.PI / 2)

    // right
    .lineTo(ticketX + ticketWidth, ticketY + r)

    // top-right (same style family as top-left, rotated)
    .arc(ticketX + ticketWidth, ticketY, r, Math.PI / 2, Math.PI)

    // close top edge back to start
    .lineTo(ticketX + r, ticketY)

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

  /* ---------- LEFT SECTION (CONDITIONAL) ---------- */

  const leftPad = ticketX + 30;
  const leftSectionWidth = 65;

  const isZoneNull =
    product.zone_type === null ||
    String(product.zone_type ?? '').trim() === '' ||
    String(product.zone_type ?? '').toUpperCase() === 'NULL';

  const isOpenZone =
    String(product.zone_type ?? '').toUpperCase() === 'OPEN';

  if (isZoneNull) {
    // CENTERED TICKET COUNT BLOCK

    const centerY = ticketY + ticketHeight / 2;

    doc.font('Helvetica-Bold')
      .fontSize(12)
      .fillColor(dark)
      .text('TICKETS', leftPad, centerY - 20, {
        width: leftSectionWidth,
        align: 'center',
      });

    doc.font('Helvetica-Bold')
      .fontSize(22)
      .fillColor(maroon)
      .text(String(product.ticket_count ?? 1), leftPad, centerY + 2, {
        width: leftSectionWidth,
        align: 'center',
      });

  } else {
    // NORMAL LEFT SECTION

    const boxWidthDoor = 100;
    const boxHeightDoor = 30;
    const boxWidthSection = 90;
    const boxHeightSection = 30;

    doc.font('Helvetica-Bold').fontSize(11).fillColor(dark)
      .text('DOOR', leftPad, ticketY + 20);

    doc.font('Helvetica-Bold').fillColor(maroon);

    drawFittedText(
      doc,
      product.gate_name || '-',
      leftPad,
      ticketY + 38,
      boxWidthDoor,
      boxHeightDoor
    );

    doc.font('Helvetica-Bold').fontSize(11).fillColor(dark)
      .text('SECTION', leftPad, ticketY + 70);

    doc.font('Helvetica-Bold').fillColor(maroon);

    drawFittedText(
      doc,
      product.zone_name || '-',
      leftPad,
      ticketY + 88,
      boxWidthSection,
      boxHeightSection
    );

    // Seat / Count logic
    doc.fontSize(11).fillColor(dark)
      .text(isOpenZone ? 'SEATS' : 'SEAT', leftPad, ticketY + 140);

    const seatStartY = ticketY + 158;
    const seatLineHeight = 16;

    doc.fontSize(13).fillColor(maroon);

    if (isOpenZone) {
      doc.text(String(product.ticket_count ?? 1), leftPad, seatStartY);
    } else {
      const seatData = formatSeats(product.seats);

      seatData.rows.forEach((seatRow, rowIndex) => {
        doc.text(seatRow, leftPad, seatStartY + rowIndex * seatLineHeight);
      });

      if (seatData.hiddenSeatCount > 0) {
        const badgeText = `+${seatData.hiddenSeatCount}`;
        const lastRowIndex = seatData.rows.length - 1;
        const badgeY = seatStartY + lastRowIndex * seatLineHeight;
        const badgeX = leftPad + doc.widthOfString(seatData.rows[lastRowIndex]) + 8;
        const badgePaddingX = 4;
        const badgeHeight = 14;
        const badgeWidth = doc.widthOfString(badgeText) + badgePaddingX * 2;

        doc.save();
        doc.roundedRect(badgeX - badgePaddingX, badgeY - 1, badgeWidth, badgeHeight, 3).fill(maroon);
        doc.fillColor('#ffffff').text(badgeText, badgeX, badgeY, { lineBreak: false });
        doc.restore();
      }
    }
  }

  /* ---------- CENTER ---------- */

  const centreWidth = 240;
  const centreLeft = centerX - centreWidth / 2;

  if (hasOrganiserName) {
    doc.font('Helvetica-Bold').fontSize(14).fillColor(maroon)
      .text(organiserName, centreLeft, ticketY + 16, { width: centreWidth, align: 'center' });

    doc.font('Helvetica').fontSize(14).fillColor('#000')
      .text('Presents', centreLeft, ticketY + 36, { width: centreWidth, align: 'center' });
  }

  doc.font('Helvetica-Bold').fontSize(13).fillColor(maroon)
    .text(product.product_name || '-', centreLeft, ticketY + 56, { width: centreWidth, align: 'center' });

  doc.font('Helvetica-Bold').fontSize(13).fillColor('#000')
    .text('Show Start Time', centreLeft, ticketY + 84, { width: centreWidth, align: 'center' });

  doc.font('Helvetica-Bold').fontSize(13).fillColor(maroon)
    .text(showDateTime, centreLeft, ticketY + 104, { width: centreWidth, align: 'center' });

  doc.font('Helvetica').fontSize(9).fillColor('#000')
    .text('The doors will open 30 minutes prior to the show start time',
      centreLeft - 10, ticketY + 128,
      { width: centreWidth + 20, align: 'center' });

  doc.font('Helvetica').fontSize(9).fillColor('red')
    .text('Late comers will not be allowed in after the show has begun',
      centreLeft - 10, ticketY + 140,
      { width: centreWidth + 20, align: 'center' });

  doc.font('Helvetica-Bold').fontSize(13).fillColor('#000')
    .text('OUR DEAR GUEST', centreLeft, ticketY + 160, { width: centreWidth, align: 'center' });

  doc.font('Helvetica-Bold').fontSize(14).fillColor(maroon)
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
    .text(currencyCode, rightPad, ticketY + 164, { width: rightWidth, align: 'center' });

  doc.fontSize(13).fillColor(maroon)
    .text(product.total_price.toFixed(2), rightPad, ticketY + 182, { width: rightWidth, align: 'center' });

  /* ---------- FOOTER ---------- */

  const metaY = ticketY + ticketHeight + 8;

  function formatPurchaseDate(dateStr: string): string {
    if (!dateStr) return '-';

    // Try parsing multiple formats
    const parsed = moment(dateStr, [
      'DD/MMMM/YYYY',  // 30/April/2026
      'YYYY-MM-DD',    // 2026-04-30
      moment.ISO_8601
    ], true);

    if (!parsed.isValid()) return dateStr;

    return parsed.format('DD, MM, YYYY'); // 👉 final output
  }

  doc.font('Helvetica').fontSize(7).fillColor('#000')
    .text(`Booking No: ${bookingRef || '-'}`, 26, metaY);

  doc.text(`Purchased: ${formatPurchaseDate(paymentDate)}`, 26, metaY + 10);
  doc.text(`PAX: ${Math.max(1, Number(product.ticket_count) || 1)}`, 26, metaY + 20);

  /* ---------- POSTER ---------- */

  const posterY = pageHeight - 240;
  const posterWidth = pageWidth - 40;
  const posterX = (pageWidth - posterWidth) / 2;
  const rawThumbnail = product.event_thumbnail_url?.trim();

  const thumbnail = rawThumbnail
    ? `${process.env['BUCKET_HOST']}/${process.env['BUCKET_NAME']}/${rawThumbnail}`
    : null;

  if (thumbnail) {
    try {
      if (thumbnail.startsWith('http')) {
        const res = await fetch(thumbnail);
        const arrayBuffer = await res.arrayBuffer();

        const uint8 = new Uint8Array(arrayBuffer);
        let buffer: Buffer = Buffer.from(uint8);

        const contentType = res.headers.get('content-type');

        if (contentType?.includes('image/webp') || contentType?.includes('image/avif')) {
          buffer = await sharp(buffer).png().toBuffer();
        }

        doc.image(buffer, posterX, posterY, {
          width: posterWidth,
          align: 'center',
        });
      }
    } catch (err) { 
      // ignore error and continue
    }
  }



  doc.restore();
}

export async function generateTicketPDFOpera(ticketData: TicketPdfInput): Promise<Buffer> {
  const products = Array.isArray(ticketData?.eventProductInfo) ? ticketData.eventProductInfo : [];
  const qrText = ticketData?.bookingRef || 'ticket';
  const qrBuffer = await loadQrBuffer(qrText);

  return new Promise<Buffer>(async (resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0 });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    if (products.length === 0) {
      await drawTicketBody(
        doc,
        {
          product_name: ticketData?.showTitle || 'Booking Confirmed',
          product_class: ticketData?.ticketSummary || '-',
          event_date: ticketData?.paymentDate || '-',
          event_start_time: '-',
          seats: [],
          gate_name: '-',
          zone_name: '-',
          screen_name: '-',
          total_price: 0,
          event_organiser_name: '-',
          ticket_count: 1,
          event_thumbnail_url: null,
          zone_type: '-',
        },
        qrBuffer,
        ticketData?.bookingRef,
        ticketData?.customerName,
        ticketData?.currency,
        ticketData?.paymentDate
      );
      doc.end();
      return;
    }

    for (let index = 0; index < products.length; index++) {
      const product = products[index]!;

      if (index > 0) {
        doc.addPage({ size: 'A4', margin: 0 });
      }

      await drawTicketBody(
        doc,
        product,
        qrBuffer,
        ticketData?.bookingRef,
        ticketData?.customerName,
        ticketData?.currency,
        ticketData.paymentDate
      );
    }

    doc.end();
  });
}
