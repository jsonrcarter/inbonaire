import { useQuery } from "@tanstack/react-query";
import {
  Trophy,
  Medal,
  ArrowLeft,
  Search,
  Users,
  Loader2
} from "lucide-react";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/hooks/use-language";

interface LeaderboardEntry {
  id: number;
  userId: number;
  username: string;
  fullName: string;
  points: number;
  challengesCompleted: number;
  rank: number;
  avatar?: string;
}

const PAGE_SIZE = 20;

export default function LeaderboardPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [timeframe, setTimeframe] = useState("all");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const { t } = useLanguage();

  const { data: leaderboardData, isLoading } = useQuery<LeaderboardEntry[]>({
    queryKey: ["/api/leaderboard", timeframe],
  });

  const filteredLeaderboard = leaderboardData?.filter(entry =>
    entry.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
    entry.fullName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const paginatedLeaderboard = filteredLeaderboard?.slice(0, visibleCount);
  const hasMore = (filteredLeaderboard?.length ?? 0) > visibleCount;

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1: return <Trophy className="h-6 w-6 text-yellow-500" />;
      case 2: return <Medal className="h-6 w-6 text-slate-400" />;
      case 3: return <Medal className="h-6 w-6 text-amber-600" />;
      default: return <span className="text-lg font-bold text-muted-foreground w-6 text-center">{rank}</span>;
    }
  };

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="sticky top-0 z-10 bg-background border-b border-border p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Link href="/events?tab=challenges">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <h1 className="text-2xl font-bold text-foreground">{t('leaderboard.title')}</h1>
          </div>
          <Trophy className="h-8 w-8 text-primary" />
        </div>

        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t('leaderboard.searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setVisibleCount(PAGE_SIZE); }}
            className="pl-9 bg-background border-border"
          />
        </div>

        <Tabs value={timeframe} onValueChange={(val) => { setTimeframe(val); setVisibleCount(PAGE_SIZE); }}>
          <TabsList className="grid w-full grid-cols-3 bg-muted">
            <TabsTrigger value="weekly" className="data-[state=active]:bg-background">{t('leaderboard.weekly')}</TabsTrigger>
            <TabsTrigger value="monthly" className="data-[state=active]:bg-background">{t('leaderboard.monthly')}</TabsTrigger>
            <TabsTrigger value="all" className="data-[state=active]:bg-background">{t('leaderboard.allTime')}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="p-4 max-w-2xl mx-auto space-y-4">
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-4 flex items-center gap-4">
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <Skeleton className="h-12 w-12 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-3 w-32" />
                  </div>
                  <Skeleton className="h-4 w-12" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredLeaderboard?.length === 0 ? (
          <div className="text-center py-12">
            <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">{t('leaderboard.noResults')}</h3>
            <p className="text-muted-foreground">{t('leaderboard.tryAdjusting')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {paginatedLeaderboard?.map((entry) => (
              <Card
                key={entry.id}
                className={`transition-all duration-200 border-border ${
                  entry.rank <= 3 ? 'bg-primary/5 border-primary/20 shadow-sm' : 'bg-card'
                }`}
              >
                <CardContent className="p-4 flex items-center gap-4">
                  <div className="flex-shrink-0">
                    {getRankIcon(entry.rank)}
                  </div>

                  <Avatar className="h-12 w-12 border-2 border-background">
                    <AvatarImage src={entry.avatar} />
                    <AvatarFallback>{entry.username.substring(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold text-foreground truncate">{entry.username}</h4>
                      {entry.rank <= 3 && (
                        <Badge variant="secondary" className="bg-primary/10 text-primary text-[10px] h-4 px-1">
                          TOP {entry.rank}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground truncate">{entry.fullName}</p>
                  </div>

                  <div className="text-right flex-shrink-0">
                    <div className="text-lg font-bold text-primary">{entry.points}</div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">
                      {entry.challengesCompleted} {t('leaderboard.challenges')}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}

            {hasMore && (
              <div className="flex justify-center pt-4">
                <Button
                  variant="outline"
                  onClick={() => setVisibleCount(prev => prev + PAGE_SIZE)}
                >
                  <Loader2 className="h-4 w-4 mr-2 animate-none" />
                  {t('leaderboard.loadMore')}
                </Button>
              </div>
            )}

            {filteredLeaderboard && filteredLeaderboard.length > 0 && !hasMore && (
              <p className="text-center text-sm text-muted-foreground pt-2">
                {t('leaderboard.showingAll').replace('{count}', String(filteredLeaderboard.length))}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="px-4 mt-8">
        <Card className="bg-muted/30 border-dashed border-2">
          <CardContent className="p-6 text-center">
            <h3 className="font-semibold mb-2">{t('leaderboard.wantToBeOnBoard')}</h3>
            <p className="text-sm text-muted-foreground mb-4">
              {t('leaderboard.wantToBeOnBoardDesc')}
            </p>
            <Link href="/events?tab=challenges">
              <Button variant="outline">{t('leaderboard.browseChallenges')}</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
