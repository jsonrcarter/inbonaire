import { useEffect } from "react";
import { useLocation } from "wouter";
import { BusinessAuth } from "@/components/business/auth/business-auth";
import { isAuthenticated } from "@/lib/firebase";
import { useLanguage } from "@/hooks/use-language";

export default function BusinessAuthPage() {
  const [, navigate] = useLocation();
  const { t } = useLanguage();

  // Redirect to dashboard if already logged in
  useEffect(() => {
    if (isAuthenticated()) {
      navigate("/business/dashboard");
    }
  }, [navigate]);

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold mb-2">{t("business.authPage.title")}</h1>
        <p className="text-muted-foreground max-w-md mx-auto">
          {t("business.authPage.subtitle")}
        </p>
      </div>
      
      <BusinessAuth />
      
      <div className="mt-8 text-center">
        <p className="text-sm text-muted-foreground">
          {t("business.authPage.consumerAccountPrompt")}{" "}
          <a href="/login" className="text-primary hover:underline">
            {t("business.authPage.loginHere")}
          </a>
        </p>
      </div>
    </div>
  );
}