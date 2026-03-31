import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Trophy,
  Plus,
  Edit,
  Trash2,
  Users,
  QrCode,
  Calendar,
  Eye,
  Target,
  Camera,
  MapPin,
  Share2,
  Gift,
  Star,
  Clock,
  CheckCircle,
  AlertCircle,
  Loader2,
  Download,
  ChevronRight,
  BarChart3,
  Sparkles,
  RefreshCw,
  Wallet,
  Tag,
  Package,
  ClipboardList,
  Heart,
  MessageCircle,
} from "lucide-react";
import { format } from "date-fns";
import { SecureQRCode } from "@/components/secure-qr-code";
import { QRScanner } from "@/components/qr-scanner";

interface CommunityChallenge {
  id: number;
  businessId: number;
  title: string;
  description: string;
  type: string;
  status: string;
  imageUrl: string | null;
  startDate: string;
  endDate: string;
  maxParticipants: number | null;
  currentParticipants: number;
  prizeDescription: string | null;
  prizeValue: string | null;
  prizeType: string | null;
  prizeAmount: string | null;
  rules: string | null;
  viewCount: number;
  shareCount: number;
  isSponsored: boolean;
  createdAt: string;
  steps?: { stepNumber: number; description: string }[];
  likeCount?: number;
  commentCount?: number;
}

interface ChallengeStep {
  id: number;
  challengeId: number;
  stepNumber: number;
  title: string;
  description: string | null;
  qrCode: string;
  qrCodeData: string;
  location: string | null;
}

interface ChallengeParticipant {
  id: number;
  challengeId: number;
  userId: number;
  status: string;
  completedSteps: number;
  totalSteps: number;
  userName?: string;
  userEmail?: string;
  joinedAt: string;
  completedAt?: string;
}

interface PrizeClaim {
  id: number;
  challengeId: number;
  userId: number;
  prizeType: string;
  status: string;
  prizeAmount: string | null;
  promoCode: string | null;
  walletTransactionId: number | null;
  claimQrCode: string | null;
  claimedAt: string | null;
  createdAt: string;
  userName?: string;
  userEmail?: string;
  challengeTitle?: string;
}

interface BusinessChallengesTabProps {
  businessId: number;
  businessName: string;
}

const challengeTypes = [
  { value: 'PHOTO_CONTEST', labelKey: 'business.challenges.typePhotoContest', labelDefault: 'Photo Contest', icon: Camera },
  { value: 'CHECK_IN', labelKey: 'business.challenges.typeCheckIn', labelDefault: 'Check-in Challenge', icon: MapPin },
  { value: 'PURCHASE_GOAL', labelKey: 'business.challenges.typePurchaseGoal', labelDefault: 'Purchase Goal', icon: Target },
  { value: 'TRIVIA', labelKey: 'business.challenges.typeTrivia', labelDefault: 'Trivia Challenge', icon: Star },
  { value: 'SCAVENGER_HUNT', labelKey: 'business.challenges.typeScavengerHunt', labelDefault: 'Scavenger Hunt', icon: Gift },
  { value: 'OTHER', labelKey: 'business.challenges.typeOther', labelDefault: '*Other', icon: Trophy },
];

