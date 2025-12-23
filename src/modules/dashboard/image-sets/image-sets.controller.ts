import { Request, Response } from 'express';
import { ImageSetService } from './image-sets.service';
import { ImageSetPayload, UpdateImageSetPayload } from './image-sets.types';

const imageSetService = new ImageSetService();

export class ImageSetController {
  async getAllImageSets(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
      } = req.query;

      const { imageSets, total } = await imageSetService.getAllImageSets({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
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
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getImageSetById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const imageSet = await imageSetService.getImageSetById(Number(id));
      res.success(imageSet, 'Image set found successfully');
    } catch (error) {
      console.log('getImageSetById error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createImageSet(req: Request, res: Response): Promise<void> {
    try {
      const payload: ImageSetPayload = req.body;
      const imageSet = await imageSetService.createImageSet(payload);
      res.created(imageSet, 'Image set created successfully');
    } catch (error) {
      console.log('createImageSet error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateImageSet(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateImageSetPayload = req.body;
      const imageSet = await imageSetService.updateImageSet(Number(id), payload);
      res.success(imageSet, 'Image set updated successfully');
    } catch (error) {
      console.log('updateImageSet error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteImageSet(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const imageSet = await imageSetService.deleteImageSet(Number(id));
      res.success(imageSet, 'Image set deleted successfully');
    } catch (error) {
      console.log('deleteImageSet error:', error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

