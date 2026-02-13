import { GeneratePrintHtml } from './print-engine.types';
import { generatePrintHTML, generatePrintElements} from '@/utils/print.service';

export class PrintEngineService {
  async generatePrintHtml(params: GeneratePrintHtml) {
    const { format_type, transaction_id } = params;
    // return generatePrintHTML({ format_type, transaction_id });
    return generatePrintElements({ format_type, transaction_id });
  }
}
