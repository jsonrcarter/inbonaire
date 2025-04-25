import { useState, useEffect } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { AppHeader } from "@/components/app-header";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useLocation, Link } from "wouter";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, CheckCircle } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// Initialize Stripe with the public key
if (!import.meta.env.VITE_STRIPE_PUBLIC_KEY) {
  throw new Error('Missing required environment variable: VITE_STRIPE_PUBLIC_KEY');
}

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLIC_KEY);

// Define subscription plans
const plans = [
  {
    id: 'daily-special',
    name: 'Daily Special',
    price: 5.50,
    duration: '1 day',
    description: 'Featured placement for 24 hours.',
    features: [
      'Top of category listing for 24 hours',
      'Highlighted business card',
      'Featured in "Daily Picks" section',
    ],
    stripePrice: 'price_daily' // This would be a real Stripe price ID in production
  },
  {
    id: 'weekly-special',
    name: 'Weekly Special',
    price: 17.50,
    duration: '7 days',
    description: 'Premium visibility for a full week.',
    features: [
      'Top of category listing for 7 days',
      'Highlighted business card',
      'Featured in "Weekly Specials" section',
      'Custom promotional badge',
    ],
    stripePrice: 'price_weekly' // This would be a real Stripe price ID in production
  },
  {
    id: 'monthly-promotion',
    name: 'Monthly Promotion',
    price: 40.00,
    duration: '30 days',
    description: 'Maximum visibility for a full month.',
    features: [
      'Top of category listing for 30 days',
      'Highlighted business card with premium border',
      'Featured in all promotional sections',
      'Custom promotional badge',
      'Social media promotion',
      'Advanced analytics and insights',
    ],
    stripePrice: 'price_monthly' // This would be a real Stripe price ID in production
  }
];

// The subscription form component
const SubscriptionForm = ({ businessId, planId }: { businessId: number, planId: string }) => {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) {
      // Stripe.js has not loaded yet
      return;
    }

    setProcessing(true);
    setErrorMessage('');

    try {
      const { error } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/subscription-success?plan=${planId}`,
        },
      });

      if (error) {
        setErrorMessage(error.message || 'Subscription failed. Please try again.');
        toast({
          title: 'Subscription Failed',
          description: error.message || 'There was an issue processing your subscription.',
          variant: 'destructive',
        });
      }
    } catch (error: any) {
      setErrorMessage(error.message || 'An unexpected error occurred.');
      toast({
        title: 'Error',
        description: 'An unexpected error occurred during subscription processing.',
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <PaymentElement />
      
      {errorMessage && (
        <div className="bg-red-50 text-red-600 p-3 rounded-md text-sm">
          {errorMessage}
        </div>
      )}
      
      <Button 
        type="submit" 
        className="w-full" 
        disabled={!stripe || processing}
      >
        {processing ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Processing...
          </>
        ) : (
          'Subscribe Now'
        )}
      </Button>
    </form>
  );
};

// Subscription page component
const BusinessSubscriptionPage = () => {
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [selectedPlan, setSelectedPlan] = useState(plans[1]); // Default to weekly plan
  const [isLoading, setIsLoading] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  // For demo purposes only - normally we'd use the actual business ID
  const businessId = 1;

  // Handle plan selection
  const handleSelectPlan = (plan) => {
    setSelectedPlan(plan);
    setClientSecret(null); // Reset client secret when changing plans
  };

  // Create subscription session
  const initiateSubscription = async () => {
    if (!user) {
      toast({
        title: 'Authentication Required',
        description: 'You must be logged in to subscribe to a plan.',
        variant: 'destructive',
      });
      setLocation('/auth');
      return;
    }
    
    setIsLoading(true);
    
    try {
      const response = await apiRequest('POST', '/api/create-subscription', {
        planId: selectedPlan.stripePrice,
        businessId: businessId,
      });
      
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.message || data.error || 'Could not create subscription');
      }
      
      setClientSecret(data.clientSecret);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to initiate subscription. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <AppHeader title="Business Subscription" showBackButton />
      
      <div className="container max-w-4xl mx-auto py-6 px-4">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-gray-800">Boost Your Business</h2>
          <p className="text-gray-600">Choose a promotional plan to increase your visibility and attract more customers.</p>
        </div>
        
        {!clientSecret ? (
          <>
            <Tabs defaultValue={selectedPlan.id} className="w-full">
              <TabsList className="grid grid-cols-3 mb-8">
                {plans.map((plan) => (
                  <TabsTrigger 
                    key={plan.id} 
                    value={plan.id}
                    onClick={() => handleSelectPlan(plan)}
                  >
                    {plan.name}
                  </TabsTrigger>
                ))}
              </TabsList>
              
              {plans.map((plan) => (
                <TabsContent key={plan.id} value={plan.id}>
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex justify-between items-center">
                        <span>{plan.name}</span>
                        <span className="text-2xl font-bold">${plan.price.toFixed(2)}</span>
                      </CardTitle>
                      <CardDescription>
                        {plan.description} Duration: {plan.duration}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <h3 className="font-medium mb-2">Features:</h3>
                      <ul className="space-y-2">
                        {plan.features.map((feature, index) => (
                          <li key={index} className="flex items-start">
                            <CheckCircle className="h-5 w-5 text-green-500 mr-2 flex-shrink-0 mt-0.5" />
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                    <CardFooter>
                      <Button 
                        className="w-full" 
                        onClick={initiateSubscription}
                        disabled={isLoading}
                      >
                        {isLoading ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Preparing Subscription...
                          </>
                        ) : (
                          'Subscribe Now'
                        )}
                      </Button>
                    </CardFooter>
                  </Card>
                </TabsContent>
              ))}
            </Tabs>
            
            <div className="mt-8 text-center text-sm text-gray-500">
              <p>
                By subscribing, you agree to our <Link href="/terms" className="underline text-primary">Terms of Service</Link> and <Link href="/privacy" className="underline text-primary">Privacy Policy</Link>.
              </p>
            </div>
          </>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Complete Your Subscription</CardTitle>
              <CardDescription>
                You're subscribing to the {selectedPlan.name} plan for ${selectedPlan.price.toFixed(2)}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Elements 
                stripe={stripePromise} 
                options={{ 
                  clientSecret,
                  appearance: {
                    theme: 'stripe',
                    variables: {
                      colorPrimary: '#0284c7',
                    },
                  },
                }}
              >
                <SubscriptionForm businessId={businessId} planId={selectedPlan.id} />
              </Elements>
            </CardContent>
            <CardFooter className="flex-col space-y-2">
              <p className="text-xs text-gray-500 text-center">
                Your payment is processed securely through Stripe.
                We do not store your card details on our servers.
              </p>
            </CardFooter>
          </Card>
        )}
      </div>
    </div>
  );
};

export default BusinessSubscriptionPage;