interface AiConversation {
  id: number;
  title: string;
  createdAt: Date;
}

interface AiMessage {
  id: number;
  conversationId: number;
  role: string;
  content: string;
  createdAt: Date;
}

export interface IChatStorage {
  getConversation(id: number): Promise<AiConversation | undefined>;
  getAllConversations(): Promise<AiConversation[]>;
  createConversation(title: string): Promise<AiConversation>;
  deleteConversation(id: number): Promise<void>;
  getMessagesByConversation(conversationId: number): Promise<AiMessage[]>;
  createMessage(conversationId: number, role: string, content: string): Promise<AiMessage>;
}

let nextConversationId = 1;
let nextMessageId = 1;
const conversationsMap = new Map<number, AiConversation>();
const messagesMap = new Map<number, AiMessage[]>();

export const chatStorage: IChatStorage = {
  async getConversation(id: number) {
    return conversationsMap.get(id);
  },

  async getAllConversations() {
    return Array.from(conversationsMap.values()).sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
    );
  },

  async createConversation(title: string) {
    const conversation: AiConversation = {
      id: nextConversationId++,
      title,
      createdAt: new Date(),
    };
    conversationsMap.set(conversation.id, conversation);
    messagesMap.set(conversation.id, []);
    return conversation;
  },

  async deleteConversation(id: number) {
    conversationsMap.delete(id);
    messagesMap.delete(id);
  },

  async getMessagesByConversation(conversationId: number) {
    return messagesMap.get(conversationId) || [];
  },

  async createMessage(conversationId: number, role: string, content: string) {
    const message: AiMessage = {
      id: nextMessageId++,
      conversationId,
      role,
      content,
      createdAt: new Date(),
    };
    const msgs = messagesMap.get(conversationId) || [];
    msgs.push(message);
    messagesMap.set(conversationId, msgs);
    return message;
  },
};
