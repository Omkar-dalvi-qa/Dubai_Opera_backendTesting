import { Router } from 'express';

import { VoucherController } from './voucher.controller';
import {
    createVoucherBodySchema,
    getAllVouchersQuerySchema,
    voucherIdParamsSchema,
    updateVoucherBodySchema,
    updateBulkVoucherSchema,
    redeemVoucherSchema,
    createBulkVoucherSchema,
    validateVoucherSchema,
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

router.post(
    '/validate',
    verifyUserToken,
    validateRequest({ body: validateVoucherSchema }),
    voucherController.validateVoucher,
);

router.post(
    '/redeem',
    verifyUserToken,
    validateRequest({ body: redeemVoucherSchema }),
    voucherController.redeemVoucher,
);

router.post(
    '/bulk',
    verifyUserToken,
    validateRequest({ body: createBulkVoucherSchema }),
    voucherController.createBulkVouchers,
);

router.get(
    '/bulk',
    verifyUserToken,
    voucherController.getBulkVouchers,
);

router.get(
    '/bulk/:bulkId',
    verifyUserToken,
    validateRequest({ params: voucherIdParamsSchema }),
    voucherController.getBulkVouchersByGroup,
);

router.put(
    '/bulk/:bulkId',
    verifyUserToken,
    validateRequest({ params: voucherIdParamsSchema, body: updateBulkVoucherSchema }),
    voucherController.updateBulkVouchersByGroup,
);

router.delete(
    '/bulk/:bulkId',
    verifyUserToken,
    validateRequest({ params: voucherIdParamsSchema }),
    voucherController.deleteBulkVouchersByGroup,
);

export default router;
