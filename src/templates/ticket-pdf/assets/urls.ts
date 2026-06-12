function bucketUrl(path: string): string {
  const host = process.env['BUCKET_HOST'];
  const bucket = process.env['BUCKET_NAME'];

  if (!host || !bucket) {
    throw new Error('Bucket env missing');
  }

  return `${host}/${bucket}/${path}`;
}

/* -------------------------------------------------------------------------- */
/*                                   URLS                                     */
/* -------------------------------------------------------------------------- */

export const operaLogo = bucketUrl('uploads/images/opera-logo-1779091322585-558383230.png');
export const seasonImage = bucketUrl('uploads/images/group-1000005283-1779091398062-759441747.png');
export const walletLogo = bucketUrl('uploads/images/logo-1779091425054-516673872.png');
export const americalExpressLogo = bucketUrl('uploads/images/image-76-1779101552890-36399199.png');
export const hsbcLogo = bucketUrl('uploads/images/image-77-1-1779101667108-578564332.png');
export const amouageLogo = bucketUrl('uploads/images/image-78-1779101705064-354448602.png');
export const americanHospitalLogo = bucketUrl('uploads/images/image-80-1779101745491-563687833.png');
export const vanClifLogo = bucketUrl('uploads/images/group-1779101794804-44015822.png');
export const ticketBorder = bucketUrl('uploads/images/ticket_border-1781177786758-762401869.png');
export const ticketInfoBorder = bucketUrl('uploads/images/ticket_info_border-1781175213314-989835266.png');
export const addonInfoBorder = bucketUrl('uploads/images/addon_info_border-1781175853961-171235438.png');