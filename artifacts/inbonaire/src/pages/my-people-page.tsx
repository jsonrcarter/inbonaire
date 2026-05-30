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
import {
  Users,
  ArrowLeft,
  Search,
  UserPlus,
  MessageCircle,
  Loader2,
  Check,
  Activity,
  ShoppingBag,
  Star,
  Trophy,
  Clock,
} from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useFriends } from "@/hooks/use-friends";
import { formatDistanceToNow } from "date-fns";

interface ActivityItem {
  id: string;
  type: "order" | "review" | "challenge" | "event";
  userId: number;
  userName: string;
  userAvatar?: string | null;
  description: string;
  detail?: string | null;
  timestamp: string;
}

function ActivityIcon({ type }: { type: ActivityItem["type"] }) {
  switch (type) {
    case "order":
      return <ShoppingBag className="h-4 w-4 text-blue-500" />;
    case "review":
      return <Star className="h-4 w-4 text-yellow-500" />;
    case "challenge":
      return <Trophy className="h-4 w-4 text-purple-500" />;
    case "event":
      return <Activity className="h-4 w-4 text-green-500" />;
    default:
      return <Activity className="h-4 w-4 text-muted-foreground" />;
  }
}

function ActivityFeedTab() {
  const { data: activities = [], isLoading, error } = useQuery<ActivityItem[]>({
    queryKey: ["/api/friends/activity-feed"],
    refetchInterval: 60_000,
  });

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="flex items-start gap-3 p-3 rounded-xl animate-pulse">
            <div className="h-10 w-10 rounded-full bg-muted shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-40 bg-muted rounded" />
              <div className="h-3 w-56 bg-muted rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error || activities.length === 0) {
    return (
      <div className="py-16 text-center">
        <Activity className="h-12 w-12 mx-auto text-muted-foreground/40 mb-4" />
        <p className="font-semibold mb-1">No activity yet</p>
        <p className="text-sm text-muted-foreground">
          When your friends order, leave reviews, or join challenges, it'll appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {activities.map((item) => (
        <div key={item.id} className="flex items-start gap-3 p-3 rounded-xl hover:bg-muted/50 transition-colors">
          <div className="relative shrink-0">
            <Avatar className="h-10 w-10">
              <AvatarImage src={item.userAvatar ?? undefined} />
              <AvatarFallback className="text-sm font-semibold bg-primary/10 text-primary">
                {(item.userName || "?").slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="absolute -bottom-0.5 -right-0.5 h-5 w-5 rounded-full bg-background flex items-center justify-center border border-border">
              <ActivityIcon type={item.type} />
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm">
              <span className="font-semibold">{item.userName}</span>{" "}
              <span className="text-muted-foreground">{item.description}</span>
            </p>
            {item.detail && (
              <p className="text-xs text-muted-foreground mt-0.5 truncate">{item.detail}</p>
            )}
            <p className="text-xs text-muted-foreground/60 mt-0.5 flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {formatDistanceToNow(new Date(item.timestamp), { addSuffix: true })}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function MyPeoplePage() {
  const { user } = useAuth();
  const [location, navigate] = useLocation();
  const { t } = useLanguage();
  const { toast } = useToast();
  const { friends } = useFriends();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"friends" | "activity">("friends");

  const returnTo = new URLSearchParams(window.location.search).get("from") || "/chat";

  const { data: businessData, isLoading } = useQuery<{ businessAccount: any; business: any }>({
    queryKey: ["/api/user/business"],
    enabled: !!user,
  });

  const { data: searchResults = [], isLoading: searchLoading } = useQuery<any[]>({
    queryKey: ["/api/users/search", searchQuery],
    queryFn: async () => {
      if (!searchQuery.trim() || searchQuery.length < 2) return [];
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(searchQuery)}&limit=20`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: searchQuery.length >= 2,
  });

  const sendFriendRequestMutation = useMutation({
    mutationFn: (recipientId: number) =>
      apiRequest("POST", "/api/friends/request", { recipientId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/friends"] });
      toast({ title: "Friend request sent", description: "They will be notified of your request." });
    },
    onError: (err: any) => {
      toast({
        title: "Error",
        description: err?.message || "Failed to send friend request.",
        variant: "destructive",
      });
    },
  });

  const friendIds = new Set(friends.map((f: any) => f.id));

  if (isLoading) {
    return (
      <div className="container max-w-7xl mx-auto p-4 pb-nav-safe">
        <div className="flex items-center gap-2 mb-6">
          <Users className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">{t("myPeople.title")}</h1>
        </div>
        <Card>
          <CardContent className="py-12 text-center">
            <div className="animate-pulse">{t("common.loading")}</div>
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

        <div className="flex gap-1 mb-4 p-1 bg-muted rounded-xl">
          <button
            onClick={() => setActiveTab("friends")}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === "friends"
                ? "bg-background shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Users className="h-4 w-4" />
            Friends
            {friends.length > 0 && (
              <Badge variant="secondary" className="text-xs h-5 px-1.5">{friends.length}</Badge>
            )}
          </button>
          <button
            onClick={() => setActiveTab("activity")}
            className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === "activity"
                ? "bg-background shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Activity className="h-4 w-4" />
            Activity
          </button>
        </div>

        {activeTab === "friends" ? (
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
                    <div className="py-8 text-center text-muted-foreground text-sm">
                      No users found for "{searchQuery}"
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {searchResults
                        .filter((r: any) => r.id !== user?.id)
                        .map((result: any) => {
                          const isFriend = friendIds.has(result.id);
                          return (
                            <div
                              key={result.id}
                              className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50"
                            >
                              <Avatar className="h-10 w-10 shrink-0">
                                <AvatarImage src={result.profilePicture} />
                                <AvatarFallback className="text-sm font-semibold bg-primary/10 text-primary">
                                  {(result.fullName || result.username || "?").slice(0, 2).toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-sm truncate">
                                  {result.fullName || result.username}
                                </p>
                                <p className="text-xs text-muted-foreground truncate">
                                  @{result.username}
                                </p>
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
                <p className="text-sm text-muted-foreground mb-3 font-medium">
                  Your friends ({friends.length})
                </p>
                <Card>
                  <CardContent className="p-2">
                    <div className="space-y-1">
                      {(friends as any[]).map((friend: any) => (
                        <div
                          key={friend.id}
                          className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50"
                        >
                          <Avatar className="h-10 w-10 shrink-0">
                            <AvatarImage src={friend.profilePicture} />
                            <AvatarFallback className="text-sm font-semibold bg-primary/10 text-primary">
                              {(friend.fullName || friend.username || "?").slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">
                              {friend.fullName || friend.username}
                            </p>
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
                <p className="text-sm text-muted-foreground">
                  Search for people to connect with on inBonaire.
                </p>
              </div>
            )}
          </div>
        ) : (
          <Card>
            <CardContent className="p-2">
              <ActivityFeedTab />
            </CardContent>
          </Card>
        )}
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
          <h1 className="text-2xl font-bold">{t("myPeople.title")}</h1>
        </div>
      </div>

      <MyPeopleTabContent businessAccount={businessData.businessAccount} />
    </div>
  );
}
