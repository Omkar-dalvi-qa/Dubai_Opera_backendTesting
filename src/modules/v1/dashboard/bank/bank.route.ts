import { Router } from 'express';
import { BankController } from './bank.controller';
import { validateRequest } from '@/middleware/validateRequest';
import { verifyUserToken } from '@/middleware/authmiddleware';
import {
    getAllBanksQuerySchema,
    getCardNetworksQuerySchema,
    bankIdParamsSchema,
    createBankBodySchema,
    updateBankBodySchema,
} from './bank.validator';

const router = Router();
const bankController = new BankController();

router.get(
    '/',
    verifyUserToken,
    validateRequest({ query: getAllBanksQuerySchema }),
    bankController.getAllBanks,
);

router.get(
    '/card-networks',
    verifyUserToken,
    validateRequest({ query: getCardNetworksQuerySchema }),
    bankController.getCardNetworks,
);

router.get(
    '/:id',
    verifyUserToken,
    validateRequest({ params: bankIdParamsSchema }),
    bankController.getBankById,
);

router.post(
    '/',
    verifyUserToken,
    validateRequest({ body: createBankBodySchema }),
    bankController.createBank,
);

router.put(
    '/:id',
    verifyUserToken,
    validateRequest({ params: bankIdParamsSchema, body: updateBankBodySchema }),
    bankController.updateBank,
);

router.delete(
    '/:id',
    verifyUserToken,
    validateRequest({ params: bankIdParamsSchema }),
    bankController.deleteBank,
);

export default router;
