import * as React from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useFriends } from '@/hooks/use-friends';
import { 
  Search, 
  UserPlus, 
  Loader2,
  CheckCircle,
  XCircle,
  Clock
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface AddFriendDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface SearchUser {
  id: number;
  username: string;
  fullName?: string;
  displayName?: string;
  profilePicture?: string;
  isOnline?: boolean;
}

export function AddFriendDialog({ open, onOpenChange }: AddFriendDialogProps) {
  const [, navigate] = useLocation();
  const {
    searchUsers,
    sendFriendRequest,
    isSearching,
    isSendingRequest,
    searchResults,
    isPendingRequest,
    isIncomingRequest,
    isFriend,
  } = useFriends();

  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedUser, setSelectedUser] = React.useState<SearchUser | null>(null);
  const [requestMessage, setRequestMessage] = React.useState('');
  const [hasSearched, setHasSearched] = React.useState(false);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    
    setHasSearched(true);
    await searchUsers(searchQuery.trim());
  };

  const handleSendRequest = async () => {
    if (!selectedUser) return;
    
    await sendFriendRequest({
      userId: selectedUser.id,
      message: requestMessage.trim() || undefined,
    });
    
    // Reset form
    setSelectedUser(null);
    setRequestMessage('');
    setSearchQuery('');
    setHasSearched(false);
  };

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
  };

  const getUserStatus = (user: SearchUser) => {
    if (isFriend(user.id)) return 'friend';
    if (isPendingRequest(user.id)) return 'pending_sent';
    if (isIncomingRequest(user.id)) return 'pending_incoming';
    return 'none';
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'friend':
        return <Badge variant="secondary" className="text-green-600">Already Friends</Badge>;
      case 'pending_sent':
        return <Badge variant="outline" className="text-orange-600">Request Sent</Badge>;
      case 'pending_incoming':
        return <Badge variant="outline" className="text-blue-600">Request Received</Badge>;
      default:
        return null;
    }
  };

  // Reset state when dialog closes
  React.useEffect(() => {
    if (!open) {
      setSearchQuery('');
      setSelectedUser(null);
      setRequestMessage('');
      setHasSearched(false);
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Add Friends
          </DialogTitle>
          <DialogDescription>
            Search for users by their username, full name, or account ID to send a friend request.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Search Section */}
          <div className="space-y-2">
            <Label htmlFor="search">Search Users</Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="search"
                  type="text"
                  placeholder="Enter username, name, or ID..."
                  className="pl-8"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                />
              </div>
              <Button 
                onClick={handleSearch} 
                disabled={!searchQuery.trim() || isSearching}
                size="default"
              >
                {isSearching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>

          {/* Search Results */}
          {hasSearched && (
            <div className="space-y-2">
              <Label>Search Results</Label>
              <div className="border rounded-lg p-2 max-h-48 overflow-y-auto">
                {isSearching ? (
                  <div className="flex items-center justify-center p-4">
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    <span className="text-sm">Searching...</span>
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="text-center p-4">
                    <XCircle className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground">
                      No users found matching "{searchQuery}"
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {searchResults.map((user: SearchUser) => {
                      const status = getUserStatus(user);
                      return (
                        <div
                          key={user.id}
                          className={cn(
                            "flex items-center gap-3 p-2 rounded-md cursor-pointer transition-colors",
                            selectedUser?.id === user.id 
                              ? "bg-primary/10 border border-primary/20" 
                              : "hover:bg-muted/50",
                            status !== 'none' && "opacity-75"
                          )}
                          onClick={() => (status === 'none') && setSelectedUser(user)}
                        >
                          <Avatar 
                            className="h-8 w-8 cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/profile/${user.id}`);
                            }}
                            data-testid={`avatar-search-result-${user.id}`}
                          >
                            <AvatarImage src={user.profilePicture} alt={user.displayName || user.fullName || user.username} />
                            <AvatarFallback className="text-xs">
                              {getInitials(user.displayName || user.fullName || user.username)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{user.displayName || user.fullName || user.username}</p>
                            <p className="text-xs text-muted-foreground truncate">
                              @{user.username} • ID: {user.id}
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            {user.isOnline && (
                              <Badge variant="secondary" className="text-xs">Online</Badge>
                            )}
                            {getStatusBadge(status)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Selected User & Message */}
          {selectedUser && (
            <div className="space-y-3 p-3 border rounded-lg bg-muted/20">
              <div className="flex items-center gap-3">
                <Avatar 
                  className="h-10 w-10 cursor-pointer"
                  onClick={() => navigate(`/profile/${selectedUser.id}`)}
                  data-testid={`avatar-selected-user-${selectedUser.id}`}
                >
                  <AvatarImage src={selectedUser.profilePicture} alt={selectedUser.displayName || selectedUser.fullName || selectedUser.username} />
                  <AvatarFallback>
                    {getInitials(selectedUser.displayName || selectedUser.fullName || selectedUser.username)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-medium">{selectedUser.displayName || selectedUser.fullName || selectedUser.username}</p>
                  <p className="text-sm text-muted-foreground">
                    @{selectedUser.username} • ID: {selectedUser.id}
                  </p>
                </div>
                {selectedUser.isOnline && (
                  <Badge variant="secondary" className="ml-auto">Online</Badge>
                )}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="message">Friend Request Message (Optional)</Label>
                <Textarea
                  id="message"
                  placeholder="Hi! I'd like to add you as a friend..."
                  value={requestMessage}
                  onChange={(e) => setRequestMessage(e.target.value)}
                  className="resize-none"
                  rows={2}
                  maxLength={200}
                />
                <p className="text-xs text-muted-foreground">
                  {requestMessage.length}/200 characters
                </p>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button 
            onClick={handleSendRequest}
            disabled={!selectedUser || isSendingRequest}
          >
            {isSendingRequest ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                Sending...
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4 mr-2" />
                Send Friend Request
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}