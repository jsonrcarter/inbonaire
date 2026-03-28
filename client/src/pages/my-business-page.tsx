import { useState } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { useLanguage } from "@/hooks/use-language";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { PasswordInput } from "@/components/ui/password-input";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import { FinancialExportSection } from "@/components/business/financial-export-section";
import { SubscriptionManagementTab } from "@/components/business/subscription-management-tab";
import { PayoutAccountCard } from "@/components/business/payout-account-card";
import { LanguageSelector } from "@/components/language-selector";
import { BusinessAnalyticsTab, VacationModeControl } from "@/pages/business-dashboard-page";
import InWallet from "@/components/inwallet";
import {
  AboutEditor,
  ContactInfoEditor,
  BusinessHoursEditor,
  GalleryEditor,
  HeroImageEditor,
  KeyFeaturesEditor,
  CategoryEditor,
} from "@/components/profile-editors";
import { queryClient } from "@/lib/queryClient";
import {
  Lock, Settings, Wallet, BarChart3, ShoppingCart, Download,
  Building2, Calendar, DollarSign, Globe, CreditCard, LogOut, Loader2,
  Pencil, Image, Clock, Phone, FileText, Star, Tag
} from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Link } from "wouter";

export default function MyBusinessPage() {
  const { user, logoutMutation } = useAuth();
  const { business, businessAccount, currentCategoryValue, isLoading } = useBusinessAccount();
  const { t } = useLanguage();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const params = new URLSearchParams(window.location.search);
  const initialTab = params.get("tab") || "settings";

  const [activeTab, setActiveTab] = useState(initialTab);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");

  const [isAboutEditorOpen, setIsAboutEditorOpen] = useState(false);
  const [isContactEditorOpen, setIsContactEditorOpen] = useState(false);
  const [isHoursEditorOpen, setIsHoursEditorOpen] = useState(false);
  const [isGalleryEditorOpen, setIsGalleryEditorOpen] = useState(false);
  const [isHeroEditorOpen, setIsHeroEditorOpen] = useState(false);
  const [isFeaturesEditorOpen, setIsFeaturesEditorOpen] = useState(false);
  const [isCategoryEditorOpen, setIsCategoryEditorOpen] = useState(false);
  const [isResetPinDialogOpen, setIsResetPinDialogOpen] = useState(false);
  const [resetPinStep, setResetPinStep] = useState<'send' | 'verify' | 'new'>('send');
  const [resetPinCode, setResetPinCode] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmNewPin, setConfirmNewPin] = useState("");
  const [isResetingPin, setIsResetingPin] = useState(false);

  const verifyPasswordMutation = useMutation({
    mutationFn: async (password: string) => {
      return apiRequest("POST", "/api/verify-password", { password });
    },
    onSuccess: () => {
      setIsUnlocked(true);
      setIsPasswordDialogOpen(false);
      setPasswordInput("");
      toast({ title: t("business.dashboard.settingsUnlocked", "Settings unlocked") });
    },
    onError: () => {
      toast({ title: t("business.dashboard.incorrectPassword", "Incorrect password"), variant: "destructive" });
    },
  });

  const handleSendResetCode = async () => {
    setIsResetingPin(true);
    try {
      await apiRequest("POST", "/api/business/reset-pin/send");
      setResetPinStep('verify');
      toast({ title: t('business.dashboard.codeSent', 'Verification code sent to your email') });
    } catch {
      toast({ title: t('common.error', 'Error'), description: t('business.dashboard.failedSendCode', 'Failed to send code'), variant: 'destructive' });
    } finally {
      setIsResetingPin(false);
    }
  };

  const handleVerifyResetCode = async () => {
    setIsResetingPin(true);
    try {
      await apiRequest("POST", "/api/business/reset-pin/verify", { code: resetPinCode });
      setResetPinStep('new');
      toast({ title: t('business.dashboard.codeVerified', 'Code verified') });
    } catch {
      toast({ title: t('common.error', 'Error'), description: t('business.dashboard.invalidCode', 'Invalid code'), variant: 'destructive' });
    } finally {
      setIsResetingPin(false);
    }
  };

  const handleSaveNewPin = async () => {
    if (newPin !== confirmNewPin) {
      toast({ title: t('business.dashboard.pinMismatch', 'PINs do not match'), variant: 'destructive' });
      return;
    }
    setIsResetingPin(true);
    try {
      await apiRequest("POST", "/api/business/reset-pin/save", { pin: newPin, code: resetPinCode });
      setIsResetPinDialogOpen(false);
      setResetPinStep('send');
      setResetPinCode("");
      setNewPin("");
      setConfirmNewPin("");
      toast({ title: t('business.dashboard.pinSaved', 'New PIN saved successfully') });
    } catch {
      toast({ title: t('common.error', 'Error'), variant: 'destructive' });
    } finally {
      setIsResetingPin(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen">
        <AppHeader />
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (!business) {
    return (
      <div className="min-h-screen">
        <AppHeader />
        <div className="text-center py-20 text-muted-foreground">
          <Building2 className="h-12 w-12 mx-auto mb-4 opacity-30" />
          <p>No business found</p>
        </div>
      </div>
    );
  }

  if (!isUnlocked) {
    return (
      <div className="min-h-screen">
        <AppHeader />
        <div className="container max-w-2xl mx-auto px-4 py-8">
          <Card>
            <CardContent className="py-12 text-center">
              <Lock className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">{t("business.dashboard.passwordRequired", "Password Required")}</h3>
              <p className="text-muted-foreground mb-4">Please verify your password to access My Business settings</p>
              <div className="flex flex-col items-center gap-2">
                <Button onClick={() => setIsPasswordDialogOpen(true)}>
                  Unlock Settings
                </Button>
                <Button variant="link" size="sm" onClick={() => setIsResetPinDialogOpen(true)}>
                  Forgot Business PIN?
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <Dialog open={isPasswordDialogOpen} onOpenChange={setIsPasswordDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Password Required</DialogTitle>
              <DialogDescription>
                Please enter your password to access My Business settings
              </DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <PasswordInput
                  id="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter your password"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && passwordInput) {
                      verifyPasswordMutation.mutate(passwordInput);
                    }
                  }}
                />
              </div>
              <div className="mt-2 text-right">
                <Button variant="link" size="sm" className="px-0" onClick={() => {
                  setIsPasswordDialogOpen(false);
                  setIsResetPinDialogOpen(true);
                }}>
                  Forgot Business PIN?
                </Button>
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => {
                  setIsPasswordDialogOpen(false);
                  setPasswordInput("");
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={() => verifyPasswordMutation.mutate(passwordInput)}
                disabled={!passwordInput || verifyPasswordMutation.isPending}
              >
                {verifyPasswordMutation.isPending ? "Verifying..." : "Verify"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={isResetPinDialogOpen} onOpenChange={setIsResetPinDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('business.dashboard.resetPin', 'Reset Business PIN')}</DialogTitle>
            </DialogHeader>
            <div className="py-4 space-y-4">
              {resetPinStep === 'send' && (
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    {t('business.dashboard.resetPinIntro', 'We will send a verification code to your registered email to reset your business PIN.')}
                  </p>
                  <Button onClick={handleSendResetCode} className="w-full" disabled={isResetingPin}>
                    {isResetingPin ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                    {t('business.dashboard.sendCode', 'Send Verification Code')}
                  </Button>
                </div>
              )}
              {resetPinStep === 'verify' && (
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    {t('business.dashboard.enterCode', 'Enter the 6-digit code sent to your email.')}
                  </p>
                  <Input
                    value={resetPinCode}
                    onChange={(e) => setResetPinCode(e.target.value)}
                    placeholder="000000"
                    className="text-center text-2xl tracking-[1em]"
                    maxLength={6}
                  />
                  <Button onClick={handleVerifyResetCode} className="w-full" disabled={isResetingPin || resetPinCode.length !== 6}>
                    {isResetingPin ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                    {t('common.verify', 'Verify Code')}
                  </Button>
                  <Button variant="ghost" className="w-full text-xs" onClick={() => setResetPinStep('send')} disabled={isResetingPin}>
                    {t('auth.resendCode', 'Resend Code')}
                  </Button>
                </div>
              )}
              {resetPinStep === 'new' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>{t('business.dashboard.newPin', 'New 4-Digit PIN')}</Label>
                    <Input
                      type="password"
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="****"
                      className="text-center text-2xl"
                      maxLength={4}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t('business.dashboard.confirmPin', 'Confirm New PIN')}</Label>
                    <Input
                      type="password"
                      value={confirmNewPin}
                      onChange={(e) => setConfirmNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="****"
                      className="text-center text-2xl"
                      maxLength={4}
                    />
                  </div>
                  <Button onClick={handleSaveNewPin} className="w-full" disabled={isResetingPin || newPin.length < 4 || newPin !== confirmNewPin}>
                    {isResetingPin ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                    {t('common.save', 'Save PIN')}
                  </Button>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-24">
      <AppHeader />
      <div className="container max-w-4xl mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">{t("business.dashboard.tabs.myBusiness", "My Business")}</h1>
          <p className="text-muted-foreground">{business.name}</p>
        </div>

        <Tabs value={activeTab} onValueChange={(val) => {
          setActiveTab(val);
          window.history.replaceState(null, '', `/my-business?tab=${val}`);
        }}>
          <TabsList className="w-full flex overflow-x-auto mb-6">
            <TabsTrigger value="settings" className="flex items-center gap-2 flex-1">
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">{t("business.dashboard.tabs.settings", "Settings")}</span>
            </TabsTrigger>
            <TabsTrigger value="inwallet" className="flex items-center gap-2 flex-1">
              <Wallet className="h-4 w-4" />
              <span className="hidden sm:inline">inWallet</span>
            </TabsTrigger>
            <TabsTrigger value="analytics" className="flex items-center gap-2 flex-1">
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">{t("business.dashboard.tabs.analytics", "Analytics")}</span>
            </TabsTrigger>
            <TabsTrigger value="purchases" className="flex items-center gap-2 flex-1">
              <ShoppingCart className="h-4 w-4" />
              <span className="hidden sm:inline">{t("business.dashboard.tabs.myPurchases", "My Purchases")}</span>
            </TabsTrigger>
            <TabsTrigger value="export" className="flex items-center gap-2 flex-1">
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">{t("business.dashboard.tabs.export", "Export")}</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="settings" className="space-y-6">
            <SectionErrorBoundary sectionName="Settings">
              <Tabs defaultValue="general">
                <TabsList className="mb-6">
                  <TabsTrigger value="general" className="flex items-center gap-2">
                    <Settings className="h-4 w-4" />
                    General
                  </TabsTrigger>
                  <TabsTrigger value="subscription" className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4" />
                    Subscription & Plan
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="general">
                  <div className="space-y-6">
                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <Calendar className="h-5 w-5" />
                          {t('business.dashboard.vacationMode', 'Vacation Mode')}
                        </CardTitle>
                        <CardDescription>
                          {t('business.dashboard.vacationDescription', "Temporarily mark your business as closed. Customers will see that you're on vacation.")}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <VacationModeControl businessId={businessAccount?.id} />
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <Building2 className="h-5 w-5" />
                          {t('business.dashboard.businessInformation', 'Business Information')}
                        </CardTitle>
                        <CardDescription>
                          {t('business.dashboard.businessDetailsDesc', 'Your business details and account information')}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4">
                          <div>
                            <Label className="text-sm font-medium text-muted-foreground">{t('business.dashboard.businessName', 'Business Name')}</Label>
                            <p className="text-base font-medium">{business?.name || 'N/A'}</p>
                          </div>
                          <Separator />
                          <div>
                            <Label className="text-sm font-medium text-muted-foreground">{t('business.dashboard.businessType', 'Business Type')}</Label>
                            <p className="text-base font-medium">{business?.businessType || 'N/A'}</p>
                          </div>
                          <Separator />
                          <div>
                            <Label className="text-sm font-medium text-muted-foreground">{t('business.dashboard.createdDate', 'Created Date')}</Label>
                            <p className="text-base font-medium">
                              {business?.createdAt
                                ? new Date(business.createdAt).toLocaleDateString()
                                : 'N/A'
                              }
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <Pencil className="h-5 w-5" />
                          {t('business.dashboard.profileEditors', 'Profile & Branding')}
                        </CardTitle>
                        <CardDescription>
                          {t('business.dashboard.profileEditorsDesc', 'Edit your public business profile, images, hours, and more')}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Button variant="outline" className="justify-start" onClick={() => setIsAboutEditorOpen(true)}>
                            <FileText className="h-4 w-4 mr-2" />
                            {t('business.dashboard.editAbout', 'Edit About / Description')}
                          </Button>
                          <Button variant="outline" className="justify-start" onClick={() => setIsContactEditorOpen(true)}>
                            <Phone className="h-4 w-4 mr-2" />
                            {t('business.dashboard.editContact', 'Edit Contact Info')}
                          </Button>
                          <Button variant="outline" className="justify-start" onClick={() => setIsHoursEditorOpen(true)}>
                            <Clock className="h-4 w-4 mr-2" />
                            {t('business.dashboard.editHours', 'Edit Business Hours')}
                          </Button>
                          <Button variant="outline" className="justify-start" onClick={() => setIsGalleryEditorOpen(true)}>
                            <Image className="h-4 w-4 mr-2" />
                            {t('business.dashboard.editGallery', 'Edit Photo Gallery')}
                          </Button>
                          <Button variant="outline" className="justify-start" onClick={() => setIsHeroEditorOpen(true)}>
                            <Image className="h-4 w-4 mr-2" />
                            {t('business.dashboard.editHeroImage', 'Edit Hero / Profile Image')}
                          </Button>
                          <Button variant="outline" className="justify-start" onClick={() => setIsFeaturesEditorOpen(true)}>
                            <Star className="h-4 w-4 mr-2" />
                            {t('business.dashboard.editFeatures', 'Edit Key Features')}
                          </Button>
                          <Button variant="outline" className="justify-start" onClick={() => setIsCategoryEditorOpen(true)}>
                            <Tag className="h-4 w-4 mr-2" />
                            {t('business.dashboard.editCategory', 'Edit Category')}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <div className="flex items-center gap-2">
                          <Globe className="h-5 w-5 text-primary" />
                          <CardTitle>Language</CardTitle>
                        </div>
                        <CardDescription>Choose your preferred language</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <LanguageSelector variant="buttons" />
                      </CardContent>
                    </Card>

                    <PayoutAccountCard
                      businessId={business?.id || 0}
                      businessName={business?.name || ""}
                      payoutConnected={business?.payoutConnected || false}
                      maskedAccountNumber={businessAccount?.accountNumber}
                    />

                    <Card>
                      <CardHeader>
                        <div className="flex items-center gap-2">
                          <DollarSign className="h-5 w-5 text-primary" />
                          <CardTitle>Pricing & Fees</CardTitle>
                        </div>
                        <CardDescription>View platform fees, subscription costs, and advertising rates</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <Link href="/pricing">
                          <Button variant="outline" className="w-full justify-start">
                            <DollarSign className="h-4 w-4 mr-2" />
                            View Pricing Guide
                          </Button>
                        </Link>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <div className="flex items-center gap-2">
                          <Lock className="h-5 w-5 text-primary" />
                          <CardTitle>Security & Session</CardTitle>
                        </div>
                        <CardDescription>Manage your account security</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <Button variant="outline" className="w-full justify-start">
                          <Lock className="h-4 w-4 mr-2" />
                          Change Password
                        </Button>
                        <Button
                          variant="destructive"
                          className="w-full justify-start"
                          onClick={() => logoutMutation.mutate(undefined, {
                            onSuccess: () => window.location.href = "/"
                          })}
                          disabled={logoutMutation.isPending}
                        >
                          <LogOut className="h-4 w-4 mr-2" />
                          {logoutMutation.isPending ? "Signing out..." : t("auth.logout", "Log Out")}
                        </Button>
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>

                <TabsContent value="subscription">
                  <SubscriptionManagementTab businessId={businessAccount?.id} businessType={business?.businessType} />
                </TabsContent>
              </Tabs>
            </SectionErrorBoundary>
          </TabsContent>

          <TabsContent value="inwallet">
            <SectionErrorBoundary sectionName="inWallet">
              <InWallet />
            </SectionErrorBoundary>
          </TabsContent>

          <TabsContent value="analytics" className="space-y-6">
            <SectionErrorBoundary sectionName="Analytics">
              {business?.id ? (
                <BusinessAnalyticsTab businessId={business.id} />
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <BarChart3 className="h-12 w-12 mx-auto mb-2 opacity-20" />
                  <p>{t('business.dashboard.noBusinessData', 'No business data available')}</p>
                </div>
              )}
              <div className="mt-4">
                <Link href="/business-analytics">
                  <Button variant="outline" className="w-full">
                    <BarChart3 className="h-4 w-4 mr-2" />
                    {t('business.dashboard.viewDetailedAnalytics', 'View Detailed Analytics')}
                  </Button>
                </Link>
              </div>
            </SectionErrorBoundary>
          </TabsContent>

          <TabsContent value="purchases">
            <SectionErrorBoundary sectionName="My Purchases">
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <ShoppingCart className="h-5 w-5 text-primary" />
                    <CardTitle>{t("business.dashboard.tabs.myPurchases", "My Purchases")}</CardTitle>
                  </div>
                  <CardDescription>Track and manage your business-related purchases</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="text-center py-12 text-muted-foreground">
                    <ShoppingCart className="h-12 w-12 mx-auto mb-4 opacity-20" />
                    <p>You haven't made any business purchases yet.</p>
                  </div>
                </CardContent>
              </Card>
            </SectionErrorBoundary>
          </TabsContent>

          <TabsContent value="export" className="space-y-6">
            <SectionErrorBoundary sectionName="Financial Export">
              <FinancialExportSection
                businessId={business?.id || 0}
                businessName={business?.name || 'Business'}
                businessEmail={business?.email || user?.email}
              />
            </SectionErrorBoundary>
          </TabsContent>
        </Tabs>
      </div>

      <AboutEditor
        open={isAboutEditorOpen}
        onOpenChange={setIsAboutEditorOpen}
        businessId={business?.id || 0}
        currentDescription={business?.description || ""}
        currentCuisineCategories={business?.cuisineCategories || []}
        onSaved={() => queryClient.invalidateQueries({ queryKey: ["/api/business/account"] })}
      />
      <ContactInfoEditor
        open={isContactEditorOpen}
        onOpenChange={setIsContactEditorOpen}
        businessId={business?.id || 0}
        currentAddress={business?.address || ""}
        currentPhone={business?.phone || ""}
        currentEmail={business?.email || ""}
        currentWebsite={business?.website || ""}
        onSaved={() => queryClient.invalidateQueries({ queryKey: ["/api/business/account"] })}
      />
      <BusinessHoursEditor
        open={isHoursEditorOpen}
        onOpenChange={setIsHoursEditorOpen}
        businessId={business?.id || 0}
        currentHours={business?.hours}
        onSaved={() => queryClient.invalidateQueries({ queryKey: ["/api/business/account"] })}
      />
      <GalleryEditor
        open={isGalleryEditorOpen}
        onOpenChange={setIsGalleryEditorOpen}
        businessId={business?.id || 0}
        currentImages={business?.gallery || []}
        onSaved={() => queryClient.invalidateQueries({ queryKey: ["/api/business/account"] })}
      />
      <HeroImageEditor
        open={isHeroEditorOpen}
        onOpenChange={setIsHeroEditorOpen}
        businessId={business?.id || 0}
        currentHeroImage={business?.imageUrl || ""}
        currentProfileImage={business?.logoUrl || ""}
        onSaved={() => queryClient.invalidateQueries({ queryKey: ["/api/business/account"] })}
      />
      <KeyFeaturesEditor
        open={isFeaturesEditorOpen}
        onOpenChange={setIsFeaturesEditorOpen}
        businessId={business?.id || 0}
        currentFeatures={business?.keyFeatures || []}
        onSaved={() => queryClient.invalidateQueries({ queryKey: ["/api/business/account"] })}
      />
      <CategoryEditor
        open={isCategoryEditorOpen}
        onOpenChange={setIsCategoryEditorOpen}
        businessId={business?.id || 0}
        businessType={business?.businessType || "SERVICE"}
        currentCategory={currentCategoryValue || business?.mainCategory || ""}
        onSaved={() => queryClient.invalidateQueries({ queryKey: ["/api/user/business"] })}
      />
    </div>
  );
}
