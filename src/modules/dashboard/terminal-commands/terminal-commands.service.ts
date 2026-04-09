import fs from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { prisma } from '../../../config/prisma';
import {
  CreateTerminalCommandPayload,
  UpdateTerminalCommandPayload,
} from './terminal-commands.types';

export class TerminalCommandsService {
  private readonly bucketName = (process.env['BUCKET_NAME'] || '').trim();
  private readonly bucketHost = (process.env['BUCKET_HOST'] || '').trim();
  private readonly bucketAccessKey = (process.env['BUCKET_ACCESS_KEY'] || '').trim();
  private readonly bucketSecretKey = (process.env['BUCKET_SECRET_KEY'] || '')
    .trim()
    .replace(/^"|"$/g, '');
  private readonly hasBucketConfig =
    !!this.bucketName &&
    !!this.bucketHost &&
    !!this.bucketAccessKey &&
    !!this.bucketSecretKey;
  private readonly bucketClient = this.hasBucketConfig
    ? new S3Client({
        region: 'us-east-1',
        endpoint: this.bucketHost,
        forcePathStyle: true,
        credentials: {
          accessKeyId: this.bucketAccessKey,
          secretAccessKey: this.bucketSecretKey,
        },
      })
    : null;

  async getById(id: number) {
    const items = await prisma.terminal_commands.findMany({
      where: { terminal_id: id },
      orderBy: { created_at: 'desc' },
      include: {
        terminal: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });

    return items;
  }

  async create(payload: CreateTerminalCommandPayload) {
    const { terminal_id, command_type, status } = payload;

    const terminal = await prisma.terminal.findFirst({
      where: {
        id: terminal_id,
        is_deleted: false,
      },
    });

    if (!terminal) {
      throw new Error('Terminal was not found');
    }

    const existingPending = await prisma.terminal_commands.findFirst({
      where: {
        terminal_id,
        command_type: command_type as any,
        status: 'PENDING',
      },
    });

    if (existingPending) {
      throw new Error('A pending command of this type already exists');
    }

    let data: any = {}

    switch (command_type) {
      case 'SHOW_LABEL':
        data = {
          name: terminal.name,
        };
        break;

      case 'SCREENSHOT': {
        const uploadPath = `screenshots/terminal/${randomUUID()}.png`;
        data = { upload_path: uploadPath };
        break;
      }

      case 'REFRESH_DEVICE_LIST': {
        data = {
          url : `http://192.168.0.221:3001/endpoint/v1/pos/terminal/devices/${terminal.code}`,
        };
        break;
      }
    }

    return prisma.terminal_commands.create({
      data: {
        terminal_id,
        command_type: command_type as any,
        command_payload: data,
        status: (status as any) ?? 'PENDING',
        logged_at: new Date(),
      },
      include: {
        terminal: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });
  }

  async uploadScreenshot(uploadPath: string, buffer: Buffer): Promise<{ url: string }> {
    const allowedPrefix = 'screenshots/terminal';
    const pathNormalized = path.normalize(uploadPath).replace(/\\/g, '/');
    if (!pathNormalized.startsWith(allowedPrefix) || pathNormalized.includes('..')) {
      throw new Error('The upload path is invalid');
    }
    const key = `uploads/${pathNormalized}`;

    if (this.hasBucketConfig && this.bucketClient) {
      await this.bucketClient.send(
        new PutObjectCommand({
          Bucket: this.bucketName,
          Key: key,
          Body: buffer,
          ContentType: 'image/png',
        }),
      );
      return { url: `${this.bucketHost.replace(/\/$/, '')}/${this.bucketName}/${key}` };
    }

    const fullPath = path.join(process.cwd(), 'public', 'uploads', pathNormalized);
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(fullPath, buffer);
    return { url: `/uploads/${pathNormalized}` };
  }

  async update(id: number, payload: UpdateTerminalCommandPayload) {
    const existing = await prisma.terminal_commands.findFirst({
      where: { id },
    });

    if (!existing) {
      throw new Error('Terminal command was not found');
    }

    const data: any = {};
    if (payload.command_type !== undefined) data.command_type = payload.command_type;
    if (payload.command_payload !== undefined) data.command_payload = payload.command_payload;
    if (payload.status !== undefined) data.status = payload.status;

    return prisma.terminal_commands.update({
      where: { id },
      data,
      include: {
        terminal: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });
  }
}
