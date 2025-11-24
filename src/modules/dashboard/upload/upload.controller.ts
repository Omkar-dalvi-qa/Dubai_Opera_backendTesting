import { Response } from 'express';
import { UploadService } from './upload.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

const uploadService = new UploadService();

export class UploadController {
  /**
   * Upload single image
   */
  async uploadImage(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.file) {
        res.fail('No file uploaded', 400);
        return;
      }

      const fileData = await uploadService.processUploadedFile(req.file);
      
      res.created(
        {
          file: fileData,
        },
        'Image uploaded successfully',
      );
    } catch (error) {
      console.log('error in uploadImage ====>', error);
      res.fail((error as Error).message || 'Failed to upload image', 400);
    }
  }

  /**
   * Upload multiple images
   */
  async uploadMultipleImages(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (!req.files || (Array.isArray(req.files) && req.files.length === 0)) {
        res.fail('No files uploaded', 400);
        return;
      }

      const files = Array.isArray(req.files) ? req.files : [req.files];
      const uploadedFiles = await Promise.all(
        files.map((file: any) => uploadService.processUploadedFile(file as Express.Multer.File)),
      );

      res.created(
        {
          files: uploadedFiles,
        },
        `${uploadedFiles.length} image(s) uploaded successfully`,
      );
    } catch (error) {
      console.log('error in uploadMultipleImages ====>', error);
      res.fail((error as Error).message || 'Failed to upload images', 400);
    }
  }
}

