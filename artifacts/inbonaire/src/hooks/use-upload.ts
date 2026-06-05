import { useState, useCallback, useRef } from "react";
import { uploadToServer } from "@/lib/upload";
import { useUploadManager } from "@/contexts/upload-manager-context";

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
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const uploadManager = useUploadManager();

  const uploadFile = useCallback(
    async (
      file: File,
      type?: string,
      businessId?: string | number
    ): Promise<UploadResponse | null> => {
      setIsUploading(true);
      setError(null);
      setProgress(0);

      try {
        let url: string;

        if (uploadManager) {
          url = await uploadManager.uploadWithProgress(file, type || 'general', businessId);
        } else {
          setProgress(30);
          url = await uploadToServer(file, type || 'general', businessId);
        }

        setProgress(100);

        const response: UploadResponse = {
          uploadURL: url,
          objectPath: url,
          metadata: {
            name: file.name,
            size: file.size,
            contentType: file.type || 'application/octet-stream',
          },
        };

        optionsRef.current.onSuccess?.(response);
        return response;
      } catch (err) {
        const uploadError = err instanceof Error ? err : new Error('Upload failed');
        setError(uploadError);
        optionsRef.current.onError?.(uploadError);
        throw uploadError;
      } finally {
        setIsUploading(false);
      }
    },
    [uploadManager]
  );

  const getUploadParameters = useCallback(
    async (
      _file: unknown
    ): Promise<{ method: 'PUT'; url: string; headers?: Record<string, string> }> => {
      throw new Error('Use uploadFile directly instead of getUploadParameters');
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
