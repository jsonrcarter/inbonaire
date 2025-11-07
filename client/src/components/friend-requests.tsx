import * as React from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useFriends, FriendRequest } from '@/hooks/use-friends';
import { 
  UserCheck, 
  UserX, 
  Clock,
  Loader2,
  Users
} from 'lucide-react';

export function FriendRequests() {
  const [, navigate] = useLocation();
  const {
    pendingRequests,
    isLoadingRequests,
    acceptFriendRequest,
    declineFriendRequest,
    isAccepting,
    isDeclining,
  } = useFriends();

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (isLoadingRequests) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Friend Requests
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center p-4">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span className="ml-2">Loading requests...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (pendingRequests.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Friend Requests
          </CardTitle>
          <CardDescription>
            No pending friend requests
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center p-4">
            <Users className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground">
              You have no pending friend requests at the moment.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Friend Requests
          <Badge variant="secondary">{pendingRequests.length}</Badge>
        </CardTitle>
        <CardDescription>
          Pending friend requests waiting for your response
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-64">
          <div className="space-y-3">
            {pendingRequests.map((request: FriendRequest) => (
              <div
                key={request.id}
                className="flex items-center gap-3 p-3 border rounded-lg"
              >
                <Avatar 
                  className="h-10 w-10 cursor-pointer"
                  onClick={() => navigate(`/profile/${request.requesterId}`)}
                  data-testid={`avatar-friend-request-${request.id}`}
                >
                  <AvatarImage 
                    src={request.requesterProfilePicture} 
                    alt={request.requesterFullName} 
                  />
                  <AvatarFallback>
                    {getInitials(request.requesterFullName)}
                  </AvatarFallback>
                </Avatar>
                
                <div className="flex-1 min-w-0">
                  <h4 className="font-medium">{request.requesterFullName}</h4>
                  <p className="text-sm text-muted-foreground">
                    @{request.requesterUsername}
                  </p>
                  {request.message && (
                    <p className="text-sm text-muted-foreground mt-1 italic">
                      "{request.message}"
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatDate(request.requestedAt)}
                  </p>
                </div>

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => acceptFriendRequest(request.id)}
                    disabled={isAccepting || isDeclining}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    {isAccepting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <UserCheck className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => declineFriendRequest(request.id)}
                    disabled={isAccepting || isDeclining}
                    className="border-red-200 text-red-600 hover:bg-red-50"
                  >
                    {isDeclining ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <UserX className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}