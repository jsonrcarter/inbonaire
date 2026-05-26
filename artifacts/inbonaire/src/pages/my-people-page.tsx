import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { MyPeopleTabContent } from "@/components/business/my-people-tab-content";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useLocation } from "wouter";
import { Users, ArrowLeft, Search, UserPlus, MessageCircle, Loader2, Check } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useFriends } from "@/hooks/use-friends";

export default function MyPeoplePage() {
  const { user } = useAuth();
  const [location, navigate] = useLocation();
  const { t } = useLanguage();
  const { toast } = useToast();
  const { friends } = useFriends();
  const [searchQuery, setSearchQuery] = useState('');

  const returnTo = new URLSearchParams(window.location.search).get('from') || '/chat';

  const { data: businessData, isLoading } = useQuery<{ businessAccount: any; business: any }>({
    queryKey: ["/api/user/business"],
    enabled: !!user,
  });

  const { data: searchResults = [], isLoading: searchLoading } = useQuery<any[]>({
    queryKey: ['/api/users/search', searchQuery],
    queryFn: async () => {
      if (!searchQuery.trim() || searchQuery.length < 2) return [];
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(searchQuery)}&limit=20`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: searchQuery.length >= 2,
  });

  const sendFriendRequestMutation = useMutation({
    mutationFn: (recipientId: number) => apiRequest('POST', '/api/friends/request', { recipientId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/friends'] });
      toast({ title: 'Friend request sent', description: 'They will be notified of your request.' });
    },
    onError: (err: any) => {
      toast({ title: 'Error', description: err?.message || 'Failed to send friend request.', variant: 'destructive' });
    },
  });

  const friendIds = new Set(friends.map((f: any) => f.id));

  if (isLoading) {
    return (
      <div className="container max-w-7xl mx-auto p-4 pb-nav-safe">
        <div className="flex items-center gap-2 mb-6">
          <Users className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">{t('myPeople.title')}</h1>
        </div>
        <Card>
          <CardContent className="py-12 text-center">
            <div className="animate-pulse">{t('common.loading')}</div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!businessData?.businessAccount) {
    return (
      <div className="container max-w-7xl mx-auto p-4 pb-nav-safe px-2 sm:px-4">
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" size="icon" onClick={() => navigate(returnTo)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <Users className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold">Find Friends</h1>
          </div>
        </div>

        <div className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or username…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              autoFocus
            />
          </div>

          {searchQuery.length >= 2 && (
            <Card>
              <CardContent className="p-2">
                {searchLoading ? (
                  <div className="flex items-center justify-center py-8 gap-2 text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-sm">Searching…</span>
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="py-8 text-center text-muted-foreground text-sm">No users found for "{searchQuery}"</div>
                ) : (
                  <div className="space-y-1">
                    {searchResults
                      .filter((r: any) => r.id !== user?.id)
                      .map((result: any) => {
                        const isFriend = friendIds.has(result.id);
                        return (
                          <div key={result.id} className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50">
                            <Avatar className="h-10 w-10 shrink-0">
                              <AvatarImage src={result.profilePicture} />
                              <AvatarFallback className="text-sm font-semibold bg-primary/10 text-primary">
                                {(result.fullName || result.username || '?').slice(0, 2).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium text-sm truncate">{result.fullName || result.username}</p>
                              <p className="text-xs text-muted-foreground truncate">@{result.username}</p>
                            </div>
                            {isFriend ? (
                              <div className="flex items-center gap-2">
                                <Badge variant="secondary" className="text-xs gap-1">
                                  <Check className="h-3 w-3" /> Friends
                                </Badge>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 text-xs"
                                  onClick={() => navigate(`/chat?userId=${result.id}`)}
                                >
                                  <MessageCircle className="h-3 w-3 mr-1" /> Chat
                                </Button>
                              </div>
                            ) : (
                              <Button
                                size="sm"
                                className="h-8 text-xs"
                                onClick={() => sendFriendRequestMutation.mutate(result.id)}
                                disabled={sendFriendRequestMutation.isPending}
                              >
                                <UserPlus className="h-3 w-3 mr-1" /> Add
                              </Button>
                            )}
                          </div>
                        );
                      })}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {searchQuery.length === 0 && friends.length > 0 && (
            <div>
              <p className="text-sm text-muted-foreground mb-3 font-medium">Your friends ({friends.length})</p>
              <Card>
                <CardContent className="p-2">
                  <div className="space-y-1">
                    {(friends as any[]).map((friend: any) => (
                      <div key={friend.id} className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50">
                        <Avatar className="h-10 w-10 shrink-0">
                          <AvatarImage src={friend.profilePicture} />
                          <AvatarFallback className="text-sm font-semibold bg-primary/10 text-primary">
                            {(friend.fullName || friend.username || '?').slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate">{friend.fullName || friend.username}</p>
                          <p className="text-xs text-muted-foreground">@{friend.username}</p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={() => navigate(`/chat?userId=${friend.id}`)}
                        >
                          <MessageCircle className="h-3 w-3 mr-1" /> Chat
                        </Button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {searchQuery.length === 0 && friends.length === 0 && (
            <div className="py-16 text-center">
              <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="font-semibold mb-1">No friends yet</p>
              <p className="text-sm text-muted-foreground">Search for people to connect with on inBonaire.</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="container max-w-7xl mx-auto p-4 pb-nav-safe px-2 sm:px-4">
      <div className="flex items-center gap-4 mb-6">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate("/business-dashboard")}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex items-center gap-2">
          <Users className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">{t('myPeople.title')}</h1>
        </div>
      </div>

      <MyPeopleTabContent businessAccount={businessData.businessAccount} />
    </div>
  );
}
