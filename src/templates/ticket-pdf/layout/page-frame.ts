import { drawHeader } from './header';
import { drawFooter } from './footer';

export async function drawPageFrame(
  doc: any,
) {
  await drawHeader(doc);

  await drawFooter(doc);
}