import { Router } from 'express';
import * as hubController from '../controllers/hubController';
import { authenticate } from '../middlewares/authMiddleware';
import { authorize } from '../middlewares/rbacMiddleware';
import { validateRequest } from '../middlewares/validateMiddleware';
import { createHubSchema, updateHubSchema } from '../validators/schemas';

const router = Router();

router.use(authenticate);

router.get('/', hubController.listHubs);
router.get('/:id', hubController.getHub);
router.post('/', authorize('ADMIN', 'DISPATCHER'), validateRequest({ body: createHubSchema }), hubController.createHub);
router.patch('/:id', authorize('ADMIN', 'DISPATCHER'), validateRequest({ body: updateHubSchema }), hubController.updateHub);
router.delete('/:id', authorize('ADMIN'), hubController.deleteHub);

export default router;
