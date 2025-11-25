import { SupportTicketPriority, SupportTicketStatus } from "@prisma/client";

export interface support_ticketsCreateInput {
    userId: string;
    title: string;
    description: string;
    status: SupportTicketStatus;
    priority: SupportTicketPriority;
    type: string;
    comments: string[];
    attachments: string[];
}

export interface support_ticketsUpdateInput {
    title?: string;
    description?: string;
    status?: SupportTicketStatus;
    priority?: SupportTicketPriority;
    type?: string;
    comments?: string[];
    attachments?: string[];
}