import { prisma } from '../../../config/prisma';
import { v4 as uuidv4 } from 'uuid';
import { CreateTerminalPayload } from './terminal.types';

export class TerminalService {
  // register new terminal
  async createTerminal(payload: CreateTerminalPayload) {
    const uuid = uuidv4();

    const terminal = await prisma.terminal.create({
      data: {
        name: `Terminal-${uuid.substring(0, 8)}`,
        code: uuid,
        terminal_type: 'POS',
        is_active: true,
        is_deleted: false,
        status: 'PENDING',
        mac_address: payload.mac_address,
        ip_address: payload.ip_address,
      },
    });

    return {
      id: terminal.id,
      code: terminal.code,
      dashboard_url: `${process.env['FRONTEND_URL']}`,
      terminal_type: terminal.terminal_type,
      status: terminal.status,
    };
  }

  // get terminal verification status
  async getTerminalVerificationStatus(terminal_code: string | undefined) {
    if (!terminal_code) {
      throw new Error('Terminal code is required');
    }

    const terminal = await prisma.terminal.findUnique({
      where: {
        code: terminal_code,
        is_deleted: false,
      },
    });

    if (!terminal) {
      throw new Error('Terminal not found');
    }

    return {
      id: terminal.id,
      code: terminal.code,
      terminal_type: terminal.terminal_type,
      status: terminal.status,
    };
  }

  //check alive
  async checkTerminalAlive(terminal_code: string | undefined) {
    if (!terminal_code) {
      throw new Error('Terminal code is required');
    }

    const terminal = await prisma.terminal.findUnique({
      where: {
        code: terminal_code,
        is_deleted: false,
        is_active: true,
      },
      select: {
        id: true,
        code: true,
        terminal_type: true,
        is_active: true,
        status: true,
        terminalCommands: {
          where: {
            status: 'PENDING',
          },
          orderBy: {
            created_at: 'asc',
          },
          select: {
            id: true,
            command_type: true,
            command_payload: true,
            status: true,
            created_at: true,
          }
        }
      },
    });

    if (!terminal) {
      throw new Error('Terminal not found');
    }

    await prisma.terminal.update({
      where: { id: terminal.id },
      data: { is_alive_at: new Date() },
    });

    // await prisma.terminal_commands.updateMany({
    //   where: {
    //     id: {
    //       in: terminal.terminalCommands.map((command) => command.id),
    //     },
    //   },
    //   data: {
    //     status: 'SUCCESS',
    //   },
    // });

    return {
      id: terminal.id,
      code: terminal.code,
      terminal_type: terminal.terminal_type,
      is_active: terminal.is_active,
      status: terminal.status,
      terminalCommands: terminal.terminalCommands.map((command) => ({
        command_id: command.id,
        type: command.command_type,
        payload: command.command_payload,
        created_at: command.created_at,
      })),
    };
  }
}
