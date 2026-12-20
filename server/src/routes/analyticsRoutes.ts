import { Router } from 'express';
import * as analyticsController from '../controllers/analyticsController';
import { authenticate } from '../middlewares/authMiddleware';

const router = Router();

router.use(authenticate);

router.get('/top-routes', analyticsController.getTopRoutes);
router.get('/cycles', analyticsController.getCycles);
router.get('/summary', analyticsController.getSummary);

export default router;
