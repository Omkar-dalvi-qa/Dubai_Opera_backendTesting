import { prisma } from '../../../config/prisma';
import { v4 as uuidv4 } from 'uuid';

export class TerminalService {
  async createTerminal() {
    const uuid = uuidv4();
    
    const terminal = await prisma.terminal.create({
      data: {
        name: `Terminal-${uuid.substring(0, 8)}`,
        code: uuid,
        terminal_type: 'POS',
        is_active: true,
        is_deleted: false,
        status: 'PENDING',
      },
    });

    return terminal;
  }
}
