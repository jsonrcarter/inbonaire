import { useState } from "react";
import { MessageSquarePlus, Bug, Lightbulb, MessageCircle, Star, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export function FeedbackForm() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useLanguage();
  const [feedbackType, setFeedbackType] = useState<string>("general");
  const [category, setCategory] = useState<string>("other");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState(0);
  const [hoveredStar, setHoveredStar] = useState(0);

  const feedbackTypes = [
    { value: "bug_report", label: t('feedback.bugReport', 'Bug Report'), icon: Bug, color: "text-red-500" },
    { value: "suggestion", label: t('feedback.suggestion', 'Suggestion'), icon: Lightbulb, color: "text-yellow-500" },
    { value: "general", label: t('feedback.general', 'General'), icon: MessageCircle, color: "text-blue-500" },
  ];

  const categories = [
    { value: "ui", label: t('feedback.ui', 'User Interface') },
    { value: "payments", label: t('feedback.payments', 'Payments') },
    { value: "orders", label: t('feedback.ordersCategory', 'Orders') },
    { value: "business", label: t('feedback.businessCategory', 'Business') },
    { value: "account", label: t('feedback.account', 'Account') },
    { value: "performance", label: t('feedback.performance', 'Performance') },
    { value: "other", label: t('feedback.other', 'Other') },
  ];

  const submitMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/feedback/send", data),
    onSuccess: () => {
      toast({ title: t('feedback.thankYou', 'Thank You!'), description: t('feedback.feedbackReceived', 'Your feedback has been received. We appreciate your input!') });
      setFeedbackType("general");
      setCategory("other");
      setMessage("");
      setRating(0);
      setHoveredStar(0);
    },
    onError: () => {
      toast({ title: t('common.error', 'Error'), description: t('feedback.feedbackFailed', 'Failed to submit feedback. Please try again.'), variant: "destructive" });
    },
  });

  const handleSubmit = () => {
    if (!message.trim()) {
      toast({ title: t('common.error', 'Error'), description: t('feedback.yourFeedback', 'Your Feedback'), variant: "destructive" });
      return;
    }
    if (rating === 0) {
      toast({ title: t('common.error', 'Error'), description: t('feedback.rateExperience', 'Rate your experience'), variant: "destructive" });
      return;
    }
    submitMutation.mutate({
      message: message.trim(),
      rating,
      feedbackType,
      category,
      pageUrl: window.location.pathname.slice(0, 500),
      deviceInfo: navigator.userAgent.slice(0, 500),
    });
  };

  if (!user) return null;

  return (
    <div className="space-y-4">
      <div>
        <Label className="text-sm font-medium mb-2 block">{t('feedback.feedbackType', 'Feedback Type')}</Label>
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
        <Label className="text-sm font-medium mb-2 block">{t('feedback.category', 'Category')}</Label>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger>
            <SelectValue placeholder={t('feedback.selectCategory', 'Select a category')} />
          </SelectTrigger>
          <SelectContent>
            {categories.map((cat) => (
              <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label className="text-sm font-medium mb-2 block">{t('feedback.yourFeedback', 'Your Feedback')}</Label>
        <Textarea
          placeholder={t('feedback.feedbackPlaceholder', "Tell us what's on your mind...")}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={4}
          maxLength={1000}
          className="resize-none"
        />
        <p className="text-xs text-muted-foreground mt-1 text-right">{message.length}/1000</p>
      </div>

      <div>
        <Label className="text-sm font-medium mb-2 block">{t('feedback.rateExperience', 'Rate your experience')}</Label>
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
          t('feedback.submitting', 'Submitting...')
        ) : (
          <>
            <Send className="h-4 w-4 mr-2" />
            {t('feedback.submit', 'Submit Feedback')}
          </>
        )}
      </Button>
    </div>
  );
}

