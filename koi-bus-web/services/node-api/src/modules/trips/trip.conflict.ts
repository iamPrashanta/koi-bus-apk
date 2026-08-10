import { prisma } from '../../config/prisma';

// Minimum gap required between two shifts for the same driver or bus. An
// ONGOING trip has no defined end time, so it always conflicts with
// anything else; a SCHEDULED shift only conflicts if the new shift's start
// falls within this buffer of it (a reasonable stand-in for "shift
// duration" since Trip has no fixed length).
const SHIFT_BUFFER_MS = 2 * 60 * 60 * 1000;

export async function findAssignmentConflict(
  driverId: number,
  busId: number,
  candidateStart: Date,
  excludeTripId?: number
): Promise<string | null> {
  const active = await prisma.tripAssignment.findMany({
    where: { isActive: true, OR: [{ driverId }, { busId }] },
    include: { trip: true, driver: { include: { user: true } }, bus: true },
  });

  for (const a of active) {
    if (excludeTripId && a.tripId === excludeTripId) continue;
    const isSameDriver = a.driverId === driverId;
    const isSameBus = a.busId === busId;
    if (!isSameDriver && !isSameBus) continue;

    const conflicts =
      a.trip.status === 'ONGOING' ||
      (a.trip.status === 'SCHEDULED' && Math.abs(a.trip.startTime.getTime() - candidateStart.getTime()) < SHIFT_BUFFER_MS);

    if (conflicts) {
      const who = isSameDriver
        ? `Driver ${a.driver?.user ? `${a.driver.user.firstName || ''} ${a.driver.user.lastName || ''}`.trim() : driverId}`
        : `Bus ${a.bus?.registrationNumber || busId}`;
      const when = a.trip.status === 'ONGOING' ? 'is currently on an ongoing trip' : `already has a shift at ${a.trip.startTime.toISOString()}`;
      return `${who} ${when} (trip #${a.tripId}).`;
    }
  }
  return null;
}
