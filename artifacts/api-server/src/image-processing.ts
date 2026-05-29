/**
 * Image optimisation pipeline.
 *
 * Converts uploaded images to WebP and produces size-appropriate variants:
 *   thumbnail  – 240×240 px cover-crop  (menu/product/business grids)
 *   card       – ≤800 px wide           (listing cards, menu detail)
 *   banner     – ≤1200 px wide          (events, hero covers)
 *   logo       – ≤400 px wide           (business logos — preserve aspect)
 *
 * The pipeline is intentionally fault-tolerant: if sharp is unavailable
 * (e.g. build scripts not yet approved) the helpers fall back to the
 * original buffer so uploads never break.
 */

import { logger } from "./logger";

type Variant = "thumbnail" | "card" | "banner" | "logo";

export interface ProcessedImage {
  buffer: Buffer;
  contentType: "image/webp";
}

export interface ProcessingResult {
  main: ProcessedImage;
  thumbnail?: ProcessedImage;
}

// Upload types that produce both a card-sized main image and a thumbnail.
const CARD_WITH_THUMB_TYPES = new Set([
  "menu-item",
  "product",
  "deal-image",
  "happy-hour",
]);

// Upload types that produce a logo-sized main image and a thumbnail.
const LOGO_WITH_THUMB_TYPES = new Set([
  "business-logo",
  "chef-photo",
  "manager-photo",
  "profile",
]);

// Upload types that produce a wide banner (no separate thumbnail).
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

async function resizeToVariant(
  buffer: Buffer,
  variant: Variant,
): Promise<Buffer> {
  // Dynamic import keeps the module optional — if the native binary is missing
  // we log a warning and return the original buffer unchanged.
  let sharp: typeof import("sharp");
  try {
    sharp = (await import("sharp")).default as unknown as typeof import("sharp");
  } catch (e) {
    logger.warn("[image-processing] sharp not available, skipping resize", { error: String(e) });
    return buffer;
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
    logger.warn("[image-processing] resize failed, falling back to original", { variant, error: String(e) });
    return buffer;
  }
}

/**
 * Process an uploaded image buffer through the optimisation pipeline.
 *
 * @param buffer      Raw upload buffer
 * @param contentType MIME type of the upload (e.g. "image/jpeg")
 * @param uploadType  Logical upload category (e.g. "menu-item", "business-logo")
 * @returns           Processed main image and optional thumbnail
 */
export async function processUploadedImage(
  buffer: Buffer,
  contentType: string,
  uploadType: string,
): Promise<ProcessingResult> {
  // Only process raster images — skip videos, documents, WebP that are already optimal
  const processable = ["image/jpeg", "image/jpg", "image/png", "image/gif", "image/heic", "image/heif", "image/tiff", "image/bmp"];
  if (!processable.includes(contentType)) {
    // Already WebP or not a raster image — return unchanged
    return {
      main: { buffer, contentType: "image/webp" },
    };
  }

  const mainVariant = variantForUploadType(uploadType);
  const mainBuffer = await resizeToVariant(buffer, mainVariant);

  let thumbnail: ProcessedImage | undefined;
  if (needsThumbnail(uploadType)) {
    const thumbBuffer = await resizeToVariant(buffer, "thumbnail");
    thumbnail = { buffer: thumbBuffer, contentType: "image/webp" };
  }

  return {
    main: { buffer: mainBuffer, contentType: "image/webp" },
    thumbnail,
  };
}
