/**
 * Image optimisation pipeline.
 *
 * Converts uploaded raster images to WebP and produces size-appropriate variants:
 *   thumbnail  – 240×240 px cover-crop  (menu/product/business grids)
 *   card       – ≤800 px wide           (listing cards, menu detail)
 *   banner     – ≤1200 px wide          (events, hero covers)
 *   logo       – ≤400 px wide           (business logos — preserve aspect)
 *
 * Failure semantics
 * -----------------
 * If sharp is unavailable or throws, `wasProcessed` is false and the original
 * buffer + original content-type are returned.  The caller MUST check
 * `wasProcessed` before switching the file extension to `.webp`, so that
 * non-WebP bytes are never stored with a WebP content-type.
 */

import { logger } from "./logger";

type Variant = "thumbnail" | "card" | "banner" | "logo";

export interface ProcessedImage {
  buffer: Buffer;
  /** "image/webp" when sharp succeeded; original MIME type when it did not. */
  contentType: string;
  /** true  → buffer is resized/re-encoded WebP
   *  false → buffer is the original, untouched upload */
  wasProcessed: boolean;
}

export interface ProcessingResult {
  main: ProcessedImage;
  thumbnail?: ProcessedImage;
}

// Upload types → card-sized main image + 240px thumbnail
const CARD_WITH_THUMB_TYPES = new Set([
  "menu-item",
  "product",
  "deal-image",
  "happy-hour",
]);

// Upload types → logo-sized main image + 240px thumbnail
const LOGO_WITH_THUMB_TYPES = new Set([
  "business-logo",
  "chef-photo",
  "manager-photo",
  "profile",
]);

// Upload types → wide banner, no separate thumbnail
const BANNER_TYPES = new Set([
  "event-image",
  "business-cover",
  "banner",
  "poster-ad",
  "service",
  "rental",
]);

function variantForUploadType(uploadType: string): Variant {
  if (CARD_WITH_THUMB_TYPES.has(uploadType)) return "card";
  if (LOGO_WITH_THUMB_TYPES.has(uploadType)) return "logo";
  if (BANNER_TYPES.has(uploadType)) return "banner";
  return "card";
}

function needsThumbnail(uploadType: string): boolean {
  return CARD_WITH_THUMB_TYPES.has(uploadType) || LOGO_WITH_THUMB_TYPES.has(uploadType);
}

// All raster MIME types we resize — includes image/webp so oversized WebP
// uploads are still recompressed to target dimensions.
const RASTER_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
  "image/tiff",
  "image/bmp",
  "image/avif",
]);

/**
 * Resize a buffer to a named variant and encode as WebP.
 * Returns null when sharp is unavailable or the operation fails.
 */
async function resizeToVariant(buffer: Buffer, variant: Variant): Promise<Buffer | null> {
  let sharp: typeof import("sharp");
  try {
    sharp = (await import("sharp")).default as unknown as typeof import("sharp");
  } catch (e) {
    logger.warn("[image-processing] sharp not available, upload stored as-is", { error: String(e) });
    return null;
  }

  try {
    const instance = (sharp as any)(buffer);
    switch (variant) {
      case "thumbnail":
        return await instance
          .resize(240, 240, { fit: "cover", position: "centre" })
          .webp({ quality: 80 })
          .toBuffer();

      case "card":
        return await instance
          .resize(800, undefined, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: 85 })
          .toBuffer();

      case "banner":
        return await instance
          .resize(1200, undefined, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: 85 })
          .toBuffer();

      case "logo":
        return await instance
          .resize(400, 400, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: 88 })
          .toBuffer();
    }
  } catch (e) {
    logger.warn("[image-processing] resize failed", { variant, error: String(e) });
    return null;
  }
}

/**
 * Process an uploaded image buffer through the optimisation pipeline.
 *
 * @param buffer      Raw upload buffer (any raster format)
 * @param contentType Original MIME type (e.g. "image/jpeg", "image/webp")
 * @param uploadType  Logical upload category (e.g. "menu-item", "business-logo")
 * @returns           Processed main image and optional thumbnail.
 *                    Always safe to use — check `wasProcessed` before changing
 *                    the file extension / content-type header.
 */
export async function processUploadedImage(
  buffer: Buffer,
  contentType: string,
  uploadType: string,
): Promise<ProcessingResult> {
  // Non-raster files (video, documents) are returned unchanged.
  if (!RASTER_TYPES.has(contentType)) {
    return {
      main: { buffer, contentType, wasProcessed: false },
    };
  }

  const mainVariant = variantForUploadType(uploadType);
  const mainBuffer = await resizeToVariant(buffer, mainVariant);

  // If sharp failed, return the original bytes with the original content-type.
  // The caller will keep the original filename extension.
  if (mainBuffer === null) {
    return {
      main: { buffer, contentType, wasProcessed: false },
    };
  }

  let thumbnail: ProcessedImage | undefined;
  if (needsThumbnail(uploadType)) {
    const thumbBuffer = await resizeToVariant(buffer, "thumbnail");
    if (thumbBuffer !== null) {
      thumbnail = { buffer: thumbBuffer, contentType: "image/webp", wasProcessed: true };
    }
  }

  return {
    main: { buffer: mainBuffer, contentType: "image/webp", wasProcessed: true },
    thumbnail,
  };
}
