import { Request, Response } from 'express';
import { BankService } from './bank.service';
import { CreateBankPayload, UpdateBankPayload } from './bank.types';

const bankService = new BankService();

export class BankController {
    async getCardNetworks(req: Request, res: Response): Promise<void> {
        const { is_all, page, limit } = req.query as any;
        try {
            const { data, total } = await bankService.getCardNetworks(req.query);
            const isAll = String(is_all) === 'true';
            if (isAll) {
                res.success(data, 'Card networks fetched successfully');
            } else {
                res.paginated({ data }, Number(page), Number(limit), Number(total), 'Card networks fetched successfully');
            }
        } catch (error) {
            console.log('getCardNetworks error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async getAllBanks(req: Request, res: Response): Promise<void> {
        const { is_all, page, limit } = req.query as any;
        try {
            const { banks, total } = await bankService.getAllBanks(req.query);
            const isAll = String(is_all) === 'true';
            if (isAll) {
                res.success(banks.data, 'Banks fetched successfully');
            } else {
                res.paginated(banks, Number(page), Number(limit), Number(total), 'Banks fetched successfully');
            }
        } catch (error) {
            console.log('getAllBanks error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async getBankById(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const bank = await bankService.getBankById(Number(id));
            res.success(bank, 'Bank found successfully');
        } catch (error) {
            console.log('getBankById error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async createBank(req: Request, res: Response) {
        try {
            const payload: CreateBankPayload = req.body;
            const bank = await bankService.createBank(payload);
            res.created(bank, 'Bank created successfully');
        } catch (error) {
            console.log('createBank error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async updateBank(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const payload: UpdateBankPayload = req.body;
            const bank = await bankService.updateBank(Number(id), payload);
            res.success(bank, 'Bank updated successfully');
        } catch (error) {
            console.log('updateBank error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async deleteBank(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const result = await bankService.deleteBank(Number(id));
            res.success(result, 'Bank deleted successfully');
        } catch (error) {
            console.log('deleteBank error:', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }
}
