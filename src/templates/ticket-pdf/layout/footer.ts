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

export async function drawFooter(
  doc: any,
) {
  const pageWidth = doc.page.width;

  const pageHeight = doc.page.height;

  const PARTNER_H = 80;

  const PARTNER_MARGIN_B = 10;

  const partnerSectionY =
    pageHeight -
    60 -
    PARTNER_MARGIN_B;

  const adjustedPartnerY = partnerSectionY - 34;

  /* ------------------------------------------------------------------ */
  /* Heading                                                            */
  /* ------------------------------------------------------------------ */

  doc
    .font('Optima-Regular')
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

  /* ------------------------------------------------------------------ */
  /* Layout                                                             */
  /* ------------------------------------------------------------------ */

  const ruleY =
    adjustedPartnerY + 34;

  const colCount = 4;

  const colW =
    (pageWidth - 76) / colCount;

  const labelRowY =
    ruleY + 8;

  const logoRowY =
    ruleY + 28;

  const maxLogoH =
    PARTNER_H - 60;

  /* ------------------------------------------------------------------ */
  /* Partner Column                                                     */
  /* ------------------------------------------------------------------ */

  async function drawPartnerCol(
    index: number,
    label: string,
    logoUrls: string[],
  ) {
    const colLeft =
      38 + index * colW;

    const innerW =
      colW - 5;

    const slotW = Math.floor(
      innerW / logoUrls.length,
    );

    /* Label */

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

    /* Logos */

    for (
      let i = 0;
      i < logoUrls.length;
      i++
    ) {
      try {
        const logoUrl =
          logoUrls[i];

        if (!logoUrl) {
          continue;
        }

        const buf =
          await fetchImageBuffer(
            logoUrl,
          );

        if (!buf) {
          continue;
        }

        const slotLeft =
          colLeft +
          5 +
          i * slotW;

        doc.image(
          buf,
          slotLeft,
          logoRowY,
          {
            fit: [
              slotW - 4,
              maxLogoH,
            ],
            align: 'center',
            valign: 'center',
          },
        );
      } catch (err) {
        console.error(
          `Partner logo error [${label}]`,
          err,
        );
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Columns                                                            */
  /* ------------------------------------------------------------------ */

  await drawPartnerCol(
    0,
    'Official Partners',
    [
      americalExpressLogo,
      hsbcLogo,
    ],
  );

  await drawPartnerCol(
    1,
    'Fragrance Partner',
    [
      amouageLogo,
    ],
  );

  await drawPartnerCol(
    2,
    'Community Partner',
    [
      americanHospitalLogo,
    ],
  );

  await drawPartnerCol(
    3,
    'Ballet & Dance Sponsor',
    [
      vanClifLogo,
    ],
  );
}