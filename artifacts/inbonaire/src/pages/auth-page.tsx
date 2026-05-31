import { useEffect, useState, useRef } from "react";
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { useAuth } from "@/hooks/use-auth";
import { useLocation, Link } from "wouter";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/use-language";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { userRoleEnum } from "@shared/schema";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Building2, User, Mail, Lock, LogIn, UserPlus, AlertCircle, CheckCircle2, X } from "lucide-react";
import { SocialLoginButton } from "@/components/ui/social-login-button";
import { auth, googleProvider } from "@/lib/firebase";
import { signInWithPopup } from "firebase/auth";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import inBonaireLogo from "@assets/White inbonaire Flmaingo _1762874808012.png";
import EnhancedRegistration from "@/components/enhanced-registration";

const loginSchema = z.object({
  username: z.string().min(1, "Username, email, or account ID is required"),
  password: z.string().min(1, "Password is required"),
  keepLoggedIn: z.boolean().default(false),
});

const registerSchema = z.object({
    username: z.string().min(1, "Username is required"),
    email: z.string().email("Valid email is required"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(1, "Confirm password is required"),
    fullName: z.string().optional(),
    role: z.enum(['CUSTOMER', 'BUSINESS']).default('CUSTOMER'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.infer<typeof registerSchema>;

export default function AuthPage() {
  useDocumentMeta({
    title: 'Sign In or Register',
    description: 'Log in or create your inBonaire account to order food, shop local, and explore Bonaire\'s best businesses and events.',
    ogUrl: 'https://inbonaire.com/auth',
    canonicalUrl: 'https://inbonaire.com/auth',
  });

  const { user, loginMutation, registerMutation } = useAuth();
  const [, navigate] = useLocation();
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<"login" | "register">("login");
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [selectedAccountType, setSelectedAccountType] = useState<'user' | 'business'>('user');
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [socialLoginError, setSocialLoginError] = useState<boolean>(false);
  const [pendingBusinessEmail, setPendingBusinessEmail] = useState<string | null>(null);
  const [isResendingVerification, setIsResendingVerification] = useState(false);
  const [verificationResent, setVerificationResent] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [devResendUrl, setDevResendUrl] = useState<string | null>(null);
  const resendCooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('verified') === 'true') {
      const isBusiness = params.get('accountType') === 'BUSINESS';
      window.history.replaceState({}, '', '/auth');
      if (isBusiness) {
        setActiveTab("login");
      }
      setTimeout(() => {
        toast({
          title: "Email Verified!",
          description: isBusiness
            ? "Your email is verified. Please log in below to access your business dashboard."
            : "Your email address has been successfully verified. You can now log in.",
        });
      }, 300);
    }
  }, []);

  useEffect(() => {
    if (user) {
      const businessRoles = ['BUSINESS', 'MANAGER', 'STAFF'];
      if (businessRoles.includes(user.role as string)) {
        navigate("/business-dashboard");
      } else {
        navigate("/");
      }
    }
  }, [user, navigate]);

  // Add logo animation effect
  useEffect(() => {
    const logoElement = logoRef.current;
    if (logoElement) {
      logoElement.classList.add("animate-logo-pulse");
      return () => {
        logoElement.classList.remove("animate-logo-pulse");
      };
    }
    return undefined;
  }, []);

  // Login form
  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
      keepLoggedIn: false,
    },
  });

  const onLoginSubmit = (values: LoginValues) => {
    setUnverifiedEmail(null);
    setSocialLoginError(false);
    setVerificationResent(false);
    loginMutation.mutate(values, {
      onError: (error: Error) => {
        // Parse structured error body — apiRequest throws with raw response text as message
        let parsed: any = {};
        try { parsed = JSON.parse(error.message); } catch { /* leave empty */ }

        if (parsed?.code === 'SOCIAL_ACCOUNT_NO_PASSWORD' || error.message.includes('SOCIAL_ACCOUNT_NO_PASSWORD')) {
          setSocialLoginError(true);
          return;
        }

        if (!parsed?.code && !error.message.includes('EMAIL_NOT_VERIFIED')) return;
        // Extract the canonical email for the resend banner
        let canonicalEmail = values.username;
        if (parsed?.email) canonicalEmail = parsed.email;
        setUnverifiedEmail(canonicalEmail);
      },
    });
  };

  useEffect(() => {
    return () => {
      if (resendCooldownRef.current) clearInterval(resendCooldownRef.current);
    };
  }, []);

  const startResendCooldown = (seconds: number) => {
    if (resendCooldownRef.current) clearInterval(resendCooldownRef.current);
    setResendCooldown(seconds);
    resendCooldownRef.current = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(resendCooldownRef.current!);
          resendCooldownRef.current = null;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleResendVerification = async () => {
    if (!unverifiedEmail || resendCooldown > 0) return;
    setIsResendingVerification(true);
    setDevResendUrl(null);
    try {
      const response = await fetch('/api/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: unverifiedEmail }),
      });
      if (response.status === 429) {
        const data = await response.json().catch(() => ({}));
        startResendCooldown(data.retryAfter ?? 60);
        return;
      }
      const data = await response.json().catch(() => ({}));
      if (data?.devVerifyUrl) setDevResendUrl(data.devVerifyUrl);
      setVerificationResent(true);
      startResendCooldown(60);
    } catch {
      // silently ignore network errors — do NOT start cooldown so the user can retry
    } finally {
      setIsResendingVerification(false);
    }
  };

  // Register form
  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
      fullName: "",
    },
  });

  const onRegisterSubmit = (values: RegisterValues) => {
    // Remove confirmPassword as it's not in the API schema
    const { confirmPassword, ...registerData } = values;
    registerMutation.mutate({
      username: registerData.username,
      email: registerData.email,
      password: registerData.password,
      fullName: registerData.fullName,
    });
  };

  // Handle Google login
  const handleGoogleLogin = async () => {
    if (!googleProvider) {
      toast({
        title: 'Google sign-in unavailable',
        description: 'Google sign-in is not configured for this app. Please contact support.',
        variant: 'destructive',
      });
      return;
    }
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const idToken = await result.user.getIdToken();
      
      const response = await fetch('/api/auth/social-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ idToken, provider: 'google' }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Backend authentication failed');
      }

      const userData = await response.json();
      // Response shape is { user: { role, ... }, profileComplete }
      const userRole: string | undefined = userData?.user?.role ?? userData?.role;
      const profileComplete: boolean = userData?.profileComplete !== false;

      // First-time Google users need to finish their profile before entering the app
      if (!profileComplete) {
        window.location.href = '/complete-profile';
        return;
      }

      toast({
        title: t('toasts.loginSuccessful'),
        description: `${t('toasts.signedInWith')} Google`,
        variant: "default",
      });

      const businessRoles = ['BUSINESS', 'MANAGER', 'STAFF'];
      window.location.href = businessRoles.includes(userRole ?? '') ? '/business-dashboard' : '/';
    } catch (error: any) {
      // Silently ignore user-cancelled sign-in — no toast needed
      if (
        error?.code === 'auth/popup-closed-by-user' ||
        error?.code === 'auth/cancelled-popup-request'
      ) {
        return;
      }

      let description = error.message || t('common.somethingWentWrong');
      if (error?.code === 'auth/popup-blocked') {
        description = 'Your browser blocked the sign-in popup. Please allow popups for this site and try again.';
      } else if (error?.code === 'auth/unauthorized-domain') {
        description = 'Google sign-in is not enabled for this domain. To fix: go to Firebase Console → Authentication → Settings → Authorized domains and add this site\'s domain.';
      } else if (error?.code === 'auth/network-request-failed') {
        description = 'Network error. Please check your connection and try again.';
      } else if (error?.code === 'auth/operation-not-allowed') {
        description = 'Google sign-in is not enabled for this app. Please contact support.';
      }

      toast({
        title: t('toasts.loginFailed'),
        description,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col lg:flex-row pb-nav-safe overflow-x-hidden">
      <div className="lg:w-1/2 p-8 flex flex-col justify-center">
        <div className="flex flex-col items-center justify-center mb-8 group" ref={logoRef}>
          <img 
            src={inBonaireLogo} 
            alt="inBonaire Logo" 
            className="h-32 w-32 transition-transform duration-300 group-hover:scale-110" 
          />
          <h1 className="mt-4 text-2xl font-bold text-amber-500 relative">
            <span className="relative inline-block">
              inBonaire
              <span className="absolute -bottom-2 left-0 w-0 h-1 bg-amber-500 rounded-full transition-all duration-500 group-hover:animate-underline-grow"></span>
            </span>
          </h1>
        </div>

        {/* Post-business-registration: verify email guidance */}
        {pendingBusinessEmail && (
          <div className="w-full max-w-md mx-auto mb-5 rounded-lg border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/20 dark:border-emerald-700 p-4 text-sm">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
              <div className="flex-1">
                <p className="font-semibold text-emerald-800 dark:text-emerald-300">Your business account is ready — one step left</p>
                <p className="text-emerald-700 dark:text-emerald-400 mt-1">
                  We sent a verification link to <span className="font-medium">{pendingBusinessEmail}</span>. Click it, then come back here to log in — you'll land straight on your business dashboard.
                </p>
                <ol className="mt-2 space-y-0.5 text-emerald-700 dark:text-emerald-400 list-decimal list-inside">
                  <li>Check your inbox (and spam folder)</li>
                  <li>Click the verification link</li>
                  <li>Log in below — you'll go straight to your dashboard</li>
                </ol>
              </div>
              <button
                type="button"
                onClick={() => setPendingBusinessEmail(null)}
                className="text-emerald-500 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-200 shrink-0"
                aria-label="Dismiss"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <Tabs
          defaultValue="login"
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "login" | "register")}
          className="w-full max-w-md mx-auto"
        >
          <TabsList className="grid w-full grid-cols-2 mb-6 bg-muted">
            <TabsTrigger value="login" className="data-[state=active]:bg-background text-foreground data-[state=active]:text-foreground truncate">{t('auth.loginTab', 'Login')}</TabsTrigger>
            <TabsTrigger value="register" className="data-[state=active]:bg-background text-foreground data-[state=active]:text-foreground truncate">{t('auth.registerTab', 'Register')}</TabsTrigger>
          </TabsList>

          <TabsContent value="login">
            <Form {...loginForm}>
              <form
                onSubmit={loginForm.handleSubmit(onLoginSubmit)}
                className="space-y-4"
              >
                <FormField
                  control={loginForm.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-foreground font-medium">{t('auth.usernameOrEmail', 'Username, Email, or Account ID')}</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder={t('auth.usernameOrEmailPlaceholder', 'Enter username, email, or account ID')} 
                          {...field} 
                          data-testid="input-login-identifier"
                          className="text-foreground placeholder:text-muted-foreground bg-background border-border"
                        />
                      </FormControl>
                      <FormMessage className="text-red-600 dark:text-red-400" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={loginForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-foreground font-medium">{t('auth.password', 'Password')}</FormLabel>
                      <FormControl>
                        <PasswordInput
                          placeholder={t('auth.passwordPlaceholder', 'Enter your password')}
                          {...field}
                          className="text-foreground placeholder:text-muted-foreground bg-background border-border"
                        />
                      </FormControl>
                      <FormMessage className="text-red-600 dark:text-red-400" />
                    </FormItem>
                  )}
                />

                  <FormField
                    control={loginForm.control}
                    name="keepLoggedIn"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                        <FormControl>
                          <input
                            type="checkbox"
                            checked={field.value}
                            onChange={field.onChange}
                            className="mt-1"
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel className="text-sm font-normal cursor-pointer text-foreground">
                            {t('auth.keepLoggedIn', 'Keep me logged in for 30 days')}
                          </FormLabel>
                        </div>
                      </FormItem>
                    )}
                  />
                
                <Button
                  type="submit"
                  className="w-full relative overflow-hidden transition-all hover:shadow-md group"
                  disabled={loginMutation.isPending}
                >
                  <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white to-transparent opacity-0 group-hover:opacity-20 group-hover:animate-shimmer"></span>
                  {loginMutation.isPending ? t('auth.loggingIn', 'Logging in...') : t('auth.loginTab', 'Login')}
                </Button>
              </form>
            </Form>

            {/* Social account — password login not available */}
            {socialLoginError && (
              <div className="mt-3 rounded-md border border-blue-300 bg-blue-50 dark:bg-blue-950/20 dark:border-blue-700 p-3 text-sm">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
                  <div className="flex-1">
                    <p className="font-medium text-blue-800 dark:text-blue-300">{t('auth.signedUpWithGoogle', 'You signed up with Google')}</p>
                    <p className="text-blue-700 dark:text-blue-400 mt-0.5">
                      {t('auth.googleAccountNoPassword', "This account doesn't have a password. Use Continue with Google below to sign in.")}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Email verification required banner */}
            {unverifiedEmail && (
              <div className="mt-3 rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-700 p-3 text-sm">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                  <div className="flex-1">
                    <p className="font-medium text-amber-800 dark:text-amber-300">{t('auth.emailVerificationRequired', 'Email verification required')}</p>
                    <p className="text-amber-700 dark:text-amber-400 mt-0.5">
                      {t('auth.checkInboxVerify', 'Please check your inbox and click the verification link before logging in.')}
                    </p>
                    {verificationResent && resendCooldown === 0 ? (
                      <p className="mt-2 text-green-700 dark:text-green-400 font-medium">
                        {t('auth.verificationResent', 'Verification email resent — please check your inbox.')}
                      </p>
                    ) : (
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        className="mt-1 h-auto p-0 text-amber-800 dark:text-amber-300 underline disabled:no-underline disabled:opacity-60"
                        onClick={handleResendVerification}
                        disabled={isResendingVerification || resendCooldown > 0}
                      >
                        {isResendingVerification
                          ? t('auth.sending', 'Sending...')
                          : resendCooldown > 0
                          ? `${t('auth.resendVerificationEmail', 'Resend verification email')} (${resendCooldown}s)`
                          : t('auth.resendVerificationEmail', 'Resend verification email')}
                      </Button>
                    )}
                    {devResendUrl && (
                      <div className="mt-2 rounded border border-amber-400 bg-amber-100 dark:bg-amber-900/30 p-2">
                        <p className="text-xs font-semibold text-amber-900 dark:text-amber-200 mb-1">⚠ Dev mode — email not sent. Use this link:</p>
                        <a href={devResendUrl} className="text-xs break-all text-amber-800 dark:text-amber-300 underline hover:text-amber-950">
                          {devResendUrl}
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Forgot password link */}
            <div className="mt-2 flex justify-end">
              <Link href="/forgot-password">
                <Button variant="link" className="text-sm p-0">
                  Forgot password?
                </Button>
              </Link>
            </div>
            
            {/* Social login buttons */}
            <div className="mt-6">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-2 text-muted-foreground font-medium">{t('auth.orContinueWith', 'Or continue with')}</span>
                </div>
              </div>

              <div className="mt-6 flex justify-center">
                <SocialLoginButton
                  provider="google"
                  onClick={handleGoogleLogin}
                  disabled={!googleProvider}
                  disabledReason={t('auth.googleNotConfigured', 'Google sign-in is not configured. Contact the site administrator.')}
                >
                  <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
                    <path
                      d="M12.0003 4.75C13.7703 4.75 15.3553 5.36002 16.6053 6.54998L20.0303 3.125C17.9502 1.19 15.2353 0 12.0003 0C7.31028 0 3.25526 2.69 1.28027 6.60998L5.27028 9.70498C6.21525 6.86002 8.87028 4.75 12.0003 4.75Z"
                      fill="#EA4335"
                    />
                    <path
                      d="M23.49 12.275C23.49 11.49 23.415 10.73 23.3 10H12V14.51H18.47C18.18 15.99 17.34 17.25 16.08 18.1L19.945 21.1C22.2 19.01 23.49 15.92 23.49 12.275Z"
                      fill="#4285F4"
                    />
                    <path
                      d="M5.26498 14.2949C5.02498 13.5699 4.88501 12.7999 4.88501 11.9999C4.88501 11.1999 5.01998 10.4299 5.26498 9.7049L1.275 6.60986C0.46 8.22986 0 10.0599 0 11.9999C0 13.9399 0.46 15.7699 1.28 17.3899L5.26498 14.2949Z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M12.0004 24.0001C15.2404 24.0001 17.9654 22.935 19.9454 21.095L16.0804 18.095C15.0054 18.82 13.6204 19.25 12.0004 19.25C8.87537 19.25 6.22034 17.14 5.27037 14.295L1.28033 17.39C3.25033 21.31 7.31033 24.0001 12.0004 24.0001Z"
                      fill="#34A853"
                    />
                  </svg>
                  {t('auth.continueWithGoogle', 'Continue with Google')}
                </SocialLoginButton>
              </div>
            </div>

            <div className="mt-6 text-center">
              <p className="text-sm text-muted-foreground">
                {t('auth.noAccount', "Don't have an account?")}{" "}
                <Button
                  variant="link"
                  className="p-0 text-primary hover:text-primary/80"
                  onClick={() => setActiveTab("register")}
                >
                  {t('auth.register', 'Register')}
                </Button>
              </p>
            </div>
          </TabsContent>

          <TabsContent value="register">
            <div className="space-y-6">
              {/* Account Type Selection */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-center text-foreground">{t('auth.chooseAccountType', 'Choose Account Type')}</h3>

                {/* User Account Button */}
                <Button
                  variant="outline"
                  className="w-full h-16 flex flex-col items-center justify-center gap-2 border-2 border-border hover:border-primary hover:bg-primary/5 bg-background"
                  onClick={() => {
                    setSelectedAccountType('user');
                    setRegistrationOpen(true);
                  }}
                >
                  <User className="h-6 w-6 text-primary" />
                  <div className="text-center">
                    <div className="font-medium text-foreground">{t('auth.userAccount', 'User Account')}</div>
                    <div className="text-xs text-muted-foreground">{t('auth.userAccountDesc', 'Personal account for customers')}</div>
                  </div>
                </Button>

                {/* Business Account Button */}
                <Button
                  variant="outline" 
                  className="w-full h-auto py-4 flex flex-col items-center justify-center gap-2 border-2 hover:border-primary hover:bg-primary/5"
                  onClick={() => {
                    setSelectedAccountType('business');
                    setRegistrationOpen(true);
                  }}
                >
                  <Building2 className="h-6 w-6 text-primary" />
                  <div className="text-center">
                    <div className="font-medium">{t('auth.businessAccount', 'Business Account')}</div>
                    <div className="text-xs text-muted-foreground">{t('auth.businessAccountDesc', 'Business account for local entrepreneurs')}</div>
                  </div>
                </Button>
              </div>

              <div className="mt-6 text-center">
                <p className="text-sm text-muted-foreground">
                  {t('auth.alreadyHaveAccount', 'Already have an account?')}{" "}
                  <Button
                    variant="link"
                    className="p-0 text-primary hover:text-primary/80"
                    onClick={() => setActiveTab("login")}
                  >
                    {t('auth.loginTab', 'Login')}
                  </Button>
                </p>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        {/* Enhanced Registration Dialog */}
        <EnhancedRegistration
          isOpen={registrationOpen}
          onClose={() => setRegistrationOpen(false)}
          accountType={selectedAccountType}
          onVerificationRequired={(email) => {
            setRegistrationOpen(false);
            if (selectedAccountType === 'business') {
              setPendingBusinessEmail(email);
            }
          }}
        />
      </div>

      <div className="hidden lg:block lg:w-1/2 bg-primary">
        <div className="h-full flex flex-col justify-center items-center text-white p-8">
          <div className="max-w-md text-center">
            <h2 className="text-3xl font-bold mb-4">
              One App for All Your Bonaire Needs
            </h2>
            <p className="text-lg mb-6">
              Whether you're a visitor exploring Bonaire or a local business owner,
              inBonaire provides everything you need in one convenient app.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
              <div className="text-left">
                <h3 className="text-xl font-semibold mb-3 flex items-center">
                  <User className="mr-2 h-5 w-5" /> For Customers
                </h3>
                <ul className="space-y-2">
                  <li className="flex items-center">
                    <span className="mr-2 text-amber-300">✓</span> Find restaurants and local cuisine
                  </li>
                  <li className="flex items-center">
                    <span className="mr-2 text-amber-300">✓</span> Discover events and activities
                  </li>
                  <li className="flex items-center">
                    <span className="mr-2 text-amber-300">✓</span> Explore shops and services
                  </li>
                  <li className="flex items-center">
                    <span className="mr-2 text-amber-300">✓</span> Save favorites for easy access
                  </li>
                </ul>
              </div>

              <div className="text-left">
                <h3 className="text-xl font-semibold mb-3 flex items-center">
                  <Building2 className="mr-2 h-5 w-5" /> For Business Owners
                </h3>
                <ul className="space-y-2">
                  <li className="flex items-center">
                    <span className="mr-2 text-amber-300">✓</span> Manage your business profile
                  </li>
                  <li className="flex items-center">
                    <span className="mr-2 text-amber-300">✓</span> Process customer orders
                  </li>
                  <li className="flex items-center">
                    <span className="mr-2 text-amber-300">✓</span> Handle payments securely
                  </li>
                  <li className="flex items-center">
                    <span className="mr-2 text-amber-300">✓</span> Track business analytics
                  </li>
                </ul>
              </div>
            </div>

            <div className="inline-block border-2 border-white px-6 py-3 rounded-lg">
              Join our community today!
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}