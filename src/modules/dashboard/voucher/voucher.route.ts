import { Router } from 'express';

import { VoucherController } from './voucher.controller';
import {
    createVoucherBodySchema,
    getAllVouchersQuerySchema,
    voucherIdParamsSchema,
    updateVoucherBodySchema,
} from './voucher.validator';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';

const voucherController = new VoucherController();

const router = Router();

router.get(
    '/',
    verifyUserToken,
    validateRequest({
        query: getAllVouchersQuerySchema,
    }),
    voucherController.getAllVouchers,
);

router.get(
    '/:id',
    verifyUserToken,
    validateRequest({
        params: voucherIdParamsSchema,
    }),
    voucherController.getVoucherById,
);

router.post(
    '/',
    verifyUserToken,
    validateRequest({
        body: createVoucherBodySchema,
    }),
    voucherController.createVoucher,
);

router.put(
    '/:id',
    verifyUserToken,
    validateRequest({
        params: voucherIdParamsSchema,
        body: updateVoucherBodySchema,
    }),
    voucherController.updateVoucher,
);

router.delete(
    '/:id',
    verifyUserToken,
    validateRequest({
        params: voucherIdParamsSchema,
    }),
    voucherController.deleteVoucher,
);

export default router;
