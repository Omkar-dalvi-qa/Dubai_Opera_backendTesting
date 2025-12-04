import { prisma } from '../../src/config/prisma';

function generateSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Attributes represent product/service features
// Each attribute's values are the sub-points/options for that feature
const attributes = [
  {
    name: 'Duration',
    values: [
      { value: '30 Minutes', sort_order: 1 },
      { value: '1 Hour', sort_order: 2 },
      { value: '1.5 Hours', sort_order: 3 },
      { value: '2 Hours', sort_order: 4 },
      { value: '3 Hours', sort_order: 5 },
      { value: 'Half Day (4 Hours)', sort_order: 6 },
      { value: 'Full Day', sort_order: 7 },
    ],
  },
  {
    name: 'Language',
    values: [
      { value: 'English', sort_order: 1 },
      { value: 'Arabic', sort_order: 2 },
      { value: 'Hindi', sort_order: 3 },
      { value: 'French', sort_order: 4 },
      { value: 'German', sort_order: 5 },
      { value: 'Mandarin', sort_order: 6 },
      { value: 'Japanese', sort_order: 7 },
      { value: 'Spanish', sort_order: 8 },
    ],
  },
  {
    name: 'Difficulty Level',
    values: [
      { value: 'Beginner', sort_order: 1 },
      { value: 'Intermediate', sort_order: 2 },
      { value: 'Advanced', sort_order: 3 },
      { value: 'Expert', sort_order: 4 },
      { value: 'All Levels', sort_order: 5 },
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
    name: 'Session Type',
    values: [
      { value: 'Public Session', sort_order: 1 },
      { value: 'Private Session', sort_order: 2 },
      { value: 'Group Lesson', sort_order: 3 },
      { value: 'Private Lesson', sort_order: 4 },
      { value: 'Competition', sort_order: 5 },
      { value: 'Recreational', sort_order: 6 },
    ],
  },
 

  {
    name: 'Skate Size',
    values: [
      { value: 'EU 25-27 (Kids)', sort_order: 1 },
      { value: 'EU 28-30 (Kids)', sort_order: 2 },
      { value: 'EU 31-33 (Kids)', sort_order: 3 },
      { value: 'EU 34-36 (Youth)', sort_order: 4 },
      { value: 'EU 37-39 (Youth)', sort_order: 5 },
      { value: 'EU 40-42 (Adult)', sort_order: 6 },
      { value: 'EU 43-45 (Adult)', sort_order: 7 },
      { value: 'EU 46-48 (Adult)', sort_order: 8 },
    ],
  },
  {
    name: 'Visit Type',
    values: [
      { value: 'General Admission', sort_order: 1 },
      { value: 'Guided Tour', sort_order: 2 },
      { value: 'Self-Guided Tour', sort_order: 3 },
      { value: 'Group Tour', sort_order: 4 },
      { value: 'Private Tour', sort_order: 5 },
      { value: 'Educational Visit', sort_order: 6 },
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
      { value: 'Stroller Friendly', sort_order: 6 },
    ],
  },
  {
    name: 'Weather Dependency',
    values: [
      { value: 'Weather Independent', sort_order: 1 },
      { value: 'Indoor Only', sort_order: 2 },
      { value: 'Climate Controlled', sort_order: 3 },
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
  {
    name: 'Photo Package',
    values: [
      { value: 'No Photos', sort_order: 1 },
      { value: 'Basic Photo Package', sort_order: 2 },
      { value: 'Premium Photo Package', sort_order: 3 },
      { value: 'VIP Photo Experience', sort_order: 4 },
      { value: 'Professional Photography', sort_order: 5 },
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

