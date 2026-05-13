import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { MyPeopleTabContent } from "@/components/business/my-people-tab-content";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { Users, ArrowLeft } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";

export default function MyPeoplePage() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { t } = useLanguage();

  const { data: businessData, isLoading } = useQuery<{ businessAccount: any; business: any }>({
    queryKey: ["/api/user/business"],
    enabled: !!user,
  });

  if (isLoading) {
    return (
      <div className="container max-w-7xl mx-auto p-4 pb-nav-safe">
        <div className="flex items-center gap-2 mb-6">
          <Users className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">{t('myPeople.title')}</h1>
        </div>
        <Card>
          <CardContent className="py-12 text-center">
            <div className="animate-pulse">{t('common.loading')}</div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!businessData?.businessAccount) {
    return (
      <div className="container max-w-7xl mx-auto p-4 pb-nav-safe">
        <div className="flex items-center gap-2 mb-6">
          <Users className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">{t('myPeople.title')}</h1>
        </div>
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">{t('myPeople.businessAccountRequired')}</h3>
            <p className="text-muted-foreground mb-4">
              {t('myPeople.businessAccountRequiredDesc')}
            </p>
            <Button onClick={() => navigate("/business-setup")}>
              {t('myPeople.setUpBusiness')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container max-w-7xl mx-auto p-4 pb-nav-safe px-2 sm:px-4">
      <div className="flex items-center gap-4 mb-6">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate("/business-dashboard")}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex items-center gap-2">
          <Users className="h-6 w-6 text-primary" />
          <h1 className="text-2xl font-bold">{t('myPeople.title')}</h1>
        </div>
      </div>

      <MyPeopleTabContent businessAccount={businessData.businessAccount} />
    </div>
  );
}
