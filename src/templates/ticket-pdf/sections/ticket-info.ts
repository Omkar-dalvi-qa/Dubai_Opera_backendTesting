import moment from 'moment';
import { COLORS } from '../constants';
import { TicketProductInfo } from '../types';
import { fetchImageBuffer } from '../utils/fetch-image';
import { ticketInfoBorder } from '../assets/urls';

const {
  maroon,
  border,
} = COLORS;

export async function drawTicketInfo(
  doc: any,
  product: TicketProductInfo,
  qrBuffer: Buffer,
  bookingRef: string,
  ticketBodyEndY: number,
): Promise<void> {

  const pageWidth =
    doc.page.width;

  /* ------------------------------------------------------------------ */
  /* Positioning                                                        */
  /* ------------------------------------------------------------------ */

  const infoSectionY = ticketBodyEndY + 20;

  const infoBoxX = 38;

  const infoBoxWidth =
    pageWidth - 76;

  const infoBoxHeight = 200;

  /* ------------------------------------------------------------------ */
  /* Main Container                                                     */
  /* ------------------------------------------------------------------ */

  try {
    const infoBorderBuffer = await fetchImageBuffer(ticketInfoBorder);

    if (infoBorderBuffer) {
      doc.image(infoBorderBuffer, infoBoxX, infoSectionY, {
        width: infoBoxWidth,
        height: infoBoxHeight,
      });
    }
  } catch (err) {
    console.error('Failed to load ticket info border image:', err);

    // Optional fallback
    doc
      .lineWidth(0.5)
      .strokeColor(border)
      .roundedRect(
        infoBoxX,
        infoSectionY,
        infoBoxWidth,
        infoBoxHeight,
        5,
      )
      .stroke();
  }

  /* ------------------------------------------------------------------ */
  /* Left Section                                                       */
  /* ------------------------------------------------------------------ */

  const leftInfoX =
    infoBoxX + 18;

  const badgeInfoX =
    leftInfoX;

  const badgeInfoY =
    infoSectionY + 13;

  const badgeInfoWidth = 125;

  const badgeInfoHeight = 22;

  doc
    .roundedRect(
      badgeInfoX,
      badgeInfoY,
      badgeInfoWidth,
      badgeInfoHeight,
      4,
    )
    .fill(maroon);

  doc
    .font('Montserrat-Medium')
    .fontSize(8.5)
    .fillColor('#FFFFFF')
    .text(
      'THIS IS YOUR E-TICKET',
      badgeInfoX,
      badgeInfoY + 6,
      {
        width: badgeInfoWidth,
        align: 'center',
        lineBreak: false,
      },
    );

  /* ------------------------------------------------------------------ */
  /* Event Information                                                  */
  /* ------------------------------------------------------------------ */

  doc
    .font('Montserrat-SemiBold')
    .fontSize(13)
    .fillColor(maroon)
    .text(
      'Event Information',
      leftInfoX,
      infoSectionY + 46,
    );

  const infoDetailY =
    infoSectionY + 72;

  doc
    .font('Montserrat-Medium')
    .fontSize(7.5)
    .fillColor(maroon);

  doc.text(
    `• Venue: Dubai Opera, Downtown Dubai`,
    leftInfoX,
    infoDetailY,
    {
      width: 215,
    },
  );

  doc.text(
    `• Schedule: ${moment(
      product.event_start_time,
      "ddd, DD MMM, YYYY hh:mm A",
    ).format("dddd, MMMM D, YYYY | h:mm A")}`,
    leftInfoX,
    infoDetailY + 18,
    {
      width: 215,
    },
  );

  doc.text(
    `• Booking Ref: #${bookingRef}`,
    leftInfoX,
    infoDetailY + 36,
    {
      width: 215,
    },
  );

  /* ------------------------------------------------------------------ */
  /* Right Section                                                      */
  /* ------------------------------------------------------------------ */

  const rightInfoX =
    pageWidth / 2 + 14;

  /* ------------------------------------------------------------------ */
  /* Info Title                                                         */
  /* ------------------------------------------------------------------ */

  const infoTitleX =
    rightInfoX;

  const infoTitleY =
    infoSectionY + 15;

  /* Circle */

  doc
    .circle(
      infoTitleX + 6,
      infoTitleY + 6,
      5.5,
    )
    .lineWidth(1)
    .strokeColor(maroon)
    .stroke();

  /* i */

  doc
    .font('Montserrat-Bold')
    .fontSize(7)
    .fillColor(maroon)
    .text(
      'i',
      infoTitleX + 5.2,
      infoTitleY + 1.9,
      {
        lineBreak: false,
      },
    );

  /* Title */

  doc
    .font('Montserrat-SemiBold')
    .fontSize(10)
    .fillColor(maroon)
    .text(
      'Important Information',
      infoTitleX + 16,
      infoTitleY,
      {
        lineBreak: false,
      },
    );

  /* ------------------------------------------------------------------ */
  /* Bullet Points                                                      */
  /* ------------------------------------------------------------------ */

  const bulletY =
    infoSectionY + 36;

  const infoItems = [
    'Please arrive at least 30 minutes before the show begins',
    'Present your e-ticket (digital or printed) at the entrance',
    'Valid photo ID is required for entry',
    'Tickets are non-refundable and non-transferable',
  ];

  doc
    .font('Montserrat-Medium')
    .fontSize(7)
    .fillColor(maroon);

  infoItems.forEach(
    (item, i) => {
      doc.text(
        `• ${item}`,
        rightInfoX,
        bulletY + i * 15,
        {
          width: 210,
        },
      );
    },
  );

  doc
    .font('Montserrat-SemiBold')
    .fontSize(7)
    .fillColor(maroon)
    .text(
      '* Late comers will not be allowed in after the show has begun',
      rightInfoX,
      bulletY + 60,
      {
        width: 230,
      },
    );

  /* ------------------------------------------------------------------ */
  /* Terms QR                                                           */
  /* ------------------------------------------------------------------ */

  const termsQrSize = 60;

  const termsQrX =
    rightInfoX;

  const termsQrY =
    infoSectionY + 115;

  doc.image(
    qrBuffer,
    termsQrX,
    termsQrY,
    {
      width: termsQrSize,
    },
  );

  doc
    .font('Montserrat-Medium')
    .fontSize(5.5)
    .fillColor(maroon)
    .text(
      'Full set of Terms &\nConditions',
      termsQrX,
      termsQrY + 65,
      {
        width: 60,
        align: 'center',
      },
    );
}