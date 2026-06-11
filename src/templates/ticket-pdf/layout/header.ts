import { fetchImageBuffer } from '../utils/fetch-image';
import {
  operaLogo,
  seasonImage,
} from '../assets/urls';

export async function drawHeader(
  doc: any,
) {
  const pageWidth =
    doc.page.width;

  const logo =
    await fetchImageBuffer(
      operaLogo,
    );

  if (logo) {
    doc.image(
      logo,
      36,
      18,
      { width: 65 },
    );
  }

  const season =
    await fetchImageBuffer(
      seasonImage,
    );

  if (season) {
    doc.image(
      season,
      pageWidth - 72,
      18,
      { width: 35 },
    );
  }
}