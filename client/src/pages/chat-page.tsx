import React, { useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
  Clock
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
}

export default function ChatPage() {
  const [location, navigate] = useLocation();
  const { user } = useAuth();
  const { friends } = useFriends();
  const { t } = useLanguage();
  const [selectedChat, setSelectedChat] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Check for userId in URL parameters and auto-select chat
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const userId = params.get('userId');
    
    if (userId) {
      // Find the chat matching this userId
      const userIdNum = parseInt(userId, 10);
      const matchingChat = chats.find(chat => chat.userId === userIdNum);
      
      if (matchingChat) {
        setSelectedChat(matchingChat.id);
      }
    }
  }, [location]);

  // Mock chat data for demonstration
  const chats = [
    {
      id: 1,
      userId: 2, // User ID for Maria Santos
      name: "Maria Santos",
      avatar: "/api/placeholder/40/40",
      lastMessage: "Thanks for the restaurant recommendation! 🍽️",
      timestamp: new Date(Date.now() - 30 * 60 * 1000),
      unread: 2,
      online: true,
      type: 'friend'
    },
    {
      id: 2,
      name: "Ocean View Restaurant",
      avatar: "/api/placeholder/40/40",
      lastMessage: "Your table is ready! Please come in.",
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
      unread: 0,
      online: false,
      type: 'business'
    },
    {
      id: 3,
      name: "Local Events Group",
      avatar: "/api/placeholder/40/40",
      lastMessage: "New beach cleanup event this Saturday!",
      timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000),
      unread: 1,
      online: false,
      type: 'group'
    },
    {
      id: 4,
      userId: 3, // User ID for Carlos Rodriguez
      name: "Carlos Rodriguez",
      avatar: "/api/placeholder/40/40",
      lastMessage: "See you at the diving spot tomorrow 🤿",
      timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      unread: 0,
      online: true,
      type: 'friend'
    }
  ];

  const currentMessages = selectedChat ? [
    {
      id: 1,
      text: "Hey! How was your lunch at Ocean View?",
      sender: "other",
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
    },
    {
      id: 2,
      text: "It was amazing! The seafood was incredibly fresh. Thanks for the recommendation! 🦞",
      sender: "me",
      timestamp: new Date(Date.now() - 90 * 60 * 1000),
    },
    {
      id: 3,
      text: "I'm so glad you enjoyed it! Did you try their signature dish?",
      sender: "other",
      timestamp: new Date(Date.now() - 60 * 60 * 1000),
    },
    {
      id: 4,
      text: "Yes! The grilled mahi-mahi was perfect. Already planning to go back next week 😊",
      sender: "me",
      timestamp: new Date(Date.now() - 30 * 60 * 1000),
    }
  ] : [];

  const filteredChats = chats.filter(chat =>
    chat.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSendMessage = () => {
    if (message.trim()) {
      // Here you would typically send the message to your backend
      console.log('Sending message:', message);
      setMessage('');
    }
  };

  const ChatList = () => (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-4 border-b dark:border-gray-700">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold dark:text-white">Messages</h1>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm">
              <Plus className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm">
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </div>
        
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Chat List */}
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {filteredChats.map((chat) => (
            <Card
              key={chat.id}
              className={cn(
                "cursor-pointer transition-colors hover:bg-accent",
                selectedChat === chat.id && "bg-accent"
              )}
              onClick={() => setSelectedChat(chat.id)}
            >
              <CardContent className="p-3">
                <div className="flex items-center gap-3">
                  <div 
                    className="relative cursor-pointer"
                    onClick={(e) => {
                      if (chat.type === 'friend' && chat.userId) {
                        e.stopPropagation();
                        navigate(`/profile/${chat.userId}`);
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
                        {chat.type === 'business' && <Badge variant="secondary" className="text-xs">Business</Badge>}
                        {chat.type === 'group' && <Badge variant="outline" className="text-xs">Group</Badge>}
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
          ))}
        </div>
      </ScrollArea>
    </div>
  );

  const ChatView = () => {
    const currentChat = chats.find(chat => chat.id === selectedChat);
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
                if (currentChat.type === 'friend' && 'userId' in currentChat && currentChat.userId) {
                  navigate(`/profile/${currentChat.userId}`);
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
                {currentChat.online ? 'Online' : 'Last seen recently'}
              </p>
            </div>
          </div>
          
          <div className="flex gap-2">
            <Button variant="ghost" size="sm">
              <Phone className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm">
              <Video className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Messages */}
        <ScrollArea className="flex-1 p-4">
          <div className="space-y-4">
            {currentMessages.map((msg) => (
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
                  <p className={cn(
                    "text-xs mt-1",
                    msg.sender === 'me' ? 'text-primary-foreground/70' : 'text-muted-foreground'
                  )}>
                    {formatDistanceToNow(msg.timestamp, { addSuffix: true })}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>

        {/* Message Input */}
        <div className="p-4 border-t dark:border-gray-700">
          <div className="flex gap-2">
            <Button variant="ghost" size="sm">
              <Paperclip className="h-4 w-4" />
            </Button>
            <div className="flex-1 relative">
              <Input
                placeholder="Type a message..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                className="pr-10"
              />
              <Button
                variant="ghost"
                size="sm"
                className="absolute right-1 top-1"
              >
                <Smile className="h-4 w-4" />
              </Button>
            </div>
            <Button onClick={handleSendMessage} disabled={!message.trim()}>
              <Send className="h-4 w-4" />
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
    </div>
  );
}