import React, { useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { 
  MessageCircle, 
  Search, 
  Phone, 
  Video, 
  MoreHorizontal,
  Send,
  Smile,
  ArrowLeft,
  Users,
  Settings,
  Plus,
  Star,
  Clock,
  PhoneOff
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useFriends } from '@/hooks/use-friends';
import { useLanguage } from '@/hooks/use-language';
import { useWebSocket } from '@/hooks/use-websocket';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface APIMessage {
  id: number;
  senderId: number;
  recipientId: number;
  content: string;
  isRead: boolean;
  createdAt: string;
  senderName?: string;
  businessName?: string;
  messageType?: string;
}

interface ConversationChat {
  id: number;
  recipientId: number;
  name: string;
  avatar: string;
  lastMessage: string;
  timestamp: Date;
  unread: number;
  online: boolean;
  type: 'friend' | 'business' | 'group';
}

export default function ChatPage() {
  const [location, navigate] = useLocation();
  const { user } = useAuth();
  const { friends } = useFriends();
  const { t } = useLanguage();
  const { toast } = useToast();
  const { connectionStatus, subscribe } = useWebSocket();
  const [selectedChat, setSelectedChat] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [stickerPickerOpen, setStickerPickerOpen] = useState(false);

  const { data: messagesData, isLoading: messagesLoading } = useQuery<APIMessage[]>({
    queryKey: ['/api/messages'],
    enabled: !!user,
    refetchInterval: 10000,
  });

  React.useEffect(() => {
    const unsubscribe = subscribe('NEW_MESSAGE', () => {
      queryClient.invalidateQueries({ queryKey: ['/api/messages'] });
    });
    return unsubscribe;
  }, [subscribe]);

  // Track which messages have been marked as read to avoid duplicate API calls
  const [markedAsReadIds, setMarkedAsReadIds] = React.useState<Set<number>>(new Set());

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (data: { content: string; recipientId: number }) => {
      return await apiRequest('/api/messages', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/messages'] });
      setMessage('');
    },
    onError: (error: Error) => {
      toast({
        title: t('common.error') || 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Mark message as read mutation
  const markReadMutation = useMutation({
    mutationFn: async (messageId: number) => {
      return await apiRequest(`/api/messages/${messageId}/read`, {
        method: 'POST',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/messages'] });
    },
  });

  // Build conversations list from messages array
  const chats: ConversationChat[] = React.useMemo(() => {
    if (!messagesData || !Array.isArray(messagesData) || !user) return [];
    
    const conversationMap = new Map<number, ConversationChat & { unreadCount: number }>();
    
    messagesData.forEach((msg: APIMessage) => {
      const partnerId = msg.senderId === user.id ? msg.recipientId : msg.senderId;
      const partnerName = msg.senderName || msg.businessName || `User #${partnerId}`;
      
      const existing = conversationMap.get(partnerId);
      const msgDate = new Date(msg.createdAt);
      const isUnread = !msg.isRead && msg.senderId !== user.id;
      
      if (!existing) {
        conversationMap.set(partnerId, {
          id: partnerId,
          recipientId: partnerId,
          name: partnerName,
          avatar: msg.senderId === user.id ? (msg.recipientProfilePicture || "/default-avatar.png") : (msg.senderProfilePicture || "/default-avatar.png"),
          lastMessage: msg.content,
          timestamp: msgDate,
          unread: isUnread ? 1 : 0,
          unreadCount: isUnread ? 1 : 0,
          online: false,
          type: msg.businessName ? 'business' : 'friend',
        });
      } else {
        if (msgDate > existing.timestamp) {
          existing.lastMessage = msg.content;
          existing.timestamp = msgDate;
          if (partnerName && partnerName !== `User #${partnerId}`) {
            existing.name = partnerName;
          }
        }
        if (isUnread) {
          existing.unreadCount++;
          existing.unread = existing.unreadCount;
        }
      }
    });
    
    return Array.from(conversationMap.values())
      .map(({ unreadCount, ...chat }) => chat)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }, [messagesData, user]);

  // Get messages for selected chat
  const currentMessages = React.useMemo(() => {
    if (!messagesData || !Array.isArray(messagesData) || !selectedChat || !user) return [];
    
    const currentChat = chats.find(chat => chat.recipientId === selectedChat);
    const isGroup = currentChat?.type === 'group';

    return messagesData
      .filter((msg: APIMessage) => {
        if (isGroup) {
          // Assuming group messages have recipientId as the groupId/selectedChat and msg.recipientId matches
          // or there's a specific field. Based on the task, we should check if currentChat.type === 'group'
          return msg.recipientId === selectedChat && msg.messageType === 'GROUP';
        }
        return (msg.senderId === selectedChat && msg.recipientId === user.id) ||
               (msg.recipientId === selectedChat && msg.senderId === user.id);
      })
      .map((msg: APIMessage) => ({
        id: msg.id,
        text: msg.content,
        sender: msg.senderId === user.id ? 'me' : 'other',
        timestamp: new Date(msg.createdAt),
        messageType: msg.messageType || 'TEXT',
        isRead: msg.isRead,
      }))
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }, [messagesData, selectedChat, user, chats]);

  const [showList, setShowList] = useState(true);

  // Auto-select chat from URL params
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const userId = params.get('userId');
    
    if (userId) {
      const userIdNum = parseInt(userId, 10);
      const matchingChat = chats.find(chat => chat.recipientId === userIdNum);
      
      if (matchingChat) {
        setSelectedChat(matchingChat.recipientId);
        setShowList(false);
      } else {
        setSelectedChat(userIdNum);
        setShowList(false);
      }
    }
  }, [location, chats]);

  // Handle selecting a chat from the list
  const handleChatSelect = (chatId: number) => {
    setSelectedChat(chatId);
    setShowList(false);
  };

  // Mark messages as read when viewing conversation (with deduplication)
  React.useEffect(() => {
    if (selectedChat && messagesData && Array.isArray(messagesData)) {
      const unreadMessageIds = messagesData
        .filter((msg: APIMessage) => 
          msg.senderId === selectedChat && 
          !msg.isRead && 
          !markedAsReadIds.has(msg.id)
        )
        .map((msg: APIMessage) => msg.id);
      
      if (unreadMessageIds.length > 0) {
        setMarkedAsReadIds(prev => {
          const newSet = new Set(prev);
          unreadMessageIds.forEach(id => newSet.add(id));
          return newSet;
        });
        
        unreadMessageIds.forEach((id) => {
          markReadMutation.mutate(id);
        });
      }
    }
  }, [selectedChat, messagesData]);

  const filteredChats = chats.filter(chat =>
    chat.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const stickerCategories = [
    { name: 'Smileys', emojis: ['😀', '😂', '🤣', '😍', '🥰', '😎', '🤩', '😢', '😤', '🤯'] },
    { name: 'Animals', emojis: ['🐶', '🐱', '🦁', '🐸', '🦋', '🐠', '🦜', '🐢', '🦩', '🐾'] },
    { name: 'Food', emojis: ['🍕', '🍔', '🌮', '🍣', '🍩', '🍦', '🥑', '🍍', '🥥', '🍹'] },
    { name: 'Hearts', emojis: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '💕', '💖'] },
    { name: 'Hands', emojis: ['👋', '👍', '👎', '🤝', '✌️', '🤞', '💪', '👏', '🙌', '🤙'] },
  ];

  const [activeStickerCategory, setActiveStickerCategory] = useState('Smileys');

  const handleSendSticker = (emoji: string) => {
    if (selectedChat == null) return;
    sendMessageMutation.mutate({
      content: emoji,
      recipientId: selectedChat,
    });
    setStickerPickerOpen(false);
  };

  const handleSendMessage = async () => {
    if (!message.trim() || selectedChat == null) return;
    sendMessageMutation.mutate({
      content: message.trim(),
      recipientId: selectedChat,
    });
  };

  const ChatList = () => (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-4 border-b dark:border-gray-700">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold dark:text-white">{t('navigation.messages') || 'Messages'}</h1>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => navigate('/my-people')}>
              <Plus className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => {
              toast({ title: t('messages.chatSettings'), description: t('messages.notificationPrefs') });
            }}>
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </div>
        
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t('common.search') || 'Search conversations...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Chat List */}
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {messagesLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : filteredChats.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <MessageCircle className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>{t('messages.noConversations') || 'No conversations yet'}</p>
            </div>
          ) : (
            filteredChats.map((chat) => (
              <Card
                key={chat.id}
                className={cn(
                  "cursor-pointer transition-colors hover:bg-accent",
                  selectedChat === chat.recipientId && "bg-accent"
                )}
                onClick={() => handleChatSelect(chat.recipientId)}
              >
                <CardContent className="p-3">
                  <div className="flex items-center gap-3">
                    <div 
                      className="relative cursor-pointer"
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (chat.type === 'business') {
                          // Try to find business ID if available, else navigate to business dashboard if it's the user's business
                          // For simplicity, we navigate to the generic business page or detail page if we can determine ID
                          // Since we don't have businessId in ConversationChat, we might need to fetch it or use a search
                          navigate(`/search?q=${encodeURIComponent(chat.name)}`);
                        } else if (chat.type === 'friend' && chat.recipientId) {
                          navigate(`/profile/${chat.recipientId}`);
                        }
                      }}
                      data-testid={`avatar-chat-${chat.id}`}
                    >
                      <Avatar className="h-12 w-12">
                        <AvatarImage src={chat.avatar} />
                        <AvatarFallback>{chat.name.split(' ').map(n => n[0]).join('')}</AvatarFallback>
                      </Avatar>
                      {chat.online && (
                        <div className="absolute -bottom-1 -right-1 h-4 w-4 bg-green-500 border-2 border-background rounded-full" />
                      )}
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <h3 className="font-medium truncate dark:text-white">{chat.name}</h3>
                        <div className="flex items-center gap-1">
                          {chat.type === 'business' && <Badge variant="secondary" className="text-xs">{t('common.business') || 'Business'}</Badge>}
                          {chat.type === 'group' && <Badge variant="outline" className="text-xs">{t('common.group') || 'Group'}</Badge>}
                          <span className="text-xs text-muted-foreground">
                            {formatDistanceToNow(chat.timestamp, { addSuffix: true })}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-muted-foreground truncate">{chat.lastMessage}</p>
                        {chat.unread > 0 && (
                          <Badge variant="destructive" className="h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs">
                            {chat.unread}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );

  const ChatView = () => {
    const currentChat = chats.find(chat => chat.recipientId === selectedChat);
    
    if (!currentChat && selectedChat) {
      return (
        <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
          <MessageCircle className="h-16 w-16 mb-4 opacity-50" />
          <p>{t('messages.startNewChat') || 'Start a new conversation'}</p>
        </div>
      );
    }
    
    if (!currentChat) return null;

    return (
      <div className="h-full flex flex-col">
        {/* Chat Header */}
        <div className="p-4 border-b dark:border-gray-700 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedChat(null);
                setShowList(true);
              }}
              className="md:hidden"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div
              className={cn("cursor-pointer", currentChat.type === 'group' && "cursor-default")}
              onClick={() => {
                if (currentChat.type === 'friend' && currentChat.recipientId) {
                  navigate(`/profile/${currentChat.recipientId}`);
                } else if (currentChat.type === 'business') {
                   navigate(`/search?q=${encodeURIComponent(currentChat.name)}`);
                }
              }}
              data-testid="avatar-current-chat"
            >
              <Avatar className="h-10 w-10">
                <AvatarImage src={currentChat.avatar} />
                <AvatarFallback>{currentChat.name.split(' ').map(n => n[0]).join('')}</AvatarFallback>
              </Avatar>
            </div>
            <div>
              <h2 className="font-medium dark:text-white">{currentChat.name}</h2>
              <p className="text-sm text-muted-foreground">
                {t('messages.statusUnavailable') || 'Status unavailable'}
              </p>
            </div>
          </div>
          
          <div className="flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              disabled
              title="Voice calls coming soon"
              className="opacity-40 cursor-not-allowed"
            >
              <Phone className="h-4 w-4 text-muted-foreground" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled
              title="Video calls coming soon"
              className="opacity-40 cursor-not-allowed"
            >
              <Video className="h-4 w-4 text-muted-foreground" />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => {
              toast({ title: t('messages.chatArchived'), description: t('messages.chatArchivedDesc') });
            }}>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Messages */}
        <ScrollArea className="flex-1 p-4">
          <div className="space-y-4">
            {currentMessages.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>{t('messages.noMessages') || 'No messages yet. Say hello!'}</p>
              </div>
            ) : (
              currentMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    "flex",
                    msg.sender === 'me' ? 'justify-end' : 'justify-start'
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[70%] rounded-lg p-3 text-sm",
                      msg.sender === 'me'
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted'
                    )}
                  >
                    <p>{msg.text}</p>
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <p className={cn(
                        "text-xs",
                        msg.sender === 'me' ? 'text-primary-foreground/70' : 'text-muted-foreground'
                      )}>
                        {formatDistanceToNow(msg.timestamp, { addSuffix: true })}
                      </p>
                      {msg.sender === 'me' && msg.isRead && (
                        <span className="text-[10px] text-primary-foreground/80 font-medium flex items-center gap-0.5">
                          ✓✓ {t('messages.seen') || 'Seen'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>

        {/* Message Input */}
        <div className="p-4 border-t dark:border-gray-700">
          <div className="flex gap-2">
            <Popover open={stickerPickerOpen} onOpenChange={setStickerPickerOpen}>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="sm">
                  <Smile className="h-4 w-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80 p-0" side="top" align="start">
                <div className="p-2 border-b">
                  <div className="flex gap-1 overflow-x-auto">
                    {stickerCategories.map((cat) => (
                      <Button
                        key={cat.name}
                        variant={activeStickerCategory === cat.name ? 'default' : 'ghost'}
                        size="sm"
                        className="text-xs whitespace-nowrap"
                        onClick={() => setActiveStickerCategory(cat.name)}
                      >
                        {cat.name}
                      </Button>
                    ))}
                  </div>
                </div>
                <div className="p-3 grid grid-cols-5 gap-2">
                  {stickerCategories
                    .find((cat) => cat.name === activeStickerCategory)
                    ?.emojis.map((emoji) => (
                      <button
                        key={emoji}
                        className="text-2xl h-10 w-10 flex items-center justify-center rounded hover:bg-accent transition-colors"
                        onClick={() => handleSendSticker(emoji)}
                      >
                        {emoji}
                      </button>
                    ))}
                </div>
              </PopoverContent>
            </Popover>
            <div className="flex-1 relative">
              <Input
                placeholder={t('messages.typeMessage') || 'Type a message...'}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
              />
            </div>
            <Button 
              onClick={handleSendMessage} 
              disabled={!message.trim() || sendMessageMutation.isPending}
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="h-screen bg-background dark:bg-gray-900">
      {(connectionStatus === 'disconnected' || connectionStatus === 'error') && (
        <div className="bg-destructive text-destructive-foreground text-center text-sm py-1.5 px-4">
          {t('messages.connectionLost') || 'Connection lost. Reconnecting…'}
        </div>
      )}
      <div className="h-full max-w-6xl mx-auto">
        <div className="h-full grid md:grid-cols-[350px,1fr]">
          {/* Chat List - Hidden on mobile when chat is selected */}
          <div className={cn(
            "border-r dark:border-gray-700",
            !showList ? "hidden md:block" : "block"
          )}>
            <ChatList />
          </div>
          
          {/* Chat View */}
          <div className={cn(
            selectedChat && !showList ? "block" : "hidden md:flex md:items-center md:justify-center"
          )}>
            {selectedChat ? (
              <ChatView />
            ) : (
              <div className="text-center p-8">
                <MessageCircle className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                <h2 className="text-xl font-medium dark:text-white mb-2">{t('messages.selectConversation')}</h2>
                <p className="text-muted-foreground">{t('messages.selectConversationDesc')}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}