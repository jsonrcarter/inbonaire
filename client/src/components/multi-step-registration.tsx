import { useState, useEffect } from "react";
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  User, 
  Building2, 
  Mail, 
  Lock, 
  Phone, 
  Calendar,
  MapPin,
  Clock,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  CreditCard,
  Globe,
  Palette,
  Eye,
  Sparkles
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";

// Step 1 Schema - Basic Info
const step1Schema = z.object({
  makeId: z.string().length(6, "ID must be exactly 6 digits").regex(/^\d{6}$/, "ID must contain only numbers"),
  username: z.string().min(3, "Username must be at least 3 characters").max(20, "Username must be less than 20 characters"),
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

// Step 2 Schema - Personal Details (Bonaire-only)
const step2Schema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters"),
  phoneNumber: z.string().min(10, "Please enter a valid phone number"),
  dateOfBirth: z.string().min(1, "Date of birth is required"),
  gender: z.enum(["male", "female", "other", "prefer-not-to-say"]),
  preferredLanguage: z.enum(["en", "es", "nl", "pt"]).default("en"),
  themePreference: z.enum(["light", "dark", "system"]).default("light"),
});

// Step 3 Schema - Business Details (conditional)
const step3BusinessSchema = z.object({
  businessName: z.string().min(2, "Business name is required"),
  businessType: z.enum(["RESTAURANT", "SHOP", "SERVICE"]),
  businessDescription: z.string().min(10, "Please provide a detailed description"),
  businessAddress: z.string().min(5, "Business address is required"),
  businessPhone: z.string().min(10, "Business phone is required"),
  operatingHours: z.object({
    monday: z.object({ open: z.string(), close: z.string(), closed: z.boolean() }),
    tuesday: z.object({ open: z.string(), close: z.string(), closed: z.boolean() }),
    wednesday: z.object({ open: z.string(), close: z.string(), closed: z.boolean() }),
    thursday: z.object({ open: z.string(), close: z.string(), closed: z.boolean() }),
    friday: z.object({ open: z.string(), close: z.string(), closed: z.boolean() }),
    saturday: z.object({ open: z.string(), close: z.string(), closed: z.boolean() }),
    sunday: z.object({ open: z.string(), close: z.string(), closed: z.boolean() }),
  }),
});

// Step 4 Schema - Final Preferences & Agreements
const step4Schema = z.object({
  marketingEmails: z.boolean().default(false),
  smsNotifications: z.boolean().default(true),
  termsAccepted: z.boolean().refine(val => val === true, "You must accept the terms and conditions"),
  privacyAccepted: z.boolean().refine(val => val === true, "You must accept the privacy policy"),
});

// No step 5 needed anymore

type Step1Data = z.infer<typeof step1Schema>;
type Step2Data = z.infer<typeof step2Schema>;
type Step3Data = z.infer<typeof step3BusinessSchema>;
type Step4Data = z.infer<typeof step4Schema>;

interface MultiStepRegistrationProps {
  isOpen: boolean;
  onClose: () => void;
  accountType: 'user' | 'business';
}

