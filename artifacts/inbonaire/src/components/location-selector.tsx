
import * as React from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { useLocation, BONAIRE_LOCATION } from '@/hooks/use-location';
import { ChevronDown, Satellite, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';

export function LocationSelector() {
  const {
    currentLocation,
    isDetecting,
    isGPSEnabled,
    detectLocation,
    toggleGPS,
  } = useLocation();

  const [open, setOpen] = React.useState(false);
  const [showSettings, setShowSettings] = React.useState(false);

  const handleGPSDetect = async () => {
    await detectLocation();
    setOpen(false);
  };

  if (!currentLocation) return null;

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            role="combobox"
            aria-expanded={open}
            className="w-auto justify-between px-2 py-1 h-8 text-sm hover:bg-muted/50"
          >
            <div className="flex items-center">
              <span className="text-base">{BONAIRE_LOCATION.flag}</span>
            </div>
            <ChevronDown className="ml-1 h-3 w-3 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-4" align="start">
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3 border rounded-lg bg-muted/30">
              <span className="text-2xl">{BONAIRE_LOCATION.flag}</span>
              <div>
                <p className="font-semibold">{BONAIRE_LOCATION.name}</p>
                <p className="text-sm text-muted-foreground">
                  {currentLocation.detectedViaGPS ? "GPS Detected" : "Default Location"}
                </p>
              </div>
              {currentLocation.detectedViaGPS && (
                <Badge variant="outline" className="ml-auto">GPS</Badge>
              )}
            </div>

            <div className="space-y-3">
              <Button
                onClick={handleGPSDetect}
                disabled={isDetecting || !isGPSEnabled}
                className="w-full"
                variant="outline"
              >
                <Satellite className={cn(
                  "mr-2 h-4 w-4",
                  isDetecting ? "animate-pulse" : "",
                  !isGPSEnabled ? "opacity-50" : ""
                )} />
                <span className={cn(!isGPSEnabled && "opacity-50")}>
                  {isDetecting ? "Detecting..." : "Update My Location"}
                </span>
              </Button>

              <Button
                onClick={() => setShowSettings(true)}
                variant="ghost"
                className="w-full"
              >
                <MapPin className="mr-2 h-4 w-4" />
                Location Settings
              </Button>
            </div>
          </div>
        </PopoverContent>
      </Popover>

      {/* Location Settings Dialog */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Location Settings</DialogTitle>
            <DialogDescription>
              Manage your GPS location detection settings for Bonaire.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            {/* Current Location Display */}
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center gap-3">
                <span className="text-2xl">{BONAIRE_LOCATION.flag}</span>
                <div>
                  <p className="font-medium">{BONAIRE_LOCATION.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {currentLocation.detectedViaGPS ? "GPS location detected" : "Using default location"}
                  </p>
                </div>
              </div>
              {currentLocation.detectedViaGPS && (
                <Badge variant="outline">GPS</Badge>
              )}
            </div>

            {/* GPS Toggle */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <div className="text-base">Enable GPS Detection</div>
                <div className="text-sm text-muted-foreground">
                  Automatically detect your precise location in Bonaire
                </div>
              </div>
              <Switch
                checked={isGPSEnabled}
                onCheckedChange={toggleGPS}
              />
            </div>

            {/* Privacy Notice */}
            <div className="p-3 bg-muted/50 rounded-lg text-xs text-muted-foreground">
              <p className="font-medium mb-1">Privacy Notice</p>
              <p>
                GPS location data is stored locally on your device and used only to show 
                relevant businesses and services in Bonaire. Your location is never shared with third parties.
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
