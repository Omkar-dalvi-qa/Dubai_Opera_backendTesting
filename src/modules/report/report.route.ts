import { Router } from 'express';

import { ReportController } from './report.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const r = new ReportController();

const router = Router();

router.get('/getAllPOSAndBusinessUnits', verifyUserToken, r.getAllPOSAndBusinessUnits);

router.get('/getSalesSummary', verifyUserToken, r.getSalesSummary);

router.get('/getTransactionReport', verifyUserToken, r.getTransactionReport);

export default router;