import moment from 'moment';
import { COLORS } from '../constants';
import { TicketProductInfo } from '../types';

const {
  maroon,
  border,
} = COLORS;

export async function drawTicketInfo(
  doc: any,
  product: TicketProductInfo,
  qrBuffer: Buffer,
  bookingRef: string,
): Promise<void> {

  const pageWidth =
    doc.page.width;

  /* ------------------------------------------------------------------ */
  /* Positioning                                                        */
  /* ------------------------------------------------------------------ */

  const bannerTop = 88;

  const bannerHeight = 175;

  const ticketHeight = 195;

  const infoSectionY =
    bannerTop +
    bannerHeight +
    10 +
    8 +
    ticketHeight +
    14;

  const infoBoxX = 38;

  const infoBoxWidth =
    pageWidth - 76;

  const infoBoxHeight = 200;

  /* ------------------------------------------------------------------ */
  /* Main Container                                                     */
  /* ------------------------------------------------------------------ */

  doc
    .lineWidth(1)
    .strokeColor(border)
    .roundedRect(
      infoBoxX,
      infoSectionY,
      infoBoxWidth,
      infoBoxHeight,
      10,
    )
    .stroke();

  /* ------------------------------------------------------------------ */
  /* Left Section                                                       */
  /* ------------------------------------------------------------------ */

  const leftInfoX =
    infoBoxX + 18;

  const badgeInfoX =
    leftInfoX;

  const badgeInfoY =
    infoSectionY + 13;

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

  /* ------------------------------------------------------------------ */
  /* Event Information                                                  */
  /* ------------------------------------------------------------------ */

  doc
    .font('Montserrat-Bold')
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
    ).format(
      'dddd, MMM D, YYYY | h:mm A',
    )}`,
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
    infoSectionY + 20;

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
      infoTitleX + 4.7,
      infoTitleY + 1.8,
      {
        lineBreak: false,
      },
    );

  /* Title */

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
    .font('Montserrat-Bold')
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