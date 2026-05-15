import { useState, useRef, useCallback, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Upload, ImagePlus, X, Loader2, CheckCircle2 } from "lucide-react";

export interface TabConfig {
  key: string;
  label: string;
  aspectHint?: "banner" | "profile" | "square";
  currentImageUrl?: string | null;
  onSave: (file: File) => Promise<void>;
}

interface TabState {
  selectedFile: File | null;
  previewUrl: string | null;
  isDragging: boolean;
  isUploading: boolean;
  uploadProgress: number;
  error: string | null;
}

const defaultTabState = (): TabState => ({
  selectedFile: null,
  previewUrl: null,
  isDragging: false,
  isUploading: false,
  uploadProgress: 0,
  error: null,
});

interface ImageUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  currentImageUrl?: string | null;
  aspectHint?: "banner" | "profile" | "square";
  onSave?: (file: File) => Promise<void>;
  tabs?: TabConfig[];
  defaultTab?: string;
}

export function ImageUploadDialog({
  open,
  onOpenChange,
  title,
  description,
  currentImageUrl,
  aspectHint = "square",
  onSave,
  tabs,
  defaultTab,
}: ImageUploadDialogProps) {
  const isTabbedMode = !!(tabs && tabs.length > 0);

  // --- Single-tab state ---
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- Tabbed mode state ---
  const [activeTab, setActiveTab] = useState<string>(
    defaultTab ?? tabs?.[0]?.key ?? ""
  );
  const [tabStates, setTabStates] = useState<Record<string, TabState>>(() => {
    if (!tabs) return {};
    return Object.fromEntries(tabs.map((t) => [t.key, defaultTabState()]));
  });
  const tabInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  // Keep a stable ref to tabStates for unmount cleanup
  const tabStatesRef = useRef(tabStates);
  useEffect(() => { tabStatesRef.current = tabStates; }, [tabStates]);

  // Derive stable first-tab key to avoid inline-array churn in effect deps
  const firstTabKey = tabs?.[0]?.key ?? "";

  // Sync activeTab when defaultTab or open changes (e.g. opening from banner vs avatar)
  useEffect(() => {
    if (open && isTabbedMode) {
      setActiveTab(defaultTab ?? firstTabKey);
    }
  }, [open, defaultTab, isTabbedMode, firstTabKey]);

  // Reset all state when dialog closes
  useEffect(() => {
    if (!open) {
      if (!isTabbedMode) {
        setSelectedFile(null);
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return null;
        });
        setError(null);
        setIsUploading(false);
        setUploadProgress(0);
      } else {
        setTabStates((prev) => {
          const next: Record<string, TabState> = {};
          for (const key of Object.keys(prev)) {
            if (prev[key].previewUrl) URL.revokeObjectURL(prev[key].previewUrl!);
            next[key] = defaultTabState();
          }
          return next;
        });
      }
    }
  }, [open, isTabbedMode]);

  // Cleanup object URLs on unmount (single-tab via previewUrl ref, tabbed via tabStatesRef)
  useEffect(() => {
    return () => {
      if (!isTabbedMode && previewUrl) URL.revokeObjectURL(previewUrl);
      Object.values(tabStatesRef.current).forEach((s) => {
        if (s.previewUrl) URL.revokeObjectURL(s.previewUrl);
      });
    };
  }, []);

  // ── Single-tab helpers ────────────────────────────────────────────────────

  const handleFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Please select an image file (JPG, PNG, GIF, or WebP)");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Image must be under 10 MB");
      return;
    }
    setError(null);
    setSelectedFile(file);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
      if (e.target) e.target.value = "";
    },
    [handleFile]
  );

  const handleSave = async () => {
    if (!selectedFile || !onSave) return;
    setIsUploading(true);
    setUploadProgress(20);
    try {
      setUploadProgress(50);
      await onSave(selectedFile);
      setUploadProgress(100);
      setTimeout(() => {
        onOpenChange(false);
      }, 400);
    } catch (err: any) {
      setError(err?.message || "Upload failed. Please try again.");
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleRemoveSelected = () => {
    setSelectedFile(null);
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setError(null);
  };

  // ── Tabbed-mode helpers ───────────────────────────────────────────────────

  const updateTabState = useCallback(
    (key: string, patch: Partial<TabState>) => {
      setTabStates((prev) => ({
        ...prev,
        [key]: { ...prev[key], ...patch },
      }));
    },
    []
  );

  const handleTabFile = useCallback(
    (key: string, file: File) => {
      if (!file.type.startsWith("image/")) {
        updateTabState(key, {
          error: "Please select an image file (JPG, PNG, GIF, or WebP)",
        });
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        updateTabState(key, { error: "Image must be under 10 MB" });
        return;
      }
      const newUrl = URL.createObjectURL(file);
      setTabStates((prev) => {
        if (prev[key]?.previewUrl) URL.revokeObjectURL(prev[key].previewUrl!);
        return {
          ...prev,
          [key]: {
            ...prev[key],
            selectedFile: file,
            previewUrl: newUrl,
            error: null,
          },
        };
      });
    },
    [updateTabState]
  );

  const handleTabDragOver = useCallback(
    (key: string, e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      updateTabState(key, { isDragging: true });
    },
    [updateTabState]
  );

  const handleTabDragLeave = useCallback(
    (key: string, e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      updateTabState(key, { isDragging: false });
    },
    [updateTabState]
  );

  const handleTabDrop = useCallback(
    (key: string, e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      updateTabState(key, { isDragging: false });
      const file = e.dataTransfer.files?.[0];
      if (file) handleTabFile(key, file);
    },
    [handleTabFile, updateTabState]
  );

  const handleTabFileInput = useCallback(
    (key: string, e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleTabFile(key, file);
      if (e.target) e.target.value = "";
    },
    [handleTabFile]
  );

  const handleTabSave = async (tabCfg: TabConfig) => {
    const ts = tabStates[tabCfg.key];
    if (!ts?.selectedFile) return;
    updateTabState(tabCfg.key, { isUploading: true, uploadProgress: 20 });
    try {
      updateTabState(tabCfg.key, { uploadProgress: 50 });
      await tabCfg.onSave(ts.selectedFile);
      updateTabState(tabCfg.key, { uploadProgress: 100 });
      setTimeout(() => {
        onOpenChange(false);
      }, 400);
    } catch (err: any) {
      updateTabState(tabCfg.key, {
        error: err?.message || "Upload failed. Please try again.",
        isUploading: false,
        uploadProgress: 0,
      });
    }
  };

  const handleTabRemoveSelected = useCallback(
    (key: string) => {
      setTabStates((prev) => {
        if (prev[key]?.previewUrl) URL.revokeObjectURL(prev[key].previewUrl!);
        return {
          ...prev,
          [key]: { ...prev[key], selectedFile: null, previewUrl: null, error: null },
        };
      });
    },
    []
  );

  // ── Shared helpers ────────────────────────────────────────────────────────

  const getPreviewAspect = (hint?: "banner" | "profile" | "square") => {
    if (hint === "banner") return "aspect-[3/1]";
    if (hint === "profile") return "aspect-square max-w-[240px] mx-auto rounded-full";
    return "aspect-square max-w-[300px] mx-auto";
  };

  const anyTabUploading = isTabbedMode
    ? Object.values(tabStates).some((s) => s.isUploading)
    : false;

  // ── Render single-tab body ────────────────────────────────────────────────

  const renderSingleBody = () => {
    const previewAspect = getPreviewAspect(aspectHint);
    const displayImage = previewUrl || currentImageUrl;
    const showingNew = !!previewUrl;

    return (
      <div className="space-y-4 py-2">
        {displayImage && (
          <div className="relative group">
            <div className={`relative overflow-hidden rounded-lg border bg-muted ${previewAspect}`}>
              <img
                src={displayImage}
                alt="Preview"
                className={`w-full h-full object-cover ${aspectHint === "profile" ? "rounded-full" : ""}`}
              />
              {showingNew && (
                <div className="absolute top-2 left-2">
                  <span className="inline-flex items-center gap-1 text-xs font-medium bg-primary text-primary-foreground px-2 py-1 rounded-full">
                    <CheckCircle2 className="h-3 w-3" />
                    New photo
                  </span>
                </div>
              )}
            </div>
            {showingNew && !isUploading && (
              <Button
                variant="destructive"
                size="icon"
                className="absolute top-2 right-2 h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={handleRemoveSelected}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        )}

        {!previewUrl && (
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`
              relative cursor-pointer rounded-lg border-2 border-dashed transition-all duration-200
              ${isDragging
                ? "border-primary bg-primary/5 scale-[1.02]"
                : "border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50"
              }
              ${displayImage ? "py-6" : "py-10"}
            `}
          >
            <div className="flex flex-col items-center gap-3 text-center px-4">
              <div className={`rounded-full p-3 transition-colors ${isDragging ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                <Upload className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-medium">
                  {isDragging ? "Drop your image here" : "Drag & drop an image here"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  or click to browse from your device
                </p>
              </div>
              <p className="text-xs text-muted-foreground">
                JPG, PNG, GIF, or WebP up to 10 MB
              </p>
            </div>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          onChange={handleFileInput}
          className="hidden"
        />

        {previewUrl && !isUploading && (
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="mr-2 h-4 w-4" />
            Choose a different image
          </Button>
        )}

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
            <X className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isUploading && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Uploading your photo...</span>
            </div>
            <Progress value={uploadProgress} className="h-2" />
          </div>
        )}
      </div>
    );
  };

  // ── Render one tab's body ─────────────────────────────────────────────────

  const renderTabBody = (tabCfg: TabConfig) => {
    const ts = tabStates[tabCfg.key] ?? defaultTabState();
    const hint = tabCfg.aspectHint ?? "square";
    const previewAspect = getPreviewAspect(hint);
    const displayImage = ts.previewUrl || tabCfg.currentImageUrl;
    const showingNew = !!ts.previewUrl;

    return (
      <div className="space-y-4">
        {displayImage && (
          <div className="relative group">
            <div className={`relative overflow-hidden rounded-lg border bg-muted ${previewAspect}`}>
              <img
                src={displayImage}
                alt="Preview"
                className={`w-full h-full object-cover ${hint === "profile" ? "rounded-full" : ""}`}
              />
              {showingNew && (
                <div className="absolute top-2 left-2">
                  <span className="inline-flex items-center gap-1 text-xs font-medium bg-primary text-primary-foreground px-2 py-1 rounded-full">
                    <CheckCircle2 className="h-3 w-3" />
                    New photo
                  </span>
                </div>
              )}
            </div>
            {showingNew && !ts.isUploading && (
              <Button
                variant="destructive"
                size="icon"
                className="absolute top-2 right-2 h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={() => handleTabRemoveSelected(tabCfg.key)}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        )}

        {!ts.previewUrl && (
          <div
            onDragOver={(e) => handleTabDragOver(tabCfg.key, e)}
            onDragLeave={(e) => handleTabDragLeave(tabCfg.key, e)}
            onDrop={(e) => handleTabDrop(tabCfg.key, e)}
            onClick={() => tabInputRefs.current[tabCfg.key]?.click()}
            className={`
              relative cursor-pointer rounded-lg border-2 border-dashed transition-all duration-200
              ${ts.isDragging
                ? "border-primary bg-primary/5 scale-[1.02]"
                : "border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50"
              }
              ${displayImage ? "py-6" : "py-10"}
            `}
          >
            <div className="flex flex-col items-center gap-3 text-center px-4">
              <div className={`rounded-full p-3 transition-colors ${ts.isDragging ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                <Upload className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-medium">
                  {ts.isDragging ? "Drop your image here" : "Drag & drop an image here"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  or click to browse from your device
                </p>
              </div>
              <p className="text-xs text-muted-foreground">
                JPG, PNG, GIF, or WebP up to 10 MB
              </p>
            </div>
          </div>
        )}

        <input
          ref={(el) => { tabInputRefs.current[tabCfg.key] = el; }}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          onChange={(e) => handleTabFileInput(tabCfg.key, e)}
          className="hidden"
        />

        {ts.previewUrl && !ts.isUploading && (
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => tabInputRefs.current[tabCfg.key]?.click()}
          >
            <Upload className="mr-2 h-4 w-4" />
            Choose a different image
          </Button>
        )}

        {ts.error && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
            <X className="h-4 w-4 shrink-0" />
            <span>{ts.error}</span>
          </div>
        )}

        {ts.isUploading && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Uploading your photo...</span>
            </div>
            <Progress value={ts.uploadProgress} className="h-2" />
          </div>
        )}
      </div>
    );
  };

  // ── Render ────────────────────────────────────────────────────────────────

  const activeTabCfg = isTabbedMode ? tabs!.find((t) => t.key === activeTab) : undefined;
  const activeTabState = activeTabCfg ? (tabStates[activeTabCfg.key] ?? defaultTabState()) : undefined;

  return (
    <Dialog open={open} onOpenChange={anyTabUploading || isUploading ? undefined : onOpenChange}>
      <DialogContent className="sm:max-w-[520px]" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ImagePlus className="h-5 w-5 text-primary" />
            {title}
          </DialogTitle>
          {!isTabbedMode && description && (
            <DialogDescription>{description}</DialogDescription>
          )}
        </DialogHeader>

        {isTabbedMode ? (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="w-full mb-2">
              {tabs!.map((t) => (
                <TabsTrigger
                  key={t.key}
                  value={t.key}
                  disabled={anyTabUploading}
                  className="flex-1"
                >
                  {t.label}
                </TabsTrigger>
              ))}
            </TabsList>
            {tabs!.map((t) => (
              <TabsContent key={t.key} value={t.key} className="mt-0 py-2">
                {renderTabBody(t)}
              </TabsContent>
            ))}
          </Tabs>
        ) : (
          renderSingleBody()
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isTabbedMode ? anyTabUploading : isUploading}
          >
            Cancel
          </Button>
          <Button
            onClick={isTabbedMode && activeTabCfg ? () => handleTabSave(activeTabCfg) : handleSave}
            disabled={
              isTabbedMode
                ? (!activeTabState?.selectedFile || anyTabUploading)
                : (!selectedFile || isUploading)
            }
          >
            {(isTabbedMode ? activeTabState?.isUploading : isUploading) ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Photo"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
