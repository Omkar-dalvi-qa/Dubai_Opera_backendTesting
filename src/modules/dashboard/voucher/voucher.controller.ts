import { Request, Response } from 'express';

import { VoucherService } from './voucher.service';
import { VoucherPayload, UpdateVoucherPayload, BulkVoucherUpdatePayload } from './voucher.types';
import { AuthenticatedRequest } from '@/middleware/authmiddleware';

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
            const voucher = await voucherService.getVoucherById(Number(id));
            res.success(voucher, 'Voucher found successfully');
        } catch (error) {
            res.fail((error as Error).message || 'Internal server error');
        }
    }

    async createVoucher(req: AuthenticatedRequest, res: Response): Promise<void> {
        try {
            const payload: VoucherPayload = req.body;
            const organizationId = req.user.organization_id;
            const voucher = await voucherService.createVoucher(payload, organizationId);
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

    async validateVoucher(req: Request, res: Response): Promise<void> {
        try {
            const result = await voucherService.validateVoucher(req.body);
            res.success(result, "Voucher validated successfully");
        } catch (error: any) {
            res.fail(error.message || "Voucher validation failed");
        }
    }

    async redeemVoucher(req: Request, res: Response): Promise<void> {
        try {
            const result = await voucherService.redeemVoucher(req.body);
            res.success(result, "Voucher redeemed successfully");
        } catch (error: any) {
            res.fail(error.message || "Voucher redemption failed");
        }
    }

    // async reverseVoucher(req: Request, res: Response): Promise<void> {
    //     try {
    //         const result = await voucherService.reverseVoucher(req.body);
    //         res.success(result, "Voucher redemption reversed");
    //     } catch (error: any) {
    //         res.fail(error.message || "Voucher reversal failed");
    //     }
    // }

    async createBulkVouchers(req: Request, res: Response): Promise<void> {
        try {
            const result = await voucherService.createBulkVouchers(req.body);
            res.created(result, "Bulk vouchers created successfully");
        } catch (error: any) {
            res.fail(error.message);
        }
    }

    async getBulkVouchers(_req: Request, res: Response): Promise<void> {
        try {
            const result = await voucherService.getBulkVouchers();
            res.success(result, "Bulk vouchers fetched successfully");
        } catch (error: any) {
            res.fail(error.message);
        }
    }

    async getBulkVouchersByGroup(req: Request, res: Response): Promise<void> {
        try {
            const { bulkId } = req.params as { bulkId: string };
            const result = await voucherService.getBulkVouchersByGroup(bulkId);
            res.success(result, "Bulk vouchers fetched successfully");
        } catch (error: any) {
            res.fail(error.message);
        }
    }

    async updateBulkVouchersByGroup(req: Request, res: Response) {
        try {
            const { bulkId } = req.params as { bulkId: string };
            const payload: BulkVoucherUpdatePayload = req.body;

            const result = await voucherService.updateBulkVouchersByGroup(bulkId, payload);
            res.success(result, "Bulk vouchers updated successfully");
        } catch (error: any) {
            res.fail(error.message);
        }
    }

    async deleteBulkVouchersByGroup(req: Request, res: Response): Promise<void> {
        try {
            const { bulkId } = req.params as { bulkId: string };
            const result = await voucherService.deleteBulkVouchersByGroup(bulkId);
            res.success(result, "Bulk group deleted successfully");
        } catch (error: any) {
            res.fail(error.message);
        }
    }
}
