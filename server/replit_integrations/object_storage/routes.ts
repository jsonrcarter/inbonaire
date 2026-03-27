import { logger } from "../../logger";
import type { Express } from "express";
import { ObjectStorageService, ObjectNotFoundError } from "./objectStorage";
import { getLocalFilePath, isUsingLocalFallback } from "../../cloud-storage";
import path from "path";
import mime from "mime-types";

interface ReplitStorageClient {
  exists(path: string): Promise<{ ok: boolean; value?: boolean }>;
  downloadAsBytes(path: string): Promise<{ ok: boolean; value?: [Buffer] }>;
}

let replitSdkClient: ReplitStorageClient | null = null;

async function getReplitSdkClient(): Promise<ReplitStorageClient | null> {
  if (replitSdkClient) return replitSdkClient;
  try {
    const { Client } = await import('@replit/object-storage');
    replitSdkClient = new Client() as ReplitStorageClient;
    return replitSdkClient;
  } catch {
    return null;
  }
}

export function registerObjectStorageRoutes(app: Express): void {
  const objectStorageService = new ObjectStorageService();

  app.post("/api/uploads/request-url", async (req, res) => {
    try {
      const { name, size, contentType } = req.body;

      if (!name) {
        return res.status(400).json({
          error: "Missing required field: name",
        });
      }

      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);

      res.json({
        uploadURL,
        objectPath,
        metadata: { name, size, contentType },
      });
    } catch (error) {
      logger.error("Error generating upload URL:", error);
      res.status(500).json({ error: "Failed to generate upload URL" });
    }
  });

  app.get("/objects/:objectPath(*)", async (req, res) => {
    const localPath = getLocalFilePath(req.path);
    if (localPath) {
      const ext = path.extname(localPath);
      const contentType = mime.lookup(ext) || "application/octet-stream";
      res.set("Content-Type", contentType);
      res.set("Cache-Control", "public, max-age=3600");
      return res.sendFile(localPath);
    }

    const objectSubPath = req.path.replace(/^\/objects\//, '');
    const privateDir = process.env.PRIVATE_OBJECT_DIR || "";
    const sdkClient = await getReplitSdkClient();
    if (sdkClient) {
      const candidatePaths = [objectSubPath];
      if (privateDir) {
        const parsed = privateDir.replace(/^\/[^/]+\//, '');
        if (parsed) {
          candidatePaths.push(`${parsed}/${objectSubPath}`);
        }
      }

      for (const candidatePath of candidatePaths) {
        try {
          const existsResult = await sdkClient.exists(candidatePath);
          if (existsResult.ok && existsResult.value) {
            const downloadResult = await sdkClient.downloadAsBytes(candidatePath);
            if (downloadResult.ok) {
              const ext = path.extname(candidatePath);
              const contentType = mime.lookup(ext) || "application/octet-stream";
              res.set("Content-Type", contentType);
              res.set("Cache-Control", "public, max-age=3600");
              return res.send(downloadResult.value[0]);
            }
          }
        } catch (sdkErr: unknown) {
          const msg = sdkErr instanceof Error ? sdkErr.message : String(sdkErr);
          logger.warn(`[ObjectStorage] Replit SDK download failed for ${candidatePath}: ${msg}`);
        }
      }
    }

    try {
      const objectFile = await objectStorageService.getObjectEntityFile(req.path);
      await objectStorageService.downloadObject(objectFile, res);
    } catch (error) {
      if (error instanceof ObjectNotFoundError) {
        return res.status(404).json({ error: "Object not found" });
      }
      logger.error("Error serving object:", error);
      return res.status(500).json({ error: "Failed to serve object" });
    }
  });
}
