import { prisma } from '../src/config/prisma';
import { UploadService } from '../src/modules/v1/dashboard/upload/upload.service';
import * as fs from 'fs';
import * as path from 'path';

const uploadService = new UploadService();

// Helper to convert dynamic date strings (e.g. "Thursday 28 May 2026") to Date objects
function parseDateString(dateStr: string): Date | null {
  if (!dateStr) return null;
  // Remove weekday prefix if present (e.g. "Thursday ")
  const cleanStr = dateStr.replace(/^[a-zA-Z]+,?\s+/, '');
  const parsed = Date.parse(cleanStr);
  if (isNaN(parsed)) {
    const directParsed = Date.parse(dateStr);
    return isNaN(directParsed) ? null : new Date(directParsed);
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

    // Return the full public URL (bucket URL when bucket is configured,
    // otherwise the local file path).
    return uploaded.url;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`   ⚠️  Image upload failed (${imageUrl}): ${message}`);
    return null;
  }
}

async function main() {
  console.log(`==================================================`);
  console.log(`📥 Starting Database Insertion of Dubai Opera Events`);
  console.log(`==================================================\n`);

  try {
    // 1. Fetch first organization in the database
    const org = await prisma.organization.findFirst();
    if (!org) {
      throw new Error("No organization found in the database. Please run migrations/seeds first.");
    }
    console.log(`🏢 Target Organization: "${org.name}" (ID: ${org.id})`);

    const hasBucket =
      !!(process.env['BUCKET_HOST'] || '').trim() &&
      !!(process.env['BUCKET_NAME'] || '').trim();
    console.log(
      hasBucket
        ? `📦 Upload target: ${process.env['BUCKET_HOST']}/${process.env['BUCKET_NAME']}/uploads/...`
        : `📦 Upload target: local public/uploads (no bucket env)`,
    );

    // 2. Read comp_evenst_details.json
    const detailsPath = path.join(__dirname, './comp_evenst_details.json');
    if (!fs.existsSync(detailsPath)) {
      throw new Error(`Input file 'comp_evenst_details.json' not found at: ${detailsPath}`);
    }

    const events = JSON.parse(fs.readFileSync(detailsPath, 'utf-8'));
    console.log(`📂 Loaded ${events.length} detailed events from comp_evenst_details.json`);

    let insertedCount = 0;
    let updatedCount = 0;
    let imagesUploadedCount = 0;

    for (const event of events) {
      const sku = `EVT-${event.slug.toUpperCase()}`;

      // Map enums
      const status = event.status === 'upcoming' ? 'OPEN_TO_SALE' : 'ARCHIVED';

      // Parse dates
      const start_date = parseDateString(event.startDate);
      const end_date = parseDateString(event.endDate);

      // Accordion data mapping
      const accordion = event.accordion || {};

      // 1. TIMINGS Accordion Item
      const timingsBody = accordion["TIMINGS"] || accordion["Timings"] || null;
      const event_timeline_heading = timingsBody ? "TIMINGS" : null;
      const event_timeline_subheading = timingsBody ? "Event Timings" : null;
      const event_timeline_programme = timingsBody || null;

      // 2. DRESS CODE & AGE LIMIT Accordion Item
      const dressCodeBody = accordion["DRESS CODE & AGE LIMIT"] || accordion["Dress Code & Age Limit"] || null;
      const event_dress_code_description = dressCodeBody || null;
      const event_dress_code_image_url = null; // Default to null

      // 3. TERMS & CONDITIONS Accordion Item
      const termsBody = accordion["TERMS & CONDITIONS"] || accordion["Terms & Conditions"] || accordion["TERMS AND CONDITIONS"] || null;
      const event_terms_and_conditions = termsBody || null;

      // 4. CAST & CREW Accordion Item
      const castBody = accordion["CAST & CREDITS"] || accordion["Cast & Credits"] || null;
      const event_cast_and_crew_description = castBody || null;

      // Check if product exists to log insert vs update
      const existingProduct = await prisma.product.findUnique({
        where: {
          organization_id_sku: {
            organization_id: org.id,
            sku: sku
          }
        }
      });

      let thumbnail_url = event.image || '';
      let event_thumbnail_url = event.image || '';
      let event_media_url = event.heroImage || '';
      let event_seo_image_url = event.heroImage || '';

      // Upload images to bucket for every product (new & existing)
      const thumbUrl = event.image
        ? await uploadImageFromUrl(event.image, `${event.slug}-thumb`)
        : null;
      const heroUrl = event.heroImage
        ? await uploadImageFromUrl(event.heroImage, `${event.slug}-hero`)
        : null;

      if (thumbUrl) {
        thumbnail_url = thumbUrl;
        event_thumbnail_url = thumbUrl;
        imagesUploadedCount++;
      }
      if (heroUrl) {
        event_media_url = heroUrl;
        event_seo_image_url = heroUrl;
        imagesUploadedCount++;
      }

      const productData = {
        product_type: 'EVENT' as any,
        name: event.title,
        description: event.description || '',
        short_description: event.summary || '',
        status: status as any,
        slug: event.slug,
        start_date,
        end_date,
        thumbnail_url,
        event_thumbnail_url,
        event_media_url,
        event_seo_image_url,
        event_seo_title: event.title,
        event_seo_description: event.summary || '',
        event_timeline_heading,
        event_timeline_subheading,
        event_timeline_programme,
        event_dress_code_description,
        event_dress_code_image_url,
        event_terms_and_conditions,
        event_cast_and_crew_description,
        is_tax_inclusive: true,
        is_deleted: false
      };

      await prisma.product.upsert({
        where: {
          organization_id_sku: {
            organization_id: org.id,
            sku: sku
          }
        },
        update: productData,
        create: {
          ...productData,
          sku: sku,
          organization_id: org.id
        }
      });

      if (existingProduct) {
        updatedCount++;
        console.log(`   🔄 Updated: "${event.title}" (SKU: ${sku})`);
      } else {
        insertedCount++;
        console.log(`   🆕 Inserted: "${event.title}" (SKU: ${sku})`);
      }
    }

    console.log(`\n==================================================`);
    console.log(`📊 DB Insertion Summary`);
    console.log(`==================================================`);
    console.log(`   └─ Total Products Processed: ${events.length}`);
    console.log(`   └─ New Products Inserted   : ${insertedCount}`);
    console.log(`   └─ Existing Products Updated: ${updatedCount}`);
    console.log(`   └─ Images Uploaded to Bucket : ${imagesUploadedCount}`);
    console.log(`\n✅ Database insertion complete!`);

  } catch (error: any) {
    console.error(`\n❌ Error during database insertion:`, error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
