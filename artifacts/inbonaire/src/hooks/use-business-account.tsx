import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";

export interface Business {
  id: number;
  name: string;
  description: string | null;
  address: string | null;
  phone: string | null;
  website: string | null;
  email: string | null;
  imageUrl: string | null;
  logoUrl: string | null;
  businessType: "RESTAURANT" | "SHOP" | "SERVICE";
  isPremium: boolean | null;
  createdAt: Date | null;
  chefName: string | null;
  chefBio: string | null;
  chefPhotoUrl: string | null;
  cuisineCategories: string[] | null;
  operatingHours: Record<string, any> | null;
  videoEnabled: boolean | null;
  videoUrl: string | null;
  payoutConnected: boolean | null;
  taxRate: string | null;
  galleryImages: string[] | null;
  managerName: string | null;
  managerBio: string | null;
  managerPhotoUrl: string | null;
  [key: string]: any;
}

export interface BusinessAccount {
  id: number;
  userId: number;
  businessId: number;
  businessType: string | null;
  acceptsOrders: boolean | null;
  minOrderAmount: string | null;
  bankName: string | null;
  accountNumber: string | null;
  routingNumber: string | null;
  subscriptionTier: "basic" | "premium" | null;
  subscriptionExpiresAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  [key: string]: any;
}

interface BusinessAccountData {
  business: Business;
  businessAccount: BusinessAccount;
  currentCategoryValue: string | null;
}

export function useBusinessAccount() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const isBusinessUser = user?.role === "BUSINESS" || user?.role === "ADMIN" || user?.role === "SUPERADMIN";
  
  const {
    data,
    isLoading: isBusinessLoading,
    error,
  } = useQuery({
    queryKey: ["/api/user/business"],
    enabled: !!user && isBusinessUser,
    retry: (failureCount, error: Error) => {
      if (error.message.includes("404")) {
        return false;
      }
      return failureCount < 3;
    },
  });
  
  const businessData = data as BusinessAccountData | undefined;
  const hasBusinessAccount = !!businessData;
  
  // A 404 means "no business account found" — expected for admins and new users, not a real error
  const visibleError = (error as Error | null)?.message?.includes('404') ? null : error;

  return {
    business: businessData?.business,
    businessAccount: businessData?.businessAccount,
    currentCategoryValue: businessData?.currentCategoryValue ?? null,
    isLoading: isAuthLoading || (isBusinessUser && isBusinessLoading),
    error: visibleError,
    hasBusinessAccount,
  };
}