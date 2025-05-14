import { Request, Response, NextFunction } from 'express';
import fileUpload from 'express-fileupload';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { logger } from './logger';

// Configure file upload middleware
export const fileUploadMiddleware = fileUpload({
  createParentPath: true,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max file size
  },
  abortOnLimit: true,
  useTempFiles: true,
  tempFileDir: '/tmp/',
  debug: process.env.NODE_ENV === 'development',
});

// Ensure upload directories exist
export function ensureUploadDirectories() {
  const uploadDir = path.join(process.cwd(), 'uploads');
  const imageDir = path.join(uploadDir, 'images');
  const videoDir = path.join(uploadDir, 'videos');

  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
  }

  if (!fs.existsSync(imageDir)) {
    fs.mkdirSync(imageDir);
  }

  if (!fs.existsSync(videoDir)) {
    fs.mkdirSync(videoDir);
  }
}

// Helper to determine if a file is an image
function isImage(file: fileUpload.UploadedFile): boolean {
  return file.mimetype.startsWith('image/');
}

// Helper to determine if a file is a video
function isVideo(file: fileUpload.UploadedFile): boolean {
  return file.mimetype.startsWith('video/');
}

// Process uploaded file and return the URL
export async function processUploadedFile(req: Request): Promise<{ url: string; mediaType: 'image' | 'video' }> {
  if (!req.files || Object.keys(req.files).length === 0) {
    throw new Error('No file uploaded');
  }

  let file: fileUpload.UploadedFile;

  // Check if file was uploaded with a specific field name
  if (req.files.file) {
    file = Array.isArray(req.files.file) ? req.files.file[0] : req.files.file;
  } else {
    // If not, take the first file from any field
    const firstFileField = Object.keys(req.files)[0];
    file = Array.isArray(req.files[firstFileField]) 
      ? req.files[firstFileField][0] 
      : req.files[firstFileField];
  }

  if (!file) {
    throw new Error('No file found in the request');
  }

  // Generate a unique filename
  const timestamp = Date.now();
  const uuid = uuidv4();
  const fileExtension = path.extname(file.name);
  const fileName = `${timestamp}-${uuid}${fileExtension}`;
  
  let targetDir: string;
  let mediaType: 'image' | 'video';

  // Determine file type and appropriate directory
  if (isImage(file)) {
    targetDir = path.join(process.cwd(), 'uploads', 'images');
    mediaType = 'image';
  } else if (isVideo(file)) {
    targetDir = path.join(process.cwd(), 'uploads', 'videos');
    mediaType = 'video';
  } else {
    throw new Error('Unsupported file type');
  }

  const filePath = path.join(targetDir, fileName);

  try {
    // Move the file to the target directory
    await file.mv(filePath);
    
    // Generate the URL for the file (relative to server root)
    const relativeUrl = `/uploads/${mediaType === 'image' ? 'images' : 'videos'}/${fileName}`;
    
    logger.info(`File uploaded successfully: ${relativeUrl}`);
    
    return { url: relativeUrl, mediaType };
  } catch (error) {
    logger.error('Error processing uploaded file', { error });
    throw new Error('Failed to process file upload');
  }
}