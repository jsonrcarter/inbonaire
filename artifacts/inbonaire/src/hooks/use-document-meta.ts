import { useEffect } from 'react';

export const SEO_DEFAULTS = {
  title: 'inBonaire - Local Marketplace & Community for Bonaire',
  description:
    'Discover and support local businesses in Bonaire. Order food, shop local, find services, book events, and explore the island — all in one place.',
  ogImage: 'https://inbonaire.com/opengraph.jpg',
  ogUrl: 'https://inbonaire.com/',
  ogType: 'website' as const,
  canonical: 'https://inbonaire.com/',
} as const;

export interface DocumentMetaOptions {
  title?: string;
  description?: string;
  ogImage?: string;
  ogUrl?: string;
  ogType?: string;
  canonicalUrl?: string;
}

function setElContent(selector: string, content: string): void {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return;
  const isLink = el.tagName.toLowerCase() === 'link';
  isLink ? el.setAttribute('href', content) : el.setAttribute('content', content);
}

function restoreDefaults(): void {
  document.title = SEO_DEFAULTS.title;
  setElContent('meta[name="description"]', SEO_DEFAULTS.description);
  setElContent('meta[property="og:title"]', SEO_DEFAULTS.title);
  setElContent('meta[property="og:description"]', SEO_DEFAULTS.description);
  setElContent('meta[property="og:image"]', SEO_DEFAULTS.ogImage);
  setElContent('meta[property="og:url"]', SEO_DEFAULTS.ogUrl);
  setElContent('meta[property="og:type"]', SEO_DEFAULTS.ogType);
  setElContent('meta[name="twitter:title"]', SEO_DEFAULTS.title);
  setElContent('meta[name="twitter:description"]', SEO_DEFAULTS.description);
  setElContent('meta[name="twitter:image"]', SEO_DEFAULTS.ogImage);
  setElContent('link[rel="canonical"]', SEO_DEFAULTS.canonical);
}

export function useDocumentMeta(options: DocumentMetaOptions) {
  const { title, description, ogImage, ogUrl, ogType, canonicalUrl } = options;

  useEffect(() => {
    const pageTitle = title
      ? `${title} | inBonaire`
      : SEO_DEFAULTS.title;
    const pageDescription = description ?? SEO_DEFAULTS.description;
    const pageOgImage = ogImage ?? SEO_DEFAULTS.ogImage;
    const pageOgUrl = ogUrl ?? SEO_DEFAULTS.ogUrl;
    const pageOgType = ogType ?? SEO_DEFAULTS.ogType;
    const pageCanonical = canonicalUrl ?? pageOgUrl;

    document.title = pageTitle;
    setElContent('meta[name="description"]', pageDescription);
    setElContent('meta[property="og:title"]', pageTitle);
    setElContent('meta[property="og:description"]', pageDescription);
    setElContent('meta[property="og:image"]', pageOgImage);
    setElContent('meta[property="og:url"]', pageOgUrl);
    setElContent('meta[property="og:type"]', pageOgType);
    setElContent('meta[name="twitter:title"]', pageTitle);
    setElContent('meta[name="twitter:description"]', pageDescription);
    setElContent('meta[name="twitter:image"]', pageOgImage);
    setElContent('link[rel="canonical"]', pageCanonical);

    return restoreDefaults;
  }, [title, description, ogImage, ogUrl, ogType, canonicalUrl]);
}
