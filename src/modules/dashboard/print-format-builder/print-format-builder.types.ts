export interface CreatePrintFormatBuilderPayload {
  name: string;
  business_unit_id?: number | null;
  html_content?: string;
  pdf_content?: string;
  sdk_content?: string;
  elements?: any;
}

export interface UpdatePrintFormatBuilderPayload {
  name?: string;
  business_unit_id?: number | null;
  html_content?: string;
  pdf_content?: string;
  sdk_content?: string;
  elements?: any;
  is_active?: boolean;
}

export interface GetAllPrintFormatBuildersParams {
  page?: number;
  limit?: number;
  search?: string;
  is_all?: boolean;
  sort?: string;
  is_active?: boolean;
}
