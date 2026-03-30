import { storage } from './storage';
import { deleteFirebaseStorageFile } from './firebase';
import { logger } from './logger';

const FIVE_MINUTES = 5 * 60 * 1000;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

async function runAlbumAutoCreationJob() {
  logger.info('[VibesJobs] Running album auto-creation check');

  try {
    const eventsNeedingAlbum = await storage.getEventsNeedingAlbum();
    logger.info(`[VibesJobs] Found ${eventsNeedingAlbum.length} event(s) needing album creation`);

    for (const event of eventsNeedingAlbum) {
      try {
        const endDate = event.endDate ? new Date(event.endDate) : new Date(new Date(event.startDate).getTime() + 24 * 60 * 60 * 1000);
        const expiresAt = new Date(endDate.getTime() + THIRTY_DAYS_MS);

        await storage.createEventAlbum({
          eventId: event.id,
          status: 'LIVE',
          visibility: 'PUBLIC',
          openedAt: new Date(),
          expiresAt,
          autoDeleteAt: expiresAt,
          coverPhotoUrl: event.imageUrl || null,
          closedAt: null,
        });

        logger.info(`[VibesJobs] Created album for event ${event.id} (${event.title})`);
      } catch (eventError) {
        logger.error(`[VibesJobs] Error creating album for event ${event.id}:`, eventError);
      }
    }
  } catch (error) {
    logger.error('[VibesJobs] Album auto-creation job failed:', error);
  }
}

async function runAlbumArchiveJob() {
  logger.info('[VibesJobs] Running album archive check');

  try {
    const albumsToArchive = await storage.getAlbumsToArchive();
    logger.info(`[VibesJobs] Found ${albumsToArchive.length} album(s) to archive`);

    for (const { album } of albumsToArchive) {
      try {
        await storage.archiveAlbum(album.id);

        logger.info(`[VibesJobs] Archived album ${album.id}`);
      } catch (archiveError) {
        logger.error(`[VibesJobs] Error archiving album ${album.id}:`, archiveError);
      }
    }
  } catch (error) {
    logger.error('[VibesJobs] Album archive job failed:', error);
  }
}

async function runAlbumCleanupJob() {
  logger.info('[VibesJobs] Running expired album cleanup');

  try {
    const expiredAlbums = await storage.getExpiredAlbums();
    logger.info(`[VibesJobs] Found ${expiredAlbums.length} expired album(s) to delete`);

    for (const album of expiredAlbums) {
      try {
        const storageKeys = await storage.deleteAlbumAndPhotos(album.id);

        for (const key of storageKeys) {
          try {
            await deleteFirebaseStorageFile(key);
          } catch (deleteError) {
            logger.warn(`[VibesJobs] Failed to delete storage file ${key}:`, deleteError);
          }
        }

        await storage.finalizeAlbumDeletion(album.id);

        logger.info(`[VibesJobs] Deleted expired album ${album.id} and ${storageKeys.length} photo(s)`);
      } catch (albumError) {
        logger.error(`[VibesJobs] Error deleting expired album ${album.id}:`, albumError);
      }
    }
  } catch (error) {
    logger.error('[VibesJobs] Album cleanup job failed:', error);
  }
}

async function runAllVibesJobs() {
  await runAlbumAutoCreationJob();
  await runAlbumArchiveJob();
  await runAlbumCleanupJob();
}

export function startVibesJobs() {
  setTimeout(runAllVibesJobs, 60_000);
  setInterval(runAllVibesJobs, FIVE_MINUTES);
  logger.info('[VibesJobs] Vibes album auto-creation, archive, and cleanup scheduler started (every 5 minutes)');
}
