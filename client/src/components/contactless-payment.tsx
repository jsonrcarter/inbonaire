import { useState, useEffect } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { PaymentRequestButtonElement, useStripe } from '@stripe/react-stripe-js';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Smartphone, QrCode, Wallet, CheckCircle2, XCircle } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import QRCode from 'qrcode';

interface ContactlessPaymentProps {
  amount: number;
  currency?: string;
  description?: string;
  orderId?: string;
  onSuccess: (paymentData: any) => void;
  onError?: (error: any) => void;
}

export function ContactlessPayment({
  amount,
  currency = 'usd',
  description = 'inBonaire payment',
  orderId,
  onSuccess,
  onError
}: ContactlessPaymentProps) {
  const stripe = useStripe();
  const { toast } = useToast();
  const [paymentRequest, setPaymentRequest] = useState<any>(null);
  const [canMakePayment, setCanMakePayment] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState<string>('');
  const [paymentLink, setPaymentLink] = useState<string>('');
  const [showQRCode, setShowQRCode] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<'idle' | 'processing' | 'success' | 'error'>('idle');

  // Initialize Payment Request API (Apple Pay, Google Pay, Samsung Pay)
  useEffect(() => {
    if (!stripe) return;

    const pr = stripe.paymentRequest({
      country: 'US',
      currency: currency.toLowerCase(),
      total: {
        label: description,
        amount: Math.round(amount * 100), // Convert to cents
      },
      requestPayerName: true,
      requestPayerEmail: true,
    });

    // Check if Payment Request API is available
    pr.canMakePayment().then((result) => {
      if (result) {
        setPaymentRequest(pr);
        setCanMakePayment(true);
      }
    });

    // Handle payment method
    pr.on('paymentmethod', async (e) => {
      setProcessing(true);
      setPaymentStatus('processing');

      try {
        // Create payment intent on backend
        const response = await apiRequest('POST', '/api/create-payment-intent', {
          amount,
          currency,
          description,
          orderId
        });

        const { clientSecret, id } = await response.json();

        // Confirm payment with Payment Request API
        const { error: confirmError, paymentIntent } = await stripe.confirmCardPayment(
          clientSecret,
          { payment_method: e.paymentMethod.id },
          { handleActions: false }
        );

        if (confirmError) {
          e.complete('fail');
          setPaymentStatus('error');
          toast({
            title: "Payment Failed",
            description: confirmError.message,
            variant: "destructive",
          });
          onError?.(confirmError);
        } else if (paymentIntent.status === 'requires_action') {
          // Handle 3DS or additional authentication
          // Don't complete the payment request yet - wait for 3DS to finish
          
          try {
            const { error: actionError, paymentIntent: confirmedIntent } = await stripe.confirmCardPayment(clientSecret);
            
            if (actionError) {
              e.complete('fail');
              setPaymentStatus('error');
              toast({
                title: "Authentication Failed",
                description: actionError.message,
                variant: "destructive",
              });
              onError?.(actionError);
            } else if (confirmedIntent.status === 'succeeded') {
              e.complete('success');
              setPaymentStatus('success');
              toast({
                title: "Payment Successful",
                description: `Payment of $${amount.toFixed(2)} processed via contactless`,
              });
              onSuccess({
                paymentIntentId: confirmedIntent.id,
                amount,
                paymentMethod: 'contactless',
                timestamp: new Date()
              });
            } else {
              e.complete('fail');
              setPaymentStatus('error');
              const errorMsg = `Payment status: ${confirmedIntent.status}`;
              toast({
                title: "Payment Incomplete",
                description: errorMsg,
                variant: "destructive",
              });
              onError?.(new Error(errorMsg));
            }
          } catch (actionException: any) {
            e.complete('fail');
            setPaymentStatus('error');
            console.error('3DS authentication error:', actionException);
            toast({
              title: "Authentication Error",
              description: actionException.message || 'Failed to complete authentication',
              variant: "destructive",
            });
            onError?.(actionException);
          }
        } else if (paymentIntent.status === 'succeeded') {
          e.complete('success');
          setPaymentStatus('success');
          
          toast({
            title: "Payment Successful",
            description: `Payment of $${amount.toFixed(2)} processed via contactless`,
          });

          onSuccess({
            paymentIntentId: paymentIntent.id,
            amount,
            paymentMethod: 'contactless',
            timestamp: new Date()
          });
        } else {
          e.complete('fail');
          setPaymentStatus('error');
          const errorMsg = `Unexpected payment status: ${paymentIntent.status}`;
          toast({
            title: "Payment Error",
            description: errorMsg,
            variant: "destructive",
          });
          onError?.(new Error(errorMsg));
        }
      } catch (error: any) {
        e.complete('fail');
        setPaymentStatus('error');
        console.error('Payment error:', error);
        toast({
          title: "Payment Error",
          description: error.message || 'Failed to process payment',
          variant: "destructive",
        });
        onError?.(error);
      } finally {
        setProcessing(false);
      }
    });
  }, [stripe, amount, currency, description, orderId, onSuccess, onError, toast]);

  // Generate QR Code for payment
  const generateQRCode = async () => {
    setShowQRCode(true);
    try {
      // Create payment intent for QR code
      const response = await apiRequest('POST', '/api/create-payment-intent', {
        amount,
        currency,
        description,
        orderId
      });

      const { clientSecret, id } = await response.json();

      // Generate payment link to QR payment page with payment intent ID
      const link = `${window.location.origin}/qr-payment?payment_intent=${id}&client_secret=${encodeURIComponent(clientSecret)}`;
      setPaymentLink(link);

      // Generate QR code from link
      const qrDataUrl = await QRCode.toDataURL(link, {
        width: 300,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF',
        },
      });

      setQrCodeUrl(qrDataUrl);

      toast({
        title: "QR Code Generated",
        description: "Customer can scan to complete payment",
      });
    } catch (error: any) {
      console.error('QR Code generation error:', error);
      toast({
        title: "QR Code Error",
        description: error.message || 'Failed to generate QR code',
        variant: "destructive",
      });
    }
  };

  const getStatusIcon = () => {
    switch (paymentStatus) {
      case 'processing':
        return <Loader2 className="h-5 w-5 animate-spin text-blue-500" />;
      case 'success':
        return <CheckCircle2 className="h-5 w-5 text-green-500" />;
      case 'error':
        return <XCircle className="h-5 w-5 text-red-500" />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-4">
      {/* Payment Request Button (Apple Pay, Google Pay, Samsung Pay) */}
      {canMakePayment && paymentRequest && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">Digital Wallet Payment</CardTitle>
              {getStatusIcon()}
            </div>
            <CardDescription>
              Pay securely with Apple Pay, Google Pay, or Samsung Pay
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex gap-2 justify-center pb-2">
                <Badge variant="outline">Apple Pay</Badge>
                <Badge variant="outline">Google Pay</Badge>
                <Badge variant="outline">Samsung Pay</Badge>
              </div>
              
              <PaymentRequestButtonElement 
                options={{ 
                  paymentRequest,
                  style: {
                    paymentRequestButton: {
                      type: 'default',
                      theme: 'dark',
                      height: '48px',
                    }
                  }
                }} 
              />
              
              <p className="text-xs text-center text-muted-foreground">
                Amount: ${amount.toFixed(2)} {currency.toUpperCase()}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* QR Code Payment Option */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">QR Code Payment</CardTitle>
          </div>
          <CardDescription>
            Generate a QR code for contactless payment
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!showQRCode ? (
            <Button 
              onClick={generateQRCode}
              className="w-full"
              variant="outline"
            >
              <QrCode className="h-4 w-4 mr-2" />
              Generate Payment QR Code
            </Button>
          ) : (
            <div className="space-y-4">
              {qrCodeUrl && (
                <div className="flex flex-col items-center gap-3">
                  <div className="bg-white p-4 rounded-lg border-2 border-gray-200">
                    <img 
                      src={qrCodeUrl} 
                      alt="Payment QR Code" 
                      className="w-64 h-64"
                    />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-medium">Scan to Pay</p>
                    <p className="text-2xl font-bold text-primary">
                      ${amount.toFixed(2)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {description}
                    </p>
                  </div>
                  <Button 
                    onClick={() => setShowQRCode(false)}
                    variant="ghost"
                    size="sm"
                  >
                    Generate New Code
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Fallback message if no contactless payment available */}
      {!canMakePayment && !showQRCode && (
        <Card className="bg-muted">
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <Wallet className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-medium">Contactless Payment Options</p>
                <p className="text-xs text-muted-foreground">
                  Digital wallet payments are not available on this device. 
                  Use the QR code option or select another payment method.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Processing indicator */}
      {processing && (
        <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Processing contactless payment...
        </div>
      )}
    </div>
  );
}
