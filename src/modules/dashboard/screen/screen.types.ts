export interface ScreenPayload {
  name: string;
  code?: string | null;
  description?: string | null;
  business_unit_id: number;
  location_id?: number | null;
  sub_location_id?: number | null;
  sort_order?: number;
  is_active?: boolean;
}

export type UpdateScreenPayload = Partial<ScreenPayload> & {
  active_screen_layout_id?: number | null;
};

export interface GetAllScreensParams {
  page: number;
  limit: number;
  search: string;
  is_all: boolean;
  sort: string;
  is_limited: boolean;
  is_active?: boolean;
  business_unit_id?: number;
  location_id?: number;
  sub_location_id?: number;
}

/** Row shape for event scheduler screen + layout pickers (`GET .../screens/for-scheduler`). */
export type EventSchedulerScreenOption = {
  id: number;
  name: string;
  layouts: { id: number; name: string }[];
};
