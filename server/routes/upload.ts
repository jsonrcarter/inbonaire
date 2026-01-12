
import { Request, Response, Router } from 'express';
import multer from 'multer';
import { uploadFile } from '../cloud-storage';
import { logger } from '../logger';

const router = Router();

// Configure multer for memory storage - accepts images and videos
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit for videos
  },
  fileFilter: (req, file, cb) => {
    // Accept images and videos
    if (!file.mimetype.startsWith('image/') && !file.mimetype.startsWith('video/')) {
      cb(new Error('Only image and video files are allowed'));
      return;
    }
    cb(null, true);
  },
});

// Upload endpoint
router.post('/upload', upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded' });
      return;
    }

    const businessId = req.body.businessId || 'general';
    const timestamp = Date.now();
    const fileName = `${businessId}/${timestamp}-${req.file.originalname}`;

    // Upload to cloud storage
    const fileUrl = await uploadFile(fileName, req.file.buffer);

    logger.info(`File uploaded successfully: ${fileName}`);
    
    res.status(200).json({
      success: true,
      url: fileUrl,
      fileName: fileName,
    });
  } catch (error) {
    logger.error('File upload error:', error);
    res.status(500).json({ error: 'Failed to upload file' });
  }
});

export default router;
