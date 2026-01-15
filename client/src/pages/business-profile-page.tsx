import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { User, ArrowLeft, Store, Camera, Pencil } from "lucide-react";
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

      {/* Banner & Profile Photo Section */}
      <Card className="mb-6 overflow-hidden">
        <div className="relative">
          {/* Banner/Hero Image */}
          <div className="relative h-48 bg-gradient-to-r from-primary/20 to-primary/5">
            {business.coverImage ? (
              <img 
                src={business.coverImage} 
                alt="Business banner" 
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-muted">
                <Camera className="h-12 w-12 text-muted-foreground/50" />
              </div>
            )}
            <Button
              size="sm"
              variant="secondary"
              className="absolute top-3 right-3 gap-1"
              onClick={() => setIsHeroEditorOpen(true)}
            >
              <Pencil className="h-4 w-4" />
              Edit Photos
            </Button>
          </div>
          
          {/* Profile Image */}
          <div className="absolute -bottom-12 left-6">
            <div className="relative">
              <div className="w-24 h-24 rounded-xl border-4 border-background bg-muted overflow-hidden shadow-lg">
                {business.profileImage ? (
                  <img 
                    src={business.profileImage} 
                    alt="Business profile" 
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Store className="h-10 w-10 text-muted-foreground/50" />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        
        {/* Business Name & Type Badge */}
        <CardContent className="pt-14 pb-4">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-xl font-bold">{business.name}</h2>
              <p className="text-sm text-muted-foreground capitalize">
                {business.businessType?.toLowerCase().replace('_', ' ')} Business
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
      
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
