import { prisma } from '../../src/config/prisma';

function generateSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const attributes = [
  {
    name: 'Size',
    values: [
      { value: 'Small', sort_order: 1 },
      { value: 'Medium', sort_order: 2 },
      { value: 'Large', sort_order: 3 },
      { value: 'Extra Large', sort_order: 4 },
      { value: 'XXL', sort_order: 5 },
    ],
  },
  {
    name: 'Color',
    values: [
      { value: 'Red', sort_order: 1 },
      { value: 'Blue', sort_order: 2 },
      { value: 'Green', sort_order: 3 },
      { value: 'Yellow', sort_order: 4 },
      { value: 'Black', sort_order: 5 },
      { value: 'White', sort_order: 6 },
      { value: 'Purple', sort_order: 7 },
      { value: 'Orange', sort_order: 8 },
    ],
  },
  {
    name: 'Material',
    values: [
      { value: 'Cotton', sort_order: 1 },
      { value: 'Polyester', sort_order: 2 },
      { value: 'Wool', sort_order: 3 },
      { value: 'Silk', sort_order: 4 },
      { value: 'Leather', sort_order: 5 },
      { value: 'Synthetic', sort_order: 6 },
    ],
  },
  {
    name: 'Duration',
    values: [
      { value: '1 Hour', sort_order: 1 },
      { value: '2 Hours', sort_order: 2 },
      { value: '3 Hours', sort_order: 3 },
      { value: 'Half Day (4 Hours)', sort_order: 4 },
      { value: 'Full Day (8 Hours)', sort_order: 5 },
      { value: 'Multi-Day', sort_order: 6 },
    ],
  },
  {
    name: 'Language',
    values: [
      { value: 'English', sort_order: 1 },
      { value: 'Spanish', sort_order: 2 },
      { value: 'French', sort_order: 3 },
      { value: 'German', sort_order: 4 },
      { value: 'Italian', sort_order: 5 },
      { value: 'Mandarin', sort_order: 6 },
      { value: 'Japanese', sort_order: 7 },
    ],
  },
  {
    name: 'Difficulty Level',
    values: [
      { value: 'Beginner', sort_order: 1 },
      { value: 'Intermediate', sort_order: 2 },
      { value: 'Advanced', sort_order: 3 },
      { value: 'Expert', sort_order: 4 },
    ],
  },
  {
    name: 'Age Group',
    values: [
      { value: 'Kids (5-12)', sort_order: 1 },
      { value: 'Teenagers (13-17)', sort_order: 2 },
      { value: 'Adults (18+)', sort_order: 3 },
      { value: 'Seniors (65+)', sort_order: 4 },
      { value: 'All Ages', sort_order: 5 },
    ],
  },
  {
    name: 'Location Type',
    values: [
      { value: 'Indoor', sort_order: 1 },
      { value: 'Outdoor', sort_order: 2 },
      { value: 'Virtual', sort_order: 3 },
      { value: 'Hybrid', sort_order: 4 },
    ],
  },
  {
    name: 'Event Format',
    values: [
      { value: 'Workshop', sort_order: 1 },
      { value: 'Seminar', sort_order: 2 },
      { value: 'Conference', sort_order: 3 },
      { value: 'Exhibition', sort_order: 4 },
      { value: 'Performance', sort_order: 5 },
      { value: 'Tour', sort_order: 6 },
      { value: 'Class', sort_order: 7 },
    ],
  },
  {
    name: 'Accessibility',
    values: [
      { value: 'Wheelchair Accessible', sort_order: 1 },
      { value: 'Hearing Assistance', sort_order: 2 },
      { value: 'Visual Assistance', sort_order: 3 },
      { value: 'Mobility Assistance', sort_order: 4 },
      { value: 'Fully Accessible', sort_order: 5 },
    ],
  },
  {
    name: 'Weather Dependency',
    values: [
      { value: 'Weather Independent', sort_order: 1 },
      { value: 'Fair Weather Only', sort_order: 2 },
      { value: 'Rain or Shine', sort_order: 3 },
      { value: 'Indoor Alternative Available', sort_order: 4 },
    ],
  },
  {
    name: 'Group Size',
    values: [
      { value: 'Individual (1 person)', sort_order: 1 },
      { value: 'Small Group (2-5)', sort_order: 2 },
      { value: 'Medium Group (6-15)', sort_order: 3 },
      { value: 'Large Group (16-50)', sort_order: 4 },
      { value: 'Very Large Group (50+)', sort_order: 5 },
    ],
  },
];

export async function seedAttributes() {
  console.log('🏷️  Seeding Attributes...');
  const createdAttributes: number[] = [];
  let createdCount = 0;
  let updatedCount = 0;
  let valuesCreatedCount = 0;
  let valuesUpdatedCount = 0;

  for (const attr of attributes) {
    try {
      const slug = generateSlug(attr.name);
      const existing = await prisma.attribute.findFirst({
        where: {
          slug: slug,
          is_deleted: false,
        },
      });

      let attribute;
      if (existing) {
        attribute = await prisma.attribute.update({
          where: { id: existing.id },
          data: {
            name: attr.name,
            is_active: true,
          },
        });
        updatedCount++;
      } else {
        attribute = await prisma.attribute.create({
          data: {
            name: attr.name,
            slug: slug,
            is_active: true,
            is_deleted: false,
          },
        });
        createdCount++;
      }
      createdAttributes.push(attribute.id);

      // Seed attribute values
      for (const attrValue of attr.values) {
        try {
          const existingValue = await prisma.attribute_value.findFirst({
            where: {
              attribute_id: attribute.id,
              value: attrValue.value,
            },
          });

          if (existingValue) {
            await prisma.attribute_value.update({
              where: { id: existingValue.id },
              data: {
                sort_order: attrValue.sort_order,
              },
            });
            valuesUpdatedCount++;
          } else {
            await prisma.attribute_value.create({
              data: {
                attribute_id: attribute.id,
                value: attrValue.value,
                sort_order: attrValue.sort_order,
              },
            });
            valuesCreatedCount++;
          }
        } catch (error) {
          console.error(
            `❌ Error seeding attribute value "${attrValue.value}" for attribute "${attr.name}":`,
            error,
          );
        }
      }
    } catch (error) {
      console.error(`❌ Error seeding attribute ${attr.name}:`, error);
    }
  }

  console.log(
    `✅ Attributes seeded successfully! (Created: ${createdCount}, Updated: ${updatedCount})`,
  );
  console.log(
    `✅ Attribute Values seeded successfully! (Created: ${valuesCreatedCount}, Updated: ${valuesUpdatedCount})`,
  );
  return createdAttributes;
}

if (require.main === module) {
  (async () => {
    try {
      await seedAttributes();
      console.log('Attribute seeding completed.');
    } catch (err) {
      console.error('Attribute seeding failed:', err);
      process.exit(1);
    } finally {
      await prisma.$disconnect();
    }
  })();
}