export function BusinessChallengesTab({ businessId, businessName }: BusinessChallengesTabProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState("overview");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isQRDialogOpen, setIsQRDialogOpen] = useState(false);
  const [isParticipantsDialogOpen, setIsParticipantsDialogOpen] = useState(false);
  const [isPosterDialogOpen, setIsPosterDialogOpen] = useState(false);
  const [challengeForPoster, setChallengeForPoster] = useState<CommunityChallenge | null>(null);
  const [selectedChallenge, setSelectedChallenge] = useState<CommunityChallenge | null>(null);
  const [selectedSteps, setSelectedSteps] = useState<ChallengeStep[]>([]);

  const [isVerifyDialogOpen, setIsVerifyDialogOpen] = useState(false);
  const [verifyingChallengeId, setVerifyingChallengeId] = useState<number | null>(null);
  const [manualClaimCode, setManualClaimCode] = useState('');

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    type: "SCAVENGER_HUNT",
    startDate: "",
    endDate: "",
    maxParticipants: "",
    prizeDescription: "",
    prizeValue: "",
    prizeType: "" as string,
    prizeAmount: "",
    rules: "",
    isSponsored: false,
    totalSteps: 8,
    steps: [] as { stepNumber: number; description: string }[],
  });

  const { data: challenges = [], isLoading } = useQuery<CommunityChallenge[]>({
    queryKey: [`/api/business/${businessId}/challenges`],
  });

  const { data: participants = [] } = useQuery<ChallengeParticipant[]>({
    queryKey: [`/api/challenges/${selectedChallenge?.id}/participants`],
    enabled: !!selectedChallenge && isParticipantsDialogOpen,
  });

  const { data: prizeClaims = [] } = useQuery<PrizeClaim[]>({
    queryKey: [`/api/business/${businessId}/challenges/prize-claims`],
    enabled: activeTab === 'prize-claims',
  });

  const verifyClaimMutation = useMutation({
    mutationFn: async ({ challengeId, claimQrCode }: { challengeId: number; claimQrCode: string }) => {
      const response = await apiRequest("POST", `/api/challenges/${challengeId}/verify-physical-claim`, { claimQrCode });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/challenges/prize-claims`] });
      setIsVerifyDialogOpen(false);
      setVerifyingChallengeId(null);
      toast({
        title: "Prize Verified!",
        description: `Physical prize claimed by ${data.userName}`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Verification Failed",
        description: error.message || "Could not verify this prize claim",
        variant: "destructive",
      });
    },
  });

  const createChallengeMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", `/api/business/${businessId}/challenges`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/challenges`] });
      setIsCreateDialogOpen(false);
      resetForm();
      toast({ title: t('business.challenges.challengeCreated', 'Challenge created successfully!') });
    },
    onError: (error: any) => {
      toast({ title: t('business.challenges.failedCreateChallenge', 'Failed to create challenge'), description: error.message, variant: "destructive" });
    }
  });

  const updateChallengeMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const response = await apiRequest("PATCH", `/api/challenges/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/challenges`] });
      setIsEditDialogOpen(false);
      setSelectedChallenge(null);
      toast({ title: t('business.challenges.challengeUpdated', 'Challenge updated successfully!') });
    },
    onError: (error: any) => {
      toast({ title: t('business.challenges.failedUpdateChallenge', 'Failed to update challenge'), description: error.message, variant: "destructive" });
    }
  });

  const deleteChallengeMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/challenges/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/challenges`] });
      toast({ title: t('business.challenges.challengeDeleted', 'Challenge deleted') });
    },
    onError: (error: any) => {
      toast({ title: t('business.challenges.failedDeleteChallenge', 'Failed to delete challenge'), description: error.message, variant: "destructive" });
    }
  });

  const resetForm = () => {
    setFormData({
      title: "",
      description: "",
      type: "SCAVENGER_HUNT",
      startDate: "",
      endDate: "",
      maxParticipants: "",
      prizeDescription: "",
      prizeValue: "",
      prizeType: "",
      prizeAmount: "",
      rules: "",
      isSponsored: false,
      totalSteps: 8,
      steps: [],
    });
  };

  const handleCreateChallenge = () => {
    if (!formData.title || !formData.description || !formData.startDate || !formData.endDate) {
      toast({ title: t('business.challenges.fillRequiredFields', 'Please fill in all required fields'), variant: "destructive" });
      return;
    }
    createChallengeMutation.mutate({
      ...formData,
      maxParticipants: formData.maxParticipants ? parseInt(formData.maxParticipants) : null,
      prizeValue: formData.prizeValue ? parseFloat(formData.prizeValue) : null,
      prizeType: formData.prizeType || null,
      prizeAmount: formData.prizeAmount ? parseFloat(formData.prizeAmount) : null,
    });
  };

  const handleEditChallenge = (challenge: CommunityChallenge) => {
    setSelectedChallenge(challenge);
    setFormData({
      title: challenge.title,
      description: challenge.description,
      type: challenge.type,
      startDate: challenge.startDate ? format(new Date(challenge.startDate), "yyyy-MM-dd") : "",
      endDate: challenge.endDate ? format(new Date(challenge.endDate), "yyyy-MM-dd") : "",
      maxParticipants: challenge.maxParticipants?.toString() || "",
      prizeDescription: challenge.prizeDescription || "",
      prizeValue: challenge.prizeValue || "",
      prizeType: challenge.prizeType || "",
      prizeAmount: challenge.prizeAmount || "",
      rules: challenge.rules || "",
      isSponsored: challenge.isSponsored,
      totalSteps: 8,
      steps: challenge.steps || [],
    });
    setIsEditDialogOpen(true);
  };

  const handleViewQRCodes = async (challenge: CommunityChallenge) => {
    setSelectedChallenge(challenge);
    try {
      const response = await fetch(`/api/challenges/${challenge.id}/steps`);
      if (response.ok) {
        const steps = await response.json();
        setSelectedSteps(steps);
      } else {
        setSelectedSteps([]);
      }
    } catch {
      setSelectedSteps([]);
    }
    setIsQRDialogOpen(true);
  };

  const handleViewParticipants = (challenge: CommunityChallenge) => {
    setSelectedChallenge(challenge);
    setIsParticipantsDialogOpen(true);
  };

  const handleGeneratePoster = (challenge: CommunityChallenge) => {
    setChallengeForPoster(challenge);
    setIsPosterDialogOpen(true);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "ACTIVE":
        return <Badge className="bg-green-500">{t('business.challenges.active', 'Active')}</Badge>;
      case "DRAFT":
        return <Badge variant="secondary">{t('business.challenges.draft', 'Draft')}</Badge>;
      case "COMPLETED":
        return <Badge variant="outline">{t('business.challenges.completed', 'Completed')}</Badge>;
      case "CANCELLED":
        return <Badge variant="destructive">{t('business.challenges.cancelled', 'Cancelled')}</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getTypeIcon = (type: string) => {
    const typeConfig = challengeTypes.find(t => t.value === type);
    if (typeConfig) {
      const Icon = typeConfig.icon;
      return <Icon className="h-4 w-4" />;
    }
    return <Trophy className="h-4 w-4" />;
  };

  const activeChallenges = challenges.filter(c => c.status === "ACTIVE");
  const draftChallenges = challenges.filter(c => c.status === "DRAFT");
  const completedChallenges = challenges.filter(c => c.status === "COMPLETED");
  const totalParticipants = challenges.reduce((sum, c) => sum + (c.currentParticipants || 0), 0);
  const totalLikes = challenges.reduce((sum, c) => sum + (c.likeCount || 0), 0);
  const totalComments = challenges.reduce((sum, c) => sum + (c.commentCount || 0), 0);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Trophy className="h-6 w-6 text-primary" />
            {t('business.challenges.myChallenges', 'My Challenges')}
          </h2>
          <p className="text-muted-foreground">{t('business.challenges.manageDescription', 'Create and manage community challenges for your customers')}</p>
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          {t('business.challenges.createChallenge', 'Create Challenge')}
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{activeChallenges.length}</p>
                <p className="text-sm text-muted-foreground">{t('business.challenges.active', 'Active')}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{totalParticipants}</p>
                <p className="text-sm text-muted-foreground">{t('business.challenges.participants', 'Participants')}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-100 rounded-lg">
                <Heart className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{totalLikes}</p>
                <p className="text-sm text-muted-foreground">Likes</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <MessageCircle className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{totalComments}</p>
                <p className="text-sm text-muted-foreground">Comments</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{draftChallenges.length}</p>
                <p className="text-sm text-muted-foreground">{t('business.challenges.drafts', 'Drafts')}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 rounded-lg">
                <Trophy className="h-5 w-5 text-gray-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{completedChallenges.length}</p>
                <p className="text-sm text-muted-foreground">{t('business.challenges.completed', 'Completed')}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Challenge Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">{t('business.challenges.allChallenges', 'All Challenges')}</TabsTrigger>
          <TabsTrigger value="active">{t('business.challenges.active', 'Active')} ({activeChallenges.length})</TabsTrigger>
          <TabsTrigger value="drafts">{t('business.challenges.drafts', 'Drafts')} ({draftChallenges.length})</TabsTrigger>
          <TabsTrigger value="prize-claims" className="flex items-center gap-1">
            <ClipboardList className="h-3.5 w-3.5" />
            Prize Claims
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <ChallengesList
            challenges={challenges}
            onEdit={handleEditChallenge}
            onViewQR={handleViewQRCodes}
            onViewParticipants={handleViewParticipants}
            onDelete={(id) => deleteChallengeMutation.mutate(id)}
            onGeneratePoster={handleGeneratePoster}
            getStatusBadge={getStatusBadge}
            getTypeIcon={getTypeIcon}
          />
        </TabsContent>

        <TabsContent value="active" className="mt-4">
          <ChallengesList
            challenges={activeChallenges}
            onEdit={handleEditChallenge}
            onViewQR={handleViewQRCodes}
            onViewParticipants={handleViewParticipants}
            onDelete={(id) => deleteChallengeMutation.mutate(id)}
            onGeneratePoster={handleGeneratePoster}
            getStatusBadge={getStatusBadge}
            getTypeIcon={getTypeIcon}
          />
        </TabsContent>

        <TabsContent value="drafts" className="mt-4">
          <ChallengesList
            challenges={draftChallenges}
            onEdit={handleEditChallenge}
            onViewQR={handleViewQRCodes}
            onViewParticipants={handleViewParticipants}
            onDelete={(id) => deleteChallengeMutation.mutate(id)}
            onGeneratePoster={handleGeneratePoster}
            getStatusBadge={getStatusBadge}
            getTypeIcon={getTypeIcon}
          />
        </TabsContent>

        <TabsContent value="prize-claims" className="mt-4">
          {prizeClaims.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Gift className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Prize Claims Yet</h3>
                <p className="text-muted-foreground">
                  Prize claims will appear here when participants complete challenges with prizes.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {prizeClaims.map((claim) => (
                <Card key={claim.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-primary/10">
                          {claim.prizeType === 'INWALLET_CREDIT' && <Wallet className="h-5 w-5 text-green-600" />}
                          {claim.prizeType === 'PROMO_CODE' && <Tag className="h-5 w-5 text-blue-600" />}
                          {claim.prizeType === 'PHYSICAL_PRIZE' && <Package className="h-5 w-5 text-orange-600" />}
                        </div>
                        <div>
                          <p className="font-medium">{claim.userName || `User #${claim.userId}`}</p>
                          {claim.userEmail && <p className="text-xs text-muted-foreground">{claim.userEmail}</p>}
                          <p className="text-sm text-muted-foreground">{claim.challengeTitle}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <Badge variant={
                          claim.status === 'REDEEMED' ? 'default' :
                          claim.status === 'CLAIMED' ? 'default' :
                          'secondary'
                        } className={
                          claim.status === 'REDEEMED' ? 'bg-green-500' :
                          claim.status === 'CLAIMED' ? 'bg-blue-500' : ''
                        }>
                          {claim.status}
                        </Badge>
                        <div className="mt-1 space-y-0.5">
                          {claim.prizeType === 'INWALLET_CREDIT' && claim.prizeAmount && (
                            <p className="text-sm font-medium text-green-600">${claim.prizeAmount}</p>
                          )}
                          {claim.prizeType === 'PROMO_CODE' && claim.promoCode && (
                            <p className="text-xs font-mono bg-muted px-2 py-0.5 rounded">{claim.promoCode}</p>
                          )}
                          {claim.prizeType === 'PHYSICAL_PRIZE' && (
                            <p className="text-xs text-muted-foreground">Physical Prize</p>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {format(new Date(claim.createdAt), "MMM d, yyyy")}
                        </p>
                        {claim.prizeType === 'PHYSICAL_PRIZE' && claim.status === 'AWARDED' && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="mt-2 text-orange-600 border-orange-200 hover:bg-orange-50"
                            onClick={() => {
                              setVerifyingChallengeId(claim.challengeId);
                              setIsVerifyDialogOpen(true);
                            }}
                          >
                            <Camera className="h-3 w-3 mr-1" />
                            Scan to Verify
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Create Challenge Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('business.challenges.createNewChallenge', 'Create New Challenge')}</DialogTitle>
            <DialogDescription>
              {t('business.challenges.createDescription', 'Set up a community challenge with 8 QR code steps for participants to complete')}
            </DialogDescription>
          </DialogHeader>
          <ChallengeForm
            formData={formData}
            setFormData={setFormData}
            onSubmit={handleCreateChallenge}
            isSubmitting={createChallengeMutation.isPending}
            submitLabel={t('business.challenges.createChallenge', 'Create Challenge')}
            businessId={businessId}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Challenge Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('business.challenges.editChallenge', 'Edit Challenge')}</DialogTitle>
            <DialogDescription>
              {t('business.challenges.updateDetails', 'Update your challenge details')}
            </DialogDescription>
          </DialogHeader>
          <ChallengeForm
            formData={formData}
            setFormData={setFormData}
            onSubmit={() => {
              if (selectedChallenge) {
                updateChallengeMutation.mutate({
                  id: selectedChallenge.id,
                  data: {
                    ...formData,
                    maxParticipants: formData.maxParticipants ? parseInt(formData.maxParticipants) : null,
                    prizeValue: formData.prizeValue ? parseFloat(formData.prizeValue) : null,
                    prizeType: formData.prizeType || null,
                    prizeAmount: formData.prizeAmount ? parseFloat(formData.prizeAmount) : null,
                  }
                });
              }
            }}
            isSubmitting={updateChallengeMutation.isPending}
            submitLabel={t('common.saveChanges', 'Save Changes')}
            businessId={businessId}
            challengeId={selectedChallenge?.id}
          />
        </DialogContent>
      </Dialog>

      {/* QR Codes Dialog */}
      <Dialog open={isQRDialogOpen} onOpenChange={setIsQRDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5" />
              {t('business.challenges.challengeQRCodes', 'Challenge QR Codes')} - {selectedChallenge?.title}
            </DialogTitle>
            <DialogDescription>
              {t('business.challenges.qrCodesDescription', 'Print or download QR codes for each step. Place them at your locations for participants to scan.')}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
            {Array.from({ length: 8 }, (_, i) => i + 1).map((stepNum) => {
              const step = selectedSteps.find(s => s.stepNumber === stepNum);
              return (
                <Card key={stepNum} className="text-center">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">{t('business.challenges.step', 'Step')} {stepNum}</CardTitle>
                    <CardDescription className="text-xs">
                      {step?.title || `${t('business.challenges.checkpoint', 'Checkpoint')} ${stepNum}`}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-0">
                    {selectedChallenge && (
                      <SecureQRCode
                        qrType="CHALLENGE_STEP"
                        referenceId={selectedChallenge.id * 10 + stepNum}
                        businessId={businessId}
                        singleUse={false}
                        size={120}
                        showDownload={true}
                        className="mx-auto"
                      />
                    )}
                    <p className="text-xs text-muted-foreground mt-2">
                      {step?.location || t('business.challenges.setLocation', 'Set location')}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setIsQRDialogOpen(false)}>
              {t('common.close', 'Close')}
            </Button>
            <Button className="gap-2" onClick={() => {
              const canvases = document.querySelectorAll('[id^="step-qr-"] canvas');
              if (canvases.length === 0) {
                toast({ title: t('business.challenges.noQRCodes', 'No QR codes available'), description: t('business.challenges.qrNotGenerated', "QR codes haven't been generated yet"), variant: "destructive" });
                return;
              }
              canvases.forEach((canvas, index) => {
                const link = document.createElement('a');
                link.download = `${selectedChallenge?.title || 'challenge'}-step-${index + 1}-qr.png`;
                link.href = (canvas as HTMLCanvasElement).toDataURL('image/png');
                link.click();
              });
              toast({ title: t('business.challenges.qrDownloaded', 'QR Codes Downloaded'), description: `${t('business.challenges.downloaded', 'Downloaded')} ${canvases.length} ${t('business.challenges.qrCodeImages', 'QR code images')}` });
            }}>
              <Download className="h-4 w-4" />
              {t('business.challenges.downloadAllQR', 'Download All QR Codes')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Challenge Poster Dialog */}
      {challengeForPoster && (
        <ChallengePosterDialog
          open={isPosterDialogOpen}
          onOpenChange={setIsPosterDialogOpen}
          challenge={challengeForPoster}
          businessName={businessName}
        />
      )}

      {/* Participants Dialog */}
      <Dialog open={isParticipantsDialogOpen} onOpenChange={setIsParticipantsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              {t('business.challenges.participants', 'Participants')} - {selectedChallenge?.title}
            </DialogTitle>
            <DialogDescription>
              {t('business.challenges.trackProgress', 'Track participant progress through the challenge steps')}
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4">
            {participants.length === 0 ? (
              <div className="text-center py-8">
                <Users className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
                <p className="text-muted-foreground">{t('business.challenges.noParticipantsYet', 'No participants yet')}</p>
                <p className="text-sm text-muted-foreground">{t('business.challenges.shareToGetParticipants', 'Share your challenge to get participants!')}</p>
              </div>
            ) : (
              <ScrollArea className="h-[400px]">
                <div className="space-y-3">
                  {participants.map((participant) => (
                    <Card key={participant.id}>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                              <Users className="h-5 w-5 text-primary" />
                            </div>
                            <div>
                              <p className="font-medium">{participant.userName || `User #${participant.userId}`}</p>
                              <p className="text-sm text-muted-foreground">
                                {t('business.challenges.steps', 'Steps')}: {participant.completedSteps}/{participant.totalSteps}
                              </p>
                              {participant.userEmail && (
                                <p className="text-xs text-muted-foreground">{participant.userEmail}</p>
                              )}
                            </div>
                          </div>
                          <div className="text-right">
                            <Badge variant={participant.status === 'COMPLETED' ? 'default' : 'secondary'}>
                              {participant.status}
                            </Badge>
                            <p className="text-xs text-muted-foreground mt-1">
                              {t('business.challenges.joined', 'Joined')}: {format(new Date(participant.joinedAt), "MMM d")}
                            </p>
                            {participant.completedAt && (
                              <p className="text-xs text-green-600">
                                ✓ {format(new Date(participant.completedAt), "MMM d")}
                              </p>
                            )}
                          </div>
                        </div>
                        {participant.completedSteps > 0 && (
                          <div className="mt-3">
                            <div className="flex justify-between text-xs text-muted-foreground mb-1">
                              <span>{t('business.challenges.progress', 'Progress')}</span>
                              <span>{Math.round((participant.completedSteps / participant.totalSteps) * 100)}%</span>
                            </div>
                            <div className="w-full bg-muted rounded-full h-2">
                              <div
                                className="bg-primary rounded-full h-2 transition-all"
                                style={{ width: `${(participant.completedSteps / participant.totalSteps) * 100}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsParticipantsDialogOpen(false)}>
              {t('common.close', 'Close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isVerifyDialogOpen} onOpenChange={(open) => {
        setIsVerifyDialogOpen(open);
        if (!open) setVerifyingChallengeId(null);
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5" />
              Verify Prize Claim
            </DialogTitle>
            <DialogDescription>
              Scan the customer's prize claim QR code to verify and mark their physical prize as claimed.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <QRScanner
              onScanSuccess={(result) => {
                const scannedData = result?.rawData || '';
                if (scannedData && verifyingChallengeId) {
                  verifyClaimMutation.mutate({ challengeId: verifyingChallengeId, claimQrCode: scannedData });
                }
              }}
              onScanError={(error: string) => toast({ title: "Scan Error", description: error, variant: "destructive" })}
              onClose={() => { setIsVerifyDialogOpen(false); setVerifyingChallengeId(null); }}
              title="Scan Prize Claim QR"
              autoValidate={false}
              showFeedback={true}
            />
            <div className="relative">
              <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
              <div className="relative flex justify-center text-xs uppercase"><span className="bg-background px-2 text-muted-foreground">or enter code manually</span></div>
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="Paste claim code here..."
                value={manualClaimCode}
                onChange={(e) => setManualClaimCode(e.target.value)}
              />
              <Button
                disabled={!manualClaimCode.trim() || !verifyingChallengeId || verifyClaimMutation.isPending}
                onClick={() => {
                  if (verifyingChallengeId && manualClaimCode.trim()) {
                    verifyClaimMutation.mutate({ challengeId: verifyingChallengeId, claimQrCode: manualClaimCode.trim() });
                    setManualClaimCode('');
                  }
                }}
              >
                {verifyClaimMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
              </Button>
            </div>
            {verifyClaimMutation.isPending && (
              <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Verifying claim...
              </div>
            )}
            <Button
              variant="outline"
              className="w-full"
              onClick={() => { setIsVerifyDialogOpen(false); setVerifyingChallengeId(null); setManualClaimCode(''); }}
            >
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface ChallengesListProps {
  challenges: CommunityChallenge[];
  onEdit: (challenge: CommunityChallenge) => void;
  onViewQR: (challenge: CommunityChallenge) => void;
  onViewParticipants: (challenge: CommunityChallenge) => void;
  onDelete: (id: number) => void;
  onGeneratePoster: (challenge: CommunityChallenge) => void;
  getStatusBadge: (status: string) => React.ReactNode;
  getTypeIcon: (type: string) => React.ReactNode;
}

function ChallengesList({
  challenges,
  onEdit,
  onViewQR,
  onViewParticipants,
  onDelete,
  onGeneratePoster,
  getStatusBadge,
  getTypeIcon
}: ChallengesListProps) {
  const { t } = useLanguage();
  if (challenges.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Trophy className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-semibold mb-2">{t('business.challenges.noChallengesYet', 'No Challenges Yet')}</h3>
          <p className="text-muted-foreground mb-4">
            {t('business.challenges.createFirstChallenge', 'Create your first community challenge to engage customers!')}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {challenges.map((challenge) => (
        <Card key={challenge.id} className="overflow-hidden">
          <CardContent className="p-0">
            <div className="flex">
              {challenge.imageUrl && (
                <div className="w-32 h-32 flex-shrink-0">
                  <img
                    src={challenge.imageUrl}
                    alt={challenge.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="flex-1 p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      {getTypeIcon(challenge.type)}
                      <h3 className="font-semibold">{challenge.title}</h3>
                      {getStatusBadge(challenge.status)}
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                      {challenge.description}
                    </p>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Users className="h-4 w-4" />
                        {challenge.currentParticipants || 0} {t('business.challenges.participants', 'participants')}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="h-4 w-4" />
                        {format(new Date(challenge.startDate), "MMM d")} - {format(new Date(challenge.endDate), "MMM d")}
                      </span>
                      <span className="flex items-center gap-1">
                        <Eye className="h-4 w-4" />
                        {challenge.viewCount || 0} {t('business.challenges.views', 'views')}
                      </span>
                      <span className="flex items-center gap-1">
                        <Heart className="h-4 w-4" />
                        {challenge.likeCount || 0} likes
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageCircle className="h-4 w-4" />
                        {challenge.commentCount || 0} comments
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 ml-4">
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-purple-600 hover:bg-purple-50 border-purple-200"
                      onClick={() => onGeneratePoster(challenge)}
                      title="Generate AI Poster"
                    >
                      <Sparkles className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => onViewQR(challenge)}>
                      <QrCode className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => onViewParticipants(challenge)}>
                      <Users className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => onEdit(challenge)}>
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive hover:bg-destructive/10"
                      onClick={() => onDelete(challenge.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

interface ChallengeFormProps {
  formData: {
    title: string;
    description: string;
    type: string;
    startDate: string;
    endDate: string;
    maxParticipants: string;
    prizeDescription: string;
    prizeValue: string;
    prizeType: string;
    prizeAmount: string;
    rules: string;
    isSponsored: boolean;
    totalSteps: number;
    steps: { stepNumber: number; description: string }[];
  };
  setFormData: (data: any) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  submitLabel: string;
  businessId: number;
  challengeId?: number;
}

function ChallengeForm({ formData, setFormData, onSubmit, isSubmitting, submitLabel, businessId, challengeId }: ChallengeFormProps) {
  const { t } = useLanguage();
  const addStep = () => {
    if (formData.steps.length >= 8) return;
    const newStepNumber = formData.steps.length + 1;
    setFormData({
      ...formData,
      steps: [...formData.steps, { stepNumber: newStepNumber, description: "" }]
    });
  };

  const updateStep = (stepNumber: number, description: string) => {
    setFormData({
      ...formData,
      steps: formData.steps.map(s =>
        s.stepNumber === stepNumber ? { ...s, description } : s
      )
    });
  };

  const removeStep = (stepNumber: number) => {
    const updatedSteps = formData.steps
      .filter(s => s.stepNumber !== stepNumber)
      .map((s, index) => ({ ...s, stepNumber: index + 1 }));
    setFormData({ ...formData, steps: updatedSteps });
  };

  const downloadQRCode = (stepNumber: number) => {
    const canvas = document.querySelector(`#step-qr-${stepNumber} canvas`) as HTMLCanvasElement;
    if (canvas) {
      const link = document.createElement('a');
      link.download = `challenge-step-${stepNumber}-qr.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <Label htmlFor="title">{t('business.challenges.challengeTitle', 'Challenge Title')} *</Label>
          <Input
            id="title"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder={t('business.challenges.challengeTitlePlaceholder', 'e.g., Island Explorer Challenge')}
          />
        </div>

        <div className="col-span-2">
          <Label htmlFor="description">{t('business.challenges.description', 'Description')} *</Label>
          <Textarea
            id="description"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder={t('business.challenges.descriptionPlaceholder', 'Describe what participants need to do...')}
            rows={3}
          />
        </div>

        <div>
          <Label htmlFor="type">{t('business.challenges.challengeType', 'Challenge Type')}</Label>
          <Select
            value={formData.type}
            onValueChange={(value) => setFormData({ ...formData, type: value })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {challengeTypes.map((type) => (
                <SelectItem key={type.value} value={type.value}>
                  <div className="flex items-center gap-2">
                    <type.icon className="h-4 w-4" />
                    {t(type.labelKey, type.labelDefault)}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="maxParticipants">{t('business.challenges.maxParticipants', 'Max Participants')}</Label>
          <Input
            id="maxParticipants"
            type="number"
            value={formData.maxParticipants}
            onChange={(e) => setFormData({ ...formData, maxParticipants: e.target.value })}
            placeholder={t('business.challenges.unlimitedPlaceholder', 'Leave empty for unlimited')}
          />
        </div>

        <div>
          <Label htmlFor="startDate">{t('business.challenges.startDate', 'Start Date')} *</Label>
          <Input
            id="startDate"
            type="date"
            value={formData.startDate}
            onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
          />
        </div>

        <div>
          <Label htmlFor="endDate">{t('business.challenges.endDate', 'End Date')} *</Label>
          <Input
            id="endDate"
            type="date"
            value={formData.endDate}
            onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
          />
        </div>

        <div className="col-span-2">
          <Label htmlFor="prizeDescription">{t('business.challenges.prizeDescription', 'Prize Description')}</Label>
          <Input
            id="prizeDescription"
            value={formData.prizeDescription}
            onChange={(e) => setFormData({ ...formData, prizeDescription: e.target.value })}
            placeholder={t('business.challenges.prizeDescriptionPlaceholder', 'e.g., $50 Gift Card + Free Meal')}
          />
        </div>

        <div>
          <Label htmlFor="prizeType">Prize Fulfillment Type</Label>
          <Select
            value={formData.prizeType}
            onValueChange={(value) => setFormData({ ...formData, prizeType: value })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select prize type (optional)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="INWALLET_CREDIT">InWallet Credit</SelectItem>
              <SelectItem value="PROMO_CODE">Promo Code</SelectItem>
              <SelectItem value="PHYSICAL_PRIZE">Physical Prize</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {formData.prizeType === 'INWALLET_CREDIT' && (
          <div>
            <Label htmlFor="prizeAmount">Credit Amount ($)</Label>
            <Input
              id="prizeAmount"
              type="number"
              step="0.01"
              value={formData.prizeAmount}
              onChange={(e) => setFormData({ ...formData, prizeAmount: e.target.value })}
              placeholder="e.g., 25.00"
            />
            <p className="text-xs text-muted-foreground mt-1">Amount credited to user's wallet on completion</p>
          </div>
        )}

        {formData.prizeType === 'PROMO_CODE' && (
          <div>
            <Label htmlFor="prizeAmount">Discount Value ($)</Label>
            <Input
              id="prizeAmount"
              type="number"
              step="0.01"
              value={formData.prizeAmount}
              onChange={(e) => setFormData({ ...formData, prizeAmount: e.target.value })}
              placeholder="e.g., 15.00"
            />
            <p className="text-xs text-muted-foreground mt-1">A unique single-use promo code will be generated for each winner</p>
          </div>
        )}

        {formData.prizeType === 'PHYSICAL_PRIZE' && (
          <div>
            <p className="text-xs text-muted-foreground mt-1">Winners will receive a QR code to show at your business for prize verification</p>
          </div>
        )}

        <div>
          <Label htmlFor="prizeValue">{t('business.challenges.prizeValue', 'Prize Value ($)')}</Label>
          <Input
            id="prizeValue"
            type="number"
            step="0.01"
            value={formData.prizeValue}
            onChange={(e) => setFormData({ ...formData, prizeValue: e.target.value })}
            placeholder="0.00"
          />
        </div>

        <div className="flex items-center gap-3 pt-6">
          <Switch
            id="isSponsored"
            checked={formData.isSponsored}
            onCheckedChange={(checked) => setFormData({ ...formData, isSponsored: checked })}
          />
          <Label htmlFor="isSponsored">{t('business.challenges.sponsoredChallenge', 'Sponsored Challenge')}</Label>
        </div>

        <div className="col-span-2">
          <Label htmlFor="rules">{t('business.challenges.rulesRequirements', 'Rules & Requirements')}</Label>
          <Textarea
            id="rules"
            value={formData.rules}
            onChange={(e) => setFormData({ ...formData, rules: e.target.value })}
            placeholder={t('business.challenges.rulesPlaceholder', 'List the rules and requirements for this challenge...')}
            rows={3}
          />
        </div>
      </div>

      {/* Challenge Steps Section */}
      <div className="border rounded-lg p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-primary" />
            <span className="font-medium">{t('business.challenges.challengeSteps', 'Challenge Steps (Max 8)')}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addStep}
            disabled={formData.steps.length >= 8}
          >
            <Plus className="h-4 w-4 mr-1" />
            {t('business.challenges.addStep', 'Add Step')}
          </Button>
        </div>

        <p className="text-sm text-muted-foreground">
          {t('business.challenges.addStepsDescription', 'Add steps that participants need to complete. Each step will automatically generate a unique QR code.')}
        </p>

        {formData.steps.length === 0 ? (
          <div className="text-center py-6 bg-muted/30 rounded-lg border border-dashed">
            <QrCode className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
            <p className="text-sm text-muted-foreground">{t('business.challenges.noStepsYet', 'No steps added yet')}</p>
            <p className="text-xs text-muted-foreground">{t('business.challenges.clickAddStep', 'Click "Add Step" to create challenge steps with QR codes')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {formData.steps.map((step) => (
              <div key={step.stepNumber} className="flex gap-3 items-start p-3 bg-muted/30 rounded-lg border">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <span className="text-sm font-medium text-primary">{step.stepNumber}</span>
                </div>

                <div className="flex-1 min-w-0">
                  <Textarea
                    value={step.description}
                    onChange={(e) => updateStep(step.stepNumber, e.target.value)}
                    placeholder={`${t('business.challenges.stepDescriptionPlaceholder', 'Describe what participants need to do for step')} ${step.stepNumber}...`}
                    rows={2}
                    className="text-sm"
                  />
                </div>

                {/* QR Code Thumbnail - only show when step has description AND editing existing challenge */}
                {step.description.trim() && challengeId ? (
                  <div id={`step-qr-${step.stepNumber}`} className="flex-shrink-0 flex flex-col items-center gap-1">
                    <SecureQRCode
                      qrType="CHALLENGE_STEP"
                      referenceId={challengeId * 10 + step.stepNumber}
                      businessId={businessId}
                      singleUse={false}
                      size={48}
                      showDownload={false}
                      className="border rounded"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-xs"
                      onClick={() => downloadQRCode(step.stepNumber)}
                    >
                      <Download className="h-3 w-3" />
                    </Button>
                  </div>
                ) : step.description.trim() ? (
                  <div className="flex-shrink-0 w-12 h-12 rounded border bg-muted/50 flex items-center justify-center" title={t('business.challenges.qrAfterSaving', 'QR code will be generated after saving')}>
                    <QrCode className="h-5 w-5 text-muted-foreground/50" />
                  </div>
                ) : null}

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="flex-shrink-0 text-destructive hover:bg-destructive/10"
                  onClick={() => removeStep(step.stepNumber)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <DialogFooter>
        <Button onClick={onSubmit} disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {submitLabel}
        </Button>
      </DialogFooter>
    </div>
  );
}

interface ChallengePosterDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  challenge: CommunityChallenge;
  businessName: string;
}

function ChallengePosterDialog({ open, onOpenChange, challenge, businessName }: ChallengePosterDialogProps) {
  const { toast } = useToast();
  const { t } = useLanguage();

  const buildDefaultPromoText = (c: CommunityChallenge) => {
    let text = c.description;
    if (c.prizeDescription) text += ` | Prize: ${c.prizeDescription}`;
    if (c.prizeValue) text += ` (valued at $${c.prizeValue})`;
    const start = c.startDate ? format(new Date(c.startDate), "MMM d") : "";
    const end = c.endDate ? format(new Date(c.endDate), "MMM d, yyyy") : "";
    if (start && end) text += ` | ${start} – ${end}`;
    return text;
  };

  const [posterTitle, setPosterTitle] = useState(challenge.title);
  const [promoText, setPromoText] = useState(buildDefaultPromoText(challenge));
  const [visualStyle, setVisualStyle] = useState("vibrant tropical island vibe");
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!posterTitle.trim() || !promoText.trim()) {
      toast({ title: "Please fill in the title and promo text", variant: "destructive" });
      return;
    }
    setIsGenerating(true);
    setErrorMsg(null);
    setGeneratedUrl(null);
    try {
      const res = await fetch("/api/ads/generate-poster", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          adType: "Community Challenge Poster",
          title: posterTitle,
          promoText,
          businessName,
          visualStyle,
          concept: `Community challenge with QR code steps. Challenge type: ${challenge.type.replace(/_/g, " ").toLowerCase()}.`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.message || "Failed to generate poster");
        return;
      }
      if (!data.imageUrl) {
        setErrorMsg("No image returned. AI service may not be configured.");
        return;
      }
      setGeneratedUrl(data.imageUrl);
      toast({
        title: "Challenge poster generated!",
        description: data.wasPaid ? "Deducted from your inWallet." : "Generated for free.",
      });
    } catch (e: any) {
      setErrorMsg(e.message || "Network error");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async () => {
    if (!generatedUrl) return;
    const filename = `challenge-poster-${challenge.id}.png`;
    if (generatedUrl.startsWith("data:")) {
      const link = document.createElement("a");
      link.href = generatedUrl;
      link.download = filename;
      link.click();
      return;
    }
    try {
      const res = await fetch(generatedUrl);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      window.open(generatedUrl, "_blank");
      toast({ title: "Tip: Right-click the image to save it" });
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) {
          setGeneratedUrl(null);
          setErrorMsg(null);
        }
      }}
    >
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-purple-500" />
            {t('business.challenges.generateChallengePoster', 'Generate Challenge Poster')}
          </DialogTitle>
          <DialogDescription>
            {t('business.challenges.aiPosterDescription', 'Use AI to create a promotional poster for this community challenge')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {!generatedUrl && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="posterTitle">{t('business.challenges.posterHeadline', 'Poster Headline')}</Label>
                <Input
                  id="posterTitle"
                  value={posterTitle}
                  onChange={(e) => setPosterTitle(e.target.value)}
                  placeholder="e.g., Island Explorer Challenge"
                />
              </div>
              <div>
                <Label htmlFor="posterPromo">{t('business.challenges.promoText', 'Promotional Text')}</Label>
                <Textarea
                  id="posterPromo"
                  value={promoText}
                  onChange={(e) => setPromoText(e.target.value)}
                  rows={3}
                  placeholder="Describe what participants win and how to enter..."
                />
              </div>
              <div>
                <Label htmlFor="visualStyle">{t('business.challenges.visualStyle', 'Visual Style')}</Label>
                <Input
                  id="visualStyle"
                  value={visualStyle}
                  onChange={(e) => setVisualStyle(e.target.value)}
                  placeholder="e.g., vibrant tropical island, modern minimalist..."
                />
              </div>

              {errorMsg && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
                  <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <Button
                onClick={handleGenerate}
                disabled={isGenerating}
                className="w-full gap-2 bg-purple-600 hover:bg-purple-700"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t('business.challenges.generatingPoster', 'Generating your challenge poster…')}
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    {t('business.challenges.generatePoster', 'Generate AI Poster')}
                  </>
                )}
              </Button>

              {isGenerating && (
                <p className="text-center text-sm text-muted-foreground">
                  {t('business.challenges.aiWorking', 'AI is designing your poster — this takes about 10–20 seconds...')}
                </p>
              )}
            </div>
          )}

          {generatedUrl && (
            <div className="space-y-4">
              <div className="rounded-lg overflow-hidden border shadow-sm">
                <img
                  src={generatedUrl}
                  alt={posterTitle}
                  className="w-full object-contain max-h-[400px]"
                />
              </div>
              <div className="flex gap-2">
                <Button onClick={handleDownload} className="flex-1 gap-2">
                  <Download className="h-4 w-4" />
                  {t('business.challenges.downloadPoster', 'Download Poster')}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setGeneratedUrl(null);
                    setErrorMsg(null);
                  }}
                  className="gap-2"
                >
                  <RefreshCw className="h-4 w-4" />
                  {t('business.challenges.regenerate', 'Regenerate')}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground text-center">
                {t('business.challenges.posterNote', 'Tip: Print this poster and display it at your location to promote the challenge!')}
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('common.close', 'Close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
