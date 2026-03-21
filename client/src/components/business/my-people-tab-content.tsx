import { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useLanguage } from "@/hooks/use-language";
import { useFriends, Friend } from "@/hooks/use-friends";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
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

export function MyPeopleTabContent({ businessAccount }: MyPeopleTabContentProps) {
  const { t } = useLanguage();
  const { friends, isLoadingFriends } = useFriends();
  const [activeSubTab, setActiveSubTab] = useState('communication');
  const [selectedFriendId, setSelectedFriendId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [newMessage, setNewMessage] = useState('');

  const filteredFriends = useMemo(() => {
    return (friends || []).filter((friend: Friend) =>
      friend.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      friend.username.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [friends, searchQuery]);

  const selectedFriend = useMemo(() => {
    if (selectedFriendId) {
      return friends.find((f: Friend) => f.id === selectedFriendId);
    }
    return filteredFriends[0] || null;
  }, [selectedFriendId, friends, filteredFriends]);

  const { toast } = useToast();

  const handleSendMessage = async () => {
    if (newMessage.trim() && selectedFriend) {
      try {
        await apiRequest('POST', '/api/messages', {
          content: newMessage.trim(),
          recipientId: selectedFriend.userId || selectedFriend.friendId,
        });
        setNewMessage('');
        toast({ title: t('common.success', 'Sent'), description: t('myPeople.messageSent', 'Message sent successfully') });
      } catch {
        toast({ title: t('common.error', 'Error'), description: t('myPeople.messageFailed', 'Failed to send message'), variant: 'destructive' });
      }
    }
  };

  const getInitials = (name: string) => {
    if (!name) return '??';
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
  };

  const getRankBadge = (rank: number) => {
    if (rank === 1) return <Crown className="h-4 w-4 text-yellow-500" />;
    if (rank === 2) return <Award className="h-4 w-4 text-gray-400" />;
    if (rank === 3) return <Award className="h-4 w-4 text-amber-600" />;
    return <span className="text-muted-foreground font-medium">#{rank}</span>;
  };

  if (isLoadingFriends) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-pulse flex flex-col items-center gap-4">
          <Users className="h-12 w-12 text-muted-foreground" />
          <p>{t('common.loading', 'Loading...')}</p>
        </div>
      </div>
    );
  }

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
          {friends.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">{t('business.people.noConnections', 'No Connections Yet')}</h3>
                <p className="text-muted-foreground">
                  {t('business.people.noConnectionsDesc', 'Your friends and connections will appear here.')}
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card className="h-[600px]">
              <div className="flex h-full">
                <div className="w-80 border-r flex flex-col overflow-x-auto min-w-0">
                  <div className="p-4 border-b">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder={t('business.people.searchClients', 'Search connections...')}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-9"
                      />
                    </div>
                  </div>
                  <ScrollArea className="flex-1">
                    <div className="p-2 min-w-0">
                      {filteredFriends.map((friend: Friend) => (
                        <div
                          key={friend.id}
                          onClick={() => setSelectedFriendId(friend.id)}
                          className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors min-w-0 ${
                            selectedFriend?.id === friend.id ? 'bg-primary/10' : 'hover:bg-muted'
                          }`}
                        >
                          <div className="relative flex-shrink-0">
                            <Avatar>
                              <AvatarImage src={friend.profilePicture || undefined} />
                              <AvatarFallback>{getInitials(friend.fullName || friend.username)}</AvatarFallback>
                            </Avatar>
                            {friend.isOnline && (
                              <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-background" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0 overflow-hidden">
                            <div className="flex items-center justify-between gap-1">
                              <p className="font-medium truncate">{friend.fullName || friend.username}</p>
                            </div>
                            <p className="text-sm text-muted-foreground truncate">
                              {friend.isOnline ? t('business.people.online', 'Online') : t('business.people.offline', 'Offline')}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </div>

                <div className="flex-1 flex flex-col">
                  {selectedFriend ? (
                    <>
                      <div className="p-4 border-b flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Avatar>
                            <AvatarImage src={selectedFriend.profilePicture || undefined} />
                            <AvatarFallback>{getInitials(selectedFriend.fullName || selectedFriend.username)}</AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium">{selectedFriend.fullName || selectedFriend.username}</p>
                            <p className="text-sm text-muted-foreground flex items-center gap-1">
                              {selectedFriend.isOnline ? (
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
                          {selectedFriend.phoneNumber && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                window.open(`tel:${selectedFriend.phoneNumber}`, '_self');
                              }}
                            >
                              <Phone className="h-4 w-4" />
                            </Button>
                          )}
                          {selectedFriend.email && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                window.open(`mailto:${selectedFriend.email}`, '_self');
                              }}
                            >
                              <Mail className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>

                      <ScrollArea className="flex-1 p-4">
                        <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                          <MessageSquare className="h-12 w-12 mb-4 opacity-20" />
                          <p>{t('business.people.startConversation', 'Select a conversation to start chatting.')}</p>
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
                    </>
                  ) : (
                    <div className="flex-1 flex items-center justify-center text-muted-foreground">
                      <p>{t('business.people.selectToChat', 'Select someone to start chatting')}</p>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="top-clients" className="mt-6 space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-green-600" />
                  <div>
                    <p className="text-sm text-muted-foreground">{t('business.people.totalRevenue', 'Total Revenue')}</p>
                    <p className="text-2xl font-bold">--</p>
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
                    <p className="text-2xl font-bold">--</p>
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
                    <p className="text-2xl font-bold">--</p>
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
                <p className="text-center text-muted-foreground py-8">{t('business.people.noClientData', 'No client spending data available yet.')}</p>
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
                <p className="text-center text-muted-foreground py-8">{t('business.people.noVisitorData', 'No visitor frequency data available yet.')}</p>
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
                <p className="text-center text-muted-foreground py-8">{t('business.people.noProductData', 'No product performance data available yet.')}</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
