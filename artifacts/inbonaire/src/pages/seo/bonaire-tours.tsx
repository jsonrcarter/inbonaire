import BonaireSeoPage from './bonaire-seo-page';

export default function BonaireTourBookingPage() {
  return (
    <BonaireSeoPage config={{
      title: 'Bonaire Tours & Excursions — Book Local Guided Tours',
      metaDescription: 'Book guided tours and excursions in Bonaire. Dive tours, snorkeling trips, jeep safaris, kayak tours, and island adventures. Find and book local tour operators.',
      h1: 'Bonaire Tours & Excursions',
      intro: 'Explore Bonaire with expert local guides. From dive tours and snorkeling adventures to jeep safaris through Washington Slagbaai National Park and flamingo spotting — book your Bonaire excursion through inBonaire.',
      canonicalUrl: 'https://inbonaire.com/bonaire-tours',
      businessType: 'SERVICE',
      keywordFilter: 'tour',
      ctaHref: '/services',
      ctaLabel: 'Browse Tour Operators',
      schemaType: 'TouristInformationCenter',
      keywords: [
        'Bonaire tours',
        'Bonaire excursions',
        'guided tours Bonaire',
        'Bonaire tour operators',
        'snorkeling tours Bonaire',
        'dive tours Bonaire',
        'jeep safari Bonaire',
        'Bonaire island tour',
      ],
      relatedLinks: [
        { href: '/things-to-do-in-bonaire', label: 'Things to Do' },
        { href: '/bonaire-diving', label: 'Diving' },
        { href: '/bonaire-water-sports', label: 'Water Sports' },
        { href: '/bonaire-events', label: 'Events' },
        { href: '/services', label: 'All Services' },
      ],
      faqs: [
        {
          q: 'What tours are available in Bonaire?',
          a: 'Bonaire offers a wide range of tours including guided scuba diving tours, snorkeling excursions, glass-bottom boat tours, kayak tours through mangroves, jeep safari adventures through national parks, flamingo watching tours, salt pan tours, and cultural city walks.',
        },
        {
          q: 'Do I need to book tours in advance in Bonaire?',
          a: 'It is recommended to book popular tours in advance, especially during peak season. Dive tours, in particular, fill up quickly. Use inBonaire to browse availability and book your tour ahead of time.',
        },
        {
          q: 'Are tours in Bonaire suitable for beginners?',
          a: 'Yes, most tour operators in Bonaire offer tours for all experience levels. Whether you have never dived before or are an experienced diver, there are guided experiences suitable for beginners including try-dive sessions and beginner snorkeling tours.',
        },
        {
          q: 'How much do tours cost in Bonaire?',
          a: 'Tour prices in Bonaire vary depending on the type and duration. Snorkeling tours typically start from around $30-$50 per person. Scuba diving tours range from $50-$120+ depending on the dive. Jeep safaris and full-day excursions can range from $60-$150 per person.',
        },
      ],
    }} />
  );
}
