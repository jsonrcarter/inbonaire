import DOMPurify from 'dompurify';

const purify = DOMPurify(window);

export function sanitizeHtml(dirty: string | null | undefined): string {
  if (!dirty) return '';
  return purify.sanitize(dirty, {
    ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'br', 'p', 'ul', 'ol', 'li', 'a', 'span'],
    ALLOWED_ATTR: ['href', 'target', 'rel', 'class'],
  });
}

export function sanitizePlainText(dirty: string | null | undefined): string {
  if (!dirty) return '';
  return purify.sanitize(dirty, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
}
