import { prisma } from '../../src/config/prisma';

export async function seedCategories(): Promise<void> {
  console.log('📂 Seeding Categories...');

  const categories = [
    {
      name: 'Courses',
      slug: 'course',
      description: 'Courses are the main product type in the system',
      is_active: true,
    },
    {
      name: 'Adventure & Sports',
      slug: 'adventure-sports',
      description: 'Thrilling adventure activities and sports experiences',
      is_active: true,
    },
    {
      name: 'Entertainment',
      slug: 'entertainment',
      description: 'Live shows, concerts, and entertainment events',
      is_active: true,
    },
    {
      name: 'Family & Kids',
      slug: 'family-kids',
      description: 'Family-friendly activities and kids entertainment',
      is_active: true,
    },
    {
      name: 'Food & Dining',
      slug: 'food-dining',
      description: 'Culinary experiences, restaurants, and food tours',
      is_active: true,
    },
    {
      name: 'Culture & Heritage',
      slug: 'culture-heritage',
      description: 'Cultural experiences, museums, and heritage sites',
      is_active: true,
    },
    {
      name: 'Wellness & Spa',
      slug: 'wellness-spa',
      description: 'Relaxation, wellness, and spa experiences',
      is_active: true,
    },
    {
      name: 'Nightlife',
      slug: 'nightlife',
      description: 'Bars, clubs, and nightlife experiences',
      is_active: true,
    },
    {
      name: 'Shopping',
      slug: 'shopping',
      description: 'Retail experiences and shopping destinations',
      is_active: true,
    },
    {
      name: 'Tours & Sightseeing',
      slug: 'tours-sightseeing',
      description: 'City tours, sightseeing, and guided experiences',
      is_active: true,
    },
    {
      name: 'Education & Learning',
      slug: 'education-learning',
      description: 'Educational workshops, classes, and learning experiences',
      is_active: true,
    },
    {
      name: 'Outdoor & Nature',
      slug: 'outdoor-nature',
      description: 'Outdoor activities and nature experiences',
      is_active: true,
    },
    {
      name: 'Special Events',
      slug: 'special-events',
      description: 'Exclusive events, celebrations, and special occasions',
      is_active: true,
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

