import { QRCodeCanvas } from '@loskir/styled-qr-code-node';

export async function loadQrBuffer(
  text: string,
): Promise<Buffer> {
  const qr = new QRCodeCanvas({
    width: 500,
    height: 500,
    data: text,

    qrOptions: {
      errorCorrectionLevel: 'H',
    },

    backgroundOptions: {
      color: '#FFFFFF',
    },

    dotsOptions: {
      color: '#6E1518',
      type: 'dots',
    },

    cornersSquareOptions: {
      color: '#6E1518',
      type: 'extra-rounded',
    },

    cornersDotOptions: {
      color: '#6E1518',
      type: 'dot',
    },
  });

  return await qr.toBuffer('png');
}