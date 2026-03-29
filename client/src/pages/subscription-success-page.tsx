import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle, Calendar, Award, TrendingUp } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";

const SubscriptionSuccessPage = () => {
  const [, setLocation] = useLocation();
  const [plan, setPlan] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const { t } = useLanguage();

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const planId = searchParams.get('plan');
    if (planId) setPlan(planId);
    const timer = setTimeout(() => setLoading(false), 1500);
    return () => clearTimeout(timer);
  }, []);

  const getPlanDetails = () => {
    switch (plan) {
      case 'daily-special':
        return {
          name: 'Daily Special',
          duration: '24 hours',
          icon: <Calendar className="h-6 w-6 text-primary" />,
          features: ['Top of category listing for 24 hours', 'Featured in "Daily Picks" section']
        };
      case 'weekly-special':
        return {
          name: 'Weekly Special',
          duration: '7 days',
          icon: <Award className="h-6 w-6 text-primary" />,
          features: ['Top of category listing for 7 days', 'Featured in "Weekly Specials" section', 'Custom promotional badge']
        };
      case 'monthly-promotion':
        return {
          name: 'Monthly Promotion',
          duration: '30 days',
          icon: <TrendingUp className="h-6 w-6 text-primary" />,
          features: ['Top of category listing for 30 days', 'Featured in all promotional sections', 'Social media promotion', 'Advanced analytics']
        };
      default:
        return {
          name: 'Subscription Plan',
          duration: 'Active',
          icon: <Award className="h-6 w-6 text-primary" />,
          features: ['Premium visibility', 'Enhanced promotion']
        };
    }
  };

  const planDetails = getPlanDetails();

  return (
    <div className="min-h-screen bg-gray-50 pb-nav-safe">
      <AppHeader title={t('business.subscription.subscriptionActivated')} showBackButton />

      <div className="container max-w-md mx-auto py-6 px-4">
        <Card>
          <CardHeader className="text-center">
            {loading ? (
              <div className="flex justify-center">
                <Loader2 className="h-12 w-12 text-primary animate-spin" />
              </div>
            ) : (
              <div className="flex justify-center">
                <CheckCircle className="h-16 w-16 text-green-500" />
              </div>
            )}
            <CardTitle className="mt-4 text-xl">
              {loading ? t('business.subscription.activating') : t('business.subscription.activated')}
            </CardTitle>
            <CardDescription>
              {loading
                ? t('business.subscription.waitSetup')
                : `${planDetails.name} ${t('business.subscription.isNowActive')}.`}
            </CardDescription>
          </CardHeader>

          {!loading && (
            <>
              <CardContent>
                <div className="p-4 bg-green-50 rounded-md my-4">
                  <div className="flex items-center justify-center mb-3">
                    {planDetails.icon}
                    <span className="ml-2 font-semibold">{planDetails.name}</span>
                  </div>
                  <p className="text-green-800 font-medium text-center">
                    {t('business.subscription.activeFor')} {planDetails.duration}
                  </p>
                </div>

                <div className="mt-6">
                  <h3 className="font-medium mb-2 text-sm text-gray-600">{t('business.subscription.planIncludes')}</h3>
                  <ul className="space-y-2">
                    {planDetails.features.map((feature, index) => (
                      <li key={index} className="flex items-start text-sm">
                        <CheckCircle className="h-4 w-4 text-green-500 mr-2 flex-shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 text-xs text-gray-500 text-center">
                  {t('business.subscription.confirmationSentEmail')}
                </div>
              </CardContent>

              <CardFooter className="flex flex-col space-y-3">
                <Button
                  className="w-full"
                  onClick={() => setLocation('/business-dashboard')}
                >
                  {t('business.subscription.goToDashboard')}
                </Button>

                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setLocation('/my-business?tab=settings')}
                >
                  {t('business.subscription.manage')}
                </Button>
              </CardFooter>
            </>
          )}
        </Card>
      </div>
    </div>
  );
};

export default SubscriptionSuccessPage;
