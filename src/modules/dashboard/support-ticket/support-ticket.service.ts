import { getPaginationOptions } from '@/utils/pagination';
import { prisma } from '../../../config/prisma';
import { support_ticketsCreateInput, support_ticketsUpdateInput } from './support-ticket.types';
import { buildPrismaQuery } from '@/utils/queryBuilder';


export class SupportTicketService {
    async getAllSupportTickets(query: any) {
        const { is_limited } = query;
        const { skip, take } = getPaginationOptions(query, 10);

        const { where, orderBy } = buildPrismaQuery({
            query,
            searchFields: [
                { field: 'title' },
                { field: 'description' },
                { field: 'type' },
            ],

            filterFields: [
                { key: 'is_active', field: 'is_active', type: 'boolean' },
                { key: 'status', field: 'status', type: 'string' },
                { key: 'priority', field: 'priority', type: 'string' },
                { key: 'type', field: 'type', type: 'string' },
            ],
            sortFields: [
                { key: 'title', field: 'title' },
                { key: 'description', field: 'description' },
                { key: 'status', field: 'status' },
                { key: 'priority', field: 'priority' },
                { key: 'type', field: 'type' },
                { key: 'is_active', field: 'is_active' },
                { key: 'created_at', field: 'created_at' },
                { key: 'updated_at', field: 'updated_at' },
            ],
            defaultSort: { key: 'created_at', sortOrder: 'desc' },
            modelWhereType: prisma.support_tickets,
        });

        if (query.is_all === true || query.is_all === 'true') {
            where.AND.push({ is_active: true });
        }

        const selectFields = is_limited
            ? {
                id: true,
                title: true,
                type: true,
                status: true,
                priority: true,
                is_active: true,
            }
            : {
                id: true,
                title: true,
                description: true,
                type: true,
                status: true,
                priority: true,
                is_active: true,
                created_at: true,
                updated_at: true,
                comments: true,
                attachments: true,
            };

        console.log("where", where);
        console.log("orderBy", orderBy);


        const [supportTickets, total] = await Promise.all([
            prisma.support_tickets.findMany({
                skip,
                take,
                where,
                orderBy,
                select: selectFields,
            }),
            prisma.support_tickets.count({ where }),
        ]);


        const dataToSend = {
            pageHeader: {
                title: 'Support Tickets',
                key: 'support_tickets',
                showSearch: true,
                showAdd: true,
                addType: 'page',
                showDateRangeFilter: false,
                filterBy: [
                    {
                        key: 'is_active',
                        label: 'Active',
                        type: 'boolean',
                        options: [
                            {
                                label: 'Active',
                                value: true,
                            },
                            {
                                label: 'Inactive',
                                value: false,
                            },
                        ],
                    },
                    {
                        key: 'status',
                        label: 'Status',
                        type: 'string',
                        options: [
                            {
                                label: 'Open',
                                value: 'OPEN',
                            },
                            {
                                label: 'Closed',
                                value: 'CLOSED',
                            },
                            {
                                label: 'Resolved',
                                value: 'RESOLVED',
                            },
                            {
                                label: 'Assigned',
                                value: 'ASSIGNED',
                            },
                        ],
                    },
                    {
                        key: 'priority',
                        label: 'Priority',
                        type: 'string',
                        options: [
                            {
                                label: 'Low',
                                value: 'LOW',
                            },
                            {
                                label: 'Medium',
                                value: 'MEDIUM',
                            },
                            {
                                label: 'High',
                                value: 'HIGH',
                            },
                        ],
                    },
                ],
            },
            tableHeader: [
                { key: 'title', title: 'Title', type: 'text', width: 200, sortable: true },
                { key: 'type', title: 'Type', type: 'text', width: 120, sortable: true },
                { key: 'status', title: 'Status', type: 'badge', width: 120, sortable: true },
                { key: 'priority', title: 'Priority', type: 'badge', width: 120, sortable: true },
                { key: 'is_active', title: 'Active', type: 'boolean', width: 100, sortable: true },
                { key: 'created_at', title: 'Created At', type: 'date', width: 150, sortable: true },
                { key: 'updated_at', title: 'Updated At', type: 'date', width: 150, sortable: true },
            ],
            data: supportTickets,
        };

        return { supportTickets: dataToSend, total };

    }

