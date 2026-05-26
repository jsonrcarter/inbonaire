import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AppHeader } from "@/components/app-header";
import { useLanguage } from "@/hooks/use-language";

export default function PricingPage() {
  const { t } = useLanguage();

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20 pb-nav-safe">
      <AppHeader />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-12">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-2">
            {t('pricing.title', 'Plans & Pricing')}
          </h1>
          <p className="text-muted-foreground">
            {t('pricing.subtitle', 'Subscription plans available on inBonaire')}
          </p>
        </div>

        <div className="mb-12">
          <h2 className="text-2xl font-bold mb-6">{t('pricing.subscriptionPlans', 'Subscription Plans')}</h2>
          <p className="text-muted-foreground mb-6">{t('pricing.billedMonthly', 'All plans billed monthly via CXPay card payment')}</p>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                name: "inBonaire Business",
                cost: "$40",
                trial: "First month free",
                features: ["Business dashboard", "Analytics & insights", "Menu management", "Profile listing", "Customer reviews"]
              },
              {
                name: "inBonaire Business Pro",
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
                    <Badge variant="secondary" className="w-fit">First month free</Badge>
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
                        <span className="text-green-600 font-bold">&#10003;</span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        <div>
          <h2 className="text-2xl font-bold mb-6">{t('pricing.otherFees', 'Other Fees')}</h2>
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-start gap-4">
                <div className="text-2xl text-muted-foreground">&bull;</div>
                <div>
                  <h4 className="font-semibold">Event Ticket Platform Fee</h4>
                  <p className="text-muted-foreground">$0.65 per paid ticket sold through inBonaire (charged to the business, deducted from payout). Free-ticket events are exempt.</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="text-2xl text-muted-foreground">&bull;</div>
                <div>
                  <h4 className="font-semibold">Delivery Fee</h4>
                  <p className="text-muted-foreground">Set by each business — shown to the customer at checkout. Businesses choose their own delivery fee in their dashboard.</p>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="text-2xl text-muted-foreground">&bull;</div>
                <div>
                  <h4 className="font-semibold">New Business Signup Bonus</h4>
                  <p className="text-muted-foreground">$30 Advertisement Credit on signup + $40 bonus when you complete payout setup (expires in 1 month)</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
