import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import moment from 'moment';
import sharp from 'sharp';
import path from 'node:path';

type TicketProductInfo = {
  product_name: string;
  product_class: string;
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

/* -------------------------------------------------------------------------- */
/*                                   URLS                                     */
/* -------------------------------------------------------------------------- */

const operaLogo =
  'https://bmtkwotdjxt8.compat.objectstorage.ap-mumbai-1.oraclecloud.com/nuvio/uploads/images/opera-logo-1779091322585-558383230.png';
const seasonImage =
  'https://bmtkwotdjxt8.compat.objectstorage.ap-mumbai-1.oraclecloud.com/nuvio/uploads/images/group-1000005283-1779091398062-759441747.png';
const americalExpressLogo =
  'https://bmtkwotdjxt8.compat.objectstorage.ap-mumbai-1.oraclecloud.com/nuvio/uploads/images/image-76-1779101552890-36399199.png';
const hsbcLogo =
  'https://bmtkwotdjxt8.compat.objectstorage.ap-mumbai-1.oraclecloud.com/nuvio/uploads/images/image-77-1-1779101667108-578564332.png';
const amouageLogo =
  'https://bmtkwotdjxt8.compat.objectstorage.ap-mumbai-1.oraclecloud.com/nuvio/uploads/images/image-78-1779101705064-354448602.png';
const americanHospitalLogo =
  'https://bmtkwotdjxt8.compat.objectstorage.ap-mumbai-1.oraclecloud.com/nuvio/uploads/images/image-80-1779101745491-563687833.png';
const vanClifLogo =
  'https://bmtkwotdjxt8.compat.objectstorage.ap-mumbai-1.oraclecloud.com/nuvio/uploads/images/group-1779101794804-44015822.png';

/* ============================================================ */

/* -------------------------------------------------------------------------- */
/*                              IMAGE FETCHER                                 */
/* -------------------------------------------------------------------------- */

async function fetchImageBuffer(url: string): Promise<Buffer | null> {
  try {
    const response = await fetch(url);

    if (!response.ok) {
      return null;
    }

    const arrayBuffer = await response.arrayBuffer();

    let buffer: Buffer = Buffer.from(
      new Uint8Array(arrayBuffer),
    );

    const contentType = response.headers.get('content-type');

    if (
      contentType?.includes('webp') ||
      contentType?.includes('avif')
    ) {
      buffer = await sharp(buffer).png().toBuffer();
    }

    return buffer;
  } catch (error) {
    console.error('Image fetch failed:', error);
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/*                                   QR CODE                                  */
/* -------------------------------------------------------------------------- */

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

/* -------------------------------------------------------------------------- */
/*                               MAIN DRAW BODY                               */
/* -------------------------------------------------------------------------- */

async function drawTicketBody(
  doc: any,
  product: TicketProductInfo,
  qrBuffer: Buffer,
  bookingRef: string,
  customerName: string,
  currencyCode: string,
): Promise<void> {
  const pageWidth  = doc.page.width;
  const pageHeight = doc.page.height; // A4 = 841.89 pts

  /* ---------------------------------------------------------------------- */
  /*  PARTNER STRIP — pinned to absolute bottom; calculated first so the    */
  /*  rest of the layout can flow freely above it.                           */
  /* ---------------------------------------------------------------------- */
  const PARTNER_H        = 88;   // total height of the partner strip
  const PARTNER_MARGIN_B = 10;   // gap from page bottom edge
  const partnerSectionY  = pageHeight - PARTNER_H - PARTNER_MARGIN_B;

  /* ---------------------------------------------------------------------- */
  /*                                HEADER                                  */
  /* ---------------------------------------------------------------------- */

  const headerTop = 18;

  try {
    const logoBuffer = await fetchImageBuffer(operaLogo);
    if (logoBuffer) doc.image(logoBuffer, 24, headerTop, { width: 65 });
  } catch (err) { console.error(err); }

  try {
    const seasonBuffer = await fetchImageBuffer(seasonImage);
    if (seasonBuffer) doc.image(seasonBuffer, pageWidth - 58, headerTop, { width: 30 });
  } catch (err) { console.error(err); }

  /* ---------------------------------------------------------------------- */
  /*                            EVENT THUMBNAIL                             */
  /* ---------------------------------------------------------------------- */

  const bannerTop    = 88;
  const bannerHeight = 175;
  let   currentY     = bannerTop;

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
      await fetchImageBuffer(thumbnail);

    if (thumbnailBuffer) {
      /* SAME WIDTH AS TICKET */
      const ticketWidth  = pageWidth - 72;

      const bannerWidth = ticketWidth;
      const bannerX =
        (pageWidth - bannerWidth) / 2;

      doc.image(
        thumbnailBuffer,
        bannerX,
        bannerTop,
        {
          fit: [bannerWidth, bannerHeight],
          align: 'center',
          valign: 'center',
        },
      );

      currentY =
        bannerTop + bannerHeight + 10;
    }
  } catch (err) {
    console.error(err);
  }
}

  /* ---------------------------------------------------------------------- */
  /*                               MAIN TICKET                              */
  /* ---------------------------------------------------------------------- */

  const walletLogo =
    'https://bmtkwotdjxt8.compat.objectstorage.ap-mumbai-1.oraclecloud.com/nuvio/uploads/images/logo-1779091425054-516673872.png';

  const maroon = '#7F1D2D';
  const dark   = '#2B2B2B';
  const border = '#8A1F2F';

  const ticketWidth  = pageWidth - 72;
  const ticketHeight = 195; // reduced from 232
  const ticketX      = (pageWidth - ticketWidth) / 2;
  const ticketY      = currentY + 8;

  const perforationX = ticketX + ticketWidth - 155;
  const r            = 20;
  const notchRadius  = 10;
  const notchCurve   = 8;
  const notchTopY    = ticketY + 8;
  const notchBottomY = ticketY + ticketHeight - 8;

  /* ── Ticket outline ── */
  doc.save();
  doc.lineWidth(1.2).strokeColor(border);

  doc.moveTo(ticketX + r, ticketY);
  doc.arc(ticketX, ticketY, r, 0,Math.PI / 2);
  doc.lineTo(ticketX, ticketY + ticketHeight - r);
  doc.arc(ticketX, ticketY + ticketHeight, r, -Math.PI / 2, 0);
  doc.lineTo(perforationX - notchRadius, ticketY + ticketHeight);
  doc.arc(perforationX, ticketY + ticketHeight, notchRadius, Math.PI, 0, false);
  doc.lineTo(ticketX + ticketWidth - r, ticketY + ticketHeight);
  doc.arc(ticketX + ticketWidth, ticketY + ticketHeight, r, Math.PI, -Math.PI / 2);
  doc.lineTo(ticketX + ticketWidth, ticketY + r);
  doc.arc(ticketX + ticketWidth, ticketY, r, Math.PI / 2,  Math.PI);
  doc.lineTo(perforationX + notchRadius + notchCurve, ticketY);
  doc.lineTo(perforationX + notchRadius, ticketY);
  doc.arc(perforationX, ticketY, notchRadius, 0, Math.PI, false);
  doc.lineTo(ticketX + r, ticketY);
  doc.stroke();

  /* ── Capsule perforation ── */
  const capsuleCount  = 7;
  const capsuleH      = 13;
  const capsuleW      = 4;
  const perfStartY    = notchTopY  + notchRadius + 8;
  const perfEndY      = notchBottomY - notchRadius - 8;
  const usableH       = perfEndY - perfStartY;
  const capsuleGap    = (usableH - capsuleCount * capsuleH) / (capsuleCount - 1);

  for (let i = 0; i < capsuleCount; i++) {
    const cy = perfStartY + i * (capsuleH + capsuleGap);
    doc.roundedRect(perforationX - capsuleW / 2, cy, capsuleW, capsuleH, capsuleW / 2).stroke();
  }

  /* ── Left content ── */
  const leftX = ticketX + 26;

  doc.font('Montserrat-Bold').fontSize(17).fillColor(maroon)
     .text(product.product_name || '-', leftX, ticketY + 18, { width: 258, height: 38, lineGap: -2 });

  doc.font('Montserrat-Medium').fontSize(8.5).fillColor(dark)
     .text('Our Dear Guest', leftX, ticketY + 50);

  doc.font('Montserrat-Bold').fontSize(15).fillColor(maroon)
     .text(customerName || '-', leftX, ticketY + 62);

  /* ── Details grid ── */
  const detailsTop = ticketY + 96;
  const leftColX   = leftX;
  const rightColX  = leftX + 142;
  const labelSize  = 7;
  const valueSize  = 12;

  const eventDate    = moment(product.event_start_time).format('MMMM D, h:mmA');
  const doorOpenTime = moment(product.event_start_time).subtract(30, 'minutes').format('h:mmA');

  function drawDetail(label: string, value: string, x: number, y: number, width = 128) {
    doc.font('Montserrat-Medium').fontSize(labelSize).fillColor(dark).text(label, x, y, { width });
    doc.font('Montserrat-Bold').fontSize(valueSize).fillColor(maroon)
       .text(value || '-', x, y + 8, { width, lineBreak: false });
  }

  drawDetail('Door',              product.gate_name || '-',  leftColX,  detailsTop);
  drawDetail('Event Date & Time', eventDate,                 rightColX, detailsTop);
  drawDetail('Section',           product.zone_name || '-',  leftColX,  detailsTop + 28);
  drawDetail('Doors open',        doorOpenTime,              rightColX, detailsTop + 28);
  drawDetail(
    'Seat',
    product.zone_type?.toUpperCase() === 'OPEN'
      ? String(product.ticket_count)
      : product.seats?.join(', ') || '-',
    leftColX, detailsTop + 56,
  );
  drawDetail(
    currencyCode || 'AED',
    Number(product.total_price || 0).toLocaleString('en-US', {
      minimumFractionDigits: 2, maximumFractionDigits: 2,
    }),
    rightColX, detailsTop + 56,
  );

  /* ── Right side ── */
  const rightSectionWidth = 98;
  const rightX = perforationX + (ticketX + ticketWidth - perforationX - rightSectionWidth) / 2;

  // Badge
  const badgeWidth = 70;
  const badgeX     = rightX + (rightSectionWidth - badgeWidth) / 2;
  doc.roundedRect(badgeX, ticketY + 11, badgeWidth, 17, 5).fill(maroon);
  doc.font('Montserrat-Bold').fontSize(7).fillColor('#FFFFFF')
     .text(product.product_class || 'VIP', badgeX, ticketY + 16, { width: badgeWidth, align: 'center' });

  // QR
  const qrSize = 72;
  const qrX    = rightX + (rightSectionWidth - qrSize) / 2;
  doc.image(qrBuffer, qrX, ticketY + 34, { width: qrSize });

  // Booking ref
  doc.font('Montserrat-Bold').fontSize(6).fillColor(maroon)
     .text(bookingRef || '-', rightX, ticketY + 110, { width: rightSectionWidth, align: 'center' });

  // Apple Wallet button
  const walletWidth = 100;
  const walletX     = rightX + (rightSectionWidth - walletWidth) / 2;
  const walletY     = ticketY + 142;
  doc.roundedRect(walletX, walletY, walletWidth, 30, 7).fill(maroon);

  try {
    const walletBuffer = await fetchImageBuffer(walletLogo);
    if (walletBuffer) doc.image(walletBuffer, walletX + 7, walletY + 7, { width: 14 });
  } catch (err) { console.error(err); }

  doc.font('Montserrat-Medium').fontSize(6).fillColor('#FFFFFF').text('Add to', walletX + 27, walletY + 4);
  doc.font('Montserrat-SemiBold').fontSize(9.5).fillColor('#FFFFFF').text('Apple Wallet', walletX + 27, walletY + 13);

  doc.restore();

  /* ---------------------------------------------------------------------- */
  /*                   INFORMATION SECTION       */
  /* ---------------------------------------------------------------------- */

  const infoSectionY  = ticketY + ticketHeight + 14;
  const infoBoxX      = 38;
  const infoBoxWidth  = pageWidth - 76;
  const infoBoxHeight = 200;

  doc.lineWidth(1).strokeColor(border)
     .roundedRect(infoBoxX, infoSectionY, infoBoxWidth, infoBoxHeight, 10)
     .stroke();

  /* Left */
  const leftInfoX = infoBoxX + 18;

  const badgeInfoX = leftInfoX;
  const badgeInfoY = infoSectionY + 13;
  const badgeInfoWidth = 138;
  const badgeInfoHeight = 22;

  doc
    .roundedRect(
      badgeInfoX,
      badgeInfoY,
      badgeInfoWidth,
      badgeInfoHeight,
      7,
    )
    .fill(maroon);

  doc
    .font('Montserrat-Bold')
    .fontSize(8.5)
    .fillColor('#FFFFFF')
    .text(
      'THIS IS YOUR E-TICKET',
      badgeInfoX,
      badgeInfoY + 6.8,
      {
        width: badgeInfoWidth,
        align: 'center',
        lineBreak: false,
      },
    );

  doc.font('Montserrat-Bold').fontSize(13).fillColor(maroon)
     .text('Event Information', leftInfoX, infoSectionY + 46);

  const infoDetailY = infoSectionY + 72;
  doc.font('Montserrat-Medium').fontSize(7.5).fillColor(maroon);
  doc.text(`• Venue: Dubai Opera, Downtown Dubai`,                              leftInfoX, infoDetailY,      { width: 215 });
  doc.text(`• Schedule: ${moment(product.event_start_time).format('dddd, MMM D, YYYY | h:mm A')}`,
                                                                                leftInfoX, infoDetailY + 18, { width: 215 });
  doc.text(`• Booking Ref: #${bookingRef}`,                                     leftInfoX, infoDetailY + 36, { width: 215 });

  /* Right */
  const rightInfoX = pageWidth / 2 + 14;

/* INFO TITLE */

const infoTitleX = rightInfoX;
const infoTitleY = infoSectionY + 20;

/* ICON CIRCLE */

doc
  .circle(
    infoTitleX + 6,
    infoTitleY + 6,
    5.5,
  )
  .lineWidth(1)
  .strokeColor(maroon)
  .stroke();

/* ICON "i" */

doc
  .font('Montserrat-Bold')
  .fontSize(7)
  .fillColor(maroon)
  .text(
    'i',
    infoTitleX + 4.7,
    infoTitleY + 1.8,
    {
      lineBreak: false,
    },
  );

/* TITLE */

doc
  .font('Montserrat-Bold')
  .fontSize(10)
  .fillColor(maroon)
  .text(
    'Important Information',
    infoTitleX + 16,
    infoTitleY + 1.2,
    {
      lineBreak: false,
    },
  );

  const bulletY   = infoSectionY + 36;
  const infoItems = [
    'Please arrive at least 30 minutes before the show begins',
    'Present your e-ticket (digital or printed) at the entrance',
    'Valid photo ID is required for entry',
    'Tickets are non-refundable and non-transferable',
  ];

  doc.font('Montserrat-Medium').fontSize(7).fillColor(maroon);
  infoItems.forEach((item, i) => {
    doc.text(`• ${item}`, rightInfoX, bulletY + i * 15, { width: 210 });
  });

  doc.font('Montserrat-Bold').fontSize(7).fillColor(maroon)
     .text('* Late comers will not be allowed in after the show has begun',
           rightInfoX, bulletY + 60, { width: 230 });

  // T&C QR
  const termsQrSize = 60;
  const termsQrX    = rightInfoX;
  const termsQrY    = infoSectionY + 115;
  doc.image(qrBuffer, termsQrX, termsQrY, { width: termsQrSize });
  doc.font('Montserrat-Medium').fontSize(5.5).fillColor(maroon)
     .text('Full set of Terms &\nConditions', termsQrX, termsQrY + 65, { width: 60, align: 'center' });

/* ---------------------------------------------------------------------- */
/*          PARTNER SECTION — always pinned to the bottom of the page     */
/* ---------------------------------------------------------------------- */

/* Move section upward with proper bottom margin */
const adjustedPartnerY = partnerSectionY - 34;

/* "Our Partners" heading */

doc
  .font('Montserrat-SemiBold')
  .fontSize(20)
  .fillColor(maroon)
  .text(
    'Our Partners',
    38,
    adjustedPartnerY,
    {
      width: pageWidth - 76,
      align: 'center',
    },
  );

/* Layout */

const ruleY = adjustedPartnerY + 34;

/* 4 equal columns */

const colCount = 4;
const colW = (pageWidth - 76) / colCount;

const labelRowY = ruleY + 8;
const logoRowY = ruleY + 28;

/* Reduce logo height slightly so bottom gets spacing */
const maxLogoH = PARTNER_H - 60;

async function drawPartnerCol(
  index: number,
  label: string,
  logoUrls: string[],
) {
  const colLeft = 38 + index * colW;

  const innerW = colW - 5;

  const slotW = Math.floor(innerW / logoUrls.length);

  /* Category label */

  doc
    .font('Montserrat-Medium')
    .fontSize(8)
    .fillColor(maroon)
    .text(
      label.toUpperCase(),
      colLeft + 5,
      labelRowY,
      {
        width: innerW,
        align: 'center',
        characterSpacing: 0.3,
      },
    );

  /* Brand logo(s) */

  for (let i = 0; i < logoUrls.length; i++) {
    try {
      const logoUrl = logoUrls[i];

      if (!logoUrl) continue;

      const buf = await fetchImageBuffer(
        logoUrl,
      );

      if (!buf) continue;

      const slotLeft =
        colLeft + 5 + i * slotW;

      doc.image(
        buf,
        slotLeft,
        logoRowY,
        {
          fit: [slotW - 4, maxLogoH],
          align: 'center',
          valign: 'center',
        },
      );
    } catch (err) {
      console.error(
        `Partner logo error [${label}]:`,
        err,
      );
    }
  }
}

await drawPartnerCol(
  0,
  'Official Partners',
  [americalExpressLogo, hsbcLogo],
);

await drawPartnerCol(
  1,
  'Fragrance Partner',
  [amouageLogo],
);

await drawPartnerCol(
  2,
  'Community Partner',
  [americanHospitalLogo],
);

await drawPartnerCol(
  3,
  'Ballet & Dance Sponsor',
  [vanClifLogo],
);
}

/* -------------------------------------------------------------------------- */
/*                              MAIN EXPORT                                   */
/* -------------------------------------------------------------------------- */

export async function generateTicketPDFOpera(
  ticketData: TicketPdfInput,
): Promise<Buffer> {
  const products = Array.isArray(ticketData?.eventProductInfo)
    ? ticketData.eventProductInfo
    : [];

  const qrText = ticketData?.bookingRef || 'ticket';

  const qrBuffer = await loadQrBuffer(qrText);

  return new Promise<Buffer>(async (resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 0,
    });

    doc.registerFont(
      'Montserrat-Medium',
      path.join(
        process.cwd(),
        'fonts',
        'Montserrat-Regular.ttf',
      ),
    );

    doc.registerFont(
      'Montserrat-Medium',
      path.join(
        process.cwd(),
        'fonts',
        'Montserrat-Medium.ttf',
      ),
    );

    doc.registerFont(
      'Montserrat-SemiBold',
      path.join(
        process.cwd(),
        'fonts',
        'Montserrat-SemiBold.ttf',
      ),
    );

    doc.registerFont(
      'Montserrat-Bold',
      path.join(
        process.cwd(),
        'fonts',
        'Montserrat-Bold.ttf',
      ),
    );

    const chunks: Buffer[] = [];

    doc.on('data', chunk => chunks.push(chunk));

    doc.on('end', () => {
      resolve(Buffer.concat(chunks));
    });

    doc.on('error', reject);

    for (let index = 0; index < products.length; index++) {
      const product = products[index]!;

      if (index > 0) {
        doc.addPage({
          size: 'A4',
          margin: 0,
        });
      }

      await drawTicketBody(
        doc,
        product,
        qrBuffer,
        ticketData.bookingRef,
        ticketData.customerName,
        ticketData.currency,
      );
    }

    doc.end();
  });
}