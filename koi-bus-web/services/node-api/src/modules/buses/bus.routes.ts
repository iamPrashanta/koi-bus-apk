import { Router } from 'express';
import { busController } from './bus.controller';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';

const router = Router();
const requireOperator = [requireAuth, requireRole(['SUPER_ADMIN', 'BUS_OWNER'])];

router.get('/', busController.getAll);
router.get('/:id', busController.getOne);
router.post('/', requireOperator, busController.create);
router.put('/:id', requireOperator, busController.update);
router.delete('/:id', requireOperator, busController.delete);

// GPS Tracking migrated to Telemetry module

export const busesApi = router;
