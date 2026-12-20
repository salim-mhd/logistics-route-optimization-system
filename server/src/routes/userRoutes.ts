import { Router } from 'express';
import * as userController from '../controllers/userController';
import { authenticate } from '../middlewares/authMiddleware';
import { authorize } from '../middlewares/rbacMiddleware';
import { validateRequest } from '../middlewares/validateMiddleware';
import { createUserSchema, updateUserSchema } from '../validators/schemas';

const router = Router();

router.use(authenticate, authorize('ADMIN'));

router.get('/', userController.listUsers);
router.post('/', validateRequest({ body: createUserSchema }), userController.createUser);
router.patch('/:id', validateRequest({ body: updateUserSchema }), userController.updateUser);
router.delete('/:id', userController.deleteUser);

export default router;
