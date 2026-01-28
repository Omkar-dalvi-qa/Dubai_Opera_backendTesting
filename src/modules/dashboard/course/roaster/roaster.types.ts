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