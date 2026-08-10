import { z } from 'zod';

export const stopValidator = {
  createStop: z.object({
    body: z.object({
      name: z.string().min(1),
      latitude: z.number().min(-90, 'Latitude must be between -90 and 90').max(90, 'Latitude must be between -90 and 90'),
      longitude: z.number().min(-180, 'Longitude must be between -180 and 180').max(180, 'Longitude must be between -180 and 180'),
      city: z.string().min(1),
      osmId: z.string().optional(),
      geohash: z.string().optional(),
    }),
  }),
  updateStop: z.object({
    params: z.object({
      id: z.string().regex(/^\d+$/).transform(Number),
    }),
    body: z.object({
      name: z.string().optional(),
      latitude: z.number().min(-90, 'Latitude must be between -90 and 90').max(90, 'Latitude must be between -90 and 90').optional(),
      longitude: z.number().min(-180, 'Longitude must be between -180 and 180').max(180, 'Longitude must be between -180 and 180').optional(),
      city: z.string().optional(),
      osmId: z.string().optional(),
      geohash: z.string().optional(),
    }),
  }),
  getStopParams: z.object({
    params: z.object({
      id: z.string().regex(/^\d+$/).transform(Number),
    }),
  }),
};
