import BonaireSeoPage from './bonaire-seo-page';

export default function BonaireBusinessDirectoryPage() {
  return (
    <BonaireSeoPage config={{
      title: 'Bonaire Business Directory — Find All Local Businesses',
      metaDescription: 'Complete directory of local businesses in Bonaire. Restaurants, shops, services, tour operators, dive centres, and more. The definitive guide to businesses on the island.',
      h1: 'Bonaire Local Business Directory',
      intro: 'The most complete directory of local businesses in Bonaire. Whether you\'re a visitor looking for great restaurants, or a resident searching for a trusted service provider — inBonaire lists every active business on the island in one place.',
      canonicalUrl: 'https://inbonaire.com/bonaire-businesses',
      businessType: null,
      ctaHref: '/search',
      ctaLabel: 'Search All Businesses',
      schemaType: 'LocalBusiness',
      keywords: [
        'Bonaire businesses',
        'Bonaire business directory',
        'local businesses Bonaire',
        'Bonaire companies',
        'find businesses Bonaire',
        'Bonaire directory',
        'island businesses Bonaire',
      ],
      relatedLinks: [
        { href: '/bonaire-restaurants', label: 'Restaurants' },
        { href: '/bonaire-shopping', label: 'Shopping' },
        { href: '/bonaire-services', label: 'Services' },
        { href: '/bonaire-tours', label: 'Tours' },
        { href: '/bonaire-diving', label: 'Diving' },
        { href: '/things-to-do-in-bonaire', label: 'Things to Do' },
      ],
      faqs: [
        {
          q: 'How many businesses are in Bonaire?',
          a: 'Bonaire has hundreds of active businesses across all sectors including tourism, hospitality, retail, services, and trade. inBonaire maintains the most up-to-date directory of local businesses on the island.',
        },
        {
          q: 'How can I list my business on inBonaire?',
          a: 'You can register your business on inBonaire by creating a business account. Set up your profile, add your products or services, and start receiving orders and bookings from customers on the island.',
        },
        {
          q: 'Can I find businesses by category in Bonaire?',
          a: 'Yes, inBonaire organises businesses by category — restaurants, shops, services, events, and more. You can also search by name, location, or keyword to find exactly what you\'re looking for.',
        },
        {
          q: 'Are inBonaire business listings free?',
          a: 'inBonaire offers a free basic listing for local businesses. Premium subscription tiers are available for businesses wanting to increase their visibility, run promotions, and access advanced features like analytics and online ordering.',
        },
      ],
    }} />
  );
}
