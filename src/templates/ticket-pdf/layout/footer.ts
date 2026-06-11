import { fetchImageBuffer } from '../utils/fetch-image';
import { COLORS } from '../constants';

import {
  americalExpressLogo,
  hsbcLogo,
  amouageLogo,
  americanHospitalLogo,
  vanClifLogo,
} from '../assets/urls';

const maroon = COLORS.maroon;

export async function drawFooter(doc: any) {
  const pageWidth = doc.page.width;
  const pageHeight = doc.page.height;

  const SIDE_MARGIN = 36;
  const CONTENT_WIDTH = pageWidth - SIDE_MARGIN * 2;

  const PARTNER_H = 80;
  const PARTNER_MARGIN_B = 10;

  const partnerSectionY =
    pageHeight - 60 - PARTNER_MARGIN_B;

  const adjustedPartnerY = partnerSectionY - 34;

  doc
    .font('Optima-Regular')
    .fontSize(20)
    .fillColor(maroon)
    .text('Our Partners', SIDE_MARGIN, adjustedPartnerY, {
      width: CONTENT_WIDTH,
      align: 'center',
    });

  const ruleY = adjustedPartnerY + 34;

  const colCount = 4;
  const colW = CONTENT_WIDTH / colCount;

  const labelRowY = ruleY + 8;
  const logoRowY = ruleY + 28;
  const maxLogoH = PARTNER_H - 60;

  async function drawPartnerCol(
    index: number,
    label: string,
    logoUrls: string[],
    widthOverride?: number,
  ) {
    const colLeft = SIDE_MARGIN + index * colW;
    const innerW = colW - 5;
    const contentLeft = colLeft + 5;
    const effectiveW = widthOverride ?? innerW;
    const centeredLeft = contentLeft + (innerW - effectiveW) / 2;

    doc
      .font('Montserrat-Medium')
      .fontSize(8)
      .fillColor(maroon)
      .text(label.toUpperCase(), contentLeft, labelRowY, {
        width: innerW,
        align: 'center',
        characterSpacing: 0.3,
      });

    if (logoUrls.length === 2) {
      const boxGap = 12;
      const halfW = (effectiveW - boxGap) / 2;

      const leftBoxX = centeredLeft;
      const rightBoxX = centeredLeft + halfW + boxGap;
      const boxY = logoRowY;
      const boxH = maxLogoH;

      const dividerX = centeredLeft + effectiveW / 2;
      const dividerTop = boxY + 2;
      const dividerBottom = boxY + boxH - 2;

      doc
        .save()
        .strokeColor('#D8CACA')
        .lineWidth(1)
        .moveTo(dividerX, dividerTop)
        .lineTo(dividerX, dividerBottom)
        .stroke()
        .restore();

      const boxes = [
        { x: leftBoxX, url: logoUrls[0] },
        { x: rightBoxX, url: logoUrls[1] },
      ];

      for (const box of boxes) {
        try {
          if (!box.url) continue;

          const buf = await fetchImageBuffer(box.url);
          if (!buf) continue;

          doc.image(buf, box.x, boxY, {
            fit: [halfW, boxH],
            align: 'center',
            valign: 'center',
          });
        } catch (err) {
          console.error(`Partner logo error [${label}]`, err);
        }
      }

      return;
    }

    const slotW = Math.floor(effectiveW / logoUrls.length);

    for (let i = 0; i < logoUrls.length; i++) {
      try {
        const logoUrl = logoUrls[i];
        if (!logoUrl) continue;

        const buf = await fetchImageBuffer(logoUrl);
        if (!buf) continue;

        const slotLeft = centeredLeft + i * slotW;

        doc.image(buf, slotLeft, logoRowY, {
          fit: [slotW - 4, maxLogoH],
          align: 'center',
          valign: 'center',
        });
      } catch (err) {
        console.error(`Partner logo error [${label}]`, err);
      }
    }
  }

  await drawPartnerCol(0, 'Official Partners', [
    americalExpressLogo,
    hsbcLogo,
  ]);

  await drawPartnerCol(1, 'Fragrance Partner', [
    amouageLogo,
  ], 80);

  await drawPartnerCol(2, 'Community Partner', [
    americanHospitalLogo,
  ]);

  await drawPartnerCol(3, 'Ballet & Dance Sponsor', [
    vanClifLogo,
  ]);
}