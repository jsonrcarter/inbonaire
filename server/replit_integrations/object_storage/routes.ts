import type { Express } from "express";

/**
 * Legacy object storage routes.
 *
 * All new uploads now go directly to Firebase Storage and return
 * permanent firebasestorage.googleapis.com / storage.googleapis.com URLs.
 * Any remaining /objects/* paths in the database are from old uploads that
 * no longer exist — they return 404 gracefully.
 */
export function registerObjectStorageRoutes(app: Express): void {
  app.get("/objects/:objectPath(*)", (_req, res) => {
    res.status(404).json({ error: "Image not found. Please re-upload this image." });
  });
}
