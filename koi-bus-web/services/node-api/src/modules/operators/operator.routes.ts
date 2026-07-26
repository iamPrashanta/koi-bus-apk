import { Router } from 'express';
import { operatorController } from './operator.controller';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';

const router = Router();

router.post('/', requireAuth, requireRole(['SUPER_ADMIN', 'BUS_OWNER']), operatorController.create);

// Any authenticated user (passengers included) may view an operator's live
// dashboard/map — this data is consumer-facing, so it is gated behind login
// rather than scoped to the caller's own operatorId.
router.get('/:id/dashboard', requireAuth, operatorController.getDashboard);
router.get('/:id/live-map', requireAuth, operatorController.getLiveMap);

export const operatorRoutes = router;
