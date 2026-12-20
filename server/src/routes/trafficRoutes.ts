import { Router } from 'express';
import * as trafficController from '../controllers/trafficController';
import { authenticate } from '../middlewares/authMiddleware';
import { authorize } from '../middlewares/rbacMiddleware';
import { validateRequest } from '../middlewares/validateMiddleware';
import { trafficUpdateSchema } from '../validators/schemas';

const router = Router();

router.use(authenticate);

router.post(
  '/update',
  authorize('ADMIN', 'DISPATCHER'),
  validateRequest({ body: trafficUpdateSchema }),
  trafficController.updateTraffic
);
router.get('/logs', trafficController.getTrafficLogs);

export default router;
