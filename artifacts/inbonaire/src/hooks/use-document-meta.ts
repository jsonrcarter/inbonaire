import { useEffect } from 'react';

const DEFAULT_TITLE = 'inBonaire - Local Marketplace & Community for Bonaire';
const DEFAULT_DESCRIPTION =
  'Discover and support local businesses in Bonaire. Order food, shop local, find services, book events, and explore the island — all in one place.';
const DEFAULT_OG_IMAGE = 'https://inbonaire.com/opengraph.jpg';
const DEFAULT_OG_URL = 'https://inbonaire.com/';
const SITE_NAME = 'inBonaire';

export interface DocumentMetaOptions {
  title?: string;
  description?: string;
  ogImage?: string;
  ogUrl?: string;
  ogType?: string;
  canonicalUrl?: string;
}

type Restore = () => void;

function setAttr(
  selector: string,
  attrName: string,
  attrValue: string,
  content: string,
): Restore {
  let el = document.querySelector<HTMLElement>(selector);
  let created = false;
  if (!el) {
    const tagName = selector.startsWith('link') ? 'link' : 'meta';
    el = document.createElement(tagName);
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
    created = true;
  }
  const prev = el.getAttribute('content') || el.getAttribute('href') || '';
  const isLink = el.tagName.toLowerCase() === 'link';
  isLink
    ? el.setAttribute('href', content)
    : el.setAttribute('content', content);

  return () => {
    if (created) {
      el!.parentNode?.removeChild(el!);
    } else {
      isLink
        ? el!.setAttribute('href', prev)
        : el!.setAttribute('content', prev);
    }
  };
}

export function useDocumentMeta(options: DocumentMetaOptions) {
  const { title, description, ogImage, ogUrl, ogType, canonicalUrl } = options;

  useEffect(() => {
    const pageTitle = title
      ? `${title} | ${SITE_NAME}`
      : DEFAULT_TITLE;
    const pageDescription = description ?? DEFAULT_DESCRIPTION;
    const pageOgImage = ogImage ?? DEFAULT_OG_IMAGE;
    const pageOgUrl = ogUrl ?? DEFAULT_OG_URL;
    const pageOgType = ogType ?? 'website';

    const prevTitle = document.title;
    document.title = pageTitle;

    const restores: Restore[] = [
      setAttr('meta[name="description"]', 'name', 'description', pageDescription),
      setAttr('meta[property="og:title"]', 'property', 'og:title', pageTitle),
      setAttr('meta[property="og:description"]', 'property', 'og:description', pageDescription),
      setAttr('meta[property="og:image"]', 'property', 'og:image', pageOgImage),
      setAttr('meta[property="og:url"]', 'property', 'og:url', pageOgUrl),
      setAttr('meta[property="og:type"]', 'property', 'og:type', pageOgType),
      setAttr('meta[name="twitter:title"]', 'name', 'twitter:title', pageTitle),
      setAttr('meta[name="twitter:description"]', 'name', 'twitter:description', pageDescription),
      setAttr('meta[name="twitter:image"]', 'name', 'twitter:image', pageOgImage),
      setAttr('link[rel="canonical"]', 'rel', 'canonical', canonicalUrl ?? pageOgUrl),
    ];

    return () => {
      document.title = prevTitle;
      restores.forEach((r) => r());
    };
  }, [title, description, ogImage, ogUrl, ogType, canonicalUrl]);
}
