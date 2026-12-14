import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { authRouter } from './routes/auth.routes.js';
import { transactionRouter } from './routes/transaction.routes.js';
import { categoryRouter } from './routes/category.routes.js';
import { accountRouter } from './routes/account.routes.js';
import { subcategoryRouter } from './routes/subcategory.routes.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { goalRouter } from './routes/goal.routes.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: env.frontendOrigin, credentials: true }));
app.use(express.json({ limit: '32kb' }));
app.use(cookieParser());

app.use((req, res, next) => {
  const origin = req.get('Origin');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      origin && origin !== env.frontendOrigin) {
    res.status(403).json({ message: 'Origen no permitido' });
    return;
  }
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'ControlaTuDinero API' });
});
app.use('/api/auth', authRouter);
app.use('/api/transactions', transactionRouter);
app.use('/api/categories', categoryRouter);
app.use('/api/accounts', accountRouter);
app.use('/api/subcategories', subcategoryRouter);
app.use('/api/goals', goalRouter);
// Rutas inexistentes de la API.
app.use('/api', (_req, res) => {
  res.status(404).json({
    message: 'Ruta no encontrada'
  });
});

// Frontend en producción.
if (env.nodeEnv === 'production') {
  const currentDir = path.dirname(
    fileURLToPath(import.meta.url)
  );

  const frontendDist = path.resolve(
    currentDir,
    '../../dist'
  );

  app.use(express.static(frontendDist));

  app.get(/.*/, (_req, res) => {
    res.sendFile(
      path.join(frontendDist, 'index.html')
    );
  });
}

app.use((_req, res) => {
  res.status(404).json({
    message: 'Ruta no encontrada'
  });
});

app.use(errorHandler);