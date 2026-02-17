import * as React from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useFriends, Friend } from '@/hooks/use-friends';
import { FriendFavoritesDialog } from '@/components/friend-favorites-dialog';
import { 
  Users, 
  Search, 
  UserPlus, 
  MessageCircle, 
  Gift, 
  Calendar,
  UserX,
  Circle,
  Loader2,
  Heart
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface FriendListProps {
  compact?: boolean;
}

export function FriendList({ compact = false }: FriendListProps) {
  const [, navigate] = useLocation();
  const {
    friends,
    isLoadingFriends,
    sendGift,
    removeFriend,
    getOnlineFriendsCount,
  } = useFriends();

  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedFriend, setSelectedFriend] = React.useState<Friend | null>(null);
  const [showRemoveDialog, setShowRemoveDialog] = React.useState(false);
  const [showFavoritesDialog, setShowFavoritesDialog] = React.useState(false);
  const [favoritesDialogFriend, setFavoritesDialogFriend] = React.useState<Friend | null>(null);

  // Filter friends based on search query
  const filteredFriends = React.useMemo(() => {
    if (!searchQuery.trim()) return friends;
    
    return friends.filter((friend: Friend) =>
      friend.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      friend.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      friend.id.toString().includes(searchQuery)
    );
  }, [friends, searchQuery]);

  const handleChatWithFriend = (friend: Friend) => {
    // Navigate to messages with friend
    window.location.href = `/messages?user=${friend.id}`;
  };

  const handleSendGift = (friend: Friend) => {
    // Navigate to gift sending interface
    window.location.href = `/gifts/send?friend=${friend.id}`;
  };

  const handleViewFavorites = (friend: Friend) => {
    setFavoritesDialogFriend(friend);
    setShowFavoritesDialog(true);
  };

  const handleInviteToEvent = (friend: Friend) => {
    // Navigate to booking/invite system
    window.location.href = `/book?invite=${friend.id}`;
  };

  const handleRemoveFriend = (friend: Friend) => {
    setSelectedFriend(friend);
    setShowRemoveDialog(true);
  };

  const confirmRemoveFriend = () => {
    if (selectedFriend) {
      removeFriend(selectedFriend.friendshipId);
      setShowRemoveDialog(false);
      setSelectedFriend(null);
    }
  };

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
  };

  const getStatusColor = (isOnline: boolean) => {
    return isOnline ? "bg-green-500" : "bg-gray-400";
  };

  if (compact) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="relative">
            <Users className="h-4 w-4 mr-2" />
            Friends ({friends.length})
            {getOnlineFriendsCount() > 0 && (
              <Badge variant="secondary" className="ml-1 text-xs">
                {getOnlineFriendsCount()} online
              </Badge>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-72 p-0">
          <div className="p-3 border-b">
            <div className="flex items-center gap-2 mb-2">
              <Users className="h-4 w-4" />
              <span className="font-medium">Friends ({friends.length})</span>
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search friends..."
                className="pl-8 h-8"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
          
          <ScrollArea className="h-64">
            {isLoadingFriends ? (
              <div className="flex items-center justify-center p-4">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="ml-2 text-sm">Loading friends...</span>
              </div>
            ) : filteredFriends.length === 0 ? (
              <div className="p-4 text-center">
                <Users className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">
                  {searchQuery ? "No friends found" : "No friends yet"}
                </p>
                {!searchQuery && (
                  <Button variant="outline" size="sm" className="mt-2" onClick={() => navigate('/my-people')}>
                    <UserPlus className="h-3 w-3 mr-1" />
                    Add Friends
                  </Button>
                )}
              </div>
            ) : (
              <div className="p-1">
                {filteredFriends.map((friend: Friend) => (
                  <DropdownMenu key={friend.id}>
                    <DropdownMenuTrigger asChild>
                      <div className="flex items-center gap-3 p-2 rounded-md hover:bg-muted cursor-pointer">
                        <div 
                          className="relative cursor-pointer" 
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/profile/${friend.id}`);
                          }}
                          data-testid={`avatar-friend-${friend.id}`}
                        >
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={friend.profilePicture} alt={friend.fullName} />
                            <AvatarFallback className="text-xs">
                              {getInitials(friend.fullName)}
                            </AvatarFallback>
                          </Avatar>
                          <Circle 
                            className={cn(
                              "absolute -bottom-0.5 -right-0.5 h-3 w-3 border-2 border-background rounded-full",
                              getStatusColor(friend.isOnline)
                            )}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{friend.fullName}</p>
                          <p className="text-xs text-muted-foreground truncate">
                            @{friend.username} • ID: {friend.id}
                          </p>
                        </div>
                        {friend.isOnline && (
                          <Badge variant="secondary" className="text-xs">Online</Badge>
                        )}
                      </div>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent side="right" align="start">
                      <DropdownMenuItem onClick={() => handleChatWithFriend(friend)}>
                        <MessageCircle className="h-4 w-4 mr-2" />
                        Chat
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleViewFavorites(friend)}>
                        <Heart className="h-4 w-4 mr-2" />
                        Favorites
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleSendGift(friend)}>
                        <Gift className="h-4 w-4 mr-2" />
                        Send Gift
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleInviteToEvent(friend)}>
                        <Calendar className="h-4 w-4 mr-2" />
                        Invite to Pool/Table
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem 
                        onClick={() => handleRemoveFriend(friend)}
                        className="text-destructive"
                      >
                        <UserX className="h-4 w-4 mr-2" />
                        Remove Friend
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ))}
              </div>
            )}
          </ScrollArea>
          
          <div className="p-3 border-t">
            <Button variant="outline" size="sm" className="w-full" onClick={() => navigate('/my-people')}>
              <UserPlus className="h-4 w-4 mr-2" />
              Add Friends
            </Button>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  // Full friend list view
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          <h3 className="text-lg font-semibold">Friends ({friends.length})</h3>
          {getOnlineFriendsCount() > 0 && (
            <Badge variant="secondary">
              {getOnlineFriendsCount()} online
            </Badge>
          )}
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate('/my-people')}>
          <UserPlus className="h-4 w-4 mr-2" />
          Add Friends
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Search friends by name or ID..."
          className="pl-10"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <div className="border rounded-lg">
        <ScrollArea className="h-96">
          {isLoadingFriends ? (
            <div className="flex items-center justify-center p-8">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span className="ml-2">Loading friends...</span>
            </div>
          ) : filteredFriends.length === 0 ? (
            <div className="p-8 text-center">
              <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h4 className="text-lg font-medium mb-2">
                {searchQuery ? "No friends found" : "No friends yet"}
              </h4>
              <p className="text-muted-foreground mb-4">
                {searchQuery 
                  ? "Try adjusting your search terms" 
                  : "Start building your network by adding friends!"
                }
              </p>
              {!searchQuery && (
                <Button onClick={() => navigate('/my-people')}>
                  <UserPlus className="h-4 w-4 mr-2" />
                  Add Your First Friend
                </Button>
              )}
            </div>
          ) : (
            <div className="p-2">
              {filteredFriends.map((friend: Friend) => (
                <div
                  key={friend.id}
                  className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50"
                >
                  <div className="relative">
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={friend.profilePicture} alt={friend.fullName} />
                      <AvatarFallback>
                        {getInitials(friend.fullName)}
                      </AvatarFallback>
                    </Avatar>
                    <Circle 
                      className={cn(
                        "absolute -bottom-1 -right-1 h-4 w-4 border-2 border-background rounded-full",
                        getStatusColor(friend.isOnline)
                      )}
                    />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium">{friend.fullName}</h4>
                    <p className="text-sm text-muted-foreground">
                      @{friend.username} • ID: {friend.id}
                    </p>
                    {friend.lastActive && !friend.isOnline && (
                      <p className="text-xs text-muted-foreground">
                        Last active: {new Date(friend.lastActive).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {friend.isOnline && (
                      <Badge variant="secondary" className="text-xs">Online</Badge>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm">
                          Actions
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleChatWithFriend(friend)}>
                          <MessageCircle className="h-4 w-4 mr-2" />
                          Chat
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleViewFavorites(friend)}>
                          <Heart className="h-4 w-4 mr-2" />
                          Favorites
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleSendGift(friend)}>
                          <Gift className="h-4 w-4 mr-2" />
                          Send Gift
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleInviteToEvent(friend)}>
                          <Calendar className="h-4 w-4 mr-2" />
                          Invite to Pool/Table
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem 
                          onClick={() => handleRemoveFriend(friend)}
                          className="text-destructive"
                        >
                          <UserX className="h-4 w-4 mr-2" />
                          Remove Friend
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </div>

      {/* Remove Friend Confirmation Dialog */}
      <Dialog open={showRemoveDialog} onOpenChange={setShowRemoveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove Friend</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove {selectedFriend?.fullName} from your friend list? 
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRemoveDialog(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmRemoveFriend}>
              Remove Friend
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Friend Favorites Dialog */}
      {favoritesDialogFriend && (
        <FriendFavoritesDialog
          friend={favoritesDialogFriend}
          open={showFavoritesDialog}
          onOpenChange={(open) => {
            setShowFavoritesDialog(open);
            if (!open) {
              setFavoritesDialogFriend(null);
            }
          }}
        />
      )}
    </div>
  );
}