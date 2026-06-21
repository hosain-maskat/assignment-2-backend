import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';

import authRoutes from './modules/auth/auth.routes';
import issuesRoutes from './modules/issues/issues.routes';
import { errorHandler } from './middleware/error';

const app: Application = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/issues', issuesRoutes);

app.get('/', (req: Request, res: Response) => {
  res.send('DevPulse API is running');
});

// Global error handler
app.use(errorHandler);

export default app;
