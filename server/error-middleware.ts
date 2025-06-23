import { Request, Response, NextFunction } from 'express';
import { logger } from './logger';

interface ErrorMetrics {
  count: number;
  lastOccurrence: Date;
  statusCode: number;
  path: string;
}

// Track error patterns for monitoring
const errorMetrics = new Map<string, ErrorMetrics>();

export interface AppError extends Error {
  statusCode?: number;
  code?: string;
  isOperational?: boolean;
}

// Global error handler middleware
export const errorHandler = (
  err: AppError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const errorId = generateErrorId();
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';
  
  // Track error metrics
  const errorKey = `${statusCode}-${req.path}`;
  const existing = errorMetrics.get(errorKey);
  
  if (existing) {
    existing.count++;
    existing.lastOccurrence = new Date();
  } else {
    errorMetrics.set(errorKey, {
      count: 1,
      lastOccurrence: new Date(),
      statusCode,
      path: req.path
    });
  }

  // Log error details
  logger.error('Application error:', {
    errorId,
    message: err.message,
    stack: err.stack,
    statusCode,
    method: req.method,
    path: req.path,
    query: req.query,
    body: req.body,
    userAgent: req.get('User-Agent'),
    ip: req.ip,
    userId: (req as any).user?.id,
    timestamp: new Date().toISOString()
  });

  // Handle specific error types
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      error: 'VALIDATION_ERROR',
      message: 'Invalid request data',
      details: parseValidationError(err),
      errorId
    });
  }

  if (err.name === 'UnauthorizedError' || statusCode === 401) {
    return res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Authentication required',
      errorId
    });
  }

  if (err.name === 'ForbiddenError' || statusCode === 403) {
    return res.status(403).json({
      error: 'FORBIDDEN',
      message: 'Access denied',
      errorId
    });
  }

  if (err.name === 'NotFoundError' || statusCode === 404) {
    return res.status(404).json({
      error: 'NOT_FOUND',
      message: 'Resource not found',
      errorId
    });
  }

  if (err.name === 'ConflictError' || statusCode === 409) {
    return res.status(409).json({
      error: 'CONFLICT',
      message: 'Resource conflict',
      errorId
    });
  }

  // Database errors
  if (err.message?.includes('duplicate key')) {
    return res.status(409).json({
      error: 'DUPLICATE_ENTRY',
      message: 'Resource already exists',
      errorId
    });
  }

  if (err.message?.includes('foreign key constraint')) {
    return res.status(400).json({
      error: 'INVALID_REFERENCE',
      message: 'Invalid reference to related resource',
      errorId
    });
  }

  // Rate limiting errors
  if (statusCode === 429) {
    return res.status(429).json({
      error: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests, please try again later',
      errorId,
      retryAfter: 60
    });
  }

  // Network/timeout errors
  if (err.message?.includes('timeout') || err.code === 'ETIMEDOUT') {
    return res.status(504).json({
      error: 'TIMEOUT',
      message: 'Request timeout, please try again',
      errorId
    });
  }

  // Payment/Stripe errors
  if (err.message?.includes('stripe') || err.message?.includes('payment')) {
    return res.status(402).json({
      error: 'PAYMENT_ERROR',
      message: 'Payment processing failed',
      errorId
    });
  }

  // Default server error
  res.status(statusCode).json({
    error: 'INTERNAL_ERROR',
    message: process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : message,
    errorId,
    ...(process.env.NODE_ENV !== 'production' && { 
      stack: err.stack,
      details: err 
    })
  });
};

// Async error wrapper
export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Create operational errors
export class AppErrorClass extends Error implements AppError {
  public statusCode: number;
  public isOperational: boolean;
  public code?: string;

  constructor(message: string, statusCode: number = 500, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    this.code = code;
    
    Error.captureStackTrace(this, this.constructor);
  }
}

// Convenience error creators
export const createValidationError = (message: string) => 
  new AppErrorClass(message, 400, 'VALIDATION_ERROR');

export const createNotFoundError = (resource: string) => 
  new AppErrorClass(`${resource} not found`, 404, 'NOT_FOUND');

export const createUnauthorizedError = (message: string = 'Unauthorized') => 
  new AppErrorClass(message, 401, 'UNAUTHORIZED');

export const createForbiddenError = (message: string = 'Forbidden') => 
  new AppErrorClass(message, 403, 'FORBIDDEN');

export const createConflictError = (message: string) => 
  new AppErrorClass(message, 409, 'CONFLICT');

// Request validation middleware
export const validateRequest = (schema: any) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = schema.parse({
        body: req.body,
        query: req.query,
        params: req.params
      });
      
      req.body = validated.body || req.body;
      req.query = validated.query || req.query;
      req.params = validated.params || req.params;
      
      next();
    } catch (error: any) {
      next(createValidationError(error.message));
    }
  };
};

// Health check for error monitoring
export const getErrorMetrics = () => {
  const metrics = Array.from(errorMetrics.entries()).map(([key, data]) => ({
    pattern: key,
    ...data
  }));
  
  return {
    totalErrors: metrics.reduce((sum, m) => sum + m.count, 0),
    uniquePatterns: metrics.length,
    metrics: metrics.sort((a, b) => b.count - a.count).slice(0, 10),
    lastReset: new Date().toISOString()
  };
};

// Reset error metrics (for monitoring)
export const resetErrorMetrics = () => {
  errorMetrics.clear();
};

// Helper functions
function generateErrorId(): string {
  return `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

function parseValidationError(err: any): any {
  if (err.errors) {
    return err.errors.map((e: any) => ({
      field: e.path?.join('.') || 'unknown',
      message: e.message,
      code: e.code
    }));
  }
  return err.message;
}

// Performance monitoring middleware
export const performanceMonitor = (req: Request, res: Response, next: NextFunction) => {
  const startTime = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const { method, path } = req;
    const { statusCode } = res;
    
    // Log slow requests
    if (duration > 1000) {
      logger.warn('Slow request detected:', {
        method,
        path,
        duration,
        statusCode,
        userAgent: req.get('User-Agent')
      });
    }
    
    // Log error responses
    if (statusCode >= 400) {
      logger.error('Error response:', {
        method,
        path,
        statusCode,
        duration,
        userAgent: req.get('User-Agent')
      });
    }
  });
  
  next();
};