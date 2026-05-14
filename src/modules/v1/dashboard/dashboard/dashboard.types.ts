export type DashBoardFitersQuery = {
    business_unit_id?: number;
    location_id?: number;
    sub_location_id?: number;
    sale_channel_id?: number;
}

export type DashBoardQuery = {
    active_bu_id?: number;
    business_unit_id?: number;
    location_id?: number;
    sub_location_id?: number;
    sale_channel_id?: number;
    date_range?: 'today' | 'yesterday' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'custom';  
    min_date?: string;
    max_date?: string;
}