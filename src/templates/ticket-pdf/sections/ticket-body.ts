import moment from 'moment';
import sharp from 'sharp';
import { COLORS } from '../constants';
import { fetchImageBuffer } from '../utils/fetch-image';
import { walletLogo, ticketBorder } from '../assets/urls';
import { TicketProductInfo } from '../types';
import { buildAppleCalendarIcsUrl } from '@/utils/calendarIcs';

const { maroon } = COLORS;

export async function drawTicketBody(
  doc: any,
  product: TicketProductInfo,
  qrBuffer: Buffer,
  bookingRef: string,
  customerName: string,
  currencyCode?: string | null,
): Promise<number> {
  const pageWidth = doc.page.width;

  const figmaTicketWidth = 2220;
  const figmaTicketHeight = 918;

  const ticketWidth = pageWidth - 72;
  const scale = ticketWidth / figmaTicketWidth;
  const ticketHeight = figmaTicketHeight * scale;

  const ticketX = (pageWidth - ticketWidth) / 2;
  const bannerTop = 98;
  const bannerHeight = 175;
  let currentY = bannerTop;

  const rawThumbnail = product.event_thumbnail_url?.trim();

  function fitTextToWidth(
    doc: any,
    text: string,
    maxWidth: number,
    startSize: number,
    minSize: number,
    fontName: string,
  ): number {
    let size = startSize;
    while (size > minSize) {
      doc.font(fontName).fontSize(size);
      const textWidth = doc.widthOfString(text);
      if (textWidth <= maxWidth) return size;
      size -= 1;
    }
    return minSize;
  }

  const thumbnail =
    rawThumbnail &&
    process.env['BUCKET_HOST'] &&
    process.env['BUCKET_NAME']
      ? `${process.env['BUCKET_HOST']}/${process.env['BUCKET_NAME']}/${rawThumbnail}`
      : null;

  if (thumbnail) {
    try {
      const thumbnailBuffer = await fetchImageBuffer(thumbnail);

      if (thumbnailBuffer) {
        const metadata = await sharp(thumbnailBuffer).metadata();
        const originalWidth = metadata.width ?? 1;
        const originalHeight = metadata.height ?? 1;
        const displayWidth = (originalWidth / originalHeight) * bannerHeight;
        const imageX = (pageWidth - displayWidth) / 2;
        const bannerRadius = 5;

        doc.save();

        doc
          .roundedRect(imageX, bannerTop, displayWidth, bannerHeight, bannerRadius)
          .clip();

        doc.image(thumbnailBuffer, imageX, bannerTop, {
          height: bannerHeight,
        });

        doc.restore();

        currentY = bannerTop + bannerHeight;
      }
    } catch (err) {
      console.error(err);
    }
  }

  const ticketY = currentY + 15;

  const sx = (n: number) => ticketX + n * scale;
  const sy = (n: number) => ticketY + n * scale;
  const ss = (n: number) => n * scale;

  // Stronger upward shift so it is actually visible
  const contentShiftY = -50 * scale;
  const cy = (n: number) => sy(n) + contentShiftY;

  const leftFrameX = sx(140.94);
  const leftFrameY = cy(143);
  const leftFrameW = ss(1137.49);

  const rightFrameX = sx(1524.31);
  const rightFrameY = cy(100);
  const rightFrameW = ss(520.77);

  doc.save();

  try {
    const ticketBorderBuffer = await fetchImageBuffer(ticketBorder);

    if (ticketBorderBuffer) {
      doc.image(ticketBorderBuffer, ticketX, ticketY, {
        width: ticketWidth,
        height: ticketHeight,
      });
    }
  } catch (err) {
    console.error('Failed to load ticket border image:', err);
  }

  /* ------------------------------------------------------------------ */
  /* Left content frame from Figma                                      */
  /* ------------------------------------------------------------------ */

  const eventName = (product.product_name || '-').trim();
  const customer = (customerName || '-').trim();

  doc
    .font('Optima-Medium')
    .fontSize(ss(80))
    .fillColor(maroon)
    .text(eventName, leftFrameX, leftFrameY, {
      width: leftFrameW,
      height: ss(196),
      lineGap: ss(6),
      ellipsis: true,
    });

  const guestLabelY = leftFrameY + ss(236);

  doc
    .font('Montserrat-Medium')
    .fontSize(ss(32))
    .fillColor(maroon)
    .text('Our Dear Guest', leftFrameX, guestLabelY, {
      width: leftFrameW,
      lineBreak: false,
    });

  doc
    .font('Optima-Medium')
    .fontSize(ss(80))
    .fillColor(maroon)
    .text(customer, leftFrameX, guestLabelY + ss(50), {
      width: leftFrameW,
      height: ss(84),
      ellipsis: true,
    });

  /* ------------------------------------------------------------------ */
  /* Details section from Figma                                         */
  /* ------------------------------------------------------------------ */

  const detailsTopY = leftFrameY + ss(398);

  const leftColX = leftFrameX;
  const rightColX = leftFrameX + ss(607);

  const labelSize = ss(32);
  const valueSize = ss(45);
  const rowGap = ss(134);
  const labelToValueGap = ss(42);

  const parsedEventTime = moment(
    product.event_start_time,
    'ddd, DD MMM, YYYY hh:mm A',
    true,
  );

  const eventDate = parsedEventTime.isValid()
    ? parsedEventTime.format('MMMM D, h:mmA')
    : '-';

  const doorOpenTime = parsedEventTime.isValid()
    ? parsedEventTime.clone().subtract(30, 'minutes').format('h:mmA')
    : '-';

  const gateName = product.gate_name?.trim() || '-';
  const zoneName = product.zone_name?.trim() || '-';
  const zoneType = product.zone_type?.trim();

  const seatValue =
    zoneType?.toUpperCase() === 'OPEN'
      ? String(product.ticket_count ?? 0)
      : product.seats?.join(', ') || '-';

  const priceValue = Number(product.total_price || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const drawFigmaDetail = (
    label: string,
    value: string,
    x: number,
    y: number,
    width: number,
  ) => {
    doc
      .font('Montserrat-Medium')
      .fontSize(labelSize)
      .fillColor(maroon)
      .text(label, x, y, {
        width,
        lineBreak: false,
        ellipsis: true,
      });

    doc
      .font('Montserrat-SemiBold')
      .fontSize(valueSize)
      .fillColor(maroon)
      .text(value || '-', x, y + labelToValueGap, {
        width,
        lineBreak: false,
        ellipsis: true,
      });
  };

  if (!zoneType) {
    drawFigmaDetail('Event Date & Time', eventDate, leftColX, detailsTopY, ss(562));
    drawFigmaDetail(
      'Auditorium Doors Open',
      doorOpenTime,
      leftColX,
      detailsTopY + rowGap,
      ss(562),
    );
    drawFigmaDetail(
      currencyCode ?? 'AED',
      priceValue,
      leftColX,
      detailsTopY + rowGap * 2,
      ss(533),
    );
  } else {
    drawFigmaDetail('Door', gateName, leftColX, detailsTopY, ss(562));
    drawFigmaDetail('Section', zoneName, leftColX, detailsTopY + rowGap, ss(562));
    drawFigmaDetail(
      zoneType.toUpperCase() === 'OPEN' ? 'Tickets' : 'Seat',
      seatValue,
      leftColX,
      detailsTopY + rowGap * 2,
      ss(562),
    );
    drawFigmaDetail('Event Date & Time', eventDate, rightColX, detailsTopY, ss(600));
    drawFigmaDetail('Doors open', doorOpenTime, rightColX, detailsTopY + rowGap, ss(533));
    drawFigmaDetail(
      currencyCode ?? 'AED',
      priceValue,
      rightColX,
      detailsTopY + rowGap * 2,
      ss(533),
    );
  }

  /* ------------------------------------------------------------------ */
  /* Right panel from Figma                                             */
  /* ------------------------------------------------------------------ */  

  const qrWrapX = rightFrameX;
  const qrWrapY = rightFrameY + ss(110);
  const qrWrapW = ss(521);
  const qrSize = ss(500);

  const badgeText = (product.product_class).trim();

  const badgeMinW = ss(278);
  const badgeMaxW = Math.min(ss(500), qrWrapW);
  const badgeH = ss(75);
  const badgePaddingX = ss(50);
  const badgeRadius = ss(16);

  doc.font('Montserrat-Medium').fontSize(ss(34));
  const naturalTextWidth = doc.widthOfString(badgeText);
  const requiredBadgeW = naturalTextWidth + badgePaddingX * 2;

  let finalBadgeW = Math.min(Math.max(badgeMinW, requiredBadgeW), badgeMaxW);

  let badgeFontSize = ss(34);
  const maxTextWidth = finalBadgeW - badgePaddingX * 2;

  if (naturalTextWidth > maxTextWidth) {
    badgeFontSize = fitTextToWidth(
      doc,
      badgeText,
      maxTextWidth,
      ss(34),
      ss(18),
      'Montserrat-Medium',
    );
  }

  const badgeX = qrWrapX + (qrWrapW - finalBadgeW) / 2;
  const badgeY = rightFrameY;

  doc
    .roundedRect(badgeX, badgeY, finalBadgeW, badgeH, badgeRadius)
    .fill(maroon);

  doc.font('Montserrat-Medium').fontSize(badgeFontSize);
  const badgeTextH = doc.currentLineHeight();

  doc
    .fillColor('#FFFFFF')
    .text(
      badgeText,
      badgeX + badgePaddingX,
      badgeY + (badgeH - badgeTextH) / 2,
      {
        width: finalBadgeW - badgePaddingX * 2,
        align: 'center',
        lineBreak: false,
        ellipsis: true,
      },
    );

  const qrX = qrWrapX + (qrWrapW - qrSize) / 2;
  const qrY = qrWrapY;

  doc.image(qrBuffer, qrX, qrY, {
    width: qrSize,
    height: qrSize,
  });

  const bookingRefY = rightFrameY + ss(636);

  doc
    .font('Montserrat-Medium')
    .fontSize(ss(34))
    .fillColor(maroon)
    .text(bookingRef || '-', qrX, bookingRefY, {
      width: ss(500),
      align: 'center',
      lineBreak: false,
      ellipsis: true,
    });

  const walletW = ss(426);
  const walletH = ss(119);
  const walletX = rightFrameX + (rightFrameW - walletW) / 2;
  const walletY = rightFrameY + ss(695);

  doc
    .roundedRect(walletX, walletY, walletW, walletH, ss(16))
    .fill(maroon);

  try {
    const walletBuffer = await fetchImageBuffer(walletLogo);

    if (walletBuffer) {
      const iconBoxW = ss(113);
      const iconBoxH = ss(96);
      const iconX = walletX + ss(21);
      const iconY = walletY + (walletH - iconBoxH) / 2;

      doc.image(walletBuffer, iconX, iconY, {
        fit: [iconBoxW, iconBoxH],
        align: 'center',
        valign: 'center',
      });
    }
  } catch (err) {
    console.error(err);
  }

  const walletTextX = walletX + ss(155);

  doc
    .font('Montserrat-Medium')
    .fontSize(ss(25))
    .fillColor('#FFFFFF')
    .text('Add to', walletTextX, walletY + ss(18), {
      width: ss(250),
      lineBreak: false,
    });

  doc
    .font('Montserrat-Bold')
    .fontSize(ss(35))
    .fillColor('#FFFFFF')
    .text('Apple Wallet', walletTextX, walletY + ss(53), {
      width: ss(250),
      lineBreak: false,
      ellipsis: true,
    });

  const appleCalendarUrl = buildAppleCalendarIcsUrl(
    product.ticket_qr_ref?.trim() ?? '',
  );

  if (appleCalendarUrl) {
    doc.link(walletX, walletY, walletW, walletH, appleCalendarUrl);
  }

  doc.restore();

  return ticketY + ticketHeight;
}