import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Printer, ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";

export default function PricingReportPage() {
  const [, navigate] = useLocation();
  const reportRef = useRef<HTMLDivElement>(null);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="print:hidden sticky top-0 z-10 bg-white border-b px-4 py-3 flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={() => navigate("/")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>
        <Button onClick={handlePrint} size="sm">
          <Printer className="h-4 w-4 mr-2" />
          Print / Save as PDF
        </Button>
      </div>

      <div ref={reportRef} className="max-w-[800px] mx-auto px-8 py-10 text-black print:px-0 print:py-0 print:max-w-none">
        <style>{`
          @media print {
            body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            nav, header, footer, .print\\:hidden { display: none !important; }
            .print-page { page-break-inside: avoid; }
            table { font-size: 11px; }
            h1 { font-size: 22px; }
            h2 { font-size: 16px; }
            h3 { font-size: 13px; }
            p, td, th { font-size: 11px; }
          }
        `}</style>

        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">inBonaire</h1>
          <p className="text-lg text-gray-600 mt-1">Platform Pricing & Profitability Report</p>
          <p className="text-sm text-gray-400 mt-1">Generated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>

        <hr className="mb-8 border-gray-300" />

        <section className="mb-8 print-page">
          <h2 className="text-xl font-bold text-gray-900 mb-4 border-b-2 border-blue-500 pb-1">1. Subscription Plans (Recurring Monthly)</h2>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-blue-50">
                <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Plan</th>
                <th className="border border-gray-300 px-3 py-2 text-right font-semibold">Monthly Price</th>
                <th className="border border-gray-300 px-3 py-2 text-center font-semibold">Free Trial</th>
                <th className="border border-gray-300 px-3 py-2 text-left font-semibold">What's Included</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-gray-300 px-3 py-2 font-medium">Business Account</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$35.00</td>
                <td className="border border-gray-300 px-3 py-2 text-center">First month free</td>
                <td className="border border-gray-300 px-3 py-2 text-xs">Dashboard, analytics, menu management, profile listing, reviews</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-3 py-2 font-medium">inBonaire Teams</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$65.00</td>
                <td className="border border-gray-300 px-3 py-2 text-center">First month free</td>
                <td className="border border-gray-300 px-3 py-2 text-xs">Full POS, order management, staff management, inventory + all Business features</td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-3 py-2 font-medium">Happy Hour Club</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$80.00</td>
                <td className="border border-gray-300 px-3 py-2 text-center">No</td>
                <td className="border border-gray-300 px-3 py-2 text-xs">Premium Happy Hour listing, featured placement, priority visibility</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="mb-8 print-page">
          <h2 className="text-xl font-bold text-gray-900 mb-4 border-b-2 border-green-500 pb-1">2. Transaction Fees (Per Order)</h2>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-green-50">
                <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Fee Type</th>
                <th className="border border-gray-300 px-3 py-2 text-right font-semibold">Amount</th>
                <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Description</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-gray-300 px-3 py-2 font-medium">Online Orders</td>
                <td className="border border-gray-300 px-3 py-2 text-right">5% flat</td>
                <td className="border border-gray-300 px-3 py-2">Applied to all online order totals</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-3 py-2 font-medium">In-Person (POS)</td>
                <td className="border border-gray-300 px-3 py-2 text-right">1.9% + $0.10</td>
                <td className="border border-gray-300 px-3 py-2">Applied to in-person transactions via Teams POS</td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-3 py-2 font-medium">Platform Fee</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$3.50 flat</td>
                <td className="border border-gray-300 px-3 py-2">Fixed fee deducted from each completed order payout</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-3 py-2 font-medium">Delivery Fee</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$3.50 flat</td>
                <td className="border border-gray-300 px-3 py-2">Charged on delivery orders only</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="mb-8 print-page">
          <h2 className="text-xl font-bold text-gray-900 mb-4 border-b-2 border-purple-500 pb-1">3. One-Time Fees</h2>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-purple-50">
                <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Item</th>
                <th className="border border-gray-300 px-3 py-2 text-right font-semibold">Price</th>
                <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Description</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-gray-300 px-3 py-2 font-medium">Event Posting</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$20.00 per event</td>
                <td className="border border-gray-300 px-3 py-2">Fee for business owners to post events (admins exempt)</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-3 py-2 font-medium">Tour Listing</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$80.00 per listing</td>
                <td className="border border-gray-300 px-3 py-2">One-time fee + $0.20/day ongoing (admins/founders exempt)</td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-3 py-2 font-medium">Special Offer Promotion</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$3.00 per day</td>
                <td className="border border-gray-300 px-3 py-2">Paid by business owners to promote deals (max 4 active)</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="mb-8 print-page">
          <h2 className="text-xl font-bold text-gray-900 mb-4 border-b-2 border-orange-500 pb-1">4. Advertising</h2>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-orange-50">
                <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Ad Type</th>
                <th className="border border-gray-300 px-3 py-2 text-right font-semibold">Price</th>
                <th className="border border-gray-300 px-3 py-2 text-center font-semibold">Duration</th>
                <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Description</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-gray-300 px-3 py-2 font-medium">Weekly Special</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$27.00</td>
                <td className="border border-gray-300 px-3 py-2 text-center">7 days</td>
                <td className="border border-gray-300 px-3 py-2">Promote offers in weekly highlights section</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-3 py-2 font-medium">Monthly Banner</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$95.00</td>
                <td className="border border-gray-300 px-3 py-2 text-center">30 days</td>
                <td className="border border-gray-300 px-3 py-2">High-visibility banner across all app sections</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="mb-8 print-page">
          <h2 className="text-xl font-bold text-gray-900 mb-4 border-b-2 border-teal-500 pb-1">5. Taxes & Bonuses</h2>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-teal-50">
                <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Item</th>
                <th className="border border-gray-300 px-3 py-2 text-right font-semibold">Rate / Amount</th>
                <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Notes</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-gray-300 px-3 py-2 font-medium">Tax on Goods</td>
                <td className="border border-gray-300 px-3 py-2 text-right">8%</td>
                <td className="border border-gray-300 px-3 py-2">Bonaire expenditure tax on physical goods</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-3 py-2 font-medium">Tax on Services</td>
                <td className="border border-gray-300 px-3 py-2 text-right">6%</td>
                <td className="border border-gray-300 px-3 py-2">Bonaire expenditure tax on services</td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-3 py-2 font-medium">New Business Signup Bonus</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$40.00 credit</td>
                <td className="border border-gray-300 px-3 py-2">Ad-only credit, expires after 1 month</td>
              </tr>
            </tbody>
          </table>
        </section>

        <div className="print-page" style={{ pageBreakBefore: 'always' }}>
          <h2 className="text-xl font-bold text-gray-900 mb-4 border-b-2 border-red-500 pb-1 mt-8 print:mt-0">6. Stripe Fees (What Stripe Charges inBonaire)</h2>
          <p className="text-sm text-gray-600 mb-4">These fees are deducted by Stripe from every payment processed through the platform.</p>
          <table className="w-full border-collapse text-sm mb-6">
            <thead>
              <tr className="bg-red-50">
                <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Stripe Fee Type</th>
                <th className="border border-gray-300 px-3 py-2 text-right font-semibold">Rate</th>
                <th className="border border-gray-300 px-3 py-2 text-left font-semibold">When It Applies</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-gray-300 px-3 py-2 font-medium">Online Card Payments</td>
                <td className="border border-gray-300 px-3 py-2 text-right font-mono">2.9% + $0.30</td>
                <td className="border border-gray-300 px-3 py-2">All online transactions (orders, subscriptions, fees)</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-3 py-2 font-medium">International Cards</td>
                <td className="border border-gray-300 px-3 py-2 text-right font-mono">4.4% + $0.30</td>
                <td className="border border-gray-300 px-3 py-2">Tourist customers using non-US issued cards</td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-3 py-2 font-medium">In-Person (Terminal)</td>
                <td className="border border-gray-300 px-3 py-2 text-right font-mono">2.7% + $0.05</td>
                <td className="border border-gray-300 px-3 py-2">POS card-present transactions</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-3 py-2 font-medium">Chargebacks / Disputes</td>
                <td className="border border-gray-300 px-3 py-2 text-right font-mono">$15.00 each</td>
                <td className="border border-gray-300 px-3 py-2">Non-refundable per dispute</td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-3 py-2 font-medium">Refunds</td>
                <td className="border border-gray-300 px-3 py-2 text-right font-mono">Fee not returned</td>
                <td className="border border-gray-300 px-3 py-2">Original processing fee is lost on refunds</td>
              </tr>
            </tbody>
          </table>
        </div>

        <section className="mb-8 print-page">
          <h2 className="text-xl font-bold text-gray-900 mb-4 border-b-2 border-indigo-500 pb-1">7. Profitability Analysis: What inBonaire Keeps</h2>
          <p className="text-sm text-gray-600 mb-4">Example calculations showing inBonaire's net revenue after Stripe fees.</p>

          <h3 className="text-base font-bold text-gray-800 mb-2 mt-4">A. $50 Online Order (Domestic Card)</h3>
          <table className="w-full border-collapse text-sm mb-4">
            <thead>
              <tr className="bg-indigo-50">
                <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Line Item</th>
                <th className="border border-gray-300 px-3 py-2 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-gray-300 px-3 py-2">Order subtotal</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$50.00</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-3 py-2">inBonaire 5% transaction fee</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-green-700 font-medium">+ $2.50</td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-3 py-2">inBonaire platform fee</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-green-700 font-medium">+ $3.50</td>
              </tr>
              <tr className="bg-green-50 font-semibold">
                <td className="border border-gray-300 px-3 py-2">Total inBonaire earns</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-green-700">$6.00</td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-3 py-2">Stripe fee (2.9% of $56 + $0.30)</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-red-600 font-medium">- $1.92</td>
              </tr>
              <tr className="bg-blue-50 font-bold">
                <td className="border border-gray-300 px-3 py-2">Net profit to inBonaire</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-blue-700">$4.08</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-3 py-2 italic">Stripe's cut of your revenue</td>
                <td className="border border-gray-300 px-3 py-2 text-right italic text-red-600">~32%</td>
              </tr>
            </tbody>
          </table>

          <h3 className="text-base font-bold text-gray-800 mb-2 mt-4">B. $50 Online Order (International/Tourist Card)</h3>
          <table className="w-full border-collapse text-sm mb-4">
            <thead>
              <tr className="bg-indigo-50">
                <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Line Item</th>
                <th className="border border-gray-300 px-3 py-2 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-gray-300 px-3 py-2">Total inBonaire earns (5% + $3.50)</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-green-700 font-medium">$6.00</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-3 py-2">Stripe fee (4.4% of $56 + $0.30)</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-red-600 font-medium">- $2.76</td>
              </tr>
              <tr className="bg-blue-50 font-bold">
                <td className="border border-gray-300 px-3 py-2">Net profit to inBonaire</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-blue-700">$3.24</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-3 py-2 italic">Stripe's cut of your revenue</td>
                <td className="border border-gray-300 px-3 py-2 text-right italic text-red-600">~46%</td>
              </tr>
            </tbody>
          </table>

          <h3 className="text-base font-bold text-gray-800 mb-2 mt-4">C. $100 In-Person POS Transaction (Domestic Card)</h3>
          <table className="w-full border-collapse text-sm mb-4">
            <thead>
              <tr className="bg-indigo-50">
                <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Line Item</th>
                <th className="border border-gray-300 px-3 py-2 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-gray-300 px-3 py-2">Transaction total</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$100.00</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-3 py-2">inBonaire POS fee (1.9% + $0.10)</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-green-700 font-medium">+ $2.00</td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-3 py-2">inBonaire platform fee</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-green-700 font-medium">+ $3.50</td>
              </tr>
              <tr className="bg-green-50 font-semibold">
                <td className="border border-gray-300 px-3 py-2">Total inBonaire earns</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-green-700">$5.50</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-3 py-2">Stripe Terminal fee (2.7% of $105.50 + $0.05)</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-red-600 font-medium">- $2.90</td>
              </tr>
              <tr className="bg-blue-50 font-bold">
                <td className="border border-gray-300 px-3 py-2">Net profit to inBonaire</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-blue-700">$2.60</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-3 py-2 italic">Stripe's cut of your revenue</td>
                <td className="border border-gray-300 px-3 py-2 text-right italic text-red-600">~53%</td>
              </tr>
            </tbody>
          </table>

          <h3 className="text-base font-bold text-gray-800 mb-2 mt-4">D. Subscription & Flat Fee Payments</h3>
          <table className="w-full border-collapse text-sm mb-4">
            <thead>
              <tr className="bg-indigo-50">
                <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Payment Type</th>
                <th className="border border-gray-300 px-3 py-2 text-right font-semibold">Amount</th>
                <th className="border border-gray-300 px-3 py-2 text-right font-semibold">Stripe Fee</th>
                <th className="border border-gray-300 px-3 py-2 text-right font-semibold">You Keep</th>
                <th className="border border-gray-300 px-3 py-2 text-right font-semibold">Stripe %</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-gray-300 px-3 py-2 font-medium">Business Account ($35/mo)</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$35.00</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-red-600">-$1.32</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-green-700 font-medium">$33.69</td>
                <td className="border border-gray-300 px-3 py-2 text-right">3.8%</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-3 py-2 font-medium">inBonaire Teams ($65/mo)</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$65.00</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-red-600">-$2.19</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-green-700 font-medium">$62.82</td>
                <td className="border border-gray-300 px-3 py-2 text-right">3.4%</td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-3 py-2 font-medium">Happy Hour Club ($80/mo)</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$80.00</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-red-600">-$2.62</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-green-700 font-medium">$77.38</td>
                <td className="border border-gray-300 px-3 py-2 text-right">3.3%</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-3 py-2 font-medium">Event Posting ($20)</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$20.00</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-red-600">-$0.88</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-green-700 font-medium">$19.12</td>
                <td className="border border-gray-300 px-3 py-2 text-right">4.4%</td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-3 py-2 font-medium">Tour Listing ($80)</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$80.00</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-red-600">-$2.62</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-green-700 font-medium">$77.38</td>
                <td className="border border-gray-300 px-3 py-2 text-right">3.3%</td>
              </tr>
              <tr className="bg-gray-50">
                <td className="border border-gray-300 px-3 py-2 font-medium">Weekly Special Ad ($27)</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$27.00</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-red-600">-$1.08</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-green-700 font-medium">$25.92</td>
                <td className="border border-gray-300 px-3 py-2 text-right">4.0%</td>
              </tr>
              <tr>
                <td className="border border-gray-300 px-3 py-2 font-medium">Monthly Banner Ad ($95)</td>
                <td className="border border-gray-300 px-3 py-2 text-right">$95.00</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-red-600">-$3.06</td>
                <td className="border border-gray-300 px-3 py-2 text-right text-green-700 font-medium">$91.95</td>
                <td className="border border-gray-300 px-3 py-2 text-right">3.2%</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="mb-8 print-page">
          <h2 className="text-xl font-bold text-gray-900 mb-4 border-b-2 border-amber-500 pb-1">8. Summary: Revenue Retention by Category</h2>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-amber-50">
                <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Revenue Category</th>
                <th className="border border-gray-300 px-3 py-2 text-right font-semibold">Stripe Takes</th>
                <th className="border border-gray-300 px-3 py-2 text-right font-semibold">You Keep</th>
                <th className="border border-gray-300 px-3 py-2 text-left font-semibold">Verdict</th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-green-50">
                <td className="border border-gray-300 px-3 py-2 font-medium">Subscriptions</td>
                <td className="border border-gray-300 px-3 py-2 text-right">3 - 4%</td>
                <td className="border border-gray-300 px-3 py-2 text-right font-bold text-green-700">96 - 97%</td>
                <td className="border border-gray-300 px-3 py-2 text-green-700 font-medium">Most profitable</td>
              </tr>
              <tr className="bg-green-50">
                <td className="border border-gray-300 px-3 py-2 font-medium">Flat fees (events, tours, ads)</td>
                <td className="border border-gray-300 px-3 py-2 text-right">3 - 5%</td>
                <td className="border border-gray-300 px-3 py-2 text-right font-bold text-green-700">95 - 97%</td>
                <td className="border border-gray-300 px-3 py-2 text-green-700 font-medium">Very profitable</td>
              </tr>
              <tr className="bg-yellow-50">
                <td className="border border-gray-300 px-3 py-2 font-medium">Online order fees (domestic)</td>
                <td className="border border-gray-300 px-3 py-2 text-right">~30%</td>
                <td className="border border-gray-300 px-3 py-2 text-right font-bold text-yellow-700">~70%</td>
                <td className="border border-gray-300 px-3 py-2 text-yellow-700 font-medium">Moderate margin</td>
              </tr>
              <tr className="bg-red-50">
                <td className="border border-gray-300 px-3 py-2 font-medium">Online order fees (international)</td>
                <td className="border border-gray-300 px-3 py-2 text-right">~46%</td>
                <td className="border border-gray-300 px-3 py-2 text-right font-bold text-red-600">~54%</td>
                <td className="border border-gray-300 px-3 py-2 text-red-600 font-medium">Tight margin</td>
              </tr>
              <tr className="bg-red-50">
                <td className="border border-gray-300 px-3 py-2 font-medium">In-person POS fees</td>
                <td className="border border-gray-300 px-3 py-2 text-right">~53%</td>
                <td className="border border-gray-300 px-3 py-2 text-right font-bold text-red-600">~47%</td>
                <td className="border border-gray-300 px-3 py-2 text-red-600 font-medium">Low margin</td>
              </tr>
            </tbody>
          </table>
        </section>

        <div className="mt-8 pt-4 border-t border-gray-300 text-center text-xs text-gray-400 print:mt-4">
          <p>inBonaire Platform Pricing Report - Confidential</p>
          <p>Stripe fees based on standard US pricing (2025-2026). Rates may vary by region and volume.</p>
          <p>Generated on {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
        </div>
      </div>
    </div>
  );
}
