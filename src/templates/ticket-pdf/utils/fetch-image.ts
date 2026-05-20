import sharp from 'sharp';

export async function fetchImageBuffer(url: string): Promise<Buffer | null> {
  try {
    const response = await fetch(url);

    if (!response.ok) {
      return null;
    }

    const arrayBuffer = await response.arrayBuffer();

    let buffer: Buffer = Buffer.from(
      new Uint8Array(arrayBuffer),
    );

    const contentType = response.headers.get('content-type');

    if (
      contentType?.includes('webp') ||
      contentType?.includes('avif')
    ) {
      buffer = await sharp(buffer).png().toBuffer();
    }

    return buffer;
  } catch (error) {
    console.error('Image fetch failed:', error);
    return null;
  }
}