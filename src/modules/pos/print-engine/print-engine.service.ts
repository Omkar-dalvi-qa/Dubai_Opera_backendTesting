import { GetHtmlParams } from './print-engine.types';
import { generatePrintHTML, htmlToPdf} from '@/utils/print.service';

export class PrintEngineService {
  async getHtml(params: GetHtmlParams) {
    const { format_type, transaction_id } = params;
    return generatePrintHTML({ format_type, transaction_id });
  }

  async getHtmlToPdf(html: string) {
    return htmlToPdf(html);
  }
}
