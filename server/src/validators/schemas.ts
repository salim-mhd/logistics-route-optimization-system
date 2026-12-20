import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(6).max(128),
  role: z.enum(['ADMIN', 'DISPATCHER', 'VIEWER']).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(128),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  role: z.enum(['ADMIN', 'DISPATCHER', 'VIEWER']).default('VIEWER'),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128).optional(),
  role: z.enum(['ADMIN', 'DISPATCHER', 'VIEWER']).optional(),
  isActive: z.boolean().optional(),
});

export const createHubSchema = z.object({
  code: z.string().trim().min(2).max(12).toUpperCase(),
  name: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().max(60).optional(),
  country: z.string().trim().max(60).optional().default('USA'),
  coordinates: z.object({
    lat: z.coerce.number().min(-90).max(90),
    lng: z.coerce.number().min(-180).max(180),
  }),
  capacity: z.coerce.number().int().min(1).optional().default(500),
});

export const updateHubSchema = createHubSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const createRouteSchema = z.object({
  sourceHub: z.string().trim().min(1, 'sourceHub is required'),
  destinationHub: z.string().trim().min(1, 'destinationHub is required'),
  distance: z.coerce.number().positive('distance must be > 0'),
  travelTime: z.coerce.number().positive('travelTime must be > 0'),
  fuelCost: z.coerce.number().min(0, 'fuelCost must be >= 0'),
  trafficMultiplier: z.coerce.number().min(0.5).max(10).optional().default(1.0),
  isBlocked: z.boolean().optional().default(false),
  reason: z.string().trim().max(250).optional().default(''),
});

export const updateRouteSchema = z.object({
  sourceHub: z.string().trim().min(1).optional(),
  destinationHub: z.string().trim().min(1).optional(),
  distance: z.coerce.number().positive().optional(),
  travelTime: z.coerce.number().positive().optional(),
  fuelCost: z.coerce.number().min(0).optional(),
  trafficMultiplier: z.coerce.number().min(0.5).max(10).optional(),
  isBlocked: z.boolean().optional(),
  reason: z.string().trim().max(250).optional(),
  isActive: z.boolean().optional(),
});

export const optimizeQuerySchema = z.object({
  source: z.string().trim().min(1, 'source query parameter is required'),
  destination: z.string().trim().min(1, 'destination query parameter is required'),
  stops: z
    .string()
    .optional()
    .transform((v) =>
      v
        ? v
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 10)
        : []
    ),
  applyTraffic: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? true : v === 'true')),
});

const singleTrafficUpdateSchema = z
  .object({
    routeId: z.string().trim().optional(),
    sourceHub: z.string().trim().optional(),
    destinationHub: z.string().trim().optional(),
    trafficMultiplier: z.coerce.number().min(0.5).max(10).optional(),
    isBlocked: z.boolean().optional(),
    reason: z.string().trim().max(250).optional(),
  })
  .refine(
    (data) => Boolean(data.routeId || (data.sourceHub && data.destinationHub)),
    'Either routeId or both sourceHub and destinationHub must be provided'
  )
  .refine(
    (data) => data.trafficMultiplier !== undefined || data.isBlocked !== undefined,
    'Provide trafficMultiplier and/or isBlocked'
  );

// Accepts either a single traffic update object OR { updates: [...] } batch array
export const trafficUpdateSchema = z.union([
  z.object({
    updates: z.array(singleTrafficUpdateSchema).min(1).max(50),
  }),
  singleTrafficUpdateSchema,
]);

export const createDeliverySchema = z.object({
  trackingCode: z.string().trim().min(3).max(32).optional(),
  sourceHub: z.string().trim().min(1),
  destinationHub: z.string().trim().min(1),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).optional().default('NORMAL'),
  notes: z.string().trim().max(500).optional().default(''),
});

export const updateDeliveryStatusSchema = z.object({
  status: z.enum(['PENDING', 'IN_TRANSIT', 'REROUTED', 'DELIVERED', 'CANCELLED']),
});

export const updateDeliverySchema = z.object({
  sourceHub: z.string().trim().min(1).optional(),
  destinationHub: z.string().trim().min(1).optional(),
  status: z.enum(['PENDING', 'IN_TRANSIT', 'REROUTED', 'DELIVERED', 'CANCELLED']).optional(),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).optional(),
  notes: z.string().trim().max(500).optional(),
});
