import { Prisma } from '@prisma/client';
import {
  CreateUserPayload,
  UpdateUserPayload,
  GetBookmarkResponse,
  UpdateBookmarkPayload,
} from './users.types';
import { prisma } from '../../../config/prisma';
import bcrypt from 'bcryptjs';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';
import { isBusinessUnitUser, isLocationUser, isSubLocationUser } from '@/utils/commonFunctions';

export class UsersService {
  userWithoutPassword = {
    id: true,
    username: true,
    email: true,
    mobile: true,
    first_name: true,
    last_name: true,
    date_of_birth: true,
    date_of_joining: true,
    organization_id: true,
    is_active: true,
    is_verified: true,
    created_at: true,
    updated_at: true,
    gender_id: true,
    employment_typeId: true,
    designation_id: true,
    meta: true,
    role: {
      select: {
        id: true,
        name: true,
      },
    },
    role_id: true,
    userExpertiseMappers: {
      select: {
        expertise: {
          select: {
            id: true,
            name: true,
            slug: true,
          },
        },
      },
    },
  };

  async getAllUsers(query: any, user: AuthenticatedRequest['user']) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where, orderBy } = buildPrismaQuery({
      query,
      searchFields: [
        { field: 'username' },
        { field: 'email' },
        { field: 'mobile' },
        { field: 'first_name' },
        { field: 'last_name' },
      ],
      filterFields: [
        { key: 'is_active', field: 'is_active', type: 'boolean' },
        { key: 'organization_id', field: 'organization_id', type: 'number' },
        { key: 'created_at_min', field: 'created_at', type: 'date' },
        { key: 'created_at_max', field: 'created_at', type: 'date' },
      ],
      sortFields: [
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
        { key: 'username', field: 'username' },
        { key: 'email', field: 'email' },
        { key: 'mobile', field: 'mobile' },
        { key: 'first_name', field: 'first_name' },
        { key: 'last_name', field: 'last_name' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.users,
    });

    const isLimited = query.is_limited === 'true' || query.is_limited === true;
    const selectFields = isLimited
      ? {
          id: true,
          username: true,
        }
      : this.userWithoutPassword;

    const { business_unit, location, sub_location } = user.data_scope;

    const whereClause: any = {
      ...where,
      id: {
        not: user.id,
      },
      ...(isBusinessUnitUser(user.data_scope)
        ? {
            userBusinessUnitMaps: {
              some: {
                business_unit_id: { in: business_unit },
              },
            },
          }
        : {}),
      ...(isLocationUser(user.data_scope)
        ? {
            userLocationMaps: {
              some: {
                location_id: { in: location },
              },
            },
          }
        : {}),
      ...(isSubLocationUser(user.data_scope)
        ? {
            userSubLocationMaps: {
              some: {
                sub_location_id: { in: sub_location },
              },
            },
          }
        : {}),
    };

    const [users, total] = await Promise.all([
      prisma.users.findMany({
        skip,
        take,
        where: whereClause,
        orderBy,
        select: selectFields,
      }),
      prisma.users.count({ where: whereClause }),
    ]);

    const safeUsers = await Promise.all(
      users.map(async (u: any) => {
        const { password_hash, meta, employment_typeId, designation_id, ...rest } = u;

        // Extract fields from meta JSON
        const metaData = (meta as Record<string, any>) || {};
        const employee_id = metaData['employee_id'] || null;
        const department = metaData['department'] || null;
        const address = metaData['address'] || null;
        const city_id = metaData['city_id'] || null;
        const country_id = metaData['country_id'] || null;
        const mobile_country_code = metaData['mobile_country_code'] || null;

        // Get designation name if designation_id exists
        let designation = null;
        if (designation_id) {
          const designationData = await prisma.designation.findUnique({
            where: { id: designation_id },
            select: { name: true },
          });
          designation = designationData?.name || null;
        }

        return {
          ...rest,
          // Map camelCase to snake_case for frontend compatibility
          employment_type_id: employment_typeId || null,
          // Add extracted fields from meta
          employee_id,
          department,
          address,
          city_id,
          country_id,
          mobile_country_code,
          designation,
        };
      }),
    );

    const dataToSend = {
      pageHeader: {
        title: 'Users',
        key: 'users',
        showSearch: true,
        showAdd: true,
        addType: 'page', // drawer,modal,page
        showDateRangeFilter: false,
        filterBy: [
          {
            key: 'is_active',
            label: 'Active',
            type: 'boolean',
            options: [
              {
                label: 'Active',
                value: true,
              },
              {
                label: 'Inactive',
                value: false,
              },
            ],
          },
        ],
      },
      tableHeader: [
        {
          key: 'username',
          title: 'Username',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'email',
          title: 'Email',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'mobile',
          title: 'Mobile',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'first_name',
          title: 'First Name',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'last_name',
          title: 'Last Name',
          type: 'text',
          width: 150,
          sortable: true,
        },
        {
          key: 'is_active',
          title: 'Active',
          type: 'boolean',
          width: 150,
          sortable: true,
        },
        {
          key: 'created_at',
          title: 'Created At',
          type: 'date',
          width: 150,
          sortable: true,
        },
        {
          key: 'updated_at',
          title: 'Updated At',
          type: 'date',
          width: 150,
          sortable: true,
        },
      ],
      data: safeUsers,
    };

    return { users: dataToSend, total };
  }

  async getUserById(id: number) {
    const userData = await prisma.users.findFirst({
      where: { id, is_deleted: false },
      select: {
        ...this.userWithoutPassword,
        userBusinessUnitMaps: {
          select: {
            id: true,
            business_unit_id: true,
            userLocationMaps: {
              select: {
                id: true,
                location_id: true,
                userSubLocationMaps: {
                  select: {
                    sub_location_id: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!userData) {
      throw new Error('User not found');
    }

    // Build data_scope array from hierarchical mappings
    const data_scope: {
      business_unit: number;
      location: number | null;
      sub_location: number | null;
    }[] = [];

    for (const buMap of userData.userBusinessUnitMaps) {
      if (buMap.userLocationMaps.length === 0) {
        // Business unit without locations
        data_scope.push({
          business_unit: buMap.business_unit_id,
          location: null,
          sub_location: null,
        });
      } else {
        for (const locMap of buMap.userLocationMaps) {
          if (locMap.userSubLocationMaps.length === 0) {
            // Location without sub-locations
            data_scope.push({
              business_unit: buMap.business_unit_id,
              location: locMap.location_id,
              sub_location: null,
            });
          } else {
            // Location with sub-locations
            for (const subLocMap of locMap.userSubLocationMaps) {
              data_scope.push({
                business_unit: buMap.business_unit_id,
                location: locMap.location_id,
                sub_location: subLocMap.sub_location_id,
              });
            }
          }
        }
      }
    }

    // Remove nested mapping properties and add data_scope
    const { userBusinessUnitMaps, userExpertiseMappers, ...userWithoutMaps } = userData;

    // Extract fields from meta JSON
    const meta = (userData.meta as Record<string, any>) || {};
    const employee_id = meta['employee_id'] || null;
    const department = meta['department'] || null;
    const address = meta['address'] || null;
    const city_id = meta['city_id'] || null;
    const country_id = meta['country_id'] || null;
    const mobile_country_code = meta['mobile_country_code'] || null;

    // Get designation name if designation_id exists
    let designation = null;
    if (userData.designation_id) {
      const designationData = await prisma.designation.findUnique({
        where: { id: userData.designation_id },
        select: { name: true },
      });
      designation = designationData?.name || null;
    }

    const user = {
      ...userWithoutMaps,
      // Map camelCase to snake_case for frontend compatibility
      employment_type_id: userData.employment_typeId || null,
      // Add extracted fields from meta
      employee_id,
      department,
      address,
      city_id,
      country_id,
      mobile_country_code,
      designation,
      data_scope,
      expertise: userExpertiseMappers.map(expertise => ({
        id: expertise.expertise.id,
        name: expertise.expertise.name,
        slug: expertise.expertise.slug,
      })),
    };

    return user;
  }

  async createUser(payload: CreateUserPayload, organization_id: number) {
    if (!organization_id) {
      throw new Error('Organization is not assigned to the user');
    }

    const {
      role_id,
      username,
      email,
      mobile,
      mobile_country_code,
      first_name,
      last_name,
      date_of_birth,
      date_of_joining,
      password,
      password_confirm,
      is_verified,
      is_active,
      gender_id,
      employment_type_id,
      designation,
      employee_id,
      department,
      address,
      city_id,
      country_id,
      meta,
      data_scope,
      expertise,
    } = payload;

    if (password !== password_confirm) {
      throw new Error('Passwords do not match');
    }

    const existingUser = await prisma.users.findFirst({
      where: {
        username,
        organization_id,
        is_deleted: false,
      },
    });

    if (existingUser) {
      throw new Error('User already exists');
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Build meta object with fields that don't exist in schema
    const metaData: Record<string, any> = meta ? { ...meta } : {};
    if (employee_id !== undefined) metaData['employee_id'] = employee_id || null;
    if (department !== undefined) metaData['department'] = department || null;
    if (address !== undefined) metaData['address'] = address || null;
    if (city_id !== undefined) metaData['city_id'] = city_id || null;
    if (country_id !== undefined) metaData['country_id'] = country_id || null;
    if (mobile_country_code !== undefined)
      metaData['mobile_country_code'] = mobile_country_code || null;

    const createData: any = {
      organization_id: organization_id,
      role_id,
      username,
      email,
      mobile,
      first_name,
      last_name,
      password_hash: hashedPassword,
      is_verified: is_verified ?? false,
      is_active: is_active ?? true,
    };

    if (gender_id !== undefined) {
      createData.gender_id = gender_id || null;
    }

    if (employment_type_id !== undefined) {
      createData.employment_typeId = employment_type_id || null;
    }

    if (date_of_birth !== undefined) {
      createData.date_of_birth = date_of_birth ? new Date(date_of_birth) : null;
    }

    if (date_of_joining !== undefined) {
      createData.date_of_joining = date_of_joining ? new Date(date_of_joining) : null;
    }

    // Set meta with all additional fields
    createData.meta = Object.keys(metaData).length > 0 ? metaData : Prisma.JsonNull;

    const transaction = await prisma.$transaction(async tx => {
      // Handle designation - find or create designation and use its ID
      if (designation !== undefined && designation) {
        const designationData = await tx.designation.findFirst({
          where: {
            name: designation.trim(),
            organization_id,
            is_deleted: false,
          },
        });

        if (designationData) {
          createData.designation_id = designationData.id;
        } else {
          // Create new designation if it doesn't exist
          const newDesignation = await tx.designation.create({
            data: {
              name: designation.trim(),
              organization_id,
            },
          });
          createData.designation_id = newDesignation.id;
        }
      }

      const newUser = await tx.users.create({
        data: createData,
        select: this.userWithoutPassword,
      });

      if (expertise?.length) {
        for (const exp of expertise) {
          const expSlug = exp.trim().toLowerCase().replaceAll(' ', '-');

          const updatedExpertise = await tx.expertise.upsert({
            where: {
              slug: expSlug,
            },
            create: {
              name: exp,
              slug: expSlug,
            },
            update: {
              name: exp,
              slug: expSlug,
            },
          });

          await tx.user_expertise_mapper.upsert({
            where: {
              user_id_expertise_id_is_deleted: {
                user_id: newUser.id,
                expertise_id: updatedExpertise.id,
                is_deleted: false,
              },
            },
            create: {
              user_id: newUser.id,
              expertise_id: updatedExpertise.id,
            },
            update: {},
          });
        }
      }

      if (data_scope?.length) {
        for (const scope of data_scope) {
          if (!scope.business_unit) continue;

          const buMap = await tx.user_business_unit_map.create({
            data: {
              user_id: newUser.id,
              organization_id,
              business_unit_id: scope.business_unit,
            },
          });

          if (!scope.location) continue;

          const locMap = await tx.user_location_map.create({
            data: {
              user_id: newUser.id,
              bu_map_id: buMap.id,
              location_id: scope.location,
            },
          });

          if (scope.sub_location) {
            await tx.user_sub_location_map.create({
              data: {
                user_id: newUser.id,
                loc_map_id: locMap.id,
                sub_location_id: scope.sub_location,
              },
            });
          }
        }
      }

      return newUser;
    });

    return transaction;
  }

  async updateUser(id: number, payload: UpdateUserPayload, organization_id: number) {
    if (!organization_id) {
      throw new Error('Organization is not assigned to the user');
    }

    const {
      password,
      password_confirm,
      role_id,
      username,
      email,
      mobile,
      mobile_country_code,
      first_name,
      last_name,
      date_of_birth,
      date_of_joining,
      is_verified,
      is_active,
      gender_id,
      employment_type_id,
      designation,
      employee_id,
      department,
      address,
      city_id,
      country_id,
      meta,
      expertise,
      data_scope,
    } = payload;

    console.log('data_scope333', password, payload);

    if (password !== undefined && password !== password_confirm) {
      throw new Error('Passwords do not match');
    }

    const existingUser = await prisma.users.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingUser) {
      throw new Error('User not found');
    }

    if (username && username !== existingUser.username) {
      const duplicateUsername = await prisma.users.findFirst({
        where: {
          id: { not: id },
          username,
          is_deleted: false,
        },
      });

      if (duplicateUsername) {
        throw new Error('User with the same username already exists');
      }
    }

    const updateData: any = {};

    if (role_id !== undefined) {
      updateData.role_id = role_id;
    }

    if (username !== undefined) {
      updateData.username = username;
    }

    if (email !== undefined) {
      updateData.email = email;
    }

    if (mobile !== undefined) {
      updateData.mobile = mobile;
    }

    if (first_name !== undefined) {
      updateData.first_name = first_name;
    }

    if (last_name !== undefined) {
      updateData.last_name = last_name;
    }

    if (date_of_birth !== undefined) {
      updateData.date_of_birth = date_of_birth ? new Date(date_of_birth) : null;
    }

    if (date_of_joining !== undefined) {
      updateData.date_of_joining = date_of_joining ? new Date(date_of_joining) : null;
    }

    if (password !== undefined) {
      updateData.password_hash = await bcrypt.hash(password, 10);
    }

    if (is_verified !== undefined) {
      updateData.is_verified = is_verified;
    }

    if (is_active !== undefined) {
      updateData.is_active = is_active;
    }

    if (gender_id !== undefined) {
      updateData.gender_id = gender_id || null;
    }

    if (employment_type_id !== undefined) {
      updateData.employment_typeId = employment_type_id || null;
    }

    // Build meta object - merge existing meta with new fields
    const existingMeta = (existingUser.meta as Record<string, any>) || {};
    const metaData: Record<string, any> = { ...existingMeta };

    // Update meta fields if provided
    if (employee_id !== undefined) metaData['employee_id'] = employee_id || null;
    if (department !== undefined) metaData['department'] = department || null;
    if (address !== undefined) metaData['address'] = address || null;
    if (city_id !== undefined) metaData['city_id'] = city_id || null;
    if (country_id !== undefined) metaData['country_id'] = country_id || null;
    if (mobile_country_code !== undefined)
      metaData['mobile_country_code'] = mobile_country_code || null;

    // If meta was explicitly provided, merge it (meta takes precedence)
    if (meta !== undefined) {
      Object.assign(metaData, meta || {});
    }

    updateData.meta = Object.keys(metaData).length > 0 ? metaData : Prisma.JsonNull;

    // Use transaction to handle data_scope updates atomically
    const transaction = await prisma.$transaction(async tx => {
      // Handle designation - find or create designation and use its ID
      if (designation !== undefined) {
        if (designation) {
          const designationData = await tx.designation.findFirst({
            where: {
              name: designation.trim(),
              organization_id,
              is_deleted: false,
            },
          });

          if (designationData) {
            updateData.designation_id = designationData.id;
          } else {
            // Create new designation if it doesn't exist
            const newDesignation = await tx.designation.create({
              data: {
                name: designation.trim(),
                organization_id,
              },
            });
            updateData.designation_id = newDesignation.id;
          }
        } else {
          // If designation is empty string, set to null
          updateData.designation_id = null;
        }
      }

      // Update user basic information
      const updatedUser = await tx.users.update({
        where: { id },
        data: updateData,
        select: this.userWithoutPassword,
      });

      console.log('data_scope222', data_scope);

      if (expertise) {
        const uniqueExpertise = [...new Set(expertise)];

        await tx.user_expertise_mapper.updateMany({
          where: {
            user_id: id,
            expertise: {
              slug: {
                notIn: uniqueExpertise.map(exp => exp.trim().toLowerCase().replaceAll(' ', '-')),
              },
            },
          },
          data: { is_deleted: true },
        });

        for (const exp of uniqueExpertise) {
          const expSlug = exp.trim().toLowerCase().replaceAll(' ', '-');

          const updatedExpertise = await tx.expertise.upsert({
            where: { slug: expSlug },
            create: { name: exp, slug: expSlug },
            update: { name: exp },
          });

          await tx.user_expertise_mapper.upsert({
            where: {
              user_id_expertise_id_is_deleted: {
                user_id: id,
                expertise_id: updatedExpertise.id,
                is_deleted: false,
              },
            },
            create: {
              user_id: id,
              expertise_id: updatedExpertise.id,
            },
            update: {},
          });
        }
      }

      // Handle data_scope if provided (replaces business_unit_id logic)
      if (data_scope && data_scope.length > 0) {
        console.log('data_scope111', data_scope);
        // Delete all existing mappings for this user
        await tx.user_sub_location_map.deleteMany({
          where: { user_id: id },
        });

        await tx.user_location_map.deleteMany({
          where: { user_id: id },
        });

        await tx.user_business_unit_map.deleteMany({
          where: { user_id: id },
        });

        // Create new mappings based on data_scope
        if (data_scope?.length) {
          for (const scope of data_scope) {
            if (!scope.business_unit) continue;

            const buMap = await tx.user_business_unit_map.create({
              data: {
                user_id: id,
                organization_id,
                business_unit_id: scope.business_unit,
              },
            });

            if (!scope.location) continue;

            const locMap = await tx.user_location_map.create({
              data: {
                user_id: id,
                bu_map_id: buMap.id,
                location_id: scope.location,
              },
            });

            if (scope.sub_location) {
              await tx.user_sub_location_map.create({
                data: {
                  user_id: id,
                  loc_map_id: locMap.id,
                  sub_location_id: scope.sub_location,
                },
              });
            }
          }
        }
      }

      return updatedUser;
    });

    return transaction;
  }

  async deleteUser(id: number, organization_id: number) {
    if (!organization_id) {
      throw new Error('Organization is not assigned to the user');
    }

    const existingUser = await prisma.users.findFirst({
      where: { id, is_deleted: false },
    });

    if (!existingUser) {
      throw new Error('User not found');
    }

    const deletedUser = await prisma.users.update({
      where: { id },
      data: { is_deleted: true, is_active: false, organization_id: organization_id },
    });

    const { password_hash, ...userResponse } = deletedUser;

    return userResponse;
  }

  async getBookmark(userId: number): Promise<GetBookmarkResponse> {
    // Verify user exists and is active
    const user = await prisma.users.findFirst({
      where: {
        id: userId,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!user) {
      throw new Error('User not found');
    }

    // Get all bookmarks for the user, ordered by sort_order
    const bookmarks = await prisma.user_menu_bookmark.findMany({
      where: {
        user_id: userId,
      },
      orderBy: {
        sort_order: 'asc',
      },
      select: {
        menu_path: true,
      },
    });

    // Extract menu paths into an array (similar to localStorage format)
    const bookmarkPaths = bookmarks.map(bookmark => bookmark.menu_path);

    return {
      bookmarks: bookmarkPaths,
    };
  }

  async updateBookmark(
    userId: number,
    payload: UpdateBookmarkPayload,
  ): Promise<GetBookmarkResponse> {
    const { bookmarks } = payload;

    // Verify user exists and is active
    const user = await prisma.users.findFirst({
      where: {
        id: userId,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!user) {
      throw new Error('User not found');
    }

    // Use transaction to ensure atomicity
    await prisma.$transaction(async tx => {
      // Delete all existing bookmarks for the user
      await tx.user_menu_bookmark.deleteMany({
        where: {
          user_id: userId,
        },
      });

      // Remove duplicates while preserving order (similar to localStorage behavior)
      const uniqueBookmarks = Array.from(new Set(bookmarks));

      // Create new bookmarks with sort_order based on array index
      if (uniqueBookmarks.length > 0) {
        await tx.user_menu_bookmark.createMany({
          data: uniqueBookmarks.map((menuPath, index) => ({
            user_id: userId,
            menu_path: menuPath,
            sort_order: index,
          })),
        });
      }
    });

    // Return updated bookmarks
    return this.getBookmark(userId);
  }

  async resetUserPassword(id: number, password: string, organization_id: number) {
    // Verify user exists and belongs to the organization
    const user = await prisma.users.findFirst({
      where: {
        id,
        organization_id,
        is_deleted: false,
      },
    });

    if (!user) {
      throw new Error('User not found');
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Update user password
    await prisma.users.update({
      where: { id },
      data: {
        password_hash: hashedPassword,
      },
    });

    return { message: 'Password has been reset successfully' };
  }
}
