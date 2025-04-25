import winston from 'winston';
import path from 'path';
import fs from 'fs';
import { Request, Response, NextFunction } from 'express';

// Create logs directory if it doesn't exist
const logsDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir);
}

// Define log format
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.json()
);

// Define log levels
const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

// Determine log level based on environment
const level = () => {
  const env = process.env.NODE_ENV || 'development';
  return env === 'development' ? 'debug' : 'http';
};

// Create the logger
export const logger = winston.createLogger({
  level: level(),
  levels,
  format: logFormat,
  transports: [
    // Write error logs to error.log
    new winston.transports.File({ 
      filename: path.join(logsDir, 'error.log'), 
      level: 'error' 
    }),
    // Write combined logs to combined.log
    new winston.transports.File({ 
      filename: path.join(logsDir, 'combined.log') 
    }),
    // Write to security.log for auth and permission events
    new winston.transports.File({ 
      filename: path.join(logsDir, 'security.log'),
      level: 'warn' 
    }),
    // Log to console in non-production environments
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize({ all: true }),
        winston.format.printf(
          (info) => `${info.timestamp} ${info.level}: ${info.message}`
        )
      ),
    }),
  ],
});

// Create HTTP request logger
export const httpLogger = (req: Request, res: Response, next: NextFunction) => {
  // Log HTTP requests
  const { method, url, ip } = req;
  const userAgent = req.get('user-agent') || '';
  const userId = req.session?.userId || 'anonymous';
  
  // Only log sensitive routes in detail
  const isSensitiveRoute = url.includes('/admin') || 
                          url.includes('/auth') || 
                          url.includes('/api/users');
  
  if (isSensitiveRoute) {
    logger.http(`${method} ${url} - UserID: ${userId} - IP: ${ip} - UA: ${userAgent}`);
  } else {
    logger.http(`${method} ${url} - UserID: ${userId}`);
  }
  
  next();
};

// Create a stream object with a 'write' function for Morgan
export const stream = {
  write: (message: string) => {
    logger.http(message.trim());
  },
};

// Log system errors
export const logSystemError = (error: Error, context = '') => {
  logger.error(`System Error${context ? ' in ' + context : ''}: ${error.message}`, { 
    stack: error.stack,
    timestamp: new Date().toISOString()
  });
};

// Log security events
export const logSecurityEvent = (message: string, data: any = {}) => {
  logger.warn(`Security Event: ${message}`, { 
    ...data,
    timestamp: new Date().toISOString()
  });
};

// Log system health metrics
export const logSystemHealth = (metrics: any) => {
  logger.info('System Health Metrics', {
    ...metrics,
    timestamp: new Date().toISOString()
  });
};