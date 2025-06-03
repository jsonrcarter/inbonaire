import { Request, Response, NextFunction } from 'express';
import { cache } from './cache';
import { logger } from './logger';

// Response time tracking middleware
export const responseTimeMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    
    // Log slow requests
    if (duration > 1000) {
      logger.warn(`Slow request: ${req.method} ${req.path} took ${duration}ms`);
    }
    
    // Add response time header
    res.setHeader('X-Response-Time', `${duration}ms`);
  });
  
  next();
};

// Compression and optimization middleware
export const optimizeResponse = (req: Request, res: Response, next: NextFunction) => {
  // Enable compression
  res.setHeader('Content-Encoding', 'gzip');
  
  // Cache control for static assets
  if (req.path.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg)$/)) {
    res.setHeader('Cache-Control', 'public, max-age=31536000'); // 1 year
  }
  
  // Cache control for API responses
  if (req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'public, max-age=300'); // 5 minutes
  }
  
  next();
};

// Memory usage monitoring
export const monitorMemoryUsage = () => {
  setInterval(() => {
    const memUsage = process.memoryUsage();
    const memUsageMB = {
      rss: Math.round(memUsage.rss / 1024 / 1024 * 100) / 100,
      heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024 * 100) / 100,
      heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024 * 100) / 100,
      external: Math.round(memUsage.external / 1024 / 1024 * 100) / 100
    };
    
    // Log high memory usage
    if (memUsageMB.heapUsed > 500) {
      logger.warn(`High memory usage: ${JSON.stringify(memUsageMB)}`);
    }
    
    // Clear cache if memory is too high
    if (memUsageMB.heapUsed > 1000) {
      cache.clear();
      logger.warn('Cache cleared due to high memory usage');
    }
  }, 30000); // Check every 30 seconds
};

// Database query optimization
export const optimizeQuery = <T>(queryFn: () => Promise<T>, cacheKey: string, ttl = 300000): Promise<T> => {
  return new Promise(async (resolve, reject) => {
    try {
      // Try cache first
      const cachedResult = cache.get<T>(cacheKey);
      if (cachedResult) {
        resolve(cachedResult);
        return;
      }
      
      // Execute query with timeout
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Query timeout')), 10000); // 10 second timeout
      });
      
      const result = await Promise.race([queryFn(), timeoutPromise]);
      
      // Cache result
      cache.set(cacheKey, result, ttl);
      resolve(result);
    } catch (error) {
      reject(error);
    }
  });
};

// Batch processing for multiple queries
export const batchQueries = async <T>(queries: Array<() => Promise<T>>): Promise<T[]> => {
  const batchSize = 5; // Process 5 queries at a time
  const results: T[] = [];
  
  for (let i = 0; i < queries.length; i += batchSize) {
    const batch = queries.slice(i, i + batchSize);
    const batchResults = await Promise.all(batch.map(query => query()));
    results.push(...batchResults);
  }
  
  return results;
};