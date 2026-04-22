export interface Bank {
    id: number;
    name: string;
    code: string;
    is_active: boolean;
    is_deleted: boolean;
    created_at: Date;
    updated_at: Date;
}

export interface CreateBankPayload {
    name: string;
    code: string;
    is_active?: boolean;
    // Create BIN ranges for this bank
    bin_ranges?: { id?: number; name: string; bin_start: string; bin_end: string }[];
    // Assign existing card networks by id OR names to create
    card_network_ids?: number[];
    card_network_names?: string[]; // if provided, create these networks
}

export interface UpdateBankPayload {
    name?: string;
    code?: string;
    is_active?: boolean;
    // Replace BIN ranges set
    bin_ranges?: { id?: number; name: string; bin_start: string; bin_end: string }[];
    // Replace assigned card networks
    card_network_ids?: number[];
    card_network_names?: string[];
}

export interface GetAllBanksQuery {
    page?: number;
    limit?: number;
    search?: string;
    is_all?: boolean | string;
    is_limited?: boolean | string;
    sort?: string;
    is_active?: string;
    created_at_min?: string;
    created_at_max?: string;
}
