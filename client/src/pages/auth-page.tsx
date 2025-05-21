import { useEffect, useState, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { insertUserSchema, userRoleEnum } from "@shared/schema";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Building2, User, Mail, Lock, Facebook, LogIn, UserPlus, AlertCircle } from "lucide-react";
import { 
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { SocialLoginButton } from "@/components/ui/social-login-button";
import { auth, resetPassword, googleProvider, facebookProvider } from "@/lib/firebase";
import { signInWithPopup } from "firebase/auth";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import inBonaireLogo from "../assets/inbonaire-logo.png";

const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

const registerSchema = insertUserSchema
  .extend({
    confirmPassword: z.string().min(1, "Confirm password is required"),
    role: z.enum(['CUSTOMER', 'BUSINESS']).default('CUSTOMER'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.infer<typeof registerSchema>;

export default function AuthPage() {
  const { user, loginMutation, registerMutation } = useAuth();
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState<"login" | "register">("login");
  const [resetPasswordEmail, setResetPasswordEmail] = useState("");
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [resetPasswordSuccess, setResetPasswordSuccess] = useState(false);
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const logoRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  // Redirect if already logged in
  useEffect(() => {
    if (user) {
      navigate("/");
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
  }, []);

  // Login form
  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
    },
  });

  const onLoginSubmit = (values: LoginValues) => {
    loginMutation.mutate(values);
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
    registerMutation.mutate(registerData);
  };

  // Handle social login
  const handleSocialLogin = async (provider: 'google' | 'facebook') => {
    try {
      const authProvider = provider === 'google' ? googleProvider : facebookProvider;
      await signInWithPopup(auth, authProvider);
      // Firebase auth state will be handled by the FirebaseAuthProvider
      toast({
        title: "Login Successful",
        description: `You've been signed in with ${provider === 'google' ? 'Google' : 'Facebook'}`,
        variant: "default",
      });
      navigate("/");
    } catch (error: any) {
      toast({
        title: "Login Failed",
        description: error.message || "Could not sign in with social account",
        variant: "destructive",
      });
      console.error("Social login error:", error);
    }
  };

  // Handle password reset
  const handleResetPassword = async () => {
    if (!resetPasswordEmail) {
      toast({
        title: "Email Required",
        description: "Please enter your email address",
        variant: "destructive",
      });
      return;
    }

    setIsResettingPassword(true);
    try {
      await resetPassword(resetPasswordEmail);
      setResetPasswordSuccess(true);
      toast({
        title: "Password Reset Email Sent",
        description: "Check your email for instructions to reset your password",
        variant: "default",
      });
    } catch (error: any) {
      toast({
        title: "Password Reset Failed",
        description: error.message || "Could not send password reset email",
        variant: "destructive",
      });
      console.error("Password reset error:", error);
    } finally {
      setIsResettingPassword(false);
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900 flex flex-col lg:flex-row">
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

        <Tabs
          defaultValue="login"
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "login" | "register")}
          className="w-full max-w-md mx-auto"
        >
          <TabsList className="grid w-full grid-cols-2 mb-6 bg-gray-100 dark:bg-gray-800">
            <TabsTrigger value="login" className="data-[state=active]:bg-white dark:data-[state=active]:bg-gray-700">Login</TabsTrigger>
            <TabsTrigger value="register" className="data-[state=active]:bg-white dark:data-[state=active]:bg-gray-700">Register</TabsTrigger>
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
                      <FormLabel>Username or Email</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter your username or email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={loginForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          placeholder="Enter your password"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  type="submit"
                  className="w-full relative overflow-hidden transition-all hover:shadow-md group"
                  disabled={loginMutation.isPending}
                >
                  <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white to-transparent opacity-0 group-hover:opacity-20 group-hover:animate-shimmer"></span>
                  {loginMutation.isPending ? "Logging in..." : "Login"}
                </Button>
              </form>
            </Form>

            {/* Password reset dialog */}
            <Dialog open={resetPasswordOpen} onOpenChange={setResetPasswordOpen}>
              <div className="mt-2 flex justify-end">
                <DialogTrigger asChild>
                  <Button variant="link" className="text-sm p-0">
                    Forgot password?
                  </Button>
                </DialogTrigger>
              </div>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Reset your password</DialogTitle>
                  <DialogDescription>
                    Enter your email address and we'll send you a link to reset your password.
                  </DialogDescription>
                </DialogHeader>
                {resetPasswordSuccess ? (
                  <div className="flex flex-col items-center py-6 text-center">
                    <div className="rounded-full bg-green-100 p-3 mb-4">
                      <Mail className="h-6 w-6 text-green-600" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2">Check your inbox</h3>
                    <p className="text-muted-foreground text-sm mb-4">
                      We've sent a password reset link to {resetPasswordEmail}
                    </p>
                    <Button onClick={() => setResetPasswordOpen(false)} className="mt-2">
                      Done
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center space-x-4 py-2">
                      <div className="grid flex-1 gap-2">
                        <Label htmlFor="reset-email">Email</Label>
                        <Input
                          id="reset-email"
                          type="email"
                          placeholder="Enter your email address"
                          value={resetPasswordEmail}
                          onChange={(e) => setResetPasswordEmail(e.target.value)}
                        />
                      </div>
                    </div>
                    <DialogFooter className="sm:justify-start">
                      <Button
                        type="button"
                        onClick={handleResetPassword}
                        disabled={isResettingPassword}
                        className="w-full sm:w-auto relative overflow-hidden group transition-all hover:shadow-md"
                      >
                        <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white to-transparent opacity-0 group-hover:opacity-20 group-hover:animate-shimmer"></span>
                        {isResettingPassword ? (
                          <div className="flex items-center">
                            <span className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                            <span>Sending...</span>
                          </div>
                        ) : (
                          "Send reset link"
                        )}
                      </Button>
                    </DialogFooter>
                  </>
                )}
              </DialogContent>
            </Dialog>

            {/* Social login buttons */}
            <div className="mt-6">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-gray-300 dark:border-gray-700" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white dark:bg-gray-900 px-2 text-muted-foreground dark:text-gray-400">Or continue with</span>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <SocialLoginButton
                  provider="google"
                  onClick={() => handleSocialLogin('google')}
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
                  Google
                </SocialLoginButton>
                <SocialLoginButton
                  provider="facebook"
                  onClick={() => handleSocialLogin('facebook')}
                >
                  <svg className="mr-2 h-4 w-4 text-[#1877F2]" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M9.19795 21.5H13.198V13.4901H16.8021L17.198 9.50977H13.198V7.5C13.198 6.94772 13.6457 6.5 14.198 6.5H17.198V2.5H14.198C11.4365 2.5 9.19795 4.73858 9.19795 7.5V9.50977H7.19795L6.80206 13.4901H9.19795V21.5Z" />
                  </svg>
                  Facebook
                </SocialLoginButton>
              </div>
            </div>

            <div className="mt-6 text-center">
              <p className="text-sm text-muted-foreground">
                Don't have an account?{" "}
                <Button
                  variant="link"
                  className="p-0"
                  onClick={() => setActiveTab("register")}
                >
                  Register
                </Button>
              </p>
            </div>
          </TabsContent>

          <TabsContent value="register">
            <Form {...registerForm}>
              <form
                onSubmit={registerForm.handleSubmit(onRegisterSubmit)}
                className="space-y-4"
              >
                <FormField
                  control={registerForm.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <FormControl>
                        <Input placeholder="Choose a username" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={registerForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="Enter your email"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={registerForm.control}
                  name="fullName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name (Optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter your full name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={registerForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          placeholder="Create a password"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={registerForm.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Confirm Password</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          placeholder="Confirm your password"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={registerForm.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem className="space-y-3">
                      <FormLabel>Account Type</FormLabel>
                      <FormControl>
                        <RadioGroup
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                          className="flex flex-col space-y-2 sm:flex-row sm:space-y-0 sm:space-x-4"
                        >
                          <div className="flex items-center space-x-2 border rounded-md p-3 cursor-pointer hover:bg-gray-50 transition-colors flex-1">
                            <RadioGroupItem value="CUSTOMER" id="customer" />
                            <Label htmlFor="customer" className="flex items-center cursor-pointer">
                              <User className="h-5 w-5 mr-2 text-muted-foreground" />
                              <div>
                                <p className="font-medium">Customer</p>
                                <p className="text-sm text-muted-foreground">Browse local businesses and events</p>
                              </div>
                            </Label>
                          </div>
                          <div className="flex items-center space-x-2 border rounded-md p-3 cursor-pointer hover:bg-gray-50 transition-colors flex-1">
                            <RadioGroupItem value="BUSINESS" id="business" />
                            <Label htmlFor="business" className="flex items-center cursor-pointer">
                              <Building2 className="h-5 w-5 mr-2 text-muted-foreground" />
                              <div>
                                <p className="font-medium">Business</p>
                                <p className="text-sm text-muted-foreground">Manage your business profile and orders</p>
                              </div>
                            </Label>
                          </div>
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  type="submit"
                  className="w-full relative overflow-hidden transition-all hover:shadow-md group"
                  disabled={registerMutation.isPending}
                >
                  <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white to-transparent opacity-0 group-hover:opacity-20 group-hover:animate-shimmer"></span>
                  {registerMutation.isPending ? "Registering..." : "Register"}
                </Button>
              </form>
            </Form>

            {/* Social login buttons for registration */}
            <div className="mt-6">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-gray-300" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-2 text-muted-foreground">Or sign up with</span>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3">
                <SocialLoginButton
                  provider="google"
                  onClick={() => handleSocialLogin('google')}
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
                  Google
                </SocialLoginButton>
                <SocialLoginButton
                  provider="facebook"
                  onClick={() => handleSocialLogin('facebook')}
                >
                  <svg className="mr-2 h-4 w-4 text-[#1877F2]" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M9.19795 21.5H13.198V13.4901H16.8021L17.198 9.50977H13.198V7.5C13.198 6.94772 13.6457 6.5 14.198 6.5H17.198V2.5H14.198C11.4365 2.5 9.19795 4.73858 9.19795 7.5V9.50977H7.19795L6.80206 13.4901H9.19795V21.5Z" />
                  </svg>
                  Facebook
                </SocialLoginButton>
              </div>
            </div>

            <div className="mt-6 text-center">
              <p className="text-sm text-muted-foreground">
                Already have an account?{" "}
                <Button
                  variant="link"
                  className="p-0"
                  onClick={() => setActiveTab("login")}
                >
                  Login
                </Button>
              </p>
            </div>
          </TabsContent>
        </Tabs>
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
            
            <div className="grid grid-cols-2 gap-6 mb-8">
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