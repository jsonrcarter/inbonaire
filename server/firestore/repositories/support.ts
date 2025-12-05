import { 
  createDocument, 
  getDocument, 
  updateDocument, 
  deleteDocument,
  queryDocuments,
  queryDocumentsComplex,
  getAllDocuments,
  COLLECTIONS 
} from '../index';
import { 
  FirestoreSupportTicket,
  InsertSupportTicket,
  SupportTicketSchema
} from '../../../shared/firestore/schema';

export class SupportRepository {
  async createSupportTicket(data: InsertSupportTicket): Promise<string> {
    const validatedData = SupportTicketSchema.parse({
      ...data,
      createdAt: new Date().toISOString()
    });
    return createDocument(COLLECTIONS.SUPPORT_TICKETS, validatedData);
  }

  async getSupportTicket(ticketId: string): Promise<FirestoreSupportTicket | null> {
    return getDocument<FirestoreSupportTicket>(COLLECTIONS.SUPPORT_TICKETS, ticketId);
  }

  async updateSupportTicket(ticketId: string, data: Partial<FirestoreSupportTicket>): Promise<void> {
    return updateDocument(COLLECTIONS.SUPPORT_TICKETS, ticketId, data);
  }

  async deleteSupportTicket(ticketId: string): Promise<void> {
    return deleteDocument(COLLECTIONS.SUPPORT_TICKETS, ticketId);
  }

  async getSupportTicketsByUser(userId: string): Promise<FirestoreSupportTicket[]> {
    return queryDocumentsComplex<FirestoreSupportTicket>(
      COLLECTIONS.SUPPORT_TICKETS,
      [{ field: 'userId', operator: '==', value: userId }],
      'createdAt',
      'desc'
    );
  }

  async getSupportTicketsByStatus(status: string): Promise<FirestoreSupportTicket[]> {
    return queryDocumentsComplex<FirestoreSupportTicket>(
      COLLECTIONS.SUPPORT_TICKETS,
      [{ field: 'status', operator: '==', value: status }],
      'createdAt',
      'desc'
    );
  }

  async getSupportTicketsByCategory(category: string): Promise<FirestoreSupportTicket[]> {
    return queryDocumentsComplex<FirestoreSupportTicket>(
      COLLECTIONS.SUPPORT_TICKETS,
      [{ field: 'category', operator: '==', value: category }],
      'createdAt',
      'desc'
    );
  }

  async getOpenSupportTickets(): Promise<FirestoreSupportTicket[]> {
    return this.getSupportTicketsByStatus('open');
  }

  async getInReviewSupportTickets(): Promise<FirestoreSupportTicket[]> {
    return this.getSupportTicketsByStatus('in-review');
  }

  async getClosedSupportTickets(): Promise<FirestoreSupportTicket[]> {
    return this.getSupportTicketsByStatus('closed');
  }

  async getAllSupportTickets(): Promise<FirestoreSupportTicket[]> {
    return queryDocumentsComplex<FirestoreSupportTicket>(
      COLLECTIONS.SUPPORT_TICKETS,
      [],
      'createdAt',
      'desc'
    );
  }

  async updateTicketStatus(ticketId: string, status: 'open' | 'in-review' | 'closed'): Promise<void> {
    return updateDocument(COLLECTIONS.SUPPORT_TICKETS, ticketId, { status });
  }

  async openTicket(ticketId: string): Promise<void> {
    return this.updateTicketStatus(ticketId, 'open');
  }

  async startReviewTicket(ticketId: string): Promise<void> {
    return this.updateTicketStatus(ticketId, 'in-review');
  }

  async closeTicket(ticketId: string): Promise<void> {
    return this.updateTicketStatus(ticketId, 'closed');
  }

  async getTicketStats(): Promise<{ open: number; inReview: number; closed: number; total: number }> {
    const allTickets = await getAllDocuments<FirestoreSupportTicket>(COLLECTIONS.SUPPORT_TICKETS);
    
    const stats = allTickets.reduce(
      (acc, ticket) => {
        acc.total++;
        if (ticket.status === 'open') acc.open++;
        else if (ticket.status === 'in-review') acc.inReview++;
        else if (ticket.status === 'closed') acc.closed++;
        return acc;
      },
      { open: 0, inReview: 0, closed: 0, total: 0 }
    );
    
    return stats;
  }

  async searchSupportTickets(searchTerm: string): Promise<FirestoreSupportTicket[]> {
    const allTickets = await getAllDocuments<FirestoreSupportTicket>(COLLECTIONS.SUPPORT_TICKETS);
    const lowerSearch = searchTerm.toLowerCase();
    
    return allTickets.filter(ticket => 
      ticket.subject.toLowerCase().includes(lowerSearch) ||
      ticket.message.toLowerCase().includes(lowerSearch) ||
      (ticket.category && ticket.category.toLowerCase().includes(lowerSearch))
    );
  }
}

export const supportRepository = new SupportRepository();
