import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { useLanguage } from "@/hooks/use-language";
import { 
  MessageSquare, 
  Users, 
  TrendingUp, 
  Search,
  Send,
  Phone,
  Mail,
  DollarSign,
  ShoppingBag,
  Star,
  Clock,
  Crown,
  Award,
  BarChart3
} from 'lucide-react';

interface MyPeopleTabContentProps {
  businessAccount: any;
}

const mockClients: any[] = [];

const mockConversations: Record<number, Array<{ id: number; sender: 'client' | 'business'; message: string; timestamp: string }>> = {};

const mockTopSpenders: any[] = [];

const mockFrequentVisitors: any[] = [];

const mockTopProducts: any[] = [];

export function MyPeopleTabContent({ businessAccount }: MyPeopleTabContentProps) {
  const { t } = useLanguage();
  const [activeSubTab, setActiveSubTab] = useState('communication');
  const [selectedClient, setSelectedClient] = useState(mockClients[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [newMessage, setNewMessage] = useState('');

  const filteredClients = mockClients.filter(client =>
    client.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    client.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const currentConversation = mockConversations[selectedClient.id] || [];

  const handleSendMessage = () => {
    if (newMessage.trim()) {
      setNewMessage('');
    }
  };

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
  };

  const getRankBadge = (rank: number) => {
    if (rank === 1) return <Crown className="h-4 w-4 text-yellow-500" />;
    if (rank === 2) return <Award className="h-4 w-4 text-gray-400" />;
    if (rank === 3) return <Award className="h-4 w-4 text-amber-600" />;
    return <span className="text-muted-foreground font-medium">#{rank}</span>;
  };

  return (
    <div className="space-y-6">
      <Tabs value={activeSubTab} onValueChange={setActiveSubTab}>
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="communication" className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            {t('business.people.communication', 'Communication')}
          </TabsTrigger>
          <TabsTrigger value="top-clients" className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            {t('business.people.topClients', 'Top Clients')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="communication" className="mt-6">
          <Card className="h-[600px]">
            <div className="flex h-full">
              <div className="w-80 border-r flex flex-col overflow-x-auto min-w-0">
                <div className="p-4 border-b">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder={t('business.people.searchClients', 'Search clients...')}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>
                <ScrollArea className="flex-1">
                  <div className="p-2 min-w-0">
                    {filteredClients.map((client) => (
                      <div
                        key={client.id}
                        onClick={() => setSelectedClient(client)}
                        className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors min-w-0 ${
                          selectedClient.id === client.id ? 'bg-primary/10' : 'hover:bg-muted'
                        }`}
                      >
                        <div className="relative flex-shrink-0">
                          <Avatar>
                            <AvatarImage src={client.avatar || undefined} />
                            <AvatarFallback>{getInitials(client.name)}</AvatarFallback>
                          </Avatar>
                          {client.online && (
                            <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-background" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0 overflow-hidden">
                          <div className="flex items-center justify-between gap-1">
                            <p className="font-medium truncate">{client.name}</p>
                            {client.unread > 0 && (
                              <Badge variant="default" className="flex-shrink-0 h-5 w-5 p-0 flex items-center justify-center text-xs">
                                {client.unread}
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground truncate">{client.lastMessage}</p>
                          <p className="text-xs text-muted-foreground truncate">{client.lastMessageTime}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>

              <div className="flex-1 flex flex-col">
                <div className="p-4 border-b flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Avatar>
                      <AvatarImage src={selectedClient.avatar || undefined} />
                      <AvatarFallback>{getInitials(selectedClient.name)}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium">{selectedClient.name}</p>
                      <p className="text-sm text-muted-foreground flex items-center gap-1">
                        {selectedClient.online ? (
                          <>
                            <span className="w-2 h-2 bg-green-500 rounded-full" />
                            {t('business.people.online', 'Online')}
                          </>
                        ) : (
                          t('business.people.offline', 'Offline')
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        if (selectedClient?.phone) {
                          window.open(`tel:${selectedClient.phone}`, '_self');
                        }
                      }}
                    >
                      <Phone className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        if (selectedClient?.email) {
                          window.open(`mailto:${selectedClient.email}`, '_self');
                        }
                      }}
                    >
                      <Mail className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <ScrollArea className="flex-1 p-4">
                  <div className="space-y-4">
                    {currentConversation.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex ${msg.sender === 'business' ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[70%] rounded-lg px-4 py-2 ${
                            msg.sender === 'business'
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-muted'
                          }`}
                        >
                          <p className="text-sm">{msg.message}</p>
                          <p className={`text-xs mt-1 ${
                            msg.sender === 'business' ? 'text-primary-foreground/70' : 'text-muted-foreground'
                          }`}>
                            {msg.timestamp}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>

                <div className="p-4 border-t">
                  <div className="flex gap-2">
                    <Input
                      placeholder={t('business.people.typeMessage', 'Type a message...')}
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                      className="flex-1"
                    />
                    <Button onClick={handleSendMessage}>
                      <Send className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="top-clients" className="mt-6 space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-green-600" />
                  <div>
                    <p className="text-sm text-muted-foreground">{t('business.people.totalRevenue', 'Total Revenue')}</p>
                    <p className="text-2xl font-bold">$0.00</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-blue-600" />
                  <div>
                    <p className="text-sm text-muted-foreground">{t('business.people.activeClients', 'Active Clients')}</p>
                    <p className="text-2xl font-bold">0</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-purple-600" />
                  <div>
                    <p className="text-sm text-muted-foreground">{t('business.people.avgOrderValue', 'Avg. Order Value')}</p>
                    <p className="text-2xl font-bold">$0.00</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-green-600" />
                {t('business.people.top10BySpending', 'Top 10 Clients by Spending')}
              </CardTitle>
              <CardDescription>{t('business.people.clientsMostSpent', 'Clients who have spent the most at your business')}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 overflow-x-auto">
                {mockTopSpenders.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">{t('business.people.noClientData', 'No client spending data available yet.')}</p>
                ) : (
                  mockTopSpenders.map((client) => (
                    <div key={client.rank} className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors">
                      <div className="flex items-center gap-4">
                        <div className="w-8 flex justify-center">{getRankBadge(client.rank)}</div>
                        <Avatar className="h-10 w-10">
                          <AvatarFallback>{getInitials(client.name)}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-medium truncate">{client.name}</p>
                            <p className="text-sm text-muted-foreground whitespace-nowrap">{client.orders} {t('business.people.orders', 'orders')} • ${client.avgOrder.toFixed(2)} {t('business.people.avg', 'avg')}</p>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-green-600">${client.totalSpent.toFixed(2)}</p>
                        <p className="text-xs text-muted-foreground">{t('business.people.totalSpent', 'Total Spent')}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-blue-600" />
                {t('business.people.top10FrequentVisitors', 'Top 10 Most Frequent Visitors')}
              </CardTitle>
              <CardDescription>{t('business.people.clientsMostOften', 'Clients who visit your business most often')}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 overflow-x-auto">
                {mockFrequentVisitors.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">{t('business.people.noVisitorData', 'No visitor frequency data available yet.')}</p>
                ) : (
                  mockFrequentVisitors.map((client) => (
                    <div key={client.rank} className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors">
                      <div className="flex items-center gap-4">
                        <div className="w-8 flex justify-center">{getRankBadge(client.rank)}</div>
                        <Avatar className="h-10 w-10">
                          <AvatarFallback>{getInitials(client.name)}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{client.name}</p>
                          <p className="text-sm text-muted-foreground truncate">{t('business.people.lastVisit', 'Last visit')}: {client.lastVisit}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-blue-600">{client.visitCount} {t('business.people.visits', 'visits')}</p>
                        <p className="text-xs text-muted-foreground">{t('business.people.since', 'Since')} {client.memberSince}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingBag className="h-5 w-5 text-purple-600" />
                {t('business.people.top10BestSelling', 'Top 10 Best-Selling Products')}
              </CardTitle>
              <CardDescription>{t('business.people.mostPopularItems', 'Your most popular menu items and services')}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 overflow-x-auto">
                {mockTopProducts.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">{t('business.people.noProductData', 'No product performance data available yet.')}</p>
                ) : (
                  mockTopProducts.map((product) => (
                    <div key={product.rank} className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors">
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className="w-8 flex-shrink-0 flex justify-center">{getRankBadge(product.rank)}</div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{product.name}</p>
                          <div className="flex items-center gap-2">
                            <Badge variant="secondary" className="text-xs truncate max-w-[100px]">{product.category}</Badge>
                            <span className="text-sm text-muted-foreground flex items-center gap-1 flex-shrink-0">
                              <Star className="h-3 w-3 text-yellow-500 fill-yellow-500" />
                              {product.rating}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-purple-600">{product.unitsSold} {t('business.people.sold', 'sold')}</p>
                        <p className="text-xs text-muted-foreground">${product.revenue.toFixed(2)} {t('business.people.revenue', 'revenue')}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
