import { 
  createDocument, 
  getDocument, 
  updateDocument, 
  deleteDocument,
  queryDocuments,
  queryDocumentsComplex,
  getAllDocuments,
  incrementField,
  COLLECTIONS 
} from '../index';
import { 
  FirestoreEvent,
  InsertEvent,
  FirestoreTicket,
  InsertTicket,
  FirestoreVibesAlbum,
  InsertVibesAlbum,
  FirestoreVibesPhoto,
  InsertVibesPhoto,
  FirestoreChallenge,
  InsertChallenge,
  EventSchema,
  TicketSchema,
  VibesAlbumSchema,
  VibesPhotoSchema,
  ChallengeSchema
} from '../../../shared/firestore/schema';

export class EventsRepository {
  async createEvent(data: InsertEvent): Promise<string> {
    const validatedData = EventSchema.parse(data);
    return createDocument(COLLECTIONS.EVENTS, validatedData);
  }

  async getEvent(eventId: string): Promise<FirestoreEvent | null> {
    return getDocument<FirestoreEvent>(COLLECTIONS.EVENTS, eventId);
  }

  async updateEvent(eventId: string, data: Partial<FirestoreEvent>): Promise<void> {
    return updateDocument(COLLECTIONS.EVENTS, eventId, data);
  }

  async deleteEvent(eventId: string): Promise<void> {
    return deleteDocument(COLLECTIONS.EVENTS, eventId);
  }

  async getEventsByOrganizer(organizerBusinessId: string): Promise<FirestoreEvent[]> {
    return queryDocuments<FirestoreEvent>(
      COLLECTIONS.EVENTS, 
      'organizerBusinessId', 
      '==', 
      organizerBusinessId
    );
  }

  async getUpcomingEvents(limit?: number): Promise<FirestoreEvent[]> {
    const now = new Date().toISOString().split('T')[0];
    return queryDocumentsComplex<FirestoreEvent>(
      COLLECTIONS.EVENTS,
      [{ field: 'date', operator: '>=', value: now }],
      'date',
      'asc',
      limit
    );
  }

  async getEventsByLocation(location: string): Promise<FirestoreEvent[]> {
    return queryDocuments<FirestoreEvent>(COLLECTIONS.EVENTS, 'location', '==', location);
  }

  async getTopRatedEvents(limit?: number): Promise<FirestoreEvent[]> {
    return queryDocumentsComplex<FirestoreEvent>(
      COLLECTIONS.EVENTS,
      [],
      'rating',
      'desc',
      limit
    );
  }

  async incrementEventViews(eventId: string): Promise<void> {
    return incrementField(COLLECTIONS.EVENTS, eventId, 'views', 1);
  }

  async incrementEventRating(eventId: string, newRating: number): Promise<void> {
    const event = await this.getEvent(eventId);
    if (event) {
      const newCount = event.ratingCount + 1;
      const newAverage = ((event.rating * event.ratingCount) + newRating) / newCount;
      await updateDocument(COLLECTIONS.EVENTS, eventId, {
        rating: newAverage,
        ratingCount: newCount
      });
    }
  }

  async createTicket(data: InsertTicket): Promise<string> {
    const validatedData = TicketSchema.parse({
      ...data,
      createdAt: new Date().toISOString()
    });
    return createDocument(COLLECTIONS.TICKETS, validatedData);
  }

  async getTicket(ticketId: string): Promise<FirestoreTicket | null> {
    return getDocument<FirestoreTicket>(COLLECTIONS.TICKETS, ticketId);
  }

  async updateTicket(ticketId: string, data: Partial<FirestoreTicket>): Promise<void> {
    return updateDocument(COLLECTIONS.TICKETS, ticketId, data);
  }

  async deleteTicket(ticketId: string): Promise<void> {
    return deleteDocument(COLLECTIONS.TICKETS, ticketId);
  }

  async getTicketsByEvent(eventId: string): Promise<FirestoreTicket[]> {
    return queryDocuments<FirestoreTicket>(COLLECTIONS.TICKETS, 'eventId', '==', eventId);
  }

