export type OccupancyReportQuery = {
  search?: string;
  limit?: number;
  page?: number;
  sort?: string;
  created_at_min?: string;
  created_at_max?: string;
  is_all?: string;
  business_unit_id?: number;
};

export type OccupancyReportRow = {
  date: string;
  event_name: string;
  event_type: string;
  time: string;
  seat_type: string;
  booked: number;
  admits: number;
  unpaid_booking: number;
  comps: number;
  total: number;
  available: number;
  screen: string;
  occ_percentage: string;
};
