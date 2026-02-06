import { prisma } from '../../../config/prisma';
import {
  CreateTerminalCommandPayload,
  UpdateTerminalCommandPayload,
} from './terminal-commands.types';

export class TerminalCommandsService {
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
      throw new Error('Terminal not found');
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

  async update(id: number, payload: UpdateTerminalCommandPayload) {
    const existing = await prisma.terminal_commands.findFirst({
      where: { id },
    });

    if (!existing) {
      throw new Error('Terminal command not found');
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
