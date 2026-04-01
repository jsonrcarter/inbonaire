import { useState, useCallback } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { QRScanner } from "@/components/qr-scanner";
import { 
  QrCode, 
  Hash, 
  User,
  Loader2, 
  Phone, 
  Mail, 
  CheckCircle, 
  Search, 
  X, 
  Camera,
  UserCheck,
  Star
} from "lucide-react";

interface CustomerProfile {
  id: number;
  profileNumber: string;
  fullName: string;
  email?: string;
  phone?: string;
  profilePicture?: string;
  totalOrders?: number;
  loyaltyPoints?: number;
  isTopClient?: boolean;
  lastVisit?: string;
}

interface CustomerProfileLookupProps {
  onCustomerSelect: (customer: CustomerProfile) => void;
  selectedCustomer?: CustomerProfile | null;
  onClear?: () => void;
  compact?: boolean;
  placeholder?: string;
}

const PROFILE_NUMBER_PATTERN = /^\d{1,8}$/;

export function CustomerProfileLookup({
  onCustomerSelect,
  selectedCustomer,
  onClear,
  compact = false,
  placeholder = "Enter customer profile number..."
}: CustomerProfileLookupProps) {
  const { toast } = useToast();
  const [profileNumber, setProfileNumber] = useState("");
  const [showQRScanner, setShowQRScanner] = useState(false);

  const lookupMutation = useMutation({
    mutationFn: async (profNum: string) => {
      const response = await fetch(`/api/customers/lookup?profileNumber=${encodeURIComponent(profNum)}`, {
        credentials: 'include'
      });
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('Customer not found');
        }
        throw new Error('Failed to lookup customer');
      }
      return response.json() as Promise<CustomerProfile>;
    },
    onSuccess: (customer) => {
      setShowQRScanner(false);
      onCustomerSelect(customer);
      setProfileNumber("");
      toast({
        title: "Customer Found",
        description: `${customer.fullName} has been linked to this order`,
      });
    },
    onError: (error: Error) => {
      setShowQRScanner(false);
      if (error.message === 'Customer not found') {
        toast({
          title: "Customer Not Found",
          description: "No customer found with that profile number. Please check and try again.",
          variant: "destructive"
        });
      } else {
        toast({
          title: "Lookup Error",
          description: "Unable to search for customer. Please try again.",
          variant: "destructive"
        });
      }
    }
  });

  const validateProfileNumber = (num: string): boolean => {
    return PROFILE_NUMBER_PATTERN.test(num);
  };

  const handleSearch = () => {
    const trimmedNumber = profileNumber.trim();
    
    if (!trimmedNumber) {
      toast({
        title: "Profile Number Required",
        description: "Please enter a customer profile number",
        variant: "destructive"
      });
      return;
    }

    if (!validateProfileNumber(trimmedNumber)) {
      toast({
        title: "Invalid Format",
        description: "Profile number must be 1-8 digits",
        variant: "destructive"
      });
      return;
    }

    lookupMutation.mutate(trimmedNumber);
  };

  const qrTokenLookupMutation = useMutation({
    mutationFn: async (token: string) => {
      const response = await fetch(`/api/customers/lookup-by-qr?token=${encodeURIComponent(token)}`, {
        credentials: 'include'
      });
      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('Customer not found');
        }
        throw new Error('Failed to lookup customer');
      }
      return response.json() as Promise<CustomerProfile>;
    },
    onSuccess: (customer) => {
      setShowQRScanner(false);
      onCustomerSelect(customer);
      setProfileNumber("");
      toast({
        title: "Customer Found",
        description: `${customer.fullName} has been linked to this order`,
      });
    },
    onError: (error: Error) => {
      setShowQRScanner(false);
      toast({
        title: "Customer Not Found",
        description: error.message === 'Customer not found'
          ? "No customer found with that QR code. It may have been regenerated."
          : "Unable to search for customer. Please try again.",
        variant: "destructive"
      });
    }
  });

  const handleQRScan = () => {
    setShowQRScanner(true);
  };

  const handleQRResult = (scannedData: string) => {
    if (scannedData.startsWith('pqr_')) {
      qrTokenLookupMutation.mutate(scannedData);
      return;
    }
    const profileMatch = scannedData.match(/\d{1,8}/);
    if (profileMatch) {
      lookupMutation.mutate(profileMatch[0]);
    } else {
      setShowQRScanner(false);
      toast({
        title: "Invalid QR Code",
        description: "The scanned QR code doesn't contain a valid profile number",
        variant: "destructive"
      });
    }
  };

  const handleClear = () => {
    setProfileNumber("");
    if (onClear) onClear();
  };

  if (selectedCustomer) {
    return (
      <Card className="border-green-200 bg-green-50/50">
        <CardContent className={compact ? "p-3" : "p-4"}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                {selectedCustomer.profilePicture ? (
                  <img 
                    src={selectedCustomer.profilePicture} 
                    alt={selectedCustomer.fullName}
                    className="h-10 w-10 rounded-full object-cover"
                  />
                ) : (
                  <UserCheck className="h-5 w-5 text-green-600" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{selectedCustomer.fullName}</span>
                  {selectedCustomer.isTopClient && (
                    <Badge className="bg-amber-500 text-white text-xs">
                      <Star className="h-3 w-3 mr-1" />
                      Top Client
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Badge variant="secondary" className="font-mono text-xs">
                    #{selectedCustomer.profileNumber}
                  </Badge>
                  {selectedCustomer.totalOrders != null && (
                    <span>{selectedCustomer.totalOrders} orders</span>
                  )}
                  {selectedCustomer.loyaltyPoints != null && (
                    <span>{selectedCustomer.loyaltyPoints} pts</span>
                  )}
                </div>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClear}
              className="text-red-500 hover:text-red-700 hover:bg-red-50"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          
          {!compact && (selectedCustomer.email || selectedCustomer.phone) && (
            <div className="mt-3 pt-3 border-t border-green-200 flex flex-wrap gap-4 text-sm">
              {selectedCustomer.phone && (
                <span className="flex items-center gap-1 text-muted-foreground">
                  <Phone className="h-3 w-3" />
                  {selectedCustomer.phone}
                </span>
              )}
              {selectedCustomer.email && (
                <span className="flex items-center gap-1 text-muted-foreground">
                  <Mail className="h-3 w-3" />
                  {selectedCustomer.email}
                </span>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardContent className={compact ? "p-3" : "p-4"}>
          <div className="flex items-center gap-2 mb-3">
            <Hash className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">Customer Profile ID</span>
          </div>
          
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                placeholder={placeholder}
                value={profileNumber}
                onChange={(e) => setProfileNumber(e.target.value.replace(/\D/g, '').slice(0, 8))}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="font-mono pr-10"
              />
              {profileNumber && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 p-0"
                  onClick={() => setProfileNumber("")}
                >
                  <X className="h-3 w-3" />
                </Button>
              )}
            </div>
            
            <Button
              variant="outline"
              size="icon"
              onClick={handleQRScan}
              title="Scan QR Code"
            >
              <QrCode className="h-4 w-4" />
            </Button>
            
            <Button
              onClick={handleSearch}
              disabled={lookupMutation.isPending || !profileNumber}
            >
              {lookupMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
            </Button>
          </div>
          
          <p className="text-xs text-muted-foreground mt-2">
            Enter the customer's account number or scan their profile QR code to auto-fill their information.
          </p>
        </CardContent>
      </Card>

      <Dialog open={showQRScanner} onOpenChange={setShowQRScanner}>
        <DialogContent className="max-w-sm p-0 gap-0 overflow-hidden">
          <DialogHeader className="px-5 pt-5 pb-3">
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5" />
              Scan Customer QR Code
            </DialogTitle>
            <DialogDescription>
              Ask the customer to open their inBonaire app and tap <strong>My QR Code</strong>
            </DialogDescription>
          </DialogHeader>

          {/* Lookup in progress overlay (after scan, before result) */}
          {(qrTokenLookupMutation.isPending || lookupMutation.isPending) ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 px-5">
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Looking up customer…</p>
            </div>
          ) : (
            <div className="px-4 pb-5 space-y-3">
              {/* Instruction banner */}
              <div className="flex items-start gap-2 rounded-lg bg-muted/60 px-3 py-2.5">
                <QrCode className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
                <p className="text-xs text-muted-foreground leading-snug">
                  Ask the customer to open their <strong>inBonaire</strong> app, go to their profile, and show their QR code
                </p>
              </div>
              <QRScanner
                onScanSuccess={(result) => {
                  const scannedData = result?.rawData || '';
                  if (scannedData) {
                    handleQRResult(scannedData);
                  }
                }}
                onScanError={(error) => toast({ title: "Scan Error", description: error, variant: "destructive" })}
                onClose={() => setShowQRScanner(false)}
                title="Scan Profile QR"
                autoValidate={false}
                showFeedback={false}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

interface CustomerAccountBadgeProps {
  accountNumber?: string | null;
  showLabel?: boolean;
  size?: 'sm' | 'md';
}

export function CustomerAccountBadge({ 
  accountNumber, 
  showLabel = true,
  size = 'md' 
}: CustomerAccountBadgeProps) {
  if (!accountNumber) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        {showLabel && <span className={size === 'sm' ? 'text-xs' : 'text-sm'}>Profile ID:</span>}
        <Badge variant="outline" className={`${size === 'sm' ? 'text-xs' : 'text-sm'} text-muted-foreground`}>
          Guest
        </Badge>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Hash className={size === 'sm' ? 'h-3 w-3' : 'h-4 w-4'} />
      {showLabel && <span className={size === 'sm' ? 'text-xs' : 'text-sm'}>Profile ID:</span>}
      <Badge variant="secondary" className={`font-mono ${size === 'sm' ? 'text-xs' : 'text-sm'}`}>
        {accountNumber}
      </Badge>
    </div>
  );
}
