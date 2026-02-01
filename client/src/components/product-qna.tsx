import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { MessageCircleQuestion, ThumbsUp, ChevronDown, ChevronUp, Send, Store, Check } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";

interface Question {
  id: number;
  productId: number;
  userId: number;
  userName: string;
  userAvatar?: string;
  question: string;
  createdAt: string;
  answer?: string;
  answeredAt?: string;
  answeredBy?: string;
  helpfulCount: number;
  isHelpful?: boolean;
}

interface ProductQnAProps {
  productId: number;
  productName: string;
  questions?: Question[];
  isOwner?: boolean;
  onAskQuestion?: (question: string) => Promise<void>;
  onAnswerQuestion?: (questionId: number, answer: string) => Promise<void>;
  onMarkHelpful?: (questionId: number) => Promise<void>;
}

export function ProductQnA({
  productId,
  productName,
  questions = [],
  isOwner = false,
  onAskQuestion,
  onAnswerQuestion,
  onMarkHelpful
}: ProductQnAProps) {
  const [showAll, setShowAll] = useState(false);
  const [newQuestion, setNewQuestion] = useState("");
  const [isAskingQuestion, setIsAskingQuestion] = useState(false);
  const [isAnswering, setIsAnswering] = useState(false);
  const [answeringId, setAnsweringId] = useState<number | null>(null);
  const [answerText, setAnswerText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const displayedQuestions = showAll ? questions : questions.slice(0, 3);
  const answeredQuestions = questions.filter(q => q.answer);
  const unansweredQuestions = questions.filter(q => !q.answer);

  const handleSubmitQuestion = async () => {
    if (!newQuestion.trim() || !onAskQuestion) return;
    setIsAskingQuestion(true);
    setError(null);
    try {
      await onAskQuestion(newQuestion);
      setNewQuestion("");
    } catch (err) {
      setError("Failed to submit question. Please try again.");
    } finally {
      setIsAskingQuestion(false);
    }
  };

  const handleSubmitAnswer = async (questionId: number) => {
    if (!answerText.trim() || !onAnswerQuestion) return;
    setIsAnswering(true);
    setError(null);
    try {
      await onAnswerQuestion(questionId, answerText);
      setAnsweringId(null);
      setAnswerText("");
    } catch (err) {
      setError("Failed to submit answer. Please try again.");
    } finally {
      setIsAnswering(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageCircleQuestion className="w-5 h-5 text-primary" />
            <CardTitle className="text-lg">Questions & Answers</CardTitle>
          </div>
          <Badge variant="secondary">
            {questions.length} question{questions.length !== 1 ? 's' : ''}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {!isOwner && (
          <div className="space-y-2">
            <Textarea
              placeholder={`Ask a question about ${productName}...`}
              value={newQuestion}
              onChange={(e) => setNewQuestion(e.target.value)}
              className="resize-none"
              rows={2}
            />
            <Button 
              size="sm" 
              onClick={handleSubmitQuestion}
              disabled={!newQuestion.trim() || isAskingQuestion}
            >
              <Send className="w-4 h-4 mr-2" />
              {isAskingQuestion ? "Submitting..." : "Ask Question"}
            </Button>
          </div>
        )}

        {error && (
          <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg p-3">
            <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
          </div>
        )}

        {isOwner && unansweredQuestions.length > 0 && (
          <div className="bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800 rounded-lg p-3">
            <p className="text-sm font-medium text-orange-800 dark:text-orange-200">
              {unansweredQuestions.length} unanswered question{unansweredQuestions.length !== 1 ? 's' : ''}
            </p>
            <p className="text-xs text-orange-600 dark:text-orange-400">
              Answer customer questions to boost sales
            </p>
          </div>
        )}

        <div className="space-y-4">
          {displayedQuestions.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              No questions yet. Be the first to ask!
            </p>
          ) : (
            displayedQuestions.map((q) => (
              <div key={q.id} className="border-b border-border pb-4 last:border-0 last:pb-0">
                <div className="flex gap-3">
                  <Avatar className="w-8 h-8">
                    <AvatarImage src={q.userAvatar} />
                    <AvatarFallback className="text-xs">
                      {q.userName.substring(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-sm">{q.userName}</span>
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(q.createdAt), { addSuffix: true })}
                      </span>
                    </div>
                    <p className="text-sm">{q.question}</p>
                    
                    {q.answer ? (
                      <div className="mt-3 bg-muted/50 rounded-lg p-3">
                        <div className="flex items-center gap-2 mb-1">
                          <Store className="w-4 h-4 text-primary" />
                          <span className="font-medium text-sm text-primary">
                            {q.answeredBy || "Store Owner"}
                          </span>
                          <Check className="w-3 h-3 text-green-500" />
                          {q.answeredAt && (
                            <span className="text-xs text-muted-foreground">
                              {formatDistanceToNow(new Date(q.answeredAt), { addSuffix: true })}
                            </span>
                          )}
                        </div>
                        <p className="text-sm">{q.answer}</p>
                        
                        {!isOwner && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className={cn(
                              "mt-2 h-7 text-xs",
                              q.isHelpful && "text-primary"
                            )}
                            onClick={() => onMarkHelpful?.(q.id)}
                          >
                            <ThumbsUp className={cn(
                              "w-3 h-3 mr-1",
                              q.isHelpful && "fill-current"
                            )} />
                            Helpful ({q.helpfulCount})
                          </Button>
                        )}
                      </div>
                    ) : isOwner ? (
                      answeringId === q.id ? (
                        <div className="mt-3 space-y-2">
                          <Textarea
                            placeholder="Write your answer..."
                            value={answerText}
                            onChange={(e) => setAnswerText(e.target.value)}
                            className="resize-none"
                            rows={2}
                          />
                          <div className="flex gap-2">
                            <Button 
                              size="sm"
                              onClick={() => handleSubmitAnswer(q.id)}
                              disabled={!answerText.trim() || isAnswering}
                            >
                              Submit Answer
                            </Button>
                            <Button 
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setAnsweringId(null);
                                setAnswerText("");
                              }}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-2"
                          onClick={() => setAnsweringId(q.id)}
                        >
                          Answer Question
                        </Button>
                      )
                    ) : (
                      <p className="text-xs text-muted-foreground mt-2 italic">
                        Awaiting response from seller
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {questions.length > 3 && (
          <Button
            variant="ghost"
            className="w-full"
            onClick={() => setShowAll(!showAll)}
          >
            {showAll ? (
              <>
                <ChevronUp className="w-4 h-4 mr-2" />
                Show Less
              </>
            ) : (
              <>
                <ChevronDown className="w-4 h-4 mr-2" />
                View All {questions.length} Questions
              </>
            )}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
