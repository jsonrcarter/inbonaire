import { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { QRScanner } from "@/components/qr-scanner";
import { 
  Target, 
  QrCode, 
  Camera, 
  Check, 
  Lock, 
  MapPin, 
  Calendar,
  Trophy,
  Users,
  Loader2,
  Download,
  Printer,
  X,
  Wallet,
  Tag,
  Package,
  Gift,
  Copy,
  ExternalLink,
} from "lucide-react";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";
import QRCode from "qrcode";

interface ChallengeStep {
  id: number;
  stepNumber: number;
  title: string;
  description?: string;
  qrCode: string;
  location?: string;
  isCompleted?: boolean;
}

interface Challenge {
  id: number;
  businessId: number;
  businessName?: string;
  businessLogoUrl?: string | null;
  title: string;
  description: string;
  imageUrl?: string;
  startDate: string;
  endDate: string;
  status: string;
  prizeDescription?: string;
  prizeValue?: string;
  prizeType?: string;
  prizeAmount?: string;
  currentParticipants: number;
  maxParticipants?: number;
  steps: ChallengeStep[];
  userProgress?: {
    completedSteps: number[];
    joinedAt?: string;
    completedAt?: string;
  };
}

interface PrizeClaim {
  id: number;
  prizeType: string;
  status: string;
  prizeAmount: string | null;
  promoCode: string | null;
  claimQrCode: string | null;
  claimedAt: string | null;
}

interface CommunityChallengeProps {
  challenge: Challenge;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CommunityChallenge({ challenge, open, onOpenChange }: CommunityChallengeProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [showScanner, setShowScanner] = useState(false);
  const [scanningStepId, setScanningStepId] = useState<number | null>(null);
  const [showQrCode, setShowQrCode] = useState(false);
  const [selectedStep, setSelectedStep] = useState<ChallengeStep | null>(null);
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("");
  const [claimQrUrl, setClaimQrUrl] = useState<string>("");

  const completedSteps = challenge.userProgress?.completedSteps || [];
  const totalSteps = challenge.steps.length;
  const progressPercent = totalSteps > 0 ? (completedSteps.length / totalSteps) * 100 : 0;
  const isCompleted = completedSteps.length === totalSteps && totalSteps > 0;

  const { data: prizeClaim } = useQuery<PrizeClaim | null>({
    queryKey: ['/api/challenges', challenge.id, 'prize-claim'],
    queryFn: async () => {
      const res = await fetch(`/api/challenges/${challenge.id}/prize-claim`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: isCompleted && !!user,
  });

  const joinChallengeMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/challenges/${challenge.id}/join`);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Joined Challenge!",
        description: "Start completing steps to earn the prize.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/challenges"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to join challenge",
        variant: "destructive",
      });
    },
  });

  const completeStepMutation = useMutation({
    mutationFn: async ({ stepId, scannedData }: { stepId: number; scannedData: string }) => {
      const response = await apiRequest("POST", `/api/challenges/${challenge.id}/steps/${stepId}/complete`, {
        scannedQrData: scannedData
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: data.challengeCompleted ? "Challenge Completed!" : "Step Completed!",
        description: data.message || "Great progress! Keep going!",
      });
      setShowScanner(false);
      setScanningStepId(null);
      queryClient.invalidateQueries({ queryKey: ["/api/challenges"] });
      if (data.challengeCompleted) {
        queryClient.invalidateQueries({ queryKey: ['/api/challenges', challenge.id, 'prize-claim'] });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Verification Failed",
        description: error.message || "Invalid QR code. Please try again.",
        variant: "destructive",
      });
    },
  });

  const generateQrCodeImage = async (data: string) => {
    try {
      const url = await QRCode.toDataURL(data, {
        width: 400,
        margin: 2,
        color: {
          dark: "#000000",
          light: "#FFFFFF"
        }
      });
      setQrCodeUrl(url);
    } catch (error) {
      console.error("Failed to generate QR code:", error);
    }
  };

  const handleShowQrCode = (step: ChallengeStep) => {
    setSelectedStep(step);
    generateQrCodeImage(step.qrCode);
    setShowQrCode(true);
  };

  const handleDownloadQr = () => {
    if (!qrCodeUrl || !selectedStep) return;
    const link = document.createElement('a');
    link.download = `challenge-step-${selectedStep.stepNumber}-qr.png`;
    link.href = qrCodeUrl;
    link.click();
  };

  const handlePrintQr = () => {
    if (!qrCodeUrl) return;
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head><title>QR Code - Step ${selectedStep?.stepNumber}</title></head>
          <body style="display:flex;justify-content:center;align-items:center;height:100vh;margin:0;">
            <div style="text-align:center;">
              <h2>${selectedStep?.title}</h2>
              <img src="${qrCodeUrl}" style="width:300px;height:300px;" />
              <p>Scan this QR code to complete the step</p>
            </div>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
  };

  const startScanner = (stepId: number) => {
    setScanningStepId(stepId);
    setShowScanner(true);
  };

  const stopScanner = () => {
    setShowScanner(false);
    setScanningStepId(null);
  };

  const handleChallengeScan = useCallback((result: any) => {
    if (scanningStepId && result?.valid !== false) {
      const scannedData = result?.rawData || '';
      if (scannedData) {
        completeStepMutation.mutate({ stepId: scanningStepId, scannedData });
        stopScanner();
      }
    }
  }, [scanningStepId, completeStepMutation]);


  const isParticipating = !!challenge.userProgress;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-orange-500" />
              {challenge.title}
            </DialogTitle>
            <DialogDescription>
              {challenge.description}
            </DialogDescription>
          </DialogHeader>

          {challenge.businessName && (
            <button
              className="flex items-center gap-2 px-1 w-full text-left hover:bg-muted/50 rounded-md py-1 transition-colors group"
              onClick={() => {
                onOpenChange(false);
                navigate(`/business/${challenge.businessId}`);
              }}
              data-testid="button-view-host"
            >
              {challenge.businessLogoUrl ? (
                <img
                  src={challenge.businessLogoUrl}
                  alt={challenge.businessName}
                  className="h-8 w-8 rounded-full object-cover border border-border flex-shrink-0"
                />
              ) : (
                <div className="h-8 w-8 rounded-full bg-orange-100 dark:bg-orange-900 border border-border flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-semibold text-orange-600 dark:text-orange-300 uppercase">
                    {challenge.businessName.charAt(0)}
                  </span>
                </div>
              )}
              <span className="text-sm text-muted-foreground flex-1">
                Hosted by <span className="font-medium text-foreground group-hover:text-primary transition-colors">{challenge.businessName}</span>
              </span>
              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0" />
            </button>
          )}

          <ScrollArea className="flex-1 pr-4">
            <div className="space-y-4">
              {challenge.imageUrl && (
                <div className="aspect-video rounded-lg overflow-hidden">
                  <img 
                    src={challenge.imageUrl} 
                    alt={challenge.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary" className="flex items-center gap-1">
                  <Users className="h-3 w-3" />
                  {challenge.currentParticipants} participants
                </Badge>
                <Badge variant="secondary" className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {new Date(challenge.endDate).toLocaleDateString()}
                </Badge>
                {challenge.prizeDescription && (
                  <Badge className="bg-yellow-500 flex items-center gap-1">
                    <Trophy className="h-3 w-3" />
                    Prize: {challenge.prizeDescription}
                  </Badge>
                )}
              </div>

              {isParticipating && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>Your Progress</span>
                    <span className="font-medium">{completedSteps.length}/{totalSteps} steps</span>
                  </div>
                  <Progress value={progressPercent} className="h-2" />
                </div>
              )}

              <Separator />

              <div className="space-y-3">
                <h4 className="font-medium flex items-center gap-2">
                  <QrCode className="h-4 w-4" />
                  Challenge Steps ({totalSteps})
                </h4>

                {challenge.steps.map((step, index) => {
                  const isStepCompleted = completedSteps.includes(step.id);
                  const isNextStep = isParticipating && !isStepCompleted && 
                    (index === 0 || completedSteps.includes(challenge.steps[index - 1]?.id));
                  const isLocked = !isParticipating || (!isStepCompleted && !isNextStep);

                  return (
                    <Card 
                      key={step.id}
                      className={cn(
                        "transition-all",
                        isStepCompleted && "border-green-500 bg-green-50 dark:bg-green-950",
                        isNextStep && "border-orange-500 bg-orange-50 dark:bg-orange-950",
                        isLocked && "opacity-60"
                      )}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <div className={cn(
                              "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold",
                              isStepCompleted && "bg-green-500 text-white",
                              isNextStep && "bg-orange-500 text-white",
                              isLocked && "bg-muted text-muted-foreground"
                            )}>
                              {isStepCompleted ? <Check className="h-4 w-4" /> : step.stepNumber}
                            </div>
                            <div>
                              <h5 className="font-medium">{step.title}</h5>
                              {step.description && (
                                <p className="text-sm text-muted-foreground">{step.description}</p>
                              )}
                              {step.location && (
                                <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                                  <MapPin className="h-3 w-3" />
                                  {step.location}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex-shrink-0">
                            {isStepCompleted ? (
                              <Badge className="bg-green-500">Completed</Badge>
                            ) : isNextStep ? (
                              <Button
                                size="sm"
                                onClick={() => startScanner(step.id)}
                                className="bg-orange-500 hover:bg-orange-600"
                              >
                                <Camera className="h-4 w-4 mr-1" />
                                Scan QR
                              </Button>
                            ) : (
                              <Badge variant="outline" className="text-muted-foreground">
                                <Lock className="h-3 w-3 mr-1" />
                                Locked
                              </Badge>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              {!isParticipating && user && (
                <Button
                  className="w-full"
                  onClick={() => joinChallengeMutation.mutate()}
                  disabled={joinChallengeMutation.isPending}
                >
                  {joinChallengeMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Target className="h-4 w-4 mr-2" />
                  )}
                  Join Challenge
                </Button>
              )}

              {isCompleted && (
                <div className="p-4 bg-green-100 dark:bg-green-900 rounded-lg text-center space-y-3">
                  <Trophy className="h-8 w-8 mx-auto mb-2 text-yellow-500" />
                  <h4 className="font-bold text-green-800 dark:text-green-200">Challenge Completed!</h4>
                  <p className="text-sm text-green-700 dark:text-green-300">
                    Congratulations! You've completed all steps.
                  </p>

                  {prizeClaim && prizeClaim.prizeType === 'INWALLET_CREDIT' && (
                    <div className="mt-3 p-3 bg-white dark:bg-gray-800 rounded-lg">
                      <div className="flex items-center justify-center gap-2 mb-1">
                        <Wallet className="h-5 w-5 text-green-600" />
                        <span className="font-semibold text-green-700 dark:text-green-300">Wallet Credit Awarded!</span>
                      </div>
                      <p className="text-lg font-bold text-green-600">${prizeClaim.prizeAmount}</p>
                      <p className="text-xs text-muted-foreground">Added to your InWallet balance</p>
                    </div>
                  )}

                  {prizeClaim && prizeClaim.prizeType === 'PROMO_CODE' && prizeClaim.promoCode && (
                    <div className="mt-3 p-3 bg-white dark:bg-gray-800 rounded-lg">
                      <div className="flex items-center justify-center gap-2 mb-1">
                        <Tag className="h-5 w-5 text-blue-600" />
                        <span className="font-semibold text-blue-700 dark:text-blue-300">Your Promo Code</span>
                      </div>
                      <div className="flex items-center justify-center gap-2 mt-2">
                        <code className="text-lg font-mono font-bold bg-muted px-3 py-1 rounded">{prizeClaim.promoCode}</code>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            navigator.clipboard.writeText(prizeClaim.promoCode!);
                            toast({ title: "Copied!", description: "Promo code copied to clipboard" });
                          }}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                      {prizeClaim.prizeAmount && (
                        <p className="text-xs text-muted-foreground mt-1">${prizeClaim.prizeAmount} discount - single use</p>
                      )}
                    </div>
                  )}

                  {prizeClaim && prizeClaim.prizeType === 'PHYSICAL_PRIZE' && prizeClaim.claimQrCode && (
                    <PhysicalPrizeQR claimQrCode={prizeClaim.claimQrCode} status={prizeClaim.status} />
                  )}
                </div>
              )}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      <Dialog open={showScanner} onOpenChange={(open) => !open && stopScanner()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5" />
              Scan QR Code
            </DialogTitle>
            <DialogDescription>
              Point your camera at the QR code to complete the step
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <QRScanner
              onScanSuccess={handleChallengeScan}
              onScanError={(error) => toast({ title: "Scan Error", description: error, variant: "destructive" })}
              onClose={stopScanner}
              autoValidate={false}
              showFeedback={true}
            />

            <Button variant="outline" className="w-full" onClick={stopScanner}>
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showQrCode} onOpenChange={setShowQrCode}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Step {selectedStep?.stepNumber} QR Code</DialogTitle>
            <DialogDescription>{selectedStep?.title}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex justify-center p-4 bg-white rounded-lg">
              {qrCodeUrl ? (
                <img src={qrCodeUrl} alt="QR Code" className="w-64 h-64" />
              ) : (
                <div className="w-64 h-64 flex items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={handleDownloadQr}>
                <Download className="h-4 w-4 mr-2" />
                Download
              </Button>
              <Button variant="outline" className="flex-1" onClick={handlePrintQr}>
                <Printer className="h-4 w-4 mr-2" />
                Print
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

interface BusinessChallengeQRProps {
  step: ChallengeStep;
  challengeTitle: string;
}

export function BusinessChallengeQR({ step, challengeTitle }: BusinessChallengeQRProps) {
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("");

  useEffect(() => {
    const generateQR = async () => {
      try {
        const url = await QRCode.toDataURL(step.qrCode, {
          width: 400,
          margin: 2,
          color: { dark: "#000000", light: "#FFFFFF" }
        });
        setQrCodeUrl(url);
      } catch (error) {
        console.error("Failed to generate QR code:", error);
      }
    };
    generateQR();
  }, [step.qrCode]);

  const handleDownload = () => {
    if (!qrCodeUrl) return;
    const link = document.createElement('a');
    link.download = `${challengeTitle}-step-${step.stepNumber}-qr.png`;
    link.href = qrCodeUrl;
    link.click();
  };

  const handlePrint = () => {
    if (!qrCodeUrl) return;
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head><title>QR Code - Step ${step.stepNumber}</title></head>
          <body style="display:flex;justify-content:center;align-items:center;height:100vh;margin:0;">
            <div style="text-align:center;">
              <h2>${challengeTitle}</h2>
              <h3>Step ${step.stepNumber}: ${step.title}</h3>
              <img src="${qrCodeUrl}" style="width:300px;height:300px;" />
              <p>Scan to complete this step</p>
            </div>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
  };

  return (
    <Card className="p-4">
      <div className="flex items-start gap-4">
        <div className="flex-shrink-0">
          {qrCodeUrl ? (
            <img src={qrCodeUrl} alt={`Step ${step.stepNumber} QR`} className="w-32 h-32" />
          ) : (
            <div className="w-32 h-32 bg-muted flex items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="secondary">Step {step.stepNumber}</Badge>
          </div>
          <h4 className="font-medium">{step.title}</h4>
          {step.description && (
            <p className="text-sm text-muted-foreground mt-1">{step.description}</p>
          )}
          {step.location && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground mt-2">
              <MapPin className="h-3 w-3" />
              {step.location}
            </div>
          )}
          <div className="flex gap-2 mt-3">
            <Button size="sm" variant="outline" onClick={handleDownload}>
              <Download className="h-3 w-3 mr-1" />
              Download
            </Button>
            <Button size="sm" variant="outline" onClick={handlePrint}>
              <Printer className="h-3 w-3 mr-1" />
              Print
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

function PhysicalPrizeQR({ claimQrCode, status }: { claimQrCode: string; status: string }) {
  const [qrUrl, setQrUrl] = useState<string>("");

  useEffect(() => {
    const generate = async () => {
      try {
        const url = await QRCode.toDataURL(claimQrCode, {
          width: 300,
          margin: 2,
          color: { dark: "#000000", light: "#FFFFFF" }
        });
        setQrUrl(url);
      } catch {}
    };
    generate();
  }, [claimQrCode]);

  if (status === 'CLAIMED' || status === 'REDEEMED') {
    return (
      <div className="mt-3 p-3 bg-white dark:bg-gray-800 rounded-lg">
        <div className="flex items-center justify-center gap-2 mb-1">
          <Check className="h-5 w-5 text-green-600" />
          <span className="font-semibold text-green-700 dark:text-green-300">Prize Claimed!</span>
        </div>
        <p className="text-xs text-muted-foreground">Your physical prize has been verified and claimed.</p>
      </div>
    );
  }

  return (
    <div className="mt-3 p-3 bg-white dark:bg-gray-800 rounded-lg">
      <div className="flex items-center justify-center gap-2 mb-1">
        <Package className="h-5 w-5 text-orange-600" />
        <span className="font-semibold text-orange-700 dark:text-orange-300">Claim Your Prize</span>
      </div>
      <p className="text-xs text-muted-foreground mb-2">Show this QR code to the business to claim your prize</p>
      <div className="flex justify-center">
        {qrUrl ? (
          <img src={qrUrl} alt="Claim QR Code" className="w-48 h-48 rounded" />
        ) : (
          <div className="w-48 h-48 flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        )}
      </div>
    </div>
  );
}
