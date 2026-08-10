import { Router } from 'express';
import bcrypt from 'bcrypt';
import { prisma } from '../../config/prisma';
import { requireAuth, requireRole, AuthRequest } from '../../middleware/auth.middleware';

const router = Router();

/**
 * POST /api/driver
 * The missing piece: signing up as DRIVER only ever created a User row,
 * never a Driver profile — so an operator had no roster to dispatch
 * against and no way to add crew at all. This creates both the User
 * (role=DRIVER, linked to the calling operator) and its Driver profile in
 * one step, the way an operator actually onboards a driver.
 */
router.post('/', requireAuth, requireRole(['SUPER_ADMIN', 'BUS_OWNER']), async (req: AuthRequest, res) => {
  const { firstName, lastName, phone, password, licenseNo } = req.body;

  if (!firstName || !phone || !password) {
    return res.status(400).json({ success: false, error: 'firstName, phone, and password are required' });
  }

  try {
    const requester = await prisma.user.findUnique({ where: { id: req.user!.userId } });
    const existing = await prisma.user.findUnique({ where: { phone } });
    if (existing) {
      return res.status(409).json({ success: false, error: 'Phone number already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: {
        firstName,
        lastName,
        phone,
        passwordHash,
        role: 'DRIVER',
        operatorId: requester?.operatorId ?? null,
        profile: { create: {} },
      },
    });

    const driver = await prisma.driver.create({
      data: { userId: user.id, licenseNo: licenseNo || null },
    });

    res.status(201).json({
      success: true,
      data: { id: driver.id, name: `${firstName} ${lastName || ''}`.trim(), phone, licenseNo: driver.licenseNo },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

/**
 * GET /api/driver/assignment
 * Returns the active trip assignment for the authenticated driver.
 * Chain: User → Driver → TripAssignment → Trip → Route → Bus → Device
 */
router.get('/assignment', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userId = req.user!.userId;

    // Resolve the Driver record from the authenticated user
    const driver = await prisma.driver.findUnique({
      where: { userId },
      include: { user: true },
    });

    if (!driver) {
      return res.status(404).json({
        success: false,
        error: 'No driver profile found for this account. Contact your operator.',
      });
    }

    // Find the active assignment for this driver
    const assignment = await prisma.tripAssignment.findFirst({
      where: {
        driverId: driver.id,
        isActive: true,
      },
      include: {
        trip: {
          include: { route: true },
        },
        bus: true,
        device: true,
        driver: {
          include: { user: true },
        },
      },
      orderBy: { id: 'desc' },
    });

    if (!assignment) {
      return res.json({ success: true, data: null });
    }

    const { trip, bus, device } = assignment;

    return res.json({
      success: true,
      data: {
        tripId: trip.id,
        routeName: trip.route?.name || 'Unknown Route',
        routeCode: trip.route?.code || '',
        busNumber: bus?.registrationNumber || bus?.id?.toString() || 'Unknown',
        deviceId: device?.serialNumber || device?.id?.toString() || 'N/A',
        driverName: `${driver.user.firstName || ''} ${driver.user.lastName || ''}`.trim() || 'Driver',
        shiftStart: trip.startTime?.toISOString() || new Date().toISOString(),
        status: trip.status,
      },
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/driver/roster
 * Operator-facing driver list — real schema fields only (no fatigue score,
 * rating, or avatar: those don't exist anywhere in the data model).
 * Each driver's on-duty status is derived from whether they hold an active
 * TripAssignment right now.
 */
router.get('/roster', requireAuth, requireRole(['SUPER_ADMIN', 'BUS_OWNER']), async (req: AuthRequest, res) => {
  try {
    const requester = await prisma.user.findUnique({ where: { id: req.user!.userId } });

    const drivers = await prisma.driver.findMany({
      where: requester?.operatorId ? { user: { operatorId: requester.operatorId } } : undefined,
      include: {
        user: { select: { firstName: true, lastName: true, phone: true } },
        // A driver can hold at most one ONGOING assignment (on duty now) and
        // separately have future SCHEDULED shifts queued up — fetch all
        // active assignments (not just the most recent) so both are visible.
        assignments: {
          where: { isActive: true },
          orderBy: { id: 'asc' },
          include: {
            trip: { include: { route: { select: { name: true, code: true } } } },
            bus: { select: { registrationNumber: true } },
          },
        },
      },
      orderBy: { id: 'asc' },
    });

    const data = drivers.map((d) => {
      const ongoing = d.assignments.find((a) => a.trip.status === 'ONGOING');
      const upcoming = d.assignments
        .filter((a) => a.trip.status === 'SCHEDULED')
        .sort((a, b) => a.trip.startTime.getTime() - b.trip.startTime.getTime())[0];

      const toTripInfo = (a: typeof ongoing) =>
        a && {
          tripId: a.tripId,
          routeName: a.trip.route?.name || null,
          routeCode: a.trip.route?.code || null,
          busNumber: a.bus?.registrationNumber || null,
          tripStatus: a.trip.status,
          startTime: a.trip.startTime,
        };

      return {
        id: d.id,
        name: `${d.user.firstName || ''} ${d.user.lastName || ''}`.trim() || 'Unnamed Driver',
        phone: d.user.phone,
        licenseNo: d.licenseNo,
        joinedAt: d.joinedAt,
        onDuty: !!ongoing,
        currentTrip: toTripInfo(ongoing) || null,
        upcomingShift: toTripInfo(upcoming) || null,
      };
    });

    res.json({ success: true, data });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/driver/:driverId/notify
 * Sends a short in-app message to a driver — shows up on their driver
 * dashboard next time they load it. No SMS/push integration exists in this
 * project, so this is intentionally a simple in-app notice, not a text
 * message to their phone.
 */
router.post('/:driverId/notify', requireAuth, requireRole(['SUPER_ADMIN', 'BUS_OWNER']), async (req: AuthRequest, res) => {
  const driverId = parseInt(req.params.driverId as string);
  const { message } = req.body;

  if (!message || !message.trim()) {
    return res.status(400).json({ success: false, error: 'message is required' });
  }
  if (message.length > 500) {
    return res.status(400).json({ success: false, error: 'message must be 500 characters or fewer' });
  }

  try {
    const driver = await prisma.driver.findUnique({ where: { id: driverId } });
    if (!driver) return res.status(404).json({ success: false, error: 'Driver not found' });

    const notification = await prisma.driverNotification.create({
      data: { driverId, message: message.trim(), sentBy: req.user!.userId },
    });

    res.status(201).json({ success: true, data: notification });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

/**
 * GET /api/driver/notifications
 * The authenticated driver's own recent messages, newest first.
 */
router.get('/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const driver = await prisma.driver.findUnique({ where: { userId: req.user!.userId } });
    if (!driver) {
      return res.json({ success: true, data: [] });
    }

    const notifications = await prisma.driverNotification.findMany({
      where: { driverId: driver.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    res.json({ success: true, data: notifications });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export const driverRoutes = router;
