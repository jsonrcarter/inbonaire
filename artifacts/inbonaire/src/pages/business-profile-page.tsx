import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { Store, Rocket } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { useLanguage } from "@/hooks/use-language";
import { RestaurantLayout } from "@/components/business-layouts/restaurant-layout";
import { RetailLayout } from "@/components/business-layouts/retail-layout";
import { ServiceLayout } from "@/components/business-layouts/service-layout";
import { BusinessReviewsSection } from "@/components/reviews/BusinessReviewsSection";
import { 
  AboutEditor,
  ContactInfoEditor,
  BusinessHoursEditor,
  GalleryEditor,
  HeroImageEditor,
  KeyFeaturesEditor,
  ChefProfileEditor,
  ManagerProfileEditor,
  TakeoutEditor,
  PriceRangeEditor,
  LocationEditor,
} from "@/components/profile-editors";
import { AddListingModal } from "@/components/add-listing-modal";
import { BookingCalendar } from "@/components/booking-calendar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { useJsonLd } from "@/hooks/use-json-ld";
import { buildBusinessJsonLd } from "@/lib/json-ld";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";

export default function BusinessProfilePage() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { t } = useLanguage();
  const { toast } = useToast();

  const [isAboutEditorOpen, setIsAboutEditorOpen] = useState(false);
  const [isContactEditorOpen, setIsContactEditorOpen] = useState(false);
  const [isHoursEditorOpen, setIsHoursEditorOpen] = useState(false);
  const [isGalleryEditorOpen, setIsGalleryEditorOpen] = useState(false);
  const [isAddListingOpen, setIsAddListingOpen] = useState(false);
  const [isHeroEditorOpen, setIsHeroEditorOpen] = useState(false);
  const [isFeaturesEditorOpen, setIsFeaturesEditorOpen] = useState(false);
  const [isOrderTypesEditorOpen, setIsOrderTypesEditorOpen] = useState(false);
  const [isChefEditorOpen, setIsChefEditorOpen] = useState(false);
  const [isPriceRangeEditorOpen, setIsPriceRangeEditorOpen] = useState(false);
  const [isLocationEditorOpen, setIsLocationEditorOpen] = useState(false);
  const [isTakeoutEditorOpen, setIsTakeoutEditorOpen] = useState(false);
  const [isManagerEditorOpen, setIsManagerEditorOpen] = useState(false);
  const [isBookingOpen, setIsBookingOpen] = useState(false);

  const [showGoLiveSheet, setShowGoLiveSheet] = useState(false);
  const [showGoLiveConfirm, setShowGoLiveConfirm] = useState(false);

  const { data: businessData, isLoading } = useQuery<{ businessAccount: any; business: any }>({
    queryKey: ["/api/user/business"],
    enabled: !!user,
  });

  const businessId = businessData?.business?.id;
  const businessType = businessData?.business?.businessType;
  const biz = businessData?.business;

  useDocumentMeta({
    title: biz?.name ? `${biz.name} — Business Profile` : 'Business Profile',
    description: biz?.description || `Manage your business profile on inBonaire — update hours, menu, gallery and more.`,
    ogImage: biz?.logoUrl || biz?.imageUrl || undefined,
    ogUrl: biz?.id ? `https://inbonaire.com/business/${biz.id}` : undefined,
    ogType: 'business.business',
    canonicalUrl: biz?.id ? `https://inbonaire.com/business/${biz.id}` : undefined,
  });

  useJsonLd(
    biz
      ? buildBusinessJsonLd({
          id: biz.id,
          name: biz.name,
          description: biz.description,
          address: biz.address,
          phone: biz.phone,
          website: biz.website,
          email: biz.email,
          logoUrl: biz.logoUrl,
          imageUrl: biz.imageUrl,
          latitude: biz.latitude,
          longitude: biz.longitude,
          businessType: biz.businessType,
          operatingHours: biz.operatingHours,
        })
      : null
  );

  const { data: menuItems = [] } = useQuery<any[]>({
    queryKey: ['/api/menu-items', businessId],
    queryFn: async () => {
      const res = await fetch(`/api/menu-items/${businessId}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId && businessType === 'RESTAURANT',
  });

  const { data: ownerProducts = [] } = useQuery<any[]>({
    queryKey: ['/api/businesses', businessId, 'products'],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}/products`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId && businessType === 'SHOP',
  });

  const { data: ownerServicesRaw = [] } = useQuery<any[]>({
    queryKey: [`/api/business/${businessId}/services`],
    queryFn: async () => {
      const res = await fetch(`/api/business/${businessId}/services`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId && businessType === 'SERVICE',
  });
  const ownerServices = ownerServicesRaw.map((s: any) => ({
    id: s.id,
    name: s.name,
    description: s.description || '',
    price: s.price ? String(s.price) : '0',
    duration: s.duration ? (typeof s.duration === 'number' || !String(s.duration).includes('min') ? `${s.duration} min` : String(s.duration)) : '60 min',
    category: s.category || 'General',
    imageUrl: s.imageUrl,
    popular: s.isPopular || false,
  }));

  const { data: businessDeals = [] } = useQuery<any[]>({
    queryKey: ['/api/businesses', businessId, 'deals'],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}/deals`);
      if (!res.ok) return [];
      const deals = await res.json();
      return deals.filter((deal: any) => deal.isActive !== false);
    },
    enabled: !!businessId,
  });

  const { data: businessHappyHoursRaw = [] } = useQuery<any[]>({
    queryKey: ['/api/happy-hour/business', businessId],
    queryFn: async () => {
      const res = await fetch(`/api/happy-hour/business/${businessId}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId,
  });
  const profileNow = new Date();
  const businessHappyHours = businessHappyHoursRaw.filter((hh: any) => {
    if (hh.status && hh.status.toLowerCase() !== 'active') return false;
    if (hh.validUntil && new Date(hh.validUntil) < profileNow) return false;
    return true;
  });

  const { data: allActiveChallengesForProfile = [] } = useQuery<any[]>({
    queryKey: ['/api/challenges', 'ACTIVE'],
    queryFn: async () => {
      const res = await fetch(`/api/challenges?status=ACTIVE`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId,
  });
  const businessChallenges = allActiveChallengesForProfile.filter((ch: any) => Number(ch.businessId) === Number(businessId));

  const mappedDeals = businessDeals.map((deal: any) => ({
    id: deal.id,
    title: deal.title,
    description: deal.description || '',
    validUntil: deal.validUntil ? new Date(deal.validUntil).toLocaleDateString() : 'Limited time',
    color: deal.colorTheme || 'primary',
  }));

  const goLiveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}/go-live`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to go live');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/business'] });
      toast({
        title: '🎉 You\'re live! Welcome to inBonaire Business.',
        description: 'Your business is now visible to customers across Bonaire.',
      });
    },
    onError: (err: Error) => {
      toast({
        title: 'Could not go live',
        description: err.message,
        variant: 'destructive',
      });
    },
  });

  const isNotYetLive = (biz?.onboardingStep ?? 5) < 5;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader showBackButton={true} />
        <div className="container mx-auto px-4 py-12 text-center">
          <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
          <p>{t('businessProfile.loadingProfile', 'Loading business profile...')}</p>
        </div>
      </div>
    );
  }

  if (!businessData?.businessAccount || !businessData?.business) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader showBackButton={true} />
        <div className="container mx-auto px-4 py-12 text-center">
          <Store className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h2 className="text-2xl font-bold mb-4">{t('myPeople.businessAccountRequired')}</h2>
          <p className="text-muted-foreground mb-6">
            {t('businessProfile.needBusinessAccount', 'You need a business account to access your business profile.')}
          </p>
          <Button onClick={() => navigate("/business-setup")}>
            {t('myPeople.setUpBusiness')}
          </Button>
        </div>
      </div>
    );
  }

  const { business } = businessData;

  const renderProfileLayout = () => {
    switch (businessType) {
      case "RESTAURANT":
        return (
          <RestaurantLayout 
            business={business} 
            menuItems={menuItems}
            deals={mappedDeals}
            happyHours={businessHappyHours}
            challenges={businessChallenges}
            isOwner={true}
            onEditAbout={() => setIsAboutEditorOpen(true)}
            onEditHours={() => setIsHoursEditorOpen(true)}
            onEditGallery={() => setIsGalleryEditorOpen(true)}
            onEditChef={() => setIsChefEditorOpen(true)}
            onAddListing={() => setIsAddListingOpen(true)}
            onEditHero={() => setIsHeroEditorOpen(true)}
            onEditFeatures={() => setIsFeaturesEditorOpen(true)}
            onEditOrderTypes={() => setIsOrderTypesEditorOpen(true)}
            onEditPriceRange={() => setIsPriceRangeEditorOpen(true)}
            onEditTakeout={() => setIsTakeoutEditorOpen(true)}
            onEditLogo={() => setIsHeroEditorOpen(true)}
            onEditManager={() => setIsManagerEditorOpen(true)}
            onEditContact={() => setIsContactEditorOpen(true)}
            onEditLocation={() => setIsLocationEditorOpen(true)}
            onReserveTable={() => setIsBookingOpen(true)}
          />
        );
      case "SHOP":
        return (
          <RetailLayout 
            business={business} 
            products={ownerProducts}
            deals={mappedDeals}
            happyHours={businessHappyHours}
            challenges={businessChallenges}
            isOwner={true}
            onEditAbout={() => setIsAboutEditorOpen(true)}
            onEditHours={() => setIsHoursEditorOpen(true)}
            onEditGallery={() => setIsGalleryEditorOpen(true)}
            onAddListing={() => setIsAddListingOpen(true)}
            onEditHero={() => setIsHeroEditorOpen(true)}
            onEditFeatures={() => setIsFeaturesEditorOpen(true)}
            onEditOrderTypes={() => setIsOrderTypesEditorOpen(true)}
            onEditPriceRange={() => setIsPriceRangeEditorOpen(true)}
            onEditLogo={() => setIsHeroEditorOpen(true)}
            onEditContact={() => setIsContactEditorOpen(true)}
            onEditManager={() => setIsManagerEditorOpen(true)}
            onEditLocation={() => setIsLocationEditorOpen(true)}
          />
        );
      case "SERVICE":
        return (
          <ServiceLayout 
            business={business} 
            services={ownerServices}
            deals={mappedDeals}
            happyHours={businessHappyHours}
            challenges={businessChallenges}
            isOwner={true}
            onEditAbout={() => setIsAboutEditorOpen(true)}
            onEditHours={() => setIsHoursEditorOpen(true)}
            onEditGallery={() => setIsGalleryEditorOpen(true)}
            onAddListing={() => setIsAddListingOpen(true)}
            onEditHero={() => setIsHeroEditorOpen(true)}
            onEditFeatures={() => setIsFeaturesEditorOpen(true)}
            onEditOrderTypes={() => setIsOrderTypesEditorOpen(true)}
            onEditPriceRange={() => setIsPriceRangeEditorOpen(true)}
            onEditLogo={() => setIsHeroEditorOpen(true)}
            onEditContact={() => setIsContactEditorOpen(true)}
            onEditManager={() => setIsManagerEditorOpen(true)}
            onEditLocation={() => setIsLocationEditorOpen(true)}
            onViewCalendar={() => setIsBookingOpen(true)}
          />
        );
      default:
        return (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">{t('businessProfile.unknownType', 'Unknown business type')}</p>
            </CardContent>
          </Card>
        );
    }
  };

  return (
    <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
      <AppHeader showBackButton={true} />

      {/* Render business type-specific layout - identical to public view */}
      {renderProfileLayout()}

      {/* Reviews Section for all businesses - matching public view */}
      {business.id && (
        <div className="container mx-auto px-4 py-4">
          <BusinessReviewsSection 
            businessId={business.id}
            businessType={businessType}
            currentUserId={user?.id}
            isBusinessOwner={true}
          />
        </div>
      )}

      {/* Floating Go Live button — only shown before launch */}
      {isNotYetLive && (
        <button
          onClick={() => setShowGoLiveSheet(true)}
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-semibold shadow-lg shadow-emerald-500/40 animate-pulse hover:animate-none hover:scale-105 transition-transform whitespace-nowrap"
          aria-label="Go Live"
        >
          <Rocket className="h-4 w-4" />
          Go Live
        </button>
      )}

      {/* Go Live info sheet */}
      <Sheet open={showGoLiveSheet} onOpenChange={setShowGoLiveSheet}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-10">
          <SheetHeader className="text-left mb-4">
            <div className="flex items-center gap-3 mb-1">
              <div className="h-10 w-10 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                <Rocket className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <SheetTitle className="text-xl">Ready to go live?</SheetTitle>
            </div>
            <SheetDescription className="text-base text-foreground/80">
              Going live publishes your business on inBonaire so customers across Bonaire can discover and contact you.
            </SheetDescription>
          </SheetHeader>

          <div className="space-y-3 mb-6">
            {[
              { emoji: '👥', text: 'Visible to all inBonaire customers' },
              { emoji: '🔍', text: 'Appears in search & category listings' },
              { emoji: '💬', text: 'Customers can message and book you' },
              { emoji: '📣', text: 'You can run deals, challenges & ads' },
            ].map(({ emoji, text }) => (
              <div key={text} className="flex items-center gap-3 text-sm">
                <span className="text-lg">{emoji}</span>
                <span className="text-foreground/80">{text}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2">
            <Button
              className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-semibold"
              onClick={() => {
                setShowGoLiveSheet(false);
                setShowGoLiveConfirm(true);
              }}
            >
              <Rocket className="h-4 w-4 mr-2" />
              Launch my business
            </Button>
            <Button variant="ghost" className="w-full" onClick={() => setShowGoLiveSheet(false)}>
              Not yet
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Go Live confirmation dialog */}
      <AlertDialog open={showGoLiveConfirm} onOpenChange={setShowGoLiveConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Launch {business.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Your business will be published immediately and visible to all customers on inBonaire. You can update your profile at any time after going live.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white"
              onClick={() => {
                setShowGoLiveConfirm(false);
                goLiveMutation.mutate();
              }}
              disabled={goLiveMutation.isPending}
            >
              {goLiveMutation.isPending ? 'Launching…' : '🚀 Yes, go live!'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AboutEditor 
        open={isAboutEditorOpen}
        onOpenChange={setIsAboutEditorOpen}
        businessId={business.id}
        currentDescription={business.description || ""}
      />
      <ContactInfoEditor
        open={isContactEditorOpen}
        onOpenChange={setIsContactEditorOpen}
        businessId={business.id}
        currentPhone={business.phone || ""}
        currentEmail={business.email || ""}
        currentAddress={business.address || ""}
        currentWebsite={business.website || ""}
      />
      <BusinessHoursEditor
        open={isHoursEditorOpen}
        onOpenChange={setIsHoursEditorOpen}
        businessId={business.id}
        currentHours={business.operatingHours || {}}
      />
      <GalleryEditor
        open={isGalleryEditorOpen}
        onOpenChange={setIsGalleryEditorOpen}
        businessId={business.id}
        currentImages={business.galleryImages || []}
      />
      <HeroImageEditor
        open={isHeroEditorOpen}
        onOpenChange={setIsHeroEditorOpen}
        businessId={business.id}
        currentHeroImage={business.imageUrl || ""}
        currentProfileImage={business.logoUrl || ""}
      />
      <KeyFeaturesEditor
        open={isFeaturesEditorOpen}
        onOpenChange={setIsFeaturesEditorOpen}
        businessId={business.id}
        currentFeatures={business.keyFeatures || []}
        businessType={business.businessType}
      />
      <AddListingModal
        isOpen={isAddListingOpen}
        onClose={() => setIsAddListingOpen(false)}
        businessId={business.id}
        businessType={business.businessType}
      />
      <ChefProfileEditor
        open={isChefEditorOpen}
        onOpenChange={setIsChefEditorOpen}
        businessId={business.id}
        currentChefName={business.chefName || ""}
        currentChefBio={business.chefBio || ""}
        currentChefPhoto={business.chefPhoto || ""}
      />
      <ManagerProfileEditor
        open={isManagerEditorOpen}
        onOpenChange={setIsManagerEditorOpen}
        businessId={business.id}
        currentManagerName={business.managerName || ""}
        currentManagerBio={business.managerBio || ""}
        currentManagerPhoto={business.managerPhotoUrl || ""}
      />
      <PriceRangeEditor
        open={isPriceRangeEditorOpen}
        onOpenChange={setIsPriceRangeEditorOpen}
        businessId={business.id}
        currentPriceRange={business.priceRange || "MEDIUM"}
      />
      <LocationEditor
        open={isLocationEditorOpen}
        onOpenChange={setIsLocationEditorOpen}
        businessId={business.id}
        currentLatitude={business.latitude}
        currentLongitude={business.longitude}
      />
      {businessType === "RESTAURANT" && (
        <TakeoutEditor
          open={isTakeoutEditorOpen}
          onOpenChange={setIsTakeoutEditorOpen}
          businessId={business.id}
          currentTakeoutAvailable={business.takeoutAvailable || false}
        />
      )}
      <Dialog open={isBookingOpen} onOpenChange={setIsBookingOpen}>
        <DialogContent className="w-[calc(100%-2rem)] sm:w-auto max-w-4xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>{t('businessDetail.bookAt', 'Book at')} {business.name}</DialogTitle>
          </DialogHeader>
          <BookingCalendar
            businessId={business.id}
            businessName={business.name}
            isOpen={isBookingOpen}
            onClose={() => setIsBookingOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
