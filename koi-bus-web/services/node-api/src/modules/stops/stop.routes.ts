import { Router } from 'express';
import { stopController } from './stop.controller';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';

const router = Router();
const requireOperator = [requireAuth, requireRole(['SUPER_ADMIN', 'BUS_OWNER'])];

router.get('/', stopController.getAll);
router.get('/:id', stopController.getOne);
router.post('/', requireOperator, stopController.create);
router.put('/:id', requireOperator, stopController.update);
router.delete('/:id', requireOperator, stopController.delete);

export const stopsApi = router;
