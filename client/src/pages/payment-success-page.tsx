import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle } from "lucide-react";

const PaymentSuccessPage = () => {
  const [, setLocation] = useLocation();
  const [paymentIntent, setPaymentIntent] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Extract payment_intent from URL query parameters
    const searchParams = new URLSearchParams(window.location.search);
    const intent = searchParams.get('payment_intent');
    
    if (intent) {
      setPaymentIntent(intent);
    }
    
    // Simulate loading status
    const timer = setTimeout(() => {
      setLoading(false);
    }, 1500);
    
    return () => clearTimeout(timer);
  }, []);

  const handleReturnToHome = () => {
    setLocation('/');
  };

  const handleViewReceipt = () => {
    // In a real app, this would go to a receipt page with payment details
    // For now, we'll just print the paymentIntent to console
    console.log('Payment Intent ID:', paymentIntent);
    alert('This would show a detailed receipt in the full application.');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <AppHeader title="Payment Successful" showBackButton />
      
      <div className="container max-w-md mx-auto py-6 px-4">
        <Card>
          <CardHeader className="text-center">
            {loading ? (
              <div className="flex justify-center">
                <Loader2 className="h-12 w-12 text-primary animate-spin" />
              </div>
            ) : (
              <div className="flex justify-center">
                <CheckCircle className="h-16 w-16 text-green-500" />
              </div>
            )}
            <CardTitle className="mt-4 text-xl">
              {loading ? 'Confirming Payment...' : 'Payment Successful!'}
            </CardTitle>
            <CardDescription>
              {loading 
                ? 'Please wait while we confirm your payment details...' 
                : 'Your payment has been processed successfully.'}
            </CardDescription>
          </CardHeader>
          
          {!loading && (
            <>
              <CardContent className="text-center">
                <div className="p-4 bg-green-50 rounded-md my-4">
                  <p className="text-green-800 font-medium">
                    Thank you for your payment!
                  </p>
                  <p className="text-green-600 text-sm mt-1">
                    A confirmation has been sent to your email.
                  </p>
                </div>
                
                {paymentIntent && (
                  <div className="mt-4 text-xs text-gray-500">
                    Payment Reference: {paymentIntent.substring(0, 16)}...
                  </div>
                )}
              </CardContent>
              
              <CardFooter className="flex flex-col space-y-3">
                <Button 
                  variant="outline"
                  className="w-full"
                  onClick={handleViewReceipt}
                >
                  View Receipt
                </Button>
                
                <Button 
                  className="w-full"
                  onClick={handleReturnToHome}
                >
                  Return to Home
                </Button>
              </CardFooter>
            </>
          )}
        </Card>
      </div>
    </div>
  );
};

export default PaymentSuccessPage;