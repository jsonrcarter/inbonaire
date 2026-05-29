import { useState, useEffect, useCallback, useRef } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { 
  User, 
  Building2, 
  Mail, 
  Lock, 
  Phone, 
  MapPin,
  ChevronLeft,
  ChevronRight,
  X,
  CreditCard,
  Globe,
  Sparkles,
  Shield,
  CheckCircle2,
  Package,
  Users,
  Utensils,
  Calendar,
  Clock,
  Store,
  LayoutDashboard,
  BadgeCheck,
  Fingerprint
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { BusinessTypeSelector, SubCategorySelector } from "@/components/business-type-selector";
import { TermsDialog } from "@/components/terms-dialog";
import { PrivacyDialog } from "@/components/privacy-dialog";
import { PRICING } from "@shared/pricing";

// App is now focused only on Bonaire - location is fixed

// Languages with native names
const languages = [
  { code: "en", name: "English", native: "English" },
  { code: "es", name: "Spanish", native: "Español" },
  { code: "nl", name: "Dutch", native: "Nederlands" },
  { code: "pap", name: "Papiamento", native: "Papiamentu" },
];

// Step schemas
const step1Schema = z.object({
  accountId: z.string().regex(/^\d{1,6}$/, "Account ID must be 1–6 digits").optional().or(z.literal("")),
  username: z.string().min(3, "Username must be at least 3 characters").max(20, "Username must be less than 20 characters"),
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

const step2Schema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters"),
  phoneNumber: z.string().min(10, "Please enter a valid phone number"),
  dateOfBirth: z.string().min(1, "Please enter your date of birth").refine((val) => {
    const date = new Date(val);
    const now = new Date();
    const minAge = new Date(now.getFullYear() - 16, now.getMonth(), now.getDate());
    const maxAge = new Date(now.getFullYear() - 120, now.getMonth(), now.getDate());
    return date <= minAge && date >= maxAge;
  }, "You must be at least 16 years old"),
  preferredLanguage: z.string().min(1, "Please select your preferred language"),
});

const step3BusinessSchema = z.object({
  businessName: z.string().min(2, "Business name is required"),
  businessType: z.enum(["RESTAURANT", "SHOP", "SERVICE"]),
  businessCategory: z.string().min(1, "Please select a business category"),
  businessDescription: z.string().min(10, "Please provide a detailed description"),
  businessAddress: z.string().min(5, "Business address is required"),
  businessPhone: z.string().min(10, "Business phone is required"),
  businessWebsite: z.string().optional(),
  hasMenuManagement: z.boolean().default(false),
  hasTableReservation: z.boolean().default(false),
  hasInventoryManagement: z.boolean().default(false),
  hasBookingCalendar: z.boolean().default(false),
  hasStaffAssignment: z.boolean().default(false),
});

const step4PaymentSchema = z.object({
  selectedPlan: z.enum(["BUSINESS_ACCOUNT", "INBONAIRE_TEAMS"]).default("BUSINESS_ACCOUNT"),
});

const step5AgreementsSchema = z.object({
  termsAccepted: z.boolean().refine(val => val === true, "You must accept the terms and conditions"),
  privacyAccepted: z.boolean().refine(val => val === true, "You must accept the privacy policy"),
});

type Step1Data = z.infer<typeof step1Schema>;
type Step2Data = z.infer<typeof step2Schema>;
type Step3Data = z.infer<typeof step3BusinessSchema>;
type Step4Data = z.infer<typeof step4PaymentSchema>;
type Step5Data = z.infer<typeof step5AgreementsSchema>;

interface EnhancedRegistrationProps {
  isOpen: boolean;
  onClose: () => void;
  accountType: 'user' | 'business';
  onVerificationRequired?: (email: string) => void;
}

export default function EnhancedRegistration({ 
  isOpen, 
  onClose, 
  accountType,
  onVerificationRequired,
}: EnhancedRegistrationProps) {
  const [, setLocation] = useLocation();
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<any>({});
  const [termsDialogOpen, setTermsDialogOpen] = useState(false);
  const [privacyDialogOpen, setPrivacyDialogOpen] = useState(false);
  
  const { registerMutation } = useAuth();
  const { toast } = useToast();

  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [emailAvailable, setEmailAvailable] = useState<boolean | null>(null);
  const [accountIdAvailable, setAccountIdAvailable] = useState<boolean | 'reserved' | null>(null);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [checkingAccountId, setCheckingAccountId] = useState(false);
  const usernameTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const emailTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const accountIdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const generateRandomAccountId = () => {
    // Pick a 5–6 digit number (10000–999999), skipping reserved 666, 777, 1134 (naturally out of range)
    let id: number;
    let attempts = 0;
    do {
      id = Math.floor(Math.random() * 990000) + 10000; // 10000 – 999999
      attempts++;
    } while ((id === 666 || id === 777 || id === 1134) && attempts < 100);
    return id.toString();
  };

  const checkUsernameAvailability = useCallback((username: string) => {
    if (usernameTimerRef.current) clearTimeout(usernameTimerRef.current);
    if (!username || username.length < 3) {
      setUsernameAvailable(null);
      setCheckingUsername(false);
      return;
    }
    setCheckingUsername(true);
    usernameTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/check-username/${encodeURIComponent(username)}`);
        const data = await res.json();
        setUsernameAvailable(data.available);
      } catch {
        setUsernameAvailable(null);
      } finally {
        setCheckingUsername(false);
      }
    }, 500);
  }, []);

  const checkEmailAvailability = useCallback((email: string) => {
    if (emailTimerRef.current) clearTimeout(emailTimerRef.current);
    if (!email || !email.includes("@")) {
      setEmailAvailable(null);
      setCheckingEmail(false);
      return;
    }
    setCheckingEmail(true);
    emailTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/check-email/${encodeURIComponent(email)}`);
        const data = await res.json();
        setEmailAvailable(data.available);
      } catch {
        setEmailAvailable(null);
      } finally {
        setCheckingEmail(false);
      }
    }, 500);
  }, []);

  const checkAccountIdAvailability = useCallback((accountId: string) => {
    if (accountIdTimerRef.current) clearTimeout(accountIdTimerRef.current);
    if (!accountId || !/^\d{1,6}$/.test(accountId)) {
      setAccountIdAvailable(null);
      setCheckingAccountId(false);
      return;
    }
    setCheckingAccountId(true);
    accountIdTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/check-id-availability?id=${encodeURIComponent(accountId)}`);
        const data = await res.json();
        if (data.reserved) {
          setAccountIdAvailable('reserved');
        } else {
          setAccountIdAvailable(data.available);
        }
      } catch {
        setAccountIdAvailable(null);
      } finally {
        setCheckingAccountId(false);
      }
    }, 500);
  }, []);

  const totalSteps = 6;
  const displayTotalSteps = accountType === 'business' ? 6 : 5;
  const getDisplayStep = () => {
    if (accountType === 'user' && currentStep >= 4) return currentStep - 1;
    return currentStep;
  };
  const displayStep = getDisplayStep();
  const progress = (displayStep / displayTotalSteps) * 100;

  // Form instances for each step
  const step1Form = useForm<Step1Data>({
    resolver: zodResolver(step1Schema),
    defaultValues: {
      accountId: "",
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const step2Form = useForm<Step2Data>({
    resolver: zodResolver(step2Schema),
    defaultValues: {
      fullName: "",
      phoneNumber: "",
      dateOfBirth: "",
      preferredLanguage: "en",
    },
  });

  const step3Form = useForm<Step3Data>({
    resolver: zodResolver(step3BusinessSchema),
    defaultValues: {
      businessName: "",
      businessType: "RESTAURANT",
      businessCategory: "",
      businessDescription: "",
      businessAddress: "",
      businessPhone: "",
      businessWebsite: "",
      hasMenuManagement: false,
      hasTableReservation: false,
      hasInventoryManagement: false,
      hasBookingCalendar: false,
      hasStaffAssignment: false,
    },
  });

  const step4Form = useForm<Step4Data>({
    resolver: zodResolver(step4PaymentSchema),
    defaultValues: {
      selectedPlan: "BUSINESS_ACCOUNT",
    },
  });

  const step5Form = useForm<Step5Data>({
    resolver: zodResolver(step5AgreementsSchema),
    defaultValues: {
      termsAccepted: false,
      privacyAccepted: false,
    },
  });

  // Configure business features based on type
  const configureBusinessFeatures = (businessType: "RESTAURANT" | "SHOP" | "SERVICE") => {
    const features = {
      RESTAURANT: {
        hasMenuManagement: true,
        hasTableReservation: true,
        hasInventoryManagement: false,
        hasBookingCalendar: false,
        hasStaffAssignment: true,
      },
      SHOP: {
        hasMenuManagement: false,
        hasTableReservation: false,
        hasInventoryManagement: true,
        hasBookingCalendar: false,
        hasStaffAssignment: false,
      },
      SERVICE: {
        hasMenuManagement: false,
        hasTableReservation: false,
        hasInventoryManagement: false,
        hasBookingCalendar: true,
        hasStaffAssignment: true,
      }
    };

    const typeFeatures = features[businessType];
    // Use setTimeout to batch updates and prevent form conflicts
    setTimeout(() => {
      Object.entries(typeFeatures).forEach(([key, value]) => {
        step3Form.setValue(key as any, value, { shouldValidate: false });
      });
    }, 0);
  };

  // Handle next step
  const handleNext = async () => {
    let isValid = false;
    let stepData = {};

    switch (currentStep) {
      case 1:
        isValid = await step1Form.trigger();
        if (isValid) {
          if (checkingUsername || checkingEmail || checkingAccountId) {
            step1Form.setError('username', { message: 'Still checking availability, please wait a moment...' });
            isValid = false;
          } else {
            if (usernameAvailable === false) {
              step1Form.setError('username', { message: 'This username is already taken. Please choose another.' });
              isValid = false;
            }
            if (emailAvailable === false) {
              step1Form.setError('email', { message: 'This email is already registered. Try signing in instead.' });
              isValid = false;
            }
            const aId = step1Form.getValues().accountId;
            if (aId && accountIdAvailable === false) {
              step1Form.setError('accountId', { message: 'This Account ID is already taken. Please choose another.' });
              isValid = false;
            }
            if (aId && accountIdAvailable === 'reserved') {
              step1Form.setError('accountId', { message: 'This ID is reserved — only platform admins can assign it.' });
              isValid = false;
            }
          }
          if (isValid) {
            stepData = step1Form.getValues();
          }
        }
        break;
      case 2:
        isValid = await step2Form.trigger();
        if (isValid) {
          stepData = step2Form.getValues();
          if (accountType === 'user') {
            setFormData((prev: any) => ({ ...prev, ...stepData }));
            setCurrentStep(4);
            return;
          }
        }
        break;
      case 3:
        if (accountType === 'business') {
          isValid = await step3Form.trigger();
          if (isValid) {
            stepData = step3Form.getValues();
          }
        }
        break;
      case 4:
        if (accountType === 'user') {
          isValid = true; // Optional step for consumers — no validation required
        } else {
          isValid = await step4Form.trigger();
          if (isValid) {
            stepData = step4Form.getValues();
          }
        }
        break;
      case 5:
        isValid = await step5Form.trigger();
        if (isValid) {
          stepData = step5Form.getValues();
        }
        break;
    }

    if (isValid) {
      setFormData((prev: any) => ({ ...prev, ...stepData }));
      if (currentStep < totalSteps) {
        setCurrentStep(prev => prev + 1);
      }
    }
  };

  // Handle previous step
  const handlePrevious = () => {
    if (currentStep > 1) {
      if (currentStep === 4 && accountType === 'user') {
        setCurrentStep(2); // Skip business step for users
      } else {
        setCurrentStep(prev => prev - 1);
      }
    }
  };

  // Handle final submission
  const handleSubmit = async () => {
    const { confirmPassword, password, ...rest } = formData;
    const registrationData = {
      ...rest,
      accountId: rest.accountId || generateRandomAccountId(),
      password: password || step1Form.getValues().password,
      country: "bq",
      accountType: accountType === 'business' ? 'BUSINESS' : 'CUSTOMER',
    };

    try {
      const result = await registerMutation.mutateAsync(registrationData);
      localStorage.removeItem('registrationFormData');

      // Record terms acceptance immediately after registration so the user
      // record has an acceptance timestamp from the moment of sign-up.
      const step5Values = step5Form.getValues();
      if (step5Values.termsAccepted) {
        fetch('/api/users/me/accept-terms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
        }).catch(() => {
          // Non-fatal — TermsReacceptModal will prompt the user on next session
        });
      }

      // Auto-login: result now contains the user object. requiresVerification
      // just means the email banner should be shown — the session is active.
      onClose();
      if ('requiresVerification' in result && result.requiresVerification) {
        // Refresh the query cache so any unverified-email banners appear in-app.
        queryClient.invalidateQueries({ queryKey: ['/api/user'] });
        if (onVerificationRequired) {
          onVerificationRequired(result.email);
        }
        // Navigate to the dedicated verify-email page with context from the
        // registration result so the user sees a proper resend UI.
        const params = new URLSearchParams({ email: result.email });
        if (result.emailSendFailed) params.set('emailSendFailed', 'true');
        setLocation(`/verify-email?${params.toString()}`);
      } else if ('id' in result) {
        // Fully verified (e.g. social login or test env)
        queryClient.invalidateQueries({ queryKey: ['/api/user'] });
        if (accountType === 'business') {
          setLocation('/business-dashboard');
        }
      }
    } catch (error: any) {
      // Try to parse structured field errors returned by the server
      try {
        const parsed = JSON.parse(error?.message || '');
        if (parsed?.fieldErrors && typeof parsed.fieldErrors === 'object') {
          for (const [field, msg] of Object.entries(parsed.fieldErrors)) {
            step3Form.setError(field as any, { type: 'server', message: String(msg) });
          }
          setCurrentStep(3);
          return;
        }
      } catch {
        // not JSON — the toast from registerMutation.onError is enough
      }
    }
  };

  // Save form data to localStorage for persistence
  useEffect(() => {
    if (isOpen && Object.keys(formData).length > 0) {
      const { password, confirmPassword, ...safeFormData } = formData;
      localStorage.setItem('registrationFormData', JSON.stringify({
        formData: safeFormData,
        currentStep,
        accountType
      }));
    }
  }, [formData, currentStep, accountType, isOpen]);

  // Restore form data from localStorage when opening
  useEffect(() => {
    if (isOpen) {
      try {
        const savedData = localStorage.getItem('registrationFormData');
        if (savedData) {
          const { formData: savedFormData, currentStep: savedStep, accountType: savedAccountType } = JSON.parse(savedData);
          if (savedFormData && Object.keys(savedFormData).length > 0 && savedAccountType === accountType) {
            setFormData(savedFormData);
            setCurrentStep(savedStep || 1);
            if (savedFormData.username || savedFormData.email) {
              step1Form.reset({
                accountId: savedFormData.accountId || "",
                username: savedFormData.username || "",
                email: savedFormData.email || "",
                password: savedFormData.password || "",
                confirmPassword: savedFormData.confirmPassword || "",
              });
            }
            if (savedFormData.fullName || savedFormData.phoneNumber) {
              step2Form.reset({
                fullName: savedFormData.fullName || "",
                phoneNumber: savedFormData.phoneNumber || "",
                dateOfBirth: savedFormData.dateOfBirth || "",
                preferredLanguage: savedFormData.preferredLanguage || "en",
              });
            }
            if (savedFormData.businessName) {
              step3Form.reset({
                businessName: savedFormData.businessName || "",
                businessType: savedFormData.businessType || "RESTAURANT",
                businessCategory: savedFormData.businessCategory || "",
                businessDescription: savedFormData.businessDescription || "",
                businessAddress: savedFormData.businessAddress || "",
                businessPhone: savedFormData.businessPhone || "",
                businessWebsite: savedFormData.businessWebsite || "",
                hasMenuManagement: savedFormData.hasMenuManagement || false,
                hasTableReservation: savedFormData.hasTableReservation || false,
                hasInventoryManagement: savedFormData.hasInventoryManagement || false,
                hasBookingCalendar: savedFormData.hasBookingCalendar || false,
                hasStaffAssignment: savedFormData.hasStaffAssignment || false,
              });
            }
          } else {
            localStorage.removeItem('registrationFormData');
          }
        }
      } catch (error) {
        console.error("Error restoring form data:", error);
      }
    }
  }, [isOpen, accountType]);

  // Reset form when modal closes
  useEffect(() => {
    if (!isOpen) {
      // Clear localStorage backup
      localStorage.removeItem('registrationFormData');
      setCurrentStep(1);
      setFormData({});
      setUsernameAvailable(null);
      setEmailAvailable(null);
      setAccountIdAvailable(null);
      if (usernameTimerRef.current) clearTimeout(usernameTimerRef.current);
      if (emailTimerRef.current) clearTimeout(emailTimerRef.current);
      if (accountIdTimerRef.current) clearTimeout(accountIdTimerRef.current);
      step1Form.reset();
      step2Form.reset();
      step3Form.reset();
      step4Form.reset();
      step5Form.reset();
    }
  }, [isOpen]);

  const stepTitles: Record<number, string> = {
    1: "Basic Information",
    2: "Personal Details",
    3: "Business Information",
    4: "Payment Setup",
    5: "Agreements",
    6: "Account Overview"
  };

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <Form {...step1Form}>
            <form className="space-y-4">
              <FormField
                control={step1Form.control}
                name="accountId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <Fingerprint className="h-4 w-4" />
                      Account ID (1–6 digits)
                    </FormLabel>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <FormControl>
                          <Input
                            placeholder="123456"
                            maxLength={6}
                            inputMode="numeric"
                            {...field}
                            value={field.value || ""}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                              field.onChange(val);
                              checkAccountIdAvailability(val);
                            }}
                            className="w-full pr-8"
                          />
                        </FormControl>
                        {field.value && /^\d{1,6}$/.test(field.value) && (
                          <div className="absolute right-2 top-1/2 -translate-y-1/2">
                            {checkingAccountId ? (
                              <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
                            ) : accountIdAvailable === true ? (
                              <CheckCircle2 className="h-4 w-4 text-green-500" />
                            ) : accountIdAvailable === false || accountIdAvailable === 'reserved' ? (
                              <X className="h-4 w-4 text-red-500" />
                            ) : null}
                          </div>
                        )}
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          setAccountIdAvailable(null);
                          let found = false;
                          for (let attempt = 0; attempt < 20; attempt++) {
                            const id = generateRandomAccountId();
                            try {
                              const res = await fetch(`/api/check-id-availability?id=${encodeURIComponent(id)}`);
                              const data = await res.json();
                              if (data.available && !data.reserved) {
                                field.onChange(id);
                                setAccountIdAvailable(true);
                                found = true;
                                break;
                              }
                            } catch {
                              // network error — stop and let user retry
                              break;
                            }
                          }
                          if (!found) {
                            setAccountIdAvailable(null);
                          }
                        }}
                      >
                        <Sparkles className="h-3 w-3 mr-1" />
                        Random
                      </Button>
                    </div>
                    {accountIdAvailable === 'reserved' && field.value && /^\d{1,6}$/.test(field.value) && (
                      <p className="text-xs text-red-500">This ID is reserved — only platform admins can assign it</p>
                    )}
                    {accountIdAvailable === false && field.value && /^\d{1,6}$/.test(field.value) && (
                      <p className="text-xs text-red-500">Account ID is already taken</p>
                    )}
                    {accountIdAvailable === true && field.value && /^\d{1,6}$/.test(field.value) && (
                      <p className="text-xs text-green-500">Account ID is available</p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Pick your own 1–6 digit ID or generate a random one. This is your public identifier.
                    </p>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={step1Form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <div className="relative">
                        <FormControl>
                          <Input placeholder="johndoe" {...field} className="w-full pr-8" onChange={(e) => { field.onChange(e); checkUsernameAvailability(e.target.value); }} />
                        </FormControl>
                        {field.value && field.value.length >= 3 && (
                          <div className="absolute right-2 top-1/2 -translate-y-1/2">
                            {checkingUsername ? (
                              <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
                            ) : usernameAvailable === true ? (
                              <CheckCircle2 className="h-4 w-4 text-green-500" />
                            ) : usernameAvailable === false ? (
                              <X className="h-4 w-4 text-red-500" />
                            ) : null}
                          </div>
                        )}
                      </div>
                      {usernameAvailable === false && field.value && field.value.length >= 3 && (
                        <p className="text-xs text-red-500">Username is already taken</p>
                      )}
                      {usernameAvailable === true && field.value && field.value.length >= 3 && (
                        <p className="text-xs text-green-500">Username is available</p>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={step1Form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <Mail className="h-4 w-4" />
                      Email Address
                    </FormLabel>
                    <div className="relative">
                      <FormControl>
                        <Input type="email" placeholder="john@example.com" {...field} className="pr-8" onChange={(e) => { field.onChange(e); checkEmailAvailability(e.target.value); }} />
                      </FormControl>
                      {field.value && field.value.includes("@") && (
                        <div className="absolute right-2 top-1/2 -translate-y-1/2">
                          {checkingEmail ? (
                            <div className="h-4 w-4 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
                          ) : emailAvailable === true ? (
                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                          ) : emailAvailable === false ? (
                            <X className="h-4 w-4 text-red-500" />
                          ) : null}
                        </div>
                      )}
                    </div>
                    {emailAvailable === false && field.value && field.value.includes("@") && (
                      <p className="text-xs text-red-500">Email is already registered</p>
                    )}
                    {emailAvailable === true && field.value && field.value.includes("@") && (
                      <p className="text-xs text-green-500">Email is available</p>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={step1Form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <Lock className="h-4 w-4" />
                        Password
                      </FormLabel>
                      <FormControl>
                        <PasswordInput placeholder="••••••••" {...field} className="w-full" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={step1Form.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Confirm Password</FormLabel>
                      <FormControl>
                        <PasswordInput placeholder="••••••••" {...field} className="w-full" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </form>
          </Form>
        );

      case 2:
        return (
          <Form {...step2Form}>
            <form className="space-y-4">
              <FormField
                control={step2Form.control}
                name="fullName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <User className="h-4 w-4" />
                      Full Name
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="John Doe" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={step2Form.control}
                name="phoneNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <Phone className="h-4 w-4" />
                      Phone Number
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="+1234567890" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={step2Form.control}
                name="dateOfBirth"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <User className="h-4 w-4" />
                      Date of Birth
                    </FormLabel>
                    <FormControl>
                      <Input type="date" {...field} max={new Date(new Date().setFullYear(new Date().getFullYear() - 16)).toISOString().split('T')[0]} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <MapPin className="h-4 w-4" />
                  Location
                </label>
                <div className="flex items-center gap-3 p-3 border rounded-lg bg-muted/30">
                  <span className="text-2xl">🇧🇶</span>
                  <div>
                    <p className="font-medium">Bonaire</p>
                    <p className="text-sm text-muted-foreground">Caribbean Netherlands</p>
                  </div>
                </div>
              </div>

              <FormField
                control={step2Form.control}
                name="preferredLanguage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <Globe className="h-4 w-4" />
                      Preferred Language
                    </FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select language" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {languages.map((lang) => (
                          <SelectItem key={lang.code} value={lang.code}>
                            {lang.native} ({lang.name})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </form>
          </Form>
        );

      case 3:
        if (accountType !== 'business') return null;
        
        return (
          <Form {...step3Form}>
            <form className="space-y-4">
              <FormField
                control={step3Form.control}
                name="businessName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <Building2 className="h-4 w-4" />
                      Business Name
                    </FormLabel>
                    <FormControl>
                      <Input placeholder="Your Business Name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={step3Form.control}
                name="businessType"
                render={({ field }) => (
                  <FormItem>
                    <BusinessTypeSelector
                      selectedType={field.value}
                      onSelect={(type) => {
                        try {
                          field.onChange(type);
                          configureBusinessFeatures(type);
                          step3Form.setValue("businessCategory", "", { shouldValidate: false }); // Reset category
                        } catch (error) {
                          console.error("Error selecting business type:", error);
                        }
                      }}
                    />
                    <FormMessage />
                  </FormItem>
                )}
              />

              {step3Form.watch("businessType") && (
                <FormField
                  control={step3Form.control}
                  name="businessCategory"
                  render={({ field }) => (
                    <FormItem>
                      <SubCategorySelector
                        businessType={step3Form.watch("businessType")}
                        selectedCategory={field.value}
                        onSelect={field.onChange}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={step3Form.control}
                  name="businessPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <Phone className="h-4 w-4" />
                        Business Phone
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="+1234567890" {...field} className="w-full" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={step3Form.control}
                  name="businessWebsite"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <Globe className="h-4 w-4" />
                        Website (Optional)
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="https://yourbusiness.com" {...field} className="w-full" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={step3Form.control}
                name="businessDescription"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Business Description</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Describe your business, services, and what makes you special..."
                        {...field}
                        rows={3}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={step3Form.control}
                name="businessAddress"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <MapPin className="h-4 w-4" />
                      Business Address
                    </FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Full business address including street, city, postal code"
                        {...field}
                        rows={2}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </form>
          </Form>
        );

      case 4: {
        if (accountType === 'user') {
          return (
            <div className="space-y-6">
              <div className="text-center space-y-2">
                <CreditCard className="h-12 w-12 mx-auto text-primary" />
                <h3 className="text-lg font-semibold">Payment Setup</h3>
                <p className="text-sm text-muted-foreground">
                  Add a payment method or top up your inWallet to pay for orders and services on Bonaire.
                </p>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 text-xs font-medium">
                  <Sparkles className="h-3 w-3" />
                  Optional — set this up later from your profile
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <Card className="border-border/60">
                  <CardContent className="p-5">
                    <div className="flex items-start gap-4">
                      <div className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-900/20 shrink-0">
                        <CreditCard className="h-5 w-5 text-blue-500" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-semibold text-sm mb-1">Add a Payment Card</h4>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          Pay for orders and services with your bank card. Supports <strong>Pay by Card</strong> (Visa/Mastercard) and <strong>Pay by Local Bank</strong> (Sentoo).
                        </p>
                        <p className="text-xs text-primary mt-2 font-medium">Available after registration in your Wallet settings</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-border/60">
                  <CardContent className="p-5">
                    <div className="flex items-start gap-4">
                      <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 shrink-0">
                        <Package className="h-5 w-5 text-emerald-500" />
                      </div>
                      <div className="flex-1">
                        <h4 className="font-semibold text-sm mb-1">Top Up inWallet Balance</h4>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          Load funds into your inWallet to pay instantly at any participating business on Bonaire. Fast, secure, and local.
                        </p>
                        <p className="text-xs text-primary mt-2 font-medium">Available after registration in your inWallet tab</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="bg-muted/30 p-4 rounded-lg flex items-start gap-3 border border-border/50">
                <Shield className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <p className="text-xs text-muted-foreground">
                  Your payment information is kept secure and encrypted. You can add or change payment methods at any time from your profile.
                </p>
              </div>
            </div>
          );
        }

        const plans = [
          {
            id: "BUSINESS_ACCOUNT",
            name: PRICING.SUBSCRIPTIONS.BUSINESS_ACCOUNT.name,
            price: PRICING.SUBSCRIPTIONS.BUSINESS_ACCOUNT.monthlyCost,
            description: PRICING.SUBSCRIPTIONS.BUSINESS_ACCOUNT.description,
            features: PRICING.SUBSCRIPTIONS.BUSINESS_ACCOUNT.features,
            icon: Store,
            color: "text-blue-500",
            bgColor: "bg-blue-50 dark:bg-blue-900/20",
            trial: true
          },
          {
            id: "INBONAIRE_TEAMS",
            name: PRICING.SUBSCRIPTIONS.INBONAIRE_TEAMS.name,
            price: PRICING.SUBSCRIPTIONS.INBONAIRE_TEAMS.monthlyCost,
            description: PRICING.SUBSCRIPTIONS.INBONAIRE_TEAMS.description,
            features: PRICING.SUBSCRIPTIONS.INBONAIRE_TEAMS.features,
            icon: Users,
            color: "text-purple-500",
            bgColor: "bg-purple-50 dark:bg-purple-900/20",
            trial: true
          },
        ];

        return (
          <Form {...step4Form}>
            <form className="space-y-6">
              <div className="text-center space-y-2">
                <h3 className="text-lg font-semibold">Choose Your Growth Plan</h3>
                <p className="text-sm text-muted-foreground">Select the subscription that best fits your business needs.</p>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <FormField
                  control={step4Form.control}
                  name="selectedPlan"
                  render={({ field }) => (
                    <div className="grid grid-cols-1 gap-4">
                      {plans.map((plan) => (
                        <Card 
                          key={plan.id}
                          className={cn(
                            "relative cursor-pointer transition-all border-2",
                            field.value === plan.id 
                              ? "border-primary shadow-md ring-1 ring-primary" 
                              : "border-border hover:border-muted-foreground/50"
                          )}
                          onClick={() => field.onChange(plan.id)}
                        >
                          <CardContent className="p-4">
                            <div className="flex items-start gap-4">
                              <div className={cn("p-2 rounded-lg shrink-0", plan.bgColor)}>
                                <plan.icon className={cn("h-6 w-6", plan.color)} />
                              </div>
                              <div className="flex-1 space-y-1">
                                <div className="flex items-center justify-between">
                                  <h4 className="font-bold text-lg">{plan.name}</h4>
                                  <div className="text-right">
                                    <span className="text-2xl font-bold">${plan.price}</span>
                                    <span className="text-xs text-muted-foreground ml-1">/mo</span>
                                  </div>
                                </div>
                                <p className="text-sm text-muted-foreground leading-tight">{plan.description}</p>
                                
                                {plan.trial && (
                                  <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-xs font-medium mt-2">
                                    <Sparkles className="h-3 w-3" />
                                    First Month Free Trial
                                  </div>
                                )}

                                <div className="pt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                                  {plan.features.map((feature, idx) => (
                                    <div key={idx} className="flex items-center gap-2 text-xs">
                                      <CheckCircle2 className="h-3 w-3 text-primary shrink-0" />
                                      <span className="truncate">{feature}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                            {field.value === plan.id && (
                              <div className="absolute top-2 right-2">
                                <BadgeCheck className="h-5 w-5 text-primary" />
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                />
              </div>

              <div className="bg-muted/30 p-4 rounded-lg flex items-start gap-3 border border-border/50">
                <Shield className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Secure & Flexible</p>
                  <p className="text-xs text-muted-foreground">
                    You can change your plan or cancel at any time. No long-term contracts. Payments are processed securely via our local partners.
                  </p>
                </div>
              </div>
            </form>
          </Form>
        );
      }

      case 5:
        return (
          <Form {...step5Form}>
            <form className="space-y-6">
              <div className="text-center">
                <Shield className="h-12 w-12 mx-auto mb-4 text-primary" />
                <h3 className="text-lg font-semibold mb-2">Agreements</h3>
                <p className="text-sm text-muted-foreground">
                  Please review and accept our policies to continue
                </p>
              </div>

              <div className="space-y-4">
                <h4 className="text-sm font-medium text-red-600">Required Agreements</h4>
                
                <FormField
                  control={step5Form.control}
                  name="termsAccepted"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel className="text-sm">
                          I accept the{" "}
                          <a
                            href="/terms"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary underline font-medium"
                          >
                            Terms and Conditions
                          </a>
                        </FormLabel>
                        <FormMessage />
                      </div>
                    </FormItem>
                  )}
                />

                <FormField
                  control={step5Form.control}
                  name="privacyAccepted"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel className="text-sm">
                          I accept the{" "}
                          <a
                            href="/privacy"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary underline font-medium"
                          >
                            Privacy Policy
                          </a>
                        </FormLabel>
                        <FormMessage />
                      </div>
                    </FormItem>
                  )}
                />
              </div>
            </form>
          </Form>
        );

      case 6:
        // Account Overview Step
        const allData = { ...formData };
        return (
          <div className="space-y-6">
            <div className="text-center">
              <Sparkles className="h-12 w-12 mx-auto mb-4 text-primary" />
              <h3 className="text-lg font-semibold mb-2">Account Overview</h3>
              <p className="text-sm text-muted-foreground">
                Review your information before completing registration
              </p>
            </div>

            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <User className="h-4 w-4" />
                    Basic Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Account ID:</span>
                    <span className="font-mono">{allData.accountId || <span className="italic text-muted-foreground">auto-assigned</span>}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Username:</span>
                    <span>{allData.username}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Email:</span>
                    <span>{allData.email}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Globe className="h-4 w-4" />
                    Personal Details
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Full Name:</span>
                    <span>{allData.fullName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Phone:</span>
                    <span>{allData.phoneNumber}</span>
                  </div>
                  {allData.dateOfBirth && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Date of Birth:</span>
                      <span>{new Date(allData.dateOfBirth + 'T00:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Location:</span>
                    <span>🇧🇶 Bonaire, Caribbean Netherlands</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Language:</span>
                    <span>{languages.find(l => l.code === allData.preferredLanguage)?.native}</span>
                  </div>
                </CardContent>
              </Card>

              {accountType === 'business' && allData.businessName && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Building2 className="h-4 w-4" />
                      Business Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Business Name:</span>
                      <span>{allData.businessName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Type:</span>
                      <span>
                        {allData.businessType === 'RESTAURANT' && '🍽️ Restaurant'}
                        {allData.businessType === 'SHOP' && '🛍️ Shop'}
                        {allData.businessType === 'SERVICE' && '🔧 Service'}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <CreditCard className="h-4 w-4" />
                    Subscription Plan
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-sm">
                  {accountType === 'business' ? (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {allData.selectedPlan === 'BUSINESS_ACCOUNT' && <Store className="h-4 w-4 text-blue-500" />}
                        {allData.selectedPlan === 'INBONAIRE_TEAMS' && <Users className="h-4 w-4 text-purple-500" />}
                        <span className="font-medium">
                          {allData.selectedPlan === 'BUSINESS_ACCOUNT' && PRICING.SUBSCRIPTIONS.BUSINESS_ACCOUNT.name}
                          {allData.selectedPlan === 'INBONAIRE_TEAMS' && PRICING.SUBSCRIPTIONS.INBONAIRE_TEAMS.name}
                        </span>
                      </div>
                      <span className="font-bold">
                        {allData.selectedPlan === 'BUSINESS_ACCOUNT' && `$${PRICING.SUBSCRIPTIONS.BUSINESS_ACCOUNT.monthlyCost}/mo`}
                        {allData.selectedPlan === 'INBONAIRE_TEAMS' && `$${PRICING.SUBSCRIPTIONS.INBONAIRE_TEAMS.monthlyCost}/mo`}
                      </span>
                    </div>
                  ) : (
                    <div className="text-muted-foreground italic">Standard Consumer Account (Free)</div>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="bg-green-50 dark:bg-green-950 p-4 rounded-lg border border-green-200 dark:border-green-800">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-green-600 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-green-700 dark:text-green-200">
                    Ready to create your account!
                  </p>
                  <p className="text-xs text-green-600 dark:text-green-300 mt-1">
                    Click "Complete Registration" to finalize your inBonaire account.
                  </p>
                </div>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <>
      <TermsDialog open={termsDialogOpen} onOpenChange={setTermsDialogOpen} />
      <PrivacyDialog open={privacyDialogOpen} onOpenChange={setPrivacyDialogOpen} />
      
      <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
        <DialogContent className="w-[95vw] max-w-[600px] max-h-[90vh] overflow-y-auto mx-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {accountType === 'business' ? (
              <Building2 className="h-5 w-5" />
            ) : (
              <User className="h-5 w-5" />
            )}
            {accountType === 'business' ? 'Business Account Registration' : 'User Account Registration'}
          </DialogTitle>
          
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>Step {displayStep} of {displayTotalSteps}</span>
              <span>{Math.round(progress)}% Complete</span>
            </div>
            <Progress value={progress} className="h-2" />
            <p className="text-sm text-muted-foreground">
              {stepTitles[currentStep]}
            </p>
          </div>
        </DialogHeader>

        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            className="py-4"
          >
            {renderStep()}
          </motion.div>
        </AnimatePresence>

        <div className="flex justify-between pt-4 border-t">
          <Button
            type="button"
            variant="outline"
            onClick={handlePrevious}
            disabled={currentStep === 1}
            className="flex items-center gap-2"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>

          {currentStep === totalSteps ? (
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={registerMutation.isPending}
              className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white"
            >
              {registerMutation.isPending ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                  Creating Account...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Complete Registration
                </>
              )}
            </Button>
          ) : (
            <Button
              type="button"
              onClick={handleNext}
              className="flex items-center gap-2"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}