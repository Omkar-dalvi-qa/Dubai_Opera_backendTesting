import { PrismaClient } from '@prisma/client';

import { Menu } from '../../src/types/index';
import { RolePayload } from '../../src/modules/dashboard/roles/roles.types';

const prisma = new PrismaClient();

const roles: RolePayload[] = [
  {
    name: 'admin',
    description: 'Admin',
    is_active: true,
  },
  {
    name: 'manager',
    description: 'Manager',
    is_active: true,
  },
  {
    name: 'staff',
    description: 'Staff',
    is_active: true,
  },
];

export async function seed(): Promise<void> {}

if (require.main === module) {
  seed()
    .then(() => {
      console.log('Menu seeding completed successfully.');
    })
    .catch(error => {
      console.error('Menu seeding failed:', error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
