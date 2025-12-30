import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function seedImageSets() {
  console.log('Seeding image sets...');

  const imageSets = [
    {
      name: 'Product Thumbnail',
      description: 'Small thumbnail image for product listings',
      width: 300,
      height: 300,
      is_primary: false,
      is_active: true,
    },
    {
      name: 'Product Banner',
      description: 'Large banner image for product details',
      width: 800,
      height: 400,
      is_primary: true,
      is_active: true,
    },
    {
      name: 'Product Gallery',
      description: 'High resolution image for product gallery',
      width: 1200,
      height: 1200,
      is_primary: false,
      is_active: true,
    },
  ];

  for (const imageSet of imageSets) {
    await prisma.image_set.upsert({
      where: {
        name: imageSet.name,
      },
      update: {},
      create: imageSet,
    });
  }

  console.log('Image sets seeded successfully');
}
