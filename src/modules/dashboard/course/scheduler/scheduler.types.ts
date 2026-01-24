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

type ScheduleBlockCreate =
    | CourseBlockCreate
    | RoleBlockCreate
    | PrivateSessionBlockCreate;

interface CourseBlockCreate {
    type: "COURSE";
    course_id: number;      // selected course in dialog
    is_active: boolean;
    start_date: string;     // "YYYY-MM-DD"
    end_date: string;
    days_of_week: number[]; // [1,3,5]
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
    price?: number;
    paid?: boolean;
    start_date: string;
    end_date: string;
}