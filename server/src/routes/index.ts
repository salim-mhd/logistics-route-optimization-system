import { Router } from 'express';
import { getHealth } from '../controllers/healthController';
import { optimizeRoute } from '../controllers/optimizeController';
import { authenticate } from '../middlewares/authMiddleware';
import { validateRequest } from '../middlewares/validateMiddleware';
import { optimizeQuerySchema } from '../validators/schemas';
import analyticsRoutes from './analyticsRoutes';
import authRoutes from './authRoutes';
import deliveryRoutes from './deliveryRoutes';
import hubRoutes from './hubRoutes';
import routeRoutes from './routeRoutes';
import trafficRoutes from './trafficRoutes';
import userRoutes from './userRoutes';

const router = Router();

// Public endpoints
router.get('/health', getHealth);
router.use('/auth', authRoutes);

// JWT-protected core & domain endpoints
router.get('/optimize', authenticate, validateRequest({ query: optimizeQuerySchema }), optimizeRoute);
router.use('/routes', routeRoutes);
router.use('/traffic', trafficRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/hubs', hubRoutes);
router.use('/deliveries', deliveryRoutes);
router.use('/users', userRoutes);

export default router;
