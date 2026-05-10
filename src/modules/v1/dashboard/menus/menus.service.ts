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
        throw new Error('Business unit was not found');
      }

      const existingRole = await tx.roles.findUnique({
        where: {
          id: role_id,
          organization_id: user.organization.id,
          is_deleted: false,
        },
      });

      if (!existingRole) {
        throw new Error('Role was not found');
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

      // Default landing page access: always allow "/" for this role/BU.
      const rootMenu = await tx.menus.findFirst({
        where: {
          path: '/',
          is_deleted: false,
          is_active: true,
        },
      });
      if (rootMenu) {
        const existingRootAccess = await tx.role_menu_access.findFirst({
          where: {
            bussiness_unit_role_id: businessUnitRole.id,
            menu_id: rootMenu.id,
            is_deleted: false,
            is_active: true,
          },
        });
        if (existingRootAccess) {
          await tx.role_menu_access.update({
            where: { id: existingRootAccess.id },
            data: {
              is_allowed: true,
              can_read: true,
              can_create: true,
              can_update: true,
              can_delete: true,
              is_active: true,
              is_deleted: false,
            },
          });
        } else {
          await tx.role_menu_access.create({
            data: {
              bussiness_unit_role_id: businessUnitRole.id,
              menu_id: rootMenu.id,
              is_allowed: true,
              can_read: true,
              can_create: true,
              can_update: true,
              can_delete: true,
            },
          });
        }
      }

      for (const menu of menus) {
        if (String(menu.key ?? '').trim() === '/') continue;
        // console.log('menu ====>', menu);
        const existingMenu = await tx.menus.findFirst({
          where: {
            path: menu.key ?? '',
            is_deleted: false,
            is_active: true,
          },
        });

        if (!existingMenu) {
          throw new Error('Menu was not found');
        }

        // console.log('businessUnitRole ====>', businessUnitRole);

        const existingRoleMenuAccess = await tx.role_menu_access.findFirst({
          where: {
            bussiness_unit_role_id: businessUnitRole.id,
            menu_id: existingMenu.id,
            is_deleted: false,
            is_active: true,
          },
        });

        if (existingRoleMenuAccess) {
          await tx.role_menu_access.update({
            where: { id: existingRoleMenuAccess.id },
            data: {
              is_allowed: menu.permissions.is_allowed,
              can_read: menu.permissions.read,
              can_create: menu.permissions.create,
              can_update: menu.permissions.update,
              can_delete: menu.permissions.delete,
              is_active: true,
              is_deleted: false,
            },
          });
        } else {
          await tx.role_menu_access.create({
            data: {
              bussiness_unit_role_id: businessUnitRole.id,
              menu_id: existingMenu.id,
              is_allowed: menu.permissions.is_allowed,
              can_read: menu.permissions.read,
              can_create: menu.permissions.create,
              can_update: menu.permissions.update,
              can_delete: menu.permissions.delete,
            },
          });
        }

        // Process children menus if they exist
        if (menu.children && menu.children.length > 0) {
          for (const childMenu of menu.children) {
            if (String(childMenu.key ?? '').trim() === '/') {
              continue;
            }
            const existingChildMenu = await tx.menus.findFirst({
              where: {
                path: childMenu.key ?? '',
                is_deleted: false,
                is_active: true,
              },
            });
            if (!existingChildMenu) {
              throw new Error('Child menu was not found');
            }

            const existingChildRoleMenuAccess = await tx.role_menu_access.findFirst({
              where: {
                bussiness_unit_role_id: businessUnitRole.id,
                menu_id: existingChildMenu.id,
                is_deleted: false,
                is_active: true,
              },
            });

            if (existingChildRoleMenuAccess) {
              await tx.role_menu_access.update({
                where: { id: existingChildRoleMenuAccess.id },
                data: {
                  is_allowed: childMenu.permissions.is_allowed,
                  can_read: childMenu.permissions.read,
                  can_create: childMenu.permissions.create,
                  can_update: childMenu.permissions.update,
                  can_delete: childMenu.permissions.delete,
                  is_active: true,
                  is_deleted: false,
                },
              });
            } else {
              await tx.role_menu_access.create({
                data: {
                  bussiness_unit_role_id: businessUnitRole.id,
                  menu_id: existingChildMenu.id,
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
      }
    });
  }

  async getMenuPermissions(
    business_unit_id: number,
    role_id: number,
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

      // Flatten menus from requested groups for lookup
      const requestedMenusMap = new Map<string, any>();
      menusRequested.forEach((group: any) => {
        group.menus?.forEach((menu: any) => {
          requestedMenusMap.set(menu.key, menu);
        });
      });

      // Process menu groups and merge permissions
      const validMenuGroups = availableMenus.map((group: any) => {
        const menus = group.menus.map((menu: any) => {
          const requestedMenu = requestedMenusMap.get(menu.key);
          return {
            ...menu,
            permissions: {
              is_allowed: requestedMenu?.permissions?.is_allowed ?? false,
              read: requestedMenu?.permissions?.read ?? false,
              create: requestedMenu?.permissions?.create ?? false,
              update: requestedMenu?.permissions?.update ?? false,
              delete: requestedMenu?.permissions?.delete ?? false,
            },
            ...(menu?.children &&
              menu?.children.length > 0 && {
                children: menu.children.map((child: any) => {
                  const requestedChild = requestedMenu?.children?.find(
                    (requestedChild: any) => requestedChild.key === child.key,
                  );
                  return {
                    ...child,
                    permissions: {
                      is_allowed: requestedChild?.permissions?.is_allowed ?? false,
                      read: requestedChild?.permissions?.read ?? false,
                      create: requestedChild?.permissions?.create ?? false,
                      update: requestedChild?.permissions?.update ?? false,
                      delete: requestedChild?.permissions?.delete ?? false,
                    },
                  };
                }),
              }),
          };
        });

        return {
          ...group,
          menus,
        };
      });

      return validMenuGroups;
    });
  }

  async getUserMenus(user: AuthenticatedRequest['user'], locale: string) {
    const isSuperAdminRole = await isSuperAdmin(user.role.id);

    if (isSuperAdminRole) {
      return this.getSuperAdminMenus(user.organization.id, user.role.id, locale);
    }

    if (!user.data_scope.business_unit || user.data_scope.business_unit.length === 0) {
      throw new Error('Business unit is required1');
    }

    return prisma.$transaction(tx =>
      this.getMenusByBusinessUnitAndRole(
        user.organization.id,
        user.active_bu_id ?? user.data_scope.business_unit[0] ?? null,
        user.role.id,
        locale,
        tx,
      ),
    );
  }

  // helper function to get super admin menus
  async getSuperAdminMenus(
    organization_id: number,
    role_id: number,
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
      throw new Error('Business unit role was not found');
    }

    // ── Fetch org feature flags for menu filtering ─────────────────────────
    const orgRecord = await db.organization.findFirst({
      where: { id: organization_id, is_deleted: false, is_active: true },
      select: {
        has_location: true,
        has_sublocation: true,
        has_event: true,
      },
    });
    // ──────────────────────────────────────────────────────────────────────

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
        menu_group: {
          select: {
            id: true,
            name: true,
            description: true,
            sort_order: true,
          },
        },
        roleMenuAccesses: {
          where: {
            bussiness_unit_role_id: existingBusinessUnitRole.id,
            is_active: true,
            is_deleted: false,
            is_allowed: true,
          },
          select: {
            bussiness_unit_role_id: true,
            is_active: true,
            is_deleted: false,
            is_allowed: true,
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
              where: {
                bussiness_unit_role_id: existingBusinessUnitRole.id,
                is_active: true,
                is_deleted: false,
                is_allowed: true,
              },
              select: {
                bussiness_unit_role_id: true,
                is_active: true,
                is_deleted: false,
                is_allowed: true,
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

    // ── Filter out location/sublocation menus based on org flags ───────────
    const filteredMenus = menus.filter(menu => {
      if (menu.path?.includes('/location') && !menu.path?.includes('/sub-location')) {
        return orgRecord?.has_location ?? false;
      }
      if (menu.path?.includes('/sub-location')) {
        return orgRecord?.has_sublocation ?? false;
      }
      if (menu.path?.includes('/screens')) {
          return orgRecord?.has_event ?? false;
        }
      return true;
    });
    // ──────────────────────────────────────────────────────────────────────

    let allKeys: string[] = [];
    const menuGroupNames = new Set<string>();

    filteredMenus.forEach(menu => {
      if (menu.menu_group?.name) {
        menuGroupNames.add(menu.menu_group.name.toLowerCase().split(' ').join('-'));
      }
      allKeys.push(menu.label?.toLowerCase().split(' ').join('-') ?? '');
      if (menu.children && menu.children.length > 0) {
        menu.children.forEach(child => {
          allKeys.push(child.label?.toLowerCase().split(' ').join('-') ?? '');
        });
      }
    });

    // Add menu group names to translation keys
    allKeys.push(...Array.from(menuGroupNames));


    const lang = await db.languages.findUnique({
      where: {
        code: locale,
      },
    });

    if (!lang) {
      throw new Error('Language was not found');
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

    // Group menus by menu_group
    const menuGroupsMap = new Map<number, any>();

    filteredMenus.forEach(menu => {
      const groupId = menu.menu_group?.id || 0;
      const groupName = menu.menu_group?.name || '';
      const groupDescription = menu.menu_group?.description || '';
      const groupSortOrder = menu.menu_group?.sort_order || 0;

      if (!menuGroupsMap.has(groupId)) {
        menuGroupsMap.set(groupId, {
          name: groupName,
          description: groupDescription,
          sort_order: groupSortOrder,
          menus: [],
        });
      }

      const menuGroup = menuGroupsMap.get(groupId);
      const roleAccess = menu.roleMenuAccesses?.[0];

      menuGroup.menus.push({
        key: menu.path,
        label: this.getTranslatedLabel(menu.label || '', translations),
        icon: menu.icon,
        sort_order: menu.sort_order,
        permissions: {
          is_allowed: roleAccess?.is_allowed || false,
          read: roleAccess?.can_read || false,
          create: roleAccess?.can_create || false,
          update: roleAccess?.can_update || false,
          delete: roleAccess?.can_delete || false,
        },
        ...(menu.children &&
          menu.children.length > 0 && {
            children: menu.children
              // ── Also filter children paths ────────────────────────────
              .filter(child => {
                if (child.path?.includes('/location') && !child.path?.includes('/sub-location')) {
                  return orgRecord?.has_location ?? false;
                }
                if (child.path?.includes('/sub-location')) {
                  return orgRecord?.has_sublocation ?? false;
                }
                if (child.path?.includes('/screens')) {
                  return orgRecord?.has_event ?? false;
                }
                return true;
              })
              // ─────────────────────────────────────────────────────────
              .map(child => {
                const roleChildAccess = child.roleMenuAccesses?.[0];
                return {
                  key: child.path,
                  label: this.getTranslatedLabel(child.label || '', translations),
                  icon: child.icon,
                  sort_order: child.sort_order,
                  permissions: {
                    is_allowed: roleChildAccess?.is_allowed || false,
                    read: roleChildAccess?.can_read || false,
                    create: roleChildAccess?.can_create || false,
                    update: roleChildAccess?.can_update || false,
                    delete: roleChildAccess?.can_delete || false,
                  },
                };
              })
              .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
          }),
      });
    });

    // Sort menus within each group and convert to array, apply translations to group names
    const menuGroups = Array.from(menuGroupsMap.values())
      .map(group => ({
        name: this.getTranslatedLabel(group.name, translations),
        description: group.description,
        sort_order: group.sort_order,
        menus: group.menus.sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
      }))
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

    return menuGroups;
  }

  getTranslatedLabel = (label: string, translations: { key: string; value: string }[]) => {
    const translation = translations.find(
      translation => translation.key === label.toLowerCase().split(' ').join('-'),
    );
    return translation ? translation.value : label;
  };

  // helper function to get menus by business unit and role
  async getMenusByBusinessUnitAndRole(
    organization_id: number,
    business_unit_id: number,
    role_id: number,
    locale: string,
    tx?: Prisma.TransactionClient,
  ) {
    const db = tx ?? prisma;

    if (business_unit_id === null) {
      throw new Error('Business unit is required');
    }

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
      throw new Error('Business unit role was not found');
    }

    // ── Fetch org feature flags for menu filtering ─────────────────────────
    const orgRecord = await db.organization.findFirst({
      where: { id: organization_id, is_deleted: false, is_active: true },
      select: {
        has_location: true,
        has_sublocation: true,
        has_event: true,
      },
    });
    // ──────────────────────────────────────────────────────────────────────

    const menus = await db.menus.findMany({
      where: {
        is_active: true,
        is_deleted: false,
        parent_id: null,
      },
      select: {
        id: true,
        label: true,
        path: true,
        icon: true,
        sort_order: true,
        menu_group: {
          select: {
            id: true,
            name: true,
            description: true,
            sort_order: true,
          },
        },
        roleMenuAccesses: {
          where: {
            bussiness_unit_role_id: existingBusinessUnitRole.id,
            is_active: true,
            is_deleted: false,
          },
          select: {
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

    // ── Filter out location/sublocation/screen menus based on org flags ───────────
    const filteredMenus = menus.filter(menu => {
      if (menu.path?.includes('/location') && !menu.path?.includes('/sub-location')) {
        return orgRecord?.has_location ?? false;
      }
        if (menu.path?.includes('/sub-location')) {
          return orgRecord?.has_sublocation ?? false;
        }
        if (menu.path?.includes('/screens')) {
          return orgRecord?.has_event ?? false;
        }
      return true;
    });
    // ──────────────────────────────────────────────────────────────────────

    let allKeys: string[] = [];
    const menuGroupNames = new Set<string>();

    filteredMenus.forEach(menu => {
      if (menu.menu_group?.name) {
        menuGroupNames.add(menu.menu_group.name.toLowerCase().split(' ').join('-'));
      }
      allKeys.push(menu.label?.toLowerCase().split(' ').join('-') ?? '');
      if (menu.children && menu.children.length > 0) {
        menu.children.forEach(child => {
          allKeys.push(child.label?.toLowerCase().split(' ').join('-') ?? '');
        });
      }
    });

    // Add menu group names to translation keys
    allKeys.push(...Array.from(menuGroupNames));

    const lang = await db.languages.findUnique({
      where: {
        code: locale,
      },
    });

    if (!lang) {
      throw new Error('Language was not found');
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

    // Group menus by menu_group
    const menuGroupsMap = new Map<number, any>();

    filteredMenus.forEach(menu => {
      const groupId = menu.menu_group?.id || 0;
      const groupName = menu.menu_group?.name || '';
      const groupDescription = menu.menu_group?.description || '';
      const groupSortOrder = menu.menu_group?.sort_order || 0;

      if (!menuGroupsMap.has(groupId)) {
        menuGroupsMap.set(groupId, {
          name: groupName,
          description: groupDescription,
          sort_order: groupSortOrder,
          menus: [],
        });
      }

      const menuGroup = menuGroupsMap.get(groupId);
      const roleAccess = menu.roleMenuAccesses?.[0];

      menuGroup.menus.push({
        key: menu.path,
        label: this.getTranslatedLabel(menu.label || '', translations),
        icon: menu.icon,
        sort_order: menu.sort_order,
        permissions: {
          is_allowed: roleAccess?.is_allowed ?? false,
          read: roleAccess?.can_read ?? false,
          create: roleAccess?.can_create ?? false,
          update: roleAccess?.can_update ?? false,
          delete: roleAccess?.can_delete ?? false,
        },
        ...(menu.children &&
          menu.children.length > 0 && {
            children: menu.children
              // ── Also filter children paths ────────────────────────────
              .filter(child => {
                if (child.path?.includes('/location') && !child.path?.includes('/sub-location')) {
                  return orgRecord?.has_location ?? false;
                }
                if (child.path?.includes('/sub-location')) {
                  return orgRecord?.has_sublocation ?? false;
                }
                if (child.path?.includes('/screens')) {
                  return orgRecord?.has_event ?? false;
                }
                return true;
              })
              // ─────────────────────────────────────────────────────────
              .map(child => {
                const roleChildAccess = child.roleMenuAccesses?.find(
                  access => access.bussiness_unit_role_id === existingBusinessUnitRole.id,
                );
                return {
                  key: child.path,
                  label: this.getTranslatedLabel(child.label || '', translations) || '',
                  icon: child.icon,
                  sort_order: child.sort_order,
                  permissions: {
                    is_allowed: roleChildAccess?.is_allowed ?? false,
                    read: roleChildAccess?.can_read ?? false,
                    create: roleChildAccess?.can_create ?? false,
                    update: roleChildAccess?.can_update ?? false,
                    delete: roleChildAccess?.can_delete ?? false,
                  },
                };
              })
              .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
          }),
      });
    });

    // Sort menus within each group and convert to array, apply translations to group names
    const menuGroups = Array.from(menuGroupsMap.values())
      .map(group => ({
        name: this.getTranslatedLabel(group.name, translations),
        description: group.description,
        sort_order: group.sort_order,
        menus: group.menus.sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
      }))
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

    return menuGroups;
  }

  // Get active languages for language switcher
  async getActiveLanguages() {
    const languages = await prisma.languages.findMany({
      where: {
        is_active: true,
        is_deleted: false,
        is_translated: true,
      },
      select: {
        id: true,
        name: true,
        code: true,
        is_active: true,
        is_translated: true,
      },
      orderBy: {
        name: 'asc',
      },
    });

    return languages;
  }
}
