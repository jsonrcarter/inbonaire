import { useEffect, useState, useRef } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Search, 
  Send, 
  User, 
  Calendar, 
  Clock, 
  MoreVertical,
  Check,
  ShoppingBag,
  MessageSquarePlus
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";

// Define types for messages
interface Conversation {
  id: number;
  customerId: number;
  customerName: string;
  orderId?: number;
  lastMessage: string;
  lastMessageDate: Date;
  unread: boolean;
  messages: Message[];
}

interface Message {
  id: number;
  senderId: number;
  content: string;
  timestamp: Date;
  isRead: boolean;
}

export default function BusinessMessagesPage() {
  const [, navigate] = useLocation();
  const { user, isLoading: authLoading } = useAuth();
  const { business, businessAccount, isLoading: businessLoading, hasBusinessAccount } = useBusinessAccount();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [message, setMessage] = useState("");
  const messageEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom of messages on load and when messages change
  useEffect(() => {
    if (messageEndRef.current) {
      messageEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [selectedConversation]);

  // Redirect if user is not authenticated or not a business account (wait for loading first)
  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth");
    } else if (!authLoading && user && user.role !== "BUSINESS") {
      navigate("/");
    }
  }, [user, authLoading, navigate]);

  // Fetch conversations - only when auth is resolved and user has business account
  const { data: conversations = [], isLoading, error } = useQuery({
    queryKey: ["/api/business/conversations"],
    queryFn: async () => {
      // This would be replaced with an actual API call
      return [
        {
          id: 1,
          customerId: 101,
          customerName: "John Smith",
          orderId: 1,
          lastMessage: "What time will my order be ready?",
          lastMessageDate: new Date(Date.now() - 35 * 60000), // 35 mins ago
          unread: true,
          messages: [
            {
              id: 1,
              senderId: 101, // customer
              content: "Hi, I just placed an order for pickup. Order #1",
              timestamp: new Date(Date.now() - 40 * 60000), // 40 mins ago
              isRead: true,
            },
            {
              id: 2,
              senderId: user?.id || 0, // business
              content: "Hi John, thanks for your order! We're preparing it now.",
              timestamp: new Date(Date.now() - 38 * 60000), // 38 mins ago
              isRead: true,
            },
            {
              id: 3,
              senderId: 101, // customer
              content: "What time will my order be ready?",
              timestamp: new Date(Date.now() - 35 * 60000), // 35 mins ago
              isRead: false,
            }
          ]
        },
        {
          id: 2,
          customerId: 102,
          customerName: "Maria Rodriguez",
          orderId: 2,
          lastMessage: "Thanks for the quick delivery!",
          lastMessageDate: new Date(Date.now() - 120 * 60000), // 2 hours ago
          unread: false,
          messages: [
            {
              id: 4,
              senderId: 102, // customer
              content: "Hello, I placed an order for delivery to Kaya Grandi 42. Do you know approximately when it will arrive?",
              timestamp: new Date(Date.now() - 180 * 60000), // 3 hours ago
              isRead: true,
            },
            {
              id: 5,
              senderId: user?.id || 0, // business
              content: "Hi Maria, your order is out for delivery and should arrive within 15-20 minutes.",
              timestamp: new Date(Date.now() - 170 * 60000), // 2h 50m ago
              isRead: true,
            },
            {
              id: 6,
              senderId: 102, // customer
              content: "Thanks for the quick delivery!",
              timestamp: new Date(Date.now() - 120 * 60000), // 2 hours ago
              isRead: true,
            }
          ]
        },
        {
          id: 3,
          customerId: 103,
          customerName: "David Johnson",
          lastMessage: "I'm interested in catering for next week. Do you offer catering services?",
          lastMessageDate: new Date(Date.now() - 360 * 60000), // 6 hours ago
          unread: true,
          messages: [
            {
              id: 7,
              senderId: 103, // customer
              content: "I'm interested in catering for next week. Do you offer catering services?",
              timestamp: new Date(Date.now() - 360 * 60000), // 6 hours ago
              isRead: false,
            }
          ]
        }
      ] as Conversation[];
    },
    enabled: !authLoading && !!hasBusinessAccount && !!user,
  });

  // Show loading state while auth is being resolved
  if (authLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader title="Messages" showBackButton showSearch={false} />
        <div className="container mx-auto p-4">
          <div className="flex items-center justify-center h-64">
            <Skeleton className="h-8 w-32" />
          </div>
        </div>
      </div>
    );
  }

  // Filter conversations
  const filteredConversations = conversations.filter(convo => 
    convo.customerName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Handle sending a new message
  const handleSendMessage = () => {
    if (!message.trim() || !selectedConversation) return;

    // In production, this would send a message to the API
    // For now, just update the UI
    const newMessage: Message = {
      id: Date.now(),
      senderId: user?.id || 0,
      content: message,
      timestamp: new Date(),
      isRead: false,
    };

    setSelectedConversation({
      ...selectedConversation,
      lastMessage: message,
      lastMessageDate: new Date(),
      messages: [...selectedConversation.messages, newMessage]
    });

    // Clear the input
    setMessage("");

    // Scroll to bottom
    setTimeout(() => {
      messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  };

  // Loading state
  if (businessLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <AppHeader title="Messages" showBackButton showSearch={false} />
        <div className="p-4">
          <Skeleton className="h-10 w-full rounded-lg mb-4" />
          <Skeleton className="h-[calc(100vh-150px)] w-full rounded-lg" />
        </div>
      </div>
    );
  }

  // Business account setup required
  if (!hasBusinessAccount) {
    return (
      <div className="min-h-screen bg-gray-50">
        <AppHeader title="Messages" showBackButton showSearch={false} />
        <div className="p-4">
          <Alert>
            <AlertTitle>Business Account Setup</AlertTitle>
            <AlertDescription>
              You need to complete your business profile setup to access messages.
            </AlertDescription>
          </Alert>
          <Button 
            className="w-full mt-4"
            onClick={() => navigate("/business-setup")}
          >
            Complete Business Setup
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      <AppHeader title="Messages" showBackButton showSearch={false} />

      <div className="flex h-[calc(100vh-120px)]">
        {/* Conversations List */}
        <div className={`w-full ${selectedConversation ? 'hidden md:block md:w-1/3 md:border-r' : ''} bg-white`}>
          <div className="p-3 border-b space-y-3">
            <Button 
              className="w-full flex items-center gap-2" 
              onClick={() => setSelectedConversation(null)}
            >
              <MessageSquarePlus className="h-4 w-4" />
              New Message
            </Button>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search conversations..."
                className="pl-8"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <ScrollArea className="h-[calc(100vh-175px)]">
            {isLoading ? (
              <div className="p-4 space-y-3">
                <Skeleton className="h-16 w-full rounded-lg" />
                <Skeleton className="h-16 w-full rounded-lg" />
                <Skeleton className="h-16 w-full rounded-lg" />
              </div>
            ) : filteredConversations.length > 0 ? (
              <div>
                {filteredConversations.map(conversation => (
                  <div 
                    key={conversation.id} 
                    className={`p-3 border-b cursor-pointer hover:bg-gray-50 transition-colors ${selectedConversation?.id === conversation.id ? 'bg-blue-50' : ''}`}
                    onClick={() => setSelectedConversation(conversation)}
                  >
                    <div className="flex items-start">
                      <Avatar className="h-10 w-10">
                        <AvatarFallback>{conversation.customerName.charAt(0)}</AvatarFallback>
                      </Avatar>

                      <div className="ml-3 flex-1 overflow-hidden">
                        <div className="flex justify-between">
                          <span className="font-medium">{conversation.customerName}</span>
                          <span className="text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(conversation.lastMessageDate), { addSuffix: true })}
                          </span>
                        </div>

                        <div className="flex items-center">
                          {conversation.orderId && (
                            <Badge variant="outline" className="mr-2 px-1">
                              <ShoppingBag className="h-3 w-3 mr-1" />
                              #{conversation.orderId}
                            </Badge>
                          )}
                          <p className="text-sm text-muted-foreground truncate">
                            {conversation.lastMessage}
                          </p>
                        </div>
                      </div>

                      {conversation.unread && (
                        <span className="bg-primary h-2.5 w-2.5 rounded-full ml-1 mt-2"></span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-muted-foreground">
                No conversations found
              </div>
            )}
          </ScrollArea>
        </div>

        {/* Selected Conversation */}
        {selectedConversation ? (
          <div className="w-full md:w-2/3 flex flex-col bg-white">
            <div className="flex items-center justify-between p-3 border-b">
              <div className="flex items-center">
                <button 
                  className="md:hidden mr-2"
                  onClick={() => setSelectedConversation(null)}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-chevron-left">
                    <path d="m15 18-6-6 6-6" />
                  </svg>
                </button>

                <Avatar className="h-9 w-9">
                  <AvatarFallback>{selectedConversation.customerName.charAt(0)}</AvatarFallback>
                </Avatar>

                <div className="ml-3">
                  <p className="font-medium">{selectedConversation.customerName}</p>
                  {selectedConversation.orderId && (
                    <div className="flex items-center text-xs text-muted-foreground">
                      <ShoppingBag className="h-3 w-3 mr-1" />
                      <span>Order #{selectedConversation.orderId}</span>
                    </div>
                  )}
                </div>
              </div>

              <Button variant="ghost" size="icon">
                <MoreVertical className="h-5 w-5" />
              </Button>
            </div>

            <ScrollArea className="flex-1 p-4">
              <div className="space-y-4">
                {selectedConversation.messages.map((msg, idx) => {
                  const isCurrentUser = msg.senderId === user?.id;

                  return (
                    <div key={msg.id} className={`flex ${isCurrentUser ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[75%] rounded-lg p-3 ${isCurrentUser ? 'bg-primary text-primary-foreground' : 'bg-gray-100'}`}>
                        <p>{msg.content}</p>
                        <div className={`text-xs mt-1 flex items-center ${isCurrentUser ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                          <time>{formatDistanceToNow(new Date(msg.timestamp), { addSuffix: true })}</time>
                          {isCurrentUser && msg.isRead && (
                            <Check className="h-3 w-3 ml-1" />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messageEndRef} />
              </div>
            </ScrollArea>

            <div className="p-3 border-t">
              <form 
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
              >
                <Input
                  type="text"
                  placeholder="Type your message..."
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  className="flex-1"
                />
                <Button type="submit" size="icon" disabled={!message.trim()}>
                  <Send className="h-5 w-5" />
                </Button>
              </form>
            </div>
          </div>
        ) : (
          <div className="hidden md:flex md:w-2/3 items-center justify-center bg-white">
            <div className="text-center">
              <User className="h-12 w-12 mx-auto text-muted-foreground" />
              <h3 className="mt-4 text-lg font-medium">Your Messages</h3>
              <p className="mt-2 text-muted-foreground">
                Select a conversation to start messaging
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}