export function safeBucketUrl(filePath: string): string {
	const host = process.env['BUCKET_HOST'];
	const bucket = process.env['BUCKET_NAME'];

	if (!host || !bucket) {
	return '';
	}

	return `${host}/${bucket}/${filePath}`;
}

export const emailAssets = {
	operaLogo: safeBucketUrl('uploads/images/opera-logo-1779091322585-558383230.png'),
  	seasonImage: safeBucketUrl('uploads/images/group-1000005283-1779091398062-759441747.png'),
	emailBanner: safeBucketUrl('uploads/images/email-banner-24-25-1777015409944-833756619.jpg'),
};