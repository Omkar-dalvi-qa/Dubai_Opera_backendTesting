import { Request, Response } from 'express';

import { VoucherService } from './voucher.service';
import { VoucherPayload, UpdateVoucherPayload } from './voucher.types';

const voucherService = new VoucherService();

export class VoucherController {
    async getAllVouchers(req: Request, res: Response): Promise<void> {
        try {
            const {
                page = 1,
                limit,
                search,
                is_all,
                sort = 'created_at:desc',
                is_limited,
            } = req.query;

            const { vouchers, total } = await voucherService.getAllVouchers({
                page: Number(page),
                limit: Number(limit),
                search: String(search),
                is_all: Boolean(is_all),
                sort: String(sort),
                is_limited: Boolean(is_limited),
            });

            if (is_all) {
                res.success(
                    vouchers.data,
                    'Vouchers fetched successfully'
                )
            } else {
                res.paginated(
                    vouchers,
                    Number(page),
                    Number(limit),
                    Number(total),
                    'Vouchers fetched successfully',
                );
            }
        } catch (error) {
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async getVoucherById(req: Request, res: Response): Promise<void> {
        try {
            const { id } = req.params;
            const voucher = await voucherService.getVoucherById(id === 'new' ? 'new' : Number(id));
            res.success(voucher, 'Voucher found successfully');
        } catch (error) {
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async createVoucher(req: Request, res: Response): Promise<void> {
        try {
            const payload: VoucherPayload = req.body;
            const voucher = await voucherService.createVoucher(payload);
            res.created(voucher, 'Voucher created successfully');
        } catch (error) {
            console.log('error ===>', error);
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async updateVoucher(req: Request, res: Response): Promise<void> {
        try {
            const { id } = req.params;
            const payload: UpdateVoucherPayload = req.body;
            const voucher = await voucherService.updateVoucher(Number(id), payload);
            res.success(voucher, 'Voucher updated successfully');
        } catch (error) {
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async deleteVoucher(req: Request, res: Response): Promise<void> {
        try {
            const { id } = req.params;
            const voucher = await voucherService.deleteVoucher(Number(id));
            res.success(voucher, 'Voucher deleted successfully');
        } catch (error) {
            res.fail((error as Error).message || 'Internal server error');
        }
    }
}
