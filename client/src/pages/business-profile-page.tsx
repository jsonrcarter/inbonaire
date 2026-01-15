import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { User, ArrowLeft, Store } from "lucide-react";
import { RestaurantLayout } from "@/components/business-layouts/restaurant-layout";
import { RetailLayout } from "@/components/business-layouts/retail-layout";
import { ServiceLayout } from "@/components/business-layouts/service-layout";
import { 
  AboutEditor,
  ContactInfoEditor,
  BusinessHoursEditor,
  GalleryEditor,
  HeroImageEditor,
  KeyFeaturesEditor,
  DeliverySettingsEditor,
  ChefProfileEditor,
  TakeoutEditor
} from "@/components/profile-editors";
import { AddListingModal } from "@/components/add-listing-modal";

export default function BusinessProfilePage() {
  const { user } = useAuth();
  const [, navigate] = useLocation();

  const [isAboutEditorOpen, setIsAboutEditorOpen] = useState(false);
  const [isContactEditorOpen, setIsContactEditorOpen] = useState(false);
  const [isHoursEditorOpen, setIsHoursEditorOpen] = useState(false);
  const [isGalleryEditorOpen, setIsGalleryEditorOpen] = useState(false);
  const [isAddListingOpen, setIsAddListingOpen] = useState(false);
  const [isHeroEditorOpen, setIsHeroEditorOpen] = useState(false);
  const [isFeaturesEditorOpen, setIsFeaturesEditorOpen] = useState(false);
  const [isOrderTypesEditorOpen, setIsOrderTypesEditorOpen] = useState(false);
  const [isChefEditorOpen, setIsChefEditorOpen] = useState(false);
  const [isDeliveryEditorOpen, setIsDeliveryEditorOpen] = useState(false);

  const { data: businessData, isLoading } = useQuery<{ businessAccount: any; business: any }>({
    queryKey: ["/api/user/business"],
    enabled: !!user,
  });

  if (isLoading) {
    return (
      <div className="container max-w-7xl mx-auto p-4 pb-24">
        <div className="flex items-center gap-2 mb-6">
          <Store className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">Business Profile</h1>
        </div>
        <Card>
          <CardContent className="py-12 text-center">
            <div className="animate-pulse">Loading...</div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!businessData?.businessAccount || !businessData?.business) {
    return (
      <div className="container max-w-7xl mx-auto p-4 pb-24">
        <div className="flex items-center gap-2 mb-6">
          <Store className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">Business Profile</h1>
        </div>
        <Card>
          <CardContent className="py-12 text-center">
            <Store className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Business Account Required</h3>
            <p className="text-muted-foreground mb-4">
              You need a business account to access your business profile.
            </p>
            <Button onClick={() => navigate("/business-setup")}>
              Set Up Business
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { business } = businessData;
  const businessType = business.businessType;

  const renderProfileLayout = () => {
    switch (businessType) {
      case "RESTAURANT":
        return (
          <RestaurantLayout 
            business={business} 
            isOwner={true}
            onEditAbout={() => setIsAboutEditorOpen(true)}
            onEditContact={() => setIsContactEditorOpen(true)}
            onEditHours={() => setIsHoursEditorOpen(true)}
            onEditGallery={() => setIsGalleryEditorOpen(true)}
            onEditChef={() => setIsChefEditorOpen(true)}
            onAddListing={() => setIsAddListingOpen(true)}
            onEditHero={() => setIsHeroEditorOpen(true)}
            onEditFeatures={() => setIsFeaturesEditorOpen(true)}
            onEditOrderTypes={() => setIsOrderTypesEditorOpen(true)}
          />
        );
      case "RETAIL":
        return (
          <RetailLayout 
            business={business} 
            isOwner={true}
            onEditAbout={() => setIsAboutEditorOpen(true)}
            onEditContact={() => setIsContactEditorOpen(true)}
            onEditHours={() => setIsHoursEditorOpen(true)}
            onEditGallery={() => setIsGalleryEditorOpen(true)}
            onAddListing={() => setIsAddListingOpen(true)}
            onEditHero={() => setIsHeroEditorOpen(true)}
            onEditFeatures={() => setIsFeaturesEditorOpen(true)}
            onEditDelivery={() => setIsDeliveryEditorOpen(true)}
            onEditOrderTypes={() => setIsOrderTypesEditorOpen(true)}
          />
        );
      case "SERVICE":
        return (
          <ServiceLayout 
            business={business} 
            isOwner={true}
            onEditAbout={() => setIsAboutEditorOpen(true)}
            onEditContact={() => setIsContactEditorOpen(true)}
            onEditHours={() => setIsHoursEditorOpen(true)}
            onEditGallery={() => setIsGalleryEditorOpen(true)}
            onAddListing={() => setIsAddListingOpen(true)}
            onEditHero={() => setIsHeroEditorOpen(true)}
            onEditFeatures={() => setIsFeaturesEditorOpen(true)}
            onEditOrderTypes={() => setIsOrderTypesEditorOpen(true)}
          />
        );
      default:
        return (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">Unknown business type</p>
            </CardContent>
          </Card>
        );
    }
  };

  return (
    <div className="container max-w-7xl mx-auto p-4 pb-24">
      <div className="flex items-center gap-4 mb-6">
        <Button 
          variant="ghost" 
          size="icon"
          onClick={() => navigate("/business-dashboard")}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex items-center gap-2">
          <User className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">Business Profile</h1>
        </div>
      </div>
      
      {renderProfileLayout()}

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
        currentHeroImage={business.coverImage || ""}
        currentProfileImage={business.profileImage || ""}
      />
      <KeyFeaturesEditor
        open={isFeaturesEditorOpen}
        onOpenChange={setIsFeaturesEditorOpen}
        businessId={business.id}
        currentFeatures={business.keyFeatures || []}
      />
      <DeliverySettingsEditor
        open={isDeliveryEditorOpen}
        onOpenChange={setIsDeliveryEditorOpen}
        businessId={business.id}
        currentSettings={{
          deliveryAvailable: business.deliveryAvailable || false,
          mobileServiceAvailable: business.mobileServiceAvailable || false,
          hasBookingCalendar: business.hasBookingCalendar || false,
          giftsEnabled: business.giftsEnabled || false,
        }}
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
      <TakeoutEditor
        open={isOrderTypesEditorOpen}
        onOpenChange={setIsOrderTypesEditorOpen}
        businessId={business.id}
        currentTakeoutAvailable={business.takeoutAvailable || false}
      />
    </div>
  );
}
