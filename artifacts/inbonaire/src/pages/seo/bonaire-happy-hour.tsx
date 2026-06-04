import BonaireSeoPage from './bonaire-seo-page';

export default function BonaireHappyHourPage() {
  return (
    <BonaireSeoPage config={{
      title: 'Happy Hour in Bonaire — Bar Deals & Drink Specials',
      metaDescription: 'Find the best happy hour deals in Bonaire. Discover bars and restaurants with daily drink specials, two-for-one offers, and evening promotions across the island.',
      h1: 'Happy Hour in Bonaire',
      intro: 'Don\'t miss a drink deal on the island. inBonaire lists all the happy hours, evening specials, and daily promotions at bars and restaurants across Bonaire — so you always know when and where to find the best deals.',
      canonicalUrl: 'https://inbonaire.com/bonaire-happy-hour',
      businessType: 'RESTAURANT',
      ctaHref: '/events?tab=happyhours',
      ctaLabel: 'See Happy Hours',
      schemaType: 'BarOrPub',
      keywords: [
        'happy hour Bonaire',
        'Bonaire drink deals',
        'bars in Bonaire',
        'Bonaire bar specials',
        'drink promotions Bonaire',
        'two-for-one Bonaire',
        'Bonaire nightlife',
        'where to drink in Bonaire',
      ],
      relatedLinks: [
        { href: '/bonaire-restaurants', label: 'Restaurants' },
        { href: '/bonaire-events', label: 'Events' },
        { href: '/bonaire-food-delivery', label: 'Food Delivery' },
        { href: '/things-to-do-in-bonaire', label: 'Things to Do' },
      ],
      faqs: [
        {
          q: 'When is happy hour in Bonaire?',
          a: 'Happy hour times vary by establishment. Most bars and restaurants in Bonaire offer happy hour deals in the late afternoon and early evening, typically between 5pm and 7pm. Check the inBonaire app for live happy hour countdowns at local venues.',
        },
        {
          q: 'Which bars have the best happy hour deals in Bonaire?',
          a: 'Many beachfront bars, hotel bars, and local restaurants across Bonaire offer happy hour specials. Browse the Happy Hours tab on inBonaire\'s events page to see which venues currently have active deals with live countdown timers.',
        },
        {
          q: 'What drinks are popular in Bonaire?',
          a: 'Popular drinks in Bonaire include local Amstel Bright beer, rum cocktails, awa di lamunchi (local lemonade), fresh fruit juices, and tropical cocktails. Many bars serve local craft beers alongside international brands.',
        },
        {
          q: 'Do bars in Bonaire charge a cover?',
          a: 'Most bars in Bonaire do not charge a cover fee for entry. Some venues hosting live music events or special nights may have a cover charge. Check the inBonaire events section for details.',
        },
      ],
    }} />
  );
}
