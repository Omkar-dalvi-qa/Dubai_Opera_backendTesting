import { Router } from 'express';

import { TypeMappingController } from './type-mappings.controller';
import { verifyUserToken } from '@/middleware/authmiddleware';

const typeMappingController = new TypeMappingController();

const router = Router();

router.get('/', verifyUserToken, typeMappingController.getAllTypeMappings);

router.put('/:id', verifyUserToken, typeMappingController.updateTypeMapping);

export default router;
