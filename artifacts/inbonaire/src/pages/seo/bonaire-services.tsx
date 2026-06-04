import BonaireSeoPage from './bonaire-seo-page';

export default function BonaireServicesPage() {
  return (
    <BonaireSeoPage config={{
      title: 'Services in Bonaire — Find Local Professionals & Providers',
      metaDescription: 'Find local services in Bonaire. Beauty, wellness, fitness, home repair, healthcare, legal, financial, and professional services from trusted island providers.',
      h1: 'Services in Bonaire',
      intro: 'Need a professional in Bonaire? From beauty and wellness to home services, healthcare, and specialist providers — discover and connect with trusted local service businesses through inBonaire.',
      canonicalUrl: 'https://inbonaire.com/bonaire-services',
      businessType: 'SERVICE',
      ctaHref: '/services',
      ctaLabel: 'Browse All Services',
      schemaType: 'LocalBusiness',
      keywords: [
        'services in Bonaire',
        'Bonaire professionals',
        'beauty salon Bonaire',
        'wellness Bonaire',
        'home repair Bonaire',
        'healthcare Bonaire',
        'Bonaire local services',
        'service providers Bonaire',
      ],
      relatedLinks: [
        { href: '/bonaire-rentals', label: 'Rentals' },
        { href: '/bonaire-businesses', label: 'All Businesses' },
        { href: '/bonaire-shopping', label: 'Shopping' },
        { href: '/things-to-do-in-bonaire', label: 'Things to Do' },
      ],
      faqs: [
        {
          q: 'What types of services are available in Bonaire?',
          a: 'Bonaire has a full range of local services including hair salons and barbershops, massage and wellness centres, fitness studios, medical and dental practices, legal and financial advisors, home maintenance contractors, transportation services, photography, and professional trades.',
        },
        {
          q: 'Are there beauty salons in Bonaire?',
          a: 'Yes, there are hair salons, nail salons, spa treatments, and wellness centres across Bonaire. Browse the beauty category on inBonaire\'s services section to find providers near you.',
        },
        {
          q: 'Can I find healthcare services in Bonaire?',
          a: 'Bonaire has a hospital (Fundashon Mariadal), general practitioners, dental clinics, physiotherapy, and specialist medical services. For emergencies, contact 911. Browse healthcare providers on inBonaire.',
        },
        {
          q: 'How do I find a tradesperson in Bonaire?',
          a: 'inBonaire lists local plumbers, electricians, builders, painters, and other tradespeople. Browse the home services category to find vetted local contractors and professionals.',
        },
      ],
    }} />
  );
}
