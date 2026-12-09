import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleTaskItem } from '../../server/handlers/tasks.js';
import { runHandler, type ApiRequest, type ApiResponse } from '../../server/lib/http.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  await runHandler(
    req as unknown as ApiRequest,
    res as unknown as ApiResponse,
    ['GET', 'PUT', 'PATCH', 'DELETE'],
    handleTaskItem
  );
}

