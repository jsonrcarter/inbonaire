import * as React from 'react';
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useLocation, SUPPORTED_LOCATIONS, LocationCode } from '@/hooks/use-location';
import { useLanguage } from '@/hooks/use-language';
import { 
  MapPin, 
  Satellite, 
  Clock, 
  Trash2, 
  Globe, 
  Navigation,
  Info,
  Shield,
  Zap
} from 'lucide-react';
import { cn } from '@/lib/utils';

export default function LocationSettingsPage() {
  const { t } = useLanguage();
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

  const handleLocationSelect = (locationCode: LocationCode) => {
    setLocation(locationCode);
  };

  const handleGPSDetect = async () => {
    await detectLocation();
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader 
        title="Location Settings" 
        showSearch={false} 
        showBackButton={true}
      />
      
      <div className="container px-4 pb-20">
        <div className="max-w-2xl mx-auto space-y-6 mt-6">
          
          {/* Current Location Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5" />
                Current Location
              </CardTitle>
              <CardDescription>
                Your selected location determines which businesses and services you'll see
              </CardDescription>
            </CardHeader>
            <CardContent>
              {currentLocation && (
                <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/30">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{currentLocation.flag}</span>
                    <div>
                      <p className="font-semibold text-lg">{currentLocation.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {currentLocation.detectedViaGPS ? "📍 Auto-detected" : "📌 Manually selected"}
                      </p>
                    </div>
                  </div>
                  {currentLocation.detectedViaGPS && (
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                      <Satellite className="h-3 w-3 mr-1" />
                      GPS
                    </Badge>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* GPS Settings Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Navigation className="h-5 w-5" />
                Auto-Detection
              </CardTitle>
              <CardDescription>
                Allow the app to automatically detect your location for relevant local content
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <div className="text-base font-medium">Enable GPS Detection</div>
                  <div className="text-sm text-muted-foreground">
                    Automatically show businesses near your current location
                  </div>
                </div>
                <Switch
                  checked={isGPSEnabled}
                  onCheckedChange={toggleGPS}
                />
              </div>

              {isGPSEnabled && (
                <div className="pt-4 border-t">
                  <Button 
                    onClick={handleGPSDetect} 
                    disabled={isDetecting}
                    className="w-full"
                    variant="outline"
                  >
                    <Satellite className={cn(
                      "h-4 w-4 mr-2",
                      isDetecting && "animate-pulse"
                    )} />
                    {isDetecting ? "Detecting Location..." : "Detect My Location Now"}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Available Locations Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                Available Locations
              </CardTitle>
              <CardDescription>
                Select a location to explore businesses and services in that area
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3">
                {Object.entries(SUPPORTED_LOCATIONS).map(([code, location]) => (
                  <button
                    key={code}
                    onClick={() => handleLocationSelect(code as LocationCode)}
                    className={cn(
                      "flex items-center gap-3 p-4 border rounded-lg text-left transition-colors hover:bg-muted/50",
                      currentLocation?.code === code && "border-primary bg-primary/5"
                    )}
                  >
                    <span className="text-2xl">{location.flag}</span>
                    <div className="flex-1">
                      <p className="font-medium">{location.name}</p>
                      <p className="text-sm text-muted-foreground">{location.country}</p>
                    </div>
                    {currentLocation?.code === code && (
                      <Badge variant="secondary">Current</Badge>
                    )}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Recent Locations Card */}
          {recentLocations.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Recent Locations
                </CardTitle>
                <CardDescription>
                  Quickly switch between your recently visited locations
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  {recentLocations.map((location) => (
                    <div
                      key={`${location.code}-${location.timestamp}`}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-xl">{location.flag}</span>
                        <div>
                          <p className="font-medium">{location.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(location.timestamp).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleLocationSelect(location.code)}
                        disabled={currentLocation?.code === location.code}
                      >
                        {currentLocation?.code === location.code ? "Current" : "Select"}
                      </Button>
                    </div>
                  ))}
                </div>
                
                <div className="pt-4 border-t">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearRecentLocations}
                    className="w-full text-destructive hover:text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Clear Recent Locations
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Privacy & Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Privacy & Security
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert>
                <Info className="h-4 w-4" />
                <AlertDescription>
                  <div className="space-y-2">
                    <p className="font-medium">Your privacy matters</p>
                    <ul className="text-sm space-y-1 text-muted-foreground">
                      <li>• Location data is stored only on your device</li>
                      <li>• GPS coordinates are never shared with businesses</li>
                      <li>• You can disable location features at any time</li>
                      <li>• Anonymous usage data helps improve location accuracy</li>
                    </ul>
                  </div>
                </AlertDescription>
              </Alert>

              <div className="p-4 bg-muted/30 rounded-lg">
                <div className="flex items-start gap-3">
                  <Zap className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium text-sm">How location-based discovery works</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      When you select a location, we show you businesses within 50km of that area. 
                      Businesses can set their own service radius to appear in nearby searches.
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}