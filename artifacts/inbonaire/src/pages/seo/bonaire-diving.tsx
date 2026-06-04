import BonaireSeoPage from './bonaire-seo-page';

export default function BonaireDivingPage() {
  return (
    <BonaireSeoPage config={{
      title: 'Bonaire Diving — Dive Schools, Shops & Charters',
      metaDescription: 'World-class scuba diving in Bonaire. Find dive schools, equipment rental shops, dive charters, and PADI courses. Bonaire is the shore diving capital of the world.',
      h1: 'Scuba Diving in Bonaire',
      intro: 'Bonaire is one of the world\'s top scuba diving destinations. With over 80 marked dive sites, year-round visibility exceeding 30 metres, and a pristine marine park — find dive schools, equipment shops, boat charters, and PADI courses right here on inBonaire.',
      canonicalUrl: 'https://inbonaire.com/bonaire-diving',
      businessType: 'SERVICE',
      keywordFilter: 'div',
      ctaHref: '/services',
      ctaLabel: 'Find Dive Operators',
      schemaType: 'SportsActivityLocation',
      keywords: [
        'Bonaire diving',
        'scuba diving Bonaire',
        'dive school Bonaire',
        'PADI Bonaire',
        'dive shop Bonaire',
        'shore diving Bonaire',
        'Bonaire dive sites',
        'best diving Bonaire',
        'Bonaire Marine Park',
      ],
      relatedLinks: [
        { href: '/bonaire-tours', label: 'Tours' },
        { href: '/bonaire-water-sports', label: 'Water Sports' },
        { href: '/things-to-do-in-bonaire', label: 'Things to Do' },
        { href: '/bonaire-rentals', label: 'Gear Rentals' },
        { href: '/services', label: 'All Services' },
      ],
      faqs: [
        {
          q: 'Why is Bonaire famous for diving?',
          a: 'Bonaire is considered the shore diving capital of the world. The island has over 80 marked dive sites accessible directly from the beach. The Bonaire National Marine Park protects the coral reefs, resulting in exceptional marine biodiversity, crystal-clear water, and minimal current — perfect for both beginners and experienced divers.',
        },
        {
          q: 'Do I need a diving certification to dive in Bonaire?',
          a: 'To scuba dive in Bonaire you need at least an Open Water certification. If you are not certified, many dive schools offer PADI Open Water courses that take 3-4 days. Try-dive introductory experiences are also available for absolute beginners.',
        },
        {
          q: 'What can I see diving in Bonaire?',
          a: 'Bonaire\'s waters are home to spectacular coral reefs, sea turtles, eagle rays, nurse sharks, hawksbill turtles, moray eels, lionfish, and hundreds of tropical fish species. The Bonaire Marine Park includes both shore and boat dive sites.',
        },
        {
          q: 'Can I rent diving equipment in Bonaire?',
          a: 'Yes, dive shops throughout Bonaire rent full sets of scuba equipment including BCDs, regulators, wetsuits, tanks, and computers. Some shops also sell equipment. Browse equipment rental options on inBonaire.',
        },
        {
          q: 'What is the best time of year to dive in Bonaire?',
          a: 'Bonaire diving is excellent year-round. Water temperatures range from 26°C to 29°C (79°F–84°F) and visibility is consistently high. The island is outside the hurricane belt, making it a reliable year-round destination.',
        },
      ],
    }} />
  );
}
