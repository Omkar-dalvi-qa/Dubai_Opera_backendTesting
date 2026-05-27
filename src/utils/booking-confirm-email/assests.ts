import { UploadService } from '@/modules/v1/pos/upload/upload.service';
import { loadQrBuffer } from './qr';

const uploadService = new UploadService();

export function safeBucketUrl(path: string): string {
	const host = process.env['BUCKET_HOST'];
	const bucket = process.env['BUCKET_NAME'];

	if (!host || !bucket) {
		return '';
	}

	return `${host}/${bucket}/${path}`;
}

export const emailAssets = {
	operaLogo: safeBucketUrl('uploads/images/opera-logo-1779091322585-558383230.png'),
	seasonImage: safeBucketUrl('uploads/images/group-1000005283-1779091398062-759441747.png'),
	walletLogo: safeBucketUrl('uploads/images/logo-1779091425054-516673872.png'),
	americalExpressLogo: safeBucketUrl('uploads/images/image-76-1779101552890-36399199.png'),
	hsbcLogo: safeBucketUrl('uploads/images/image-77-1-1779101667108-578564332.png'),
	amouageLogo: safeBucketUrl('uploads/images/image-78-1779101705064-354448602.png'),
	americanHospitalLogo: safeBucketUrl('uploads/images/image-80-1779101745491-563687833.png'),
	vanClifLogo: safeBucketUrl('uploads/images/group-1779101794804-44015822.png'),
    borderImage: safeBucketUrl('uploads/images/border-1779716233124-235477182.svg'),
    borderMobileImage: safeBucketUrl('uploads/images/border-mobile-1779716333677-90253492.svg'),
};

export async function generateQrCodeUrl(data: string): Promise<string> {

	const qrImageBuffer = await loadQrBuffer(data);

	const uploaded = await uploadService.processUploadedFile({
		originalname: "qr-code.png",
		mimetype: 'image/png',
		size: qrImageBuffer.length,
		buffer: qrImageBuffer,
	} as Express.Multer.File);

	const url = safeBucketUrl(uploaded.path);

	return url;
}
