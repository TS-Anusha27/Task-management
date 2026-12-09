import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { handleDemoSeed, handleLogin, handleProfile, handleRegister } from './handlers/auth.js';
import { handleHealth } from './handlers/health.js';
import {
  handleTaskItem,
  handleTasksCollection,
  handleTaskStats,
  handleTaskStatus,
} from './handlers/tasks.js';
import { runHandler, type ApiRequest, type ApiResponse } from './lib/http.js';

function adapt(
  allowedMethods: string[],
  handler: (req: ApiRequest, res: ApiResponse) => Promise<void> | void
): express.RequestHandler {
  return async (req, res) => {
    await runHandler(req as unknown as ApiRequest, res as unknown as ApiResponse, allowedMethods, handler);
  };
}

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '1mb' }));

  app.all('/api/health', adapt(['GET'], handleHealth));

  app.all('/api/auth/register', adapt(['POST'], handleRegister));
  app.all('/api/auth/login', adapt(['POST'], handleLogin));
  app.all('/api/auth/demo-seed', adapt(['POST'], handleDemoSeed));
  app.all('/api/auth/profile', adapt(['GET', 'PATCH'], handleProfile));

  app.all('/api/tasks/stats', adapt(['GET'], handleTaskStats));
  app.all('/api/tasks', adapt(['GET', 'POST'], handleTasksCollection));
  app.all('/api/tasks/:id/status', adapt(['PATCH'], handleTaskStatus));
  app.all('/api/tasks/:id', adapt(['GET', 'PUT', 'PATCH', 'DELETE'], handleTaskItem));

  app.use((_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  return app;
}

