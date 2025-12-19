// import { PrismaClient } from '@prisma/client';
// const prisma = new PrismaClient();
import { prisma } from '../../src/config/prisma';
import bcrypt from 'bcryptjs';

const other_users = [
  {
    username: 'santosh',
    first_name: 'Santosh',
    last_name: 'Bhagat',
    email: 'sb@enpointe.io',
    is_active: true,
  },
  {
    username: 'farhad03',
    first_name: 'Santosh',
    last_name: 'Kumar',
    email: 'farhad@gmail.com',
    is_active: true,
  },
  {
    username: 'manav',
    first_name: 'Manav',
    last_name: 'Rathod',
    email: 'manav@gmail.com',
    is_active: true,
  },
  {
    username: 'posuser',
    first_name: 'POS',
    last_name: 'User',
    email: 'posuser@gmail.com',
    is_active: true,
    is_pos_user: true,
  },
  {
    username: 'posuser1',
    first_name: 'POS',
    last_name: 'User',
    email: 'posuser1@gmail.com',
    is_active: true,
    is_pos_user: true,
  },
];

export async function seedUser(organization_id: number, role_id: number): Promise<void> {
  console.log('👤 Seeding Super Admin user...');

  const hashedPassword = await bcrypt.hash('Super@123', 10);

  await prisma.users.upsert({
    where: {
      username_organization_id_is_deleted: {
        username: 'superadmin',
        organization_id,
        is_deleted: false,
      },
    },
    update: {
      first_name: 'Super',
      last_name: 'Admin',
      password_hash: hashedPassword,
      is_active: true,
      organization_id,
      role_id,
      email: 'superadmin@gmail.com',
    },
    create: {
      username: 'superadmin',
      first_name: 'Super',
      last_name: 'Admin',
      email: 'superadmin@gmail.com',
      password_hash: hashedPassword,
      is_verified: true,
      is_active: true,
      organization_id,
      role_id,
    },
  });

  console.log('✅ Super Admin user seeded successfully.');

  for (const user of other_users) {
    await prisma.users.upsert({
      where: {
        username_organization_id_is_deleted: {
          username: user.username,
          organization_id,
          is_deleted: false,
        },
      },
      update: {
        ...user,
        password_hash: await bcrypt.hash('Super@123', 10),
        organization_id,
        role_id,
      },
      create: {
        ...user,
        password_hash: await bcrypt.hash('Super@123', 10),
        organization_id,
        role_id,
      },
    });
  }
}

if (require.main === module) {
  (async () => {
    const org = await prisma.organization.findFirst();
    const role = await prisma.roles.findFirst();
    if (!org || !role) throw new Error('Organization and Role must be seeded first.');
    await seedUser(org.id, role.id);
  })()
    .then(() => console.log('User seeding completed.'))
    .catch(err => {
      console.error('User seeding failed:', err);
      process.exit(1);
    })
    .finally(async () => await prisma.$disconnect());
}
