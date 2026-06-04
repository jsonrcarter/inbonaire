import BonaireSeoPage from './bonaire-seo-page';

export default function ThingsToDoInBonairePage() {
  return (
    <BonaireSeoPage config={{
      title: 'Things to Do in Bonaire — Activities, Tours & Attractions',
      metaDescription: 'Discover the best things to do in Bonaire. From world-class diving and snorkeling to local tours, events, restaurants, shopping, and island experiences.',
      h1: 'Things to Do in Bonaire',
      intro: 'Bonaire is famous for its pristine coral reefs, flamingo-lined shores, and vibrant local culture. Whether you\'re after underwater adventures, local events, guided tours, or discovering island businesses — inBonaire connects you with everything the island has to offer.',
      canonicalUrl: 'https://inbonaire.com/things-to-do-in-bonaire',
      businessType: 'SERVICE',
      ctaHref: '/services',
      ctaLabel: 'Explore Activities',
      schemaType: 'LocalBusiness',
      keywords: [
        'things to do in Bonaire',
        'Bonaire activities',
        'Bonaire attractions',
        'Bonaire tourism',
        'what to do in Bonaire',
        'Bonaire island experiences',
        'Bonaire guide',
        'visit Bonaire',
      ],
      relatedLinks: [
        { href: '/bonaire-diving', label: 'Diving' },
        { href: '/bonaire-water-sports', label: 'Water Sports' },
        { href: '/bonaire-tours', label: 'Tours' },
        { href: '/bonaire-events', label: 'Events' },
        { href: '/bonaire-restaurants', label: 'Restaurants' },
        { href: '/bonaire-shopping', label: 'Shopping' },
      ],
      faqs: [
        {
          q: 'What is Bonaire famous for?',
          a: 'Bonaire is world-famous for scuba diving and snorkeling — it is consistently ranked among the top dive destinations on Earth. The island is also known for its flamingo sanctuary, kite surfing at Lac Bay, salt flats, and preserved natural environment. Bonaire is part of the Dutch Caribbean and has a laid-back island atmosphere.',
        },
        {
          q: 'What outdoor activities can I do in Bonaire?',
          a: 'Popular outdoor activities in Bonaire include scuba diving, snorkeling, kite surfing, windsurfing, kayaking, stand-up paddleboarding, cycling, hiking through Washington Slagbaai National Park, and flamingo watching. The island\'s calm, clear waters make it a paradise for water sports.',
        },
        {
          q: 'Are there guided tours in Bonaire?',
          a: 'Yes, there are many guided tours in Bonaire including dive tours, snorkeling excursions, jeep safari tours, kayak tours, and cultural tours. Browse the tours section on inBonaire to find and book local guides.',
        },
        {
          q: 'Is Bonaire good for families?',
          a: 'Bonaire is an excellent destination for families. The calm, protected waters are safe for swimming and snorkeling, and there are activities suited for all ages. Many local restaurants and services are family-friendly.',
        },
        {
          q: 'What is the best time to visit Bonaire?',
          a: 'Bonaire has warm, sunny weather year-round. The island sits outside the hurricane belt, making it a safe tropical destination. The diving and snorkeling conditions are excellent throughout the year, with underwater visibility often exceeding 30 metres.',
        },
      ],
    }} />
  );
}
