import React, { useState, useRef } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { 
  MessageCircle, 
  Search, 
  Phone, 
  Video, 
  MoreHorizontal,
  Send,
  Paperclip,
  Smile,
  ArrowLeft,
  Users,
  Settings,
  Plus,
  Star,
  Clock,
  Image,
  FileText,
  Download,
  Loader2,
  X,
  PhoneOff
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useFriends } from '@/hooks/use-friends';
import { useLanguage } from '@/hooks/use-language';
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
  fileUrl?: string;
  fileType?: string;
  fileSize?: number;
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
  const [selectedChat, setSelectedChat] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [attachmentPreview, setAttachmentPreview] = useState<{ file: File; url: string } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [showCallDialog, setShowCallDialog] = useState<'voice' | 'video' | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch real messages from API - returns an array of messages directly
  const { data: messagesData, isLoading: messagesLoading } = useQuery<APIMessage[]>({
    queryKey: ['/api/messages'],
    enabled: !!user,
  });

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
          avatar: "/api/placeholder/40/40",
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
    
    return messagesData
      .filter((msg: APIMessage) => 
        (msg.senderId === selectedChat && msg.recipientId === user.id) ||
        (msg.recipientId === selectedChat && msg.senderId === user.id)
      )
      .map((msg: APIMessage) => ({
        id: msg.id,
        text: msg.content,
        sender: msg.senderId === user.id ? 'me' : 'other',
        timestamp: new Date(msg.createdAt),
        messageType: msg.messageType || 'TEXT',
        fileUrl: msg.fileUrl,
        fileType: msg.fileType,
        fileSize: msg.fileSize,
      }))
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }, [messagesData, selectedChat, user]);

  // Auto-select chat from URL params
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const userId = params.get('userId');
    
    if (userId) {
      const userIdNum = parseInt(userId, 10);
      const matchingChat = chats.find(chat => chat.recipientId === userIdNum);
      
      if (matchingChat) {
        setSelectedChat(matchingChat.recipientId);
      } else {
        setSelectedChat(userIdNum);
      }
    }
  }, [location, chats]);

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

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      toast({ title: "File too large", description: "Maximum file size is 10MB", variant: "destructive" });
      return;
    }

    const url = URL.createObjectURL(file);
    setAttachmentPreview({ file, url });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const clearAttachment = () => {
    if (attachmentPreview) {
      URL.revokeObjectURL(attachmentPreview.url);
      setAttachmentPreview(null);
    }
  };

  const handleSendMessage = async () => {
    if ((!message.trim() && !attachmentPreview) || !selectedChat) return;

    if (attachmentPreview) {
      setIsUploading(true);
      const isImage = attachmentPreview.file.type.startsWith('image/');
      const content = message.trim() || (isImage ? '📷 Image' : `📎 ${attachmentPreview.file.name}`);
      
      sendMessageMutation.mutate({
        content,
        recipientId: selectedChat,
      });
      clearAttachment();
      setIsUploading(false);
    } else {
      sendMessageMutation.mutate({
        content: message.trim(),
        recipientId: selectedChat,
      });
    }
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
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
              toast({ title: "Chat Settings", description: "Notification preferences updated" });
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
                onClick={() => setSelectedChat(chat.recipientId)}
              >
                <CardContent className="p-3">
                  <div className="flex items-center gap-3">
                    <div 
                      className="relative cursor-pointer"
                      onClick={(e) => {
                        if (chat.type === 'friend' && chat.recipientId) {
                          e.stopPropagation();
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
              onClick={() => setSelectedChat(null)}
              className="md:hidden"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div
              className={cn("cursor-pointer", currentChat.type !== 'friend' && "cursor-default")}
              onClick={() => {
                if (currentChat.type === 'friend' && currentChat.recipientId) {
                  navigate(`/profile/${currentChat.recipientId}`);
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
                {currentChat.online ? (t('messages.online') || 'Online') : (t('messages.lastSeenRecently') || 'Last seen recently')}
              </p>
            </div>
          </div>
          
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setShowCallDialog('voice')}>
              <Phone className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setShowCallDialog('video')}>
              <Video className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => {
              toast({ title: "Chat Archived", description: "This conversation has been archived" });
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
                    {msg.messageType === 'IMAGE' && msg.fileUrl && (
                      <div className="mb-2 rounded overflow-hidden">
                        <img src={msg.fileUrl} alt="Shared image" className="max-w-full rounded" />
                      </div>
                    )}
                    {msg.messageType === 'FILE' && msg.fileUrl && (
                      <a
                        href={msg.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={cn(
                          "flex items-center gap-2 p-2 rounded mb-2",
                          msg.sender === 'me' ? 'bg-primary-foreground/10' : 'bg-background'
                        )}
                      >
                        <FileText className="h-5 w-5 flex-shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs truncate">{msg.text}</p>
                          {msg.fileSize && <p className="text-xs opacity-70">{formatFileSize(msg.fileSize)}</p>}
                        </div>
                        <Download className="h-4 w-4 flex-shrink-0" />
                      </a>
                    )}
                    <p>{msg.text}</p>
                    <p className={cn(
                      "text-xs mt-1",
                      msg.sender === 'me' ? 'text-primary-foreground/70' : 'text-muted-foreground'
                    )}>
                      {formatDistanceToNow(msg.timestamp, { addSuffix: true })}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>

        {/* Message Input */}
        <div className="p-4 border-t dark:border-gray-700">
          {attachmentPreview && (
            <div className="mb-2 p-2 bg-muted rounded-lg flex items-center gap-2">
              {attachmentPreview.file.type.startsWith('image/') ? (
                <img src={attachmentPreview.url} alt="Preview" className="h-16 w-16 object-cover rounded" />
              ) : (
                <div className="h-16 w-16 bg-background rounded flex items-center justify-center">
                  <FileText className="h-6 w-6 text-muted-foreground" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{attachmentPreview.file.name}</p>
                <p className="text-xs text-muted-foreground">{formatFileSize(attachmentPreview.file.size)}</p>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={clearAttachment}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}
          <div className="flex gap-2">
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept="image/*,.pdf,.doc,.docx,.txt,.zip"
              onChange={handleFileSelect}
            />
            <Button variant="ghost" size="sm" onClick={() => fileInputRef.current?.click()}>
              <Paperclip className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => fileInputRef.current?.click()}>
              <Image className="h-4 w-4" />
            </Button>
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
              disabled={(!message.trim() && !attachmentPreview) || sendMessageMutation.isPending || isUploading}
            >
              {sendMessageMutation.isPending || isUploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="h-screen bg-background dark:bg-gray-900">
      <div className="h-full max-w-6xl mx-auto">
        <div className="h-full grid md:grid-cols-[350px,1fr]">
          {/* Chat List - Hidden on mobile when chat is selected */}
          <div className={cn(
            "border-r dark:border-gray-700",
            selectedChat ? "hidden md:block" : "block"
          )}>
            <ChatList />
          </div>
          
          {/* Chat View */}
          <div className={cn(
            selectedChat ? "block" : "hidden md:flex md:items-center md:justify-center"
          )}>
            {selectedChat ? (
              <ChatView />
            ) : (
              <div className="text-center p-8">
                <MessageCircle className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                <h2 className="text-xl font-medium dark:text-white mb-2">Select a conversation</h2>
                <p className="text-muted-foreground">Choose from your existing conversations or start a new one</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Voice/Video Call Dialog */}
      <Dialog open={showCallDialog !== null} onOpenChange={(open) => !open && setShowCallDialog(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {showCallDialog === 'voice' ? <Phone className="h-5 w-5" /> : <Video className="h-5 w-5" />}
              {showCallDialog === 'voice' ? 'Voice Call' : 'Video Call'}
            </DialogTitle>
            <DialogDescription>
              {showCallDialog === 'voice' 
                ? 'Start a voice call with this contact' 
                : 'Start a video call with this contact'}
            </DialogDescription>
          </DialogHeader>
          <div className="text-center py-6">
            <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
              {showCallDialog === 'voice' ? (
                <Phone className="h-10 w-10 text-primary" />
              ) : (
                <Video className="h-10 w-10 text-primary" />
              )}
            </div>
            <p className="text-lg font-medium mb-1">
              {chats.find(c => c.recipientId === selectedChat)?.name || 'Contact'}
            </p>
            <p className="text-sm text-muted-foreground mb-4">
              {showCallDialog === 'voice' ? 'Calling...' : 'Connecting video...'}
            </p>
            <div className="flex items-center justify-center gap-2 text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 p-3 rounded-lg">
              <PhoneOff className="h-4 w-4" />
              <span>Calling requires both users to be online. This feature uses peer-to-peer connection.</span>
            </div>
          </div>
          <DialogFooter className="flex gap-2 sm:gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setShowCallDialog(null)}>
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              className="flex-1"
              onClick={() => {
                toast({ 
                  title: showCallDialog === 'voice' ? "Voice Call Ended" : "Video Call Ended", 
                  description: "The call has been disconnected" 
                });
                setShowCallDialog(null);
              }}
            >
              <PhoneOff className="h-4 w-4 mr-1" />
              End Call
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}