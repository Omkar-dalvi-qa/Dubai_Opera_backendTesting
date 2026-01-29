import { prisma } from '../../../config/prisma';
import { CreateAppPayload, UpdateAppPayload } from './app.types';
import { getPaginationOptions } from '@/utils/pagination';
import { buildPrismaQuery } from '@/utils/queryBuilder';

export class AppService {
  async getAllApps(query: any) {
    const { skip, take } = getPaginationOptions(query, 10);

    const { where: queryWhere, orderBy } = buildPrismaQuery({
      query,
      searchFields: [{ field: 'name' }, { field: 'description' }],
      filterFields: [
        { key: 'platform', field: 'platform', type: 'string' },
        { key: 'is_active', field: 'is_active', type: 'boolean' },
      ],
      sortFields: [
        { key: 'id', field: 'id' },
        { key: 'name', field: 'name' },
        { key: 'platform', field: 'platform' },
        { key: 'created_at', field: 'created_at' },
        { key: 'updated_at', field: 'updated_at' },
      ],
      defaultSort: { key: 'created_at', sortOrder: 'desc' },
      modelWhereType: prisma.app,
    });

    if (query.is_all === true || query.is_all === 'true') {
      queryWhere.AND.push({ is_active: true });
    }

    const where = {
      ...queryWhere,
      is_deleted: false,
    };

    const isLimited = query.is_limited === 'true' || query.is_limited === true;

    const queryArgs: any = {
      skip,
      take,
      where,
      orderBy,
    };

    if (isLimited) {
      queryArgs.select = {
        id: true,
        name: true,
        platform: true,
      };
    } else {
      queryArgs.include = {
        versions: {
          where: {
            is_deleted: false,
          },
          orderBy: {
            version_code: 'desc',
          },
        },
      };
    }

    const [apps, total] = await Promise.all([
      prisma.app.findMany(queryArgs),
      prisma.app.count({ where }),
    ]);

    // Transform apps to match create payload structure
    const formattedApps = apps.map((app: any) => {
      const baseApp: any = {
        id: app.id,
        name: app.name,
        platform: app.platform,
      };

      if (!isLimited) {
        baseApp.description = app.description || undefined;
        baseApp.is_active = app.is_active;
        baseApp.created_at = app.created_at;
        baseApp.updated_at = app.updated_at;

        if (app.versions && Array.isArray(app.versions)) {
          baseApp.versions = app.versions.map((version: any) => ({
            id: version.id,
            version_name: version.version_name,
            version_code: version.version_code,
            build_number: version.build_number || undefined,
            min_sdk: version.min_sdk || undefined,
            target_sdk: version.target_sdk || undefined,
            file_url: version.file_url,
            file_size_mb: version.file_size_mb,
            release_type: version.release_type,
            release_notes: version.release_notes || undefined,
            is_force_update: version.is_force_update,
            is_active: version.is_active,
          }));
        }
      }

      return baseApp;
    });

    const dataToSend = {
      pageHeader: {
        title: 'Apps',
        key: 'apps',
        showSearch: true,
        showAdd: true,
        addType: 'page',
        showDateRangeFilter: false,
        is_all_records: true,
        filterBy: [
          {
            key: 'platform',
            label: 'Platform',
            type: 'select',
            options: [
              { label: 'Android', value: 'ANDROID' },
              { label: 'Windows', value: 'WINDOWS' },
            ],
          },
          {
            key: 'is_active',
            label: 'Active',
            type: 'boolean',
            options: [
              { label: 'Active', value: true },
              { label: 'Inactive', value: false },
            ],
          },
        ],
      },
      tableHeader: [
        {
          key: 'name',
          title: 'Name',
          type: 'text',
          width: 200,
          sortable: true,
        },
        {
          key: 'platform',
          title: 'Platform',
          type: 'text',
          width: 120,
          sortable: true,
        },
        {
          key: 'is_active',
          title: 'Status',
          type: 'boolean',
          width: 100,
          sortable: true,
        },
        {
          key: 'created_at',
          title: 'Created At',
          type: 'date',
          width: 150,
          sortable: true,
        },
      ],
      data: formattedApps,
    };

    return { apps: dataToSend, total };
  }

