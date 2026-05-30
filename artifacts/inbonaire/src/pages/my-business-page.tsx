import { useState, useCallback, useEffect } from "react";
import { useLocation } from "wouter";
import { AppHeader } from "@/components/app-header";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { useLanguage } from "@/hooks/use-language";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { CATEGORY_OPTIONS } from "@/lib/utils/constants";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import { FinancialExportSection } from "@/components/business/financial-export-section";
import { SubscriptionManagementTab } from "@/components/business/subscription-management-tab";
import { PayoutAccountCard } from "@/components/business/payout-account-card";
import { LanguageSelector } from "@/components/language-selector";
import { BusinessAnalyticsTab, VacationModeControl } from "@/pages/business-dashboard-page";
import { PosHardwareSettings } from "@/components/pos-hardware-settings";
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
  Pencil, Image, Clock, Phone, FileText, Star, Tag, Percent
} from "lucide-react";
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

  const [taxRateEnabled, setTaxRateEnabled] = useState(false);
  const [taxRateInput, setTaxRateInput] = useState('');
  const [taxLabelInput, setTaxLabelInput] = useState('');
  const [taxInclusiveInput, setTaxInclusiveInput] = useState(false);
  const [taxSettingsSaved, setTaxSettingsSaved] = useState(false);

  const [isAboutEditorOpen, setIsAboutEditorOpen] = useState(false);
  const [isContactEditorOpen, setIsContactEditorOpen] = useState(false);
  const [isHoursEditorOpen, setIsHoursEditorOpen] = useState(false);
  const [isGalleryEditorOpen, setIsGalleryEditorOpen] = useState(false);
  const [isHeroEditorOpen, setIsHeroEditorOpen] = useState(false);
  const [isFeaturesEditorOpen, setIsFeaturesEditorOpen] = useState(false);
  const [isCategoryEditorOpen, setIsCategoryEditorOpen] = useState(false);

  // Fetch full business details to get current categories (for SHOP category picker)
  const { data: businessDetail, refetch: refetchBusinessDetail } = useQuery({
    queryKey: [`/api/businesses/${business?.id}`],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${business!.id}`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!business?.id && business?.businessType === 'SHOP',
  });
  const [shopCategories, setShopCategories] = useState<string[]>([]);
  useEffect(() => {
    if (businessDetail?.categories) {
      setShopCategories(businessDetail.categories);
    }
  }, [businessDetail?.categories?.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateCategoriesMutation = useMutation({
    mutationFn: async (categories: string[]) => {
      const res = await fetch(`/api/businesses/${business!.id}/categories`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categories }),
        credentials: 'include',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to update categories');
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'Categories saved' });
      refetchBusinessDetail();
      queryClient.invalidateQueries({ queryKey: ['/api/user/business'] });
    },
    onError: (err: any) => {
      toast({ title: err.message || 'Failed to save categories', variant: 'destructive' });
    },
  });

  const [shopCategoryError, setShopCategoryError] = useState<string | null>(null);

  // Initialize tax settings from business data
  useEffect(() => {
    if (business) {
      setTaxRateEnabled((business as any).taxRateEnabled ?? false);
      const rate = (business as any).taxRate;
      setTaxRateInput(rate ? (parseFloat(rate) * 100).toFixed(2) : '');
      setTaxLabelInput((business as any).taxLabel ?? '');
      setTaxInclusiveInput((business as any).taxInclusive ?? false);
    }
  }, [business?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveTaxSettingsMutation = useMutation({
    mutationFn: async () => {
      const rateValue = taxRateEnabled && taxRateInput ? parseFloat(taxRateInput) / 100 : null;
      const payload: Record<string, unknown> = { taxRateEnabled };
      payload.taxRate = rateValue;
      if (taxLabelInput.trim()) payload.taxLabel = taxLabelInput.trim();
      else payload.taxLabel = null;
      payload.taxInclusive = taxInclusiveInput;
      const res = await fetch(`/api/businesses/${business!.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to save tax settings');
      }
      return res.json();
    },
    onSuccess: () => {
      setTaxSettingsSaved(true);
      setTimeout(() => setTaxSettingsSaved(false), 3000);
      queryClient.invalidateQueries({ queryKey: ['/api/user/business'] });
      toast({ title: 'Tax settings saved' });
    },
    onError: (err: any) => {
      toast({ title: err.message || 'Failed to save tax settings', variant: 'destructive' });
    },
  });

  const toggleShopCategory = useCallback((catValue: string) => {
    setShopCategories(prev => {
      if (prev.includes(catValue)) {
        setShopCategoryError(null);
        return prev.filter(c => c !== catValue);
      }
      if (prev.length >= 2) {
        setShopCategoryError("Maximum of 2 categories reached. Deselect one before adding another.");
        return prev;
      }
      setShopCategoryError(null);
      return [...prev, catValue];
    });
  }, []);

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

  return (
    <div className="min-h-screen pb-nav-safe overflow-x-hidden">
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
                        <VacationModeControl businessId={business?.id} />
                      </CardContent>
                    </Card>

                    <PosHardwareSettings
                      businessLogoUrl={business?.logoUrl}
                      businessName={business?.name}
                    />

                    <Card>
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <Percent className="h-5 w-5" />
                          Tax Settings (ABB)
                        </CardTitle>
                        <CardDescription>
                          ABB (Algemene Bestedingsbelasting) is Bonaire's 6% general consumption tax, required for commercial transactions. Your account has been pre-configured with the Bonaire default. Adjust only if your business has a specific exemption or uses a different rate.
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-5">
                        {(business as any).taxRateEnabled && parseFloat((business as any).taxRate || '0') === 0.06 && (business as any).taxLabel === 'ABB' && (
                          <div className="flex items-center gap-2 rounded-md bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 px-3 py-2">
                            <span className="text-green-700 dark:text-green-400 text-xs font-medium">✓ Bonaire default applied — ABB 6%</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between">
                          <div>
                            <Label htmlFor="tax-rate-enabled" className="text-sm font-medium">Enable ABB on Orders</Label>
                            <p className="text-xs text-muted-foreground mt-0.5">When enabled, ABB will be calculated and shown on customer receipts</p>
                          </div>
                          <Switch
                            id="tax-rate-enabled"
                            checked={taxRateEnabled}
                            onCheckedChange={setTaxRateEnabled}
                          />
                        </div>

                        {taxRateEnabled && (
                          <>
                            <Separator />
                            <div className="space-y-4">
                              <div className="space-y-1.5">
                                <Label htmlFor="tax-rate-input">Tax Rate (%)</Label>
                                <div className="flex items-center gap-2">
                                  <Input
                                    id="tax-rate-input"
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.01"
                                    placeholder="e.g. 6"
                                    value={taxRateInput}
                                    onChange={(e) => setTaxRateInput(e.target.value)}
                                    className="w-36"
                                  />
                                  <span className="text-sm text-muted-foreground">%</span>
                                </div>
                                <p className="text-xs text-muted-foreground">Enter the percentage rate (e.g. 6 for 6%)</p>
                              </div>

                              <div className="space-y-1.5">
                                <Label htmlFor="tax-label-input">Tax Label (optional)</Label>
                                <Input
                                  id="tax-label-input"
                                  type="text"
                                  placeholder="e.g. VAT, Sales Tax, GST, ABB"
                                  value={taxLabelInput}
                                  onChange={(e) => setTaxLabelInput(e.target.value)}
                                  className="w-64"
                                />
                                <p className="text-xs text-muted-foreground">How this tax appears on receipts and invoices</p>
                              </div>

                              <div className="flex items-center justify-between">
                                <div>
                                  <Label htmlFor="tax-inclusive" className="text-sm font-medium">Tax-Inclusive Pricing</Label>
                                  <p className="text-xs text-muted-foreground mt-0.5">
                                    Enable if your item prices already include tax (e.g. ABB-inclusive). Tax will be shown as an informational line item only, not added to the total.
                                  </p>
                                </div>
                                <Switch
                                  id="tax-inclusive"
                                  checked={taxInclusiveInput}
                                  onCheckedChange={setTaxInclusiveInput}
                                />
                              </div>
                            </div>
                          </>
                        )}

                        <div className="flex items-center gap-3 pt-1">
                          <Button
                            onClick={() => saveTaxSettingsMutation.mutate()}
                            disabled={saveTaxSettingsMutation.isPending}
                            size="sm"
                          >
                            {saveTaxSettingsMutation.isPending ? (
                              <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving…</>
                            ) : taxSettingsSaved ? 'Saved!' : 'Save Tax Settings'}
                          </Button>
                        </div>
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

                    {business?.businessType === 'SHOP' && (
                      <Card>
                        <CardHeader>
                          <CardTitle className="flex items-center gap-2">
                            <Tag className="h-5 w-5" />
                            Shop Categories
                          </CardTitle>
                          <CardDescription>
                            Choose up to 2 categories that best describe your shop. These help customers find you.
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <div className="grid grid-cols-2 gap-2">
                            {(CATEGORY_OPTIONS.SHOP || []).map((cat) => {
                              const isSelected = shopCategories.includes(cat.value);
                              return (
                                <button
                                  key={cat.value}
                                  type="button"
                                  onClick={() => toggleShopCategory(cat.value)}
                                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-all text-left ${
                                    isSelected
                                      ? 'bg-primary border-primary text-primary-foreground'
                                      : 'bg-card border-border text-foreground hover:border-primary/50'
                                  }`}
                                >
                                  {cat.label}
                                </button>
                              );
                            })}
                          </div>
                          {shopCategoryError && (
                            <p className="text-xs text-destructive font-medium">
                              {shopCategoryError}
                            </p>
                          )}
                          <Button
                            onClick={() => updateCategoriesMutation.mutate(shopCategories)}
                            disabled={updateCategoriesMutation.isPending}
                            size="sm"
                          >
                            {updateCategoriesMutation.isPending ? 'Saving...' : 'Save Categories'}
                          </Button>
                        </CardContent>
                      </Card>
                    )}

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
                        <Link href="/profile?tab=settings&section=button-change-password">
                          <Button variant="outline" className="w-full justify-start">
                            <Lock className="h-4 w-4 mr-2" />
                            Change Password
                          </Button>
                        </Link>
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
                    <Wallet className="h-12 w-12 mx-auto mb-4 opacity-20" />
                    <p className="mb-3">Your business transactions (ads, special offers, subscriptions) are tracked in your inWallet.</p>
                    <Button variant="outline" onClick={() => { setActiveTab("inwallet"); window.history.replaceState(null, '', '/my-business?tab=inwallet'); }}>
                      <Wallet className="h-4 w-4 mr-2" />
                      View inWallet Transactions
                    </Button>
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
                logoUrl={business?.logoUrl || undefined}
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
        onSaved={() => { queryClient.invalidateQueries({ queryKey: ["/api/user/business"] }); queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business?.id}`] }); }}
      />
      <ContactInfoEditor
        open={isContactEditorOpen}
        onOpenChange={setIsContactEditorOpen}
        businessId={business?.id || 0}
        currentAddress={business?.address || ""}
        currentPhone={business?.phone || ""}
        currentEmail={business?.email || ""}
        currentWebsite={business?.website || ""}
        onSaved={() => { queryClient.invalidateQueries({ queryKey: ["/api/user/business"] }); queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business?.id}`] }); }}
      />
      <BusinessHoursEditor
        open={isHoursEditorOpen}
        onOpenChange={setIsHoursEditorOpen}
        businessId={business?.id || 0}
        currentHours={business?.hours}
        onSaved={() => { queryClient.invalidateQueries({ queryKey: ["/api/user/business"] }); queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business?.id}`] }); }}
      />
      <GalleryEditor
        open={isGalleryEditorOpen}
        onOpenChange={setIsGalleryEditorOpen}
        businessId={business?.id || 0}
        currentImages={business?.gallery || []}
        onSaved={() => { queryClient.invalidateQueries({ queryKey: ["/api/user/business"] }); queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business?.id}`] }); }}
      />
      <HeroImageEditor
        open={isHeroEditorOpen}
        onOpenChange={setIsHeroEditorOpen}
        businessId={business?.id || 0}
        currentHeroImage={business?.imageUrl || ""}
        currentProfileImage={business?.logoUrl || ""}
        onSaved={() => { queryClient.invalidateQueries({ queryKey: ["/api/user/business"] }); queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business?.id}`] }); }}
      />
      <KeyFeaturesEditor
        open={isFeaturesEditorOpen}
        onOpenChange={setIsFeaturesEditorOpen}
        businessId={business?.id || 0}
        currentFeatures={business?.keyFeatures || []}
        onSaved={() => { queryClient.invalidateQueries({ queryKey: ["/api/user/business"] }); queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business?.id}`] }); }}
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
