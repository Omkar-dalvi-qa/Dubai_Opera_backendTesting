import { product_type } from '@prisma/client';
import { prisma } from '../../src/config/prisma';

export async function seedCategories(): Promise<void> {
  console.log('📂 Seeding Categories...');

  const categories = [
    {
      name: 'Opera',
      slug: 'opera',
      description: 'World-class opera performances featuring international casts',
      is_active: true,
      product_type: product_type.EVENT,
    },
    {
      name: 'Ballet & Dance',
      slug: 'ballet-dance',
      description: 'Classical ballet, contemporary dance, and choreography showcases',
      is_active: true,
      product_type: product_type.EVENT,
    },
    {
      name: 'Classical Music',
      slug: 'classical-music',
      description: 'Orchestral concerts, symphonies, and classical recitals',
      is_active: true,
      product_type: product_type.EVENT,
    },
    {
      name: 'Concerts',
      slug: 'concerts',
      description: 'Live music performances across genres from global artists',
      is_active: true,
      product_type: product_type.EVENT,
    },
    {
      name: 'Theatre & Musicals',
      slug: 'theatre-musicals',
      description: 'Broadway-style shows, plays, and musical productions',
      is_active: true,
      product_type: product_type.EVENT,
    },
    {
      name: 'Comedy Shows',
      slug: 'comedy-shows',
      description: 'Stand-up comedy and live entertainment performances',
      is_active: true,
      product_type: product_type.EVENT,
    },
    {
      name: 'Cultural Performances',
      slug: 'cultural-performances',
      description: 'Traditional and international cultural showcases',
      is_active: true,
      product_type: product_type.EVENT,
    },
    {
      name: 'Special Performances',
      slug: 'special-performances',
      description: 'Limited-run events, guest appearances, and unique productions',
      is_active: true,
      product_type: product_type.EVENT,
    },
    {
      name: 'Festivals & Series',
      slug: 'festivals-series',
      description: 'Curated event series, seasonal festivals, and themed programs',
      is_active: true,
      product_type: product_type.EVENT,
    },
    
  ];

  let createdCount = 0;
  let updatedCount = 0;

  for (const category of categories) {
    try {
      const existing = await prisma.category.findFirst({
        where: {
          slug: category.slug,
          is_deleted: false,
        },
      });

      let categoryRecord;
      if (existing) {
        categoryRecord = await prisma.category.update({
          where: { id: existing.id },
          data: {
            name: category.name,
            description: category.description,
            is_active: category.is_active,
          },
        });
        updatedCount++;
      } else {
        categoryRecord = await prisma.category.create({
          data: {
            name: category.name,
            slug: category.slug,
            description: category.description,
            is_active: category.is_active,
            is_deleted: false,
          },
        });
        createdCount++;
      }

      console.log(`  ✅ Category seeded: ${categoryRecord.name} (${categoryRecord.slug})`);
    } catch (error) {
      console.error(`❌ Error seeding category ${category.name}:`, error);
    }
  }

  console.log(
    `✅ Categories seeded successfully! (Created: ${createdCount}, Updated: ${updatedCount})`,
  );
}

if (require.main === module) {
  (async () => {
    try {
      await seedCategories();
      console.log('Category seeding completed.');
    } catch (err) {
      console.error('Category seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}

