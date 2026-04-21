export interface UploadedFile {
  filename: string;
  originalname: string;
  mimetype: string;
  size: number;
  path: string;
  url: string;
  file_url?: string;
}

export interface UploadImageResponse {
  file: UploadedFile;
  message: string;
}

