import { Router, Response } from 'express';
import { AuthRequest, requireAuth, requireRole } from '../../middleware/auth.middleware';
import { prisma } from '../../config/prisma';
import { findAssignmentConflict } from './trip.conflict';

/**
 * A driver being reassigned onto a trip must belong to the same operator
 * that owns the trip's route — otherwise an operator could pull another
 * operator's driver onto their own dispatch by guessing a driverId.
 */
async function driverBelongsToRouteOperator(driverId: number, routeId: number): Promise<boolean> {
  const [driver, route] = await Promise.all([
    prisma.driver.findUnique({ where: { id: driverId }, include: { user: true } }),
    prisma.route.findUnique({ where: { id: routeId } }),
  ]);
  if (!driver || !route) return false;
  return driver.user.operatorId === route.operatorId;
}

export const tripAssignmentRoutes = Router({ mergeParams: true });

// Dispatch-only operations. Applied per-route (not via a blanket .use()) —
// this sub-router is mounted at '/:id' alongside sibling paths like
// /:id/start, and any request that doesn't match a route defined here still
// passes through this router on its way to those siblings. A router-level
// .use() would run for those pass-through requests too and wrongly block
// drivers from /:id/start; per-route guards only fire for the exact
// assign-driver/bus/device paths they're attached to.
const requireOperator = [requireAuth, requireRole(['SUPER_ADMIN', 'BUS_OWNER'])];

// POST /api/trips/:id/assign-driver
tripAssignmentRoutes.post('/assign-driver', requireOperator, async (req: AuthRequest, res: Response) => {
  const tripId = parseInt(req.params.id as string);
  const { driverId } = req.body;
  
  if (isNaN(tripId) || !driverId) {
    return res.status(400).json({ error: 'Invalid tripId or driverId' });
  }

  try {
    const trip = await prisma.trip.findUnique({ where: { id: tripId } });
    if (!trip) return res.status(404).json({ error: 'Trip not found' });

    if (req.user?.role !== 'SUPER_ADMIN' && !(await driverBelongsToRouteOperator(driverId, trip.routeId))) {
      return res.status(403).json({ success: false, error: 'This driver does not belong to your operator.' });
    }

    const existing = await prisma.tripAssignment.findFirst({ where: { tripId, isActive: true } });

    if (existing?.busId) {
      const conflict = await findAssignmentConflict(driverId, existing.busId, trip.startTime, tripId);
      if (conflict) {
        return res.status(409).json({ success: false, error: conflict });
      }
    }

    if (existing) {
      await prisma.tripAssignment.update({
        where: { id: existing.id },
        data: { isActive: false, unassignedAt: new Date() }
      });
    }

    const assignment = await prisma.tripAssignment.create({
      data: {
        tripId,
        driverId,
        busId: existing?.busId,
        deviceId: existing?.deviceId,
        isActive: true,
        assignedAt: new Date(),
        assignedBy: req.user?.userId || null
      }
    });

    res.json({ success: true, data: assignment });
  } catch (error) {
    console.error('Assign driver error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/trips/:id/assign-bus
tripAssignmentRoutes.post('/assign-bus', requireOperator, async (req: AuthRequest, res: Response) => {
  const tripId = parseInt(req.params.id as string);
  const { busId } = req.body;
  
  if (isNaN(tripId) || !busId) {
    return res.status(400).json({ error: 'Invalid tripId or busId' });
  }

  try {
    const existing = await prisma.tripAssignment.findFirst({ where: { tripId, isActive: true } });

    if (existing) {
      await prisma.tripAssignment.update({
        where: { id: existing.id },
        data: { isActive: false, unassignedAt: new Date() }
      });
    }

    const assignment = await prisma.tripAssignment.create({
      data: {
        tripId,
        driverId: existing?.driverId,
        busId,
        deviceId: existing?.deviceId,
        isActive: true,
        assignedAt: new Date(),
        assignedBy: req.user?.userId || null
      }
    });

    res.json({ success: true, data: assignment });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/trips/:id/assign-device
tripAssignmentRoutes.post('/assign-device', requireOperator, async (req: AuthRequest, res: Response) => {
  const tripId = parseInt(req.params.id as string);
  const { deviceId } = req.body;
  
  if (isNaN(tripId) || !deviceId) {
    return res.status(400).json({ error: 'Invalid tripId or deviceId' });
  }

  try {
    const existing = await prisma.tripAssignment.findFirst({ where: { tripId, isActive: true } });

    if (existing) {
      await prisma.tripAssignment.update({
        where: { id: existing.id },
        data: { isActive: false, unassignedAt: new Date() }
      });
    }

    const assignment = await prisma.tripAssignment.create({
      data: {
        tripId,
        driverId: existing?.driverId,
        busId: existing?.busId,
        deviceId,
        isActive: true,
        assignedAt: new Date(),
        assignedBy: req.user?.userId || null
      }
    });

    res.json({ success: true, data: assignment });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/trips/:id/assign-driver
tripAssignmentRoutes.delete('/assign-driver', requireOperator, async (req: AuthRequest, res: Response) => {
  const tripId = parseInt(req.params.id as string);
  
  try {
    await prisma.tripAssignment.updateMany({
      where: { tripId, isActive: true },
      data: { driverId: null }
    });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/trips/:id/assign-bus
tripAssignmentRoutes.delete('/assign-bus', requireOperator, async (req: AuthRequest, res: Response) => {
  const tripId = parseInt(req.params.id as string);
  
  try {
    await prisma.tripAssignment.updateMany({
      where: { tripId, isActive: true },
      data: { busId: null }
    });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/trips/:id/assign-device
tripAssignmentRoutes.delete('/assign-device', requireOperator, async (req: AuthRequest, res: Response) => {
  const tripId = parseInt(req.params.id as string);
  
  try {
    await prisma.tripAssignment.updateMany({
      where: { tripId, isActive: true },
      data: { deviceId: null }
    });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/trips/:id/assignment
tripAssignmentRoutes.get('/assignment', requireOperator, async (req: AuthRequest, res: Response) => {
  const tripId = parseInt(req.params.id as string);
  
  try {
    const assignment = await prisma.tripAssignment.findFirst({
      where: { tripId, isActive: true },
      include: {
        driver: { select: { id: true, licenseNo: true, user: { select: { phone: true } } } },
        bus: { select: { id: true, registrationNumber: true } },
        device: { select: { id: true, serialNumber: true } }
      }
    });

    res.json({ success: true, data: assignment });
  } catch (error) {
    res.status(500).json({ error: 'Internal server error' });
  }
});
