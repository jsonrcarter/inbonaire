import * as React from "react";
import { BusinessAuthForm } from "@/components/business/auth/business-auth";
import { useLanguage } from "@/hooks/use-language";

const BusinessAuth: React.FC = () => {
  const { t } = useLanguage();
  
  return (
    <div className="container p-4 mx-auto mb-20">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold">{t('business.auth.pageTitle')}</h1>
        <p className="mt-2 text-muted-foreground">
          {t('business.auth.pageDescription')}
        </p>
      </div>
      
      <BusinessAuthForm />
      
      <div className="mt-12 text-center">
        <h2 className="text-xl font-semibold mb-4">{t('business.auth.benefitsTitle')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-4 border rounded-lg shadow-sm">
            <h3 className="font-medium text-lg mb-2">{t('business.auth.benefit1Title')}</h3>
            <p className="text-sm text-muted-foreground">{t('business.auth.benefit1Description')}</p>
          </div>
          <div className="p-4 border rounded-lg shadow-sm">
            <h3 className="font-medium text-lg mb-2">{t('business.auth.benefit2Title')}</h3>
            <p className="text-sm text-muted-foreground">{t('business.auth.benefit2Description')}</p>
          </div>
          <div className="p-4 border rounded-lg shadow-sm">
            <h3 className="font-medium text-lg mb-2">{t('business.auth.benefit3Title')}</h3>
            <p className="text-sm text-muted-foreground">{t('business.auth.benefit3Description')}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BusinessAuth;