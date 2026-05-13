import * as React from 'react';
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useLocation, BONAIRE_LOCATION } from '@/hooks/use-location';
import { useLanguage } from '@/hooks/use-language';
import { 
  MapPin, 
  Satellite, 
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
    isDetecting,
    isGPSEnabled,
    detectLocation,
    toggleGPS,
  } = useLocation();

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

      <div className="container px-4 pb-nav-safe">
        <div className="max-w-2xl mx-auto space-y-6 mt-6">

          {/* Current Location Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                Current Location
              </CardTitle>
              <CardDescription>
                InBonaire is designed specifically for Bonaire, Kralendijk
              </CardDescription>
            </CardHeader>
            <CardContent>
              {currentLocation && (
                <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/30">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{BONAIRE_LOCATION.flag}</span>
                    <div>
                      <p className="font-semibold text-lg">{BONAIRE_LOCATION.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {currentLocation.detectedViaGPS ? "📍 GPS location detected" : "📌 Using default location"}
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
                GPS Detection
              </CardTitle>
              <CardDescription>
                Enable GPS to get personalized recommendations based on your exact location in Bonaire
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <div className="text-base font-medium">Enable GPS Detection</div>
                  <div className="text-sm text-muted-foreground">
                    Automatically detect your precise location within Bonaire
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
                    {isDetecting ? "Detecting Location..." : "Update My Location Now"}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* App Coverage Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Info className="h-5 w-5" />
                Service Area
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Alert>
                <MapPin className="h-4 w-4" />
                <AlertDescription>
                  <div className="space-y-2">
                    <p className="font-medium">Dedicated to Bonaire</p>
                    <p className="text-sm text-muted-foreground">
                      InBonaire is specifically designed for the beautiful island of Bonaire. 
                      All businesses, services, and features are tailored to serve the local community 
                      and visitors of Bonaire, Kralendijk.
                    </p>
                  </div>
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>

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
                      <li>• GPS coordinates are stored only on your device</li>
                      <li>• Location data is never shared with businesses or third parties</li>
                      <li>• You can disable GPS features at any time</li>
                      <li>• Location data helps provide relevant local content</li>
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
                      When GPS is enabled, we show you businesses and services closest to your current 
                      location within Bonaire. This helps you discover nearby restaurants, shops, and services 
                      more efficiently.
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