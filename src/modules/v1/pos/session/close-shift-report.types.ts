export type CloseShiftEventSummary = {
  event_id: number;
  event_name: string;
  tickets_booked: number;
  addons_sold: number;
  event_sales_total: number;
};

export type CloseShiftUserReport = {
  session_id: number;
  session_code: string;
  organization_name: string;
  location_name: string;
  station_name: string;
  station_code: string | null;
  cashier_name: string;
  opening_time: string;
  closing_time: string;
  currency_code: string;
  currency_symbol: string | null;
  events: CloseShiftEventSummary[];
  totals: {
    tickets_booked: number;
    addons_sold: number;
    sales_amount: number;
  };
};
