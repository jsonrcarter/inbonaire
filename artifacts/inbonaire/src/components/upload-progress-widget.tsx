import { useEffect, useRef, useState } from 'react';
import { useUploadManager } from '@/contexts/upload-manager-context';
import type { UploadEntry } from '@/contexts/upload-manager-context';
import { CheckCircle2, XCircle, Upload, ChevronDown, ChevronUp } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useLanguage } from '@/hooks/use-language';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

function UploadTipDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const [dontShow, setDontShow] = useState(false);

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className="rounded-full bg-primary/10 p-2 shrink-0">
              <Upload className="w-5 h-5 text-primary" />
            </div>
            <DialogTitle className="text-base">{t('upload.manager.tipTitle')}</DialogTitle>
          </div>
          <DialogDescription>{t('upload.manager.tipBody')}</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2 mt-2">
          <Checkbox
            id="upload-tip-dont-show"
            checked={dontShow}
            onCheckedChange={v => setDontShow(Boolean(v))}
          />
          <label
            htmlFor="upload-tip-dont-show"
            className="text-sm text-muted-foreground cursor-pointer select-none"
          >
            {t('upload.manager.dontShowAgain')}
          </label>
        </div>
        <Button className="w-full mt-3" onClick={onClose}>
          {t('upload.manager.gotIt')}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

export function UploadProgressWidget() {
  const ctx = useUploadManager();
  const { t } = useLanguage();
  const { toast } = useToast();
  const [minimized, setMinimized] = useState(false);
  const prevRef = useRef<UploadEntry[]>([]);

  useEffect(() => {
    if (!ctx) return;
    const prev = prevRef.current;
    ctx.uploads.forEach(item => {
      const prevItem = prev.find(p => p.id === item.id);
      if (!prevItem) return;
      if (prevItem.status === 'uploading' && item.status === 'complete') {
        toast({
          title: t('upload.manager.allDone'),
          description: item.fileName,
        });
      }
      if (prevItem.status === 'uploading' && item.status === 'failed') {
        toast({
          title: t('upload.manager.failed'),
          description: item.fileName,
          variant: 'destructive',
        });
      }
    });
    prevRef.current = ctx.uploads;
  }, [ctx?.uploads]);

  if (!ctx) return null;
  const { uploads, showTip, dismissTip } = ctx;

  if (uploads.length === 0 && !showTip) return null;

  const activeCount = uploads.filter(u => u.status === 'uploading').length;
  const allDone = activeCount === 0 && uploads.length > 0;

  return (
    <>
      <UploadTipDialog open={showTip} onClose={dismissTip} />
      {uploads.length > 0 && (
        <div className="fixed bottom-20 right-4 z-[60] w-72 rounded-xl shadow-2xl border bg-background overflow-hidden">
          <div
            role="button"
            tabIndex={0}
            className="flex items-center justify-between px-4 py-2.5 bg-muted/60 cursor-pointer select-none"
            onClick={() => setMinimized(m => !m)}
            onKeyDown={e => e.key === 'Enter' && setMinimized(m => !m)}
          >
            <div className="flex items-center gap-2">
              <Upload className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium">
                {allDone
                  ? t('upload.manager.allDone')
                  : `${t('upload.manager.uploading')} (${activeCount})`}
              </span>
            </div>
            {minimized
              ? <ChevronDown className="w-4 h-4 text-muted-foreground" />
              : <ChevronUp className="w-4 h-4 text-muted-foreground" />}
          </div>
          {!minimized && (
            <div className="px-4 py-3 space-y-3 max-h-56 overflow-y-auto">
              {uploads.map(item => (
                <div key={item.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground truncate flex-1">
                      {item.fileName}
                    </span>
                    {item.status === 'complete' && (
                      <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                    )}
                    {item.status === 'failed' && (
                      <XCircle className="w-4 h-4 text-destructive shrink-0" />
                    )}
                    {item.status === 'uploading' && (
                      <span className="text-xs tabular-nums text-muted-foreground shrink-0">
                        {item.progress}%
                      </span>
                    )}
                  </div>
                  <Progress
                    value={item.progress}
                    className={cn('h-1.5', {
                      '[&>div]:bg-green-500': item.status === 'complete',
                      '[&>div]:bg-destructive': item.status === 'failed',
                    })}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
