import * as React from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { useLocation, Link } from 'wouter';

export function BusinessAuthForm() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  // Shared state
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = React.useState<string | null>(null);
  const [isResendingVerification, setIsResendingVerification] = React.useState(false);
  const [verificationResent, setVerificationResent] = React.useState(false);
  const [resendCooldown, setResendCooldown] = React.useState(0);
  const resendCooldownRef = React.useRef<ReturnType<typeof setInterval> | null>(null);

  // Sign-up only state
  const [name, setName] = React.useState('');
  const [username, setUsername] = React.useState('');
  const [termsAccepted, setTermsAccepted] = React.useState(false);

  // Sign in using the standard backend login — same as every other account.
  // This ensures the password stored in the DB matches what the user types,
  // so the My Business settings gate always works with the same credentials.
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email || !password) {
      toast({
        title: t('error'),
        description: t('business.auth.allFieldsRequired'),
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    setUnverifiedEmail(null);
    setVerificationResent(false);

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username: email, password }),
      });

      if (!response.ok) {
        if (response.status === 403) {
          const data = await response.json().catch(() => ({}));
          if (data.code === 'EMAIL_NOT_VERIFIED') {
            // Use the canonical email returned by the server (user may have typed the username field).
            setUnverifiedEmail(data.email || email);
            return;
          }
        }
        const text = await response.text();
        throw new Error(text || 'Login failed');
      }

      const user = await response.json();

      if (user.role !== 'BUSINESS' && user.role !== 'SUPERADMIN') {
        toast({
          title: t('error'),
          description: 'This account does not have business access. Please register a business account.',
          variant: "destructive"
        });
        // Log out the non-business session we just created
        await fetch('/api/logout', { method: 'POST', credentials: 'include' });
        return;
      }

      toast({
        title: t('success'),
        description: t('business.auth.signInSuccess'),
      });
      setLocation('/business-dashboard');
    } catch (error: any) {
      toast({
        title: t('error'),
        description: error.message === 'Invalid credentials'
          ? 'Incorrect email or password.'
          : (error.message || t('business.auth.signInFailed')),
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  // Sign up by creating a user account directly in the DB, then redirecting
  // to the business setup page to complete the business profile.
  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name || !username || !email || !password) {
      toast({
        title: t('error'),
        description: t('business.auth.allFieldsRequired'),
        variant: "destructive"
      });
      return;
    }

    if (!termsAccepted) {
      toast({
        title: t('error'),
        description: t('legal.agreeMustAccept', 'You must accept the Terms of Service and Privacy Policy to continue.'),
        variant: "destructive"
      });
      return;
    }

    if (password.length < 8) {
      toast({
        title: t('error'),
        description: 'Password must be at least 8 characters.',
        variant: "destructive"
      });
      return;
    }

    setLoading(true);

    try {
      // Step 1: Register the user account
      const registerRes = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username, email, password, fullName: name }),
      });

      if (!registerRes.ok) {
        const text = await registerRes.text();
        throw new Error(text || 'Registration failed');
      }

      toast({
        title: t('success'),
        description: 'Account created! Check your email and click the verification link, then sign in to complete your business profile.',
      });
      // Do not redirect — user has no session until they verify and log in.
    } catch (error: any) {
      toast({
        title: t('error'),
        description: error.message || t('business.auth.signUpFailed'),
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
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
      setVerificationResent(true);
      startResendCooldown(60);
    } catch {
      // silently ignore network errors — do NOT start cooldown so the user can retry
    } finally {
      setIsResendingVerification(false);
    }
  };

  return (
    <Card className="w-full max-w-md mx-auto mt-8">
      <CardHeader>
        <CardTitle>{t('business.auth.title')}</CardTitle>
        <CardDescription>{t('business.auth.subtitle')}</CardDescription>
      </CardHeader>
      <Tabs defaultValue="login">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="login">{t('business.auth.signIn')}</TabsTrigger>
          <TabsTrigger value="register">{t('business.auth.signUp')}</TabsTrigger>
        </TabsList>

        {/* Login Tab */}
        <TabsContent value="login">
          <form onSubmit={handleSignIn}>
            <CardContent className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label htmlFor="email">{t('business.auth.email')}</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="email@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">{t('business.auth.password')}</Label>
                  <Button type="button" variant="link" size="sm" className="p-0 h-auto text-xs" onClick={() => setLocation('/forgot-password')}>
                    {t('business.auth.forgotPassword')}
                  </Button>
                </div>
                <PasswordInput
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </CardContent>
            <CardFooter className="flex-col space-y-4">
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? t('business.auth.loading') : t('business.auth.signIn')}
              </Button>
              {unverifiedEmail && (
                <div className="w-full rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-700 p-3 text-sm">
                  <p className="font-medium text-amber-800 dark:text-amber-300">Email verification required</p>
                  <p className="text-amber-700 dark:text-amber-400 mt-1">
                    Please check your inbox and click the verification link before logging in.
                  </p>
                  {verificationResent && resendCooldown === 0 ? (
                    <p className="mt-2 text-green-700 dark:text-green-400 font-medium">Verification email resent.</p>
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
                        ? 'Sending...'
                        : resendCooldown > 0
                        ? `Resend in ${resendCooldown}s`
                        : 'Resend verification email'}
                    </Button>
                  )}
                </div>
              )}
            </CardFooter>
          </form>
        </TabsContent>

        {/* Register Tab */}
        <TabsContent value="register">
          <form onSubmit={handleSignUp}>
            <CardContent className="space-y-4 pt-4">
              {/* Promotional Banner */}
              <div className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg p-4 mb-2" data-testid="promo-banner-signup">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-2xl">🎉</span>
                  <h4 className="font-semibold text-emerald-700 dark:text-emerald-400">{t('business.auth.freeTrialTitle') || 'Start Free Today!'}</h4>
                </div>
                <ul className="text-sm text-emerald-600 dark:text-emerald-300 space-y-1">
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span>
                    {t('business.auth.freeTrialBenefit1') || '1-month free trial period'}
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span>
                    {t('business.auth.freeTrialBenefit2') || '$30 Advertisement Credit on signup + $40 bonus with payout setup'}
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-emerald-500">✓</span>
                    {t('business.auth.freeTrialBenefit3') || 'No credit card required'}
                  </li>
                </ul>
              </div>

              <div className="space-y-2">
                <Label htmlFor="name">{t('business.auth.businessName') || 'Full Name'}</Label>
                <Input
                  id="name"
                  placeholder={t('business.auth.businessNamePlaceholder') || 'Your full name'}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="username">Username</Label>
                <Input
                  id="username"
                  placeholder="Choose a username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email-register">{t('business.auth.email')}</Label>
                <Input
                  id="email-register"
                  type="email"
                  placeholder="email@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password-register">{t('business.auth.password')}</Label>
                <PasswordInput
                  id="password-register"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">At least 8 characters. This is the password you will use to log in and access your settings.</p>
              </div>

              <div className="flex items-start gap-3 pt-1">
                <Checkbox
                  id="terms-business"
                  checked={termsAccepted}
                  onCheckedChange={(checked) => setTermsAccepted(checked === true)}
                  className="mt-0.5"
                />
                <label htmlFor="terms-business" className="text-sm text-muted-foreground leading-snug cursor-pointer">
                  {t('legal.agreeToTermsPrefix', 'I agree to the')}{' '}
                  <Link href="/terms" className="text-primary underline font-medium" target="_blank">
                    {t('legal.termsOfService', 'Terms of Service')}
                  </Link>
                  {' '}{t('legal.and', 'and')}{' '}
                  <Link href="/privacy" className="text-primary underline font-medium" target="_blank">
                    {t('legal.privacyPolicy', 'Privacy Policy')}
                  </Link>
                </label>
              </div>
            </CardContent>
            <CardFooter className="flex-col space-y-2">
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? t('business.auth.loading') : t('business.auth.createAccount')}
              </Button>
              <p className="text-xs text-center text-muted-foreground">
                After registering you will be taken to complete your business profile.
              </p>
            </CardFooter>
          </form>
        </TabsContent>
      </Tabs>
    </Card>
  );
}
