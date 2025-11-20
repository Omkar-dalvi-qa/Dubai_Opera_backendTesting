import { prisma } from '@/config/prisma';
import { CreateMenusByBusinessUnitPayload } from './menus.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import type { Prisma } from '@prisma/client';
import { isSuperAdmin } from '@/utils/commonFunctions';

export class MenusService {
  // menu builder

  // async getMenus() {
  //   return {};
  // }

  // async updateMenus(payload: MenusPayload[]) {
  //   if (payload.length === 0) {
  //     throw new Error('Menus data is required');
  //   }

  //   await prisma.$transaction(async tx => {
  //     const deletemenus = await tx.menus.updateMany({
  //       data: {
  //         is_deleted: true,
  //         is_active: false,
  //       },
  //     });

  //     for (const menu of payload) {
  //       const { path, label, icon, sort_order, children } = menu;

  //       const parentMenu = await tx.menus.upsert({
  //         where: {
  //           path_is_deleted: {
  //             path: path ?? '',
  //             is_deleted: false,
  //           },
  //         },
  //         create: {
  //           path: path ?? '',
  //           label: label ?? '',
  //           icon: icon ?? '',
  //           sort_order: sort_order ?? 0,
  //           is_active: true,
  //           is_deleted: false,
  //           parent_id: null,
  //         },
  //         update: {
  //           label: label ?? '',
  //           icon: icon ?? '',
  //           sort_order: sort_order ?? 0,
  //           is_active: true,
  //           is_deleted: false,
  //           parent_id: null,
  //         },
  //       });

  //       if (children && children.length > 0) {
  //         for (const child of children) {
  //           const { path, label, icon, sort_order } = child;
  //           const childMenu = await tx.menus.upsert({
  //             where: {
  //               path_is_deleted: {
  //                 path: path ?? '',
  //                 is_deleted: false,
  //               },
  //             },
  //             create: {
  //               path: path ?? '',
  //               label: label ?? '',
  //               icon: icon ?? '',
  //               sort_order: sort_order ?? 0,
  //               parent_id: parentMenu.id,
  //               is_active: true,
  //               is_deleted: false,
  //             },
  //             update: {
  //               label: label ?? '',
  //               icon: icon ?? '',
  //               sort_order: sort_order ?? 0,
  //               parent_id: parentMenu.id,
  //               is_active: true,
  //               is_deleted: false,
  //             },
  //           });
  //         }
  //       }
  //     }
  //   });
  //   return {};
  // }

  // async deleteMenus() {
  //   return {};
  // }

  // menu permissions
  async updatePermissions(
    payload: CreateMenusByBusinessUnitPayload,
    user: AuthenticatedRequest['user'],
  ) {
    const { business_unit_id, menu_data } = payload;

    await prisma.$transaction(async tx => {
      const existingBusinessUnit = await tx.business_unit.findUnique({
        where: {
          id: business_unit_id,
          organization_id: user.organization.id,
          is_deleted: false,
        },
      });

      if (!existingBusinessUnit) {
        throw new Error('Business unit not found');
      }

      for (const menu of menu_data) {
        const existingRole = await tx.roles.findUnique({
          where: {
            id: menu.role_id,
            organization_id: user.organization.id,
            is_deleted: false,
          },
        });

        if (!existingRole) {
          throw new Error('Role not found');
        }

        for (const menuItem of menu.menus) {
          const existingMenu = await tx.menus.findUnique({
            where: {
              path_is_deleted: {
                path: menuItem.path ?? '',
                is_deleted: false,
              },
            },
          });
          if (!existingMenu) {
            throw new Error('Menu not found');
          }

          const businessUnitRole = await tx.business_unit_role_mapper.upsert({
            where: {
              business_unit_id_organization_id_role_id: {
                business_unit_id: existingBusinessUnit.id,
                organization_id: user.organization.id,
                role_id: existingRole.id,
              },
            },
            create: {
              business_unit_id: existingBusinessUnit.id,
              organization_id: user.organization.id,
              role_id: existingRole.id,
            },
            update: {
              is_active: true,
            },
          });

          await tx.role_menu_access.upsert({
            where: {
              bussiness_unit_role_id_menu_id_is_deleted: {
                bussiness_unit_role_id: businessUnitRole.id,
                menu_id: existingMenu.id,
                is_deleted: false,
              },
            },
            create: {
              bussiness_unit_role_id: businessUnitRole.id,
              menu_id: existingMenu.id,
              is_allowed: menuItem.permissions.is_allowed,
              can_read: menuItem.permissions.read,
              can_create: menuItem.permissions.create,
              can_update: menuItem.permissions.update,
              can_delete: menuItem.permissions.delete,
            },
            update: {
              is_allowed: menuItem.permissions.is_allowed,
              can_read: menuItem.permissions.read,
              can_create: menuItem.permissions.create,
              can_update: menuItem.permissions.update,
              can_delete: menuItem.permissions.delete,
            },
          });
        }
      }
    });
  }