  async getAppById(id: number) {
    const app = await prisma.app.findFirst({
      where: {
        id,
        is_deleted: false,
      },
      include: {
        versions: {
          where: {
            is_deleted: false,
          },
          orderBy: {
            version_code: 'desc',
          },
        },
      },
    });

    if (!app) {
      throw new Error('App not found');
    }

    // Transform to match CreateAppPayload structure
    return {
      id: app.id,
      name: app.name,
      description: app.description || undefined,
      platform: app.platform,
      is_active: app.is_active,
      versions: app.versions.map((version) => ({
        id: version.id,
        version_name: version.version_name,
        version_code: version.version_code,
        build_number: version.build_number || undefined,
        min_sdk: version.min_sdk || undefined,
        target_sdk: version.target_sdk || undefined,
        file_url: version.file_url,
        file_size_mb: version.file_size_mb,
        release_type: version.release_type,
        release_notes: version.release_notes || undefined,
        is_force_update: version.is_force_update,
        is_active: version.is_active,
      })),
      created_at: app.created_at,
      updated_at: app.updated_at,
    };
  }

  async createApp(payload: CreateAppPayload) {
    const { name, description, platform, is_active = true, versions = [] } = payload;

    // Check if app with same name already exists
    const existingApp = await prisma.app.findFirst({
      where: {
        name,
        is_deleted: false,
      },
    });

    if (existingApp) {
      throw new Error('App with this name already exists');
    }

    // Check if app with same platform already exists
    const existingAppWithSamePlatform = await prisma.app.findFirst({
      where: {
        platform,
        is_deleted: false,
      },
    });
    if (existingAppWithSamePlatform) {
      throw new Error('App with this platform already exists');
    }

    // Validate version codes if versions are provided
    if (versions.length > 0) {
      const versionCodes = versions.map(v => v.version_code);
      const duplicates = versionCodes.filter((code, index) => versionCodes.indexOf(code) !== index);
      if (duplicates.length > 0) {
        throw new Error(`Duplicate version codes found: ${duplicates.join(', ')}`);
      }
    }

    // Create app with versions in a transaction
    const newApp = await prisma.$transaction(async (tx) => {
      const app = await tx.app.create({
        data: {
          name,
          description: description || null,
          platform: platform as any,
          is_active,
          is_deleted: false,
        },
      });

      // Create versions if provided
      if (versions.length > 0) {
        await tx.app_version.createMany({
          data: versions.map((version) => ({
            app_id: app.id,
            version_name: version.version_name,
            version_code: version.version_code,
            build_number: version.build_number || null,
            min_sdk: version.min_sdk || null,
            target_sdk: version.target_sdk || null,
            file_url: version.file_url,
            file_size_mb: version.file_size_mb,
            release_type: version.release_type as any,
            release_notes: version.release_notes || null,
            is_force_update: version.is_force_update || false,
            is_active: version.is_active !== undefined ? version.is_active : true,
            is_deleted: false,
          })),
        });
      }

      // Return app with versions
      return tx.app.findUnique({
        where: { id: app.id },
        include: {
          versions: {
            where: {
              is_deleted: false,
            },
            orderBy: {
              version_code: 'desc',
            },
          },
        },
      });
    });

    return newApp!;
  }

