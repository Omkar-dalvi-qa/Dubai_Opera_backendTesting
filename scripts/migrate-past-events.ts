import { prisma } from '../src/config/prisma';
import { UploadService } from '../src/modules/v1/dashboard/upload/upload.service';
import { redisService } from '../src/services/redis.service';
import { slugify } from '../src/utils/commonFunctions';
import sharp from 'sharp';
import * as fs from 'fs';
import * as path from 'path';

const BASE_URL = 'https://dubaiopera.com';
const PRODUCT_GROUP_ID = 'f4c9cd0c-c651-f011-877a-0022480ceedb';
const RECORDS_PER_PAGE = 35;
const INPUT_JSON = path.join(__dirname, 'comp_evenst_details.json');
const OUTPUT_JSON = path.join(__dirname, 'past_events_details.json');

const uploadService = new UploadService();

type DubaiOperaSession = {
  cookie: string;
  token: string;
};

type DubaiOperaListItem = {
  slug: string;
  title: string;
  startDate: string;
  endDate: string;
  image: string;
  summary: string;
  url: string;
};

type DubaiOperaEvent = DubaiOperaListItem & {
  status: string;
  heroImage: string;
  description: string;
  accordion: Record<string, string>;
  galleryImages: string[];
};

type EventFormCopyFields = {
  event_timeline_heading: string | null;
  event_timeline_subheading: string | null;
  event_timeline_programme: string | null;
  event_dress_code_description: string | null;
  event_terms_and_conditions: string | null;
  event_cast_and_crew_description: string | null;
};

type ImageSetRecord = {
  id: number;
  name: string;
  width: number;
  height: number;
  is_primary: boolean;
};

type CliOptions = {
  dryRun: boolean;
  skipDb: boolean;
  skipImages: boolean;
  fromApi: boolean;
  startPage: number;
  limit: number | null;
};

function parseCliArgs(): CliOptions {
  const args = process.argv.slice(2);
  let startPage = 1;
  let limit: number | null = null;
  let dryRun = false;
  let skipDb = false;
  let skipImages = false;
  let fromApi = false;

  for (const arg of args) {
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--skip-db') {
      skipDb = true;
    } else if (arg === '--skip-images') {
      skipImages = true;
    } else if (arg === '--from-api' || arg === '--from-json') {
      fromApi = arg === '--from-api';
    } else if (arg.startsWith('--page=')) {
      startPage = Math.max(1, Number.parseInt(arg.split('=')[1] || '1', 10) || 1);
    } else if (arg.startsWith('--limit=')) {
      limit = Math.max(1, Number.parseInt(arg.split('=')[1] || '0', 10) || 0);
    }
  }

  return {
    dryRun,
    skipDb: skipDb || dryRun,
    skipImages: skipImages || dryRun,
    fromApi,
    startPage,
    limit,
  };
}

function normalizeLoadedEvent(event: Partial<DubaiOperaEvent> & DubaiOperaListItem): DubaiOperaEvent {
  return {
    title: event.title,
    startDate: event.startDate,
    endDate: event.endDate,
    image: event.image,
    summary: event.summary,
    slug: event.slug,
    url: event.url,
    status: event.status || 'past',
    heroImage: event.heroImage || toHeroImageUrl(event.image),
    description: event.description || '',
    accordion: event.accordion || {},
    galleryImages: event.galleryImages || [],
  };
}

function decodeHtml(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();
}

