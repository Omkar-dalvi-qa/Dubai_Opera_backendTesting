import { prisma } from '@/config/prisma';
import { GeneratePrintData } from './print-engine.types';
import { payment_status } from '@prisma/client';
import {
  generatePrintElementsJSON,
  generatePrintHTML,
  convertElementsToPdf,
} from '@/utils/print.service';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

export class PrintEngineService {
  async generatePrintData(params: GeneratePrintData, user: AuthenticatedRequest['user']) {
    const { format_type, transaction_id } = params;
    const terminal_id = user.token_record.terminal_id;
    const terminal = await prisma.terminal.findUnique({
      where: { id: terminal_id },
      select: { device_os: true },
    });
    if (!terminal) throw new Error('Terminal was not found');

    if (
      terminal.device_os === 'android' ||
      terminal.device_os === 'ios' ||
      terminal.device_os === 'linux' ||
      terminal.device_os === 'macos'
    ) {
      const data = await generatePrintElementsJSON({ format_type, transaction_id });
      return { type: 'json' as const, printData: data };
    } else if (terminal.device_os === 'windows') {
      // Windows: generate PDF from print-element JSON using PDFKit
      const elemResults = await generatePrintElementsJSON({ format_type, transaction_id });
      const pdfBuffer = await convertElementsToPdf(elemResults);
      return { type: 'pdf' as const, printData: { base64: pdfBuffer.toString('base64') } };
    } else {
      const data = await generatePrintHTML({ format_type, transaction_id });
      return { type: 'html' as const, printData: data };
    }
  }

  async generateLastReceipt(user: AuthenticatedRequest['user']) {
    const token_record = user.token_record;
    const currentTerminalId = token_record.terminal_id;

    const session = await prisma.pos_session.findFirst({
      where: {
        user_id: user.id,
        terminal_id: currentTerminalId,
        is_deleted: false,
        is_active: true,
      },
    });

    if (!session) {
      throw new Error('Session not found');
    }

    const latestTransaction = await prisma.transaction_master.findFirst({
      where: {
        user_id: user.id,
        terminal_id: session.terminal_id,
        is_deleted: false,
        is_active: true,
        payment_status: {
          in: [payment_status.PAID, payment_status.VOID],
        },
        payment_date: {
          gte: session.start_time,
          lte: session.end_time ?? new Date(),
        },
      },
      orderBy: [{ payment_date: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
      },
    });

    if (!latestTransaction) {
      throw new Error('No transactions found in active session');
    }

    return this.generatePrintData(
      {
        format_type: 'receipt',
        transaction_id: latestTransaction.id,
      },
      user,
    );
  }
}