  async updateApp(id: number, payload: UpdateAppPayload) {
    const existingApp = await prisma.app.findFirst({
      where: {
        id,
        is_deleted: false,
      },
      include: {
        versions: {
          where: {
            is_deleted: false,
          },
        },
      },
    });

    if (!existingApp) {
      throw new Error('App not found');
    }

    const { name, description, platform, is_active, versions } = payload;

    // Check if name is being changed and if it conflicts with another app
    if (name && name !== existingApp.name) {
      const duplicateApp = await prisma.app.findFirst({
        where: {
          name,
          id: { not: id },
          is_deleted: false,
          platform,
        },
      });

      if (duplicateApp) {
        throw new Error('App with this name or platform already exists');
      }
    }

    // Check if platform is being changed and if it conflicts with another app
    if (platform && platform !== existingApp.platform) {
      const duplicateApp = await prisma.app.findFirst({
        where: {
          platform,
          id: { not: id },
          is_deleted: false,
        },
      });
      if (duplicateApp) {
        throw new Error('App with this platform already exists');
      }
    }

    // Update app and versions in a transaction
    const updatedApp = await prisma.$transaction(async (tx) => {
      const updateData: any = {};

      if (name !== undefined) {
        updateData.name = name;
      }

      if (description !== undefined) {
        updateData.description = description || null;
      }

      if (platform !== undefined) {
        updateData.platform = platform;
      }

      if (is_active !== undefined) {
        updateData.is_active = is_active;
      }

      // Update app
      await tx.app.update({
        where: { id },
        data: updateData,
      });

      // Handle versions if provided
      if (versions !== undefined) {
        // Validate version codes
        const versionCodes = versions.map(v => v.version_code);
        const duplicates = versionCodes.filter((code, index) => versionCodes.indexOf(code) !== index);
        if (duplicates.length > 0) {
          throw new Error(`Duplicate version codes found: ${duplicates.join(', ')}`);
        }

        const existingVersionIds = existingApp.versions.map(v => v.id);
        const incomingVersionIds = versions.filter(v => v.id).map(v => v.id!);
        const versionsToDelete = existingVersionIds.filter(id => !incomingVersionIds.includes(id));

        // Delete versions that are not in the incoming list
        if (versionsToDelete.length > 0) {
          await tx.app_version.updateMany({
            where: {
              id: { in: versionsToDelete },
              app_id: id,
            },
            data: {
              is_deleted: true,
              is_active: false,
            },
          });
        }

        // Process each version
        for (const version of versions) {
          if (version.id) {
            // Update existing version
            const existingVersion = existingApp.versions.find(v => v.id === version.id);
            if (existingVersion) {
              // Check if version_code is being changed and conflicts
              if (version.version_code !== undefined && version.version_code !== existingVersion.version_code) {
                const duplicateVersion = await tx.app_version.findFirst({
                  where: {
                    app_id: id,
                    version_code: version.version_code,
                    id: { not: version.id },
                    is_deleted: false,
                  },
                });

                if (duplicateVersion) {
                  throw new Error(`Version with code ${version.version_code} already exists for this app`);
                }
              }

              await tx.app_version.update({
                where: { id: version.id },
                data: {
                  version_name: version.version_name,
                  version_code: version.version_code,
                  build_number: version.build_number !== undefined ? version.build_number : null,
                  min_sdk: version.min_sdk !== undefined ? version.min_sdk : null,
                  target_sdk: version.target_sdk !== undefined ? version.target_sdk : null,
                  file_url: version.file_url,
                  file_size_mb: version.file_size_mb,
                  release_type: version.release_type as any,
                  release_notes: version.release_notes !== undefined ? version.release_notes : null,
                  is_force_update: version.is_force_update !== undefined ? version.is_force_update : false,
                  is_active: version.is_active !== undefined ? version.is_active : true,
                },
              });
            }
          } else {
            // Create new version
            // Check if version_code already exists
            const duplicateVersion = await tx.app_version.findFirst({
              where: {
                app_id: id,
                version_code: version.version_code,
                is_deleted: false,
              },
            });

            if (duplicateVersion) {
              throw new Error(`Version with code ${version.version_code} already exists for this app`);
            }

            await tx.app_version.create({
              data: {
                app_id: id,
                version_name: version.version_name,
                version_code: version.version_code,
                build_number: version.build_number || null,
                min_sdk: version.min_sdk || null,
                target_sdk: version.target_sdk || null,
                file_url: version.file_url,
                file_size_mb: version.file_size_mb,
                release_type: version.release_type as any,
                release_notes: version.release_notes || null,
                is_force_update: version.is_force_update || false,
                is_active: version.is_active !== undefined ? version.is_active : true,
                is_deleted: false,
              },
            });
          }
        }
      }

      // Return updated app with versions
      return tx.app.findUnique({
        where: { id },
        include: {
          versions: {
            where: {
              is_deleted: false,
            },
            orderBy: {
              version_code: 'desc',
            },
          },
        },
      });
    });

    return updatedApp!;
  }

  async deleteApp(id: number) {
    const existingApp = await prisma.app.findFirst({
      where: {
        id,
        is_deleted: false,
      },
    });

    if (!existingApp) {
      throw new Error('App not found');
    }

    // Soft delete app and all its versions in a transaction
    const deletedApp = await prisma.$transaction(async (tx) => {
      // Soft delete all versions
      await tx.app_version.updateMany({
        where: {
          app_id: id,
          is_deleted: false,
        },
        data: {
          is_deleted: true,
          is_active: false,
        },
      });

      // Soft delete app
      return tx.app.update({
        where: { id },
        data: { is_deleted: true, is_active: false },
      });
    });

    return deletedApp;
  }
}

