import { Request, Response, NextFunction } from 'express';
import { ImageSetService } from './image-sets.service';
import { ImageSetPayload, UpdateImageSetPayload } from './image-sets.types';
import { parseBoolean } from '@/utils/commonFunctions';

const imageSetService = new ImageSetService();

export class ImageSetController {
  async getAllImageSets(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { page = 1, limit, search, is_all, sort = 'created_at:desc', is_limited, is_active, is_primary } = req.query;

      const { imageSets, total } = await imageSetService.getAllImageSets({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
        is_active: parseBoolean(is_active),
        is_primary: parseBoolean(is_primary),
      });

      if (is_all) {
        res.success(imageSets.data, 'Image sets fetched successfully');
      } else {
        res.paginated(
          imageSets,
          Number(page),
          Number(limit),
          Number(total),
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
      const imageSet = await imageSetService.getImageSetById(Number(id));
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
      res.success(result, `Image set(s) deleted successfully (${result.count} deleted)`);
    } catch (error) {
      console.log('deleteImageSetBulk error:', error);
      next(error);
    }
  }
}
