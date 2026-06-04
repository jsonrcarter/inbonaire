import BonaireSeoPage from './bonaire-seo-page';

export default function BonaireEventsPage() {
  return (
    <BonaireSeoPage config={{
      title: 'Bonaire Events — Upcoming Local Events, Festivals & Activities',
      metaDescription: 'Find upcoming events in Bonaire. Local festivals, live music, beach parties, cultural events, food nights, and community gatherings. Discover what\'s happening on the island.',
      h1: 'Upcoming Events in Bonaire',
      intro: 'Stay up to date with what\'s happening on the island. From live music, beach parties, and cultural festivals to sporting events, food nights, and community gatherings — discover and join upcoming events in Bonaire.',
      canonicalUrl: 'https://inbonaire.com/bonaire-events',
      showEvents: true,
      ctaHref: '/events',
      ctaLabel: 'See All Events',
      keywords: [
        'events in Bonaire',
        'Bonaire events',
        'things happening in Bonaire',
        'Bonaire festivals',
        'live music Bonaire',
        'Bonaire nightlife',
        'community events Bonaire',
        'beach parties Bonaire',
      ],
      relatedLinks: [
        { href: '/bonaire-happy-hour', label: 'Happy Hour' },
        { href: '/things-to-do-in-bonaire', label: 'Things to Do' },
        { href: '/bonaire-restaurants', label: 'Restaurants' },
        { href: '/bonaire-tours', label: 'Tours' },
      ],
      faqs: [
        {
          q: 'What events happen in Bonaire?',
          a: 'Bonaire hosts a variety of events throughout the year including the Bonaire International Jazz Festival, Dia di Rincon (Rincon Day), Carnival celebrations, the Bonaire Regatta sailing race, dive festivals, food markets, and regular live music nights at local bars and restaurants.',
        },
        {
          q: 'When is Carnival in Bonaire?',
          a: 'Carnival in Bonaire typically takes place in February or March, leading up to Ash Wednesday. It features colourful parades, music, dancing, and festivities across the island. Check inBonaire\'s events page for the exact dates each year.',
        },
        {
          q: 'Where can I find out about local events in Bonaire?',
          a: 'The inBonaire app and website lists all upcoming local events — from concerts and festivals to community gatherings and sports events. You can also find happy hour listings and special occasions at local restaurants.',
        },
        {
          q: 'Can I buy tickets for Bonaire events online?',
          a: 'Yes, many events in Bonaire offer online ticket purchasing through the inBonaire platform. Browse upcoming events, select your tickets, and pay securely through the app.',
        },
      ],
    }} />
  );
}
