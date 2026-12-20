import { Router } from 'express';
import * as deliveryController from '../controllers/deliveryController';
import { authenticate } from '../middlewares/authMiddleware';
import { authorize } from '../middlewares/rbacMiddleware';
import { validateRequest } from '../middlewares/validateMiddleware';
import {
  createDeliverySchema,
  updateDeliverySchema,
  updateDeliveryStatusSchema,
} from '../validators/schemas';

const router = Router();

router.use(authenticate);

router.get('/', deliveryController.listDeliveries);
router.get('/:id', deliveryController.getDelivery);
router.post(
  '/',
  authorize('ADMIN', 'DISPATCHER'),
  validateRequest({ body: createDeliverySchema }),
  deliveryController.createDelivery
);
router.patch(
  '/:id',
  authorize('ADMIN', 'DISPATCHER'),
  validateRequest({ body: updateDeliverySchema }),
  deliveryController.updateDelivery
);
router.patch(
  '/:id/status',
  authorize('ADMIN', 'DISPATCHER'),
  validateRequest({ body: updateDeliveryStatusSchema }),
  deliveryController.updateDeliveryStatus
);
router.delete('/:id', authorize('ADMIN', 'DISPATCHER'), deliveryController.deleteDelivery);

export default router;
