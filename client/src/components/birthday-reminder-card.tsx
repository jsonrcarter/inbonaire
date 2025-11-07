import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  Gift,
  MessageSquare,
  Calendar,
  Cake
} from "lucide-react";
import { motion } from "framer-motion";
import { useToast } from "@/hooks/use-toast";

interface BirthdayReminderProps {
  friend: {
    id: number;
    name: string;
    profilePicture?: string;
    birthday: Date;
  };
  onSendGift: (friendId: number) => void;
  onStartChat: (friendId: number) => void;
  compact?: boolean;
}

export default function BirthdayReminderCard({ 
  friend, 
  onSendGift, 
  onStartChat,
  compact = false
}: BirthdayReminderProps) {
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const handleSendGift = () => {
    onSendGift(friend.id);
    // Don't show toast here - it will be handled by the wishlist popup
  };

  const handleStartChat = () => {
    // Navigate to chat page with the friend's user ID
    navigate(`/chat?userId=${friend.id}`);
    toast({
      title: "Opening Chat",
      description: `Starting conversation with ${friend.name}`,
    });
  };

  const isToday = (date: Date) => {
    const today = new Date();
    return date.getDate() === today.getDate() && 
           date.getMonth() === today.getMonth();
  };

  // Only show if it's the friend's birthday today
  if (!isToday(friend.birthday)) {
    return null;
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="bg-gradient-to-r from-pink-50 to-purple-50 dark:from-pink-950 dark:to-purple-950 border-pink-200 dark:border-pink-800">
        <CardContent className={compact ? "p-3" : "p-4"}>
          <div className={`flex items-center gap-${compact ? '2' : '3'} ${compact ? 'mb-2' : 'mb-3'}`}>
            <Avatar 
              className={`${compact ? 'h-9 w-9' : 'h-12 w-12'} border-2 border-pink-300 cursor-pointer`}
              onClick={() => navigate(`/profile/${friend.id}`)}
              data-testid={`avatar-birthday-friend-${friend.id}`}
            >
              <AvatarImage src={friend.profilePicture} alt={friend.name} />
              <AvatarFallback className="bg-pink-100 text-pink-700">
                {friend.name.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <Cake className={`${compact ? 'h-3 w-3' : 'h-4 w-4'} text-pink-600`} />
                <span className={`${compact ? 'text-xs' : 'text-sm'} font-semibold text-pink-800 dark:text-pink-200`}>
                  Birthday Today!
                </span>
              </div>
              <h3 className={`${compact ? 'text-sm' : 'text-base'} font-medium text-foreground`}>
                It's {friend.name}'s Birthday!
              </h3>
              {!compact && (
                <p className="text-sm text-muted-foreground">
                  Send them your best wishes and make their day special
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              onClick={handleSendGift}
              size={compact ? "sm" : "sm"}
              className={`flex-1 bg-pink-600 hover:bg-pink-700 text-white ${compact ? 'text-xs' : ''}`}
              data-testid={`button-send-gift-${friend.id}`}
            >
              <Gift className={`${compact ? 'h-3 w-3' : 'h-4 w-4'} ${compact ? 'mr-0.5' : 'mr-1'}`} />
              Send Gift
            </Button>
            
            <Button
              onClick={handleStartChat}
              variant="outline"
              size={compact ? "sm" : "sm"}
              className={`flex-1 border-pink-300 text-pink-700 hover:bg-pink-50 ${compact ? 'text-xs' : ''}`}
              data-testid={`button-start-chat-${friend.id}`}
            >
              <MessageSquare className={`${compact ? 'h-3 w-3' : 'h-4 w-4'} ${compact ? 'mr-0.5' : 'mr-1'}`} />
              Start Chat
            </Button>
          </div>

          <div className={`${compact ? 'mt-1.5' : 'mt-2'} flex items-center justify-center gap-1 ${compact ? 'text-[10px]' : 'text-xs'} text-pink-600`}>
            <Calendar className={`${compact ? 'h-2.5 w-2.5' : 'h-3 w-3'}`} />
            <span>Birthday: {friend.birthday.toLocaleDateString()}</span>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}