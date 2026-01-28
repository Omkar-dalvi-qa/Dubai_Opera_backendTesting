export interface CellData {
    date: string;
   
    timeSlotId: number;
    instructor: {
        id: number;
        name: string;
    },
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
        price: number;
        is_paid: boolean;
    } | null,
    is_booked: boolean;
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
    price?: number;
    is_paid?: boolean;
}