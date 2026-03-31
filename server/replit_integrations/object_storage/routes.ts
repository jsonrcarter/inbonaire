import type { Express } from "express";
import { ObjectStorageService, ObjectNotFoundError } from "./objectStorage";
import { logger } from "../../logger";

const objectStorage = new ObjectStorageService();

export function registerObjectStorageRoutes(app: Express): void {
  app.get("/objects/:objectPath(*)", async (req, res) => {
    const timeoutMs = 3000;
    const timeout = setTimeout(() => {
      if (!res.headersSent) {
        logger.debug(`[ObjectStorage] Timeout retrieving: /objects/${req.params.objectPath}`);
        res.status(404).json({ error: "Image not found. Please re-upload this image." });
      }
    }, timeoutMs);

    try {
      const objectPath = `/objects/${req.params.objectPath}`;
      const file = await objectStorage.getObjectEntityFile(objectPath);
      const [metadata] = await file.getMetadata();
      clearTimeout(timeout);
      if (res.headersSent) return;

      const contentType = metadata.contentType || "application/octet-stream";
      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      file.createReadStream()
        .on("error", () => {
          if (!res.headersSent) {
            res.status(404).json({ error: "Image not found. Please re-upload this image." });
          }
        })
        .pipe(res);
    } catch (error: any) {
      clearTimeout(timeout);
      if (res.headersSent) return;
      logger.debug(`[ObjectStorage] File not found: /objects/${req.params.objectPath}`);
      res.status(404).json({ error: "Image not found. Please re-upload this image." });
    }
  });
}
