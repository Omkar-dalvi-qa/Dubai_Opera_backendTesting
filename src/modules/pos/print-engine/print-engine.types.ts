export interface GetHtmlParams {
  format_type: string;
  transaction_id: number;
}

export interface GetPdfBody {
  html: string;
}