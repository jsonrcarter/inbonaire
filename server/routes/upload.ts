
import { Request, Response, Router } from 'express';
import { uploadFile, isStoragePersistent } from '../cloud-storage';
import { logger } from '../logger';

const router = Router();

const requireAuth = (req: Request, res: Response, next: Function) => {
  const isPassportAuth = req.isAuthenticated && req.isAuthenticated() && req.user;
  const isSessionAuth = (req.session as any)?.userId;
  if (!isPassportAuth && !isSessionAuth) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  next();
};

function extractUploadedFile(req: Request, fieldName: string = 'file') {
  if (!req.files || !(req.files as any)[fieldName]) {
    return null;
  }
  const file = (req.files as any)[fieldName];
  if (Array.isArray(file)) {
    return null;
  }
  if (!file.mimetype.startsWith('image/') && !file.mimetype.startsWith('video/')) {
    return null;
  }
  return file;
}

function sendUploadResponse(res: Response, url: string, extra: Record<string, unknown> = {}) {
  const persistent = isStoragePersistent();
  if (!persistent) {
    res.status(503).json({
      error: 'Upload storage is temporarily unavailable. Please try again later.',
      persistent: false,
    });
    return;
  }
  res.status(200).json({
    success: true,
    url,
    persistent: true,
    ...extra,
  });
}

router.post('/upload', requireAuth, async (req: Request, res: Response) => {
  try {
    const file = extractUploadedFile(req);
    if (!file) {
      res.status(400).json({ error: 'No valid file uploaded' });
      return;
    }

    const businessId = req.body.businessId || 'general';
    const type = req.body.type || 'general';
    const timestamp = Date.now();
    const fileName = `${type}/${businessId}/${timestamp}-${file.name}`;

    const fileUrl = await uploadFile(fileName, file.data, file.mimetype);

    logger.info(`File uploaded successfully: ${fileName}`);
    
    sendUploadResponse(res, fileUrl, { fileName });
  } catch (error) {
    logger.error('File upload error:', error);
    const msg = error instanceof Error ? error.message : 'Failed to upload file';
    const isStorageUnavailable = msg.includes('storage') || msg.includes('persistent');
    res.status(isStorageUnavailable ? 503 : 500).json({ error: msg });
  }
});

router.post('/upload/menu-item', requireAuth, async (req: Request, res: Response) => {
  try {
    const file = extractUploadedFile(req);
    if (!file) {
      res.status(400).json({ error: 'No valid file uploaded' });
      return;
    }
    const businessId = req.body.businessId || 'general';
    const timestamp = Date.now();
    const fileName = `menu-items/${businessId}/${timestamp}-${file.name}`;
    const fileUrl = await uploadFile(fileName, file.data, file.mimetype);
    sendUploadResponse(res, fileUrl);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Failed to upload menu item image';
    const isStorageUnavailable = msg.includes('storage') || msg.includes('persistent');
    res.status(isStorageUnavailable ? 503 : 500).json({ error: msg });
  }
});

router.post('/upload/product', requireAuth, async (req: Request, res: Response) => {
  try {
    const file = extractUploadedFile(req);
    if (!file) {
      res.status(400).json({ error: 'No valid file uploaded' });
      return;
    }
    const businessId = req.body.businessId || 'general';
    const timestamp = Date.now();
    const fileName = `products/${businessId}/${timestamp}-${file.name}`;
    const fileUrl = await uploadFile(fileName, file.data, file.mimetype);
    sendUploadResponse(res, fileUrl);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Failed to upload product image';
    const isStorageUnavailable = msg.includes('storage') || msg.includes('persistent');
    res.status(isStorageUnavailable ? 503 : 500).json({ error: msg });
  }
});

router.post('/upload/service', requireAuth, async (req: Request, res: Response) => {
  try {
    const file = extractUploadedFile(req);
    if (!file) {
      res.status(400).json({ error: 'No valid file uploaded' });
      return;
    }
    const businessId = req.body.businessId || 'general';
    const timestamp = Date.now();
    const fileName = `services/${businessId}/${timestamp}-${file.name}`;
    const fileUrl = await uploadFile(fileName, file.data, file.mimetype);
    sendUploadResponse(res, fileUrl);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Failed to upload service image';
    const isStorageUnavailable = msg.includes('storage') || msg.includes('persistent');
    res.status(isStorageUnavailable ? 503 : 500).json({ error: msg });
  }
});

router.post('/upload/rental', requireAuth, async (req: Request, res: Response) => {
  try {
    const file = extractUploadedFile(req);
    if (!file) {
      res.status(400).json({ error: 'No valid file uploaded' });
      return;
    }
    const businessId = req.body.businessId || 'general';
    const timestamp = Date.now();
    const fileName = `rentals/${businessId}/${timestamp}-${file.name}`;
    const fileUrl = await uploadFile(fileName, file.data, file.mimetype);
    sendUploadResponse(res, fileUrl);
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Failed to upload rental image';
    const isStorageUnavailable = msg.includes('storage') || msg.includes('persistent');
    res.status(isStorageUnavailable ? 503 : 500).json({ error: msg });
  }
});

export default router;
