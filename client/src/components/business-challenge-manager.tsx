import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { 
  Plus,
  Calendar,
  Users,
  Trophy,
  Edit3,
  Trash2,
  Camera,
  Upload,
  MapPin,
  Target,
  Star,
  Share2,
  Gift,
  Eye,
  Clock,
  CheckCircle2
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

const challengeSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters"),
  description: z.string().min(10, "Description must be at least 10 characters"),
  type: z.enum(['PHOTO_CONTEST', 'CHECK_IN', 'PURCHASE_GOAL', 'TRIVIA', 'SOCIAL_SHARE', 'SCAVENGER_HUNT']),
  startDate: z.string().min(1, "Start date is required"),
  endDate: z.string().min(1, "End date is required"),
  prize: z.string().min(3, "Prize description is required"),
  requirements: z.string().optional(),
  maxParticipants: z.number().min(1, "Must allow at least 1 participant").optional(),
  imageUrl: z.string().url("Please enter a valid image URL").optional().or(z.literal("")),
});

type ChallengeFormData = z.infer<typeof challengeSchema>;

interface Challenge {
  id: number;
  title: string;
  description: string;
  type: string;
  status: 'ACTIVE' | 'COMPLETED' | 'UPCOMING' | 'DRAFT';
  startDate: Date;
  endDate: Date;
  participants: number;
  maxParticipants?: number;
  prize: string;
  imageUrl?: string;
  requirements?: string;
  createdAt: Date;
}

interface BusinessChallengeManagerProps {
  businessId: number;
  challenges: Challenge[];
  onChallengeCreate: (challenge: ChallengeFormData) => void;
  onChallengeUpdate: (id: number, challenge: ChallengeFormData) => void;
  onChallengeDelete: (id: number) => void;
}

const CHALLENGE_COST = 12.62;
const MAX_ACTIVE_CHALLENGES = 1;

