import { prisma } from '../../../config/prisma';
import { AppError } from '../../../middleware/errorHandler';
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
      terminal_os: terminal.device_os,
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
      throw new AppError('Terminal was not found', 404);
    }

    return {
      id: terminal.id,
      code: terminal.code,
      terminal_type: terminal.terminal_type,
      terminal_os: terminal.device_os,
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
      throw new AppError('Terminal was not found', 404);
    }

    await prisma.terminal.update({
      where: { id: terminal.id },
      data: { is_alive_at: new Date() },
    });

    await prisma.terminal_commands.updateMany({
      where: {
        id: {
          in: terminal.terminalCommands.map((command) => command.id),
        },
      },
      data: {
        status: 'SUCCESS',
      },
    });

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

  async getTerminalDevices(terminal_code: string | undefined) {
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
        terminalDevices: {
          where: {
            status: 'ACTIVE',
            is_deleted: false,
          },
          select: {
            device: {
              select: {
                device_category: true,
                device_type: true,
                connection_type: true,
                sdk: true,
                manufacturer: true,
                model: true,
                name: true,
                specifications: true,
              }
            },
            device_code: true,
            serial_number: true,
            firmware_version: true,
            driver_version: true,
            status: true,
          },
        }
      },
    });

    if (!terminal) {
      throw new AppError('Terminal was not found', 404);
    }

    const devices = terminal.terminalDevices?.map((terminalDevice) => {
      return {
        device_code: terminalDevice.device_code,
        serial_number: terminalDevice.serial_number,
        firmware_version: terminalDevice.firmware_version,
        driver_version: terminalDevice.driver_version,
        status: terminalDevice.status,
        device: {
          device_category: terminalDevice.device.device_category,
          device_type: terminalDevice.device.device_type,
          connection_type: terminalDevice.device.connection_type,
          sdk: terminalDevice.device.sdk,
          manufacturer: terminalDevice.device.manufacturer,
          model: terminalDevice.device.model,
          name: terminalDevice.device.name,
          specifications: terminalDevice.device.specifications,
        },
      };
    }) || [];

    return devices;
  }
}