export function FeedbackButton({ inline = false }: { inline?: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [feedbackType, setFeedbackType] = useState<string>("general");
  const [category, setCategory] = useState<string>("other");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState(0);
  const [hoveredStar, setHoveredStar] = useState(0);

  const feedbackTypes = [
    { value: "bug_report", label: t('feedback.bugReport', 'Bug Report'), icon: Bug, color: "text-red-500" },
    { value: "suggestion", label: t('feedback.suggestion', 'Suggestion'), icon: Lightbulb, color: "text-yellow-500" },
    { value: "general", label: t('feedback.general', 'General'), icon: MessageCircle, color: "text-blue-500" },
  ];

  const categories = [
    { value: "ui", label: t('feedback.ui', 'User Interface') },
    { value: "payments", label: t('feedback.payments', 'Payments') },
    { value: "orders", label: t('feedback.ordersCategory', 'Orders') },
    { value: "business", label: t('feedback.businessCategory', 'Business') },
    { value: "account", label: t('feedback.account', 'Account') },
    { value: "performance", label: t('feedback.performance', 'Performance') },
    { value: "other", label: t('feedback.other', 'Other') },
  ];

  const submitMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/feedback/send", data),
    onSuccess: () => {
      toast({ title: t('feedback.thankYou', 'Thank You!'), description: t('feedback.feedbackReceived', 'Your feedback has been received. We appreciate your input!') });
      resetForm();
      setOpen(false);
    },
    onError: () => {
      toast({ title: t('common.error', 'Error'), description: t('feedback.feedbackFailed', 'Failed to submit feedback. Please try again.'), variant: "destructive" });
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
      toast({ title: t('common.error', 'Error'), description: t('feedback.yourFeedback', 'Your Feedback'), variant: "destructive" });
      return;
    }
    if (rating === 0) {
      toast({ title: t('common.error', 'Error'), description: t('feedback.rateExperience', 'Rate your experience'), variant: "destructive" });
      return;
    }
    submitMutation.mutate({
      message: message.trim(),
      rating,
      feedbackType,
      category,
      pageUrl: window.location.pathname.slice(0, 500),
      deviceInfo: navigator.userAgent.slice(0, 500),
    });
  };

  if (!user) return null;

  const content = (
    <div className="space-y-4 mt-2">
      <div>
        <Label className="text-sm font-medium mb-2 block">{t('feedback.feedbackType', 'Feedback Type')}</Label>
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
        <Label className="text-sm font-medium mb-2 block">{t('feedback.category', 'Category')}</Label>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger>
            <SelectValue placeholder={t('feedback.selectCategory', 'Select a category')} />
          </SelectTrigger>
          <SelectContent>
            {categories.map((cat) => (
              <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label className="text-sm font-medium mb-2 block">{t('feedback.yourFeedback', 'Your Feedback')}</Label>
        <Textarea
          placeholder={t('feedback.feedbackPlaceholder', "Tell us what's on your mind...")}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={4}
          maxLength={1000}
          className="resize-none"
        />
        <p className="text-xs text-muted-foreground mt-1 text-right">{message.length}/1000</p>
      </div>

      <div>
        <Label className="text-sm font-medium mb-2 block">{t('feedback.rateExperience', 'Rate your experience')}</Label>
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
          t('feedback.submitting', 'Submitting...')
        ) : (
          <>
            <Send className="h-4 w-4 mr-2" />
            {t('feedback.submit', 'Submit Feedback')}
          </>
        )}
      </Button>
    </div>
  );

  if (inline) {
    return (
      <>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquarePlus className="h-5 w-5 text-primary" />
            {t('feedback.sendFeedback', 'Send Feedback')}
          </DialogTitle>
          <DialogDescription>
            {t('feedback.feedbackPlaceholder', "Tell us what's on your mind...")}
          </DialogDescription>
        </DialogHeader>
        {content}
      </>
    );
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="fixed right-4 z-40 bg-primary text-primary-foreground rounded-full p-3 shadow-lg hover:shadow-xl hover:scale-105 transition-all duration-200"
        style={{ bottom: 'calc(var(--bottom-nav-height) + 3rem)' }}
        aria-label={t('feedback.sendFeedback', 'Send Feedback')}
      >
        <MessageSquarePlus className="h-5 w-5" />
        <span className="absolute -top-1 -right-1 bg-yellow-500 text-[10px] font-bold text-white px-1.5 py-0.5 rounded-full leading-none">
          Beta
        </span>
      </button>

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
        <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquarePlus className="h-5 w-5 text-primary" />
              {t('feedback.sendFeedback', 'Send Feedback')}
            </DialogTitle>
            <DialogDescription>
              {t('feedback.feedbackPlaceholder', "Tell us what's on your mind...")}
            </DialogDescription>
          </DialogHeader>
          {content}
        </DialogContent>
      </Dialog>
    </>
  );
}
