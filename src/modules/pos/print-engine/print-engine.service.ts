import { prisma } from '@/config/prisma';
import { GeneratePrintData } from './print-engine.types';
import { generatePrintHTML, generatePrintElements} from '@/utils/print.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

export class PrintEngineService {
  async generatePrintData(params: GeneratePrintData, user: AuthenticatedRequest['user']) {
    const { format_type, transaction_id } = params;
    const terminal_id = user.token_record.terminal_id;
    const terminal = await prisma.terminal.findUnique({
      where: {
        id: terminal_id,
      },
      select: {
        device_os: true
      },
    });
    if (!terminal) throw new Error('Terminal not found');
    if (terminal.device_os === 'android' || terminal.device_os === 'ios' || terminal.device_os === 'linux') {
      return generatePrintElements({ format_type, transaction_id });
    }
    return generatePrintHTML({ format_type, transaction_id });
  }
}
