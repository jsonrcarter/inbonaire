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

export async function uploadToServer(file: File, type?: string, businessId?: string | number): Promise<string> {
  const normalizedType = type ? (TYPE_MAP[type] || type) : 'banner';

  const formData = new FormData();
  formData.append('file', file);
  if (businessId) formData.append('businessId', String(businessId));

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
  return data.url;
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
