import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FcGoogle } from "react-icons/fc";
import { FaFacebook } from "react-icons/fa";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { signInWithGoogle, signInWithGooglePopup, signInWithFacebook, signInWithFacebookPopup, handleRedirectResult, getCurrentUserIdToken } from "@/lib/firebase";
import { apiRequest } from "@/lib/queryClient";

export function BusinessAuth() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { t } = useLanguage();

  // Handle redirect results from Firebase authentication
  useEffect(() => {
    async function checkRedirectResult() {
      try {
        setIsLoading(true);
        const result = await handleRedirectResult();
        
        if (result?.user) {
          // User successfully authenticated with Firebase
          const idToken = await result.user.getIdToken();
          await authenticateWithServer(idToken);
        }
      } catch (err) {
        console.error("Authentication error:", err);
        setError(t("business.auth.error"));
      } finally {
        setIsLoading(false);
      }
    }
    
    checkRedirectResult();
  }, []);

  // Function to authenticate with our server
  async function authenticateWithServer(idToken: string) {
    try {
      // Use fetch directly since apiRequest may have different parameter expectations
      const response = await fetch("/api/auth/business", {
        method: "POST",
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ idToken })
      });
      
      if (response.ok) {
        const data = await response.json();
        toast({
          title: t("business.auth.success"),
          description: t("business.auth.welcomeMessage").replace('{name}', data.user.fullName || data.user.username),
        });
        
        // Redirect to business dashboard
        navigate("/business/dashboard");
      } else {
        const errorData = await response.json();
        setError(errorData.message || t("business.auth.serverError"));
      }
    } catch (err) {
      console.error("Server authentication error:", err);
      setError(t("business.auth.serverError"));
    }
  }

  // Handle Google Sign-In
  const handleGoogleSignIn = async (usePopup = false) => {
    try {
      setIsLoading(true);
      setError(null);
      
      if (usePopup) {
        const result = await signInWithGooglePopup();
        if (result.user) {
          const idToken = await result.user.getIdToken();
          await authenticateWithServer(idToken);
        }
      } else {
        await signInWithGoogle();
      }
    } catch (err) {
      console.error("Google sign-in error:", err);
      setError(t("business.auth.googleError"));
      setIsLoading(false);
    }
  };

  // Handle Facebook Sign-In
  const handleFacebookSignIn = async (usePopup = false) => {
    try {
      setIsLoading(true);
      setError(null);
      
      if (usePopup) {
        const result = await signInWithFacebookPopup();
        if (result.user) {
          const idToken = await result.user.getIdToken();
          await authenticateWithServer(idToken);
        }
      } else {
        await signInWithFacebook();
      }
    } catch (err) {
      console.error("Facebook sign-in error:", err);
      setError(t("business.auth.facebookError"));
      setIsLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader>
        <CardTitle>{t("business.auth.title")}</CardTitle>
        <CardDescription>{t("business.auth.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center p-8">
            <Spinner size="lg" />
          </div>
        ) : (
          <>
            {error && (
              <Alert variant="destructive" className="mb-4">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            
            <Tabs defaultValue="signin" className="w-full">
              <TabsList className="grid grid-cols-2 mb-4">
                <TabsTrigger value="signin">{t("business.auth.signIn")}</TabsTrigger>
                <TabsTrigger value="signup">{t("business.auth.signUp")}</TabsTrigger>
              </TabsList>
              
              <TabsContent value="signin" className="space-y-4">
                <Button 
                  variant="outline" 
                  className="w-full justify-start gap-2" 
                  onClick={() => handleGoogleSignIn(false)}
                >
                  <FcGoogle className="text-xl" />
                  {t("business.auth.continueWithGoogle")}
                </Button>
                
                <Button 
                  variant="outline" 
                  className="w-full justify-start gap-2 bg-[#4267B2] text-white hover:bg-[#365899] hover:text-white" 
                  onClick={() => handleFacebookSignIn(false)}
                >
                  <FaFacebook className="text-xl text-white" />
                  {t("business.auth.continueWithFacebook")}
                </Button>
              </TabsContent>
              
              <TabsContent value="signup" className="space-y-4">
                <p className="text-sm text-muted-foreground mb-4">
                  {t("business.auth.signUpDescription")}
                </p>
                
                <Button 
                  variant="outline" 
                  className="w-full justify-start gap-2" 
                  onClick={() => handleGoogleSignIn(true)}
                >
                  <FcGoogle className="text-xl" />
                  {t("business.auth.signUpWithGoogle")}
                </Button>
                
                <Button 
                  variant="outline" 
                  className="w-full justify-start gap-2 bg-[#4267B2] text-white hover:bg-[#365899] hover:text-white" 
                  onClick={() => handleFacebookSignIn(true)}
                >
                  <FaFacebook className="text-xl text-white" />
                  {t("business.auth.signUpWithFacebook")}
                </Button>
              </TabsContent>
            </Tabs>
          </>
        )}
      </CardContent>
      <CardFooter className="flex flex-col space-y-2">
        <p className="text-sm text-muted-foreground">
          {t("business.auth.termsNotice")}
        </p>
      </CardFooter>
    </Card>
  );
}