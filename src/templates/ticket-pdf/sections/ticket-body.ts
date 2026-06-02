import moment from 'moment';
import { COLORS } from '../constants';
import { fetchImageBuffer } from '../utils/fetch-image';
import { walletLogo } from '../assets/urls';
import { TicketProductInfo } from '../types';

const {
  maroon,
  dark,
  border,
} = COLORS;

export async function drawTicketBody(
  doc: any,
  product: TicketProductInfo,
  qrBuffer: Buffer,
  bookingRef: string,
  customerName: string,
  currencyCode: string,
): Promise<number> {

  const pageWidth =
    doc.page.width;

  /* ------------------------------------------------------------------ */
  /* Banner                                                             */
  /* ------------------------------------------------------------------ */

  const bannerTop = 88;

  const bannerHeight = 175;

  let currentY = bannerTop;

  const rawThumbnail =
    product.event_thumbnail_url?.trim();

  const thumbnail =
    rawThumbnail &&
    process.env['BUCKET_HOST'] &&
    process.env['BUCKET_NAME']
      ? `${process.env['BUCKET_HOST']}/${process.env['BUCKET_NAME']}/${rawThumbnail}`
      : null;

  if (thumbnail) {
    try {
      const thumbnailBuffer =
        await fetchImageBuffer(
          thumbnail,
        );

      if (thumbnailBuffer) {
        const ticketWidth =
          pageWidth - 72;

        const bannerWidth =
          ticketWidth;

        const bannerX =
          (pageWidth - bannerWidth) / 2;

        doc.image(
          thumbnailBuffer,
          bannerX,
          bannerTop,
          {
            fit: [
              bannerWidth,
              bannerHeight,
            ],
            align: 'center',
            valign: 'center',
          },
        );

        currentY =
          bannerTop +
          bannerHeight +
          10;
      }
    } catch (err) {
      console.error(err);
    }
  }

  /* ------------------------------------------------------------------ */
  /* Ticket Container                                                   */
  /* ------------------------------------------------------------------ */

  const ticketWidth =
    pageWidth - 72;

  const ticketHeight = 195;

  const ticketX =
    (pageWidth - ticketWidth) / 2;

  const ticketY =
    currentY + 8;

  const perforationX =
    ticketX +
    ticketWidth -
    155;

  const r = 20;

  const notchRadius = 10;

  const notchCurve = 8;

  const notchTopY =
    ticketY + 8;

  const notchBottomY =
    ticketY +
    ticketHeight -
    8;

  doc.save();

  doc
    .lineWidth(1.2)
    .strokeColor(border);

  doc.moveTo(
    ticketX + r,
    ticketY,
  );

  doc.arc(
    ticketX,
    ticketY,
    r,
    0,
    Math.PI / 2,
  );

  doc.lineTo(
    ticketX,
    ticketY +
      ticketHeight -
      r,
  );

  doc.arc(
    ticketX,
    ticketY +
      ticketHeight,
    r,
    -Math.PI / 2,
    0,
  );

  doc.lineTo(
    perforationX -
      notchRadius,
    ticketY + ticketHeight,
  );

  doc.arc(
    perforationX,
    ticketY + ticketHeight,
    notchRadius,
    Math.PI,
    0,
    false,
  );

  doc.lineTo(
    ticketX +
      ticketWidth -
      r,
    ticketY + ticketHeight,
  );

  doc.arc(
    ticketX + ticketWidth,
    ticketY + ticketHeight,
    r,
    Math.PI,
    -Math.PI / 2,
  );

  doc.lineTo(
    ticketX + ticketWidth,
    ticketY + r,
  );

  doc.arc(
    ticketX + ticketWidth,
    ticketY,
    r,
    Math.PI / 2,
    Math.PI,
  );

  doc.lineTo(
    perforationX +
      notchRadius +
      notchCurve,
    ticketY,
  );

  doc.lineTo(
    perforationX +
      notchRadius,
    ticketY,
  );

  doc.arc(
    perforationX,
    ticketY,
    notchRadius,
    0,
    Math.PI,
    false,
  );

  doc.lineTo(
    ticketX + r,
    ticketY,
  );

  doc.stroke();

  /* ------------------------------------------------------------------ */
  /* Capsule Perforation                                                */
  /* ------------------------------------------------------------------ */

  const capsuleCount = 7;

  const capsuleH = 13;

  const capsuleW = 4;

  const perfStartY =
    notchTopY +
    notchRadius +
    8;

  const perfEndY =
    notchBottomY -
    notchRadius -
    8;

  const usableH =
    perfEndY - perfStartY;

  const capsuleGap =
    (
      usableH -
      capsuleCount *
        capsuleH
    ) /
    (capsuleCount - 1);

  for (
    let i = 0;
    i < capsuleCount;
    i++
  ) {
    const cy =
      perfStartY +
      i *
        (capsuleH + capsuleGap);

    doc
      .roundedRect(
        perforationX -
          capsuleW / 2,
        cy,
        capsuleW,
        capsuleH,
        capsuleW / 2,
      )
      .stroke();
  }

  /* ------------------------------------------------------------------ */
  /* Left Content                                                       */
  /* ------------------------------------------------------------------ */

  const leftX =
    ticketX + 26;

  const eventName =
    (
      product.product_name || '-'
    ).trim();

  const eventNameLength =
    eventName.length;

  /* -------------------------------------------------- */
  /* Dynamic Font Size                                  */
  /* -------------------------------------------------- */

  let eventNameFontSize = 17;

  if (eventNameLength > 90) {
    eventNameFontSize = 9;
  } else if (
    eventNameLength > 75
  ) {
    eventNameFontSize = 10;
  } else if (
    eventNameLength > 60
  ) {
    eventNameFontSize = 11;
  } else if (
    eventNameLength > 45
  ) {
    eventNameFontSize = 12;
  } else if (
    eventNameLength > 38
  ) {
    eventNameFontSize = 14;
  }

  /* -------------------------------------------------- */
  /* Dynamic Line Count Estimate                        */
  /* -------------------------------------------------- */

  let eventNameLines = 1;

  if (eventNameLength > 90) {
    eventNameLines = 4;
  } else if (
    eventNameLength > 65
  ) {
    eventNameLines = 3;
  } else if (
    eventNameLength > 38
  ) {
    eventNameLines = 2;
  }

  /* -------------------------------------------------- */
  /* Dynamic Y Position                                 */
  /* -------------------------------------------------- */

  let eventNameY =
    ticketY + 18;

  if (eventNameLines === 2) {
    eventNameY =
      ticketY + 15;
  }

  if (eventNameLines === 3) {
    eventNameY =
      ticketY + 12;
  }

  if (eventNameLines >= 4) {
    eventNameY =
      ticketY + 10;
  }
  /* -------------------------------------------------- */
  /* Event Name                                         */
  /* -------------------------------------------------- */

  doc
    .font('Montserrat-Bold')
    .fontSize(eventNameFontSize)
    .fillColor(maroon)
    .text(
      eventName,
      leftX,
      eventNameY,
      {
        width: 300,
        height: 58,
        lineGap: -1,
        ellipsis: true,
      },
    );

  /* -------------------------------------------------- */
  /* Customer Label Position                            */
  /* -------------------------------------------------- */

  const customerLabelY = eventNameY + eventNameLines * (eventNameFontSize + 2) + (eventNameLines === 1 ? 10: 2);

  doc
    .font('Montserrat-Medium')
    .fontSize(8.5)
    .fillColor(dark)
    .text(
      'Our Dear Guest',
      leftX,
      customerLabelY,
    );

  doc
    .font('Montserrat-Bold')
    .fontSize(15)
    .fillColor(maroon)
    .text(
      customerName || '-',
      leftX,
      customerLabelY + 12,
    );

/* ------------------------------------------------------------------ */
/* Details Grid                                                       */
/* ------------------------------------------------------------------ */

const detailsTop =
  ticketY + 96;

const leftColX =
  leftX;

const rightColX =
  leftX + 142;

const parsedEventTime = moment(
  product.event_start_time,
  'ddd, DD MMM, YYYY hh:mm A',
  true,
);

const eventDate =
  parsedEventTime.format(
    'MMMM D, h:mmA',
  );

const doorOpenTime =
  parsedEventTime
    .clone()
    .subtract(30, 'minutes')
    .format('h:mmA');

function drawDetail(
  label: string,
  value: string,
  x: number,
  y: number,
  width = 145,
  labelSize = 7,
  valueSize = 12,
) {

  doc
    .font('Montserrat-Medium')
    .fontSize(labelSize)
    .fillColor(dark)
    .text(label, x, y, {
      width,
    });

  doc
    .font('Montserrat-Bold')
    .fontSize(valueSize)
    .fillColor(maroon)
    .text(
      value || '-',
      x,
      y + 8,
      {
        width,
        lineBreak: false,
      },
    );
}

/* ------------------------------------------------------------------ */
/* Dynamic Layout Logic                                               */
/* ------------------------------------------------------------------ */

const gateName =
  product.gate_name?.trim();

const zoneName =
  product.zone_name?.trim();

const zoneType =
  product.zone_type?.trim();

const seatValue =
  zoneType?.toUpperCase() ===
  'OPEN'
    ? String(
        product.ticket_count,
      )
    : product.seats?.join(
        ', ',
      ) || '-';

const priceValue = Number(
  product.total_price || 0,
).toLocaleString(
  'en-US',
  {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  },
);

/* ------------------------------------------------------------------ */
/* If zone_type is NULL                                               */
/* Only hide Gate / Zone / Seat                                       */
/* Keep Event Date, Doors Open & Price visible                        */
/* ------------------------------------------------------------------ */

if (!zoneType) {
  const centerY =
    detailsTop + 28;

  /* Left Side */

  doc
    .font('Montserrat-Medium')
    .fontSize(11)
    .fillColor(dark)
    .text(
      'Tickets',
      leftColX,
      centerY,
    );

  doc
    .font('Montserrat-Bold')
    .fontSize(19)
    .fillColor(maroon)
    .text(
      String(
        product.ticket_count || 0,
      ),
      leftColX,
      centerY + 16,
    );

  /* Right Side */

  drawDetail(
    'Event Date & Time',
    eventDate,
    rightColX,
    centerY - 14,
  );

  drawDetail(
    'Doors open',
    doorOpenTime,
    rightColX,
    centerY + 14,
  );

  drawDetail(
    currencyCode || 'AED',
    priceValue,
    rightColX,
    centerY + 42,
  );
}

/* ------------------------------------------------------------------ */
/* Full Layout                                                        */
/* ------------------------------------------------------------------ */

else {
  const leftDetails: {
    label: string;
    value: string;
  }[] = [];

  /* Add only available fields */

  if (gateName) {
    leftDetails.push({
      label: 'Door',
      value: gateName,
    });
  }

  if (zoneName) {
    leftDetails.push({
      label: 'Section',
      value: zoneName,
    });
  }

  leftDetails.push({
    label:
      zoneType?.toUpperCase() ===
      'OPEN'
        ? 'Tickets'
        : 'Seat',
    value: seatValue,
  });

  /* -------------------------------------------------------------- */
  /* Vertical Centering Logic                                       */
  /* -------------------------------------------------------------- */

  const rowGap = 28;

  let startY = detailsTop;

  /*
    3 rows => normal
    2 rows => centered
    1 row => more centered
  */

  if (leftDetails.length === 2) {
    startY =
      detailsTop + 14;
  }

  if (leftDetails.length === 1) {
    startY =
      detailsTop + 28;
  }

  /* -------------------------------------------------------------- */
  /* Draw Left Side                                                 */
  /* -------------------------------------------------------------- */

  leftDetails.forEach(
    (item, index) => {
      drawDetail(
        item.label,
        item.value,
        leftColX,
        startY +
          index * rowGap,
      );
    },
  );

  /* -------------------------------------------------------------- */
  /* Draw Right Side                                                */
  /* -------------------------------------------------------------- */

  drawDetail(
    'Event Date & Time',
    eventDate,
    rightColX,
    detailsTop,
  );

  drawDetail(
    'Doors open',
    doorOpenTime,
    rightColX,
    detailsTop + 28,
  );

  drawDetail(
    currencyCode || 'AED',
    priceValue,
    rightColX,
    detailsTop + 56,
  );
}

  /* ------------------------------------------------------------------ */
  /* Right Side                                                         */
  /* ------------------------------------------------------------------ */

  const rightSectionWidth = 98;

  const rightX =
    perforationX +
    (
      ticketX +
      ticketWidth -
      perforationX -
      rightSectionWidth
    ) /
      2;

  /* Badge */

  const badgeWidth = 70;

  const badgeX =
    rightX +
    (
      rightSectionWidth -
      badgeWidth
    ) /
      2;

  doc
    .roundedRect(
      badgeX,
      ticketY + 20,
      badgeWidth,
      17,
      5,
    )
    .fill(maroon);

  doc
    .font('Montserrat-Bold')
    .fontSize(7)
    .fillColor('#FFFFFF')
    .text(
      product.product_class ||
        'VIP',
      badgeX,
      ticketY + 25,
      {
        width: badgeWidth,
        align: 'center',
      },
    );

  /* QR */

  const qrSize = 72;

  const qrX =
    rightX +
    (
      rightSectionWidth -
      qrSize
    ) /
      2;

  doc.image(
    qrBuffer,
    qrX,
    ticketY + 50,
    {
      width: qrSize,
    },
  );

  /* Booking Ref */

  doc
    .font('Montserrat-Bold')
    .fontSize(6)
    .fillColor(maroon)
    .text(
      bookingRef || '-',
      rightX,
      ticketY + 125,
      {
        width:
          rightSectionWidth,
        align: 'center',
      },
    );

  /* Wallet Button */

  const walletWidth = 100;

  const walletX =
    rightX +
    (
      rightSectionWidth -
      walletWidth
    ) /
      2;

  const walletY =
    ticketY + 142;

  doc
    .roundedRect(
      walletX,
      walletY,
      walletWidth,
      30,
      7,
    )
    .fill(maroon);

  try {
    const walletBuffer =
      await fetchImageBuffer(
        walletLogo,
      );

    if (walletBuffer) {
      doc.image(
        walletBuffer,
        walletX + 7,
        walletY + 7,
        {
          width: 14,
        },
      );
    }
  } catch (err) {
    console.error(err);
  }

  doc
    .font('Montserrat-Medium')
    .fontSize(6)
    .fillColor('#FFFFFF')
    .text(
      'Add to',
      walletX + 27,
      walletY + 4,
    );

  doc
    .font('Montserrat-SemiBold')
    .fontSize(9.5)
    .fillColor('#FFFFFF')
    .text(
      'Apple Wallet',
      walletX + 27,
      walletY + 13,
    );

  doc.restore();

  return ticketY + ticketHeight;
}