export default function MultiStepRegistration({ 
  isOpen, 
  onClose, 
  accountType 
}: MultiStepRegistrationProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<any>({});
  const { registerMutation } = useAuth();
  const { toast } = useToast();

  const totalSteps = accountType === 'business' ? 4 : 4; // Simplified steps for Bonaire-only
  const progress = (currentStep / totalSteps) * 100;

  // Form instances for each step
  const step1Form = useForm<Step1Data>({
    resolver: zodResolver(step1Schema),
    defaultValues: {
      makeId: "",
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
      gender: "prefer-not-to-say",
      preferredLanguage: "en",
      themePreference: "light",
    },
  });

  const step3Form = useForm<Step3Data>({
    resolver: zodResolver(step3BusinessSchema),
    defaultValues: {
      businessName: "",
      businessType: "RESTAURANT",
      businessDescription: "",
      businessAddress: "",
      businessPhone: "",
      operatingHours: {
        monday: { open: "09:00", close: "17:00", closed: false },
        tuesday: { open: "09:00", close: "17:00", closed: false },
        wednesday: { open: "09:00", close: "17:00", closed: false },
        thursday: { open: "09:00", close: "17:00", closed: false },
        friday: { open: "09:00", close: "17:00", closed: false },
        saturday: { open: "09:00", close: "17:00", closed: false },
        sunday: { open: "09:00", close: "17:00", closed: true },
      },
    },
  });

  const step4Form = useForm<Step4Data>({
    resolver: zodResolver(step4Schema),
    defaultValues: {
      marketingEmails: false,
      smsNotifications: true,
      termsAccepted: false,
      privacyAccepted: false,
    },
  });

  // Generate unique 6-digit ID
  const generateMakeId = () => {
    const id = Math.floor(100000 + Math.random() * 900000).toString();
    step1Form.setValue("makeId", id);
  };

  // Check if ID is available via real API call
  const checkIdAvailability = async (id: string) => {
    const res = await fetch(`/api/check-id-availability?id=${encodeURIComponent(id)}`);
    if (!res.ok) return true; // allow on error to avoid blocking registration
    const data = await res.json();
    return data.available === true;
  };

  // Handle next step
  const handleNext = async () => {
    let isValid = false;
    let stepData = {};

    switch (currentStep) {
      case 1:
        isValid = await step1Form.trigger();
        if (isValid) {
          stepData = step1Form.getValues();
          // Check ID availability
          const isAvailable = await checkIdAvailability((stepData as Step1Data).makeId);
          if (!isAvailable) {
            step1Form.setError("makeId", { message: "This ID is already taken. Please try another." });
            return;
          }
        }
        break;
      case 2:
        isValid = await step2Form.trigger();
        if (isValid) stepData = step2Form.getValues();
        break;
      case 3:
        if (accountType === 'business') {
          isValid = await step3Form.trigger();
          if (isValid) stepData = step3Form.getValues();
        } else {
          isValid = true; // Skip to next step for user accounts
        }
        break;
    }

    if (isValid) {
      setFormData((prev: any) => ({ ...prev, ...stepData }));
      setCurrentStep(prev => prev + 1);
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
  const handleSubmit = async (step4Data: Step4Data) => {
    const completeData = {
      ...formData,
      ...step4Data,
      accountType: accountType === 'business' ? 'BUSINESS' : 'CUSTOMER',
    };

    try {
      // Remove confirmPassword before submission
      const { confirmPassword, ...registrationData } = completeData;
      await registerMutation.mutateAsync(registrationData);

      toast({
        title: "Registration Successful!",
        description: "Welcome to inBonaire! Your account has been created.",
        variant: "default",
      });

      onClose();
    } catch (error) {
      toast({
        title: "Registration Failed",
        description: "Please check your information and try again.",
        variant: "destructive",
      });
    }
  };

  // Reset form when modal closes
  useEffect(() => {
    if (!isOpen) {
      setCurrentStep(1);
      setFormData({});
      step1Form.reset();
      step2Form.reset();
      step3Form.reset();
      step4Form.reset();
    }
  }, [isOpen]);

  const stepTitles: Record<number, string> = {
    1: "Basic Information",
    2: "Personal Details", 
    3: "Business Information",
    4: "Preferences & Agreements"
  };

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return (
          <Form {...step1Form}>
            <form className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={step1Form.control}
                  name="makeId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <User className="h-4 w-4" />
                        Make ID Number
                      </FormLabel>
                      <div className="flex gap-2">
                        <FormControl>
                          <Input placeholder="123456" {...field} maxLength={6} />
                        </FormControl>
                        <Button 
                          type="button" 
                          variant="outline" 
                          size="sm"
                          onClick={generateMakeId}
                        >
                          Generate
                        </Button>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={step1Form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Username</FormLabel>
                      <FormControl>
                        <Input placeholder="johndoe" {...field} />
                      </FormControl>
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
                    <FormControl>
                      <Input type="email" placeholder="john@example.com" {...field} />
                    </FormControl>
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
                        <PasswordInput placeholder="••••••••" {...field} />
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
                        <PasswordInput placeholder="••••••••" {...field} />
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                        <Calendar className="h-4 w-4" />
                        Date of Birth
                      </FormLabel>
                      <FormControl>
                        <Input type="date" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={step2Form.control}
                name="gender"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <FormLabel>Gender</FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        className="grid grid-cols-2 gap-4"
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="male" id="male" />
                          <Label htmlFor="male">Male</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="female" id="female" />
                          <Label htmlFor="female">Female</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="other" id="other" />
                          <Label htmlFor="other">Other</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="prefer-not-to-say" id="prefer-not-to-say" />
                          <Label htmlFor="prefer-not-to-say">Prefer not to say</Label>
                        </div>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Fixed Location - Bonaire Only */}
              <div className="space-y-2">
                <label className="text-sm font-medium flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  Location
                </label>
                <div className="flex items-center gap-3 p-3 border rounded-lg bg-muted/30">
                  <span className="text-2xl">🇧🇶</span>
                  <div>
                    <p className="font-semibold">Bonaire</p>
                    <p className="text-sm text-muted-foreground">Caribbean Netherlands</p>
                  </div>
                </div>
              </div>

              {/* Language Preference */}
              <FormField
                control={step2Form.control}
                name="preferredLanguage"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <Globe className="h-4 w-4" />
                      Preferred Language
                    </FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        className="grid grid-cols-2 gap-4"
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="en" id="en" />
                          <Label htmlFor="en">English</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="es" id="es" />
                          <Label htmlFor="es">Español</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="nl" id="nl" />
                          <Label htmlFor="nl">Nederlands</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="pt" id="pt" />
                          <Label htmlFor="pt">Português</Label>
                        </div>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Theme Preference */}
              <FormField
                control={step2Form.control}
                name="themePreference"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <Palette className="h-4 w-4" />
                      Theme Preference
                    </FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        className="grid grid-cols-3 gap-4"
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="light" id="light" />
                          <Label htmlFor="light">Light</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="dark" id="dark" />
                          <Label htmlFor="dark">Dark</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="system" id="system" />
                          <Label htmlFor="system">System</Label>
                        </div>
                      </RadioGroup>
                    </FormControl>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  control={step3Form.control}
                  name="businessType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Business Type</FormLabel>
                      <FormControl>
                        <RadioGroup
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                          className="space-y-2"
                        >
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="RESTAURANT" id="restaurant" />
                            <Label htmlFor="restaurant">Restaurant</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="SHOP" id="shop" />
                            <Label htmlFor="shop">Shop</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="SERVICE" id="service" />
                            <Label htmlFor="service">Service</Label>
                          </div>
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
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
                        <Input placeholder="+1234567890" {...field} />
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

              <div className="space-y-3">
                <Label className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  Operating Hours
                </Label>
                <div className="grid grid-cols-1 gap-2 text-sm">
                  {Object.entries(step3Form.watch("operatingHours") || {}).map(([day, hours]) => (
                    <div key={day} className="flex items-center gap-4 p-2 border rounded">
                      <div className="w-20 capitalize font-medium">{day}</div>
                      <FormField
                        control={step3Form.control}
                        name={`operatingHours.${day}.closed` as any}
                        render={({ field }) => (
                          <div className="flex items-center space-x-2">
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                            <Label>Closed</Label>
                          </div>
                        )}
                      />
                      {!hours.closed && (
                        <>
                          <FormField
                            control={step3Form.control}
                            name={`operatingHours.${day}.open` as any}
                            render={({ field }) => (
                              <Input
                                type="time"
                                {...field}
                                className="w-24"
                              />
                            )}
                          />
                          <span>to</span>
                          <FormField
                            control={step3Form.control}
                            name={`operatingHours.${day}.close` as any}
                            render={({ field }) => (
                              <Input
                                type="time"
                                {...field}
                                className="w-24"
                              />
                            )}
                          />
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </form>
          </Form>
        );

      case 4:
        return (
          <Form {...step4Form}>
            <form onSubmit={step4Form.handleSubmit(handleSubmit)} className="space-y-6">
              <div className="space-y-4">
                <h4 className="text-sm font-medium">Communication Preferences</h4>

                <FormField
                  control={step4Form.control}
                  name="marketingEmails"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>
                          Receive marketing emails
                        </FormLabel>
                        <p className="text-xs text-muted-foreground">
                          Get updates about new features, local events, and special offers
                        </p>
                      </div>
                    </FormItem>
                  )}
                />

                <FormField
                  control={step4Form.control}
                  name="smsNotifications"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>
                          SMS notifications
                        </FormLabel>
                        <p className="text-xs text-muted-foreground">
                          Receive important updates and alerts via SMS
                        </p>
                      </div>
                    </FormItem>
                  )}
                />
              </div>

              <div className="space-y-4 border-t pt-4">
                <h4 className="text-sm font-medium">Legal Agreements</h4>

                <FormField
                  control={step4Form.control}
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
                          <Button variant="link" className="p-0 h-auto text-primary underline" onClick={(e) => { e.preventDefault(); window.open('/terms', '_blank'); }}>
                            Terms and Conditions
                          </Button>
                        </FormLabel>
                        <FormMessage />
                      </div>
                    </FormItem>
                  )}
                />

                <FormField
                  control={step4Form.control}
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
                          <Button variant="link" className="p-0 h-auto text-primary underline" onClick={(e) => { e.preventDefault(); window.open('/privacy', '_blank'); }}>
                            Privacy Policy
                          </Button>
                        </FormLabel>
                        <FormMessage />
                      </div>
                    </FormItem>
                  )}
                />
              </div>

              <div className="flex gap-3 pt-6">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={handlePrevious}
                  className="flex-1"
                >
                  <ChevronLeft className="h-4 w-4 mr-2" />
                  Previous
                </Button>
                <Button 
                  type="submit" 
                  className="flex-1"
                  disabled={registerMutation.isPending}
                >
                  {registerMutation.isPending ? (
                    <>
                      <div className="h-4 w-4 mr-2 animate-spin rounded-full border-2 border-background border-t-transparent" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 mr-2" />
                      Create Account
                    </>
                  )}
                </Button>
              </div>
            </form>
          </Form>
        );

      default:
        return null;
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              {accountType === 'business' ? (
                <Building2 className="h-5 w-5" />
              ) : (
                <User className="h-5 w-5" />
              )}
              {accountType === 'business' ? 'Business Account Registration' : 'User Account Registration'}
            </DialogTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="h-8 w-8 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>Step {currentStep} of {totalSteps}</span>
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
              onClick={step4Form.handleSubmit(handleSubmit)}
              disabled={registerMutation.isPending}
              className="flex items-center gap-2"
            >
              {registerMutation.isPending ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                  Creating Account...
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  Complete Registration
                </>
              )}
            </Button>
          ) : (
            <Button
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
  );
}