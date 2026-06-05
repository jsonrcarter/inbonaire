import { getUploadBridge } from './upload-manager-bridge';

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

export interface UploadResult {
  url: string;
  thumbnailUrl: string | null;
}

export async function uploadToServerFull(
  file: File,
  type?: string,
  businessId?: string | number,
  itemId?: string | number
): Promise<UploadResult> {
  const bridge = getUploadBridge();
  if (bridge && itemId === undefined) {
    return bridge(file, type, businessId);
  }

  const normalizedType = type ? (TYPE_MAP[type] || type) : 'banner';
  const formData = new FormData();
  formData.append('file', file);
  if (businessId) formData.append('businessId', String(businessId));
  if (itemId) formData.append('itemId', String(itemId));

  const response = await fetch(`/api/upload/${normalizedType}`, {
    method: 'POST',
    body: formData,
    credentials: 'include',
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: 'Upload failed' }));
    throw new Error(err.error || err.message || 'Upload failed');
  }

  const data = await response.json();
  return { url: data.url, thumbnailUrl: data.thumbnailUrl ?? null };
}

export async function uploadToServer(
  file: File,
  type?: string,
  businessId?: string | number
): Promise<string> {
  const bridge = getUploadBridge();
  if (bridge) {
    const result = await bridge(file, type, businessId);
    return result.url;
  }
  const result = await uploadToServerFull(file, type, businessId);
  return result.url;
}

export async function deleteFromServer(imageUrl: string): Promise<void> {
  if (!imageUrl) return;
  const response = await fetch('/api/upload/delete', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ imageUrl }),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({ message: 'Delete failed' }));
    throw new Error(err.message || 'Delete failed');
  }
}
