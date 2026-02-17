import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { 
  MessageSquare, 
  TicketIcon, 
  Clock, 
  CheckCircle, 
  AlertCircle, 
  Search,
  Send,
  User,
  Filter,
  RefreshCw,
  BookOpen,
  Plus,
  ArrowLeft,
  Trash2,
  Zap
} from "lucide-react";
import { format } from "date-fns";

interface SupportTicket {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  message: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

interface ChatMessage {
  id: number;
  ticketId: number;
  senderId: number;
  senderRole: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

interface KnowledgeBaseArticle {
  id: number;
  title: string;
  content: string;
  category: string;
  tags: string[];
  isPublished: boolean;
  viewCount: number;
  helpfulCount: number;
  notHelpfulCount: number;
  createdAt: string;
}

const statusColors: Record<string, string> = {
  OPEN: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  IN_PROGRESS: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  RESOLVED: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  CLOSED: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"
};

const statusIcons: Record<string, any> = {
  OPEN: AlertCircle,
  IN_PROGRESS: Clock,
  RESOLVED: CheckCircle,
  CLOSED: CheckCircle
};

export default function SupportDashboardPage() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const [isArticleDialogOpen, setIsArticleDialogOpen] = useState(false);
  const [newArticle, setNewArticle] = useState({ title: "", content: "", category: "GENERAL", isPublished: true });
  const [isCannedDialogOpen, setIsCannedDialogOpen] = useState(false);
  const [newCannedResponse, setNewCannedResponse] = useState({ title: "", content: "", category: "general" });

  // Check access
  if (!user || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(user.role)) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Card className="w-96">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="w-12 h-12 mx-auto text-red-500 mb-4" />
            <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
            <p className="text-muted-foreground mb-4">You don't have permission to access the support dashboard.</p>
            <Button onClick={() => setLocation("/")} data-testid="button-go-home">Go Home</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Fetch tickets
  const { data: tickets = [], isLoading: ticketsLoading, refetch: refetchTickets } = useQuery<SupportTicket[]>({
    queryKey: ['/api/support/tickets', statusFilter],
    queryFn: async () => {
      const url = statusFilter === "all" ? '/api/support/tickets' : `/api/support/tickets?status=${statusFilter}`;
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch tickets');
      return res.json();
    }
  });

  // Fetch chat messages for selected ticket
  const { data: messages = [], refetch: refetchMessages } = useQuery<ChatMessage[]>({
    queryKey: ['/api/support/tickets', selectedTicket?.id, 'messages'],
    queryFn: async () => {
      if (!selectedTicket) return [];
      const res = await fetch(`/api/support/tickets/${selectedTicket.id}/messages`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch messages');
      return res.json();
    },
    enabled: !!selectedTicket
  });

  // Fetch knowledge base articles
  const { data: articles = [], isLoading: articlesLoading } = useQuery<KnowledgeBaseArticle[]>({
    queryKey: ['/api/knowledge-base/admin/articles']
  });

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async (message: string) => {
      if (!selectedTicket) throw new Error('No ticket selected');
      return await apiRequest('POST', `/api/support/tickets/${selectedTicket.id}/messages`, { message });
    },
    onSuccess: () => {
      setNewMessage("");
      refetchMessages();
      refetchTickets();
      toast({ title: "Message sent" });
    },
    onError: () => {
      toast({ title: "Failed to send message", variant: "destructive" });
    }
  });

  // Update ticket status mutation
  const updateStatusMutation = useMutation({
    mutationFn: async ({ ticketId, status }: { ticketId: number; status: string }) => {
      return await apiRequest('PATCH', `/api/support/tickets/${ticketId}/status`, { status });
    },
    onSuccess: (_, variables) => {
      setSelectedTicket(prev => prev ? { ...prev, status: variables.status } : prev);
      refetchTickets();
      toast({ title: "Status updated" });
    },
    onError: () => {
      toast({ title: "Failed to update status", variant: "destructive" });
    }
  });

  // Create article mutation
  const createArticleMutation = useMutation({
    mutationFn: async (article: typeof newArticle) => {
      return await apiRequest('POST', '/api/knowledge-base/articles', article);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/knowledge-base/admin/articles'] });
      setIsArticleDialogOpen(false);
      setNewArticle({ title: "", content: "", category: "GENERAL", isPublished: true });
      toast({ title: "Article created" });
    },
    onError: () => {
      toast({ title: "Failed to create article", variant: "destructive" });
    }
  });

  // Fetch canned responses
  const { data: cannedResponses = [], isLoading: cannedLoading } = useQuery<any[]>({
    queryKey: ['/api/support/canned-responses']
  });

