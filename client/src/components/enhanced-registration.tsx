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
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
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
  Sparkles,
  Shield,
  CheckCircle2,
  ChevronsUpDown
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { BusinessTypeSelector, SubCategorySelector } from "@/components/business-type-selector";

// Countries list with flags
const countries = [
  { code: "aw", name: "Aruba", flag: "🇦🇼" },
  { code: "bq", name: "Bonaire", flag: "🇧🇶" },
  { code: "cw", name: "Curaçao", flag: "🇨🇼" },
  { code: "us", name: "United States", flag: "🇺🇸" },
  { code: "ca", name: "Canada", flag: "🇨🇦" },
  { code: "nl", name: "Netherlands", flag: "🇳🇱" },
  { code: "ve", name: "Venezuela", flag: "🇻🇪" },
  { code: "co", name: "Colombia", flag: "🇨🇴" },
  { code: "br", name: "Brazil", flag: "🇧🇷" },
  { code: "gb", name: "United Kingdom", flag: "🇬🇧" },
  { code: "de", name: "Germany", flag: "🇩🇪" },
  { code: "fr", name: "France", flag: "🇫🇷" },
  { code: "es", name: "Spain", flag: "🇪🇸" },
  { code: "it", name: "Italy", flag: "🇮🇹" },
];

// Languages with native names
const languages = [
  { code: "en", name: "English", native: "English" },
  { code: "es", name: "Spanish", native: "Español" },
  { code: "nl", name: "Dutch", native: "Nederlands" },
  { code: "pt", name: "Portuguese", native: "Português" },
];

// Step schemas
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

const step2Schema = z.object({
  fullName: z.string().min(2, "Full name must be at least 2 characters"),
  phoneNumber: z.string().min(10, "Please enter a valid phone number"),
  dateOfBirth: z.string().min(1, "Date of birth is required"),
  gender: z.enum(["male", "female", "other", "prefer-not-to-say"]),
  country: z.string().min(1, "Please select your country"),
  preferredLanguage: z.string().min(1, "Please select your preferred language"),
  themePreference: z.enum(["light", "dark", "system"]),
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
  paymentMethod: z.enum(["card", "bank", "skip"]),
  cardNumber: z.string().optional(),
  expiryDate: z.string().optional(),
  cvv: z.string().optional(),
  cardholderName: z.string().optional(),
  billingAddress: z.string().optional(),
  bankAccount: z.string().optional(),
  routingNumber: z.string().optional(),
});

