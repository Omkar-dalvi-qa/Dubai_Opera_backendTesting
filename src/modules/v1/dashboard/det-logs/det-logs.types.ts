export interface GetAllDetLogsParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  is_active?: boolean | null;
  /** When set, returns only rows for this `transaction_master.id`. */
  transaction_id?: number | null;
}