  // Create canned response mutation
  const createCannedMutation = useMutation({
    mutationFn: async (data: typeof newCannedResponse) => {
      return await apiRequest('POST', '/api/support/canned-responses', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/support/canned-responses'] });
      setIsCannedDialogOpen(false);
      setNewCannedResponse({ title: "", content: "", category: "general" });
      toast({ title: "Canned response created" });
    },
    onError: () => {
      toast({ title: "Failed to create canned response", variant: "destructive" });
    }
  });

  // Delete canned response mutation
  const deleteCannedMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest('DELETE', `/api/support/canned-responses/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/support/canned-responses'] });
      toast({ title: "Canned response deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete canned response", variant: "destructive" });
    }
  });

  const filteredTickets = tickets.filter(ticket => 
    ticket.userName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    ticket.userEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
    ticket.message.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const ticketCounts = {
    all: tickets.length,
    OPEN: tickets.filter(t => t.status === 'OPEN').length,
    IN_PROGRESS: tickets.filter(t => t.status === 'IN_PROGRESS').length,
    RESOLVED: tickets.filter(t => t.status === 'RESOLVED').length
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="flex h-screen">
        {/* Sidebar - Ticket List */}
        <div className="w-80 border-r flex flex-col bg-card">
          <div className="p-4 border-b">
            <div className="flex items-center justify-between mb-4">
              <h1 className="text-xl font-bold flex items-center gap-2">
                <TicketIcon className="w-5 h-5" />
                Support Dashboard
              </h1>
              <Button variant="ghost" size="icon" onClick={() => refetchTickets()} data-testid="button-refresh-tickets">
                <RefreshCw className="w-4 h-4" />
              </Button>
            </div>
            
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input 
                placeholder="Search tickets..." 
                className="pl-9"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                data-testid="input-search-tickets"
              />
            </div>
          </div>

          {/* Status Filter Tabs */}
          <div className="p-2 border-b">
            <div className="flex gap-1">
              {['all', 'OPEN', 'IN_PROGRESS', 'RESOLVED'].map((status) => (
                <Button
                  key={status}
                  variant={statusFilter === status ? "default" : "ghost"}
                  size="sm"
                  className="flex-1 text-xs"
                  onClick={() => setStatusFilter(status)}
                  data-testid={`button-filter-${status.toLowerCase()}`}
                >
                  {status === 'all' ? 'All' : status.replace('_', ' ')}
                  <Badge variant="secondary" className="ml-1 text-xs">
                    {ticketCounts[status as keyof typeof ticketCounts] || 0}
                  </Badge>
                </Button>
              ))}
            </div>
          </div>

          {/* Ticket List */}
          <ScrollArea className="flex-1">
            {ticketsLoading ? (
              <div className="p-4 text-center text-muted-foreground">Loading tickets...</div>
            ) : filteredTickets.length === 0 ? (
              <div className="p-4 text-center text-muted-foreground">No tickets found</div>
            ) : (
              filteredTickets.map((ticket) => {
                const StatusIcon = statusIcons[ticket.status] || AlertCircle;
                return (
                  <div
                    key={ticket.id}
                    className={`p-4 border-b cursor-pointer hover:bg-accent transition-colors ${selectedTicket?.id === ticket.id ? 'bg-accent' : ''}`}
                    onClick={() => setSelectedTicket(ticket)}
                    data-testid={`ticket-item-${ticket.id}`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-muted-foreground" />
                        <span className="font-medium text-sm">{ticket.userName}</span>
                      </div>
                      <Badge className={statusColors[ticket.status]}>
                        <StatusIcon className="w-3 h-3 mr-1" />
                        {ticket.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground truncate mb-1">{ticket.message}</p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(ticket.createdAt), 'MMM d, h:mm a')}
                    </p>
                  </div>
                );
              })
            )}
          </ScrollArea>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col">
          {selectedTicket ? (
            <>
              {/* Ticket Header */}
              <div className="p-4 border-b bg-card">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-3 mb-1">
                      <Button variant="ghost" size="icon" onClick={() => setSelectedTicket(null)} data-testid="button-back-to-list">
                        <ArrowLeft className="w-4 h-4" />
                      </Button>
                      <h2 className="text-lg font-semibold">Ticket #{selectedTicket.id}</h2>
                      <Badge className={statusColors[selectedTicket.status]}>
                        {selectedTicket.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground ml-10">
                      <span>{selectedTicket.userName}</span>
                      <span>{selectedTicket.userEmail}</span>
                      <span>Created {format(new Date(selectedTicket.createdAt), 'MMM d, yyyy h:mm a')}</span>
                    </div>
                  </div>
                  <Select 
                    value={selectedTicket.status} 
                    onValueChange={(status) => updateStatusMutation.mutate({ ticketId: selectedTicket.id, status })}
                  >
                    <SelectTrigger className="w-40" data-testid="select-ticket-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="OPEN">Open</SelectItem>
                      <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                      <SelectItem value="RESOLVED">Resolved</SelectItem>
                      <SelectItem value="CLOSED">Closed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Original Message */}
              <div className="p-4 bg-muted/50 border-b">
                <p className="text-sm font-medium mb-1">Original Message:</p>
                <p className="text-sm">{selectedTicket.message}</p>
              </div>

              {/* Chat Messages */}
              <ScrollArea className="flex-1 p-4">
                <div className="space-y-4">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${msg.senderRole === 'AGENT' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div className={`max-w-[70%] rounded-lg p-3 ${
                        msg.senderRole === 'AGENT' 
                          ? 'bg-primary text-primary-foreground' 
                          : 'bg-muted'
                      }`}>
                        <p className="text-sm">{msg.message}</p>
                        <p className="text-xs opacity-70 mt-1">
                          {format(new Date(msg.createdAt), 'h:mm a')}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>

              {/* Message Input */}
              <div className="p-4 border-t bg-card">
                <div className="flex gap-2">
                  <Textarea
                    placeholder="Type your response..."
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    className="flex-1 min-h-[60px]"
                    data-testid="textarea-message"
                  />
                  <Button 
                    onClick={() => sendMessageMutation.mutate(newMessage)}
                    disabled={!newMessage.trim() || sendMessageMutation.isPending}
                    data-testid="button-send-message"
                  >
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <Tabs defaultValue="overview" className="flex-1 flex flex-col">
              <div className="border-b px-4">
                <TabsList className="h-12">
                  <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
                  <TabsTrigger value="knowledge-base" data-testid="tab-knowledge-base">Knowledge Base</TabsTrigger>
                  <TabsTrigger value="canned-responses" data-testid="tab-canned-responses">Canned Responses</TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="overview" className="flex-1 p-6">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardDescription>Total Tickets</CardDescription>
                      <CardTitle className="text-3xl">{ticketCounts.all}</CardTitle>
                    </CardHeader>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardDescription>Open</CardDescription>
                      <CardTitle className="text-3xl text-yellow-600">{ticketCounts.OPEN}</CardTitle>
                    </CardHeader>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardDescription>In Progress</CardDescription>
                      <CardTitle className="text-3xl text-blue-600">{ticketCounts.IN_PROGRESS}</CardTitle>
                    </CardHeader>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardDescription>Resolved</CardDescription>
                      <CardTitle className="text-3xl text-green-600">{ticketCounts.RESOLVED}</CardTitle>
                    </CardHeader>
                  </Card>
                </div>

                <Card>
                  <CardHeader>
                    <CardTitle>Quick Actions</CardTitle>
                  </CardHeader>
                  <CardContent className="flex gap-4">
                    <Button variant="outline" onClick={() => setStatusFilter('OPEN')} data-testid="button-view-open">
                      <AlertCircle className="w-4 h-4 mr-2" />
                      View Open Tickets
                    </Button>
                    <Button variant="outline" onClick={() => setStatusFilter('IN_PROGRESS')} data-testid="button-view-in-progress">
                      <Clock className="w-4 h-4 mr-2" />
                      View In Progress
                    </Button>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="knowledge-base" className="flex-1 p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-semibold">Knowledge Base Articles</h2>
                  <Dialog open={isArticleDialogOpen} onOpenChange={setIsArticleDialogOpen}>
                    <DialogTrigger asChild>
                      <Button data-testid="button-create-article">
                        <Plus className="w-4 h-4 mr-2" />
                        Create Article
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>Create Knowledge Base Article</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div>
                          <label className="text-sm font-medium">Title</label>
                          <Input
                            value={newArticle.title}
                            onChange={(e) => setNewArticle(prev => ({ ...prev, title: e.target.value }))}
                            placeholder="Article title..."
                            data-testid="input-article-title"
                          />
                        </div>
                        <div>
                          <label className="text-sm font-medium">Category</label>
                          <Select
                            value={newArticle.category}
                            onValueChange={(value) => setNewArticle(prev => ({ ...prev, category: value }))}
                          >
                            <SelectTrigger data-testid="select-article-category">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="ORDERS">Orders</SelectItem>
                              <SelectItem value="PAYMENTS">Payments</SelectItem>
                              <SelectItem value="ACCOUNT">Account</SelectItem>
                              <SelectItem value="BUSINESSES">Businesses</SelectItem>
                              <SelectItem value="GENERAL">General</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <label className="text-sm font-medium">Content</label>
                          <Textarea
                            value={newArticle.content}
                            onChange={(e) => setNewArticle(prev => ({ ...prev, content: e.target.value }))}
                            placeholder="Article content..."
                            className="min-h-[200px]"
                            data-testid="textarea-article-content"
                          />
                        </div>
                        <Button
                          onClick={() => createArticleMutation.mutate(newArticle)}
                          disabled={!newArticle.title || !newArticle.content || createArticleMutation.isPending}
                          className="w-full"
                          data-testid="button-save-article"
                        >
                          Create Article
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {articlesLoading ? (
                    <div className="col-span-full text-center text-muted-foreground py-8">Loading articles...</div>
                  ) : articles.length === 0 ? (
                    <div className="col-span-full text-center text-muted-foreground py-8">
                      <BookOpen className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>No articles yet. Create your first article to help customers.</p>
                    </div>
                  ) : (
                    articles.map((article) => (
                      <Card key={article.id} data-testid={`article-card-${article.id}`}>
                        <CardHeader>
                          <div className="flex items-center justify-between">
                            <Badge variant="outline">{article.category}</Badge>
                            <Badge variant={article.isPublished ? "default" : "secondary"}>
                              {article.isPublished ? "Published" : "Draft"}
                            </Badge>
                          </div>
                          <CardTitle className="text-lg">{article.title}</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-sm text-muted-foreground line-clamp-3">{article.content}</p>
                          <div className="flex items-center gap-4 mt-4 text-xs text-muted-foreground">
                            <span>{article.viewCount} views</span>
                            <span>{article.helpfulCount} helpful</span>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </TabsContent>

              <TabsContent value="canned-responses" className="flex-1 p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-semibold flex items-center gap-2">
                    <Zap className="w-5 h-5" />
                    Canned Responses
                  </h2>
                  <Dialog open={isCannedDialogOpen} onOpenChange={setIsCannedDialogOpen}>
                    <DialogTrigger asChild>
                      <Button data-testid="button-create-canned">
                        <Plus className="w-4 h-4 mr-2" />
                        Create Response
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>Create Canned Response</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div>
                          <label className="text-sm font-medium">Title</label>
                          <Input
                            value={newCannedResponse.title}
                            onChange={(e) => setNewCannedResponse(prev => ({ ...prev, title: e.target.value }))}
                            placeholder="Response title..."
                            data-testid="input-canned-title"
                          />
                        </div>
                        <div>
                          <label className="text-sm font-medium">Category</label>
                          <Select
                            value={newCannedResponse.category}
                            onValueChange={(value) => setNewCannedResponse(prev => ({ ...prev, category: value }))}
                          >
                            <SelectTrigger data-testid="select-canned-category">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="greeting">Greeting</SelectItem>
                              <SelectItem value="closing">Closing</SelectItem>
                              <SelectItem value="common-issue">Common Issue</SelectItem>
                              <SelectItem value="billing">Billing</SelectItem>
                              <SelectItem value="technical">Technical</SelectItem>
                              <SelectItem value="general">General</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <label className="text-sm font-medium">Content</label>
                          <Textarea
                            value={newCannedResponse.content}
                            onChange={(e) => setNewCannedResponse(prev => ({ ...prev, content: e.target.value }))}
                            placeholder="Response content..."
                            className="min-h-[150px]"
                            data-testid="textarea-canned-content"
                          />
                        </div>
                        <Button
                          onClick={() => createCannedMutation.mutate(newCannedResponse)}
                          disabled={!newCannedResponse.title || !newCannedResponse.content || createCannedMutation.isPending}
                          className="w-full"
                          data-testid="button-save-canned"
                        >
                          Create Response
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {cannedLoading ? (
                    <div className="col-span-full text-center text-muted-foreground py-8">Loading canned responses...</div>
                  ) : cannedResponses.length === 0 ? (
                    <div className="col-span-full text-center text-muted-foreground py-8">
                      <Zap className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>No canned responses yet. Create your first response to speed up support.</p>
                    </div>
                  ) : (
                    cannedResponses.map((response: any) => (
                      <Card key={response.id} data-testid={`canned-card-${response.id}`}>
                        <CardHeader>
                          <div className="flex items-center justify-between">
                            <Badge variant="outline">{response.category}</Badge>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              onClick={() => deleteCannedMutation.mutate(response.id)}
                              data-testid={`button-delete-canned-${response.id}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                          <CardTitle className="text-lg">{response.title}</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-sm text-muted-foreground line-clamp-3">{response.content}</p>
                          <div className="flex items-center gap-2 mt-4 text-xs text-muted-foreground">
                            <Zap className="w-3 h-3" />
                            <span>{response.usageCount || 0} uses</span>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </TabsContent>
            </Tabs>
          )}
        </div>
      </div>
    </div>
  );
}
