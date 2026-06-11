import { Router } from 'express';
import { UpdateController } from './update.controller';

const updateController = new UpdateController();
const router = Router();

router.get('/', updateController.getUpdateManifest.bind(updateController));
router.get('/download', updateController.downloadLatestMsi.bind(updateController));

export default router;
