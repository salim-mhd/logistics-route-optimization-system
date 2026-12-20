import { Router } from 'express';
import * as authController from '../controllers/authController';
import { authenticate } from '../middlewares/authMiddleware';
import { authRateLimiter } from '../middlewares/rateLimiter';
import { validateRequest } from '../middlewares/validateMiddleware';
import { changePasswordSchema, loginSchema, registerSchema } from '../validators/schemas';

const router = Router();

router.post('/register', authRateLimiter, validateRequest({ body: registerSchema }), authController.register);
router.post('/login', authRateLimiter, validateRequest({ body: loginSchema }), authController.login);
router.get('/me', authenticate, authController.me);
router.patch(
  '/password',
  authenticate,
  validateRequest({ body: changePasswordSchema }),
  authController.changePassword
);

export default router;