  async getTicketsByOwner(ownerId: string): Promise<FirestoreTicket[]> {
    return queryDocuments<FirestoreTicket>(COLLECTIONS.TICKETS, 'ownerId', '==', ownerId);
  }

  async getActiveTicketsByOwner(ownerId: string): Promise<FirestoreTicket[]> {
    return queryDocumentsComplex<FirestoreTicket>(
      COLLECTIONS.TICKETS,
      [
        { field: 'ownerId', operator: '==', value: ownerId },
        { field: 'status', operator: '==', value: 'active' }
      ]
    );
  }

  async updateTicketStatus(ticketId: string, status: string): Promise<void> {
    return updateDocument(COLLECTIONS.TICKETS, ticketId, { status });
  }

  async transferTicket(ticketId: string, newOwnerId: string): Promise<void> {
    return updateDocument(COLLECTIONS.TICKETS, ticketId, { 
      ownerId: newOwnerId,
      giftStatus: 'received'
    });
  }

  async createVibesAlbum(data: InsertVibesAlbum): Promise<string> {
    const validatedData = VibesAlbumSchema.parse(data);
    return createDocument(COLLECTIONS.VIBES_ALBUMS, validatedData);
  }

  async getVibesAlbum(albumId: string): Promise<FirestoreVibesAlbum | null> {
    return getDocument<FirestoreVibesAlbum>(COLLECTIONS.VIBES_ALBUMS, albumId);
  }

  async updateVibesAlbum(albumId: string, data: Partial<FirestoreVibesAlbum>): Promise<void> {
    return updateDocument(COLLECTIONS.VIBES_ALBUMS, albumId, data);
  }

  async deleteVibesAlbum(albumId: string): Promise<void> {
    return deleteDocument(COLLECTIONS.VIBES_ALBUMS, albumId);
  }

  async getVibesAlbumsByEvent(eventId: string): Promise<FirestoreVibesAlbum[]> {
    return queryDocuments<FirestoreVibesAlbum>(COLLECTIONS.VIBES_ALBUMS, 'eventId', '==', eventId);
  }

  async getActiveVibesAlbums(): Promise<FirestoreVibesAlbum[]> {
    const now = new Date().toISOString();
    return queryDocumentsComplex<FirestoreVibesAlbum>(
      COLLECTIONS.VIBES_ALBUMS,
      [{ field: 'expirationDate', operator: '>=', value: now }],
      'startDate',
      'desc'
    );
  }

  async incrementAlbumViews(albumId: string): Promise<void> {
    return incrementField(COLLECTIONS.VIBES_ALBUMS, albumId, 'views', 1);
  }

  async createVibesPhoto(data: InsertVibesPhoto): Promise<string> {
    const validatedData = VibesPhotoSchema.parse({
      ...data,
      createdAt: new Date().toISOString()
    });
    return createDocument(COLLECTIONS.VIBES_PHOTOS, validatedData);
  }

  async getVibesPhoto(photoId: string): Promise<FirestoreVibesPhoto | null> {
    return getDocument<FirestoreVibesPhoto>(COLLECTIONS.VIBES_PHOTOS, photoId);
  }

  async updateVibesPhoto(photoId: string, data: Partial<FirestoreVibesPhoto>): Promise<void> {
    return updateDocument(COLLECTIONS.VIBES_PHOTOS, photoId, data);
  }

  async deleteVibesPhoto(photoId: string): Promise<void> {
    return deleteDocument(COLLECTIONS.VIBES_PHOTOS, photoId);
  }

  async getPhotosByAlbum(albumId: string): Promise<FirestoreVibesPhoto[]> {
    return queryDocumentsComplex<FirestoreVibesPhoto>(
      COLLECTIONS.VIBES_PHOTOS,
      [
        { field: 'albumId', operator: '==', value: albumId },
        { field: 'isHidden', operator: '==', value: false }
      ],
      'createdAt',
      'desc'
    );
  }

