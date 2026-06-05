import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { registerUploadBridge, unregisterUploadBridge } from '@/lib/upload-manager-bridge';
import type { BridgeUploadResult } from '@/lib/upload-manager-bridge';

export type UploadStatus = 'uploading' | 'complete' | 'failed';

export interface UploadEntry {
  id: string;
  fileName: string;
  progress: number;
  status: UploadStatus;
}

interface UploadManagerContextValue {
  uploads: UploadEntry[];
  uploadWithProgress: (file: File, type?: string, businessId?: string | number) => Promise<string>;
  showTip: boolean;
  dismissTip: () => void;
}

const UploadManagerContext = createContext<UploadManagerContextValue | null>(null);

export function useUploadManager() {
  return useContext(UploadManagerContext);
}

const TIP_KEY = 'inbonaire_upload_tip_dismissed';

const TYPE_MAP: Record<string, string> = {
  'profile-pictures': 'profile',
  'banner-images': 'banner',
  'business-logos': 'business-logo',
  'business-covers': 'business-cover',
  'chef-photos': 'chef-photo',
  'manager-photos': 'manager-photo',
  'menu-items': 'menu-item',
  'products': 'product',
  'services': 'service',
  'rentals': 'rental',
  'special-offers': 'deal-image',
  'events': 'event-image',
  'event-images': 'event-image',
  'poster-ads': 'poster-ad',
  'review-media': 'review-media',
  'gallery': 'gallery',
  'general': 'general',
  'admin-content': 'admin-content',
  'support-attachments': 'support-attachments',
};

export function UploadManagerProvider({ children }: { children: React.ReactNode }) {
  const [uploads, setUploads] = useState<UploadEntry[]>([]);
  const [showTip, setShowTip] = useState(false);

  useEffect(() => {
    const hasActive = uploads.some(u => u.status === 'uploading');
    if (!hasActive) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [uploads]);

  const dismissTip = useCallback(() => {
    localStorage.setItem(TIP_KEY, '1');
    setShowTip(false);
  }, []);

  const uploadFull = useCallback(
    (file: File, type = 'general', businessId?: string | number): Promise<BridgeUploadResult> => {
      const id = `up-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const normalizedType = TYPE_MAP[type] ?? type;

      if (!localStorage.getItem(TIP_KEY)) {
        setShowTip(true);
      }

      setUploads(prev => [...prev, { id, fileName: file.name, progress: 0, status: 'uploading' }]);

      const formData = new FormData();
      formData.append('file', file);
      if (businessId !== undefined) formData.append('businessId', String(businessId));

      return new Promise<BridgeUploadResult>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `/api/upload/${normalizedType}`, true);
        xhr.withCredentials = true;

        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            const pct = Math.min(95, Math.round((e.loaded / e.total) * 95));
            setUploads(prev => prev.map(u => u.id === id ? { ...u, progress: pct } : u));
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const data = JSON.parse(xhr.responseText) as { url: string; thumbnailUrl?: string | null };
              setUploads(prev =>
                prev.map(u => u.id === id ? { ...u, progress: 100, status: 'complete' } : u)
              );
              setTimeout(() => setUploads(prev => prev.filter(u => u.id !== id)), 3000);
              resolve({ url: data.url, thumbnailUrl: data.thumbnailUrl ?? null });
            } catch {
              setUploads(prev => prev.map(u => u.id === id ? { ...u, status: 'failed' } : u));
              setTimeout(() => setUploads(prev => prev.filter(u => u.id !== id)), 5000);
              reject(new Error('Upload response parse error'));
            }
          } else {
            setUploads(prev => prev.map(u => u.id === id ? { ...u, status: 'failed' } : u));
            setTimeout(() => setUploads(prev => prev.filter(u => u.id !== id)), 5000);
            try {
              const err = JSON.parse(xhr.responseText) as { error?: string; message?: string };
              reject(new Error(err.error || err.message || 'Upload failed'));
            } catch {
              reject(new Error('Upload failed'));
            }
          }
        };

        xhr.onerror = () => {
          setUploads(prev => prev.map(u => u.id === id ? { ...u, status: 'failed' } : u));
          setTimeout(() => setUploads(prev => prev.filter(u => u.id !== id)), 5000);
          reject(new Error('Network error during upload'));
        };

        xhr.send(formData);
      });
    },
    []
  );

  const uploadWithProgress = useCallback(
    async (file: File, type?: string, businessId?: string | number): Promise<string> => {
      const result = await uploadFull(file, type, businessId);
      return result.url;
    },
    [uploadFull]
  );

  useEffect(() => {
    registerUploadBridge(uploadFull);
    return () => unregisterUploadBridge();
  }, [uploadFull]);

  return (
    <UploadManagerContext.Provider value={{ uploads, uploadWithProgress, showTip, dismissTip }}>
      {children}
    </UploadManagerContext.Provider>
  );
}
