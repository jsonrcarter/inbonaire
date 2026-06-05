import * as React from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { uploadToServer } from "@/lib/upload";
import {
  CheckCircle2,
  Circle,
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
  AlertCircle,
  ArrowLeft,
  ExternalLink,
} from "lucide-react";

interface Props {
  business: any;
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
  onStepSaved: (step: number) => void;
  /** Called when the user wants to navigate to a specific dashboard tab */
  onNavigateToTab?: (tab: string) => void;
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

const STEPS = [
  { id: 1, label: "Business Info", icon: Store },
  { id: 2, label: "First Listing", icon: Package },
  { id: 3, label: "Hours", icon: Clock },
  { id: 4, label: "Payments", icon: CreditCard },
  { id: 5, label: "Go Live", icon: Sparkles },
];

export function OnboardingWizard({ business, isOpen, onClose, onComplete, onStepSaved, onNavigateToTab }: Props) {
  const { toast } = useToast();
  const savedStep = business?.onboardingStep ?? 0;
  const [localStep, setLocalStep] = React.useState<number>(savedStep);
  // Track the highest step ever reached so chip navigation isn't broken by going back
  const [maxReachedStep, setMaxReachedStep] = React.useState<number>(savedStep);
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

  // Listing count query — used by both step 2 and the step 5 launch gate
  const { data: menuItems = [], refetch: refetchItems } = useQuery<any[]>({
    queryKey: ["/api/business/menu-items"],
    enabled: business?.businessType === "RESTAURANT" && isOpen,
    staleTime: 30_000,
  });

  const { data: products = [], refetch: refetchProducts } = useQuery<any[]>({
    queryKey: ["/api/products", business?.id],
    queryFn: async () => {
      const res = await fetch(`/api/products?businessId=${business.id}`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: business?.businessType === "SHOP" && !!business?.id && isOpen,
    staleTime: 30_000,
  });

  const { data: services = [], refetch: refetchServices } = useQuery<any[]>({
    queryKey: ["/api/business/services", business?.id],
    queryFn: async () => {
      const res = await fetch(`/api/business/${business.id}/services`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: business?.businessType === "SERVICE" && !!business?.id && isOpen,
    staleTime: 30_000,
  });

  const listingCount =
    business?.businessType === "RESTAURANT" ? menuItems.length :
    business?.businessType === "SHOP" ? products.length :
    business?.businessType === "SERVICE" ? services.length : 0;

  const listingLabel =
    business?.businessType === "RESTAURANT" ? "menu item" :
    business?.businessType === "SHOP" ? "product" : "service";

  const listingTabLabel =
    business?.businessType === "RESTAURANT" ? "Menu" :
    business?.businessType === "SHOP" ? "Products" : "Services";

  // Readiness checks for launch gate (step 5).
  // Hours check: only pass if explicitly saved to DB (not just initialized in local state).
  const readinessChecks = [
    {
      label: "Business description or logo added",
      done: !!(description.trim() || logoUrl),
      step: 1,
    },
    {
      label: `At least one ${listingLabel} added`,
      done: listingCount > 0,
      step: 2,
    },
    {
      label: "Opening hours configured",
      done: !!(business?.operatingHours && Object.keys(business.operatingHours).length > 0),
      step: 3,
    },
    {
      label: "Payment options reviewed",
      done: maxReachedStep >= 4,
      step: 4,
    },
  ];
  const allReady = readinessChecks.every((c) => c.done);
  const incompleteChecks = readinessChecks.filter((c) => !c.done);

  React.useEffect(() => {
    if (business) {
      setDescription(business.description ?? "");
      setAddress(business.address ?? "");
      setPhone(business.phone ?? "");
      setWebsite(business.website ?? "");
      setLogoUrl(business.logoUrl ?? "");
      setHours(business.operatingHours ?? DEFAULT_HOURS);
      const step = business.onboardingStep ?? 0;
      // Step 4 (payments) is informational — when the wizard reopens at DB step 4,
      // jump straight to the Go Live review screen (step 5 local) so the user
      // doesn't have to re-read payments info before seeing the launch gate.
      const effectiveStep = step === 4 ? 5 : step;
      setLocalStep(effectiveStep);
      setMaxReachedStep(effectiveStep);
    }
  }, [business?.id]);

  const patchBusiness = async (data: Record<string, unknown>) => {
    const res = await apiRequest("PATCH", `/api/businesses/${business.id}`, data);
    queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
    queryClient.invalidateQueries({ queryKey: ["/api/businesses"] });
    queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business.id}`] });
    return res;
  };

  const advanceTo = async (nextStep: number, extraData: Record<string, unknown> = {}) => {
    setSaving(true);
    try {
      await patchBusiness({ onboardingStep: nextStep, ...extraData });
      onStepSaved(nextStep);
      setLocalStep(nextStep);
      setMaxReachedStep((prev) => Math.max(prev, nextStep));
    } catch (err: any) {
      const msg = err?.message ?? "Please try again.";
      toast({ title: "Save failed", description: msg, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  // Allow jumping to any step the user has previously reached.
  // Uses maxReachedStep so back-navigation doesn't lock forward chips.
  const goToStep = (step: number) => {
    if (step <= maxReachedStep || step === localStep) setLocalStep(step);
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
    // Only send fields the backend accepts — strip anything not in the Zod schema
    await advanceTo(2, {
      ...(description.trim() ? { description: description.trim() } : {}),
      ...(address.trim() ? { address: address.trim() } : {}),
      ...(phone.trim() ? { phone: phone.trim() } : {}),
      ...(website.trim() ? { website: website.trim() } : {}),
      ...(logoUrl ? { logoUrl } : {}),
    });
  };

  const handleStep2Advance = async () => {
    await advanceTo(3);
  };

  const handleStep3Save = async () => {
    // Only send operatingHours — no extra fields
    await advanceTo(4, { operatingHours: hours });
  };

  // Step 4 is informational: advance maxReachedStep to 4 so the readiness check passes,
  // but don't write to DB (payments step is marked complete by reaching step 5 via go-live).
  const handleStep4Acknowledge = () => {
    setMaxReachedStep((prev) => Math.max(prev, 4));
    setLocalStep(5);
  };

  const handleGoLive = async () => {
    if (!allReady) return;
    setSaving(true);
    try {
      await apiRequest("POST", `/api/businesses/${business.id}/go-live`);
      queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
      queryClient.invalidateQueries({ queryKey: ["/api/businesses"] });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business.id}`] });
      onStepSaved(5);
      onComplete();
    } catch (err: any) {
      const msg = err?.message ?? "Please try again.";
      toast({ title: "Failed to go live", description: msg, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const dismiss = async () => {
    // Step 0 (welcome): advance DB to 1 so the banner shows on next visit
    if (localStep === 0) {
      setSaving(true);
      try {
        await patchBusiness({ onboardingStep: 1 });
        onStepSaved(1);
      } catch { /* best-effort */ } finally {
        setSaving(false);
      }
    }
    // Step 5 (Go Live review): DB is already at 4 (payments done); just close.
    // The dashboard banner shows for steps 1–4 so the user can always resume.
    onClose();
  };

  // Step 2: close wizard and navigate to the correct listing tab so the user
  // can add a listing, then return. The wizard will reopen at step 2.
  const handleGoAddListing = () => {
    onClose();
    if (onNavigateToTab) {
      onNavigateToTab(listingTabLabel.toLowerCase());
    }
  };

  const refetchListings = () => {
    if (business?.businessType === "RESTAURANT") refetchItems();
    else if (business?.businessType === "SHOP") refetchProducts();
    else refetchServices();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) dismiss(); }}>
      <DialogContent
        className="max-w-2xl w-full max-h-[90vh] overflow-y-auto p-0"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-background border-b px-6 py-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted-foreground">
              {localStep === 0 ? "Welcome to inBonaire!" : `Step ${localStep} of 5 — ${STEPS[localStep - 1]?.label}`}
            </span>
            <button
              onClick={dismiss}
              className="text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Step chips — shown from step 1 onward; previously reached steps are clickable */}
          {localStep > 0 && (
            <div className="flex gap-1.5">
              {STEPS.map((step) => {
                const done = step.id < localStep && step.id <= maxReachedStep;
                const active = step.id === localStep;
                const locked = step.id > maxReachedStep && step.id !== localStep;
                return (
                  <button
                    key={step.id}
                    disabled={locked}
                    onClick={() => goToStep(step.id)}
                    className={`flex-1 flex flex-col items-center gap-1 py-2 rounded-lg border text-xs font-medium transition-all
                      ${done ? "border-green-300 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900/40 cursor-pointer" : ""}
                      ${active ? "border-primary bg-primary/5 text-primary" : ""}
                      ${locked ? "border-muted bg-transparent text-muted-foreground/40 cursor-not-allowed" : ""}
                    `}
                    aria-label={done ? `Go back to step ${step.id}: ${step.label}` : step.label}
                  >
                    {done ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <Circle className={`h-3.5 w-3.5 ${active ? "text-primary" : "text-muted-foreground/30"}`} />
                    )}
                    <span className="hidden sm:block truncate">{step.label}</span>
                    <span className="sm:hidden">{step.id}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="px-6 py-6">
          {/* ── STEP 0: Welcome ── */}
          {localStep === 0 && (
            <div className="text-center space-y-6 py-4">
              <div className="w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
                <Sparkles className="h-10 w-10 text-primary" />
              </div>
              <div>
                <h2 className="text-2xl font-bold mb-2">Welcome to inBonaire!</h2>
                <p className="text-muted-foreground">
                  Congratulations — <strong>{business?.name}</strong> has been approved. Let's get you set up and ready to trade in just 5 steps.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                {[
                  { icon: Store, label: "Business Info & Logo", desc: "Description, contact details, and photo" },
                  { icon: Package, label: "First Listing", desc: "Add a menu item, product, or service" },
                  { icon: Clock, label: "Opening Hours", desc: "Tell customers when you're open" },
                  { icon: CreditCard, label: "Payment Options", desc: "Understand what payment methods you accept" },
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

          {/* ── STEP 1: Business Info ── */}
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
                <Button onClick={handleStep1Save} disabled={saving || uploadingLogo} className="gap-2">
                  {saving ? "Saving..." : "Save & continue"} {!saving && <ChevronRight className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          )}

          {/* ── STEP 2: First Listing ── */}
          {localStep === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold mb-1">Add Your First {listingLabel.charAt(0).toUpperCase() + listingLabel.slice(1)}</h2>
                <p className="text-sm text-muted-foreground">
                  Give customers something to browse. Use the <strong>{listingTabLabel}</strong> tab in your dashboard to add one.
                </p>
              </div>

              {/* Real-time listing status */}
              <div
                className={`rounded-xl border p-5 flex items-center gap-4 ${
                  listingCount > 0
                    ? "border-green-300 bg-green-50 dark:bg-green-900/20"
                    : "border-muted bg-muted/20"
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                    listingCount > 0
                      ? "bg-green-100 dark:bg-green-900/40"
                      : "bg-muted"
                  }`}
                >
                  {business?.businessType === "RESTAURANT" ? (
                    <Utensils className={`h-6 w-6 ${listingCount > 0 ? "text-green-600" : "text-muted-foreground"}`} />
                  ) : business?.businessType === "SHOP" ? (
                    <Package className={`h-6 w-6 ${listingCount > 0 ? "text-green-600" : "text-muted-foreground"}`} />
                  ) : (
                    <Briefcase className={`h-6 w-6 ${listingCount > 0 ? "text-green-600" : "text-muted-foreground"}`} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  {listingCount > 0 ? (
                    <>
                      <p className="font-semibold text-green-700 dark:text-green-400 flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4" />
                        {listingCount} {listingLabel}{listingCount !== 1 ? "s" : ""} added
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">You can add more from the {listingTabLabel} tab at any time.</p>
                    </>
                  ) : (
                    <>
                      <p className="font-medium text-sm">No {listingLabel}s yet</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Add at least one {listingLabel} so customers have something to browse.
                      </p>
                    </>
                  )}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={refetchListings}
                >
                  Refresh
                </Button>
              </div>

              {/* CTA to navigate away and add a listing — wizard will reopen at step 2 on return */}
              {listingCount === 0 && (
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-4 flex items-start gap-3">
                  <ExternalLink className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">Need to add a {listingLabel} first?</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Go to the <strong>{listingTabLabel}</strong> tab, add your first {listingLabel}, then come back — the wizard will pick up where you left off.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    onClick={handleGoAddListing}
                  >
                    Go to {listingTabLabel}
                  </Button>
                </div>
              )}

              <div className="flex gap-3 justify-between pt-2">
                <Button variant="outline" className="gap-1.5" onClick={() => goToStep(1)}>
                  <ArrowLeft className="h-3.5 w-3.5" /> Back
                </Button>
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={dismiss} disabled={saving}>Do this later</Button>
                  <Button
                    onClick={handleStep2Advance}
                    disabled={saving || listingCount === 0}
                    className="gap-2"
                    title={listingCount === 0 ? `Add at least one ${listingLabel} first` : undefined}
                  >
                    {saving ? "Saving..." : "Continue"} {!saving && <ChevronRight className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* ── STEP 3: Opening Hours ── */}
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
                      <label className="flex items-center gap-1.5 text-xs text-muted-foreground shrink-0 cursor-pointer">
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
                <Button variant="outline" className="gap-1.5" onClick={() => goToStep(2)}>
                  <ArrowLeft className="h-3.5 w-3.5" /> Back
                </Button>
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={dismiss} disabled={saving}>Do this later</Button>
                  <Button onClick={handleStep3Save} disabled={saving} className="gap-2">
                    {saving ? "Saving..." : "Save & continue"} {!saving && <ChevronRight className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* ── STEP 4: Payment Methods ── */}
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
                    badgeColor: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400",
                  },
                  {
                    icon: Banknote,
                    title: "Cash & Card (POS)",
                    desc: "Accept cash or physical card payments at your counter. No gateway configuration required.",
                    color: "text-blue-600",
                    bg: "bg-blue-50 dark:bg-blue-900/20",
                    badge: "Ready",
                    badgeColor: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400",
                  },
                ].map(({ icon: Icon, title, desc, color, bg, badge, badgeColor }) => (
                  <div key={title} className={`flex gap-4 p-4 rounded-xl border ${bg}`}>
                    <div className="w-10 h-10 rounded-lg bg-white/70 dark:bg-black/20 flex items-center justify-center shrink-0">
                      <Icon className={`h-5 w-5 ${color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold">{title}</p>
                        <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${badgeColor}`}>{badge}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-3 justify-between pt-2">
                <Button variant="outline" className="gap-1.5" onClick={() => goToStep(3)}>
                  <ArrowLeft className="h-3.5 w-3.5" /> Back
                </Button>
                <div className="flex gap-2">
                  <Button variant="ghost" onClick={dismiss} disabled={saving}>Do this later</Button>
                  <Button
                    onClick={handleStep4Acknowledge}
                    className="gap-2"
                  >
                    Got it, continue <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* ── STEP 5: Go Live ── */}
          {localStep === 5 && (
            <div className="space-y-6 py-2">
              <div className="text-center">
                <div
                  className={`w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-4 ${
                    allReady ? "bg-green-100 dark:bg-green-900/30" : "bg-amber-100 dark:bg-amber-900/30"
                  }`}
                >
                  {allReady ? (
                    <CheckCircle2 className="h-10 w-10 text-green-600 dark:text-green-400" />
                  ) : (
                    <AlertCircle className="h-10 w-10 text-amber-600 dark:text-amber-400" />
                  )}
                </div>
                <h2 className="text-2xl font-bold mb-2">
                  {allReady ? "You're all set!" : "Almost there!"}
                </h2>
                <p className="text-muted-foreground text-sm">
                  {allReady
                    ? `${business?.name} is ready to go live. Customers across Bonaire will be able to discover and order from you.`
                    : "A few things still need attention before you can go live."}
                </p>
              </div>

              {/* Readiness checklist */}
              <div className="rounded-xl border bg-muted/10 p-5 space-y-3">
                <p className="text-sm font-semibold mb-1">Setup checklist</p>
                {readinessChecks.map(({ label, done, step }) => (
                  <div key={label} className="flex items-center gap-3">
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-green-500" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0 text-amber-500" />
                    )}
                    <span className={`text-sm flex-1 ${done ? "" : "text-amber-700 dark:text-amber-400"}`}>{label}</span>
                    {!done && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="shrink-0 h-7 text-xs"
                        onClick={() => {
                          if (step === 2) refetchListings();
                          goToStep(step);
                        }}
                      >
                        Fix this
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              {!allReady && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800 p-3 flex gap-2">
                  <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    Complete the {incompleteChecks.length} item{incompleteChecks.length !== 1 ? "s" : ""} above to go live. Click "Fix this" to jump to that step.
                  </p>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 justify-between pt-2">
                <Button variant="outline" className="gap-1.5" onClick={() => goToStep(4)}>
                  <ArrowLeft className="h-3.5 w-3.5" /> Back
                </Button>
                <div className="flex gap-3">
                  {allReady && (
                    <Button variant="ghost" onClick={dismiss} disabled={saving}>
                      Review later
                    </Button>
                  )}
                  <Button
                    size="lg"
                    onClick={handleGoLive}
                    disabled={saving || !allReady}
                    className={`gap-2 ${allReady ? "bg-green-600 hover:bg-green-700" : ""}`}
                    title={!allReady ? "Complete all checklist items first" : undefined}
                  >
                    {saving ? "Going live..." : allReady ? "Launch My Business" : "Fix issues above"}
                    {!saving && allReady && <Sparkles className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
