import { AddonItem } from '../types';
import { COLORS } from '../constants';
import { loadQrBuffer } from '../utils/qr';


const { maroon, border, dark } = COLORS;

export async function drawAddonBody(
  doc: any,
  addons: AddonItem[],
  bookingRef: string,
  pageIndex: number,
  currencyCode?: string | null,
): Promise<number> {
  const pageWidth = doc.page.width;

  /* -------------------------------------------------------------- */
  /* Heading                                                        */
  /* -------------------------------------------------------------- */

  doc
    .font('Montserrat-Medium')
    .fontSize(8)
    .fillColor(maroon)
    .text('DUBAI OPERA · 25/26', 0, 90, {
      width: pageWidth,
      align: 'center',
      characterSpacing: 2,
    });

  doc
    .font('Optima-Regular')
    .fontSize(24)
    .fillColor(maroon)
    .text('Add-ons Pickup Voucher', 0, 108, {
      width: pageWidth,
      align: 'center',
    });

  doc
    .font('Montserrat-Medium')
    .fontSize(8)
    .fillColor(maroon)
    .text('Merchandise · Food & Beverage', 0, 145, {
      width: pageWidth,
      align: 'center',
    });

  /* -------------------------------------------------------------- */
  /* Section Title                                                  */
  /* -------------------------------------------------------------- */

  doc
    .font('Montserrat-SemiBold')
    .fontSize(14)
    .fillColor(maroon)
    .text('Your Add-ons', 36, 200);

  /* -------------------------------------------------------------- */
  /* Cards                                                          */
  /* -------------------------------------------------------------- */

  const cardGap = 12;
  const cardWidth = (pageWidth - 72 - cardGap * 2) / 3;
  const minCardHeight = 200;
  const startX = 36;
  const startY = 230;

  const pageAddons = addons.slice(pageIndex * 3, pageIndex * 3 + 3);

  const cardLayouts = await Promise.all(
    pageAddons.map(async (addon, index) => {
      const cardX = startX + index * (cardWidth + cardGap);
      const qrText = `${bookingRef}-${addon.id}`;
      const qrBuffer = await loadQrBuffer(addon.addon_barcode ?? qrText);

      const badgeWidth = 58;
      const badgeHeight = 12;
      const badgeX = cardX + (cardWidth - badgeWidth) / 2;
      const badgeY = startY + 10;

      const innerWidth = cardWidth - 28;
      const nameX = cardX + 14;
      const nameY = startY + 30;

      const qtyText = `Qty ${addon.quantity} · ${currencyCode ?? 'AED'} ${addon.total_price.toFixed(2)}`;
      const codeText = qrText;
      const qrSize = 105;

      doc.font('Montserrat-SemiBold').fontSize(10);
      const nameHeight = doc.heightOfString(addon.name, {
        width: innerWidth,
        align: 'center',
      });

      const qtyY = nameY + nameHeight + 6;

      doc.font('Montserrat-Medium').fontSize(7);
      const qtyHeight = doc.heightOfString(qtyText, {
        width: innerWidth,
        align: 'center',
      });

      const qrX = cardX + (cardWidth - qrSize) / 2;
      const qrY = qtyY + qtyHeight + 10;

      const codeY = qrY + qrSize + 8;

      doc.font('Montserrat-Medium').fontSize(5.5);
      const codeHeight = doc.heightOfString(codeText, {
        width: cardWidth,
        align: 'center',
      });

      const requiredHeight = Math.max(
        minCardHeight,
        codeY + codeHeight - startY + 12,
      );

      return {
        addon,
        qrBuffer,
        cardX,
        badgeX,
        badgeY,
        badgeWidth,
        badgeHeight,
        innerWidth,
        nameX,
        nameY,
        nameHeight,
        qtyText,
        qtyY,
        qtyHeight,
        qrX,
        qrY,
        qrSize,
        codeText,
        codeY,
        requiredHeight,
      };
    }),
  );

  const uniformCardHeight = Math.max(
    minCardHeight,
    ...cardLayouts.map((card) => card.requiredHeight),
  );

  for (const card of cardLayouts) {
    doc
      .lineWidth(1)
      .dash(1.5, { space: 1.5 })
      .strokeColor(border)
      .roundedRect(card.cardX, startY, cardWidth, uniformCardHeight, 8)
      .stroke();

    doc.undash();

    doc
      .roundedRect(
        card.badgeX,
        card.badgeY,
        card.badgeWidth,
        card.badgeHeight,
        6,
      )
      .fill(maroon);

    doc
      .font('Montserrat-Bold')
      .fontSize(5)
      .fillColor('#FFFFFF')
      .text(card.addon.addon_type.toUpperCase(), card.badgeX, startY + 13, {
        width: card.badgeWidth,
        align: 'center',
        lineBreak: false,
      });

    doc
      .font('Montserrat-SemiBold')
      .fontSize(10)
      .fillColor(dark)
      .text(card.addon.name, card.nameX, card.nameY, {
        width: card.innerWidth,
        align: 'center',
      });

    doc
      .font('Montserrat-Medium')
      .fontSize(7)
      .fillColor(maroon)
      .text(card.qtyText, card.nameX, card.qtyY, {
        width: card.innerWidth,
        align: 'center',
        lineBreak: false,
      });

    doc.image(card.qrBuffer, card.qrX, card.qrY, {
      width: card.qrSize,
    });

    doc
      .font('Montserrat-Medium')
      .fontSize(5.5)
      .fillColor(maroon)
      .text(card.codeText, card.cardX, card.codeY, {
        width: cardWidth,
        align: 'center',
        lineBreak: false,
      });
  }

  return startY + uniformCardHeight;
}