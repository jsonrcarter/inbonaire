import { useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements } from '@stripe/react-stripe-js';
import { useLocation } from 'wouter';
import { AppHeader } from "@/components/app-header";
import { ContactlessPayment } from "@/components/contactless-payment";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2 } from 'lucide-react';

// Initialize Stripe
if (!import.meta.env.VITE_STRIPE_PUBLIC_KEY) {
  throw new Error('Missing required environment variable: VITE_STRIPE_PUBLIC_KEY');
}

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLIC_KEY);

export default function ContactlessPaymentPage() {
  const [, setLocation] = useLocation();
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  
  // Demo order data - in production this would come from props/route params
  const amount = 114.5;
  const description = "inBonaire Order Payment";
  const orderId = "demo-order-123";

  const handlePaymentSuccess = (paymentData: any) => {
    console.log('Payment successful:', paymentData);
    setPaymentSuccess(true);
    
    // Redirect to success page after short delay
    setTimeout(() => {
      setLocation('/payment-success?payment_intent=' + paymentData.paymentIntentId);
    }, 2000);
  };

  const handlePaymentError = (error: any) => {
    console.error('Payment error:', error);
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader title="Contactless Payment" showBackButton />
      
      <div className="container max-w-2xl mx-auto py-6 px-4">
        {paymentSuccess ? (
          <Card className="border-green-200 bg-green-50">
            <CardContent className="pt-6">
              <div className="flex flex-col items-center text-center space-y-3">
                <CheckCircle2 className="h-16 w-16 text-green-500" />
                <h3 className="text-xl font-bold">Payment Successful!</h3>
                <p className="text-sm text-muted-foreground">
                  Your contactless payment has been processed
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="mb-6">
              <Card>
                <CardHeader>
                  <CardTitle>Secure Contactless Payment</CardTitle>
                  <CardDescription>
                    Pay quickly and securely using your digital wallet or QR code
                  </CardDescription>
                  <div className="flex gap-2 mt-3">
                    <Badge>Apple Pay</Badge>
                    <Badge>Google Pay</Badge>
                    <Badge>Samsung Pay</Badge>
                    <Badge variant="outline">QR Code</Badge>
                  </div>
                </CardHeader>
              </Card>
            </div>

            <Elements stripe={stripePromise}>
              <ContactlessPayment
                amount={amount}
                currency="usd"
                description={description}
                orderId={orderId}
                onSuccess={handlePaymentSuccess}
                onError={handlePaymentError}
              />
            </Elements>
          </>
        )}
      </div>
    </div>
  );
}
