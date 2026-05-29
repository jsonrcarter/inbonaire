import * as React from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { uploadToServer } from "@/lib/upload";
import {
  CheckCircle2,
  ChevronRight,
  X,
  Store,
  Clock,
  CreditCard,
  Sparkles,
  Image,
  Package,
  Utensils,
  Briefcase,
  Camera,
  MapPin,
  Phone,
  Globe,
  Wallet,
  Banknote,
  Landmark,
} from "lucide-react";

interface Props {
  business: any;
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
  onStepSaved: (step: number) => void;
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DEFAULT_HOURS: Record<string, { open: string; close: string; closed: boolean }> = {
  Monday:    { open: "09:00", close: "22:00", closed: false },
  Tuesday:   { open: "09:00", close: "22:00", closed: false },
  Wednesday: { open: "09:00", close: "22:00", closed: false },
  Thursday:  { open: "09:00", close: "22:00", closed: false },
  Friday:    { open: "09:00", close: "22:00", closed: false },
  Saturday:  { open: "10:00", close: "23:00", closed: false },
  Sunday:    { open: "10:00", close: "21:00", closed: false },
};

const STEP_LABELS = [
  "Welcome",
  "Business Info",
  "First Listing",
  "Opening Hours",
  "Payments",
  "Go Live!",
];

export function OnboardingWizard({ business, isOpen, onClose, onComplete, onStepSaved }: Props) {
  const { toast } = useToast();
  const savedStep = business?.onboardingStep ?? 0;
  const [localStep, setLocalStep] = React.useState<number>(savedStep);
  const [saving, setSaving] = React.useState(false);

  // Step 1 state
  const [description, setDescription] = React.useState(business?.description ?? "");
  const [address, setAddress] = React.useState(business?.address ?? "");
  const [phone, setPhone] = React.useState(business?.phone ?? "");
  const [website, setWebsite] = React.useState(business?.website ?? "");
  const [logoUrl, setLogoUrl] = React.useState(business?.logoUrl ?? "");
  const [uploadingLogo, setUploadingLogo] = React.useState(false);
  const logoRef = React.useRef<HTMLInputElement>(null);

  // Step 3 state
  const [hours, setHours] = React.useState<Record<string, { open: string; close: string; closed: boolean }>>(
    business?.operatingHours ?? DEFAULT_HOURS
  );

  // Step 4 state — informational, no required DB save
  const [paymentAcknowledged, setPaymentAcknowledged] = React.useState(savedStep >= 4);

  React.useEffect(() => {
    if (business) {
      setDescription(business.description ?? "");
      setAddress(business.address ?? "");
      setPhone(business.phone ?? "");
      setWebsite(business.website ?? "");
      setLogoUrl(business.logoUrl ?? "");
      setHours(business.operatingHours ?? DEFAULT_HOURS);
      const step = business.onboardingStep ?? 0;
      setLocalStep(step);
      setPaymentAcknowledged(step >= 4);
    }
  }, [business?.id]);

  const patchBusiness = async (data: Record<string, unknown>) => {
    await apiRequest("PATCH", `/api/businesses/${business.id}`, data);
    queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
    queryClient.invalidateQueries({ queryKey: ["/api/businesses"] });
    queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business.id}`] });
  };

  const advanceTo = async (nextStep: number, extraData: Record<string, unknown> = {}) => {
    setSaving(true);
    try {
      await patchBusiness({ onboardingStep: nextStep, ...extraData });
      onStepSaved(nextStep);
      setLocalStep(nextStep);
    } catch {
      toast({ title: "Save failed", description: "Please try again.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (file: File) => {
    if (!business?.id) return;
    setUploadingLogo(true);
    try {
      const url = await uploadToServer(file, "business-logos", business.id);
      setLogoUrl(url);
    } catch {
      toast({ title: "Upload failed", variant: "destructive" });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleStep1Save = async () => {
    await advanceTo(2, {
      description: description.trim() || undefined,
      address: address.trim() || undefined,
      phone: phone.trim() || undefined,
      website: website.trim() || undefined,
      logoUrl: logoUrl || undefined,
    });
  };

  const handleStep3Save = async () => {
    await advanceTo(4, { operatingHours: hours });
  };

  const handleGoLive = async () => {
    setSaving(true);
    try {
      await patchBusiness({ onboardingStep: 5, isActive: true });
      onStepSaved(5);
      onComplete();
    } catch {
      toast({ title: "Failed to go live", description: "Please try again.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const dismiss = async () => {
    if (localStep === 0) {
      setSaving(true);
      try {
        await patchBusiness({ onboardingStep: 1 });
        onStepSaved(1);
      } catch { /* ignore */ } finally {
        setSaving(false);
      }
    }
    onClose();
  };

  const progressSteps = STEP_LABELS.slice(1);
  const progressIdx = Math.min(localStep - 1, progressSteps.length - 1);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) dismiss(); }}>
      <DialogContent
        className="max-w-2xl w-full max-h-[90vh] overflow-y-auto p-0"
        onInteractOutside={(e) => e.preventDefault()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-background border-b px-6 py-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted-foreground">
              {localStep === 0 ? "Welcome to inBonaire!" : `Step ${localStep} of 5`}
            </span>
            <button
              onClick={dismiss}
              className="text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {localStep > 0 && (
            <div className="flex gap-1">
              {progressSteps.map((label, i) => {
                const done = i < progressIdx;
                const active = i === progressIdx;
                return (
                  <div key={label} className="flex-1 flex flex-col gap-1">
                    <div
                      className={`h-1.5 rounded-full transition-colors ${
                        done ? "bg-green-500" : active ? "bg-primary" : "bg-muted"
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="px-6 py-6">
          {/* STEP 0: Welcome */}
          {localStep === 0 && (
            <div className="text-center space-y-6 py-4">
              <div className="w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
                <Sparkles className="h-10 w-10 text-primary" />
              </div>
              <div>
                <h2 className="text-2xl font-bold mb-2">Welcome to inBonaire!</h2>
                <p className="text-muted-foreground">
                  Congratulations, <strong>{business?.name}</strong> has been approved. Let's get you set up and ready to trade in just a few steps.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                {[
                  { icon: Store, label: "Business Info & Logo", desc: "Add your description, contact details, and photo" },
                  { icon: Package, label: "First Listing", desc: "Add your first menu item, product, or service" },
                  { icon: Clock, label: "Opening Hours", desc: "Let customers know when you're open" },
                  { icon: CreditCard, label: "Payments", desc: "Learn about payment options available to you" },
                ].map(({ icon: Icon, label, desc }) => (
                  <div key={label} className="flex gap-3 p-3 rounded-lg border bg-muted/20">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <Icon className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{label}</p>
                      <p className="text-xs text-muted-foreground">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Button size="lg" onClick={() => advanceTo(1)} disabled={saving} className="gap-2">
                  Set up my business <ChevronRight className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="lg" onClick={dismiss} disabled={saving}>
                  Do this later
                </Button>
              </div>
            </div>
          )}

          {/* STEP 1: Business Info */}
          {localStep === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">Business Info & Logo</h2>
                <p className="text-sm text-muted-foreground">Help customers find and recognise your business.</p>
              </div>

              {/* Logo */}
              <div className="flex items-center gap-4">
                <button
                  onClick={() => logoRef.current?.click()}
                  className="w-20 h-20 rounded-xl border-2 border-dashed border-muted-foreground/40 hover:border-primary/60 flex items-center justify-center overflow-hidden bg-muted/20 shrink-0 transition-colors"
                  disabled={uploadingLogo}
                >
                  {logoUrl ? (
                    <img src={logoUrl} alt="Logo" className="w-full h-full object-cover" />
                  ) : uploadingLogo ? (
                    <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Camera className="h-6 w-6 text-muted-foreground" />
                  )}
                </button>
                <div>
                  <p className="text-sm font-medium">Business Logo</p>
                  <p className="text-xs text-muted-foreground mb-2">PNG or JPG, square works best</p>
                  <Button variant="outline" size="sm" onClick={() => logoRef.current?.click()} disabled={uploadingLogo}>
                    <Image className="h-3.5 w-3.5 mr-1.5" />
                    {logoUrl ? "Change logo" : "Upload logo"}
                  </Button>
                </div>
                <input
                  ref={logoRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleLogoUpload(f);
                  }}
                />
              </div>

              <div className="space-y-4">
                <div>
                  <Label htmlFor="desc">Description</Label>
                  <Textarea
                    id="desc"
                    className="mt-1.5"
                    rows={3}
                    placeholder="Tell customers what makes your business special..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="address">
                      <MapPin className="h-3.5 w-3.5 inline mr-1" />Address
                    </Label>
                    <Input
                      id="address"
                      className="mt-1.5"
                      placeholder="e.g. Kaya Grandi 15, Kralendijk"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="phone">
                      <Phone className="h-3.5 w-3.5 inline mr-1" />Phone
                    </Label>
                    <Input
                      id="phone"
                      className="mt-1.5"
                      placeholder="+599 7..."
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="website">
                    <Globe className="h-3.5 w-3.5 inline mr-1" />Website <span className="text-muted-foreground font-normal">(optional)</span>
                  </Label>
                  <Input
                    id="website"
                    className="mt-1.5"
                    placeholder="https://yourbusiness.com"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex gap-3 justify-between pt-2">
                <Button variant="ghost" onClick={dismiss} disabled={saving}>Do this later</Button>
                <Button onClick={handleStep1Save} disabled={saving} className="gap-2">
                  {saving ? "Saving..." : "Save & continue"} <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 2: First Listing */}
          {localStep === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">Add Your First Listing</h2>
                <p className="text-sm text-muted-foreground">
                  Give customers something to browse. Add your first{" "}
                  {business?.businessType === "RESTAURANT" ? "menu item" : business?.businessType === "RETAIL" ? "product" : "service"}.
                </p>
              </div>

              <div className="rounded-xl border bg-muted/20 p-6 text-center space-y-4">
                {business?.businessType === "RESTAURANT" ? (
                  <Utensils className="h-12 w-12 mx-auto text-primary/60" />
                ) : business?.businessType === "RETAIL" ? (
                  <Package className="h-12 w-12 mx-auto text-primary/60" />
                ) : (
                  <Briefcase className="h-12 w-12 mx-auto text-primary/60" />
                )}
                <div>
                  <p className="font-medium mb-1">
                    {business?.businessType === "RESTAURANT"
                      ? "Menu Items & Categories"
                      : business?.businessType === "RETAIL"
                      ? "Products & Inventory"
                      : "Services"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Use the{" "}
                    <strong>
                      {business?.businessType === "RESTAURANT"
                        ? "Menu"
                        : business?.businessType === "RETAIL"
                        ? "Products"
                        : "Services"}
                    </strong>{" "}
                    tab in your dashboard to add and manage your listings. You can always come back to this wizard after adding one.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 justify-between pt-2">
                <Button variant="ghost" onClick={dismiss} disabled={saving}>Do this later</Button>
                <Button onClick={() => advanceTo(3)} disabled={saving} className="gap-2">
                  {saving ? "Saving..." : "I've added a listing, continue"} <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 3: Opening Hours */}
          {localStep === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">Opening Hours</h2>
                <p className="text-sm text-muted-foreground">Let customers know when you're open.</p>
              </div>

              <div className="space-y-2">
                {DAYS.map((day) => {
                  const h = hours[day] ?? { open: "09:00", close: "22:00", closed: false };
                  return (
                    <div key={day} className="flex items-center gap-3 p-3 rounded-lg border bg-muted/10">
                      <div className="w-24 shrink-0">
                        <p className="text-sm font-medium">{day.slice(0, 3)}</p>
                      </div>
                      <label className="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0">
                        <input
                          type="checkbox"
                          checked={h.closed}
                          onChange={(e) =>
                            setHours((prev) => ({ ...prev, [day]: { ...h, closed: e.target.checked } }))
                          }
                          className="w-3.5 h-3.5"
                        />
                        Closed
                      </label>
                      {!h.closed && (
                        <>
                          <input
                            type="time"
                            value={h.open}
                            onChange={(e) =>
                              setHours((prev) => ({ ...prev, [day]: { ...h, open: e.target.value } }))
                            }
                            className="text-sm border rounded px-2 py-1 bg-background w-28"
                          />
                          <span className="text-xs text-muted-foreground">to</span>
                          <input
                            type="time"
                            value={h.close}
                            onChange={(e) =>
                              setHours((prev) => ({ ...prev, [day]: { ...h, close: e.target.value } }))
                            }
                            className="text-sm border rounded px-2 py-1 bg-background w-28"
                          />
                        </>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-3 justify-between pt-2">
                <Button variant="ghost" onClick={dismiss} disabled={saving}>Do this later</Button>
                <Button onClick={handleStep3Save} disabled={saving} className="gap-2">
                  {saving ? "Saving..." : "Save & continue"} <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 4: Payment Methods */}
          {localStep === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">Payment Methods</h2>
                <p className="text-sm text-muted-foreground">inBonaire supports three payment channels out of the box.</p>
              </div>

              <div className="space-y-3">
                {[
                  {
                    icon: Wallet,
                    title: "inWallet",
                    desc: "Customers pay using their inBonaire wallet balance. No setup required — enabled by default.",
                    color: "text-green-600",
                    bg: "bg-green-50 dark:bg-green-900/20",
                    badge: "Ready",
                  },
                  {
                    icon: Banknote,
                    title: "Cash & Card (POS)",
                    desc: "Accept cash or physical card payments through your POS terminal. No configuration needed for cash.",
                    color: "text-blue-600",
                    bg: "bg-blue-50 dark:bg-blue-900/20",
                    badge: "Ready",
                  },
                  {
                    icon: Landmark,
                    title: "Sentoo (Local Bank Transfer)",
                    desc: "Let customers pay directly from their BES bank account via QR. Contact inBonaire to enable this for your account.",
                    color: "text-purple-600",
                    bg: "bg-purple-50 dark:bg-purple-900/20",
                    badge: "Contact us",
                  },
                ].map(({ icon: Icon, title, desc, color, bg, badge }) => (
                  <div key={title} className={`flex gap-4 p-4 rounded-xl border ${bg}`}>
                    <div className={`w-10 h-10 rounded-lg bg-white/70 dark:bg-black/20 flex items-center justify-center shrink-0`}>
                      <Icon className={`h-5 w-5 ${color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold">{title}</p>
                        <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${badge === "Ready" ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400" : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400"}`}>
                          {badge}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-3 justify-between pt-2">
                <Button variant="ghost" onClick={dismiss} disabled={saving}>Do this later</Button>
                <Button
                  onClick={async () => {
                    setPaymentAcknowledged(true);
                    await advanceTo(5);
                  }}
                  disabled={saving}
                  className="gap-2"
                >
                  {saving ? "Saving..." : "Got it, continue"} <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 5: Go Live */}
          {localStep === 5 && (
            <div className="space-y-6 text-center py-4">
              <div className="w-20 h-20 rounded-2xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center mx-auto">
                <CheckCircle2 className="h-10 w-10 text-green-600 dark:text-green-400" />
              </div>

              <div>
                <h2 className="text-2xl font-bold mb-2">You're all set!</h2>
                <p className="text-muted-foreground">
                  <strong>{business?.name}</strong> is ready to go live on inBonaire. Customers across Bonaire will be able to discover and order from you.
                </p>
              </div>

              <div className="rounded-xl border bg-muted/20 p-5 text-left space-y-3">
                <p className="text-sm font-semibold">Setup summary</p>
                {[
                  { label: "Business info & logo", done: !!(business?.description || business?.logoUrl) },
                  { label: "First listing added", done: true },
                  { label: "Opening hours set", done: !!business?.operatingHours },
                  { label: "Payment methods reviewed", done: true },
                ].map(({ label, done }) => (
                  <div key={label} className="flex items-center gap-3">
                    <CheckCircle2 className={`h-4 w-4 shrink-0 ${done ? "text-green-500" : "text-muted-foreground/40"}`} />
                    <span className={`text-sm ${done ? "" : "text-muted-foreground"}`}>{label}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Button size="lg" onClick={handleGoLive} disabled={saving} className="gap-2 bg-green-600 hover:bg-green-700">
                  {saving ? "Going live..." : "Go live!"} <Sparkles className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="lg" onClick={dismiss} disabled={saving}>
                  Review later
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
