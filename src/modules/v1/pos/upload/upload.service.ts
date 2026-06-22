import path from 'path';
import fs from 'fs';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getPosUploadMaxFileSizeBytes, getPosUploadMaxFileSizeMb } from './upload.config';
import { UploadedFile } from './upload.types';

export class UploadService {
  private readonly uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'images');
  private readonly bucketName = (process.env['BUCKET_NAME'] || '').trim();
  private readonly bucketHost = (process.env['BUCKET_HOST'] || '').trim();
  private readonly bucketRegion = (process.env['BUCKET_REGION'] || '').trim();
  private readonly bucketAccessKey = (process.env['BUCKET_ACCESS_KEY'] || '').trim();
  private readonly bucketSecretKey = (process.env['BUCKET_SECRET_KEY'] || '')
    .trim()
    .replace(/^"|"$/g, '');
  private readonly hasBucketConfig =
    !!this.bucketName &&
    !!this.bucketHost &&
    !!this.bucketRegion &&
    !!this.bucketAccessKey &&
    !!this.bucketSecretKey;
  private readonly bucketClient = this.hasBucketConfig
    ? new S3Client({
        region: this.bucketRegion,
        endpoint: this.bucketHost,
        forcePathStyle: true,
        credentials: {
          accessKeyId: this.bucketAccessKey,
          secretAccessKey: this.bucketSecretKey,
        },
      })
    : null;

  constructor() {
    if (!this.hasBucketConfig) {
      this.ensureDirectoryExists();
    }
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
      throw new Error('No file was uploaded');
    }

    // Validate file type
    const allowedMimeTypes = [
      // 🖼 Images
      'image/jpeg',
      'image/jpg',
      'image/png',
      'image/gif',
      'image/webp',
      'video/mp4',
      'video/webm',
      'video/ogg',
      'video/quicktime',
      'video/x-msvideo',
      'video/x-matroska',
  
      // 📄 Documents
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  
      // 🤖 Android (Flutter / Native)
      'application/vnd.android.package-archive',
      'application/octet-stream',
      'binary/octet-stream',
      'application/x-apk',
      'application/apk',
      'application/x-android-package-archive',
      'application/zip',
  
      // 🪟 Windows apps
      'application/vnd.microsoft.portable-executable',
      'application/x-msdownload',
      'application/octet-stream',
      'binary/octet-stream',
      'application/exe',
      'application/x-exe',
      'application/dos-exe',
      'application/x-dosexec',
      'application/msdos-windows',
      'application/x-winexe',
      'application/x-msdos-program',
  
      // 🌐 Web / packaged builds
      'application/zip',
    ];
    
    if (!allowedMimeTypes.includes(file.mimetype)) {
      throw new Error(`This file type is not allowed. Allowed types: ${allowedMimeTypes.join(', ')}`);
    }

    const maxMb = getPosUploadMaxFileSizeMb();
    const maxSize = getPosUploadMaxFileSizeBytes();
    if (file.size > maxSize) {
      throw new Error(`The file exceeds the ${maxMb} MB size limit`);
    }

    let file_type = '';
    if (file.mimetype.startsWith('image/')) {
      file_type = 'images';
    } else if (file.mimetype.startsWith('video/')) {
      file_type = 'videos';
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
    const ext = path.extname(file.originalname || '');
    const baseName = path
      .basename(file.originalname || 'file', ext)
      .replace(/\s+/g, '-')
      .replace(/[^a-zA-Z0-9-_]/g, '')
      .toLowerCase();
    const generatedFilename = `${baseName || 'file'}-${Date.now()}-${Math.round(
      Math.random() * 1e9,
    )}${ext}`;
    const filename = file.filename || generatedFilename;
    const key = `uploads/${file_type}/${filename}`;
    let fileUrl = file.path || path.join(this.uploadsDir, filename);
    let filePath =  `/uploads/${file_type}/${filename}`;

    if (this.hasBucketConfig && this.bucketClient) {
      try {
        const body = file.buffer ?? (await fs.promises.readFile(file.path));
        await this.bucketClient.send(
          new PutObjectCommand({
            Bucket: this.bucketName,
            Key: key,
            Body: body,
            ContentType: file.mimetype,
          }),
        );
        fileUrl = `${this.bucketHost.replace(/\/$/, '')}/${this.bucketName}/${key}`;
        filePath = key;
      } catch (error) {
        throw new Error('Failed to upload file to bucket');
      }
    } else {
      throw new Error('Bucket configuration is not valid');
    }

    return {
      filename,
      originalname: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
      path: filePath,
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
      throw new Error('File was not found');
    }
  }
}

