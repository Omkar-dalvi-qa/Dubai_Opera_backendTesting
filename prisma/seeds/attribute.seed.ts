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
    name: 'Group Size',
    values: [
      { value: 'Solo', sort_order: 1 },
      { value: 'Couple', sort_order: 2 },
      { value: 'Small Group (3–5)', sort_order: 3 },
      { value: 'Medium Group (6–10)', sort_order: 4 },
      { value: 'Large Group (11–20)', sort_order: 5 },
      { value: 'Group (20+)', sort_order: 6 },
    ],
  },
  {
    name: 'Accessibility',
    values: [
      { value: 'Wheelchair Accessible', sort_order: 1 },
      { value: 'Assisted Access Available', sort_order: 2 },
      { value: 'Not Wheelchair Accessible', sort_order: 3 },
    ],
  },
  {
    name: 'Visit Type',
    values: [
      { value: 'Walk-in', sort_order: 1 },
      { value: 'Pre-booked', sort_order: 2 },
      { value: 'Guided', sort_order: 3 },
      { value: 'Self-guided', sort_order: 4 },
    ],
  },
  {
    name: 'Session Type',
    values: [
      { value: 'Timed Session', sort_order: 1 },
      { value: 'Open Session', sort_order: 2 },
      { value: 'Private Session', sort_order: 3 },
      { value: 'Group Session', sort_order: 4 },
    ],
  },
  {
    name: 'Difficulty Level',
    values: [
      { value: 'Beginner', sort_order: 1 },
      { value: 'Intermediate', sort_order: 2 },
      { value: 'Advanced', sort_order: 3 },
    ],
  },
  {
    name: 'Weather Dependency',
    values: [
      { value: 'Weather Independent', sort_order: 1 },
      { value: 'Partially Weather Dependent', sort_order: 2 },
      { value: 'Weather Dependent', sort_order: 3 },
    ],
  },
  {
    name: 'Course Sessions',
    values: [
      { value: 'Foundation 1', sort_order: 1 },
      { value: 'Foundation 2', sort_order: 2 },
      { value: 'Foundation 3', sort_order: 3 },
      { value: 'Foundation 4', sort_order: 4 },
      { value: 'Foundation 5', sort_order: 5 },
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