  async getMenuPermissions(
    business_unit_id: string,
    role_id: string,
    user: AuthenticatedRequest['user'],
  ) {
    return prisma.$transaction(async tx => {
      const menusRequested = await this.getMenusByBusinessUnitAndRole(
        user.organization.id,
        business_unit_id,
        role_id,
        tx,
      );
      const availableMenus = await this.getMenusByBusinessUnitAndRole(
        user.organization.id,
        business_unit_id,
        user.role.id,
        tx,
      );

      const filteredRequestedMenus = menusRequested.filter(menu =>
        availableMenus.some(availableMenu => availableMenu.key === menu.key),
      );

      const validMenus = filteredRequestedMenus.map(menu => {
        const availableMenu = availableMenus.find(availableMenu => availableMenu.key === menu.key);
        return {
          ...menu,
          permissions: availableMenu?.permissions,
          ...(availableMenu?.children &&
            availableMenu?.children.length > 0 && {
              children: availableMenu?.children.map(child => {
                const menu = filteredRequestedMenus.find(menu => menu.key === child.key);
                return {
                  ...child,
                  permissions: menu?.permissions,
                };
              }),
            }),
        };
      });

      return validMenus;
    });
  }

  async getUserMenus(user: AuthenticatedRequest['user']) {
    const isSuperAdminRole = await isSuperAdmin(user.role.id);
    console.log('isSuperAdminRole ====>', isSuperAdminRole);
    if (isSuperAdminRole) {
      return this.getSuperAdminMenus(user.organization.id, user.role.id);
    }

    if (!user.business_unit) {
      throw new Error('Business unit is required');
    }

    return prisma.$transaction(tx =>
      this.getMenusByBusinessUnitAndRole(
        user.organization.id,
        user.business_unit.id,
        user.role.id,
        tx,
      ),
    );
  }

