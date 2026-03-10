import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Download, DollarSign, TrendingUp, Zap, FileText } from "lucide-react";
import { downloadPricingPDF } from "@/lib/generate-pricing-pdf";
import { AppHeader } from "@/components/app-header";
import { useLanguage } from "@/hooks/use-language";

export default function PricingPage() {
  const { t } = useLanguage();
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownloadPDF = async () => {
    setIsDownloading(true);
    try {
      downloadPricingPDF();
    } finally {
      setIsDownloading(false);
    }
  };

  const handleDownloadCSV = () => {
    window.location.href = '/api/pricing-export';
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20">
      <AppHeader />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header with Download Buttons */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-12">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-2">Pricing & Fees</h1>
            <p className="text-muted-foreground">Complete breakdown of all transaction costs, subscriptions, and advertising options</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <Button
              onClick={handleDownloadCSV}
              variant="outline"
              className="flex items-center gap-2 whitespace-nowrap"
              size="lg"
            >
              <Download className="h-5 w-5" />
              Download CSV
            </Button>
            <Button
              onClick={handleDownloadPDF}
              disabled={isDownloading}
              className="flex items-center gap-2 whitespace-nowrap"
              size="lg"
            >
              <Download className="h-5 w-5" />
              {isDownloading ? "Downloading..." : "Download PDF"}
            </Button>
          </div>
        </div>

        {/* Transaction Fees */}
        <div className="mb-12">
          <h2 className="text-2xl font-bold mb-6">Transaction Fees</h2>
          <div className="grid md:grid-cols-2 gap-6">
            {/* Online Orders */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-blue-500" />
                  Online Orders
                </CardTitle>
                <CardDescription>App & Wallet Payments</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h4 className="font-semibold text-sm mb-3">Platform Fee (Business Pays)</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li>• Under $15: <span className="font-bold text-foreground">8%</span></li>
                    <li>• $15 – $39.99: <span className="font-bold text-foreground">7.5%</span></li>
                    <li>• $40+: <span className="font-bold text-foreground">6.5%</span></li>
                  </ul>
                </div>
                <div className="pt-4 border-t">
                  <h4 className="font-semibold text-sm mb-3">Consumer Service Fee</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li>• Under $15: <span className="font-bold text-foreground">+$0.50</span></li>
                    <li>• $15–$49.99: <span className="font-bold text-foreground">+$0.75</span></li>
                    <li>• $50+: <span className="font-bold text-foreground">+$1.00</span></li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            {/* In-Person */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-green-500" />
                  In-Person POS
                </CardTitle>
                <CardDescription>Teams App (Restaurants)</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="bg-gradient-to-r from-green-50 to-blue-50 p-6 rounded-lg border border-green-200">
                    <p className="text-sm text-muted-foreground mb-2">Per Transaction</p>
                    <p className="text-3xl font-bold">2.8% + $0.15</p>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Applied to all in-person transactions processed through the Teams POS app
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Tax Rates */}
        <div className="mb-12">
          <h2 className="text-2xl font-bold mb-6">Tax Rates</h2>
          <Card>
            <CardHeader>
              <CardTitle>Bonaire Expenditure Tax</CardTitle>
              <CardDescription>Applied based on product/service type</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 gap-8">
                <div>
                  <h4 className="font-semibold mb-2">Goods</h4>
                  <p className="text-3xl font-bold text-blue-600">8%</p>
                  <p className="text-sm text-muted-foreground mt-2">Products, shopping, retail items</p>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Services</h4>
                  <p className="text-3xl font-bold text-blue-600">6%</p>
                  <p className="text-sm text-muted-foreground mt-2">Restaurants, bookings, rentals</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Subscriptions */}
        <div className="mb-12">
          <h2 className="text-2xl font-bold mb-6">Subscription Plans</h2>
          <p className="text-muted-foreground mb-6">All plans billed monthly via CXPay card payment</p>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                name: "Business Account",
                cost: "$40",
                trial: "First month free",
                features: ["Business dashboard", "Analytics & insights", "Menu management", "Profile listing", "Customer reviews"]
              },
              {
                name: "inBonaire Teams",
                cost: "$65",
                trial: "First month free",
                features: ["Full POS system", "Order management", "Restaurant tools", "Staff management", "Inventory tracking", "Real-time sync"]
              },
              {
                name: "Happy Hour Club",
                cost: "$80",
                trial: "No free trial",
                features: ["Premium Happy Hour listing", "Featured placement", "Special badge", "Priority visibility", "Analytics dashboard"]
              }
            ].map((plan) => (
              <Card key={plan.name} className="flex flex-col">
                <CardHeader>
                  <CardTitle>{plan.name}</CardTitle>
                  {plan.trial === "First month free" && (
                    <Badge variant="secondary" className="w-fit">✓ {plan.trial}</Badge>
                  )}
                </CardHeader>
                <CardContent className="flex-1 flex flex-col">
                  <div className="mb-6">
                    <p className="text-4xl font-bold">{plan.cost}</p>
                    <p className="text-sm text-muted-foreground">/month</p>
                  </div>
                  <ul className="space-y-2 flex-1">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex gap-2 text-sm">
                        <span className="text-green-600 font-bold">✓</span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Advertising */}
        <div className="mb-12">
          <h2 className="text-2xl font-bold mb-6">Advertising & Promotions</h2>
          <div className="grid md:grid-cols-2 gap-6">
            {[
              { name: "Special Offer Posting", cost: "$3.00", period: "/day" },
              { name: "Category Banner Ad", cost: "$3.00", period: "/day" },
              { name: "Weekly Special Package", cost: "$27", period: "7 days" },
              { name: "Monthly Banner Package", cost: "$95", period: "30 days" },
              { name: "Event Posting Fee", cost: "$20", period: "one-time" },
              { name: "Tour Listing Fee", cost: "$80", period: "one-time" }
            ].map((ad) => (
              <Card key={ad.name}>
                <CardContent className="pt-6">
                  <h4 className="font-semibold mb-3">{ad.name}</h4>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold">{ad.cost}</span>
                    <span className="text-muted-foreground text-sm">/{ad.period}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Other Fees */}
        <div>
          <h2 className="text-2xl font-bold mb-6">Other Fees</h2>
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-start gap-4">
                <div className="text-2xl text-muted-foreground">•</div>
                <div>
                  <h4 className="font-semibold">Delivery Fee</h4>
                  <p className="text-muted-foreground">$3.50 per delivery order (added to customer total)</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="text-2xl text-muted-foreground">•</div>
                <div>
                  <h4 className="font-semibold">New Business Signup Bonus</h4>
                  <p className="text-muted-foreground">$40 ad credit automatically granted (expires in 1 month)</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Download CTA */}
        <div className="mt-16 text-center p-8 bg-muted/50 rounded-lg border">
          <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-semibold mb-2">Need a copy for reference?</h3>
          <p className="text-muted-foreground mb-6">Download the complete pricing guide as a PDF</p>
          <Button onClick={handleDownloadPDF} disabled={isDownloading} size="lg">
            <Download className="h-5 w-5 mr-2" />
            {isDownloading ? "Downloading..." : "Download Pricing Guide PDF"}
          </Button>
        </div>
      </div>
    </div>
  );
}
