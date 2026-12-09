import type { ApiRequest, ApiResponse } from '../lib/http.js';

export async function handleHealth(_req: ApiRequest, res: ApiResponse): Promise<void> {
  res.status(200).json({
    status: 'ok',
    service: 'cadence-api',
    timestamp: new Date().toISOString(),
  });
}

