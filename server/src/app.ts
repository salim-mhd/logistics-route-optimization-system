import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { logger } from './config/logger';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { mongoSanitizeMiddleware } from './middlewares/mongoSanitize';
import { apiRateLimiter } from './middlewares/rateLimiter';
import routes from './routes';

export function createApp(): Express {
  const app = express();

  // Trust reverse proxy headers when deployed behind load balancer
  app.set('trust proxy', 1);

  // Security headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // CORS allowlist
  const allowedOrigins = env.CLIENT_ORIGIN.split(',').map((o) => o.trim());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || env.NODE_ENV === 'development') {
          callback(null, true);
        } else {
          callback(new Error(`Origin ${origin} not allowed by CORS`));
        }
      },
      credentials: true,
    })
  );

  // Body parsing with strict size limit
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // NoSQL injection sanitization
  app.use(mongoSanitizeMiddleware);

  // Global rate limiting
  app.use(apiRateLimiter);

  // Minimal structured request logging
  app.use((req, res, next) => {
    const start = performance.now();
    res.on('finish', () => {
      if (req.originalUrl !== '/health') {
        logger.debug('HTTP request', {
          method: req.method,
          path: req.originalUrl,
          status: res.statusCode,
          durationMs: Math.round((performance.now() - start) * 100) / 100,
        });
      }
    });
    next();
  });

  // Mount API routes
  app.use('/', routes);

  // 404 & global error handler
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