  async getPhotosByUploader(uploaderId: string): Promise<FirestoreVibesPhoto[]> {
    return queryDocuments<FirestoreVibesPhoto>(COLLECTIONS.VIBES_PHOTOS, 'uploaderId', '==', uploaderId);
  }

  async incrementPhotoLikes(photoId: string): Promise<void> {
    return incrementField(COLLECTIONS.VIBES_PHOTOS, photoId, 'likes', 1);
  }

  async decrementPhotoLikes(photoId: string): Promise<void> {
    return incrementField(COLLECTIONS.VIBES_PHOTOS, photoId, 'likes', -1);
  }

  async incrementPhotoViews(photoId: string): Promise<void> {
    return incrementField(COLLECTIONS.VIBES_PHOTOS, photoId, 'views', 1);
  }

  async flagPhoto(photoId: string): Promise<void> {
    return incrementField(COLLECTIONS.VIBES_PHOTOS, photoId, 'flagCount', 1);
  }

  async hidePhoto(photoId: string): Promise<void> {
    return updateDocument(COLLECTIONS.VIBES_PHOTOS, photoId, { isHidden: true });
  }

  async unhidePhoto(photoId: string): Promise<void> {
    return updateDocument(COLLECTIONS.VIBES_PHOTOS, photoId, { isHidden: false });
  }

  async createChallenge(data: InsertChallenge): Promise<string> {
    const validatedData = ChallengeSchema.parse(data);
    return createDocument(COLLECTIONS.CHALLENGES, validatedData);
  }

  async getChallenge(challengeId: string): Promise<FirestoreChallenge | null> {
    return getDocument<FirestoreChallenge>(COLLECTIONS.CHALLENGES, challengeId);
  }

  async updateChallenge(challengeId: string, data: Partial<FirestoreChallenge>): Promise<void> {
    return updateDocument(COLLECTIONS.CHALLENGES, challengeId, data);
  }

  async deleteChallenge(challengeId: string): Promise<void> {
    return deleteDocument(COLLECTIONS.CHALLENGES, challengeId);
  }

  async getChallengesByBusiness(businessId: string): Promise<FirestoreChallenge[]> {
    return queryDocuments<FirestoreChallenge>(COLLECTIONS.CHALLENGES, 'businessId', '==', businessId);
  }

  async getActiveChallenges(): Promise<FirestoreChallenge[]> {
    const now = new Date().toISOString();
    return queryDocumentsComplex<FirestoreChallenge>(
      COLLECTIONS.CHALLENGES,
      [{ field: 'endDate', operator: '>=', value: now }],
      'endDate',
      'asc'
    );
  }

  async getActiveChallengesByBusiness(businessId: string): Promise<FirestoreChallenge[]> {
    const now = new Date().toISOString();
    return queryDocumentsComplex<FirestoreChallenge>(
      COLLECTIONS.CHALLENGES,
      [
        { field: 'businessId', operator: '==', value: businessId },
        { field: 'endDate', operator: '>=', value: now }
      ],
      'endDate',
      'asc'
    );
  }

  async joinChallenge(challengeId: string, userId: string): Promise<void> {
    const { addToArray } = await import('../index');
    return addToArray(COLLECTIONS.CHALLENGES, challengeId, 'participants', userId);
  }

  async leaveChallenge(challengeId: string, userId: string): Promise<void> {
    const { removeFromArray } = await import('../index');
    return removeFromArray(COLLECTIONS.CHALLENGES, challengeId, 'participants', userId);
  }

  async completeChallenge(challengeId: string, userId: string): Promise<void> {
    const challenge = await this.getChallenge(challengeId);
    if (challenge) {
      const updatedStatus = { ...challenge.completionStatusByUser, [userId]: true };
      await updateDocument(COLLECTIONS.CHALLENGES, challengeId, { completionStatusByUser: updatedStatus });
    }
  }
}

export const eventsRepository = new EventsRepository();
