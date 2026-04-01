import xss from 'xss';
import type { Request, Response, NextFunction } from 'express';

const xssFilter = new (xss as any).FilterXSS({
  whiteList: {},
  stripIgnoreTag: true,
  stripIgnoreTagBody: ['script', 'style'],
});

export function sanitizeText(input: string): string {
  return xssFilter.process(input);
}

function sanitizeValue(value: any): any {
  if (typeof value === 'string') {
    if (BASE64_DATA_URL_PATTERN.test(value)) {
      return value;
    }
    return sanitizeText(value);
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    return sanitizeDeep(value);
  }
  return value;
}

function sanitizeDeep(obj: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = {};
  for (const key of Object.keys(obj)) {
    result[key] = sanitizeValue(obj[key]);
  }
  return result;
}

const SKIP_PATHS = [
  '/api/firestore',
  '/api/sentoo/webhook',
  '/api/login',
  '/api/register',
  '/api/forgot-password',
  '/api/reset-password',
  '/api/change-password',
  '/api/cxpay',
];

const BASE64_DATA_URL_PATTERN = /^data:[a-zA-Z0-9+/]+;base64,/;

export function sanitizeMiddleware(req: Request, _res: Response, next: NextFunction) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return next();
  }

  if (SKIP_PATHS.some(p => req.path.startsWith(p))) {
    return next();
  }

  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeDeep(req.body);
  }

  next();
}
