import { Request, Response, NextFunction } from 'express';
import fileUpload from 'express-fileupload';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs';
import { logger } from './logger';

// Define upload directories
const UPLOAD_DIR = 'uploads';
const BUSINESS_STORY_DIR = path.join(UPLOAD_DIR, 'business-stories');

// Create directory if it doesn't exist
export function ensureUploadDirectories() {
  [UPLOAD_DIR, BUSINESS_STORY_DIR].forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
      logger.info(`Created directory: ${dir}`);
    }
  });
}

// Configure file upload middleware
export const fileUploadMiddleware = fileUpload({
  limits: { 
    fileSize: 10 * 1024 * 1024, // 10MB max file size
  },
  abortOnLimit: true,
  createParentPath: true,
  useTempFiles: true,
  tempFileDir: '/tmp/',
  debug: process.env.NODE_ENV === 'development'
});

// Helper to determine media type based on mimetype
function getMediaTypeFromMime(mimeType: string): 'image' | 'video' {
  if (mimeType.startsWith('image/')) {
    return 'image';
  } else {
    // For now, we'll consider everything else as video since our story schema only supports image and video
    // This simplifies implementation for the immediate feature
    return 'video';
  }
}

// Process uploaded file and return the file path
export async function processUploadedFile(req: Request): Promise<{ url: string, mediaType: 'image' | 'video' }> {
  if (!req.files || Object.keys(req.files).length === 0) {
    throw new Error('No files were uploaded');
  }

  // Handle the file upload
  const mediaFile = req.files.mediaFile;
  if (Array.isArray(mediaFile)) {
    throw new Error('Multiple files not supported');
  }

  // Generate a unique filename
  const fileExt = path.extname(mediaFile.name);
  const fileName = `${uuidv4()}${fileExt}`;
  
  // Determine media type
  const mediaType = getMediaTypeFromMime(mediaFile.mimetype);
  
  // Create the path where the file will be saved
  const filePath = path.join(BUSINESS_STORY_DIR, fileName);
  
  // Move the file to our uploads directory
  await mediaFile.mv(filePath);
  
  // Return the relative URL to the file and its type
  return {
    url: `/uploads/business-stories/${fileName}`,
    mediaType
  };
}

// Middleware to validate allowed file types
export function validateFileType(allowedTypes: string[] = ['image', 'video', 'audio', 'document']) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.files || Object.keys(req.files).length === 0) {
      return res.status(400).json({ error: 'No files were uploaded' });
    }

    const mediaFile = req.files.mediaFile;
    if (Array.isArray(mediaFile)) {
      return res.status(400).json({ error: 'Multiple files not supported' });
    }

    const mediaType = getMediaTypeFromMime(mediaFile.mimetype);
    if (!allowedTypes.includes(mediaType)) {
      return res.status(400).json({ 
        error: `File type not allowed. Allowed types: ${allowedTypes.join(', ')}` 
      });
    }

    next();
  };
}