import PDFDocument from 'pdfkit';
import path from 'node:path';
import { AddonItem, TicketPdfInput } from './types';
import { loadQrBuffer } from './utils/qr';
import { drawPageFrame } from './layout/page-frame';
import { drawTicketBody } from './sections/ticket-body';
import { drawTicketInfo } from './sections/ticket-info';
import { drawAddonBody } from './sections/addon-body';
import { drawAddonInfo } from './sections/addon-info';

function registerPdfFonts(doc: PDFKit.PDFDocument): void {
  doc.registerFont(
    'Montserrat-Regular',
    path.join(process.cwd(), 'fonts', 'Montserrat-Regular.ttf'),
  );
  doc.registerFont(
    'Montserrat-Medium',
    path.join(process.cwd(), 'fonts', 'Montserrat-Medium.ttf'),
  );
  doc.registerFont(
    'Montserrat-SemiBold',
    path.join(process.cwd(), 'fonts', 'Montserrat-SemiBold.ttf'),
  );
  doc.registerFont(
    'Montserrat-Bold',
    path.join(process.cwd(), 'fonts', 'Montserrat-Bold.ttf'),
  );
  doc.registerFont(
    'Optima-Regular',
    path.join(process.cwd(), 'fonts', 'Optima-Regular.ttf'),
  );
  doc.registerFont(
    'Optima-Medium',
    path.join(process.cwd(), 'fonts', 'Optima-Medium.ttf'),
  );
  doc.registerFont(
    'Optima-Bold',
    path.join(process.cwd(), 'fonts', 'Optima-Bold.ttf'),
  );
  doc.registerFont(
    'Optima-Itatlic',
    path.join(process.cwd(), 'fonts', 'Optima-Italic.ttf'),
  );
}

function createPdfBuffer(doc: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];

    doc.on('data', chunk => {
      chunks.push(chunk);
    });

    doc.on('end', () => {
      resolve(Buffer.concat(chunks));
    });

    doc.on('error', reject);
  });
}

export type AddonPdfInput = {
  bookingRef: string;
  ticketQrRef: string;
  addons: AddonItem[];
  currency?: string | null;
};

export async function generateAddonPDFOpera(
  addonData: AddonPdfInput,
): Promise<Buffer> {
  const addons = Array.isArray(addonData.addons) ? addonData.addons : [];

  if (addons.length === 0) {
    throw new Error('No addons to generate PDF');
  }

  const qrBufferTnC = await loadQrBuffer(
    `${process.env['WEBSITE_URL']}/en/terms-of-service`,
  );

  const doc = new PDFDocument({
    size: 'A4',
    margin: 0,
  });

  registerPdfFonts(doc);

  const bufferPromise = createPdfBuffer(doc);
  const addonsPerPage = 3;
  const totalAddonPages = Math.ceil(addons.length / addonsPerPage);

  for (let addonPageIndex = 0; addonPageIndex < totalAddonPages; addonPageIndex++) {
    if (addonPageIndex > 0) {
      doc.addPage({
        size: 'A4',
        margin: 0,
      });
    }

    await drawPageFrame(doc);

    const addonEndY = await drawAddonBody(
      doc,
      addons,
      addonData.bookingRef,
      addonPageIndex,
      addonData.currency,
    );

    await drawAddonInfo(doc, qrBufferTnC, addonEndY);
  }

  doc.end();

  return bufferPromise;
}

export async function generateTicketPDFOpera(
  ticketData: TicketPdfInput,
): Promise<Buffer> {
  const products = Array.isArray(ticketData?.eventProductInfo)
    ? ticketData.eventProductInfo
    : [];

  const qrText = ticketData?.ticketQrRef || 'ticket';

  const qrBuffer = await loadQrBuffer(qrText);

  const qrBufferTnC = await loadQrBuffer(
    `${process.env['WEBSITE_URL']}/en/terms-of-service`,
  );

  const doc = new PDFDocument({
    size: 'A4',
    margin: 0,
  });

  registerPdfFonts(doc);

  const bufferPromise = createPdfBuffer(doc);

  for (let index = 0; index < products.length; index++) {
    const product = products[index]!;

    if (index > 0) {
      doc.addPage({
        size: 'A4',
        margin: 0,
      });
    }

    await drawPageFrame(doc);

    const ticketBodyEndY = await drawTicketBody(
      doc,
      product,
      qrBuffer,
      ticketData.bookingRef,
      ticketData.customerName,
      ticketData.currency,
    );

    await drawTicketInfo(
      doc,
      product,
      qrBufferTnC,
      ticketData.bookingRef,
      ticketBodyEndY,
    );
  }

  doc.end();

  return bufferPromise;
}