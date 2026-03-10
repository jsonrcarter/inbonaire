import { useState, useEffect, useCallback, useRef } from 'react';
import { useLanguage } from '@/hooks/use-language';
import { Languages } from 'lucide-react';
import { cn } from '@/lib/utils';

const translationCache = new Map<string, string>();

let pendingBatch: { text: string; targetLanguage: string; context?: string; resolve: (v: string) => void }[] = [];
let batchTimer: ReturnType<typeof setTimeout> | null = null;

async function flushBatch() {
  if (pendingBatch.length === 0) return;
  const batch = [...pendingBatch];
  pendingBatch = [];

  const grouped = new Map<string, typeof batch>();
  batch.forEach(item => {
    const key = `${item.targetLanguage}::${item.context || ''}`;
    const group = grouped.get(key) || [];
    group.push(item);
    grouped.set(key, group);
  });

  const groupEntries = Array.from(grouped.values());
  for (const group of groupEntries) {
    const texts = group.map((g: { text: string; targetLanguage: string; context?: string; resolve: (v: string) => void }) => g.text);
    const { targetLanguage, context } = group[0];
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts, targetLanguage, sourceLanguage: 'en', context })
      });
      if (res.ok) {
        const data = await res.json();
        const translations = data.translations || texts;
        group.forEach((item: { text: string; targetLanguage: string; context?: string; resolve: (v: string) => void }, i: number) => {
          const translated = translations[i] || item.text;
          const cacheKey = `${item.text}::${targetLanguage}::${item.context || ''}`;
          translationCache.set(cacheKey, translated);
          item.resolve(translated);
        });
      } else {
        group.forEach((item: { text: string; resolve: (v: string) => void }) => item.resolve(item.text));
      }
    } catch {
      group.forEach((item: { text: string; resolve: (v: string) => void }) => item.resolve(item.text));
    }
  }
}

function queueTranslation(text: string, targetLanguage: string, context?: string): Promise<string> {
  const cacheKey = `${text}::${targetLanguage}::${context || ''}`;
  const cached = translationCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  return new Promise(resolve => {
    pendingBatch.push({ text, targetLanguage, context, resolve });
    if (batchTimer) clearTimeout(batchTimer);
    batchTimer = setTimeout(flushBatch, 80);
  });
}

interface TranslatableTextProps {
  text: string;
  context?: string;
  as?: keyof JSX.IntrinsicElements;
  className?: string;
  showToggle?: boolean;
}

export function TranslatableText({
  text,
  context,
  as: Tag = 'span',
  className,
  showToggle = true,
}: TranslatableTextProps) {
  const { language } = useLanguage();
  const [translated, setTranslated] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    if (!text || language === 'en') {
      setTranslated(null);
      return;
    }

    const cacheKey = `${text}::${language}::${context || ''}`;
    const cached = translationCache.get(cacheKey);
    if (cached) {
      setTranslated(cached);
      return;
    }

    setIsTranslating(true);
    queueTranslation(text, language, context).then(result => {
      if (mountedRef.current) {
        setTranslated(result);
        setIsTranslating(false);
      }
    });
  }, [text, language, context]);

  if (!text) return null;

  const isEnglish = language === 'en';
  const hasTranslation = translated && translated !== text && !isEnglish;
  const displayText = showOriginal || isEnglish || !hasTranslation ? text : translated;

  const TagName = Tag as any;

  return (
    <TagName className={cn(className, 'group/translate relative')}>
      {isTranslating && !hasTranslation ? (
        <span className="animate-pulse">{text}</span>
      ) : (
        displayText
      )}
      {showToggle && hasTranslation && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            setShowOriginal(!showOriginal);
          }}
          className="inline-flex items-center gap-0.5 ml-1 text-xs text-muted-foreground hover:text-primary transition-colors align-middle opacity-60 hover:opacity-100"
          title={showOriginal ? 'Show translation' : 'Show original'}
        >
          <Languages className="h-3 w-3" />
        </button>
      )}
    </TagName>
  );
}

export function useTranslatableText() {
  const { language } = useLanguage();

  const translate = useCallback(async (text: string, context?: string): Promise<string> => {
    if (!text || language === 'en') return text;
    return queueTranslation(text, language, context);
  }, [language]);

  return { translate, language };
}
