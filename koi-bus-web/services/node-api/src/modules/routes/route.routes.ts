import { Router, Request, Response } from 'express';
import { routeController } from './route.controller';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { prisma } from '../../config/prisma';

const router = Router();
const requireOperator = [requireAuth, requireRole(['SUPER_ADMIN', 'BUS_OWNER'])];

router.get('/', routeController.getAll);
router.get('/:id', routeController.getOne);
router.post('/', requireOperator, routeController.create);
router.put('/:id', requireOperator, routeController.update);
router.delete('/:id', requireOperator, routeController.delete);

/**
 * POST /api/routes/:id/stops
 * Attaches a stop to a route's active stop sequence. Route stops live on a
 * RouteVersion (not the Route directly), so a version is created on first
 * use — this is the missing piece that made "Route Coverage" show
 * "No stop sequence published" with no way to change that.
 * Body: either { stopId, distanceKm? } to attach an existing Stop, or
 * { name, latitude, longitude, city, distanceKm? } to create a new one.
 */
router.post('/:id/stops', requireOperator, async (req: Request, res: Response) => {
  const routeId = parseInt(req.params.id as string);
  const { stopId, name, latitude, longitude, city, distanceKm } = req.body;

  if (isNaN(routeId)) {
    return res.status(400).json({ success: false, error: 'Invalid route id' });
  }
  if (!stopId && !(name && latitude !== undefined && longitude !== undefined && city)) {
    return res.status(400).json({ success: false, error: 'Provide stopId, or name/latitude/longitude/city for a new stop' });
  }
  if (!stopId && (latitude < -90 || latitude > 90)) {
    return res.status(400).json({ success: false, error: 'Latitude must be between -90 and 90' });
  }
  if (!stopId && (longitude < -180 || longitude > 180)) {
    return res.status(400).json({ success: false, error: 'Longitude must be between -180 and 180' });
  }

  try {
    const route = await prisma.route.findUnique({ where: { id: routeId } });
    if (!route) return res.status(404).json({ success: false, error: 'Route not found' });

    let version = await prisma.routeVersion.findFirst({ where: { routeId }, orderBy: { id: 'desc' } });
    if (!version) {
      version = await prisma.routeVersion.create({ data: { routeId, version: 1 } });
    }

    const stop = stopId
      ? await prisma.stop.findUnique({ where: { id: stopId } })
      : await prisma.stop.create({ data: { name, latitude, longitude, city } });

    if (!stop) return res.status(404).json({ success: false, error: 'Stop not found' });

    const stopCount = await prisma.routeStop.count({ where: { routeVersionId: version.id } });

    const routeStop = await prisma.routeStop.create({
      data: {
        routeVersionId: version.id,
        stopId: stop.id,
        sequence: stopCount + 1,
        distanceKm: distanceKm || 0,
      },
      include: { stop: true },
    });

    res.status(201).json({ success: true, data: routeStop });
  } catch (error: any) {
    if (error.code === 'P2002') {
      return res.status(409).json({ success: false, error: 'This stop is already on the route' });
    }
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

/**
 * DELETE /api/routes/:id/stops/:stopId
 * Removes a stop from the route's current version and re-sequences the
 * remaining stops so there are no gaps (keeps terminus detection on the
 * frontend — first/last of the list — correct).
 */
router.delete('/:id/stops/:stopId', requireOperator, async (req: Request, res: Response) => {
  const routeId = parseInt(req.params.id as string);
  const stopId = parseInt(req.params.stopId as string);

  try {
    const version = await prisma.routeVersion.findFirst({ where: { routeId }, orderBy: { id: 'desc' } });
    if (!version) return res.status(404).json({ success: false, error: 'Route has no stop sequence yet' });

    await prisma.routeStop.delete({ where: { routeVersionId_stopId: { routeVersionId: version.id, stopId } } });

    const remaining = await prisma.routeStop.findMany({
      where: { routeVersionId: version.id },
      orderBy: { sequence: 'asc' },
    });
    await Promise.all(
      remaining.map((rs, idx) =>
        prisma.routeStop.update({
          where: { routeVersionId_stopId: { routeVersionId: version!.id, stopId: rs.stopId } },
          data: { sequence: idx + 1 },
        })
      )
    );

    res.json({ success: true });
  } catch (error: any) {
    if (error.code === 'P2025') {
      return res.status(404).json({ success: false, error: 'Stop not found on this route' });
    }
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

export const routesApi = router;
