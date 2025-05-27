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
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useLocation, SUPPORTED_LOCATIONS, LocationCode } from '@/hooks/use-location';
import { ChevronDown, MapPin, Satellite, Clock, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export function LocationSelector() {
  const {
    currentLocation,
    recentLocations,
    isDetecting,
    isGPSEnabled,
    setLocation,
    detectLocation,
    toggleGPS,
    clearRecentLocations,
  } = useLocation();

  const [open, setOpen] = React.useState(false);
  const [showSettings, setShowSettings] = React.useState(false);

  const handleLocationSelect = (locationCode: LocationCode) => {
    setLocation(locationCode);
    setOpen(false);
  };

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
            <div className="flex items-center gap-1.5">
              <span className="text-base">{currentLocation.flag}</span>
              <span className="font-medium">{currentLocation.name}</span>
            </div>
            <ChevronDown className="ml-1 h-3 w-3 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0" align="start">
          <Command>
            <CommandInput placeholder="Search locations..." />
            <CommandEmpty>No location found.</CommandEmpty>
            
            {/* GPS Detection */}
            <CommandGroup heading="Auto-Detect">
              <CommandItem onSelect={handleGPSDetect} disabled={isDetecting || !isGPSEnabled}>
                <Satellite className={cn(
                  "mr-2 h-4 w-4",
                  isDetecting ? "animate-pulse" : "",
                  !isGPSEnabled ? "opacity-50" : ""
                )} />
                <span className={cn(!isGPSEnabled && "opacity-50")}>
                  {isDetecting ? "Detecting location..." : "Use my current location"}
                </span>
                {currentLocation.detectedViaGPS && (
                  <Badge variant="secondary" className="ml-auto text-xs">
                    Current
                  </Badge>
                )}
              </CommandItem>
            </CommandGroup>

            {/* Recent Locations */}
            {recentLocations.length > 0 && (
              <CommandGroup heading="Recent">
                {recentLocations.slice(0, 3).map((location) => (
                  <CommandItem
                    key={location.code}
                    onSelect={() => handleLocationSelect(location.code)}
                  >
                    <Clock className="mr-2 h-4 w-4" />
                    <span className="mr-2">{location.flag}</span>
                    <span>{location.name}</span>
                    {currentLocation.code === location.code && (
                      <Badge variant="secondary" className="ml-auto text-xs">
                        Current
                      </Badge>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {/* All Locations */}
            <CommandGroup heading="All Locations">
              {Object.entries(SUPPORTED_LOCATIONS).map(([code, location]) => (
                <CommandItem
                  key={code}
                  onSelect={() => handleLocationSelect(code as LocationCode)}
                >
                  <MapPin className="mr-2 h-4 w-4" />
                  <span className="mr-2">{location.flag}</span>
                  <span>{location.name}</span>
                  {currentLocation.code === code && (
                    <Badge variant="secondary" className="ml-auto text-xs">
                      Current
                    </Badge>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>

            <Separator />
            
            {/* Settings */}
            <CommandGroup>
              <CommandItem onSelect={() => setShowSettings(true)}>
                <MapPin className="mr-2 h-4 w-4" />
                <span>Location Settings</span>
              </CommandItem>
            </CommandGroup>
          </Command>
        </PopoverContent>
      </Popover>

      {/* Location Settings Dialog */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Location Settings</DialogTitle>
            <DialogDescription>
              Manage your location preferences and detection settings.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-6">
            {/* Current Location Display */}
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center gap-3">
                <span className="text-2xl">{currentLocation.flag}</span>
                <div>
                  <p className="font-medium">{currentLocation.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {currentLocation.detectedViaGPS ? "Auto-detected" : "Manually selected"}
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
                <div className="text-base">Auto-detect location</div>
                <div className="text-sm text-muted-foreground">
                  Allow the app to detect your location automatically
                </div>
              </div>
              <Switch
                checked={isGPSEnabled}
                onCheckedChange={toggleGPS}
              />
            </div>

            {/* Recent Locations */}
            {recentLocations.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-medium">Recent Locations</h4>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearRecentLocations}
                    className="h-8 px-2 text-xs"
                  >
                    <Trash2 className="h-3 w-3 mr-1" />
                    Clear
                  </Button>
                </div>
                <div className="grid gap-2">
                  {recentLocations.map((location) => (
                    <div
                      key={`${location.code}-${location.timestamp}`}
                      className="flex items-center gap-3 p-2 border rounded text-sm"
                    >
                      <span>{location.flag}</span>
                      <span className="flex-1">{location.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(location.timestamp).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Privacy Notice */}
            <div className="p-3 bg-muted/50 rounded-lg text-xs text-muted-foreground">
              <p className="font-medium mb-1">Privacy Notice</p>
              <p>
                Location data is stored locally on your device and used only to show relevant 
                businesses and services in your area. Your location is never shared with third parties.
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}