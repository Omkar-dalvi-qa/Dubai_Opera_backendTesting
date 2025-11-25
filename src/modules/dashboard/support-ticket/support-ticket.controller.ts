import { Request, Response } from "express";
import { SupportTicketService } from "./support-ticket.service";

const supportTicketService = new SupportTicketService();

export class SupportTicketController {

    async getAllSupportTickets(req: Request, res: Response) {
        const { page = 1, limit, is_all = 'created_at:desc' } = req.query;
        try {
            const { supportTickets, total } = await supportTicketService.getAllSupportTickets(req.query);

            if (is_all) {
                res.success(supportTickets, 'Support Tickets fetched successfully');
            } else {
                res.paginated(
                    supportTickets,
                    Number(page),
                    Number(limit),
                    Number(total),
                    'Support Tickets fetched successfully',
                );
            }
        } catch (error: any) {
            console.log("getAllSupportTickets error", error);
            res.fail((error as Error).message || 'Internal server error');

        }
    }

    async getSupportTicketById(req: Request, res: Response) {
        const { id } = req.params;
        try {
            const supportTicket = await supportTicketService.getSupportTicketById(id);
            res.success(supportTicket, 'Support ticket fetched successfully');
        } catch (error: any) {
            console.log("getSupportTicketById error", error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async createSupportTicket(req: Request, res: Response) {
        const { title, description, status, priority, type } = req.body;
        try {
            const supportTicket = await supportTicketService.createSupportTicket({ title, description, status, priority, type });
            res.success(supportTicket, 'Support ticket created successfully');
        } catch (error: any) {
            console.log("createSupportTicket error", error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async updateSupportTicket(req: Request, res: Response) {
        const { id } = req.params;
        const { title, description, status, priority, type } = req.body;
        try {
            const supportTicket = await supportTicketService.updateSupportTicket(id, { title, description, status, priority, type });
            res.success(supportTicket, 'Support ticket updated successfully');
        } catch (error: any) {
            console.log("updateSupportTicket error", error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async deleteSupportTicket(req: Request, res: Response) {
        const { id } = req.params;
        try {
            const supportTicket = await supportTicketService.deleteSupportTicket(id);
            res.success(supportTicket, 'Support ticket deleted successfully');
        } catch (error: any) {
            console.log("deleteSupportTicket error", error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }
}
