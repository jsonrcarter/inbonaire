import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { 
  Plane, 
  Home, 
  MapPin, 
  Languages, 
  DollarSign,
  Info,
  Sparkles
} from "lucide-react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useCurrencyStore, CurrencyToggle } from "./currency-toggle";

type UserMode = "tourist" | "resident";

interface TouristModeStore {
  mode: UserMode;
  showTouristInfo: boolean;
  preferredLanguage: string;
  setMode: (mode: UserMode) => void;
  setShowTouristInfo: (show: boolean) => void;
  setPreferredLanguage: (lang: string) => void;
}

export const useTouristModeStore = create<TouristModeStore>()(
  persist(
    (set) => ({
      mode: "resident",
      showTouristInfo: true,
      preferredLanguage: "en",
      setMode: (mode) => set({ mode }),
      setShowTouristInfo: (show) => set({ showTouristInfo: show }),
      setPreferredLanguage: (lang) => set({ preferredLanguage: lang }),
    }),
    {
      name: "inbonaire-tourist-mode",
    }
  )
);

interface TouristModeSelectorProps {
  variant?: "toggle" | "card" | "compact";
  onModeChange?: (mode: UserMode) => void;
}

export function TouristModeSelector({
  variant = "toggle",
  onModeChange,
}: TouristModeSelectorProps) {
  const { mode, setMode, showTouristInfo, setShowTouristInfo } = useTouristModeStore();
  const { setCurrency } = useCurrencyStore();

  const handleModeChange = (newMode: UserMode) => {
    setMode(newMode);
    if (newMode === "tourist") {
      setCurrency({ code: "USD", symbol: "$", name: "US Dollar", rate: 1 });
    }
    onModeChange?.(newMode);
  };

  if (variant === "compact") {
    return (
      <div className="flex items-center gap-2">
        <Button
          variant={mode === "resident" ? "default" : "outline"}
          size="sm"
          className="gap-1"
          onClick={() => handleModeChange("resident")}
        >
          <Home className="w-4 h-4" />
          Local
        </Button>
        <Button
          variant={mode === "tourist" ? "default" : "outline"}
          size="sm"
          className="gap-1"
          onClick={() => handleModeChange("tourist")}
        >
          <Plane className="w-4 h-4" />
          Visitor
        </Button>
      </div>
    );
  }

  if (variant === "card") {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            Personalize Your Experience
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant={mode === "resident" ? "default" : "outline"}
              className="h-auto flex-col gap-2 p-4"
              onClick={() => handleModeChange("resident")}
            >
              <Home className="w-6 h-6" />
              <span>I Live Here</span>
              <span className="text-xs opacity-70">
                Local prices & features
              </span>
            </Button>
            <Button
              variant={mode === "tourist" ? "default" : "outline"}
              className="h-auto flex-col gap-2 p-4"
              onClick={() => handleModeChange("tourist")}
            >
              <Plane className="w-6 h-6" />
              <span>I'm Visiting</span>
              <span className="text-xs opacity-70">
                Tourist info & tips
              </span>
            </Button>
          </div>

          {mode === "tourist" && (
            <div className="space-y-3 pt-2 border-t">
              <div className="flex items-center justify-between">
                <Label htmlFor="show-tourist-info" className="flex items-center gap-2">
                  <Info className="w-4 h-4" />
                  Show tourist information
                </Label>
                <Switch
                  id="show-tourist-info"
                  checked={showTouristInfo}
                  onCheckedChange={setShowTouristInfo}
                />
              </div>
              
              <div className="flex items-center justify-between">
                <Label className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4" />
                  Display currency
                </Label>
                <CurrencyToggle />
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-2">
        <Home className="w-4 h-4" />
        <span className="text-sm">Local</span>
      </div>
      <Switch
        checked={mode === "tourist"}
        onCheckedChange={(checked) => handleModeChange(checked ? "tourist" : "resident")}
      />
      <div className="flex items-center gap-2">
        <Plane className="w-4 h-4" />
        <span className="text-sm">Visitor</span>
      </div>
    </div>
  );
}

interface TouristInfoBannerProps {
  businessName: string;
  tips?: string[];
  nearbyAttractions?: { name: string; distance: string }[];
}

export function TouristInfoBanner({
  businessName,
  tips = [],
  nearbyAttractions = [],
}: TouristInfoBannerProps) {
  const { mode, showTouristInfo } = useTouristModeStore();
  const [showDetails, setShowDetails] = useState(false);

  const { data: tipConfig } = useQuery<{ percentages: number[] }>({
    queryKey: ['/api/config/tip-percentages'],
    staleTime: 30 * 60 * 1000,
    enabled: mode === 'tourist' && showTouristInfo,
  });
  const tipPercentages = tipConfig?.percentages ?? [10, 15, 20];
  const tipRange = `${tipPercentages[0]}–${tipPercentages[tipPercentages.length - 1]}%`;

  if (mode !== "tourist" || !showTouristInfo) {
    return null;
  }

  const defaultTips = [
    `Tipping is customary but not required (${tipRange})`,
    "Most places accept USD, but local currency may get better rates",
    "Business hours may vary - call ahead for reservations",
  ];

  const displayTips = tips.length > 0 ? tips : defaultTips;

  return (
    <>
      <div
        className="bg-gradient-to-r from-blue-50 to-cyan-50 dark:from-blue-950/30 dark:to-cyan-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-3 cursor-pointer"
        onClick={() => setShowDetails(true)}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Badge className="bg-blue-500">
              <Plane className="w-3 h-3 mr-1" />
              Visitor Tip
            </Badge>
            <span className="text-sm text-blue-800 dark:text-blue-200">
              Tap for local tips & info
            </span>
          </div>
          <Info className="w-4 h-4 text-blue-500" />
        </div>
      </div>

      <Dialog open={showDetails} onOpenChange={setShowDetails}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plane className="w-5 h-5 text-primary" />
              Visitor Information
            </DialogTitle>
            <DialogDescription>
              Tips for visiting {businessName}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <h4 className="font-medium mb-2 flex items-center gap-2">
                <Info className="w-4 h-4" />
                Good to Know
              </h4>
              <ul className="space-y-2">
                {displayTips.map((tip, i) => (
                  <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                    <span className="text-primary mt-1">•</span>
                    {tip}
                  </li>
                ))}
              </ul>
            </div>

            {nearbyAttractions.length > 0 && (
              <div>
                <h4 className="font-medium mb-2 flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  Nearby Attractions
                </h4>
                <ul className="space-y-2">
                  {nearbyAttractions.map((attraction, i) => (
                    <li key={i} className="text-sm flex items-center justify-between">
                      <span>{attraction.name}</span>
                      <Badge variant="outline">{attraction.distance}</Badge>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="pt-2 border-t">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">
                  Display prices in:
                </span>
                <CurrencyToggle />
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

interface TouristBadgeProps {
  className?: string;
}

export function TouristBadge({ className }: TouristBadgeProps) {
  const { mode } = useTouristModeStore();

  if (mode !== "tourist") {
    return null;
  }

  return (
    <Badge variant="secondary" className={className}>
      <Plane className="w-3 h-3 mr-1" />
      Visitor Mode
    </Badge>
  );
}
