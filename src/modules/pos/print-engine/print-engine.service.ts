import { GeneratePrintHtml } from './print-engine.types';
import { generatePrintHTML} from '@/utils/print.service';

export class PrintEngineService {
  async generatePrintHtml(params: GeneratePrintHtml) {
    const { format_type, transaction_id } = params;
    return generatePrintHTML({ format_type, transaction_id });
  }
}
