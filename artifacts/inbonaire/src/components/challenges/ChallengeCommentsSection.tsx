import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { MessageCircle, MoreVertical, Pencil, Trash2, Flag, Edit2, Send, User } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { ReportCommentDialog } from "@/components/reviews/ReportCommentDialog";
import { EditHistoryDialog } from "@/components/reviews/EditHistoryDialog";

interface ChallengeComment {
  id: number;
  challengeId: number;
  userId: number;
  content: string;
  likeCount: number;
  isBusinessResponse: boolean;
  isEdited?: boolean;
  lastEditedAt?: string;
  createdAt: string;
  username: string;
  fullName: string;
  profilePicture: string | null;
}

interface ChallengeCommentsSectionProps {
  challengeId: number;
}

export function ChallengeCommentsSection({ challengeId }: ChallengeCommentsSectionProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [newComment, setNewComment] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [reportingId, setReportingId] = useState<number | null>(null);
  const [historyCommentId, setHistoryCommentId] = useState<number | null>(null);

  const { data: comments = [], isLoading } = useQuery<ChallengeComment[]>({
    queryKey: ['/api/challenges', challengeId, 'comments'],
    queryFn: async () => {
      const res = await fetch(`/api/challenges/${challengeId}/comments`);
      if (!res.ok) throw new Error('Failed to fetch comments');
      return res.json();
    },
  });

  const postMutation = useMutation({
    mutationFn: async (content: string) => {
      const res = await apiRequest('POST', `/api/challenges/${challengeId}/comments`, { content });
      return res.json();
    },
    onSuccess: () => {
      setNewComment('');
      queryClient.invalidateQueries({ queryKey: ['/api/challenges', challengeId, 'comments'] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to post comment", variant: "destructive" });
    },
  });

  const editMutation = useMutation({
    mutationFn: async ({ commentId, content }: { commentId: number; content: string }) => {
      const res = await apiRequest('PUT', `/api/challenges/${challengeId}/comments/${commentId}`, { content });
      return res.json();
    },
    onSuccess: () => {
      setEditingId(null);
      queryClient.invalidateQueries({ queryKey: ['/api/challenges', challengeId, 'comments'] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update comment", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (commentId: number) => {
      await apiRequest('DELETE', `/api/challenges/${challengeId}/comments/${commentId}`);
    },
    onSuccess: () => {
      setDeletingId(null);
      queryClient.invalidateQueries({ queryKey: ['/api/challenges', challengeId, 'comments'] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete comment", variant: "destructive" });
    },
  });

  const handleSubmit = () => {
    const trimmed = newComment.trim();
    if (!trimmed) return;
    postMutation.mutate(trimmed);
  };

  const handleEdit = (comment: ChallengeComment) => {
    setEditingId(comment.id);
    setEditText(comment.content);
  };

  const handleSaveEdit = (commentId: number) => {
    const trimmed = editText.trim();
    if (!trimmed) return;
    editMutation.mutate({ commentId, content: trimmed });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <MessageCircle className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-medium text-muted-foreground">
          {comments.length} comment{comments.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Post comment form */}
      {user && (
        <div className="flex gap-2">
          <Avatar className="h-8 w-8 flex-shrink-0">
            <AvatarImage src={user.profilePicture || undefined} />
            <AvatarFallback className="text-xs">
              {(user.fullName || user.username || 'U').charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 space-y-2">
            <Textarea
              placeholder="Write a comment..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              rows={2}
              className="text-sm resize-none"
              maxLength={1000}
            />
            <div className="flex justify-end">
              <Button
                size="sm"
                onClick={handleSubmit}
                disabled={!newComment.trim() || postMutation.isPending}
              >
                {postMutation.isPending ? (
                  "Posting..."
                ) : (
                  <>
                    <Send className="h-3.5 w-3.5 mr-1.5" />
                    Post
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Comments list */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map(i => <Skeleton key={i} className="h-16 w-full" />)}
        </div>
      ) : comments.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-4">No comments yet. Be the first!</p>
      ) : (
        <div className="space-y-3">
          {comments.map((comment) => {
            const isOwn = user && comment.userId === user.id;
            const isEditingThis = editingId === comment.id;

            return (
              <div key={comment.id} className="flex gap-2">
                <Avatar className="h-7 w-7 flex-shrink-0 mt-0.5">
                  {comment.profilePicture ? (
                    <AvatarImage src={comment.profilePicture} />
                  ) : null}
                  <AvatarFallback className="text-xs">
                    {(comment.fullName || comment.username || 'U').charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium">
                        {comment.fullName || comment.username}
                      </span>
                      {comment.isBusinessResponse && (
                        <span className="text-xs bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300 px-1.5 py-0.5 rounded font-medium">
                          Business
                        </span>
                      )}
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
                      </span>
                    </div>

                    {user && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm" className="h-6 w-6 p-0 flex-shrink-0">
                            <MoreVertical className="h-3.5 w-3.5" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {isOwn ? (
                            <>
                              <DropdownMenuItem onClick={() => handleEdit(comment)}>
                                <Pencil className="h-4 w-4 mr-2" />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="text-destructive"
                                onClick={() => setDeletingId(comment.id)}
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Delete
                              </DropdownMenuItem>
                            </>
                          ) : (
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() => setReportingId(comment.id)}
                            >
                              <Flag className="h-4 w-4 mr-2" />
                              Report
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>

                  {isEditingThis ? (
                    <div className="mt-1 space-y-2">
                      <Textarea
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        rows={2}
                        className="text-sm resize-none"
                        maxLength={1000}
                      />
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => handleSaveEdit(comment.id)} disabled={editMutation.isPending}>
                          {editMutation.isPending ? "Saving..." : "Save"}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm mt-0.5 text-foreground/90 break-words">{comment.content}</p>
                      {comment.isEdited && (
                        <button
                          className="flex items-center gap-1 mt-0.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                          onClick={() => isOwn && setHistoryCommentId(comment.id)}
                        >
                          <Edit2 className="h-3 w-3" />
                          <span>
                            Edited{comment.lastEditedAt ? ` · ${format(new Date(comment.lastEditedAt), 'MMM d')}` : ''}
                            {isOwn && <> · <span className="underline">View history</span></>}
                          </span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Report dialog */}
      <ReportCommentDialog
        open={reportingId !== null}
        onOpenChange={(open) => !open && setReportingId(null)}
        endpoint={reportingId !== null ? `/api/challenges/${challengeId}/comments/${reportingId}/report` : ''}
      />

      {/* Edit history dialog */}
      <EditHistoryDialog
        open={historyCommentId !== null}
        onOpenChange={(open) => !open && setHistoryCommentId(null)}
        endpoint={historyCommentId !== null ? `/api/challenges/${challengeId}/comments/${historyCommentId}/edit-history` : ''}
        title="Comment Edit History"
      />

      {/* Delete confirm dialog */}
      <AlertDialog open={deletingId !== null} onOpenChange={(open) => !open && setDeletingId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Comment</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this comment? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingId && deleteMutation.mutate(deletingId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default ChallengeCommentsSection;
