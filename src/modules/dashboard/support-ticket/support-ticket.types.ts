import { SupportTicketPriority, SupportTicketStatus } from "@prisma/client";

export interface support_ticketsCreateInput {
    title: string;
    description: string;
    status: SupportTicketStatus;
    priority: SupportTicketPriority;
    type: string;
}

export interface support_ticketsUpdateInput {
    title: string;
    description: string;
    status: SupportTicketStatus;
    priority: SupportTicketPriority;
    type: string;
}