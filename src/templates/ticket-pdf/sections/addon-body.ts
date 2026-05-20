import { AddonItem } from '../types';

import { COLORS } from '../constants';

const {
  maroon,
  border,
  dark,
} = COLORS;

export async function drawAddonBody(
  doc: any,
  addons: AddonItem[],
  qrBuffer: Buffer,
  currencyCode: string,
  pageIndex: number,
): Promise<number> {

  const pageWidth =
    doc.page.width;

  /* -------------------------------------------------------------- */
  /* Heading                                                        */
  /* -------------------------------------------------------------- */

  doc
    .font('Montserrat-Medium')
    .fontSize(8)
    .fillColor(maroon)
    .text(
      'DUBAI OPERA · 25/26',
      0,
      90,
      {
        width: pageWidth,
        align: 'center',
        characterSpacing: 2,
      },
    );

  doc
    .font('Montserrat-Regular')
    .fontSize(24)
    .fillColor(maroon)
    .text(
      'Add-ons Pickup Voucher',
      0,
      108,
      {
        width: pageWidth,
        align: 'center',
      },
    );

  doc
    .font('Montserrat-Medium')
    .fontSize(8)
    .fillColor(maroon)
    .text(
      'Merchandise · Food & Beverage',
      0,
      145,
      {
        width: pageWidth,
        align: 'center',
      },
    );

  /* -------------------------------------------------------------- */
  /* Section Title                                                  */
  /* -------------------------------------------------------------- */

  doc
    .font('Montserrat-SemiBold')
    .fontSize(14)
    .fillColor(maroon)
    .text(
      'Your Add-ons',
      36,
      200,
    );

  /* -------------------------------------------------------------- */
  /* Cards                                                          */
  /* -------------------------------------------------------------- */

  const cardGap = 12;

  const cardWidth =
    (pageWidth - 72 - cardGap * 2) / 3;

  const cardHeight = 200;

  const startX = 36;

  const startY = 230;

  const pageAddons = addons.slice(pageIndex * 3, pageIndex * 3 + 3);

  pageAddons.forEach((addon, index) => {

      const cardX =
        startX +
        index *
          (cardWidth + cardGap);

      /* Card */

      doc
        .lineWidth(1)
        .dash(1.5, {
          space: 1.5,
        })
        .strokeColor(border)
        .roundedRect(
          cardX,
          startY,
          cardWidth,
          cardHeight,
          8,
        )
        .stroke();

      doc.undash();

      /* Badge */

      const badgeWidth = 58;

      const badgeX =
        cardX +
        (cardWidth - badgeWidth) / 2;

      doc
        .roundedRect(
          badgeX,
          startY + 10,
          badgeWidth,
          12,
          6,
        )
        .fill(maroon);

      doc
        .font('Montserrat-Bold')
        .fontSize(5)
        .fillColor('#FFFFFF')
        .text(
          addon.type.toUpperCase(),
          badgeX,
          startY + 14,
          {
            width: badgeWidth,
            align: 'center',
            lineBreak: false,
          },
        );

      /* Name */

      doc
        .font('Montserrat-SemiBold')
        .fontSize(10)
        .fillColor(dark)
        .text(
          addon.addon_name,
          cardX + 14,
          startY + 30,
          {
            width: cardWidth - 28,
            align: 'center',
          },
        );

      /* Qty */

      doc
        .font('Montserrat-Medium')
        .fontSize(7)
        .fillColor(maroon)
        .text(
          `Qty ${addon.quantity} · ${currencyCode} ${addon.price}`,
          cardX + 14,
          startY + 45,
          {
            width: cardWidth - 28,
            align: 'center',
            lineBreak: false,
          },
        );

      /* QR */

      const qrSize = 105;

      const qrX =
        cardX +
        (cardWidth - qrSize) / 2;

      const qrY =
        startY + 65;

      doc.image(
        qrBuffer,
        qrX,
        qrY,
        {
          width: qrSize,
        },
      );

      /* Code */

      doc
        .font('Montserrat-Medium')
        .fontSize(5.5)
        .fillColor(maroon)
        .text(
          `RDM-${261490 + index}`,
          cardX,
          qrY + qrSize + 8,
          {
            width: cardWidth,
            align: 'center',
            lineBreak: false,
          },
        );
    },
  );

  /* RETURN END Y */

  return startY + cardHeight;
}