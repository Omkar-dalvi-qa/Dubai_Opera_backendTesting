import path from 'path';
import fs from 'fs';
import { UploadedFile } from './upload.types';

export class UploadService {
  private readonly uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'images');

  constructor() {
    // Ensure uploads directory exists
    this.ensureDirectoryExists();
  }

  private ensureDirectoryExists(): void {
    if (!fs.existsSync(this.uploadsDir)) {
      fs.mkdirSync(this.uploadsDir, { recursive: true });
    }
  }

  /**
   * Process uploaded file and return file information
   */
  async processUploadedFile(file: Express.Multer.File): Promise<UploadedFile> {
    if (!file) {
      throw new Error('No file uploaded');
    }

    // Validate file type
    const allowedMimeTypes = [
      'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp',
      'application/pdf',
      'application/msword', // doc
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // docx
      'application/vnd.ms-excel', // xls
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' // xlsx
    ];
    if (!allowedMimeTypes.includes(file.mimetype)) {
      throw new Error('Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed.');
    }

    // Validate file size (5MB limit)
    const maxSize = 5 * 1024 * 1024; // 5MB in bytes
    if (file.size > maxSize) {
      throw new Error('File size exceeds 5MB limit.');
    }

    let file_type = '';
    if (file.mimetype.startsWith('image/')) {
      file_type = 'images';
    } else if (file.mimetype === 'application/pdf') {
      file_type = 'pdf';
    } else if (
      file.mimetype === 'application/msword' ||
      file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) {
      file_type = 'doc';
    } else if (
      file.mimetype === 'application/vnd.ms-excel' ||
      file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ) {
      file_type = 'excel';
    } else {
      file_type = 'other';
    }
    // Generate file URL
    const fileUrl = `/uploads/${file_type}/${file.filename}`;

    return {
      filename: file.filename,
      originalname: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
      path: file.path,
      url: fileUrl,
    };
  }

  /**
   * Delete uploaded file
   */
  async deleteFile(filename: string): Promise<void> {
    const filePath = path.join(this.uploadsDir, filename);
    
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    } else {
      throw new Error('File not found');
    }
  }
}

