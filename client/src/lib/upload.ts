export async function uploadToServer(file: File, type?: string, businessId?: string | number): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  if (type) formData.append('type', type);
  if (businessId) formData.append('businessId', String(businessId));

  const response = await fetch('/api/upload', {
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

export async function uploadToFirebase(file: File, path: string): Promise<string> {
  const parts = path.split("/");
  let category = "general";
  let businessId: string | undefined;

  if (parts.length >= 2) {
    category = parts[0];
    businessId = parts[1];
  } else if (parts.length === 1) {
    category = parts[0];
  }

  return uploadToServer(file, category, businessId);
}

export async function deleteFromServer(_imageUrl: string): Promise<void> {
  return;
}
