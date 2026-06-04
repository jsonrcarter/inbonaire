import BonaireSeoPage from './bonaire-seo-page';

export default function BonaireRestaurantsPage() {
  return (
    <BonaireSeoPage config={{
      title: 'Bonaire Restaurants — Best Places to Eat & Dine',
      metaDescription: 'Browse all restaurants in Bonaire. From local Caribbean cuisine to international dining, find the best places to eat on the island. Order online through inBonaire.',
      h1: 'Restaurants in Bonaire',
      intro: 'Discover the best places to eat and dine in Bonaire. From authentic Caribbean cuisine and local food trucks to fine dining restaurants and international eateries — find your next favourite meal on the island.',
      canonicalUrl: 'https://inbonaire.com/bonaire-restaurants',
      businessType: 'RESTAURANT',
      ctaHref: '/food',
      ctaLabel: 'Browse All Restaurants',
      schemaType: 'Restaurant',
      keywords: [
        'restaurants in Bonaire',
        'Bonaire dining',
        'where to eat in Bonaire',
        'Caribbean cuisine Bonaire',
        'Bonaire food scene',
        'local restaurants Bonaire',
        'best restaurants Bonaire',
      ],
      relatedLinks: [
        { href: '/bonaire-food-delivery', label: 'Food Delivery' },
        { href: '/bonaire-happy-hour', label: 'Happy Hour Deals' },
        { href: '/things-to-do-in-bonaire', label: 'Things to Do' },
        { href: '/bonaire-events', label: 'Events' },
        { href: '/bonaire-businesses', label: 'All Businesses' },
      ],
      faqs: [
        {
          q: 'What types of restaurants are in Bonaire?',
          a: 'Bonaire has a diverse dining scene with local Caribbean restaurants, international cuisines, seafood spots, beach bars, food trucks, bakeries, and fine dining establishments. You can find everything from traditional Bonairean dishes to Italian, Asian, and American food.',
        },
        {
          q: 'Can I order food delivery in Bonaire?',
          a: 'Yes! Many Bonaire restaurants offer food delivery through inBonaire. Browse the food section, choose your restaurant, pick items from the menu, and order directly through the app.',
        },
        {
          q: 'What is the local food like in Bonaire?',
          a: 'Local Bonairean cuisine includes dishes like stobá (goat or beef stew), karni stobá, funchi (cornmeal porridge), awa di lamunchi (lemonade), and fresh seafood caught in local waters. Many restaurants serve authentic local recipes alongside international options.',
        },
        {
          q: 'Are there vegan or vegetarian restaurants in Bonaire?',
          a: 'Several restaurants in Bonaire cater to vegan and vegetarian diets. Use the dietary filter on inBonaire to find plant-based options near you.',
        },
        {
          q: 'Do Bonaire restaurants accept credit cards?',
          a: 'Most restaurants in Bonaire accept major credit cards. Some smaller local spots may prefer cash. You can also pay via digital wallet through the inBonaire app.',
        },
      ],
    }} />
  );
}
