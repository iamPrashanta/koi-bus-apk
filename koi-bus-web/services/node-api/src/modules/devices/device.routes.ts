import { Router, Request, Response } from 'express';
import { prisma } from '../../config/prisma';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';

export const deviceRoutes = Router();

/**
 * GET /api/devices
 * Real Device schema fields only: serialNumber, isActive, assigned bus.
 * No firmware version, CPU/RAM, GPS signal, or ping RTT — none of that is
 * captured anywhere in the data model or ingested from real hardware yet.
 */
deviceRoutes.get('/', requireAuth, requireRole(['SUPER_ADMIN', 'BUS_OWNER']), async (req: Request, res: Response) => {
  try {
    const devices = await prisma.device.findMany({
      include: {
        bus: { select: { id: true, registrationNumber: true } },
      },
      orderBy: { id: 'asc' },
    });

    const data = devices.map((d) => ({
      id: d.id,
      serialNumber: d.serialNumber,
      isActive: d.isActive,
      bus: d.bus ? { id: d.bus.id, registrationNumber: d.bus.registrationNumber } : null,
    }));

    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});