const step5AgreementsSchema = z.object({
  marketingEmails: z.boolean().default(false),
  smsNotifications: z.boolean().default(true),
  pushNotifications: z.boolean().default(true),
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
}

export default function EnhancedRegistration({ 
  isOpen, 
  onClose, 
  accountType 
}: EnhancedRegistrationProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<any>({});
  const [countryOpen, setCountryOpen] = useState(false);
  const [selectedCountry, setSelectedCountry] = useState("");
  const { registerMutation } = useAuth();
  const { toast } = useToast();

  const totalSteps = accountType === 'business' ? 6 : 5; // Business: Basic + Personal + Business + Payment + Agreements + Overview, User: Basic + Personal + Payment + Agreements + Overview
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
      country: "",
      preferredLanguage: "en",
      themePreference: "light",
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
      paymentMethod: "skip",
      cardNumber: "",
      expiryDate: "",
      cvv: "",
      cardholderName: "",
      billingAddress: "",
      bankAccount: "",
      routingNumber: "",
    },
  });

  const step5Form = useForm<Step5Data>({
    resolver: zodResolver(step5AgreementsSchema),
    defaultValues: {
      marketingEmails: false,
      smsNotifications: true,
      pushNotifications: true,
      termsAccepted: false,
      privacyAccepted: false,
    },
  });

  // Generate unique 6-digit ID
  const generateMakeId = () => {
    const id = Math.floor(100000 + Math.random() * 900000).toString();
    step1Form.setValue("makeId", id);
  };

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
          stepData = step1Form.getValues();
        }
        break;
      case 2:
        isValid = await step2Form.trigger();
        if (isValid) {
          stepData = step2Form.getValues();
        }
        break;
      case 3:
        if (accountType === 'business') {
          isValid = await step3Form.trigger();
          if (isValid) {
            stepData = step3Form.getValues();
          }
        } else {
          // Skip business step for user accounts
          setCurrentStep(4);
          return;
        }
        break;
      case 4:
        isValid = await step4Form.trigger();
        if (isValid) {
          stepData = step4Form.getValues();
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
    const completeData = {
      ...formData,
      role: accountType === 'business' ? 'BUSINESS' : 'CUSTOMER',
    };

    try {
      // Remove confirmPassword before submission
      const { confirmPassword, ...registrationData } = completeData;
      await registerMutation.mutateAsync(registrationData);
      
      // Clear localStorage backup on successful registration
      localStorage.removeItem('registrationFormData');
      
      toast({
        title: "Registration Successful!",
        description: "Welcome to inBonaire! Your account has been created successfully.",
        duration: 5000,
      });
      
      onClose();
    } catch (error) {
      console.error("Registration error:", error);
      toast({
        title: "Registration Failed",
        description: "Please check your information and try again.",
        variant: "destructive",
      });
    }
  };

  // Save form data to localStorage for persistence
  useEffect(() => {
    if (isOpen && Object.keys(formData).length > 0) {
      localStorage.setItem('registrationFormData', JSON.stringify({
        formData,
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
          if (savedFormData && Object.keys(savedFormData).length > 0) {
            setFormData(savedFormData);
            setCurrentStep(savedStep || 1);
            // Note: accountType is passed as prop, not state
          }
        }
      } catch (error) {
        console.error("Error restoring form data:", error);
      }
    }
  }, [isOpen]);

  // Reset form when modal closes
  useEffect(() => {
    if (!isOpen) {
      // Clear localStorage backup
      localStorage.removeItem('registrationFormData');
      setCurrentStep(1);
      setFormData({});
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
    4: "Payment Information",
    5: "Preferences & Agreements",
    6: "Account Overview"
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
                          <Input placeholder="123456" {...field} maxLength={6} className="min-w-0 flex-1" />
                        </FormControl>
                        <Button 
                          type="button" 
                          variant="outline" 
                          size="sm"
                          onClick={generateMakeId}
                          className="shrink-0"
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
                        <Input placeholder="johndoe" {...field} className="w-full" />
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
                        <Input type="password" placeholder="••••••••" {...field} className="w-full" />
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
                        <Input type="password" placeholder="••••••••" {...field} className="w-full" />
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
                        <Input placeholder="+1234567890" {...field} className="w-full" />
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
                        <Input type="date" {...field} className="w-full" />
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
                        className="grid grid-cols-1 sm:grid-cols-2 gap-4"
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

              <FormField
                control={step2Form.control}
                name="country"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel className="flex items-center gap-2">
                      <MapPin className="h-4 w-4" />
                      Country
                    </FormLabel>
                    <Popover open={countryOpen} onOpenChange={setCountryOpen}>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            role="combobox"
                            className={cn(
                              "justify-between",
                              !field.value && "text-muted-foreground"
                            )}
                          >
                            {field.value
                              ? countries.find((country) => country.code === field.value)?.flag + " " + countries.find((country) => country.code === field.value)?.name
                              : "Select country"}
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-[min(400px,90vw)] p-0">
                        <Command>
                          <CommandInput placeholder="Search country..." />
                          <CommandEmpty>No country found.</CommandEmpty>
                          <CommandGroup className="max-h-64 overflow-auto">
                            {countries.map((country) => (
                              <CommandItem
                                value={country.name}
                                key={country.code}
                                onSelect={() => {
                                  field.onChange(country.code);
                                  setCountryOpen(false);
                                }}
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    country.code === field.value
                                      ? "opacity-100"
                                      : "opacity-0"
                                  )}
                                />
                                <span className="mr-2">{country.flag}</span>
                                {country.name}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </Command>
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

                <FormField
                  control={step2Form.control}
                  name="themePreference"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2">
                        <Palette className="h-4 w-4" />
                        Theme Preference
                      </FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Select theme" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="light">☀️ Light Mode</SelectItem>
                          <SelectItem value="dark">🌙 Dark Mode</SelectItem>
                          <SelectItem value="system">🔄 System Default</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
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

      case 4:
        return (
          <Form {...step4Form}>
            <form className="space-y-6">
              <div className="text-center">
                <CreditCard className="h-12 w-12 mx-auto mb-4 text-primary" />
                <h3 className="text-lg font-semibold mb-2">Payment Information</h3>
                <p className="text-sm text-muted-foreground">
                  Add payment methods for seamless transactions (optional)
                </p>
              </div>

              <FormField
                control={step4Form.control}
                name="paymentMethod"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <FormLabel>Payment Method</FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        className="space-y-3"
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="card" id="card" />
                          <Label htmlFor="card" className="flex items-center gap-2">
                            <CreditCard className="h-4 w-4" />
                            Credit/Debit Card
                          </Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="bank" id="bank" />
                          <Label htmlFor="bank" className="flex items-center gap-2">
                            <Building2 className="h-4 w-4" />
                            Bank Account
                          </Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="skip" id="skip" />
                          <Label htmlFor="skip" className="flex items-center gap-2">
                            <X className="h-4 w-4" />
                            Skip for now
                          </Label>
                        </div>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {step4Form.watch("paymentMethod") === "card" && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-4"
                >
                  <FormField
                    control={step4Form.control}
                    name="cardholderName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Cardholder Name</FormLabel>
                        <FormControl>
                          <Input placeholder="John Doe" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <FormField
                      control={step4Form.control}
                      name="cardNumber"
                      render={({ field }) => (
                        <FormItem className="sm:col-span-2">
                          <FormLabel>Card Number</FormLabel>
                          <FormControl>
                            <Input placeholder="1234 5678 9012 3456" {...field} className="w-full" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={step4Form.control}
                      name="expiryDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Expiry</FormLabel>
                          <FormControl>
                            <Input placeholder="MM/YY" {...field} className="w-full" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      control={step4Form.control}
                      name="cvv"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>CVV</FormLabel>
                          <FormControl>
                            <Input placeholder="123" {...field} className="w-full" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={step4Form.control}
                    name="billingAddress"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Billing Address</FormLabel>
                        <FormControl>
                          <Textarea placeholder="Billing address" {...field} rows={2} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </motion.div>
              )}

              {step4Form.watch("paymentMethod") === "bank" && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      control={step4Form.control}
                      name="bankAccount"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Account Number</FormLabel>
                          <FormControl>
                            <Input placeholder="123456789" {...field} className="w-full" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={step4Form.control}
                      name="routingNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Routing Number</FormLabel>
                          <FormControl>
                            <Input placeholder="123456789" {...field} className="w-full" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </motion.div>
              )}
            </form>
          </Form>
        );

      case 5:
        return (
          <Form {...step5Form}>
            <form className="space-y-6">
              <div className="text-center">
                <Shield className="h-12 w-12 mx-auto mb-4 text-primary" />
                <h3 className="text-lg font-semibold mb-2">Preferences & Agreements</h3>
                <p className="text-sm text-muted-foreground">
                  Customize your experience and review our policies
                </p>
              </div>

              <div className="space-y-4">
                <h4 className="text-sm font-medium">Notification Preferences</h4>
                
                <FormField
                  control={step5Form.control}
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
                          📧 Marketing emails
                        </FormLabel>
                        <p className="text-xs text-muted-foreground">
                          Get updates about new features, local events, and special offers
                        </p>
                      </div>
                    </FormItem>
                  )}
                />

                <FormField
                  control={step5Form.control}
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
                          📱 SMS notifications
                        </FormLabel>
                        <p className="text-xs text-muted-foreground">
                          Receive important updates and alerts via SMS
                        </p>
                      </div>
                    </FormItem>
                  )}
                />

                <FormField
                  control={step5Form.control}
                  name="pushNotifications"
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
                          🔔 Push notifications
                        </FormLabel>
                        <p className="text-xs text-muted-foreground">
                          Get instant notifications on your device
                        </p>
                      </div>
                    </FormItem>
                  )}
                />
              </div>

              <Separator />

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
                          <Button variant="link" className="p-0 h-auto text-primary underline">
                            Terms and Conditions
                          </Button>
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
                          <Button variant="link" className="p-0 h-auto text-primary underline">
                            Privacy Policy
                          </Button>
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
                    <span className="text-muted-foreground">Make ID:</span>
                    <span className="font-mono">{allData.makeId}</span>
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
                    <span className="text-muted-foreground">Country:</span>
                    <span>
                      {countries.find(c => c.code === allData.country)?.flag} {countries.find(c => c.code === allData.country)?.name}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Language:</span>
                    <span>{languages.find(l => l.code === allData.preferredLanguage)?.native}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Theme:</span>
                    <span>
                      {allData.themePreference === 'light' && '☀️ Light Mode'}
                      {allData.themePreference === 'dark' && '🌙 Dark Mode'}
                      {allData.themePreference === 'system' && '🔄 System Default'}
                    </span>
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
                    Payment Method
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-sm">
                  {allData.paymentMethod === 'skip' && (
                    <div className="text-muted-foreground">No payment method added</div>
                  )}
                  {allData.paymentMethod === 'card' && (
                    <div>Credit/Debit Card (can be added later)</div>
                  )}
                  {allData.paymentMethod === 'bank' && (
                    <div>Bank Account (can be added later)</div>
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
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent className="w-[95vw] max-w-[600px] max-h-[90vh] overflow-y-auto mx-auto">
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