function stripTags(text: string): string {
  return decodeHtml(text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

function toAbsoluteUrl(url: string): string {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

function toHeroImageUrl(imageUrl: string): string {
  if (!imageUrl) return '';
  if (/_medium_/i.test(imageUrl)) return imageUrl;
  return imageUrl.replace(/_small_/i, '_medium_');
}

function toSmallImageUrl(imageUrl: string): string {
  if (!imageUrl) return '';
  if (/_small_/i.test(imageUrl)) return imageUrl;
  return imageUrl.replace(/_medium_/i, '_small_');
}

function parseDateString(dateStr: string): Date | null {
  if (!dateStr) return null;
  const cleanStr = dateStr.replace(/^[a-zA-Z]+,?\s+/, '');
  const parsed = Date.parse(cleanStr);
  if (Number.isNaN(parsed)) {
    const directParsed = Date.parse(dateStr);
    return Number.isNaN(directParsed) ? null : new Date(directParsed);
  }
  return new Date(parsed);
}

function extensionFromMime(mime: string): string {
  const base = mime.split(';')[0].trim().toLowerCase();
  const map: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/gif': '.gif',
    'image/webp': '.webp',
  };
  return map[base] || '.jpg';
}

function extensionFromUrl(url: string): string | null {
  try {
    const pathname = new URL(url).pathname.toLowerCase();
    const match = pathname.match(/\.(jpe?g|png|gif|webp)$/);
    if (!match) return null;
    return match[0] === '.jpeg' ? '.jpg' : match[0];
  } catch {
    return null;
  }
}

async function uploadImageFromUrl(
  imageUrl: string,
  nameHint: string,
): Promise<string | null> {
  if (!imageUrl?.trim() || !/^https?:\/\//i.test(imageUrl)) {
    return null;
  }

  try {
    const res = await fetch(imageUrl, { redirect: 'follow' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const buffer = Buffer.from(await res.arrayBuffer());
    const contentType = (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
    const ext = extensionFromUrl(imageUrl) || extensionFromMime(contentType);
    const safeHint = nameHint.replace(/[^a-zA-Z0-9-_]/g, '-').toLowerCase();

    const uploaded = await uploadService.processUploadedFile({
      originalname: `${safeHint}${ext}`,
      mimetype: contentType,
      size: buffer.length,
      buffer,
    } as Express.Multer.File);

    return uploaded.path.replace(/^\//, '');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`   Image upload failed (${imageUrl}): ${message}`);
    return null;
  }
}

async function uploadImageForSet(
  imageUrl: string,
  nameHint: string,
  width: number,
  height: number,
): Promise<string | null> {
  if (!imageUrl?.trim() || !/^https?:\/\//i.test(imageUrl)) {
    return null;
  }

  try {
    const res = await fetch(imageUrl, { redirect: 'follow' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const buffer = Buffer.from(await res.arrayBuffer());
    const resized = await sharp(buffer)
      .resize(width, height, { fit: 'cover', position: 'centre' })
      .jpeg({ quality: 85 })
      .toBuffer();
    const safeHint = nameHint.replace(/[^a-zA-Z0-9-_]/g, '-').toLowerCase();

    const uploaded = await uploadService.processUploadedFile({
      originalname: `${safeHint}.jpg`,
      mimetype: 'image/jpeg',
      size: resized.length,
      buffer: resized,
    } as Express.Multer.File);

    return uploaded.path.replace(/^\//, '');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`   Image set upload failed (${imageUrl}): ${message}`);
    return null;
  }
}

function isExternalDescriptionImageSource(raw: string): boolean {
  if (!raw || raw.startsWith('data:') || raw.startsWith('blob:')) {
    return false;
  }
  if (raw.startsWith('uploads/') || raw.includes('/uploads/images/')) {
    return false;
  }
  return /^https?:\/\//i.test(raw) || raw.startsWith('/media/');
}

function collectDescriptionImageSources(html: string): string[] {
  const sources = new Set<string>();
  const attrRegex = /(?:src|data-src)=["']([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(html)) !== null) {
    const raw = (match[1] || '').trim();
    if (isExternalDescriptionImageSource(raw)) {
      sources.add(raw);
    }
  }
  return Array.from(sources);
}

function toStoredDescriptionImageSrc(uploadedPath: string): string {
  const path = uploadedPath.replace(/^\//, '');
  const imageBase = (process.env['NEXT_PUBLIC_IMAGE_BASE_URL'] || process.env['IMAGE_BASE_URL'] || '')
    .trim()
    .replace(/\/+$/, '');

  if (imageBase) {
    return `${imageBase}/${path}`;
  }

  const bucketHost = (process.env['BUCKET_HOST'] || '').trim().replace(/\/+$/, '');
  const bucketName = (process.env['BUCKET_NAME'] || '').trim();
  if (bucketHost && bucketName) {
    return `${bucketHost}/${bucketName}/${path}`;
  }

  return `/${path}`;
}

function replaceAllDescriptionImageRefs(html: string, from: string, to: string): string {
  if (!from || from === to) {
    return html;
  }

  let processed = html.split(from).join(to);
  const absoluteFrom = /^https?:\/\//i.test(from) ? from : toAbsoluteUrl(from);
  if (absoluteFrom !== from) {
    processed = processed.split(absoluteFrom).join(to);
  }

  const wwwVariant = absoluteFrom.replace('://dubaiopera.com', '://www.dubaiopera.com');
  if (wwwVariant !== absoluteFrom) {
    processed = processed.split(wwwVariant).join(to);
  }

  return processed;
}

async function processDescriptionImages(html: string, slug: string): Promise<string> {
  const sources = collectDescriptionImageSources(html);
  if (!sources.length) {
    return html;
  }

  let processed = html;
  for (let i = 0; i < sources.length; i += 1) {
    const raw = sources[i];
    const absoluteUrl = /^https?:\/\//i.test(raw) ? raw : toAbsoluteUrl(raw);
    const uploadedPath = await uploadImageFromUrl(absoluteUrl, `${slug}-desc-${i + 1}`);
    if (!uploadedPath) {
      continue;
    }

    const replacement = toStoredDescriptionImageSrc(uploadedPath);
    processed = replaceAllDescriptionImageRefs(processed, raw, replacement);
    await sleep(200);
  }

  return processed;
}

function cleanDescriptionHtml(html: string): string {
  if (!html?.trim()) {
    return html;
  }

  let cleaned = html;

  cleaned = cleaned.replace(
    /<div class="mb-0">\s*<div class="row">[\s\S]*?(?:Get Directions|Accessibility)[\s\S]*?<\/div>\s*<\/div>/gi,
    '',
  );

  cleaned = cleaned.replace(
    /<a[^>]+href=["']\/en-US\/direction["'][^>]*>[\s\S]*?<\/a>/gi,
    '',
  );
  cleaned = cleaned.replace(
    /<a[^>]+href=["']\/en-US\/accessibility["'][^>]*>[\s\S]*?<\/a>/gi,
    '',
  );

  cleaned = cleaned.replace(/<div class="col-12 col-lg-auto pt-2 pb-2">\s*<\/div>/gi, '');
  cleaned = cleaned.replace(/<div class="row">\s*<\/div>/gi, '');
  cleaned = cleaned.replace(/<div class="mb-0">\s*<\/div>/gi, '');

  return cleaned.trim();
}

const REQUIRED_IMAGE_SETS = [
  { name: 'Hero Banner', width: 1920, height: 620, is_primary: false },
  { name: 'Event Poster', width: 302, height: 380, is_primary: false },
  { name: 'Mobile Poster', width: 302, height: 380, is_primary: false },
  { name: 'Mobile Hero Banner', width: 1920, height: 620, is_primary: false },
] as const;

const VENUE_SCREENS = [
  { name: 'Main Auditorium', code: 'MAIN-AUDITORIUM', slug: 'main-auditorium' },
  { name: 'Studio', code: 'STUDIO', slug: 'studio' },
] as const;

type MigrationContext = {
  businessUnitId: number;
  locationId: number | null;
  screenIds: Record<string, number>;
  seasonIds: Record<string, number>;
};

function resolveImageSetSourceUrl(event: DubaiOperaEvent, setName: string): string {
  const key = setName.trim().toLowerCase();
  if (key === 'hero banner' || key === 'mobile hero banner') {
    return event.heroImage;
  }
  if (key === 'event poster' || key === 'mobile poster') {
    return event.image;
  }
  return '';
}

function normalizeMasterName(name: string): string {
  return name.trim().toLowerCase();
}

function toImageSetRecord(row: {
  id: number;
  name: string;
  width: number;
  height: number;
  is_primary: boolean;
}): ImageSetRecord {
  return {
    id: row.id,
    name: row.name,
    width: row.width,
    height: row.height,
    is_primary: row.is_primary,
  };
}

async function ensureImageSets(): Promise<ImageSetRecord[]> {
  const existingRows = await prisma.image_set.findMany({
    select: {
      id: true,
      name: true,
      width: true,
      height: true,
      is_primary: true,
      is_deleted: true,
    },
  });

  const byName = new Map(
    existingRows.map((row) => [normalizeMasterName(row.name), row]),
  );

  const result: ImageSetRecord[] = [];

  for (const definition of REQUIRED_IMAGE_SETS) {
    const existing = byName.get(normalizeMasterName(definition.name));

    if (existing) {
      if (existing.is_deleted) {
        await prisma.image_set.update({
          where: { id: existing.id },
          data: { is_deleted: false, is_active: true },
        });
      }
      result.push(toImageSetRecord(existing));
      continue;
    }

    const created = await prisma.image_set.create({
      data: {
        name: definition.name,
        width: definition.width,
        height: definition.height,
        is_primary: definition.is_primary,
        is_active: true,
        is_deleted: false,
      },
      select: {
        id: true,
        name: true,
        width: true,
        height: true,
        is_primary: true,
      },
    });
    byName.set(normalizeMasterName(created.name), { ...created, is_deleted: false });
    result.push(created);
  }

  return result;
}

async function invalidateImageSetCache(): Promise<void> {
  try {
    await redisService.delByPattern('image-sets:list:*');
    console.log('Cleared image-sets API cache');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`Could not clear image-sets cache: ${message}`);
  }
}

async function invalidateEventSeasonCache(): Promise<void> {
  try {
    await redisService.delByPattern('event_seasons:list:*');
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`Could not clear event-seasons cache: ${message}`);
  }
}

function deriveSeasonName(startDate: Date | null): string {
  if (!startDate) return 'Past Seasons';

  const year = startDate.getFullYear();
  const month = startDate.getMonth() + 1;
  const shortYear = String(year % 100).padStart(2, '0');
  const shortNext = String((year + 1) % 100).padStart(2, '0');
  const shortPrev = String((year - 1) % 100).padStart(2, '0');

  if (month >= 9) {
    return `Season ${shortYear}-${shortNext}`;
  }

  return `Season ${shortPrev}-${shortYear}`;
}

function parseDurationMinutes(timingsHtml: string | null): number | null {
  if (!timingsHtml) return null;

  const text = stripTags(timingsHtml).toLowerCase();
  const hoursAndMinutes = text.match(/(\d+)\s*hours?(?:\s*and\s*)?(\d+)\s*minutes?/);
  if (hoursAndMinutes) {
    return Number.parseInt(hoursAndMinutes[1], 10) * 60 + Number.parseInt(hoursAndMinutes[2], 10);
  }

  const hoursOnly = text.match(/(\d+)\s*hours?/);
  if (hoursOnly) {
    return Number.parseInt(hoursOnly[1], 10) * 60;
  }

  const minutesOnly = text.match(/(\d+)\s*minutes?/);
  if (minutesOnly) {
    return Number.parseInt(minutesOnly[1], 10);
  }

  return null;
}

function resolveVenueScreenName(summary: string): string {
  const normalized = summary.trim().toLowerCase();
  if (normalized.includes('studio')) {
    return 'Studio';
  }
  return 'Main Auditorium';
}

function cacheSeasonId(cache: Record<string, number>, seasonName: string, id: number): void {
  cache[seasonName] = id;
  cache[normalizeMasterName(seasonName)] = id;
  cache[slugify(seasonName)] = id;
}

function resolveCachedSeasonId(cache: Record<string, number>, seasonName: string): number | undefined {
  return (
    cache[seasonName] ??
    cache[normalizeMasterName(seasonName)] ??
    cache[slugify(seasonName)]
  );
}

async function preloadSeasonCache(cache: Record<string, number>): Promise<void> {
  const seasons = await prisma.event_season.findMany({
    select: { id: true, name: true, slug: true, is_deleted: true },
  });

  for (const season of seasons) {
    if (season.is_deleted) continue;
    cacheSeasonId(cache, season.name, season.id);
    cache[season.slug] = season.id;
  }
}

async function ensureEventSeason(seasonName: string, cache: Record<string, number>): Promise<number> {
  const cachedId = resolveCachedSeasonId(cache, seasonName);
  if (cachedId) {
    return cachedId;
  }

  const slug = slugify(seasonName);
  const existing = await prisma.event_season.findFirst({
    where: { slug },
    select: { id: true, name: true, slug: true, is_deleted: true },
  });

  if (existing) {
    if (existing.is_deleted) {
      await prisma.event_season.update({
        where: { id: existing.id },
        data: { is_deleted: false, is_active: true },
      });
    }
    cacheSeasonId(cache, seasonName, existing.id);
    cache[existing.slug] = existing.id;
    return existing.id;
  }

  const created = await prisma.event_season.create({
    data: {
      name: seasonName,
      slug,
      description: null,
      image_url: null,
      is_active: true,
      is_current: false,
      is_deleted: false,
    },
    select: { id: true },
  });

  cacheSeasonId(cache, seasonName, created.id);
  return created.id;
}

function cacheScreenId(cache: Record<string, number>, screenName: string, id: number): void {
  cache[screenName] = id;
  cache[normalizeMasterName(screenName)] = id;
}

function resolveCachedScreenId(cache: Record<string, number>, screenName: string): number | undefined {
  return cache[screenName] ?? cache[normalizeMasterName(screenName)];
}

async function preloadScreenCache(
  businessUnitId: number,
  cache: Record<string, number>,
): Promise<void> {
  const screens = await prisma.screen.findMany({
    where: { business_unit_id: businessUnitId },
    select: { id: true, name: true, is_deleted: true },
  });

  for (const screen of screens) {
    if (screen.is_deleted) continue;
    cacheScreenId(cache, screen.name, screen.id);
  }
}

async function ensureScreen(
  screenName: string,
  context: Pick<MigrationContext, 'businessUnitId' | 'locationId' | 'screenIds'>,
): Promise<number> {
  const cachedId = resolveCachedScreenId(context.screenIds, screenName);
  if (cachedId) {
    return cachedId;
  }

  const definition =
    VENUE_SCREENS.find((screen) => screen.name === screenName) ||
    ({
      name: screenName,
      code: slugify(screenName).toUpperCase().replace(/-/g, '_'),
      slug: slugify(screenName),
    } as const);

  const existing = await prisma.screen.findFirst({
    where: {
      business_unit_id: context.businessUnitId,
      slug: definition.slug,
    },
    select: { id: true, name: true, slug: true, is_deleted: true },
  });

  if (existing) {
    if (existing.is_deleted) {
      await prisma.screen.update({
        where: { id: existing.id },
        data: { is_deleted: false, is_active: true },
      });
    }
    cacheScreenId(context.screenIds, screenName, existing.id);
    return existing.id;
  }

  const created = await prisma.screen.create({
    data: {
      name: definition.name,
      slug: definition.slug,
      code: definition.code,
      description: `Auto-created for Dubai Opera migration`,
      business_unit_id: context.businessUnitId,
      location_id: context.locationId,
      is_active: true,
      is_deleted: false,
    },
    select: { id: true },
  });

  cacheScreenId(context.screenIds, screenName, created.id);
  return created.id;
}

async function buildMigrationContext(organizationId: number): Promise<MigrationContext> {
  const businessUnit = await prisma.business_unit.findFirst({
    where: { organization_id: organizationId, is_deleted: false },
    orderBy: { id: 'asc' },
    select: { id: true },
  });

  if (!businessUnit) {
    throw new Error('No business unit found. Please seed business units first.');
  }

  const location = await prisma.location.findFirst({
    where: { business_unit_id: businessUnit.id, is_deleted: false },
    orderBy: { id: 'asc' },
    select: { id: true },
  });

  const screenIds: Record<string, number> = {};
  const seasonIds: Record<string, number> = {};
  const baseContext = {
    businessUnitId: businessUnit.id,
    locationId: location?.id ?? null,
    screenIds,
    seasonIds,
  };

  await Promise.all([
    preloadSeasonCache(seasonIds),
    preloadScreenCache(businessUnit.id, screenIds),
  ]);

  for (const screen of VENUE_SCREENS) {
    await ensureScreen(screen.name, baseContext);
  }

  return baseContext;
}

async function syncProductImageSets(
  productId: number,
  event: DubaiOperaEvent,
  imageSets: ImageSetRecord[],
  skipImages: boolean,
): Promise<number> {
  let uploadedCount = 0;
  let sortOrder = 0;

  for (const imageSet of imageSets) {
    const sourceUrl = resolveImageSetSourceUrl(event, imageSet.name);
    if (!sourceUrl) continue;

    let imageUrl = sourceUrl;
    if (!skipImages) {
      const uploadedUrl = await uploadImageForSet(
        sourceUrl,
        `${event.slug}-${imageSet.name}`,
        imageSet.width,
        imageSet.height,
      );
      if (uploadedUrl) {
        imageUrl = uploadedUrl;
        uploadedCount += 1;
      }
    }

    const existing = await prisma.product_image.findFirst({
      where: {
        productId,
        imageSetId: imageSet.id,
      },
    });

    if (existing) {
      await prisma.product_image.update({
        where: { id: existing.id },
        data: {
          imageUrl,
          sortOrder,
          isPrimary: imageSet.is_primary || sortOrder === 0,
        },
      });
    } else {
      await prisma.product_image.create({
        data: {
          productId,
          imageSetId: imageSet.id,
          imageUrl,
          sortOrder,
          isPrimary: imageSet.is_primary || sortOrder === 0,
        },
      });
    }

    sortOrder += 1;
  }

  return uploadedCount;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractCookieHeader(response: Response): string {
  const setCookies = response.headers.getSetCookie?.() || [];
  return setCookies.map((cookie) => cookie.split(';')[0]).join('; ');
}

async function createSession(): Promise<DubaiOperaSession> {
  const res = await fetch(`${BASE_URL}/en-US/products-list`, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      Accept: 'text/html',
    },
    redirect: 'follow',
  });

  const html = await res.text();
  const cookie = extractCookieHeader(res);
  const tokenMatch =
    html.match(/name="__RequestVerificationToken"[^>]*value="([^"]+)"/) ||
    html.match(/name='__RequestVerificationToken'[^>]*value='([^']+)'/);
  const cookieToken = cookie.match(/__orchantiforgery_[^=]+=([^;]+)/);
  const token = tokenMatch?.[1] || (cookieToken ? decodeURIComponent(cookieToken[1]) : '');

  if (!token) {
    throw new Error('Failed to obtain Dubai Opera anti-forgery token');
  }

  return { cookie, token };
}

async function fetchProductsPage(
  session: DubaiOperaSession,
  pageNumber: number,
): Promise<{ items: DubaiOperaListItem[]; totalRecords: number }> {
  const url =
    `${BASE_URL}/Product/GetProductsHtml?` +
    new URLSearchParams({
      productGroupID: PRODUCT_GROUP_ID,
      categoryID: '',
      soldOutMessage: 'Sold Out',
      startingPriceTitle: 'From AED',
      bookNowTitle: 'Book Now',
      learnMoreTitle: 'Learn More',
      venueAreasFilter: '',
      categoriesFilter: '',
      recordsPerPage: String(RECORDS_PER_PAGE),
      pageNumber: String(pageNumber),
      showProducts: 'true',
      showProductGroups: 'true',
      path: '/en-US/products-list',
      periodFilterType: '2',
      showDescription: 'True',
    }).toString();

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Accept: 'text/html, */*; q=0.01',
      Origin: BASE_URL,
      'X-Requested-With': 'XMLHttpRequest',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      Cookie: session.cookie,
      RequestVerificationToken: session.token,
    },
  });

  if (!res.ok) {
    throw new Error(`GetProductsHtml failed with HTTP ${res.status}`);
  }

  const body = await res.text();
  let productHtml: string[] = [];
  let totalRecords = 0;

  try {
    const parsed = JSON.parse(body) as { productHtml?: string[]; totalRecords?: number };
    productHtml = parsed.productHtml || [];
    totalRecords = parsed.totalRecords || productHtml.length;
  } catch {
    const matches = body.match(/card-event card-event-list[\s\S]*?(?=card-event card-event-list|$)/g);
    productHtml = matches || [];
    totalRecords = productHtml.length;
  }

  const items = productHtml
    .map((cardHtml) => parseListCardHtml(cardHtml))
    .filter((item): item is DubaiOperaListItem => !!item);

  return { items, totalRecords };
}

function parseListCardHtml(cardHtml: string): DubaiOperaListItem | null {
  const idMatch = cardHtml.match(/product-details\?ID=([a-f0-9-]+)/i);
  if (!idMatch?.[1]) return null;

  const slug = idMatch[1];
  const titleMatch = cardHtml.match(
    /class=['"]title[^'"]*['"][^>]*>([^<]+)</i,
  );
  const summaryMatch = cardHtml.match(/class=['"]summary['"]>([^<]*)</i);
  const imageMatch = cardHtml.match(/<img[^>]+src=['"]([^'"]+)['"]/i);

  const startDay = cardHtml.match(/class=['"]start-date['"][\s\S]*?class=['"]day['"]>([^<]+)</i)?.[1];
  const startMonth = cardHtml.match(/class=['"]start-date['"][\s\S]*?class=['"]month['"]>([^<]+)</i)?.[1];
  const startYear = cardHtml.match(/class=['"]start-date['"][\s\S]*?class=['"]year['"]>([^<]+)</i)?.[1];

  const endDay = cardHtml.match(/class=['"]end-date['"][\s\S]*?class=['"]day['"]>([^<]+)</i)?.[1];
  const endMonth = cardHtml.match(/class=['"]end-date['"][\s\S]*?class=['"]month['"]>([^<]+)</i)?.[1];
  const endYear = cardHtml.match(/class=['"]end-date['"][\s\S]*?class=['"]year['"]>([^<]+)</i)?.[1];

  const startDate =
    startDay && startMonth && startYear
      ? `${startDay.trim()} ${startMonth.trim()} ${startYear.trim()}`
      : '';
  const endDate =
    endDay && endMonth && endYear
      ? `${endDay.trim()} ${endMonth.trim()} ${endYear.trim()}`
      : startDate;

  const image = toAbsoluteUrl(imageMatch?.[1] || '');

  return {
    slug,
    title: decodeHtml(titleMatch?.[1] || ''),
    startDate,
    endDate,
    image,
    summary: decodeHtml(summaryMatch?.[1] || ''),
    url: `${BASE_URL}/en-US/product-details?ID=${slug}`,
  };
}

async function fetchProductDetailHtml(slug: string): Promise<string> {
  const res = await fetch(`${BASE_URL}/en-US/product-details?ID=${slug}`, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      Accept: 'text/html',
    },
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`Product detail fetch failed with HTTP ${res.status}`);
  }

  return res.text();
}

function parseGalleryImages(html: string): string[] {
  const gallerySection = html.match(/id="PhotoGallery"[\s\S]*?<\/div>\s*<\/div>/i)?.[0] || '';
  const urls = new Set<string>();
  const srcRegex = /(?:data-src|src)=["']([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = srcRegex.exec(gallerySection)) !== null) {
    const url = toAbsoluteUrl(match[1] || '');
    if (url && !url.startsWith('data:')) {
      urls.add(url);
    }
  }
  return Array.from(urls);
}

function mapAccordionToFormFields(accordion: Record<string, string>): EventFormCopyFields {
  const programmeBody =
    accordion['PROGRAMME'] || accordion['Programme'] || null;
  const timingsBody = accordion['TIMINGS'] || accordion['Timings'] || null;
  const dressCodeBody =
    accordion['DRESS CODE & AGE LIMIT'] || accordion['Dress Code & Age Limit'] || null;
  const termsBody =
    accordion['TERMS & CONDITIONS'] ||
    accordion['Terms & Conditions'] ||
    accordion['TERMS AND CONDITIONS'] ||
    null;
  const castBody =
    accordion['CAST & CREDITS'] ||
    accordion['Cast & Credits'] ||
    accordion['CAST & CREW'] ||
    accordion['Cast & Crew'] ||
    null;

  let event_timeline_heading: string | null = null;
  let event_timeline_subheading: string | null = null;
  let event_timeline_programme: string | null = null;

  if (programmeBody) {
    event_timeline_heading = 'PROGRAMME';
    event_timeline_programme = programmeBody;
    if (timingsBody) {
      event_timeline_subheading = timingsBody;
    }
  } else if (timingsBody) {
    event_timeline_heading = 'TIMINGS';
    event_timeline_subheading = timingsBody;
  }

  return {
    event_timeline_heading,
    event_timeline_subheading,
    event_timeline_programme,
    event_dress_code_description: dressCodeBody,
    event_terms_and_conditions: termsBody,
    event_cast_and_crew_description: castBody,
  };
}

function startOfDay(date: Date): Date {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  return day;
}

function scheduleDayCodeFromDate(date: Date): string {
  const codes = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;
  return codes[date.getUTCDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6];
}

function buildOccurrenceSchedules(
  startDate: Date | null,
  endDate: Date | null,
  durationMinutes: number | null,
): Array<{ start_datetime: Date; end_datetime: Date }> {
  if (!startDate) return [];

  const endBase = endDate ? new Date(endDate) : new Date(startDate);
  const startDay = startOfDay(startDate);
  const endDay = startOfDay(endBase);
  const schedules: Array<{ start_datetime: Date; end_datetime: Date }> = [];
  const current = new Date(startDay);

  while (current.getTime() <= endDay.getTime()) {
    const start = new Date(current);
    start.setHours(19, 0, 0, 0);

    let end: Date;
    if (durationMinutes && durationMinutes > 0) {
      end = new Date(start.getTime() + durationMinutes * 60 * 1000);
    } else {
      end = new Date(current);
      end.setHours(22, 0, 0, 0);
    }

    schedules.push({ start_datetime: start, end_datetime: end });
    current.setDate(current.getDate() + 1);
  }

  return schedules;
}

async function upsertLinkedSchedule(
  productId: number,
  businessUnitId: number,
  eventTitle: string,
  occurrence: { start_datetime: Date; end_datetime: Date },
  existingScheduleId: number | null,
): Promise<number> {
  const scheduleData = {
    name: eventTitle,
    business_unit_id: businessUnitId,
    product_id: productId,
    days_of_week: scheduleDayCodeFromDate(occurrence.start_datetime),
    time_slots: null,
    start_datetime: occurrence.start_datetime,
    end_datetime: occurrence.end_datetime,
    is_active: true,
    is_deleted: false,
  };

  if (existingScheduleId) {
    await prisma.schedule.update({
      where: { id: existingScheduleId },
      data: scheduleData,
    });
    return existingScheduleId;
  }

  const created = await prisma.schedule.create({
    data: scheduleData,
    select: { id: true },
  });
  return created.id;
}

async function backfillOrphanedEventConfigSchedules(
  productId: number,
  businessUnitId: number,
  eventTitle: string,
): Promise<void> {
  const orphaned = await prisma.event_config.findMany({
    where: {
      product_id: productId,
      is_deleted: false,
      schedule_id: null,
      start_datetime: { not: null },
      end_datetime: { not: null },
    },
    select: {
      id: true,
      name: true,
      start_datetime: true,
      end_datetime: true,
    },
  });

  for (const config of orphaned) {
    const scheduleId = await upsertLinkedSchedule(
      productId,
      businessUnitId,
      config.name || eventTitle,
      {
        start_datetime: config.start_datetime as Date,
        end_datetime: config.end_datetime as Date,
      },
      null,
    );

    await prisma.event_config.update({
      where: { id: config.id },
      data: { schedule_id: scheduleId },
    });
  }
}

async function syncEventSchedules(
  productId: number,
  businessUnitId: number,
  event: DubaiOperaEvent,
  startDate: Date | null,
  endDate: Date | null,
  screenId: number,
  durationMinutes: number | null,
): Promise<void> {
  const schedules = buildOccurrenceSchedules(startDate, endDate, durationMinutes);
  if (!schedules.length) {
    await backfillOrphanedEventConfigSchedules(productId, businessUnitId, event.title);
    return;
  }

  const existing = await prisma.event_config.findMany({
    where: { product_id: productId, is_deleted: false },
    select: { id: true, start_datetime: true, schedule_id: true },
  });

  for (const occurrence of schedules) {
    const scheduleDay = startOfDay(occurrence.start_datetime).getTime();
    const match = existing.find((row) => {
      if (!row.start_datetime) return false;
      return startOfDay(row.start_datetime).getTime() === scheduleDay;
    });

    if (match) {
      const scheduleId = await upsertLinkedSchedule(
        productId,
        businessUnitId,
        event.title,
        occurrence,
        match.schedule_id,
      );

      await prisma.event_config.update({
        where: { id: match.id },
        data: {
          name: event.title,
          description: event.summary || null,
          start_datetime: occurrence.start_datetime,
          end_datetime: occurrence.end_datetime,
          screen_id: screenId,
          schedule_id: scheduleId,
          is_active: true,
        },
      });
      continue;
    }

    const scheduleId = await upsertLinkedSchedule(
      productId,
      businessUnitId,
      event.title,
      occurrence,
      null,
    );

    await prisma.event_config.create({
      data: {
        product_id: productId,
        name: event.title,
        description: event.summary || null,
        start_datetime: occurrence.start_datetime,
        end_datetime: occurrence.end_datetime,
        screen_id: screenId,
        schedule_id: scheduleId,
        is_active: true,
        is_seat_booking_enabled: false,
      },
    });
  }

  await backfillOrphanedEventConfigSchedules(productId, businessUnitId, event.title);
}

function parseProductDetailHtml(html: string, listItem: DubaiOperaListItem): DubaiOperaEvent {
  const heroMatch = html.match(
    /container-fluid-event-hero[\s\S]*?<img[^>]+src=["']([^"']+)["']/i,
  );
  const heroFromPage = toAbsoluteUrl(heroMatch?.[1] || '');
  const heroImage = heroFromPage || toHeroImageUrl(listItem.image);

  const contentMatch = html.match(
    /<div class="col-12 col-lg-8 col-xl-9 pb-4">([\s\S]*?)<div class="accordion accordion-plus/i,
  );
  const description = contentMatch?.[1]?.trim() || '';
  const galleryImages = parseGalleryImages(html);

  const accordion: Record<string, string> = {};
  const accordionRegex =
    /accordion-button[^>]*>\s*([\s\S]*?)\s*<\/button>[\s\S]*?accordion-body">\s*([\s\S]*?)\s*<\/div>\s*<\/div>\s*<\/div>/gi;

  let accordionMatch: RegExpExecArray | null;
  while ((accordionMatch = accordionRegex.exec(html)) !== null) {
    const heading = stripTags(accordionMatch[1] || '');
    const body = accordionMatch[2]?.trim() || '';
    if (heading) {
      accordion[heading] = body;
    }
  }

  return {
    ...listItem,
    status: 'past',
    heroImage,
    description,
    accordion,
    galleryImages,
  };
}

function eventNeedsApiEnrichment(event: DubaiOperaEvent): boolean {
  const hasImage = Boolean(event.image || event.heroImage);
  return (
    !hasImage ||
    !event.description ||
    Object.keys(event.accordion || {}).length === 0
  );
}

function mergeEventWithFetchedDetails(
  event: DubaiOperaEvent,
  fetched: DubaiOperaEvent,
): DubaiOperaEvent {
  const heroImage = event.heroImage || fetched.heroImage || toHeroImageUrl(event.image);
  const image = event.image || fetched.image || toSmallImageUrl(heroImage);

  return {
    ...event,
    image,
    heroImage: heroImage || toHeroImageUrl(image),
    description: event.description || fetched.description,
    accordion:
      Object.keys(event.accordion || {}).length > 0 ? event.accordion : fetched.accordion,
    galleryImages:
      (event.galleryImages || []).length > 0 ? event.galleryImages : fetched.galleryImages,
    summary: event.summary || fetched.summary,
    startDate: event.startDate || fetched.startDate,
    endDate: event.endDate || fetched.endDate,
  };
}

async function enrichEventFromApi(event: DubaiOperaEvent): Promise<DubaiOperaEvent> {
  const detailHtml = await fetchProductDetailHtml(event.slug);
  const fetched = parseProductDetailHtml(detailHtml, event);
  return mergeEventWithFetchedDetails(event, fetched);
}

async function enrichEventsMissingDetails(events: DubaiOperaEvent[]): Promise<DubaiOperaEvent[]> {
  const enriched: DubaiOperaEvent[] = [];

  for (let i = 0; i < events.length; i += 1) {
    const event = events[i];
    if (!eventNeedsApiEnrichment(event)) {
      enriched.push(event);
      continue;
    }

    console.log(`   [${i + 1}/${events.length}] Fetching missing details for ${event.title}`);
    try {
      enriched.push(await enrichEventFromApi(event));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`   Could not fetch details for ${event.slug}: ${message}`);
      enriched.push(event);
    }

    await sleep(300);
  }

  return enriched;
}

async function scrapePastEvents(options: CliOptions): Promise<DubaiOperaEvent[]> {
  console.log('Bootstrapping Dubai Opera session...');
  const session = await createSession();

  const listItems: DubaiOperaListItem[] = [];
  let page = options.startPage;
  let totalRecords = 0;

  while (true) {
    console.log(`Fetching past events page ${page}...`);
    const pageResult = await fetchProductsPage(session, page);
    totalRecords = pageResult.totalRecords;

    if (!pageResult.items.length) {
      break;
    }

    listItems.push(...pageResult.items);
    console.log(`   Found ${pageResult.items.length} events (${listItems.length}/${totalRecords})`);

    if (listItems.length >= totalRecords) {
      break;
    }

    page += 1;
    await sleep(250);
  }

  const uniqueBySlug = new Map<string, DubaiOperaListItem>();
  for (const item of listItems) {
    uniqueBySlug.set(item.slug, item);
  }

  let items = Array.from(uniqueBySlug.values());
  if (options.limit) {
    items = items.slice(0, options.limit);
  }

  console.log(`\nFetching details for ${items.length} events...`);
  const events: DubaiOperaEvent[] = [];

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    console.log(`   [${i + 1}/${items.length}] ${item.title}`);

    try {
      const detailHtml = await fetchProductDetailHtml(item.slug);
      events.push(parseProductDetailHtml(detailHtml, item));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`   Skipped detail fetch for ${item.slug}: ${message}`);
      events.push({
        ...item,
        status: 'past',
        heroImage: toHeroImageUrl(item.image),
        description: '',
        accordion: {},
        galleryImages: [],
      });
    }

    await sleep(300);
  }

  return events;
}

async function upsertEventsToDb(events: DubaiOperaEvent[], skipImages: boolean) {
  const org = await prisma.organization.findFirst();
  if (!org) {
    throw new Error('No organization found in the database. Please run migrations/seeds first.');
  }

  console.log(`\nTarget organization: "${org.name}" (ID: ${org.id})`);

  const imageSets = await ensureImageSets();
  await invalidateImageSetCache();
  const migrationContext = await buildMigrationContext(org.id);
  await invalidateEventSeasonCache();
  console.log(
    `Using ${imageSets.length} image sets: ${imageSets.map((set) => `${set.name} (${set.width}x${set.height})`).join(', ')}`,
  );
  console.log(
    `Venue screens ready: ${Object.keys(migrationContext.screenIds).join(', ')}`,
  );

  let insertedCount = 0;
  let updatedCount = 0;
  let imagesUploadedCount = 0;

  for (const event of events) {
    const sku = `EVT-${event.slug.toUpperCase()}`;
    const status = 'ARCHIVED';
    const start_date = parseDateString(event.startDate);
    const end_date = parseDateString(event.endDate);
    const formCopy = mapAccordionToFormFields(event.accordion || {});
    const event_dress_code_image_url = null;
    const seasonName = deriveSeasonName(start_date);
    const event_season_id = await ensureEventSeason(seasonName, migrationContext.seasonIds);
    const screenName = resolveVenueScreenName(event.summary || '');
    const screen_id = await ensureScreen(screenName, migrationContext);
    const timingsBody = event.accordion?.TIMINGS || event.accordion?.Timings || null;
    const event_default_duration = parseDurationMinutes(timingsBody);

    const existingProduct = await prisma.product.findUnique({
      where: {
        organization_id_sku: {
          organization_id: org.id,
          sku,
        },
      },
    });

    let thumbnail_url = event.image || '';
    let event_thumbnail_url = event.image || '';
    let event_seo_image_url = event.heroImage || '';

    if (!skipImages) {
      const thumbUrl = event.image
        ? await uploadImageFromUrl(event.image, `${event.slug}-thumb`)
        : null;
      const heroUrl = event.heroImage
        ? await uploadImageFromUrl(event.heroImage, `${event.slug}-hero`)
        : null;

      if (thumbUrl) {
        thumbnail_url = thumbUrl;
        event_thumbnail_url = thumbUrl;
        imagesUploadedCount += 1;
      }
      if (heroUrl) {
        event_seo_image_url = heroUrl;
        imagesUploadedCount += 1;
      }
    }

    let description = cleanDescriptionHtml(event.description || '');
    if (!skipImages && description) {
      description = await processDescriptionImages(description, event.slug);
    }

    const productData = {
      product_type: 'EVENT' as const,
      name: event.title,
      description,
      short_description: event.summary || '',
      status: status as const,
      slug: event.slug,
      start_date,
      end_date,
      thumbnail_url,
      event_thumbnail_url,
      event_seo_image_url,
      event_seo_title: event.title,
      event_seo_description: event.summary || '',
      event_timeline_heading: formCopy.event_timeline_heading,
      event_timeline_subheading: formCopy.event_timeline_subheading,
      event_timeline_programme: formCopy.event_timeline_programme,
      event_dress_code_description: formCopy.event_dress_code_description,
      event_dress_code_image_url,
      event_terms_and_conditions: formCopy.event_terms_and_conditions,
      event_cast_and_crew_description: formCopy.event_cast_and_crew_description,
      event_season_id,
      event_default_duration,
      screen_id,
      business_unit_id: migrationContext.businessUnitId,
      location_id: migrationContext.locationId,
      is_tax_inclusive: true,
      is_deleted: false,
    };

    const product = await prisma.product.upsert({
      where: {
        organization_id_sku: {
          organization_id: org.id,
          sku,
        },
      },
      update: productData,
      create: {
        ...productData,
        sku,
        organization_id: org.id,
      },
    });

    if (imageSets.length > 0) {
      const imageSetUploads = await syncProductImageSets(
        product.id,
        event,
        imageSets,
        skipImages,
      );
      imagesUploadedCount += imageSetUploads;
    }

    await syncEventSchedules(
      product.id,
      migrationContext.businessUnitId,
      event,
      start_date,
      end_date,
      screen_id,
      event_default_duration,
    );

    const galleryImages = event.galleryImages || [];
    if (galleryImages.length > 0) {
      await prisma.event_gallery.updateMany({
        where: { product_id: product.id, is_deleted: false },
        data: { is_deleted: true },
      });

      for (let index = 0; index < galleryImages.length; index += 1) {
        let imageUrl = galleryImages[index];
        if (!skipImages) {
          const uploaded = await uploadImageFromUrl(
            imageUrl,
            `${event.slug}-gallery-${index + 1}`,
          );
          if (uploaded) {
            imageUrl = uploaded;
            imagesUploadedCount += 1;
          }
        }

        await prisma.event_gallery.create({
          data: {
            product_id: product.id,
            image_url: imageUrl,
            sort_order: index + 1,
            is_active: true,
          },
        });
      }
    }

    if (existingProduct) {
      updatedCount += 1;
      console.log(`   Updated: "${event.title}" (SKU: ${sku})`);
    } else {
      insertedCount += 1;
      console.log(`   Inserted: "${event.title}" (SKU: ${sku})`);
    }
  }

  console.log('\nDatabase summary');
  console.log(`   Total processed: ${events.length}`);
  console.log(`   Inserted: ${insertedCount}`);
  console.log(`   Updated: ${updatedCount}`);
  console.log(`   Images uploaded: ${imagesUploadedCount}`);
}

function loadEventsFromJson(options: CliOptions): DubaiOperaEvent[] {
  if (!fs.existsSync(INPUT_JSON)) {
    throw new Error(`JSON file not found: ${INPUT_JSON}`);
  }

  const raw = JSON.parse(fs.readFileSync(INPUT_JSON, 'utf-8')) as Array<
    Partial<DubaiOperaEvent> & DubaiOperaListItem
  >;
  const events = raw.map(normalizeLoadedEvent);
  if (options.limit) {
    return events.slice(0, options.limit);
  }
  return events;
}

async function main() {
  const options = parseCliArgs();

  console.log('==================================================');
  console.log('Dubai Opera Past Events Migration');
  console.log('==================================================\n');

  try {
    const loadedEvents = options.fromApi
      ? await scrapePastEvents(options)
      : loadEventsFromJson(options);

    const events =
      options.fromApi || loadedEvents.every((event) => !eventNeedsApiEnrichment(event))
        ? loadedEvents
        : await (async () => {
            const needsFetch = loadedEvents.filter(eventNeedsApiEnrichment).length;
            console.log(`\nEnriching ${needsFetch} events with missing details from Dubai Opera...`);
            return enrichEventsMissingDetails(loadedEvents);
          })();

    if (options.fromApi) {
      fs.writeFileSync(OUTPUT_JSON, JSON.stringify(events, null, 2), 'utf-8');
      console.log(`\nSaved ${events.length} events to ${OUTPUT_JSON}`);
    } else {
      console.log(`Loaded ${events.length} events from ${INPUT_JSON}`);
    }

    if (!options.skipDb) {
      await upsertEventsToDb(events, options.skipImages || options.dryRun);
    } else {
      console.log('\nSkipping database insert (--skip-db or --dry-run)');
    }

    console.log('\nMigration complete');
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`\nMigration failed: ${message}`);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
