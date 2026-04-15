import { Request, Response, NextFunction } from 'express';
import { ImageSetService } from './image-sets.service';
import { ImageSetPayload, UpdateImageSetPayload } from './image-sets.types';
import { parseBoolean } from '@/utils/commonFunctions';
import {
  deleteDetailAndInvalidateList,
  deleteManyDetailsAndInvalidateList,
  getOrSetDetailCache,
  getOrSetListCache,
  setDetailAndInvalidateList,
} from '@/utils/controllerCache';

const imageSetService = new ImageSetService();
const IMAGE_SET_LIST_CACHE_PREFIX = 'image-sets:list:';
const IMAGE_SET_DETAILS_CACHE_PREFIX = 'image-sets:detail:';

export class ImageSetController {
  async getAllImageSets(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { page = 1, limit, search, is_all, sort = 'created_at:desc', is_limited, is_active, is_primary } = req.query;
      const { data: result } = await getOrSetListCache<{ imageSets: any; total: number }>(
        IMAGE_SET_LIST_CACHE_PREFIX,
        req.query as Record<string, unknown>,
        () => imageSetService.getAllImageSets({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        is_active: parseBoolean(is_active),
        is_primary: parseBoolean(is_primary),
      }),
      );

      if (is_all) {
        res.success(result.imageSets.data, 'Image sets fetched successfully');
      } else {
        res.paginated(
          result.imageSets,
          Number(page),
          Number(limit),
          Number(result.total),
          'Image sets fetched successfully',
        );
      }
    } catch (error) {
      console.log('getAllImageSets error:', error);
      next(error);
    }
  }

  async getImageSetById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { data: imageSet } = await getOrSetDetailCache<Record<string, unknown>>(
        IMAGE_SET_DETAILS_CACHE_PREFIX,
        { id },
        () => imageSetService.getImageSetById(Number(id)),
      );
      res.success(imageSet, 'Image set found successfully');
    } catch (error) {
      console.log('getImageSetById error:', error);
      next(error);
    }
  }

  async createImageSet(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const payload: ImageSetPayload = req.body;
      const imageSet = await imageSetService.createImageSet(payload);
      await setDetailAndInvalidateList(
        IMAGE_SET_DETAILS_CACHE_PREFIX,
        IMAGE_SET_LIST_CACHE_PREFIX,
        { id: imageSet.id },
        imageSet,
      );
      res.created(imageSet, 'Image set created successfully');
    } catch (error) {
      console.log('createImageSet error:', error);
      next(error);
    }
  }

  async updateImageSet(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateImageSetPayload = req.body;
      const imageSet = await imageSetService.updateImageSet(Number(id), payload);
      await setDetailAndInvalidateList(IMAGE_SET_DETAILS_CACHE_PREFIX, IMAGE_SET_LIST_CACHE_PREFIX, { id }, imageSet);
      res.success(imageSet, 'Image set updated successfully');
    } catch (error) {
      console.log('updateImageSet error:', error);
      next(error);
    }
  }

  async deleteImageSet(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const imageSet = await imageSetService.deleteImageSet(Number(id));
      await deleteDetailAndInvalidateList(IMAGE_SET_DETAILS_CACHE_PREFIX, IMAGE_SET_LIST_CACHE_PREFIX, { id });
      res.success(imageSet, 'Image set deleted successfully');
    } catch (error) {
      console.log('deleteImageSet error:', error);
      next(error);
    }
  }

  async deleteImageSetBulk(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const idsParam = req.query['ids'] as string;
      const ids = idsParam
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !Number.isNaN(n));
      if (!ids.length) {
        throw new Error('Valid ids are required');
      }
      const result = await imageSetService.deleteImageSetBulk(ids);
      await deleteManyDetailsAndInvalidateList(
        IMAGE_SET_DETAILS_CACHE_PREFIX,
        IMAGE_SET_LIST_CACHE_PREFIX,
        ids.map((imageSetId) => ({ id: imageSetId })),
      );
      res.success(result, `Image set(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      console.log('deleteImageSetBulk error:', error);
      next(error);
    }
  }
}
