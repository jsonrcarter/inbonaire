import { useState, useEffect } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { useLocation } from 'wouter';
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle2, XCircle } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";

// Initialize Stripe
if (!import.meta.env.VITE_STRIPE_PUBLIC_KEY) {
  throw new Error('Missing required environment variable: VITE_STRIPE_PUBLIC_KEY');
}

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLIC_KEY);

// QR Payment Form Component
function QRPaymentForm({ clientSecret }: { clientSecret: string }) {
  const stripe = useStripe();
  const elements = useElements();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [processing, setProcessing] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) {
      return;
    }

    setProcessing(true);
    setPaymentStatus('processing');

    try {
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/payment-success`,
        },
        redirect: 'if_required',
      });

      if (error) {
        setPaymentStatus('error');
        toast({
          title: "Payment Failed",
          description: error.message,
          variant: "destructive",
        });
      } else if (paymentIntent && paymentIntent.status === 'succeeded') {
        setPaymentStatus('success');
        toast({
          title: "Payment Successful",
          description: "Your payment has been processed successfully",
        });
        
        // Redirect to success page after short delay
        setTimeout(() => {
          setLocation(`/payment-success?payment_intent=${paymentIntent.id}`);
        }, 1500);
      }
    } catch (err: any) {
      setPaymentStatus('error');
      console.error('Payment error:', err);
      toast({
        title: "Payment Error",
        description: err.message || 'An unexpected error occurred',
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <PaymentElement />
      
      {paymentStatus === 'success' && (
        <div className="flex items-center gap-2 text-green-600 bg-green-50 p-3 rounded-lg">
          <CheckCircle2 className="h-5 w-5" />
          <span className="text-sm font-medium">Payment successful! Redirecting...</span>
        </div>
      )}
      
      {paymentStatus === 'error' && (
        <div className="flex items-center gap-2 text-red-600 bg-red-50 p-3 rounded-lg">
          <XCircle className="h-5 w-5" />
          <span className="text-sm font-medium">Payment failed. Please try again.</span>
        </div>
      )}
      
      <Button 
        type="submit" 
        className="w-full" 
        disabled={!stripe || processing || paymentStatus === 'success'}
      >
        {processing ? (
          <>
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            Processing Payment...
          </>
        ) : paymentStatus === 'success' ? (
          'Payment Complete'
        ) : (
          'Complete Payment'
        )}
      </Button>
    </form>
  );
}

export default function QRPaymentPage() {
  const [clientSecret, setClientSecret] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    // Get payment intent details from URL
    const params = new URLSearchParams(window.location.search);
    const paymentIntentId = params.get('payment_intent');
    const secret = params.get('client_secret');

    if (!paymentIntentId || !secret) {
      setError('No payment information found');
      setLoading(false);
      return;
    }

    // Validate and set the client secret
    try {
      setClientSecret(secret);
      setLoading(false);
    } catch (err) {
      setError('Invalid payment information');
      setLoading(false);
    }
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <AppHeader title="Complete Payment" showBackButton />
      
      <div className="container max-w-md mx-auto py-6 px-4">
        {loading ? (
          <Card>
            <CardContent className="pt-6">
              <div className="flex flex-col items-center text-center space-y-3">
                <Loader2 className="h-12 w-12 text-primary animate-spin" />
                <p className="text-sm text-muted-foreground">Loading payment details...</p>
              </div>
            </CardContent>
          </Card>
        ) : error ? (
          <Card className="border-red-200 bg-red-50">
            <CardHeader>
              <CardTitle className="text-red-900">Payment Error</CardTitle>
              <CardDescription className="text-red-700">{error}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-red-600">
                Please request a new payment QR code from the merchant.
              </p>
            </CardContent>
          </Card>
        ) : clientSecret ? (
          <Card>
            <CardHeader>
              <CardTitle>Complete Your Payment</CardTitle>
              <CardDescription>
                Securely complete your payment using the form below
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Elements stripe={stripePromise} options={{ clientSecret }}>
                <QRPaymentForm clientSecret={clientSecret} />
              </Elements>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
