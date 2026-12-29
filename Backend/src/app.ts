import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { requireAuth } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { attendanceRouter } from './modules/attendance.routes.js';
import { authRouter } from './modules/auth.routes.js';
import { backupRouter, maintenanceRouter } from './modules/backup.routes.js';
import { bootstrapRouter } from './modules/bootstrap.routes.js';
import { batchesRouter, coursesRouter } from './modules/courses.routes.js';
import { enquiriesRouter } from './modules/enquiries.routes.js';
import { ordersRouter } from './modules/orders.routes.js';
import { paymentsRouter } from './modules/payments.routes.js';
import { productsRouter } from './modules/products.routes.js';
import { settingsRouter } from './modules/settings.routes.js';
import { studentsRouter } from './modules/students.routes.js';
import { usersRouter } from './modules/users.routes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      if (!origin || env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin not allowed by CORS: ${origin}`));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }));
  app.use(express.json({ limit: '4mb' }));

  if (env.nodeEnv !== 'test') {
    app.use(morgan(env.isProduction ? 'combined' : 'dev'));
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'stech-crm-backend',
      version: '1.0.0',
      environment: env.nodeEnv,
      time: new Date().toISOString(),
    });
  });

  app.use('/api', requireAuth);
  app.use('/api/auth', authRouter);
  app.use('/api/bootstrap', bootstrapRouter);
  app.use('/api/courses', coursesRouter);
  app.use('/api/batches', batchesRouter);
  app.use('/api/enquiries', enquiriesRouter);
  app.use('/api/students', studentsRouter);
  app.use('/api/attendance', attendanceRouter);
  app.use('/api/payments', paymentsRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/orders', ordersRouter);
  app.use('/api/settings', settingsRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/backup', backupRouter);
  app.use('/api/maintenance', maintenanceRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
