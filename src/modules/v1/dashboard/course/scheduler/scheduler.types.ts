export interface getAllSchedulesPayload {
    business_unit_id: number;
    course_id: number;
}

export interface BusinessUnit {
    id: number;
    name: string;
    instructor_roles: {
        id: number;
        name: string;
    }[]
}   


// Create Schedule Payload
export interface CreateSchedulesPayload {
    business_unit_id: number;
    course_id: number;

    /**
     * All selected grid cells
     */
    cells: {
        time_slot_id: number;
        instructor_id: number;
    }[];

    /**
     * Block details from dialog
     */
    block: ScheduleBlockCreate;
}

export interface DeleteSchedulesPayload {
    business_unit_id: number;
    course_id: number;
    block_ids?: string[];
    cells?: {
        time_slot_id: number;
        instructor_id: number;
    }[];
}

export interface MoveSchedulePayload {
    business_unit_id: number;
    course_id: number;
    block_id: string;
    target_time_slot_id: number;
    target_instructor_id: number;
}

export interface UpdateSchedulePayload {
    business_unit_id: number;
    course_id: number;
    block_id: string;
    block: ScheduleBlockCreate;
}

type ScheduleBlockCreate =
    | CourseBlockCreate
    | RoleBlockCreate
    | PrivateSessionBlockCreate;

interface CourseBlockCreate {
    type: "COURSE";
    course_id: number;      // selected course in dialog
    is_active: boolean;
    start_date?: string;     // "YYYY-MM-DD" - optional, will use course's start_date if not provided
    end_date?: string;       // optional, will use course's end_date if not provided
    days_of_week?: number[]; // optional, will generate all dates if not provided
}

interface RoleBlockCreate {
    type: "ROLE";
    role_id: number;
    is_active: boolean;
    start_date: string;
    end_date: string;
    days_of_week: number[];
}

interface PrivateSessionBlockCreate {
    type: "PRIVATE_SESSION";
    customer_name: string;
    email?: string;
    phone?: string;
    paid?: boolean;
    start_date: string;
    end_date: string;
}

export interface ScheduleBlockFromAPI {
    id: string;
    type: "COURSE" | "ROLE" | "PRIVATE_SESSION";
    time_slot_id: number;
    instructor_id: number;
    start_date: string;
    end_date: string;
    days_of_week: number[];
    course_id?: number | null;
    course_name?: string | null;
    is_active?: boolean;
    role_id?: number | null;
    role_name?: string | null;
    customer_name?: string | null;
    email?: string | null;
    phone?: string | null;
    paid?: boolean;
}

export interface GetSchedulesResponse {
    business_unit_id: number;
    course_id: number;
    cell_data: Record<string, ScheduleBlockFromAPI[]>;
}

export interface ScheduleDetailsStudent {
    customer_id: number | null;
    customer_name: string;
    customer_email: string | null;
    customer_phone: string | null;
    transaction_id: number | null;
    payer_name: string | null;
    payer_email: string | null;
    status: string;
}

export interface ScheduleDetails {
    id: number;
    date: string;
    time_slot: { id: number; start_time: string; end_time: string };
    instructor: { id: number; name: string } | null;
    schedule_type: "COURSE" | "ROLE" | "PRIVATE_SESSION";
    course: { id: number; name: string } | null;
    role: { id: number; name: string } | null;
    private_session: {
        customer_name: string;
        customer_email: string | null;
        customer_phone: string | null;
        is_paid: boolean;
    } | null;
    schedule_Status: string;
    students: ScheduleDetailsStudent[];
}