export default function BusinessChallengeManager({
  businessId,
  challenges,
  onChallengeCreate,
  onChallengeUpdate,
  onChallengeDelete
}: BusinessChallengeManagerProps) {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingChallenge, setEditingChallenge] = useState<Challenge | null>(null);
  const { toast } = useToast();
  
  const activeChallengesCount = challenges.filter(c => c.status === 'ACTIVE').length;
  const canCreateChallenge = activeChallengesCount < MAX_ACTIVE_CHALLENGES;

  const form = useForm<ChallengeFormData>({
    resolver: zodResolver(challengeSchema),
    defaultValues: {
      title: "",
      description: "",
      type: "PHOTO_CONTEST",
      startDate: "",
      endDate: "",
      prize: "",
      requirements: "",
      imageUrl: "",
    },
  });

  const getChallengeIcon = (type: string) => {
    switch (type) {
      case 'PHOTO_CONTEST': return <Camera className="h-4 w-4" />;
      case 'CHECK_IN': return <MapPin className="h-4 w-4" />;
      case 'PURCHASE_GOAL': return <Target className="h-4 w-4" />;
      case 'TRIVIA': return <Star className="h-4 w-4" />;
      case 'SOCIAL_SHARE': return <Share2 className="h-4 w-4" />;
      case 'SCAVENGER_HUNT': return <Gift className="h-4 w-4" />;
      default: return <Trophy className="h-4 w-4" />;
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'PHOTO_CONTEST': return 'Photo Contest';
      case 'CHECK_IN': return 'Check-in Challenge';
      case 'PURCHASE_GOAL': return 'Purchase Goal';
      case 'TRIVIA': return 'Trivia Challenge';
      case 'SOCIAL_SHARE': return 'Social Share';
      case 'SCAVENGER_HUNT': return 'Scavenger Hunt';
      default: return 'Challenge';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ACTIVE': return 'bg-green-500 text-white';
      case 'COMPLETED': return 'bg-gray-500 text-white';
      case 'UPCOMING': return 'bg-blue-500 text-white';
      case 'DRAFT': return 'bg-yellow-500 text-white';
      default: return 'bg-gray-500 text-white';
    }
  };

  const handleCreateChallenge = async (data: ChallengeFormData) => {
    try {
      await onChallengeCreate(data);
      toast({
        title: "✅ Challenge Created!",
        description: "Your challenge has been created and will appear in the challenges tab.",
      });
      setIsCreateOpen(false);
      form.reset();
    } catch (error) {
      toast({
        title: "Error Creating Challenge",
        description: "Please check your information and try again.",
        variant: "destructive",
      });
    }
  };

  const handleEditChallenge = (challenge: Challenge) => {
    setEditingChallenge(challenge);
    form.reset({
      title: challenge.title,
      description: challenge.description,
      type: challenge.type as any,
      startDate: challenge.startDate.toISOString().split('T')[0],
      endDate: challenge.endDate.toISOString().split('T')[0],
      prize: challenge.prize,
      requirements: challenge.requirements || "",
      maxParticipants: challenge.maxParticipants,
      imageUrl: challenge.imageUrl || "",
    });
  };

  const handleUpdateChallenge = async (data: ChallengeFormData) => {
    if (!editingChallenge) return;
    
    try {
      await onChallengeUpdate(editingChallenge.id, data);
      toast({
        title: "✅ Challenge Updated!",
        description: "Your challenge has been updated successfully.",
      });
      setEditingChallenge(null);
      form.reset();
    } catch (error) {
      toast({
        title: "Error Updating Challenge",
        description: "Please check your information and try again.",
        variant: "destructive",
      });
    }
  };

  const handleDeleteChallenge = (challengeId: number) => {
    if (confirm("Are you sure you want to delete this challenge? This action cannot be undone.")) {
      onChallengeDelete(challengeId);
      toast({
        title: "Challenge Deleted",
        description: "The challenge has been removed from your business.",
      });
    }
  };

  const activeChallenges = challenges.filter(c => c.status === 'ACTIVE').length;
  const upcomingChallenges = challenges.filter(c => c.status === 'UPCOMING').length;
  const completedChallenges = challenges.filter(c => c.status === 'COMPLETED').length;

  return (
    <div className="space-y-6">
      {/* Header and Stats */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Challenge Management</h2>
          <p className="text-muted-foreground">
            Create and manage challenges for your customers
            <span className="block text-xs mt-1">
              Cost: ${CHALLENGE_COST.toFixed(2)} per challenge | Max {MAX_ACTIVE_CHALLENGES} active at a time
            </span>
          </p>
        </div>
        
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button 
              className="flex items-center gap-2" 
              disabled={!canCreateChallenge}
              title={!canCreateChallenge ? `Maximum ${MAX_ACTIVE_CHALLENGES} active challenge allowed` : undefined}
            >
              <Plus className="h-4 w-4" />
              Create Challenge (${CHALLENGE_COST.toFixed(2)})
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create New Challenge</DialogTitle>
            </DialogHeader>
            <ChallengeForm
              form={form}
              onSubmit={handleCreateChallenge}
              isEditing={false}
            />
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <Clock className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Active</p>
                <p className="text-2xl font-bold text-green-600">{activeChallenges}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Calendar className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Upcoming</p>
                <p className="text-2xl font-bold text-blue-600">{upcomingChallenges}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 rounded-lg">
                <CheckCircle2 className="h-5 w-5 text-gray-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Completed</p>
                <p className="text-2xl font-bold text-gray-600">{completedChallenges}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <Users className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Participants</p>
                <p className="text-2xl font-bold text-purple-600">
                  {challenges.reduce((sum, c) => sum + c.participants, 0)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Challenges List */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold">Your Challenges</h3>
        
        {challenges.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <Trophy className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="text-lg font-semibold mb-2">No Challenges Yet</h3>
              <p className="text-muted-foreground mb-4">
                Create your first challenge to engage with your customers!
              </p>
              <Button onClick={() => setIsCreateOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create Your First Challenge
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {challenges.map((challenge, index) => (
              <motion.div
                key={challenge.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Card className="hover:shadow-md transition-shadow">
                  <CardContent className="p-6">
                    <div className="flex items-start gap-4">
                      {challenge.imageUrl && (
                        <img
                          src={challenge.imageUrl}
                          alt={challenge.title}
                          className="w-20 h-20 object-cover rounded-lg"
                        />
                      )}
                      
                      <div className="flex-1 space-y-3">
                        <div className="flex items-start justify-between">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-lg">{challenge.title}</h3>
                              <Badge className={cn("text-xs", getStatusColor(challenge.status))}>
                                {challenge.status}
                              </Badge>
                              <Badge variant="outline" className="flex items-center gap-1">
                                {getChallengeIcon(challenge.type)}
                                {getTypeLabel(challenge.type)}
                              </Badge>
                            </div>
                            <p className="text-muted-foreground">{challenge.description}</p>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleEditChallenge(challenge)}
                            >
                              <Edit3 className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDeleteChallenge(challenge.id)}
                              className="text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <span>
                              {challenge.startDate.toLocaleDateString()} - {challenge.endDate.toLocaleDateString()}
                            </span>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <Users className="h-4 w-4 text-muted-foreground" />
                            <span>{challenge.participants} participants</span>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <Trophy className="h-4 w-4 text-yellow-500" />
                            <span className="truncate">{challenge.prize}</span>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <Eye className="h-4 w-4 text-muted-foreground" />
                            <span>Created {challenge.createdAt.toLocaleDateString()}</span>
                          </div>
                        </div>

                        {challenge.requirements && (
                          <div className="p-3 bg-muted/50 rounded-lg">
                            <p className="text-sm">
                              <strong>Requirements:</strong> {challenge.requirements}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Challenge Dialog */}
      <Dialog open={!!editingChallenge} onOpenChange={() => setEditingChallenge(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Challenge</DialogTitle>
          </DialogHeader>
          <ChallengeForm
            form={form}
            onSubmit={handleUpdateChallenge}
            isEditing={true}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Challenge Form Component
function ChallengeForm({ 
  form, 
  onSubmit, 
  isEditing 
}: { 
  form: any; 
  onSubmit: (data: ChallengeFormData) => void; 
  isEditing: boolean;
}) {
  const { toast } = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (!file.type.startsWith('image/')) {
      toast({ title: "Please select an image file", variant: "destructive" });
      return;
    }
    
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "Image must be less than 5MB", variant: "destructive" });
      return;
    }
    
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await fetch('/api/upload/event-image', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Upload failed');
      }
      
      const data = await response.json();
      form.setValue('imageUrl', data.url);
      toast({ title: "Photo uploaded successfully!" });
    } catch (error: any) {
      toast({ title: error.message || "Failed to upload photo", variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };
  
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Challenge Title</FormLabel>
                <FormControl>
                  <Input placeholder="Amazing Photo Contest" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Challenge Type</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select challenge type" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="PHOTO_CONTEST">📸 Photo Contest</SelectItem>
                    <SelectItem value="CHECK_IN">📍 Check-in Challenge</SelectItem>
                    <SelectItem value="PURCHASE_GOAL">🎯 Purchase Goal</SelectItem>
                    <SelectItem value="TRIVIA">⭐ Trivia Challenge</SelectItem>
                    <SelectItem value="SOCIAL_SHARE">📢 Social Share</SelectItem>
                    <SelectItem value="SCAVENGER_HUNT">🎁 Scavenger Hunt</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea 
                  placeholder="Describe your challenge and what participants need to do..."
                  rows={3}
                  {...field} 
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="startDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Start Date</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="endDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>End Date</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="prize"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Prize Description</FormLabel>
              <FormControl>
                <Input placeholder="Free meal for two, $50 gift card, etc." {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="imageUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Challenge Image (Optional)</FormLabel>
              <div className="space-y-3">
                <div className="flex gap-2">
                  <FormControl>
                    <Input 
                      placeholder="https://example.com/challenge-image.jpg" 
                      {...field} 
                      className="flex-1"
                      data-testid="input-challenge-image-url"
                    />
                  </FormControl>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                    data-testid="input-challenge-image-file"
                  />
                  <Button 
                    type="button"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    data-testid="button-upload-challenge-image"
                  >
                    {isUploading ? (
                      <span className="animate-spin">...</span>
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                {field.value && (
                  <div className="relative w-24 h-24">
                    <img 
                      src={field.value} 
                      alt="Preview" 
                      className="w-full h-full object-cover rounded-lg"
                      onError={(e) => (e.target as HTMLImageElement).style.display = 'none'}
                    />
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  Upload an image or paste a URL. Max 5MB for uploads.
                </p>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="requirements"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Special Requirements (Optional)</FormLabel>
              <FormControl>
                <Textarea 
                  placeholder="Any special rules, requirements, or instructions..."
                  rows={2}
                  {...field} 
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-3">
          <Button type="submit" className="flex items-center gap-2">
            {isEditing ? (
              <>
                <Edit3 className="h-4 w-4" />
                Update Challenge
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                Create Challenge
              </>
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}