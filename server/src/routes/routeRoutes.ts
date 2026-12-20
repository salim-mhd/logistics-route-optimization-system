import { Router } from 'express';
import * as routeController from '../controllers/routeController';
import { authenticate } from '../middlewares/authMiddleware';
import { authorize } from '../middlewares/rbacMiddleware';
import { validateRequest } from '../middlewares/validateMiddleware';
import { createRouteSchema, updateRouteSchema } from '../validators/schemas';

const router = Router();

router.use(authenticate);

router.get('/', routeController.listRoutes);
router.get('/:id', routeController.getRoute);
router.post(
  '/',
  authorize('ADMIN', 'DISPATCHER'),
  validateRequest({ body: createRouteSchema }),
  routeController.createRoute
);
router.patch(
  '/:id',
  authorize('ADMIN', 'DISPATCHER'),
  validateRequest({ body: updateRouteSchema }),
  routeController.updateRoute
);
router.delete('/:id', authorize('ADMIN', 'DISPATCHER'), routeController.deleteRoute);

export default router;
