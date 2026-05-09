import { Router } from 'express';
import { ContentController } from './content.controller';

const contentController = new ContentController();
const router = Router();

router.get('/health', contentController.getHealth.bind(contentController));

export default router;
