import { useState, useCallback } from "react";
import { storage, ensureFirebaseAuth } from "@/lib/firebase";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";

interface UploadResponse {
  uploadURL: string;
  objectPath: string;
  metadata: {
    name: string;
    size: number;
    contentType: string;
  };
}

interface UseUploadOptions {
  onSuccess?: (response: UploadResponse) => void;
  onError?: (error: Error) => void;
}

export function useUpload(options: UseUploadOptions = {}) {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [progress, setProgress] = useState(0);

  const uploadFile = useCallback(
    async (file: File): Promise<UploadResponse | null> => {
      setIsUploading(true);
      setError(null);
      setProgress(0);

      try {
        if (!storage) throw new Error("Firebase Storage not initialized");
        await ensureFirebaseAuth();

        setProgress(10);
        const ext = file.name.split('.').pop()?.toLowerCase() || 'bin';
        const uniqueName = `uploads/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
        const storageRef = ref(storage, uniqueName);

        setProgress(30);
        await uploadBytes(storageRef, file, { contentType: file.type || "application/octet-stream" });

        setProgress(80);
        const downloadURL = await getDownloadURL(storageRef);

        setProgress(100);

        const response: UploadResponse = {
          uploadURL: downloadURL,
          objectPath: downloadURL,
          metadata: {
            name: file.name,
            size: file.size,
            contentType: file.type || "application/octet-stream",
          },
        };

        options.onSuccess?.(response);
        return response;
      } catch (err) {
        const error = err instanceof Error ? err : new Error("Upload failed");
        setError(error);
        options.onError?.(error);
        return null;
      } finally {
        setIsUploading(false);
      }
    },
    [options]
  );

  const getUploadParameters = useCallback(
    async (file: any): Promise<{ method: "PUT"; url: string; headers?: Record<string, string> }> => {
      throw new Error("Use uploadFile directly instead of getUploadParameters");
    },
    []
  );

  return {
    uploadFile,
    getUploadParameters,
    isUploading,
    error,
    progress,
  };
}
