import { Router, Response, NextFunction } from 'express';
import { tripController } from './trip.controller';
import { tripAssignmentRoutes } from './trip-assignment.routes';
import { requireAuth, requireRole, AuthRequest } from '../../middleware/auth.middleware';
import { prisma } from '../../config/prisma';
import { findAssignmentConflict } from './trip.conflict';
import { verifyOperatorOwnership } from './trip.ownership';

const router = Router();
const requireOperator = [requireAuth, requireRole(['SUPER_ADMIN', 'BUS_OWNER'])];

// Drivers may only start/pause/resume/end a trip they are actively assigned to.
// SUPER_ADMIN/BUS_OWNER can override (dispatcher control).
const requireOwnAssignmentOrOperator = async (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.user?.role === 'SUPER_ADMIN' || req.user?.role === 'BUS_OWNER') {
    return next();
  }

  try {
    const tripId = parseInt(req.params.id as string);
    const driver = await prisma.driver.findUnique({ where: { userId: req.user!.userId } });
    if (!driver) {
      return res.status(403).json({ success: false, error: 'Forbidden: no driver profile for this account' });
    }

    const activeAssignment = await prisma.tripAssignment.findFirst({
      where: { tripId, driverId: driver.id, isActive: true },
    });

    if (!activeAssignment) {
      return res.status(403).json({ success: false, error: 'Forbidden: you are not assigned to this trip' });
    }

    next();
  } catch (error) {
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
};

// Reads: any authenticated user (passenger live map, driver, operator dashboards all rely on these)
router.get('/', requireAuth, tripController.getAll);
router.get('/active', requireAuth, tripController.getActive);
router.get('/buses/active', requireAuth, tripController.getActiveBuses);
router.get('/:id/details', requireAuth, tripController.getDetails);

/**
 * POST /api/trips/dispatch
 * The missing "one click" dispatch action: creates a Trip on the given
 * route, assigns the bus + driver, and immediately starts it (ONGOING +
 * ActiveTripSession + socket broadcast) — the same end state as manually
 * chaining create -> assign-bus -> assign-driver -> start, which previously
 * had no UI path at all.
 * Registered here (above the generic '/:id' matchers) so 'dispatch' is
 * never mistaken for a trip id.
 */
