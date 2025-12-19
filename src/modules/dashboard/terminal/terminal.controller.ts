import { Request, Response } from 'express';
import { TerminalService } from './terminal.service';
import { CreateTerminalPayload, UpdateTerminalPayload } from './terminal.types';

const terminalService = new TerminalService();

export class TerminalController {
    async getAllTerminals(req: Request, res: Response): Promise<void> {
        const { is_all, page, limit } = req.query;
        try {
            const { terminals, total } = await terminalService.getAllTerminals(req.query);

            const isAll = String(is_all) === 'true';
            if (isAll) {
                res.success(
                    terminals.data,
                    'Terminals fetched successfully'
                );
            } else {
                res.paginated(
                    terminals,
                    Number(page),
                    Number(limit),
                    Number(total),
                    'Terminals fetched successfully',
                );
            }
        } catch (error) {
            console.log('getAllTerminals error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async getTerminalById(req: Request, res: Response) {
        const { id } = req.params;
        try {
            const terminal = await terminalService.getTerminalById(Number(id));
            res.success(terminal, 'Terminal found successfully');
        } catch (error) {
            console.log('getTerminalById error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async createTerminal(req: Request, res: Response) {
        try {
            const terminalData: CreateTerminalPayload = req.body;
            const terminal = await terminalService.createTerminal(terminalData);
            res.created(terminal, 'Terminal created successfully');
        } catch (error) {
            console.log('createTerminal error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async updateTerminal(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const terminalData: UpdateTerminalPayload = req.body;
            const terminal = await terminalService.updateTerminal(Number(id), terminalData);
            res.success(terminal, 'Terminal updated successfully');
        } catch (error) {
            console.log('updateTerminal error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async deleteTerminal(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const terminal = await terminalService.deleteTerminal(Number(id));
            res.success(terminal, 'Terminal deleted successfully');
        } catch (error) {
            console.log('deleteTerminal error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async receiveHeartbeat(req: Request, res: Response) {
        try {
            const { terminal_id, status, ip_address, metadata } = req.body;
            const result = await terminalService.processHeartbeat(
                Number(terminal_id),
                status,
                ip_address,
                metadata
            );
            res.success(result, 'Heartbeat processed successfully');
        } catch (error) {
            console.log('receiveHeartbeat error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async checkOfflineTerminals(_req: Request, res: Response) {
        try {
            const result = await terminalService.checkOfflineTerminals();
            res.success(result, 'Offline terminals checked successfully');
        } catch (error) {
            console.log('checkOfflineTerminals error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }
}
