import { Router } from 'express';
import { fareController } from './fare.controller';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';

const router = Router();
const requireOperator = [requireAuth, requireRole(['SUPER_ADMIN', 'BUS_OWNER'])];

router.get('/', fareController.getAll);
router.get('/:id', fareController.getOne);
router.post('/', requireOperator, fareController.create);
router.put('/:id', requireOperator, fareController.update);
router.delete('/:id', requireOperator, fareController.delete);

export const faresApi = router;
