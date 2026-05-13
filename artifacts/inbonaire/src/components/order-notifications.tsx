import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  Bell,
  BellRing,
  MessageSquare,
  CheckCircle,
  AlertCircle,
  Timer,
  X,
  Package
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface OrderMessage {
  id: number;
  orderId: number;
  senderId: number;
  content: string;
  messageType: string;
  isRead: boolean;
  createdAt: string;
}

const getMessageIcon = (content: string) => {
  if (content.toLowerCase().includes('ready')) return <CheckCircle className="h-4 w-4 text-green-500" />;
  if (content.toLowerCase().includes('preparing')) return <Timer className="h-4 w-4 text-blue-500" />;
  if (content.toLowerCase().includes('late') || content.toLowerCase().includes('delay')) return <AlertCircle className="h-4 w-4 text-orange-500" />;
  return <MessageSquare className="h-4 w-4 text-gray-500" />;
};

export function OrderNotifications() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);

  const { data: notifications = [], isLoading } = useQuery<OrderMessage[]>({
    queryKey: ["/api/orders/notifications/unread"],
    enabled: !!user,
    refetchInterval: 30000,
  });

  const markAsReadMutation = useMutation({
    mutationFn: (messageId: number) => apiRequest("PATCH", `/api/orders/messages/${messageId}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/orders/notifications/unread"] });
    }
  });

  const handleDismiss = (messageId: number) => {
    markAsReadMutation.mutate(messageId);
  };

  const handleDismissAll = () => {
    notifications.forEach((n) => markAsReadMutation.mutate(n.id));
    setIsOpen(false);
  };

  if (!user) return null;
  
  if (isLoading) {
    return (
      <Button variant="ghost" size="icon" className="relative" disabled>
        <Bell className="h-5 w-5 opacity-50" />
      </Button>
    );
  }

  const unreadCount = notifications.length;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
        >
          {unreadCount > 0 ? (
            <>
              <BellRing className="h-5 w-5 text-primary animate-bounce" />
              <Badge
                variant="destructive"
                className="absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center text-xs"
              >
                {unreadCount > 9 ? "9+" : unreadCount}
              </Badge>
            </>
          ) : (
            <Bell className="h-5 w-5" />
          )}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              Order Updates
            </DialogTitle>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDismissAll}
                className="text-xs text-muted-foreground"
              >
                Mark all read
              </Button>
            )}
          </div>
        </DialogHeader>
        <ScrollArea className="max-h-[400px]">
          {notifications.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Bell className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No new order updates</p>
              <p className="text-sm mt-1">You'll see messages about your orders here</p>
            </div>
          ) : (
            <div className="space-y-3">
              {notifications.map((notification) => (
                <Card key={notification.id} className="bg-primary/5 border-primary/20">
                  <CardContent className="p-3">
                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 mt-1">
                        {getMessageIcon(notification.content)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant="outline" className="text-xs">
                            Order #{notification.orderId}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                          </span>
                        </div>
                        <p className="text-sm font-medium">{notification.content}</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 flex-shrink-0"
                        onClick={() => handleDismiss(notification.id)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

export function OrderNotificationBanner() {
  const { user } = useAuth();

  const { data: notifications = [] } = useQuery<OrderMessage[]>({
    queryKey: ["/api/orders/notifications/unread"],
    enabled: !!user,
    refetchInterval: 30000,
  });

  const latestNotification = notifications[0];

  const markAsReadMutation = useMutation({
    mutationFn: (messageId: number) => apiRequest("PATCH", `/api/orders/messages/${messageId}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/orders/notifications/unread"] });
    }
  });

  if (!user || !latestNotification) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-primary text-primary-foreground px-4 py-3 shadow-lg animate-slide-down">
      <div className="container mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {getMessageIcon(latestNotification.content)}
          <div>
            <span className="font-semibold">Order #{latestNotification.orderId}: </span>
            <span>{latestNotification.content}</span>
          </div>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => markAsReadMutation.mutate(latestNotification.id)}
        >
          Dismiss
        </Button>
      </div>
    </div>
  );
}
