import { prisma } from '../../config/prisma';

/**
 * Verifies that a route, bus, and driver all belong to the given operator
 * before they can be combined into a trip/shift. Without this, an operator
 * could dispatch using another operator's bus or driver by guessing/
 * enumerating IDs — exactly what happened when the Fleet Grid dispatch form
 * accepted whatever busId/driverId it was given without cross-checking
 * ownership against the route.
 *
 * Returns an error message if something doesn't belong, or null if it's all
 * consistent. SUPER_ADMIN callers should skip this check entirely (they can
 * legitimately operate across operators).
 */
export async function verifyOperatorOwnership(
  operatorId: number | null,
  routeId: number,
  busId: number,
  driverId: number
): Promise<string | null> {
  if (!operatorId) {
    return 'Your account is not linked to an operator yet.';
  }

  const [route, bus, driver] = await Promise.all([
    prisma.route.findUnique({ where: { id: routeId } }),
    prisma.bus.findUnique({ where: { id: busId } }),
    prisma.driver.findUnique({ where: { id: driverId }, include: { user: true } }),
  ]);

  if (!route || route.operatorId !== operatorId) {
    return 'This route does not belong to your operator.';
  }
  if (!bus || bus.operatorId !== operatorId) {
    return 'This bus does not belong to your operator.';
  }
  if (!driver || driver.user.operatorId !== operatorId) {
    return 'This driver does not belong to your operator.';
  }
  return null;
}
