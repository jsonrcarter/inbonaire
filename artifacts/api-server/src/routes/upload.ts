
import { Request, Response, Router } from 'express';
import { uploadToFirebaseStorage } from '../firebase';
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

    const fileUrl = await uploadToFirebaseStorage(fileName, file.data, file.mimetype);

    logger.info(`File uploaded successfully: ${fileName}`);
    
    res.status(200).json({ success: true, url: fileUrl, fileName });
  } catch (error) {
    logger.error('File upload error:', error);
    res.status(500).json({ error: 'Failed to upload file' });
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
    const fileUrl = await uploadToFirebaseStorage(fileName, file.data, file.mimetype);
    res.status(200).json({ success: true, url: fileUrl });
  } catch (error) {
    res.status(500).json({ error: 'Failed to upload menu item image' });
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
    const fileUrl = await uploadToFirebaseStorage(fileName, file.data, file.mimetype);
    res.status(200).json({ success: true, url: fileUrl });
  } catch (error) {
    res.status(500).json({ error: 'Failed to upload product image' });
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
    const fileUrl = await uploadToFirebaseStorage(fileName, file.data, file.mimetype);
    res.status(200).json({ success: true, url: fileUrl });
  } catch (error) {
    res.status(500).json({ error: 'Failed to upload service image' });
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
    const fileUrl = await uploadToFirebaseStorage(fileName, file.data, file.mimetype);
    res.status(200).json({ success: true, url: fileUrl });
  } catch (error) {
    res.status(500).json({ error: 'Failed to upload rental image' });
  }
});

export default router;
