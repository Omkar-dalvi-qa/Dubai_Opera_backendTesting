import { COLORS } from '../constants';
import { fetchImageBuffer } from '../utils/fetch-image';
import { addonInfoBorder } from '../assets/urls';

const {
  maroon,
  border,
} = COLORS;

export async function drawAddonInfo(
  doc: any,
  qrBuffer: Buffer,
  startY: number,
): Promise<void> {

  const pageWidth =
    doc.page.width;

  const boxX = 36;

  const boxY =
    startY + 20;

  const boxWidth =
    pageWidth - 72;

  const boxHeight = 160;

  /* -------------------------------------------------------------- */
  /* Box                                                            */
  /* -------------------------------------------------------------- */

  try {
    const addonInfoBorderBuffer = await fetchImageBuffer(addonInfoBorder);

    if (addonInfoBorderBuffer) {
      doc.image(addonInfoBorderBuffer, boxX, boxY, {
        width: boxWidth,
        height: boxHeight,
      });
    }
  } catch (err) {
    console.error('Failed to load addon info border image:', err);

    // Optional fallback
    doc
      .lineWidth(0.5)
      .strokeColor(border)
      .roundedRect(
        boxX,
        boxY,
        boxWidth,
        boxHeight,
        5,
      )
      .stroke();
  }

  /* -------------------------------------------------------------- */
  /* Title                                                          */
  /* -------------------------------------------------------------- */

    const infoTitleX =
    boxX + 20;

    const infoTitleY =
    boxY + 18;

    /* Circle */

    doc
    .circle(
        infoTitleX + 6,
        infoTitleY + 8,
        7.5,
    )
    .lineWidth(1)
    .strokeColor(maroon)
    .stroke();

    /* i */

    doc
    .font('Montserrat-Bold')
    .fontSize(11)
    .fillColor(maroon)
    .text(
        'i',
        infoTitleX + 4.8,
        infoTitleY + 1.9,
        {
        lineBreak: false,
        },
    );

    /* Title */

    doc
    .font('Montserrat-SemiBold')
    .fontSize(14)
    .fillColor(maroon)
    .text(
        'Important Information',
        infoTitleX + 18,
        infoTitleY,
        {
        lineBreak: false,
        },
    );

  /* -------------------------------------------------------------- */
  /* Bullets                                                        */
  /* -------------------------------------------------------------- */

  const items = [
    'Pickup at the venue — collect your add-ons from the merchandise / F&B counter.',
    'Present this redemption ticket (digital or printed) at the counter.',
    'Pickup window: from 7:00 PM until 30 minutes after intermission.',
    'Add-ons are non-refundable and non-transferable.',
  ];

  doc
    .font('Montserrat-Medium')
    .fontSize(8)
    .fillColor(maroon);

  items.forEach((item, i) => {
    doc.text(
      `• ${item}`,
      boxX + 20,
      boxY + 48 + i * 22,
      {
        width: 430,
      },
    );
  });

  /* Warning */

  doc
    .font('Montserrat-SemiBold')
    .fontSize(8)
    .fillColor(maroon)
    .text(
      '* This needs to be picked at the venue — items cannot be delivered or refunded if not collected.',
      boxX + 20,
      boxY + 135,
      {
        width: 430,
      },
    );

  /* -------------------------------------------------------------- */
  /* Terms QR                                                       */
  /* -------------------------------------------------------------- */

  const qrSize = 82;

  const qrX =
    pageWidth - 145;

  const qrY =
    boxY + 18;

  doc.image(
    qrBuffer,
    qrX,
    qrY,
    {
      width: qrSize,
    },
  );

  doc
    .font('Montserrat-Medium')
    .fontSize(6)
    .fillColor(maroon)
    .text(
      'Full set of Terms &\nConditions',
      qrX,
      qrY + 88,
      {
        width: qrSize,
        align: 'center',
      },
    );
}