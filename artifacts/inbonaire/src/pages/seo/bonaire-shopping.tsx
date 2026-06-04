import BonaireSeoPage from './bonaire-seo-page';

export default function BonaireShoppingPage() {
  return (
    <BonaireSeoPage config={{
      title: 'Shopping in Bonaire — Stores, Boutiques & Local Markets',
      metaDescription: 'Shop local in Bonaire. Discover clothing boutiques, souvenir shops, grocery stores, jewellery, art galleries, electronics, and more from island businesses.',
      h1: 'Shopping in Bonaire',
      intro: 'From local art galleries and boutique clothing stores to supermarkets, jewellery shops, and souvenir stores — inBonaire connects you with the best shopping destinations across the island.',
      canonicalUrl: 'https://inbonaire.com/bonaire-shopping',
      businessType: 'SHOP',
      ctaHref: '/shopping',
      ctaLabel: 'Browse All Shops',
      schemaType: 'Store',
      keywords: [
        'shopping in Bonaire',
        'Bonaire shops',
        'Bonaire souvenirs',
        'boutiques Bonaire',
        'Bonaire market',
        'local stores Bonaire',
        'Bonaire gifts',
        'what to buy in Bonaire',
      ],
      relatedLinks: [
        { href: '/bonaire-restaurants', label: 'Restaurants' },
        { href: '/bonaire-services', label: 'Services' },
        { href: '/bonaire-businesses', label: 'All Businesses' },
        { href: '/things-to-do-in-bonaire', label: 'Things to Do' },
      ],
      faqs: [
        {
          q: 'What can I buy in Bonaire?',
          a: 'Popular shopping in Bonaire includes hand-made jewellery and art, local Bonairean souvenirs, clothing and beachwear, diving and snorkeling equipment, local food products (sea salt, hot sauces, jams), and duty-free goods. The island has a good selection of local boutiques and craft shops.',
        },
        {
          q: 'Are there supermarkets in Bonaire?',
          a: 'Yes, Bonaire has several supermarkets including Warehouse, Van den Tweel, and Super Food. These stock a good range of local and imported groceries. Browse the grocery category on inBonaire\'s shopping section.',
        },
        {
          q: 'Where can I find local art and crafts in Bonaire?',
          a: 'Local Bonairean art, ceramics, jewellery, and handmade crafts are sold at various boutiques, galleries, and markets across the island. Many local artists sell their work through inBonaire.',
        },
        {
          q: 'Is there duty-free shopping in Bonaire?',
          a: 'Bonaire is a special municipality of the Netherlands and benefits from low import taxes. Some shops offer duty-free pricing on certain goods such as alcohol, electronics, and jewellery. Check with individual stores for current deals.',
        },
      ],
    }} />
  );
}
