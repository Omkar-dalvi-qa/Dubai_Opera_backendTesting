import { prisma } from '../../src/config/prisma';
import bcrypt from 'bcryptjs';

const other_users = [
  // {
  //   username: 'clientadmin',
  //   first_name: 'Client',
  //   last_name: 'Admin',
  //   email: 'clientadmin@emaar.com',
  //   is_active: true,
  //   is_pos_user: false,
  // },
  // {
  //   username: 'eventmanager',
  //   first_name: 'Event',
  //   last_name: 'Manager',
  //   email: 'event.manager@emaar.com',
  //   is_active: true,
  //   is_pos_user: false,
  // },
  // {
  //   username: 'opsmanager',
  //   first_name: 'Operations',
  //   last_name: 'Manager',
  //   email: 'operations.manager@emaar.com',
  //   is_active: true,
  //   is_pos_user: false,
  // },
  {
    username: 'possupervisor',
    first_name: 'POS',
    last_name: 'Supervisor',
    email: 'pos.supervisor@emaar.com',
    is_active: true,
    is_pos_user: true,
    is_supervisor: true,
  },
  {
    username: 'posuser',
    first_name: 'POS',
    last_name: 'User',
    email: 'pos.user@emaar.com',
    is_active: true,
    is_pos_user: true,
  },
  // {
  //   username: 'financeuser',
  //   first_name: 'Finance',
  //   last_name: 'User',
  //   email: 'finance@emaar.com',
  //   is_active: true,
  //   is_pos_user: false,
  // },
  // {
  //   username: 'supportuser',
  //   first_name: 'Support',
  //   last_name: 'Agent',
  //   email: 'support@nuvio.com',
  //   is_active: true,
  //   is_pos_user: false,
  // },
];

// const dubai_ice_rink_instructors = [
//   { username: 'ice_john', first_name: 'John', last_name: 'Doe', email: 'john@dubaiicerink.com' },
//   { username: 'ice_jane', first_name: 'Jane', last_name: 'Lee', email: 'jane@dubaiicerink.com' },
//   { username: 'ice_ali', first_name: 'Ali', last_name: 'Khan', email: 'ali@dubaiicerink.com' },
//   { username: 'ice_sara', first_name: 'Sara', last_name: 'Ali', email: 'sara@dubaiicerink.com' },
//   { username: 'ice_mike', first_name: 'Mike', last_name: 'Ray', email: 'mike@dubaiicerink.com' },
// ];

export async function seedUser(
  organization_id: number,
  role_id: number,
  superAdminOnly = false,
): Promise<void> {
  console.log('👤 Seeding Super Admin user...');

  const hashedPassword = await bcrypt.hash('Super@123', 10);

  const existingSuperAdmin = await prisma.users.findFirst({
    where: {
      username: 'superadmin',
      organization_id,
      is_deleted: false,
      is_active: true,
    },
  });

  if (existingSuperAdmin) {
    await prisma.users.update({
      where: { id: existingSuperAdmin.id },
      data: {
        first_name: 'Super',
        last_name: 'Admin',
        password_hash: hashedPassword,
        is_active: true,
        is_deleted: false,
        is_super_admin: true,
        organization_id,
        role_id,
        email: 'superadmin@gmail.com',
      },
    });
  } else {
    await prisma.users.create({
      data: {
        username: 'superadmin',
        first_name: 'Super',
        last_name: 'Admin',
        email: 'superadmin@gmail.com',
        password_hash: hashedPassword,
        is_verified: true,
        is_active: true,
        is_super_admin: true,
        organization_id,
        role_id,
      },
    });
  }

  const businessUnit = await prisma.business_unit.findFirst({
    where: { code: 'DXB-OPERA', organization_id, is_deleted: false },
    select: { id: true },
  });
  if (!businessUnit) return;

  console.log('✅ Super Admin user seeded successfully.');
  if (!superAdminOnly) {
    for (const user of other_users) {
      const existingUser = await prisma.users.findFirst({
        where: {
          username: user.username,
          organization_id,
          is_deleted: false,
          is_active: true,
        },
      });

      const userPasswordHash = await bcrypt.hash('Super@123', 10);

      if (existingUser) {
        await prisma.users.update({
          where: { id: existingUser.id },
          data: {
            ...user,
            password_hash: userPasswordHash,
            organization_id,
            role_id,
            is_deleted: false,
            userBusinessUnitMaps:{
              upsert:{
                where: {
                  user_id_organization_id_business_unit_id: {
                    user_id: existingUser.id,
                    organization_id,
                    business_unit_id: businessUnit.id,
                  },
                },
                update:{
                  business_unit_id: businessUnit.id,
                },
                create:{
                  business_unit_id: businessUnit.id,
                  organization_id,
                },
              },
            },
          },
        });
      } else {
        await prisma.users.create({
          data: {
            ...user,
            password_hash: userPasswordHash,
            organization_id,
            role_id,
            userBusinessUnitMaps:{
              create:{
                business_unit_id: businessUnit.id,
                organization_id,
              },
            },
          },
        });
      }
    }
  }
}

if (require.main === module) {
  (async () => {
    const org = await prisma.organization.findFirst();
    const role = await prisma.roles.findFirst();
    if (!org || !role) throw new Error('Organization and Role must be seeded first.');
    await seedUser(org.id, role.id, true);
  })()
    .then(() => console.log('User seeding completed.'))
    .catch(err => {
      console.error('User seeding failed:', err);
      process.exit(1);
    })
    .finally(async () => await prisma.$disconnect());
}

// export async function seedInstructors(
//   organization_id: number,
//   role_id: number,
// ): Promise<void> {
//   const businessUnit = await prisma.business_unit.findFirst({
//     where: { code: 'ICE-RNK', organization_id, is_deleted: false },
//     select: { id: true },
//   });
//   if (!businessUnit) return;
//   const hashedPassword = await bcrypt.hash('Super@123', 10);
//   for (const user of dubai_ice_rink_instructors) {
//     const existingInstructor = await prisma.users.findFirst({
//       where: {
//         username: user.username,
//         organization_id,
//         is_deleted: false,
//         is_active: true,
//       },
//     });

//     if (existingInstructor) {
//       await prisma.users.update({
//         where: { id: existingInstructor.id },
//         data: {
//           ...user,
//           password_hash: hashedPassword,
//           organization_id,
//           role_id,
//           is_active: true,
//           is_deleted: false,
//           is_instructor: true,
//           business_unit_id: businessUnit.id,
//         },
//       });
//     } else {
//       await prisma.users.create({
//         data: {
//           ...user,
//           password_hash: hashedPassword,
//           organization_id,
//           role_id,
//           is_active: true,
//           is_instructor: true,
//           business_unit_id: businessUnit.id,
//         },
//       });
//     }
//   }
// }
