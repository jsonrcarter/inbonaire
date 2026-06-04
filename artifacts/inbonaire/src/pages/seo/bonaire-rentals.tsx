import BonaireSeoPage from './bonaire-seo-page';

export default function BonaireRentalsPage() {
  return (
    <BonaireSeoPage config={{
      title: 'Bonaire Rentals — Cars, Bikes, Dive Gear & Equipment',
      metaDescription: 'Rent cars, bikes, scooters, dive equipment, kayaks, and more in Bonaire. Browse local rental businesses and book your gear online through inBonaire.',
      h1: 'Rentals in Bonaire',
      intro: 'Everything you need to explore Bonaire — rent a car to reach remote dive sites, grab a bike to cruise the coastal road, or pick up dive gear for your next underwater adventure. Find all rental businesses on the island through inBonaire.',
      canonicalUrl: 'https://inbonaire.com/bonaire-rentals',
      businessType: 'SERVICE',
      keywordFilter: 'rent',
      ctaHref: '/services',
      ctaLabel: 'Browse Rental Services',
      schemaType: 'RentalCarReservation',
      keywords: [
        'car rental Bonaire',
        'bike rental Bonaire',
        'dive gear rental Bonaire',
        'equipment rental Bonaire',
        'scooter rental Bonaire',
        'Bonaire rentals',
        'kayak rental Bonaire',
        'jeep rental Bonaire',
      ],
      relatedLinks: [
        { href: '/bonaire-diving', label: 'Diving' },
        { href: '/bonaire-water-sports', label: 'Water Sports' },
        { href: '/bonaire-tours', label: 'Tours' },
        { href: '/things-to-do-in-bonaire', label: 'Things to Do' },
        { href: '/services', label: 'All Services' },
      ],
      faqs: [
        {
          q: 'Do I need a car in Bonaire?',
          a: 'A car or scooter is highly recommended in Bonaire to reach dive sites, beaches, and attractions spread across the island. Many visitors rent a vehicle for the duration of their stay. Electric golf carts are also popular for shorter trips.',
        },
        {
          q: 'Can I rent a bicycle in Bonaire?',
          a: 'Yes, bicycles and e-bikes are available for rent in Bonaire. Cycling the coastal road is a popular activity and many dive sites are accessible by bike. Some rental shops also offer mountain bikes for exploring off-road trails.',
        },
        {
          q: 'Where can I rent dive equipment in Bonaire?',
          a: 'Dive shops throughout Bonaire rent full sets of scuba gear including BCDs, regulators, wetsuits, fins, and tanks. Most dive operators can also arrange tank fills. Browse the rentals section on inBonaire for current options.',
        },
        {
          q: 'Do I need an international driving licence to rent a car in Bonaire?',
          a: 'Visitors from most countries can drive in Bonaire on their home country driving licence. However, it is recommended to carry an international driving permit if your licence is not in a Latin script. Car rental companies will advise on requirements at time of booking.',
        },
      ],
    }} />
  );
}
