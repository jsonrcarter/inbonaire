import BonaireSeoPage from './bonaire-seo-page';

export default function BonaireFoodDeliveryPage() {
  return (
    <BonaireSeoPage config={{
      title: 'Food Delivery in Bonaire — Order Online from Local Restaurants',
      metaDescription: 'Order food delivery in Bonaire from local restaurants, cafés, and food trucks. Fast delivery across the island. Browse menus and order online with inBonaire.',
      h1: 'Food Delivery in Bonaire',
      intro: 'Hungry? Order food delivery from the best restaurants in Bonaire. Browse menus from local Caribbean eateries, international restaurants, and food trucks — then get your meal delivered straight to your door.',
      canonicalUrl: 'https://inbonaire.com/bonaire-food-delivery',
      businessType: 'RESTAURANT',
      ctaHref: '/food',
      ctaLabel: 'Order Food Now',
      schemaType: 'Restaurant',
      keywords: [
        'food delivery Bonaire',
        'order food Bonaire',
        'restaurant delivery Bonaire',
        'Bonaire takeaway',
        'online food order Bonaire',
        'deliver food Bonaire',
        'takeout Bonaire',
      ],
      relatedLinks: [
        { href: '/bonaire-restaurants', label: 'All Restaurants' },
        { href: '/bonaire-happy-hour', label: 'Happy Hour Deals' },
        { href: '/bonaire-businesses', label: 'All Businesses' },
        { href: '/food', label: 'Browse Menus' },
      ],
      faqs: [
        {
          q: 'How do I order food delivery in Bonaire?',
          a: 'Browse restaurants on inBonaire, select the items you want, add them to your cart, and checkout. You can pay via credit card or digital wallet. The restaurant will prepare your order and arrange delivery.',
        },
        {
          q: 'Which restaurants deliver in Bonaire?',
          a: 'Many Bonaire restaurants offer delivery through inBonaire. The availability depends on your location and the restaurant\'s delivery radius. Browse the food section to see restaurants delivering near you.',
        },
        {
          q: 'How long does food delivery take in Bonaire?',
          a: 'Delivery times in Bonaire typically range from 20 to 45 minutes depending on the restaurant and your location. You can track your order status in the inBonaire app.',
        },
        {
          q: 'Can I pick up my order instead of getting delivery?',
          a: 'Absolutely. All restaurants on inBonaire offer takeout / pickup. Just select "Pickup" at checkout and collect your order at the restaurant.',
        },
      ],
    }} />
  );
}
