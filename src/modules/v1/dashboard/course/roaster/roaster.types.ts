import { schedule_Status } from "@prisma/client";

export interface CellData {
    course_schedule_id: number;
    date: string;
    timeSlotId: number;
    instructor: {
        id: number;
        name: string;
    } | null,
    schedule_type: "COURSE" | "ROLE" | "PRIVATE_SESSION";
    course: {
        id: number;
        name: string;
    } | null,
    role: {
        id: number;
        name: string;
    } | null,
    private_session: {
        customer_name: string;
        customer_email: string;
        customer_phone: string;
        is_paid: boolean;
    } | null,
    schedule_Status: schedule_Status;
    students_count?: number;
}

export interface ScheduleDetailsStudent {
    customer_id: string | null;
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

export interface CreateSchedulePayload {
    business_unit_id: number;
    instructor_id: number;
    schedule_type: 'ROLE' | 'PRIVATE_SESSION';
    cells: {
        date: string; // YYYY-MM-DD format
        timeSlotId: number;
    }[];
    // ROLE specific fields
    role_id?: number;
    is_active?: boolean;
    // PRIVATE_SESSION specific fields
    course_id?: number;
    customer_name?: string;
    email?: string;
    phone?: string;
    is_paid?: boolean;
}

export interface ReassignSchedulePayload {
    business_unit_id: number;
    // Old schedule identifiers
    old_date: string; // YYYY-MM-DD format
    old_time_slot_id: number;
    old_instructor_id: number;
    schedule_type: 'COURSE' | 'ROLE' | 'PRIVATE_SESSION';
    // New schedule values
    new_time_slot_id: number;
    new_instructor_id: number;
    new_date: string; // YYYY-MM-DD format
    /** When true, mark existing ROLE entry at target slot as deleted and proceed with reassign */
    confirm_overwrite?: boolean;
}