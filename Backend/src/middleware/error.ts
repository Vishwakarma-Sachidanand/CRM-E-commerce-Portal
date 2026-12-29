import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../lib/http.js';
import { env } from '../config/env.js';

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (error instanceof ApiError) {
    res.status(error.status).json({ error: error.message, details: error.details });
    return;
  }
  if (error instanceof SyntaxError && 'body' in error) {
    res.status(400).json({ error: 'Request body is not valid JSON' });
    return;
  }
  console.error('[unhandled]', error);
  res.status(500).json({
    error: 'Something went wrong on the server',
    details: env.isProduction ? undefined : error instanceof Error ? error.message : String(error),
  });
}
