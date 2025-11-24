import { prisma } from '@/config/prisma';
import { UpdateMenusByBusinessUnitPayload } from './menus.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import type { Prisma } from '@prisma/client';
import { isSuperAdmin } from '@/utils/commonFunctions';
// import type { Menu } from '@/types';

export class MenusService {
  // menu permissions
  async updatePermissions(
    payload: UpdateMenusByBusinessUnitPayload,
    user: AuthenticatedRequest['user'],
  ) {
    const { business_unit_id, role_id, menus } = payload;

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

      const existingRole = await tx.roles.findUnique({
        where: {
          id: role_id,
          organization_id: user.organization.id,
          is_deleted: false,
        },
      });

      if (!existingRole) {
        throw new Error('Role not found');
      }

      // Security check: Get menus that the current user has access to
      // This prevents users from updating permissions for menus they don't have access to
      // let userMenus: Array<{
      //   key: string;
      //   permissions?: {
      //     can_read?: boolean;
      //     can_create?: boolean;
      //     can_update?: boolean;
      //     can_delete?: boolean;
      //     is_allowed?: boolean;
      //   };
      //   children?: Array<{
      //     key: string;
      //     permissions?: {
      //       can_read?: boolean;
      //       can_create?: boolean;
      //       can_update?: boolean;
      //       can_delete?: boolean;
      //       is_allowed?: boolean;
      //     };
      //   }>;
      // }> = [];

      // if (user.business_unit) {
      //   userMenus = await this.getMenusByBusinessUnitAndRole(
      //     user.organization.id,
      //     user.business_unit.id,
      //     user.role.id,
      //     tx,
      //   );
      // } else {
      //   // If user doesn't have a business unit, check if they're super admin
      //   const isSuperAdminRole = await isSuperAdmin(user.role.id);
      //   if (isSuperAdminRole) {
      //     userMenus = await this.getSuperAdminMenus(user.organization.id, user.role.id, tx);
      //   } else {
      //     throw new Error('Business unit is required for non-super admin users');
      //   }
      // }

      // // Create a map of user's permissions for each menu path
      // const userMenuPermissionsMap = this.createMenuPermissionsMap(userMenus);
      // const userAccessibleMenus = Array.from(userMenuPermissionsMap.keys());

      // // Filter menus to only include those the user has access to
      // const authorizedMenus = this.filterAuthorizedMenus(menus, userAccessibleMenus);

      // if (authorizedMenus.length === 0) {
      //   throw new Error(
      //     'No authorized menus found. You can only update permissions for menus you have access to.',
      //   );
      // }

      // // Check if any menus were filtered out (unauthorized access attempt)
      // const requestedMenuPaths = this.flattenMenuPathsFromPayload(menus);
      // const unauthorizedMenus = requestedMenuPaths.filter(
      //   path => !userAccessibleMenus.includes(path),
      // );

      // if (unauthorizedMenus.length > 0) {
      //   throw new Error(
      //     `Unauthorized access attempt. You do not have permission to update the following menus: ${unauthorizedMenus.join(', ')}`,
      //   );
      // }

      // // Validate permission values: Users can only grant permissions they themselves have
      // this.validatePermissionValues(authorizedMenus, userMenuPermissionsMap);

      for (const menu of menus) {
        // console.log('menu ====>', menu);
        const existingMenu = await tx.menus.findUnique({
          where: {
            path_is_deleted: {
              path: menu.key ?? '',
              is_deleted: false,
            },
          },
        });

        if (!existingMenu) {
          throw new Error(`Menu not found: ${menu.key}`);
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

        // console.log('businessUnitRole ====>', businessUnitRole);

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
            is_allowed: menu.permissions.is_allowed,
            can_read: menu.permissions.read,
            can_create: menu.permissions.create,
            can_update: menu.permissions.update,
            can_delete: menu.permissions.delete,
          },
          update: {
            is_allowed: menu.permissions.is_allowed,
            can_read: menu.permissions.read,
            can_create: menu.permissions.create,
            can_update: menu.permissions.update,
            can_delete: menu.permissions.delete,
          },
        });

