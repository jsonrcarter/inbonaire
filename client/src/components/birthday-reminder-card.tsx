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
}

export default function BirthdayReminderCard({ 
  friend, 
  onSendGift, 
  onStartChat 
}: BirthdayReminderProps) {
  const { toast } = useToast();

  const handleSendGift = () => {
    onSendGift(friend.id);
    toast({
      title: "Gift Sent!",
      description: `Birthday gift sent to ${friend.name}`,
    });
  };

  const handleStartChat = () => {
    onStartChat(friend.id);
    toast({
      title: "Chat Started!",
      description: `Chat conversation started with ${friend.name}`,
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
        <CardContent className="p-4">
          <div className="flex items-center gap-3 mb-3">
            <Avatar className="h-12 w-12 border-2 border-pink-300">
              <AvatarImage src={friend.profilePicture} alt={friend.name} />
              <AvatarFallback className="bg-pink-100 text-pink-700">
                {friend.name.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <Cake className="h-4 w-4 text-pink-600" />
                <span className="font-semibold text-pink-800 dark:text-pink-200">
                  Birthday Today!
                </span>
              </div>
              <h3 className="font-medium text-foreground">
                It's {friend.name}'s Birthday!
              </h3>
              <p className="text-sm text-muted-foreground">
                Send them your best wishes and make their day special
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              onClick={handleSendGift}
              size="sm"
              className="flex-1 bg-pink-600 hover:bg-pink-700 text-white"
            >
              <Gift className="h-4 w-4 mr-1" />
              Send Gift
            </Button>
            
            <Button
              onClick={handleStartChat}
              variant="outline"
              size="sm"
              className="flex-1 border-pink-300 text-pink-700 hover:bg-pink-50"
            >
              <MessageSquare className="h-4 w-4 mr-1" />
              Start Chat
            </Button>
          </div>

          <div className="mt-2 flex items-center justify-center gap-1 text-xs text-pink-600">
            <Calendar className="h-3 w-3" />
            <span>Birthday: {friend.birthday.toLocaleDateString()}</span>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}