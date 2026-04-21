import { prisma } from '@/config/prisma';
import { LatestAppVersionResponse } from './app.types';

export class AppService {
  async getLatestVersionByPlatform(platform: 'ANDROID' | 'WINDOWS'): Promise<LatestAppVersionResponse | null> {
    // Find the app for the given platform
    const app = await prisma.app.findFirst({
      where: {
        platform: platform,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        name: true,
        platform: true,
      },
    });

    if (!app) {
      throw new Error('App was not found');
    }

    // Get the latest active version for this app (highest version_code)
    const latestVersion = await prisma.app_version.findFirst({
      where: {
        app_id: app.id,
        is_deleted: false,
        is_active: true,
      },
      orderBy: {
        version_code: 'desc',
      },
    });

    if (!latestVersion) {
      throw new Error('No active version was found for this app');
    }

    return {
      app_id: app.id,
      app_name: app.name,
      platform: app.platform as 'ANDROID' | 'WINDOWS',
      version_id: latestVersion.id,
      version_name: latestVersion.version_name,
      version_code: latestVersion.version_code,
      build_number: latestVersion.build_number,
      min_sdk: latestVersion.min_sdk,
      target_sdk: latestVersion.target_sdk,
      file_url: latestVersion.file_url,
      file_size_mb: latestVersion.file_size_mb,
      release_type: latestVersion.release_type as 'INTERNAL' | 'BETA' | 'STAGING' | 'PRODUCTION',
      release_notes: latestVersion.release_notes,
      is_force_update: latestVersion.is_force_update,
      is_active: latestVersion.is_active,
      uploaded_at: latestVersion.uploaded_at,
    };
  }
}