  async getMenusByBusinessUnitAndRole(
    organization_id: string,
    business_unit_id: string,
    role_id: string,
    tx?: Prisma.TransactionClient,
  ) {
    const db = tx ?? prisma;

    const existingBusinessUnitRole = await db.business_unit_role_mapper.findUnique({
      where: {
        business_unit_id_organization_id_role_id: {
          business_unit_id: business_unit_id,
          organization_id: organization_id,
          role_id: role_id,
        },
      },
    });

    if (!existingBusinessUnitRole) {
      throw new Error('Business unit role not found');
    }

    const menus = await db.menus.findMany({
      where: {
        is_active: true,
        is_deleted: false,
        parent_id: null,
        roleMenuAccesses: {
          some: {
            bussiness_unit_role_id: existingBusinessUnitRole.id,
            is_active: true,
            is_deleted: false,
          },
        },
      },
      select: {
        id: true,
        label: true,
        path: true,
        icon: true,
        sort_order: true,
        roleMenuAccesses: {
          select: {
            is_active: true,
            is_deleted: false,
            can_create: true,
            can_read: true,
            can_update: true,
            can_delete: true,
          },
        },
        children: {
          where: {
            is_active: true,
            is_deleted: false,
            roleMenuAccesses: {
              some: {
                bussiness_unit_role_id: existingBusinessUnitRole.id,
                is_active: true,
                is_deleted: false,
              },
            },
          },
          select: {
            id: true,
            path: true,
            icon: true,
            sort_order: true,
            label: true,
            roleMenuAccesses: {
              select: {
                bussiness_unit_role_id: true,
                is_active: true,
                is_deleted: false,
                can_create: true,
                can_read: true,
                can_update: true,
                can_delete: true,
              },
            },
          },
        },
      },
    });

    const transformedMenus = menus
      .map(menu => {
        return {
          key: menu.path,
          label: menu.label,
          icon: menu.icon,
          sort_order: menu.sort_order,
          permissions: menu.roleMenuAccesses?.length > 0 ? menu.roleMenuAccesses[0] : {},
          ...(menu.children &&
            menu.children.length > 0 && {
              children: menu.children
                .map(child => {
                  const roleChildAccess = child.roleMenuAccesses?.find(
                    access => access.bussiness_unit_role_id === existingBusinessUnitRole.id,
                  );
                  return {
                    key: child.path,
                    label: child.label,
                    icon: child.icon,
                    sort_order: child.sort_order,
                    permissions: roleChildAccess ? roleChildAccess : {},
                  };
                })
                .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
            }),
        };
      })
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

    return transformedMenus;
  }

  async getSuperAdminMenus(
    organization_id: string,
    role_id: string,
    tx?: Prisma.TransactionClient,
  ) {
    const db = tx ?? prisma;

    const existingBusinessUnitRole = await db.business_unit_role_mapper.findFirst({
      where: {
        organization_id: organization_id,
        business_unit_id: null,
        role_id: role_id,
        is_active: true,
        is_deleted: false,
      },
    });

    if (!existingBusinessUnitRole) {
      throw new Error('Business unit role not found');
    }

    const menus = await db.menus.findMany({
      where: {
        is_active: true,
        is_deleted: false,
        parent_id: null,
        roleMenuAccesses: {
          some: {
            bussiness_unit_role_id: existingBusinessUnitRole.id,
            is_active: true,
            is_deleted: false,
            is_allowed: true,
          },
        },
      },
      select: {
        id: true,
        label: true,
        path: true,
        icon: true,
        sort_order: true,
        roleMenuAccesses: {
          select: {
            is_active: true,
            is_deleted: false,
            can_create: true,
            can_read: true,
            can_update: true,
            can_delete: true,
          },
        },
        children: {
          where: {
            is_active: true,
            is_deleted: false,
            roleMenuAccesses: {
              some: {
                bussiness_unit_role_id: existingBusinessUnitRole.id,
                is_active: true,
                is_deleted: false,
                is_allowed: true,
              },
            },
          },
          select: {
            id: true,
            path: true,
            icon: true,
            sort_order: true,
            label: true,
            roleMenuAccesses: {
              select: {
                bussiness_unit_role_id: true,
                is_active: true,
                is_deleted: false,
                can_create: true,
                can_read: true,
                can_update: true,
                can_delete: true,
              },
            },
          },
        },
      },
    });

    const transformedMenus = menus
      .map(menu => {
        return {
          key: menu.path,
          label: menu.label,
          icon: menu.icon,
          sort_order: menu.sort_order,
          permissions: menu.roleMenuAccesses?.length > 0 ? menu.roleMenuAccesses[0] : {},
          ...(menu.children &&
            menu.children.length > 0 && {
              children: menu.children
                .map(child => {
                  const roleChildAccess = child.roleMenuAccesses?.find(
                    access => access.bussiness_unit_role_id === existingBusinessUnitRole.id,
                  );
                  return {
                    key: child.path,
                    label: child.label,
                    icon: child.icon,
                    sort_order: child.sort_order,
                    permissions: roleChildAccess ? roleChildAccess : {},
                  };
                })
                .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
            }),
        };
      })
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

    // console.log('transformedMenus ====>', transformedMenus);

    return transformedMenus;
  }
}
