import BonaireSeoPage from './bonaire-seo-page';

export default function BonaireWaterSportsPage() {
  return (
    <BonaireSeoPage config={{
      title: 'Bonaire Water Sports — Kitesurfing, Kayaking, Snorkeling & More',
      metaDescription: 'Find water sports in Bonaire. Kitesurfing, windsurfing, kayaking, snorkeling, paddleboarding, and boat trips. Book local water sports operators through inBonaire.',
      h1: 'Water Sports in Bonaire',
      intro: 'Bonaire is a water sports paradise. With calm turquoise waters, constant trade winds at Lac Bay, and 80+ snorkeling and dive sites — find the best kitesurfing, windsurfing, kayaking, paddleboarding, and snorkeling operators on the island.',
      canonicalUrl: 'https://inbonaire.com/bonaire-water-sports',
      businessType: 'SERVICE',
      ctaHref: '/services',
      ctaLabel: 'Find Water Sports',
      schemaType: 'SportsActivityLocation',
      keywords: [
        'water sports Bonaire',
        'kitesurfing Bonaire',
        'windsurfing Bonaire',
        'kayaking Bonaire',
        'snorkeling Bonaire',
        'paddleboarding Bonaire',
        'Bonaire Lac Bay',
        'water activities Bonaire',
      ],
      relatedLinks: [
        { href: '/bonaire-diving', label: 'Scuba Diving' },
        { href: '/bonaire-tours', label: 'Tours' },
        { href: '/bonaire-rentals', label: 'Equipment Rentals' },
        { href: '/things-to-do-in-bonaire', label: 'Things to Do' },
      ],
      faqs: [
        {
          q: 'Is Bonaire good for kitesurfing?',
          a: 'Bonaire is one of the Caribbean\'s best kitesurfing destinations. Lac Bay, on the eastern side of the island, offers flat shallow water and consistent trade winds — making it ideal for beginners and experts alike. Several kite schools operate at Lac Bay offering lessons and equipment rental.',
        },
        {
          q: 'Where can I go snorkeling in Bonaire?',
          a: 'Bonaire has over 80 marked snorkeling sites directly accessible from the shore. Popular spots include 1000 Steps, Bari Reef, Klein Bonaire, and the Town Pier. No boat is needed — simply wade in from the beach.',
        },
        {
          q: 'Can I rent kayaks in Bonaire?',
          a: 'Yes, kayaks and paddleboards are available for rent at various locations around Bonaire. Kayaking through the mangroves at Lac Bay is a popular activity. Check the rentals section on inBonaire for current availability.',
        },
        {
          q: 'Do I need experience for water sports in Bonaire?',
          a: 'Most water sports operators in Bonaire cater to all skill levels, offering lessons for beginners. Whether it\'s your first time on a kite board or a paddleboard, local instructors will guide you safely.',
        },
      ],
    }} />
  );
}