    async getSupportTicketById(id: number) {
        const supportTicket = await prisma.support_tickets.findUnique({
            where: { id },
            include: {
                comments: {
                    where: { is_deleted: false },
                    include: { user: true },
                    orderBy: { created_at: 'asc' }
                },
                attachments: {
                    where: { is_deleted: false }
                }
            }
        });
        if (!supportTicket) {
            throw new Error('Support ticket was not found');
        }
        return supportTicket;
    }

    async createSupportTicket({ userId, title, description, status = 'OPEN', priority = 'LOW', type, comments = [], attachments = [] }: support_ticketsCreateInput) {

        const createData: any = {
            title,
            description,
            status,
            priority,
            type,
            user_id: userId,
        };

        if (comments.length > 0) {
            createData.comments = {
                create: comments.map((text: string) => ({
                    user_id: userId,
                    comment: text,
                })),
            };
        }

        if (attachments.length > 0) {
            createData.attachments = {
                create: attachments.map((url: string) => ({
                    file_url: url,
                })),
            };
        }

        const supportTicket = await prisma.support_tickets.create({
            data: createData,
            include: {
                comments: true,
                attachments: true,
            },
        });

        return supportTicket;

    }

    async updateSupportTicket(id: number, userId: number, { title, description, status, priority, type, comments = [], attachments = [] }: support_ticketsUpdateInput) {
        const existing = await prisma.support_tickets.findUnique({ where: { id } });
        if (!existing) throw new Error('Support ticket was not found');

        const data: any = {};

        if (title !== undefined) data.title = title;
        if (description !== undefined) data.description = description;
        if (status !== undefined) data.status = status;
        if (priority !== undefined) data.priority = priority;
        if (type !== undefined) data.type = type;

        const updated = await prisma.support_tickets.update({
            where: { id },
            data: {
                ...data,
                comments: {
                    create: comments.map((text: string) => ({
                        user_id: userId,
                        comment: text,
                    })),
                },
                attachments: {
                    create: attachments.map((url: string) => ({
                        file_url: url,
                    })),
                },
                updated_at: new Date(),
            },
            include: {
                _count: {
                    select: { comments: true, attachments: true },
                },
            }
        });

        return updated;
    }

    async deleteSupportTicket(id: number) {
        const existingSupportTicket = await prisma.support_tickets.findUnique({ where: { id } });

        if (!existingSupportTicket) {
            throw new Error('Support ticket was not found');
        }

        const supportTicket = await prisma.support_tickets.update({ where: { id }, data: { is_active: false, is_deleted: true } });
        return supportTicket;
    }

    async assignTicket(ticketId: number, assignedUserId: number, assignedBy: number) {
        const ticket = await prisma.support_tickets.findUnique({ where: { id: ticketId } });

        if (!ticket) throw new Error("Support ticket was not found");

        // Mark old assignments inactive
        await prisma.support_ticket_assignments.updateMany({
            where: { support_ticket_id: ticketId, is_active: true },
            data: { is_active: false }
        });

        // Create new assignment
        const assignment = await prisma.support_ticket_assignments.create({
            data: {
                support_ticket_id: ticketId,
                assigned_user_id: assignedUserId,
                assigned_by: assignedBy, // Only manual assignment
                is_auto_assigned: false,
            },
        });

        // Update ticket status
        await prisma.support_tickets.update({
            where: { id: ticketId },
            data: {
                status: 'ASSIGNED',
                updated_at: new Date(),
            },
        });

        return assignment;
    }
}
