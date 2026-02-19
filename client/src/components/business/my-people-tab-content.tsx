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

const mockClients = [
  { id: 1, name: 'Sarah Johnson', email: 'sarah.j@email.com', phone: '+1 555-0101', avatar: null, lastMessage: 'Thanks for the great service!', lastMessageTime: '2 min ago', unread: 2, online: true, totalSpent: 1250.00, visitCount: 24 },
  { id: 2, name: 'Michael Chen', email: 'mchen@email.com', phone: '+1 555-0102', avatar: null, lastMessage: 'What time do you close today?', lastMessageTime: '15 min ago', unread: 1, online: true, totalSpent: 890.50, visitCount: 18 },
  { id: 3, name: 'Emily Davis', email: 'emily.d@email.com', phone: '+1 555-0103', avatar: null, lastMessage: 'Can I make a reservation for Saturday?', lastMessageTime: '1 hr ago', unread: 0, online: false, totalSpent: 2100.75, visitCount: 32 },
  { id: 4, name: 'James Wilson', email: 'jwilson@email.com', phone: '+1 555-0104', avatar: null, lastMessage: 'The food was amazing!', lastMessageTime: '3 hrs ago', unread: 0, online: false, totalSpent: 675.25, visitCount: 12 },
  { id: 5, name: 'Lisa Martinez', email: 'lisa.m@email.com', phone: '+1 555-0105', avatar: null, lastMessage: 'Do you have gluten-free options?', lastMessageTime: '5 hrs ago', unread: 0, online: true, totalSpent: 1540.00, visitCount: 28 },
  { id: 6, name: 'David Brown', email: 'dbrown@email.com', phone: '+1 555-0106', avatar: null, lastMessage: 'Perfect, see you then!', lastMessageTime: 'Yesterday', unread: 0, online: false, totalSpent: 3200.50, visitCount: 45 },
  { id: 7, name: 'Amanda Taylor', email: 'ataylor@email.com', phone: '+1 555-0107', avatar: null, lastMessage: 'Thanks for the discount!', lastMessageTime: 'Yesterday', unread: 0, online: false, totalSpent: 920.00, visitCount: 15 },
  { id: 8, name: 'Robert Garcia', email: 'rgarcia@email.com', phone: '+1 555-0108', avatar: null, lastMessage: 'Great experience as always', lastMessageTime: '2 days ago', unread: 0, online: false, totalSpent: 1875.25, visitCount: 22 },
];

const mockConversations: Record<number, Array<{ id: number; sender: 'client' | 'business'; message: string; timestamp: string }>> = {
  1: [
    { id: 1, sender: 'client', message: 'Hi! I wanted to ask about your lunch specials.', timestamp: '10:30 AM' },
    { id: 2, sender: 'business', message: 'Hello Sarah! We have a great lunch menu today. Our special is grilled salmon with seasonal vegetables for $18.99.', timestamp: '10:32 AM' },
    { id: 3, sender: 'client', message: 'That sounds delicious! Can I make a reservation for 2 at noon?', timestamp: '10:35 AM' },
    { id: 4, sender: 'business', message: 'Absolutely! I\'ve reserved a table for 2 at noon. See you then!', timestamp: '10:36 AM' },
    { id: 5, sender: 'client', message: 'Thanks for the great service!', timestamp: '2:15 PM' },
  ],
  2: [
    { id: 1, sender: 'client', message: 'Hello, I was wondering about your hours.', timestamp: '11:00 AM' },
    { id: 2, sender: 'business', message: 'Hi Michael! We\'re open from 11 AM to 10 PM today.', timestamp: '11:05 AM' },
    { id: 3, sender: 'client', message: 'What time do you close today?', timestamp: '11:30 AM' },
  ],
  3: [
    { id: 1, sender: 'client', message: 'Hi there! Love your restaurant.', timestamp: '9:00 AM' },
    { id: 2, sender: 'business', message: 'Thank you so much Emily! We appreciate your support.', timestamp: '9:15 AM' },
    { id: 3, sender: 'client', message: 'Can I make a reservation for Saturday?', timestamp: '10:00 AM' },
  ],
};

const mockTopSpenders = [
  { rank: 1, name: 'David Brown', totalSpent: 3200.50, orders: 45, avgOrder: 71.12 },
  { rank: 2, name: 'Emily Davis', totalSpent: 2100.75, orders: 32, avgOrder: 65.65 },
  { rank: 3, name: 'Robert Garcia', totalSpent: 1875.25, orders: 22, avgOrder: 85.24 },
  { rank: 4, name: 'Lisa Martinez', totalSpent: 1540.00, orders: 28, avgOrder: 55.00 },
  { rank: 5, name: 'Sarah Johnson', totalSpent: 1250.00, orders: 24, avgOrder: 52.08 },
  { rank: 6, name: 'Amanda Taylor', totalSpent: 920.00, orders: 15, avgOrder: 61.33 },
  { rank: 7, name: 'Michael Chen', totalSpent: 890.50, orders: 18, avgOrder: 49.47 },
  { rank: 8, name: 'James Wilson', totalSpent: 675.25, orders: 12, avgOrder: 56.27 },
  { rank: 9, name: 'Jennifer Lee', totalSpent: 620.00, orders: 10, avgOrder: 62.00 },
  { rank: 10, name: 'William Moore', totalSpent: 545.75, orders: 9, avgOrder: 60.64 },
];

