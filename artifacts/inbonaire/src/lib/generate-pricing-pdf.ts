import { jsPDF } from 'jspdf';

export function generatePricingPDF() {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let yPosition = 20;
  const margin = 15;
  const contentWidth = pageWidth - 2 * margin;

  doc.setFontSize(24);
  doc.setTextColor(40, 40, 40);
  doc.text('inBonaire Platform Pricing', margin, yPosition);
  yPosition += 12;

  doc.setFontSize(10);
  doc.setTextColor(120, 120, 120);
  doc.text(`Generated: ${new Date().toLocaleDateString()}`, margin, yPosition);
  yPosition += 15;

  const addSection = (title: string) => {
    if (yPosition > pageHeight - 40) {
      doc.addPage();
      yPosition = 20;
    }
    doc.setFontSize(14);
    doc.setTextColor(40, 40, 40);
    doc.text(title, margin, yPosition);
    yPosition += 8;
    doc.setDrawColor(200, 200, 200);
    doc.line(margin, yPosition, pageWidth - margin, yPosition);
    yPosition += 8;
  };

  const addLine = (text: string, indent = 0) => {
    if (yPosition > pageHeight - 20) {
      doc.addPage();
      yPosition = 20;
    }
    doc.setFontSize(10);
    doc.setTextColor(40, 40, 40);
    doc.text(text, margin + indent, yPosition);
    yPosition += 6;
  };

  addSection('Transaction Fees');

  addLine('Online Orders (App / Wallet Payments)');
  addLine('', 5);
  addLine('Platform Fee (Paid by Business, Deducted from Payout):', 5);
  addLine('Under $15: 8%', 10);
  addLine('$15 - $39.99: 7.5%', 10);
  addLine('$40+: 6.5%', 10);
  yPosition += 3;
  addLine('Consumer Service Fee (Added to Customer Checkout):', 5);
  addLine('Under $15: +$0.50', 10);
  addLine('$15 - $49.99: +$0.75', 10);
  addLine('$50+: +$1.00', 10);
  yPosition += 5;

  addLine('In-Person POS (Teams App)');
  addLine('2.8% + $0.15 per transaction', 5);
  yPosition += 5;

  addSection('Tax Rates (Bonaire Expenditure Tax)');
  addLine('Goods (products, shopping): 8%', 5);
  addLine('Services (restaurants, bookings, rentals): 6%', 5);
  yPosition += 5;

  addSection('Subscription Plans');
  addLine('Monthly, billed via CXPay card payment');
  yPosition += 3;

  const subscriptions = [
    { name: 'inBonaire Business', cost: '$40/month', trial: 'First month free' },
    { name: 'inBonaire Business Pro (POS)', cost: '$65/month', trial: 'First month free' },
    { name: 'Happy Hour Club', cost: '$80/month', trial: 'No free trial' }
  ];

  subscriptions.forEach(sub => {
    addLine(`${sub.name}`, 5);
    addLine(`Cost: ${sub.cost}`, 10);
    addLine(`Trial: ${sub.trial}`, 10);
    yPosition += 2;
  });
  yPosition += 3;

  addSection('Advertising & Promotions');

  const advertising = [
    { name: 'Special Offers', cost: '$3.50/day or $75 flat for 30 days' },
    { name: 'Promotional Banners', cost: '$3.50/day, $40/15 days, or $80/30 days' },
    { name: 'Tour Listings', cost: '$80 (one-time, permanent listing)' },
    { name: 'Rental Access', cost: '$80 (one-time, unlimited rental listings)' },
    { name: 'Community Challenges', cost: 'Free for all businesses' },
    { name: 'Event Posting Fee', cost: 'Free' }
  ];

  advertising.forEach(ad => {
    addLine(`${ad.name}: ${ad.cost}`, 5);
  });
  yPosition += 5;

  addSection('Other Fees');
  addLine('Delivery Fee: Set by each business — chosen in their dashboard and shown to the customer at checkout', 5);
  addLine('Event Ticket Platform Fee: $0.65/ticket (paid tickets only)', 5);
  addLine('New Business Signup Bonus: $30 Advertisement Credit on signup + $40 bonus when you complete payout setup (expires in 1 month)', 5);
  yPosition += 10;

  doc.setFontSize(8);
  doc.setTextColor(150, 150, 150);
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.text(
      `Page ${i} of ${pageCount}`,
      pageWidth / 2,
      pageHeight - 10,
      { align: 'center' }
    );
  }

  return doc;
}

export function downloadPricingPDF() {
  const doc = generatePricingPDF();
  doc.save('inBonaire-Pricing-Guide.pdf');
}