router.post('/dispatch', requireOperator, async (req: AuthRequest, res: Response) => {
  const { routeId, busId, driverId, busType, startTime } = req.body;

  if (!routeId || !busId || !driverId || !busType) {
    return res.status(400).json({ success: false, error: 'routeId, busId, driverId, and busType are required' });
  }

  const candidateStart = startTime ? new Date(startTime) : new Date();

  try {
    if (req.user!.role !== 'SUPER_ADMIN') {
      const requester = await prisma.user.findUnique({ where: { id: req.user!.userId } });
      const ownershipError = await verifyOperatorOwnership(requester?.operatorId ?? null, routeId, busId, driverId);
      if (ownershipError) {
        return res.status(403).json({ success: false, error: ownershipError });
      }
    }

    const conflict = await findAssignmentConflict(driverId, busId, candidateStart);
    if (conflict) {
      return res.status(409).json({ success: false, error: conflict });
    }

    const { trip, assignment } = await prisma.$transaction(async (tx) => {
      const trip = await tx.trip.create({
        data: {
          routeId,
          startTime: candidateStart,
          busType,
          status: 'ONGOING',
        },
      });

      const assignment = await tx.tripAssignment.create({
        data: {
          tripId: trip.id,
          busId,
          driverId,
          isActive: true,
          assignedAt: new Date(),
          assignedBy: req.user!.userId,
        },
      });

      return { trip, assignment };
    });

    const session = await prisma.activeTripSession.create({
      data: { tripId: trip.id, status: 'ONGOING' },
    });

    const io = req.app.get('io');
    if (io) {
      io.emit('trip:started', {
        version: 1,
        tripId: trip.id,
        timestamp: new Date().toISOString(),
        sessionUuid: session.sessionUuid,
      });
    }

    res.status(201).json({ success: true, data: { trip, assignment, session } });
  } catch (error: any) {
    if (error.code === 'P2025' || error.code === 'P2003') {
      return res.status(400).json({ success: false, error: 'routeId, busId, or driverId does not exist' });
    }
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

/**
 * POST /api/trips/schedule
 * Shift allocation: assigns a driver + bus to a route for a future date/time
 * without starting the trip immediately (stays SCHEDULED — no
 * ActiveTripSession, no socket broadcast). The driver sees it as their
 * upcoming shift and starts it themselves (or the operator can via
 * /dispatch-style override) when the shift actually begins. This is what
 * was missing: /dispatch only ever supported "start right now".
 */
router.post('/schedule', requireOperator, async (req: AuthRequest, res: Response) => {
  const { routeId, busId, driverId, busType, startTime } = req.body;

  if (!routeId || !busId || !driverId || !busType || !startTime) {
    return res.status(400).json({ success: false, error: 'routeId, busId, driverId, busType, and startTime are required' });
  }

  const parsedStart = new Date(startTime);
  if (isNaN(parsedStart.getTime())) {
    return res.status(400).json({ success: false, error: 'startTime must be a valid date' });
  }

  try {
    if (req.user!.role !== 'SUPER_ADMIN') {
      const requester = await prisma.user.findUnique({ where: { id: req.user!.userId } });
      const ownershipError = await verifyOperatorOwnership(requester?.operatorId ?? null, routeId, busId, driverId);
      if (ownershipError) {
        return res.status(403).json({ success: false, error: ownershipError });
      }
    }

    const conflict = await findAssignmentConflict(driverId, busId, parsedStart);
    if (conflict) {
      return res.status(409).json({ success: false, error: conflict });
    }

    const { trip, assignment } = await prisma.$transaction(async (tx) => {
      const trip = await tx.trip.create({
        data: { routeId, startTime: parsedStart, busType, status: 'SCHEDULED' },
      });

      const assignment = await tx.tripAssignment.create({
        data: {
          tripId: trip.id,
          busId,
          driverId,
          isActive: true,
          assignedAt: new Date(),
          assignedBy: req.user!.userId,
        },
      });

      return { trip, assignment };
    });

    res.status(201).json({ success: true, data: { trip, assignment } });
  } catch (error: any) {
    if (error.code === 'P2025' || error.code === 'P2003') {
      return res.status(400).json({ success: false, error: 'routeId, busId, or driverId does not exist' });
    }
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

/**
 * PUT /api/trips/:id/reschedule
 * Change the date/time of an already-allocated (SCHEDULED, not yet started)
 * shift — re-runs the same conflict check used for new shifts, excluding
 * the trip's own existing assignment from that check.
 */
router.put('/:id/reschedule', requireOperator, async (req: AuthRequest, res: Response) => {
  const tripId = parseInt(req.params.id as string);
  const { startTime } = req.body;

  if (!startTime) {
    return res.status(400).json({ success: false, error: 'startTime is required' });
  }
  const parsedStart = new Date(startTime);
  if (isNaN(parsedStart.getTime())) {
    return res.status(400).json({ success: false, error: 'startTime must be a valid date' });
  }

  try {
    const trip = await prisma.trip.findUnique({ where: { id: tripId } });
    if (!trip) return res.status(404).json({ success: false, error: 'Trip not found' });
    if (trip.status !== 'SCHEDULED') {
      return res.status(400).json({ success: false, error: 'Only a shift that has not started yet can be rescheduled' });
    }

    const assignment = await prisma.tripAssignment.findFirst({ where: { tripId, isActive: true } });
    if (!assignment) {
      return res.status(404).json({ success: false, error: 'This trip has no active driver/bus assignment' });
    }

    const conflict = await findAssignmentConflict(assignment.driverId!, assignment.busId!, parsedStart, tripId);
    if (conflict) {
      return res.status(409).json({ success: false, error: conflict });
    }

    const updated = await prisma.trip.update({ where: { id: tripId }, data: { startTime: parsedStart } });
    res.json({ success: true, data: updated });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

router.use('/:id', tripAssignmentRoutes);

router.get('/:id', requireAuth, tripController.getOne);
router.post('/', requireOperator, tripController.create);
router.put('/:id', requireOperator, tripController.update);
router.delete('/:id', requireOperator, tripController.delete);

// Trip Operations — driver-owned, with operator override
router.post('/:id/start', requireAuth, requireRole(['DRIVER', 'BUS_OWNER']), requireOwnAssignmentOrOperator, tripController.start);
router.post('/:id/pause', requireAuth, requireRole(['DRIVER', 'BUS_OWNER']), requireOwnAssignmentOrOperator, tripController.pause);
router.post('/:id/resume', requireAuth, requireRole(['DRIVER', 'BUS_OWNER']), requireOwnAssignmentOrOperator, tripController.resume);
router.post('/:id/end', requireAuth, requireRole(['DRIVER', 'BUS_OWNER']), requireOwnAssignmentOrOperator, tripController.end);

// Trip Telemetry
router.get('/:id/live', requireAuth, tripController.live);
router.get('/:id/replay', requireAuth, tripController.replay);

export const tripsApi = router;
