import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { uploadToServer } from "@/lib/upload";
import { useUploadManager } from "@/contexts/upload-manager-context";
import { Loader2 } from "lucide-react";

interface ObjectUploaderProps {
  maxNumberOfFiles?: number;
  maxFileSize?: number;
  uploadType?: string;
  businessId?: string | number;
  onComplete?: (urls: string[]) => void;
  buttonClassName?: string;
  children: ReactNode;
}

export function ObjectUploader({
  maxNumberOfFiles = 1,
  maxFileSize = 10485760,
  uploadType = "general",
  businessId,
  onComplete,
  buttonClassName,
  children,
}: ObjectUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const uploadManager = useUploadManager();

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const limited = Array.from(files).slice(0, maxNumberOfFiles);
    const oversized = limited.find((f) => f.size > maxFileSize);
    if (oversized) {
      alert(`File "${oversized.name}" exceeds the ${Math.round(maxFileSize / 1048576)}MB size limit.`);
      return;
    }
    setUploading(true);
    try {
      let urls: string[];
      if (uploadManager) {
        urls = await Promise.all(
          limited.map((f) => uploadManager.uploadWithProgress(f, uploadType, businessId))
        );
      } else {
        urls = await Promise.all(
          limited.map((f) => uploadToServer(f, uploadType, businessId))
        );
      }
      onComplete?.(urls);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Upload failed. Please try again.";
      alert(msg);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        multiple={maxNumberOfFiles > 1}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <Button
        onClick={() => inputRef.current?.click()}
        className={buttonClassName}
        disabled={uploading}
      >
        {uploading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
        {children}
      </Button>
    </div>
  );
}
