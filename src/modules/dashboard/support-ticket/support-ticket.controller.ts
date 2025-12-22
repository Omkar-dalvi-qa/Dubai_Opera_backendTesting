import { Request, Response } from "express";
import { SupportTicketService } from "./support-ticket.service";
import { UploadService } from "../upload/upload.service";
import { AuthenticatedRequest } from "@/middleware/authmiddleware";

const supportTicketService = new SupportTicketService();
const uploadService = new UploadService();

export class SupportTicketController {

    async getAllSupportTickets(req: Request, res: Response) {
        const { page = 1, limit, is_all } = req.query;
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
            const supportTicket = await supportTicketService.getSupportTicketById(Number(id));
            res.success(supportTicket, 'Support ticket fetched successfully');
        } catch (error: any) {
            console.log("getSupportTicketById error", error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async createSupportTicket(req: AuthenticatedRequest, res: Response) {
        try {
            const { title, description, status, priority, type } = req.body;

            const comments = req.body.comments
                ? Array.isArray(req.body.comments)
                    ? req.body.comments
                    : [req.body.comments]
                : [];

            const files = Array.isArray(req.files) ? req.files : req.files ? [req.files] : [];

            const uploadedFiles = await Promise.all(
                files.map((file: any) => uploadService.processUploadedFile(file))
            );

            const fileUrls = uploadedFiles
                .map(f => f?.url)
                .filter((url): url is string => Boolean(url));

            const supportTicket = await supportTicketService.createSupportTicket({
                userId: req.user.id,
                title,
                description,
                priority,
                status,
                type,
                comments,
                attachments: fileUrls,
            });


            res.created(supportTicket, 'Support ticket created successfully');
        } catch (error: any) {
            console.log("createSupportTicket error", error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async updateSupportTicket(req: AuthenticatedRequest, res: Response) {
        try {
            const { id } = req.params;

            if (!id) {
                res.fail("Ticket ID is required", 400);
                return;
            }

            const { title, description, status, priority, type } = req.body;

            const comments = req.body.comments
                ? Array.isArray(req.body.comments)
                    ? req.body.comments
                    : [req.body.comments]
                : [];

            const files = Array.isArray(req.files)
                ? req.files
                : req.files
                    ? [req.files]
                    : [];

            const uploadedFiles = await Promise.all(
                files.map((file: any) => uploadService.processUploadedFile(file))
            );

            const fileUrls = uploadedFiles
                .map(f => f?.url)
                .filter((url): url is string => Boolean(url));

            const supportTicket = await supportTicketService.updateSupportTicket(
                Number(id),
                req.user.id,
                {
                    title,
                    description,
                    status,
                    priority,
                    type,
                    comments,
                    attachments: fileUrls
                }
            );

            res.success(supportTicket, 'Support ticket updated successfully');

        } catch (error: any) {
            console.log("updateSupportTicket error", error);
            res.fail(error.message || 'Internal server error');
        }
    }

    async deleteSupportTicket(req: Request, res: Response) {
        const { id } = req.params;
        try {
            const supportTicket = await supportTicketService.deleteSupportTicket(Number(id));
            res.success(supportTicket, 'Support ticket deleted successfully');
        } catch (error: any) {
            console.log("deleteSupportTicket error", error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async assignTicket(req: AuthenticatedRequest, res: Response) {
        try {
            const { id } = req.params;
            const { assigned_user_id } = req.body;

            const assignment = await supportTicketService.assignTicket(
                Number(id),
                Number(assigned_user_id),
                req.user.id,
            );

            res.success(assignment, "Ticket assigned successfully");
        } catch (error: any) {
            console.log("assignTicket error", error);
            res.fail(error.message || "Failed to assign ticket");
        }
    }
}
