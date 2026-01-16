import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { 
  QrCode, 
  Hash, 
  User, 
  Phone, 
  Mail, 
  CheckCircle, 
  Search, 
  X, 
  Loader2,
  Camera,
  UserCheck,
  Star
} from "lucide-react";

interface CustomerProfile {
  id: number;
  accountNumber: string;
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

const ACCOUNT_NUMBER_PATTERN = /^IB-\d{4}-\d{5}$/;

export function CustomerProfileLookup({
  onCustomerSelect,
  selectedCustomer,
  onClear,
  compact = false,
  placeholder = "Enter customer account number (e.g., IB-2024-00123)..."
}: CustomerProfileLookupProps) {
  const { toast } = useToast();
  const [accountNumber, setAccountNumber] = useState("");
  const [showQRScanner, setShowQRScanner] = useState(false);

  const lookupMutation = useMutation({
    mutationFn: async (accNum: string) => {
      const response = await fetch(`/api/customers/lookup?accountNumber=${encodeURIComponent(accNum)}`, {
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
      onCustomerSelect(customer);
      setAccountNumber("");
      toast({
        title: "Customer Found",
        description: `${customer.fullName} has been linked to this order`,
      });
    },
    onError: (error: Error) => {
      if (error.message === 'Customer not found') {
        toast({
          title: "Customer Not Found",
          description: "No customer found with that account number. Please check and try again.",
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

  const validateAccountNumber = (num: string): boolean => {
    return ACCOUNT_NUMBER_PATTERN.test(num);
  };

  const handleSearch = () => {
    const trimmedNumber = accountNumber.trim().toUpperCase();
    
    if (!trimmedNumber) {
      toast({
        title: "Account Number Required",
        description: "Please enter a customer account number",
        variant: "destructive"
      });
      return;
    }

    if (!validateAccountNumber(trimmedNumber)) {
      toast({
        title: "Invalid Format",
        description: "Account number must be in format: IB-YYYY-NNNNN (e.g., IB-2024-00123)",
        variant: "destructive"
      });
      return;
    }

    lookupMutation.mutate(trimmedNumber);
  };

  const handleQRScan = () => {
    setShowQRScanner(true);
  };

  const handleQRResult = (scannedData: string) => {
    setShowQRScanner(false);
    const accountMatch = scannedData.match(/IB-\d{4}-\d{5}/);
    if (accountMatch) {
      lookupMutation.mutate(accountMatch[0]);
    } else {
      toast({
        title: "Invalid QR Code",
        description: "The scanned QR code doesn't contain a valid account number",
        variant: "destructive"
      });
    }
  };

  const handleClear = () => {
    setAccountNumber("");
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
                    {selectedCustomer.accountNumber}
                  </Badge>
                  {selectedCustomer.totalOrders && (
                    <span>{selectedCustomer.totalOrders} orders</span>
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
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="font-mono pr-10"
              />
              {accountNumber && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 p-0"
                  onClick={() => setAccountNumber("")}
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
              disabled={lookupMutation.isPending || !accountNumber}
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
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5" />
              Scan Customer QR Code
            </DialogTitle>
            <DialogDescription>
              Ask the customer to show their inBonaire profile QR code
            </DialogDescription>
          </DialogHeader>
          
          <div className="aspect-square bg-muted rounded-lg flex flex-col items-center justify-center gap-4">
            <Camera className="h-16 w-16 text-muted-foreground" />
            <p className="text-sm text-muted-foreground text-center px-4">
              Camera access required. Position the QR code within the frame.
            </p>
            <Button
              variant="outline"
              onClick={() => {
                handleQRResult("IB-2024-00147");
              }}
            >
              Simulate Scan (Demo)
            </Button>
          </div>
          
          <div className="text-center">
            <p className="text-xs text-muted-foreground">
              Or enter the account number manually below
            </p>
          </div>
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
