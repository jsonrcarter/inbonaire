import { useState } from "react";
import { MessageSquarePlus, Bug, Lightbulb, MessageCircle, Star, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

const feedbackTypes = [
  { value: "bug_report", label: "Report an Issue", icon: Bug, color: "text-red-500" },
  { value: "suggestion", label: "Suggest Improvement", icon: Lightbulb, color: "text-yellow-500" },
  { value: "general", label: "General Feedback", icon: MessageCircle, color: "text-blue-500" },
];

const categories = [
  { value: "ui", label: "App Design & Layout" },
  { value: "payments", label: "Payments & Wallet" },
  { value: "orders", label: "Orders & Delivery" },
  { value: "business", label: "Business Features" },
  { value: "account", label: "Account & Profile" },
  { value: "performance", label: "Speed & Performance" },
  { value: "other", label: "Other" },
];

export function FeedbackButton() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [feedbackType, setFeedbackType] = useState<string>("general");
  const [category, setCategory] = useState<string>("other");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState(0);
  const [hoveredStar, setHoveredStar] = useState(0);

  const submitMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/feedback/send", data),
    onSuccess: () => {
      toast({ title: "Thank you!", description: "Your feedback has been submitted successfully." });
      resetForm();
      setOpen(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to submit feedback. Please try again.", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFeedbackType("general");
    setCategory("other");
    setMessage("");
    setRating(0);
    setHoveredStar(0);
  };

  const handleSubmit = () => {
    if (!message.trim()) {
      toast({ title: "Missing message", description: "Please describe your feedback.", variant: "destructive" });
      return;
    }
    if (rating === 0) {
      toast({ title: "Missing rating", description: "Please select a star rating.", variant: "destructive" });
      return;
    }
    submitMutation.mutate({ message: message.trim(), rating, feedbackType, category });
  };

  if (!user) return null;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-24 right-4 z-40 bg-primary text-primary-foreground rounded-full p-3 shadow-lg hover:shadow-xl hover:scale-105 transition-all duration-200"
        aria-label="Send Feedback"
      >
        <MessageSquarePlus className="h-5 w-5" />
      </button>

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
        <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquarePlus className="h-5 w-5 text-primary" />
              Send Feedback
            </DialogTitle>
            <DialogDescription>
              Help us improve inBonaire by sharing your thoughts
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-2">
            <div>
              <Label className="text-sm font-medium mb-2 block">What type of feedback?</Label>
              <div className="grid grid-cols-3 gap-2">
                {feedbackTypes.map((type) => {
                  const Icon = type.icon;
                  return (
                    <button
                      key={type.value}
                      onClick={() => setFeedbackType(type.value)}
                      className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border-2 transition-all text-center ${
                        feedbackType === type.value
                          ? "border-primary bg-primary/5"
                          : "border-muted hover:border-muted-foreground/30"
                      }`}
                    >
                      <Icon className={`h-5 w-5 ${type.color}`} />
                      <span className="text-xs font-medium leading-tight">{type.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <Label className="text-sm font-medium mb-2 block">Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-sm font-medium mb-2 block">Your message</Label>
              <Textarea
                placeholder={
                  feedbackType === "bug_report"
                    ? "Describe the issue you're experiencing..."
                    : feedbackType === "suggestion"
                    ? "What would you like to see improved?"
                    : "Share your thoughts with us..."
                }
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                maxLength={1000}
                className="resize-none"
              />
              <p className="text-xs text-muted-foreground mt-1 text-right">{message.length}/1000</p>
            </div>

            <div>
              <Label className="text-sm font-medium mb-2 block">Rate your experience</Label>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    onMouseEnter={() => setHoveredStar(star)}
                    onMouseLeave={() => setHoveredStar(0)}
                    onClick={() => setRating(star)}
                    className="p-1 transition-transform hover:scale-110"
                  >
                    <Star
                      className={`h-7 w-7 transition-colors ${
                        star <= (hoveredStar || rating)
                          ? "fill-yellow-400 text-yellow-400"
                          : "text-gray-300"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <Button
              onClick={handleSubmit}
              disabled={submitMutation.isPending || !message.trim() || rating === 0}
              className="w-full"
            >
              {submitMutation.isPending ? (
                "Submitting..."
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  Submit Feedback
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