const mockFrequentVisitors = [
  { rank: 1, name: 'David Brown', visitCount: 45, lastVisit: '2 days ago', memberSince: 'Jan 2024' },
  { rank: 2, name: 'Emily Davis', visitCount: 32, lastVisit: '1 week ago', memberSince: 'Feb 2024' },
  { rank: 3, name: 'Lisa Martinez', visitCount: 28, lastVisit: 'Yesterday', memberSince: 'Mar 2024' },
  { rank: 4, name: 'Sarah Johnson', visitCount: 24, lastVisit: '3 days ago', memberSince: 'Jan 2024' },
  { rank: 5, name: 'Robert Garcia', visitCount: 22, lastVisit: '5 days ago', memberSince: 'Apr 2024' },
  { rank: 6, name: 'Michael Chen', visitCount: 18, lastVisit: 'Today', memberSince: 'May 2024' },
  { rank: 7, name: 'Amanda Taylor', visitCount: 15, lastVisit: '1 week ago', memberSince: 'Jun 2024' },
  { rank: 8, name: 'James Wilson', visitCount: 12, lastVisit: '2 weeks ago', memberSince: 'Jul 2024' },
  { rank: 9, name: 'Patricia White', visitCount: 11, lastVisit: '4 days ago', memberSince: 'Aug 2024' },
  { rank: 10, name: 'Christopher Hall', visitCount: 10, lastVisit: '1 week ago', memberSince: 'Sep 2024' },
];

const mockTopProducts = [
  { rank: 1, name: 'Grilled Salmon', category: 'Main Course', unitsSold: 245, revenue: 6608.55, rating: 4.9 },
  { rank: 2, name: 'Beef Tenderloin', category: 'Main Course', unitsSold: 198, revenue: 6530.02, rating: 4.8 },
  { rank: 3, name: 'Chocolate Lava Cake', category: 'Dessert', unitsSold: 312, revenue: 3116.88, rating: 4.9 },
  { rank: 4, name: 'Caesar Salad', category: 'Appetizer', unitsSold: 287, revenue: 3157.00, rating: 4.7 },
  { rank: 5, name: 'Lobster Bisque', category: 'Soup', unitsSold: 156, revenue: 2340.00, rating: 4.8 },
  { rank: 6, name: 'Tiramisu', category: 'Dessert', unitsSold: 203, revenue: 1824.97, rating: 4.6 },
  { rank: 7, name: 'Grilled Chicken Salad', category: 'Main Course', unitsSold: 178, revenue: 2667.22, rating: 4.5 },
  { rank: 8, name: 'Margherita Pizza', category: 'Main Course', unitsSold: 165, revenue: 2474.35, rating: 4.7 },
  { rank: 9, name: 'Fresh Lemonade', category: 'Beverage', unitsSold: 425, revenue: 2122.75, rating: 4.4 },
  { rank: 10, name: 'Garlic Bread', category: 'Appetizer', unitsSold: 356, revenue: 1780.00, rating: 4.3 },
];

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
              <div className="w-80 border-r flex flex-col">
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
                  <div className="p-2">
                    {filteredClients.map((client) => (
                      <div
                        key={client.id}
                        onClick={() => setSelectedClient(client)}
                        className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors ${
                          selectedClient.id === client.id ? 'bg-primary/10' : 'hover:bg-muted'
                        }`}
                      >
                        <div className="relative">
                          <Avatar>
                            <AvatarImage src={client.avatar || undefined} />
                            <AvatarFallback>{getInitials(client.name)}</AvatarFallback>
                          </Avatar>
                          {client.online && (
                            <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-background" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <p className="font-medium truncate">{client.name}</p>
                            {client.unread > 0 && (
                              <Badge variant="default" className="ml-2 h-5 w-5 p-0 flex items-center justify-center text-xs">
                                {client.unread}
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground truncate">{client.lastMessage}</p>
                          <p className="text-xs text-muted-foreground">{client.lastMessageTime}</p>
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
                    <p className="text-2xl font-bold">$18,618.00</p>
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
                    <p className="text-2xl font-bold">156</p>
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
                    <p className="text-2xl font-bold">$58.42</p>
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
              <div className="space-y-3">
                {mockTopSpenders.map((client) => (
                  <div key={client.rank} className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="w-8 flex justify-center">{getRankBadge(client.rank)}</div>
                      <Avatar className="h-10 w-10">
                        <AvatarFallback>{getInitials(client.name)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium">{client.name}</p>
                        <p className="text-sm text-muted-foreground">{client.orders} {t('business.people.orders', 'orders')} • ${client.avgOrder.toFixed(2)} {t('business.people.avg', 'avg')}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-green-600">${client.totalSpent.toFixed(2)}</p>
                      <p className="text-xs text-muted-foreground">{t('business.people.totalSpent', 'Total Spent')}</p>
                    </div>
                  </div>
                ))}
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
              <div className="space-y-3">
                {mockFrequentVisitors.map((client) => (
                  <div key={client.rank} className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="w-8 flex justify-center">{getRankBadge(client.rank)}</div>
                      <Avatar className="h-10 w-10">
                        <AvatarFallback>{getInitials(client.name)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium">{client.name}</p>
                        <p className="text-sm text-muted-foreground">{t('business.people.lastVisit', 'Last visit')}: {client.lastVisit}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-blue-600">{client.visitCount} {t('business.people.visits', 'visits')}</p>
                      <p className="text-xs text-muted-foreground">{t('business.people.since', 'Since')} {client.memberSince}</p>
                    </div>
                  </div>
                ))}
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
              <div className="space-y-3">
                {mockTopProducts.map((product) => (
                  <div key={product.rank} className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="w-8 flex justify-center">{getRankBadge(product.rank)}</div>
                      <div>
                        <p className="font-medium">{product.name}</p>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-xs">{product.category}</Badge>
                          <span className="text-sm text-muted-foreground flex items-center gap-1">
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
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