        // console.log('roleMenuAccess ====>', roleMenuAccess);

        // Process children menus if they exist
        if (menu.children && menu.children.length > 0) {
          for (const childMenu of menu.children) {
            const existingChildMenu = await tx.menus.findUnique({
              where: {
                path_is_deleted: {
                  path: childMenu.key ?? '',
                  is_deleted: false,
                },
              },
            });
            if (!existingChildMenu) {
              throw new Error(`Child menu not found: ${childMenu.key}`);
            }

            await tx.role_menu_access.upsert({
              where: {
                bussiness_unit_role_id_menu_id_is_deleted: {
                  bussiness_unit_role_id: businessUnitRole.id,
                  menu_id: existingChildMenu.id,
                  is_deleted: false,
                },
              },
              create: {
                bussiness_unit_role_id: businessUnitRole.id,
                menu_id: existingChildMenu.id,
                is_allowed: childMenu.permissions.is_allowed,
                can_read: childMenu.permissions.read,
                can_create: childMenu.permissions.create,
                can_update: childMenu.permissions.update,
                can_delete: childMenu.permissions.delete,
              },
              update: {
                is_allowed: childMenu.permissions.is_allowed,
                can_read: childMenu.permissions.read,
                can_create: childMenu.permissions.create,
                can_update: childMenu.permissions.update,
                can_delete: childMenu.permissions.delete,
              },
            });
          }
        }
      }
    });
  }

  async getMenuPermissions(
    business_unit_id: string,
    role_id: string,
    user: AuthenticatedRequest['user'],
    locale: string = 'en',
  ) {
    return prisma.$transaction(async tx => {
      const menusRequested = await this.getMenusByBusinessUnitAndRole(
        user.organization.id,
        business_unit_id,
        role_id,
        locale,
        tx,
      );

      // console.log('menusRequested ====>', menusRequested);

      let availableMenus = [];
      const isSuperAdminRole = await isSuperAdmin(user.role.id);
      if (isSuperAdminRole) {
        availableMenus = await this.getSuperAdminMenus(
          user.organization.id,
          user.role.id,
          locale,
          tx,
        );
      } else {
        availableMenus = await this.getMenusByBusinessUnitAndRole(
          user.organization.id,
          business_unit_id,
          user.role.id,
          locale,
          tx,
        );
      }

      // console.log('availableMenus ====>', availableMenus);

      const validMenus = availableMenus.map(menu => {
        const requestedMenu:any = menusRequested.find(requestedMenu => requestedMenu.key === menu.key);
        // console.log('requestedMenu ====>', requestedMenu);
        return {
          ...menu,
          permissions: {
            is_allowed: requestedMenu?.permissions?.is_allowed ?? false,
            read: requestedMenu?.permissions?.can_read ?? false,
            create: requestedMenu?.permissions?.can_create ?? false,
            update: requestedMenu?.permissions?.can_update ?? false,
            delete: requestedMenu?.permissions?.can_delete ?? false,
          },
          ...(menu?.children &&
            menu?.children.length > 0 && {
              children: menu?.children.map(child => {
                const requestedChild = requestedMenu?.children?.find(
                  (requestedChild:any) => requestedChild.key === child.key,
                );
                return {
                  ...child,
                  permissions: {
                    is_allowed: requestedChild?.permissions?.is_allowed ?? false,
                    read: requestedChild?.permissions?.can_read ?? false,
                    create: requestedChild?.permissions?.can_create ?? false,
                    update: requestedChild?.permissions?.can_update ?? false,
                    delete: requestedChild?.permissions?.can_delete ?? false,
                  },
                };
              }),
            }),
        };
      });

      return validMenus;
    });
  }

  async getUserMenus(user: AuthenticatedRequest['user'], locale: string) {
    const isSuperAdminRole = await isSuperAdmin(user.role.id);
    // console.log('isSuperAdminRole ====>', isSuperAdminRole);
    if (isSuperAdminRole) {
      return this.getSuperAdminMenus(user.organization.id, user.role.id, locale);
    }

    console.log('user.business_unit ====>', user);

    if (!user.data_scope.business_unit || user.data_scope.business_unit.length === 0) {
      throw new Error('Business unit is required');
    }

    return prisma.$transaction(tx =>
      this.getMenusByBusinessUnitAndRole(
        user.organization.id,
        user.data_scope.business_unit[0] ?? '',
        user.role.id,
        locale,
        tx,
      ),
    );
  }

  // helper function to get super admin menus
  async getSuperAdminMenus(
    organization_id: string,
    role_id: string,
    locale: string,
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

    let allKeys: string[] = [];
    menus.forEach(menu => {
      allKeys.push(menu.label?.toLowerCase().split(' ').join('-') ?? '');
      if (menu.children && menu.children.length > 0) {
        menu.children.forEach(child => {
          allKeys.push(child.label?.toLowerCase().split(' ').join('-') ?? '');
        });
      }
    });

    console.log('allKeys ====>', allKeys);

    const lang = await db.languages.findUnique({
      where: {
        code: locale,
      },
    });

    if (!lang) {
      throw new Error('Language not found');
    }

    const translations = await db.language_translations.findMany({
      where: {
        language_id: lang.id,
        key: { in: allKeys },
        is_deleted: false,
        is_active: true,
      },
      select: {
        key: true,
        value: true,
      },
    });

    console.log('translations ====>', translations);

    const transformedMenus = menus
      .map(menu => {
        return {
          key: menu.path,
          label: this.getTranslatedLabel(menu.label || '', translations),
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
                    label: this.getTranslatedLabel(child.label || '', translations),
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

  getTranslatedLabel = (label: string, translations: { key: string; value: string }[]) => {
    const translation = translations.find(
      translation => translation.key === label.toLowerCase().split(' ').join('-'),
    );
    return translation ? translation.value : label;
  };

  // helper function to get menus by business unit and role
  async getMenusByBusinessUnitAndRole(
    organization_id: string,
    business_unit_id: string,
    role_id: string,
    locale: string,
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
        // roleMenuAccesses: {
        //   some: {
        //     bussiness_unit_role_id: existingBusinessUnitRole.id,
        //     is_active: true,
        //     is_deleted: false,
        //   },
        // },
      },
      select: {
        id: true,
        label: true,
        path: true,
        icon: true,
        sort_order: true,
        roleMenuAccesses: {
          where: {
            bussiness_unit_role_id: existingBusinessUnitRole.id,
            is_active: true,
            is_deleted: false,
          },
          select: {
            // bussiness_unit_role_id:true,
            is_allowed: true,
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
                is_allowed: true,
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

    let allKeys: string[] = [];
    menus.forEach(menu => {
      allKeys.push(menu.label?.toLowerCase().split(' ').join('-') ?? '');
      if (menu.children && menu.children.length > 0) {
        menu.children.forEach(child => {
          allKeys.push(child.label?.toLowerCase().split(' ').join('-') ?? '');
        });
      }
    });

    console.log('allKeys ====>', allKeys);

    const lang = await db.languages.findUnique({
      where: {
        code: locale,
      },
    });

    if (!lang) {
      throw new Error('Language not found');
    }

    const translations = await db.language_translations.findMany({
      where: {
        language_id: lang.id,
        key: { in: allKeys },
        is_deleted: false,
        is_active: true,
      },
      select: {
        key: true,
        value: true,
      },
    });

    const transformedMenus = menus
      .map(menu => {
        return {
          key: menu.path,
          label: this.getTranslatedLabel(menu.label || '', translations),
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
                    label: this.getTranslatedLabel(child.label || '', translations) || '',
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

  // Helper function to flatten menu paths from payload Menu structure
  // private flattenMenuPathsFromPayload(menus: Menu[]): string[] {
  //   const paths: string[] = [];
  //   for (const menu of menus) {
  //     if (menu.path) {
  //       paths.push(menu.path);
  //     }
  //     if (menu.children && menu.children.length > 0) {
  //       for (const child of menu.children) {
  //         if (child.path) {
  //           paths.push(child.path);
  //         }
  //       }
  //     }
  //   }
  //   return paths;
  // }

  // // Helper function to filter menus to only include authorized ones
  // private filterAuthorizedMenus(menus: Menu[], authorizedPaths: string[]): Menu[] {
  //   return menus
  //     .filter(menu => menu.path && authorizedPaths.includes(menu.path))
  //     .map(menu => {
  //       const filteredChildren =
  //         menu.children && menu.children.length > 0
  //           ? menu.children.filter(child => child.path && authorizedPaths.includes(child.path))
  //           : menu.children;
  //       return {
  //         ...menu,
  //         children: filteredChildren,
  //       };
  //     });
  // }

  // // Helper function to create a map of menu paths to user's permissions
  // private createMenuPermissionsMap(
  //   userMenus: Array<{
  //     key: string;
  //     permissions?: {
  //       can_read?: boolean;
  //       can_create?: boolean;
  //       can_update?: boolean;
  //       can_delete?: boolean;
  //       is_allowed?: boolean;
  //     };
  //     children?: Array<{
  //       key: string;
  //       permissions?: {
  //         can_read?: boolean;
  //         can_create?: boolean;
  //         can_update?: boolean;
  //         can_delete?: boolean;
  //         is_allowed?: boolean;
  //       };
  //     }>;
  //   }>,
  // ): Map<
  //   string,
  //   {
  //     can_read: boolean;
  //     can_create: boolean;
  //     can_update: boolean;
  //     can_delete: boolean;
  //     is_allowed: boolean;
  //   }
  // > {
  //   const permissionsMap = new Map<
  //     string,
  //     {
  //       can_read: boolean;
  //       can_create: boolean;
  //       can_update: boolean;
  //       can_delete: boolean;
  //       is_allowed: boolean;
  //     }
  //   >();

  //   for (const menu of userMenus) {
  //     if (menu.key && menu.permissions) {
  //       permissionsMap.set(menu.key, {
  //         can_read: menu.permissions.can_read ?? false,
  //         can_create: menu.permissions.can_create ?? false,
  //         can_update: menu.permissions.can_update ?? false,
  //         can_delete: menu.permissions.can_delete ?? false,
  //         is_allowed: menu.permissions.is_allowed ?? false,
  //       });
  //     }

  //     if (menu.children && menu.children.length > 0) {
  //       for (const child of menu.children) {
  //         if (child.key && child.permissions) {
  //           permissionsMap.set(child.key, {
  //             can_read: child.permissions.can_read ?? false,
  //             can_create: child.permissions.can_create ?? false,
  //             can_update: child.permissions.can_update ?? false,
  //             can_delete: child.permissions.can_delete ?? false,
  //             is_allowed: child.permissions.is_allowed ?? false,
  //           });
  //         }
  //       }
  //     }
  //   }

  //   return permissionsMap;
  // }

  // // Helper function to validate that users can only grant permissions they have
  // private validatePermissionValues(
  //   menus: Menu[],
  //   userPermissionsMap: Map<
  //     string,
  //     {
  //       can_read: boolean;
  //       can_create: boolean;
  //       can_update: boolean;
  //       can_delete: boolean;
  //       is_allowed: boolean;
  //     }
  //   >,
  // ): void {
  //   const invalidPermissions: string[] = [];

  //   for (const menu of menus) {
  //     if (!menu.path) continue;

  //     const userPerms = userPermissionsMap.get(menu.path);
  //     if (!userPerms) {
  //       invalidPermissions.push(`${menu.path}: Menu not found in user permissions`);
  //       continue;
  //     }

  //     // Validate permission values are booleans
  //     const perms = menu.permissions;
  //     if (
  //       typeof perms.is_allowed !== 'boolean' ||
  //       typeof perms.read !== 'boolean' ||
  //       typeof perms.create !== 'boolean' ||
  //       typeof perms.update !== 'boolean' ||
  //       typeof perms.delete !== 'boolean'
  //     ) {
  //       invalidPermissions.push(`${menu.path}: Invalid permission value types (must be boolean)`);
  //       continue;
  //     }

  //     // Validate: User can only grant permissions they have
  //     // If user doesn't have a permission, they cannot grant it to others
  //     if (perms.read && !userPerms.can_read) {
  //       invalidPermissions.push(`${menu.path}: Cannot grant 'read' permission (you don't have it)`);
  //     }
  //     if (perms.create && !userPerms.can_create) {
  //       invalidPermissions.push(
  //         `${menu.path}: Cannot grant 'create' permission (you don't have it)`,
  //       );
  //     }
  //     if (perms.update && !userPerms.can_update) {
  //       invalidPermissions.push(
  //         `${menu.path}: Cannot grant 'update' permission (you don't have it)`,
  //       );
  //     }
  //     if (perms.delete && !userPerms.can_delete) {
  //       invalidPermissions.push(
  //         `${menu.path}: Cannot grant 'delete' permission (you don't have it)`,
  //       );
  //     }
  //     // Note: is_allowed can be set to false even if user doesn't have it (to revoke access)
  //     // But if user doesn't have is_allowed, they shouldn't be able to grant it
  //     if (perms.is_allowed && !userPerms.is_allowed) {
  //       invalidPermissions.push(
  //         `${menu.path}: Cannot grant 'is_allowed' permission (you don't have it)`,
  //       );
  //     }

  //     // Validate children permissions
  //     if (menu.children && menu.children.length > 0) {
  //       for (const child of menu.children) {
  //         if (!child.path) continue;

  //         const childUserPerms = userPermissionsMap.get(child.path);
  //         if (!childUserPerms) {
  //           invalidPermissions.push(`${child.path}: Child menu not found in user permissions`);
  //           continue;
  //         }

  //         const childPerms = child.permissions;
  //         if (
  //           typeof childPerms.is_allowed !== 'boolean' ||
  //           typeof childPerms.read !== 'boolean' ||
  //           typeof childPerms.create !== 'boolean' ||
  //           typeof childPerms.update !== 'boolean' ||
  //           typeof childPerms.delete !== 'boolean'
  //         ) {
  //           invalidPermissions.push(
  //             `${child.path}: Invalid permission value types (must be boolean)`,
  //           );
  //           continue;
  //         }

  //         if (childPerms.read && !childUserPerms.can_read) {
  //           invalidPermissions.push(
  //             `${child.path}: Cannot grant 'read' permission (you don't have it)`,
  //           );
  //         }
  //         if (childPerms.create && !childUserPerms.can_create) {
  //           invalidPermissions.push(
  //             `${child.path}: Cannot grant 'create' permission (you don't have it)`,
  //           );
  //         }
  //         if (childPerms.update && !childUserPerms.can_update) {
  //           invalidPermissions.push(
  //             `${child.path}: Cannot grant 'update' permission (you don't have it)`,
  //           );
  //         }
  //         if (childPerms.delete && !childUserPerms.can_delete) {
  //           invalidPermissions.push(
  //             `${child.path}: Cannot grant 'delete' permission (you don't have it)`,
  //           );
  //         }
  //         if (childPerms.is_allowed && !childUserPerms.is_allowed) {
  //           invalidPermissions.push(
  //             `${child.path}: Cannot grant 'is_allowed' permission (you don't have it)`,
  //           );
  //         }
  //       }
  //     }
  //   }

  //   if (invalidPermissions.length > 0) {
  //     throw new Error(
  //       `Permission validation failed:\n${invalidPermissions.join('\n')}\n\nYou can only grant permissions that you have access to.`,
  //     );
  //   }
  // }
}
