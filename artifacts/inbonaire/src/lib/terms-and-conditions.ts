
export const CURRENT_TERMS_VERSION = "2025-01";

export type LegalSection = { number: string; title: string; content: string };
export type LegalDoc = {
  title: string;
  effectiveDate: string;
  jurisdiction: string;
  sections: LegalSection[];
};

// ─── ENGLISH ──────────────────────────────────────────────────────────────────

export const TERMS_AND_CONDITIONS: LegalDoc = {
  title: "inBonaire – Terms & Conditions",
  effectiveDate: "January 1, 2025",
  jurisdiction: "The Caribbean Netherlands (Bonaire), under Dutch and international law",

  sections: [
    {
      number: "1",
      title: "Introduction",
      content: `Welcome to inBonaire, a digital platform connecting users, businesses, and service providers across Bonaire.

By creating an account or using any of our applications (inBonaire, inBonaire Teams, or inBonaire Support), you agree to these Terms & Conditions.

These terms form a legally binding agreement between you and inBonaire B.V. (the "Company"). If you do not agree to these terms, you may not use our services.`
    },
    {
      number: "2",
      title: "Governing Law and Jurisdiction",
      content: `These Terms & Conditions are governed by and construed in accordance with:

• Dutch Civil Law (Burgerlijk Wetboek)
• International data protection and e-commerce regulations, including the General Data Protection Regulation (GDPR)
• Local legislation applicable to the Caribbean Netherlands, including Bonaire's commercial and consumer protection laws

Any disputes arising under these Terms will be handled exclusively by the competent courts of Bonaire, Caribbean Netherlands.`
    },
    {
      number: "3",
      title: "Eligibility and Account Registration",
      content: `• Users must be at least 16 years old to create an account.
• Businesses must be legally registered in accordance with Bonaire's Chamber of Commerce requirements.
• You must provide accurate, complete, and truthful information when registering.
• You are responsible for maintaining the confidentiality of your account credentials.
• The Company reserves the right to refuse, suspend, or terminate any account that violates these Terms.`
    },
    {
      number: "4",
      title: "Use of the Platform",
      content: `Users agree to use inBonaire lawfully, responsibly, and respectfully. You may not:

• Engage in fraudulent, illegal, or misleading activity
• Harass, abuse, or defame others
• Upload harmful code or attempt to access restricted systems
• Impersonate another person or business
• Use the platform to advertise or sell illegal goods or services

Violation of this section may result in immediate suspension, legal action, and reporting to local authorities.`
    },
    {
      number: "5",
      title: "Business Accounts and Transactions",
      content: `Businesses using inBonaire Teams or inBonaire Support agree to:

• Pay the applicable subscription fees and transaction fees
• Maintain accurate product, pricing, and business information
• Comply with local tax, consumer protection, and data laws
• Handle customer orders and data responsibly and fairly

Payments are processed securely through approved third-party payment processors. inBonaire B.V. does not store or have access to full credit card details.`
    },
    {
      number: "6",
      title: "Customer Orders and Payments",
      content: `• All orders placed by users are direct transactions between the customer and the business.
• inBonaire provides the digital platform only and is not responsible for delivery, quality, or disputes between users and businesses.
• Refunds and cancellations are handled by each individual business, unless otherwise required by law.`
    },
    {
      number: "7",
      title: "Content Ownership",
      content: `• You retain ownership of all content you upload (menus, photos, product descriptions, etc.).
• By uploading, you grant inBonaire B.V. a non-exclusive, royalty-free license to display, promote, and distribute your content across the app and related media.
• You confirm that your content does not infringe on any third-party rights.`
    },
    {
      number: "8",
      title: "Privacy and Data Protection",
      content: `inBonaire is fully committed to protecting your privacy in compliance with:

• GDPR (EU Regulation 2016/679)
• Dutch Data Protection Act (AVG)
• BES Islands Data Protection Guidelines

We only collect and process data necessary for providing our services and do not sell or share personal data without consent. For more details, see our Privacy Policy.`
    },
    {
      number: "9",
      title: "Liability Disclaimer",
      content: `inBonaire provides its services "as is" and "as available." We do not guarantee uninterrupted access or error-free operation. To the fullest extent permitted by law:

• inBonaire B.V. is not liable for any indirect, incidental, or consequential damages
• Users and businesses are responsible for the accuracy of their data and transactions
• The Company is not responsible for disputes between businesses and customers`
    },
    {
      number: "10",
      title: "Termination and Suspension",
      content: `inBonaire reserves the right to suspend or terminate any account that:

• Violates these Terms or applicable laws
• Engages in fraudulent or harmful activities
• Misuses the platform or damages its reputation

Users may request account deletion at any time. All data removal requests will be handled in accordance with GDPR and local data regulations.`
    },
    {
      number: "11",
      title: "Modifications",
      content: `inBonaire B.V. may update these Terms from time to time. When changes are made, users will be notified through the app or by email. Continued use of the platform after updates means you accept the new Terms.`
    },
    {
      number: "12",
      title: "Contact Information",
      content: `For legal inquiries or support, please contact:

inBonaire B.V.
Kralendijk, Bonaire – Caribbean Netherlands
Email: support@inbonaire.com
Website: www.inbonaire.com`
    }
  ]
};

export const PRIVACY_POLICY: LegalDoc = {
  title: "inBonaire – Privacy Policy",
  effectiveDate: "January 1, 2025",
  jurisdiction: "The Caribbean Netherlands (Bonaire), under Dutch and international law",

  sections: [
    {
      number: "1",
      title: "Introduction",
      content: `This Privacy Policy explains how inBonaire B.V. ("we", "us", or "our") collects, uses, stores, and protects your personal data when you use our platform and services.

We are committed to protecting your privacy and complying with applicable data protection laws, including the General Data Protection Regulation (GDPR) and Dutch Data Protection Act (AVG).`
    },
    {
      number: "2",
      title: "Data We Collect",
      content: `We collect the following types of personal data:

• Account information: name, email address, phone number, user ID, preferred language
• Business information (for business accounts): business name, type, address, registration details
• Usage data: app interactions, preferences, search history within the platform
• Device data: device type, operating system, app version
• Location data: only when explicitly enabled by you for location-based features
• Transaction data: order history, payment references (we do not store full payment card details)`
    },
    {
      number: "3",
      title: "How We Use Your Data",
      content: `We use your personal data to:

• Provide and improve our services
• Process transactions and orders
• Communicate with you about your account and orders
• Personalize your experience and recommendations
• Ensure platform security and prevent fraud
• Comply with legal obligations
• Send marketing communications (only with your consent)`
    },
    {
      number: "4",
      title: "Data Sharing",
      content: `We may share your data with:

• Business partners on our platform (only order-related data necessary to fulfill your requests)
• Payment processors (approved third-party providers) for transaction processing
• Cloud service providers for data storage and processing
• Law enforcement or regulatory authorities when required by law

We never sell your personal data to third parties.`
    },
    {
      number: "5",
      title: "Data Storage and Security",
      content: `Your data is stored securely using industry-standard encryption and security measures. We use Firebase and other cloud services with data centers that comply with EU data protection standards.

We retain your personal data only for as long as necessary to provide our services or as required by law.`
    },
    {
      number: "6",
      title: "Your Rights",
      content: `Under GDPR and applicable Dutch law, you have the right to:

• Access your personal data
• Correct inaccurate data
• Delete your data ("right to be forgotten")
• Restrict or object to data processing
• Data portability (receive your data in a structured format)
• Withdraw consent at any time

To exercise these rights, contact us at support@inbonaire.com.`
    },
    {
      number: "7",
      title: "Cookies and Tracking",
      content: `We use cookies and similar technologies to:

• Maintain your session and preferences
• Analyze platform usage and performance
• Improve user experience

You can manage cookie preferences through your browser settings.`
    },
    {
      number: "8",
      title: "Children's Privacy",
      content: `Our services are not intended for children under 16 years of age. We do not knowingly collect personal data from children under 16. If we become aware that we have collected data from a child under 16, we will take steps to delete it promptly.`
    },
    {
      number: "9",
      title: "Changes to This Policy",
      content: `We may update this Privacy Policy from time to time. We will notify you of significant changes through the app or by email. Your continued use of the platform after changes constitutes acceptance of the updated policy.`
    },
    {
      number: "10",
      title: "Contact Information",
      content: `For privacy-related inquiries or to exercise your data rights, please contact:

inBonaire B.V.
Kralendijk, Bonaire – Caribbean Netherlands
Email: support@inbonaire.com
Website: www.inbonaire.com`
    }
  ]
};

export const COOKIE_NOTICE: LegalDoc = {
  title: "inBonaire – Cookie Notice",
  effectiveDate: "January 1, 2025",
  jurisdiction: "The Caribbean Netherlands (Bonaire), under Dutch and international law",

  sections: [
    {
      number: "1",
      title: "What Are Cookies?",
      content: `Cookies are small text files placed on your device when you visit a website or use a web application. They help the platform remember who you are, your preferences, and how you interact with the service.

inBonaire uses cookies and similar technologies (such as local storage) to provide a functional, secure, and personalised experience.`
    },
    {
      number: "2",
      title: "Types of Cookies We Use",
      content: `We use the following categories of cookies:

• Essential / Strictly Necessary: Required to operate the platform. These include session cookies that keep you logged in and security tokens that protect your account. You cannot opt out of these without losing core functionality.

• Preference Cookies: Remember your settings such as preferred language, theme (light/dark), location, and dietary filters so you do not have to re-enter them on each visit.

• Analytics Cookies: Help us understand how people use inBonaire — which pages are popular, how long sessions last, and where errors occur. This data is aggregated and does not identify you personally.

• Third-Party Cookies: Some features rely on third-party services that may set their own cookies:
  - Firebase / Google: Authentication (Sign in with Google) and real-time data sync
  - Google Maps: Map views and location-based discovery
  - CXPay / Cybersource: Secure payment tokenisation (no full card data stored by us)
  - Sentoo: Local bank payment processing`
    },
    {
      number: "3",
      title: "How Long Do Cookies Last?",
      content: `• Session cookies: Deleted when you close your browser or the app
• Preference cookies: Up to 12 months
• Analytics cookies: Up to 12 months
• Authentication tokens: Up to 30 days when you select "Keep me logged in", otherwise session-only`
    },
    {
      number: "4",
      title: "Your Choices",
      content: `You have the following options to control cookies:

• Browser settings: All modern browsers allow you to view, block, or delete cookies. Refer to your browser's help documentation for instructions. Note that blocking essential cookies will prevent you from logging in.

• In-app consent: When you first use inBonaire, a cookie notice banner gives you the option to accept or decline non-essential cookies.

• Third-party opt-outs: You can opt out of Google Analytics via https://tools.google.com/dlpage/gaoptout and manage Google ad preferences at https://adssettings.google.com.`
    },
    {
      number: "5",
      title: "Firebase and Google Services",
      content: `inBonaire uses Firebase (a Google platform) for:
• User authentication (including Google Sign-In)
• Real-time database synchronisation across devices
• Cloud storage for images and media

Firebase services are governed by Google's Privacy Policy (https://policies.google.com/privacy) and Google's Terms of Service. Google may process data in countries outside the European Economic Area; appropriate safeguards (Standard Contractual Clauses) are in place.`
    },
    {
      number: "6",
      title: "Payment Processors",
      content: `When you make a payment, our payment processors (CXPay / Cybersource and Sentoo) use cookies and secure tokens to:
• Tokenise your card details (so we never store your full card number)
• Detect and prevent fraudulent transactions
• Maintain session continuity during the checkout flow

Payment data is handled in accordance with PCI-DSS standards. inBonaire does not store complete payment card information.`
    },
    {
      number: "7",
      title: "Legal Basis",
      content: `Under the GDPR and the Dutch Telecommunications Act (Telecommunicatiewet), we rely on the following legal bases for using cookies:

• Legitimate interest and contract performance: For essential / strictly necessary cookies
• Consent: For preference, analytics, and third-party cookies — obtained via our cookie consent banner

You may withdraw your consent at any time by clearing cookies in your browser or declining via the banner on your next visit.`
    },
    {
      number: "8",
      title: "Updates to This Notice",
      content: `We may update this Cookie Notice as our technology or legal obligations change. We will notify you of material changes via an in-app notice or updated consent banner. The effective date at the top of this page indicates when the notice was last revised.`
    },
    {
      number: "9",
      title: "Contact Us",
      content: `If you have questions about our use of cookies or wish to exercise your data rights, please contact:

inBonaire B.V.
Kralendijk, Bonaire – Caribbean Netherlands
Email: support@inbonaire.com
Website: www.inbonaire.com`
    }
  ]
};

// ─── DUTCH (nl) ───────────────────────────────────────────────────────────────

const TERMS_NL: LegalDoc = {
  title: "inBonaire – Algemene Voorwaarden",
  effectiveDate: "1 januari 2025",
  jurisdiction: "Caribisch Nederland (Bonaire), onder Nederlands en internationaal recht",
  sections: [
    { number: "1", title: "Inleiding", content: `Welkom bij inBonaire, een digitaal platform dat gebruikers, bedrijven en dienstverleners op Bonaire met elkaar verbindt.

Door een account aan te maken of een van onze applicaties (inBonaire, inBonaire Teams of inBonaire Support) te gebruiken, gaat u akkoord met deze Algemene Voorwaarden.

Deze voorwaarden vormen een juridisch bindende overeenkomst tussen u en inBonaire B.V. ("het Bedrijf"). Indien u niet akkoord gaat met deze voorwaarden, mag u onze diensten niet gebruiken.` },
    { number: "2", title: "Toepasselijk Recht en Bevoegde Rechtbank", content: `Deze Algemene Voorwaarden worden beheerst door:

• Het Nederlands Burgerlijk Wetboek
• Internationale regelgeving inzake gegevensbescherming en e-commerce, waaronder de AVG (GDPR)
• Lokale wetgeving die van toepassing is op het Caribisch deel van Nederland

Eventuele geschillen worden uitsluitend behandeld door de bevoegde rechtbanken van Bonaire, Caribisch Nederland.` },
    { number: "3", title: "Vereisten en Accountregistratie", content: `• Gebruikers moeten minimaal 16 jaar oud zijn om een account aan te maken.
• Bedrijven dienen rechtsgeldig geregistreerd te zijn overeenkomstig de vereisten van de Kamer van Koophandel van Bonaire.
• U dient nauwkeurige, volledige en correcte informatie te verstrekken bij de registratie.
• U bent verantwoordelijk voor het vertrouwelijk houden van uw accountgegevens.
• Het Bedrijf behoudt zich het recht voor om accounts die deze Voorwaarden schenden te weigeren, schorsen of beëindigen.` },
    { number: "4", title: "Gebruik van het Platform", content: `Gebruikers gaan ermee akkoord inBonaire rechtmatig, verantwoordelijk en respectvol te gebruiken. Het is niet toegestaan om:

• Frauduleuze, illegale of misleidende activiteiten te ontplooien
• Anderen lastig te vallen, te misbruiken of te beledigen
• Schadelijke code te uploaden of onbevoegd toegang te proberen te verkrijgen
• Een andere persoon of bedrijf te imiteren
• Het platform te gebruiken voor de verkoop van illegale goederen of diensten

Overtreding kan leiden tot onmiddellijke schorsing, juridische stappen en aangifte bij de bevoegde autoriteiten.` },
    { number: "5", title: "Zakelijke Accounts en Transacties", content: `Bedrijven die inBonaire Teams of inBonaire Support gebruiken, verklaren:

• De toepasselijke abonnements- en transactiekosten te betalen
• Nauwkeurige product-, prijs- en bedrijfsinformatie bij te houden
• Te voldoen aan de lokale belasting-, consumentenbeschermings- en gegevenswetgeving
• Klantorders en -gegevens op verantwoorde wijze te behandelen

Betalingen worden verwerkt via erkende externe betalingsverwerkers. inBonaire B.V. heeft geen toegang tot volledige creditcardgegevens.` },
    { number: "6", title: "Klantorders en Betalingen", content: `• Alle bestellingen zijn directe transacties tussen de klant en het bedrijf.
• inBonaire biedt uitsluitend het digitale platform en is niet verantwoordelijk voor levering, kwaliteit of geschillen.
• Terugbetalingen en annuleringen worden door elk individueel bedrijf afgehandeld, tenzij de wet anders vereist.` },
    { number: "7", title: "Eigendom van Inhoud", content: `• U behoudt de eigendom van alle inhoud die u uploadt (menu's, foto's, productbeschrijvingen, enz.).
• Door te uploaden verleent u inBonaire B.V. een niet-exclusieve, royaltyvrije licentie om uw inhoud in de app en aanverwante media weer te geven.
• U bevestigt dat uw inhoud geen inbreuk maakt op rechten van derden.` },
    { number: "8", title: "Privacy en Gegevensbescherming", content: `inBonaire is volledig toegewijd aan de bescherming van uw privacy in overeenstemming met:

• AVG (EU-Verordening 2016/679)
• Nederlandse Wet bescherming persoonsgegevens
• BES-eilanden richtlijnen gegevensbescherming

Wij verzamelen uitsluitend gegevens die noodzakelijk zijn voor onze dienstverlening. Raadpleeg ons Privacybeleid voor meer informatie.` },
    { number: "9", title: "Aansprakelijkheidsbeperking", content: `inBonaire levert haar diensten "zoals zij zijn" en "naar beschikbaarheid". Wij garanderen geen ononderbroken toegang. Voor zover toegestaan door de wet:

• Is inBonaire B.V. niet aansprakelijk voor indirecte of gevolgschade
• Zijn gebruikers en bedrijven verantwoordelijk voor de nauwkeurigheid van hun gegevens
• Is het Bedrijf niet verantwoordelijk voor geschillen tussen bedrijven en klanten` },
    { number: "10", title: "Beëindiging en Schorsing", content: `inBonaire behoudt zich het recht voor een account te schorsen of te beëindigen dat:

• Deze Voorwaarden of toepasselijke wetgeving schendt
• Frauduleuze of schadelijke activiteiten ontplooit
• Het platform misbruikt of de reputatie ervan schaadt

Gebruikers kunnen te allen tijde verzoeken hun account te verwijderen conform de AVG.` },
    { number: "11", title: "Wijzigingen", content: `inBonaire B.V. kan deze Voorwaarden van tijd tot tijd bijwerken. Wanneer er wijzigingen worden aangebracht, worden gebruikers via de app of per e-mail op de hoogte gesteld. Voortgezet gebruik na updates betekent aanvaarding van de nieuwe Voorwaarden.` },
    { number: "12", title: "Contactinformatie", content: `Voor juridische vragen of ondersteuning kunt u contact opnemen met:

inBonaire B.V.
Kralendijk, Bonaire – Caribisch Nederland
E-mail: support@inbonaire.com
Website: www.inbonaire.com` },
  ]
};

const PRIVACY_NL: LegalDoc = {
  title: "inBonaire – Privacybeleid",
  effectiveDate: "1 januari 2025",
  jurisdiction: "Caribisch Nederland (Bonaire), onder Nederlands en internationaal recht",
  sections: [
    { number: "1", title: "Inleiding", content: `Dit Privacybeleid legt uit hoe inBonaire B.V. uw persoonsgegevens verzamelt, gebruikt, opslaat en beschermt wanneer u onze diensten gebruikt.

Wij zetten ons in voor de bescherming van uw privacy en naleving van de AVG (GDPR) en de Nederlandse Wet bescherming persoonsgegevens.` },
    { number: "2", title: "Gegevens die wij verzamelen", content: `Wij verzamelen de volgende soorten persoonsgegevens:

• Accountgegevens: naam, e-mailadres, telefoonnummer, gebruikersnummer, voorkeurstaal
• Bedrijfsgegevens (voor zakelijke accounts): bedrijfsnaam, type, adres, registratiegegevens
• Gebruiksgegevens: interacties, voorkeuren, zoekgeschiedenis binnen het platform
• Apparaatgegevens: apparaattype, besturingssysteem, app-versie
• Locatiegegevens: alleen wanneer u dit expliciet hebt ingeschakeld
• Transactiegegevens: bestelgeschiedenis, betalingsreferenties (geen volledige kaartgegevens)` },
    { number: "3", title: "Hoe wij uw gegevens gebruiken", content: `Wij gebruiken uw persoonsgegevens om:

• Onze diensten te leveren en te verbeteren
• Transacties en bestellingen te verwerken
• Met u te communiceren over uw account en bestellingen
• Uw ervaring te personaliseren
• De platformbeveiliging te waarborgen en fraude te voorkomen
• Te voldoen aan wettelijke verplichtingen
• Marketingcommunicatie te verzenden (uitsluitend met uw toestemming)` },
    { number: "4", title: "Gegevensdeling", content: `Wij kunnen uw gegevens delen met:

• Bedrijfspartners op ons platform (alleen bestelgerelateerde gegevens)
• Betalingsverwerkers voor transactieverwerking
• Cloudserviceproviders voor opslag en verwerking
• Wetshandhavings- of regelgevende instanties indien wettelijk vereist

Wij verkopen uw persoonsgegevens nooit aan derden.` },
    { number: "5", title: "Gegevensopslag en beveiliging", content: `Uw gegevens worden veilig opgeslagen met industriestandaard encryptie. Wij gebruiken Firebase en andere clouddiensten die voldoen aan EU-normen voor gegevensbescherming.

Wij bewaren uw persoonsgegevens uitsluitend zolang als noodzakelijk voor onze dienstverlening of als wettelijk vereist.` },
    { number: "6", title: "Uw rechten", content: `Onder de AVG en het toepasselijke Nederlandse recht hebt u het recht op:

• Inzage in uw persoonsgegevens
• Correctie van onjuiste gegevens
• Verwijdering van uw gegevens ("recht op vergetelheid")
• Beperking van of bezwaar tegen gegevensverwerking
• Gegevensoverdraagbaarheid
• Intrekking van toestemming op elk moment

Neem contact op via support@inbonaire.com om deze rechten uit te oefenen.` },
    { number: "7", title: "Cookies en tracking", content: `Wij gebruiken cookies en soortgelijke technologieën om:

• Uw sessie en voorkeuren te bewaren
• Het gebruik en de prestaties van het platform te analyseren
• De gebruikerservaring te verbeteren

U kunt cookievoorkeuren beheren via uw browserinstellingen.` },
    { number: "8", title: "Privacy van kinderen", content: `Onze diensten zijn niet bedoeld voor kinderen onder de 16 jaar. Wij verzamelen niet bewust persoonsgegevens van kinderen onder de 16. Indien wij hiervan kennis nemen, verwijderen wij deze gegevens onverwijld.` },
    { number: "9", title: "Wijzigingen in dit beleid", content: `Wij kunnen dit Privacybeleid van tijd tot tijd bijwerken. Wij zullen u informeren over wezenlijke wijzigingen via de app of per e-mail. Voortgezet gebruik van het platform na wijzigingen houdt aanvaarding van het bijgewerkte beleid in.` },
    { number: "10", title: "Contactinformatie", content: `Voor privacygerelateerde vragen of om uw gegevensrechten uit te oefenen, kunt u contact met ons opnemen:

inBonaire B.V.
Kralendijk, Bonaire – Caribisch Nederland
E-mail: support@inbonaire.com
Website: www.inbonaire.com` },
  ]
};

const COOKIES_NL: LegalDoc = {
  title: "inBonaire – Cookiemededeling",
  effectiveDate: "1 januari 2025",
  jurisdiction: "Caribisch Nederland (Bonaire), onder Nederlands en internationaal recht",
  sections: [
    { number: "1", title: "Wat zijn cookies?", content: `Cookies zijn kleine tekstbestanden die op uw apparaat worden geplaatst wanneer u een website of webapplicatie gebruikt. Ze helpen het platform te onthouden wie u bent, uw voorkeuren en hoe u met de dienst omgaat.

inBonaire gebruikt cookies en soortgelijke technologieën (zoals lokale opslag) om een functionele, veilige en gepersonaliseerde ervaring te bieden.` },
    { number: "2", title: "Soorten cookies die wij gebruiken", content: `Wij gebruiken de volgende categorieën cookies:

• Essentiële/strikt noodzakelijke cookies: Vereist voor de werking van het platform. Hieronder vallen sessiecookies waarmee u bent ingelogd en beveiligingstokens. U kunt zich hier niet voor afmelden zonder de kernfunctionaliteit te verliezen.

• Voorkeurscookies: Onthouden uw instellingen, zoals voorkeurstaal, thema en locatiefilters.

• Analysecookies: Helpen ons te begrijpen hoe inBonaire wordt gebruikt. Deze gegevens zijn geaggregeerd en identificeren u niet persoonlijk.

• Cookies van derden: Sommige functies maken gebruik van diensten van derden:
  - Firebase / Google: Authenticatie en realtime datasynchronisatie
  - Google Maps: Kaartweergaven en locatiegebaseerde ontdekking
  - CXPay / Cybersource: Veilige betalingstokenisatie
  - Sentoo: Lokale bankbetalingsverwerking` },
    { number: "3", title: "Hoe lang blijven cookies bewaard?", content: `• Sessiecookies: Verwijderd wanneer u uw browser of de app sluit
• Voorkeurscookies: Tot 12 maanden
• Analysecookies: Tot 12 maanden
• Authenticatietokens: Tot 30 dagen bij "Aangemeld blijven", anders alleen voor de sessie` },
    { number: "4", title: "Uw keuzes", content: `U hebt de volgende opties om cookies te beheren:

• Browserinstellingen: Alle moderne browsers stellen u in staat cookies te bekijken, te blokkeren of te verwijderen.

• In-app toestemming: Wanneer u inBonaire voor het eerst gebruikt, geeft een banner u de mogelijkheid niet-essentiële cookies te accepteren of te weigeren.

• Opt-outs van derden: U kunt zich afmelden voor Google Analytics via https://tools.google.com/dlpage/gaoptout en Google-advertentievoorkeuren beheren via https://adssettings.google.com.` },
    { number: "5", title: "Firebase en Google-diensten", content: `inBonaire gebruikt Firebase (een Google-platform) voor:
• Gebruikersauthenticatie (inclusief inloggen via Google)
• Realtime databasesynchronisatie
• Cloudopslag voor afbeeldingen en media

Firebase-diensten worden beheerst door het Privacybeleid van Google en de Servicevoorwaarden van Google. Google kan gegevens verwerken buiten de Europese Economische Ruimte; er zijn passende waarborgen (Standaardcontractbepalingen) van kracht.` },
    { number: "6", title: "Betalingsverwerkers", content: `Wanneer u een betaling doet, gebruiken onze betalingsverwerkers (CXPay / Cybersource en Sentoo) cookies en beveiligde tokens om:
• Uw kaartgegevens te tokeniseren (wij slaan nooit uw volledige kaartnummer op)
• Frauduleuze transacties te detecteren en te voorkomen
• Sessiecontinuïteit tijdens het afrekenproces te handhaven

Betalingsgegevens worden verwerkt conform PCI-DSS-normen.` },
    { number: "7", title: "Rechtsgrondslag", content: `Op grond van de AVG en de Telecommunicatiewet hanteren wij de volgende rechtsgrondslagen:

• Gerechtvaardigd belang en contractuitvoering: Voor essentiële/strikt noodzakelijke cookies
• Toestemming: Voor voorkeurs-, analyse- en cookies van derden — verkregen via onze cookiebanner

U kunt uw toestemming te allen tijde intrekken door cookies in uw browser te wissen.` },
    { number: "8", title: "Wijzigingen in deze mededeling", content: `Wij kunnen deze Cookiemededeling bijwerken naarmate onze technologie of wettelijke verplichtingen veranderen. Wij stellen u op de hoogte van wezenlijke wijzigingen via een in-app melding of bijgewerkte toestemmingsbanner.` },
    { number: "9", title: "Neem contact op", content: `Als u vragen hebt over ons gebruik van cookies of uw gegevensrechten wilt uitoefenen, neem dan contact op:

inBonaire B.V.
Kralendijk, Bonaire – Caribisch Nederland
E-mail: support@inbonaire.com
Website: www.inbonaire.com` },
  ]
};

// ─── SPANISH (es) ─────────────────────────────────────────────────────────────

const TERMS_ES: LegalDoc = {
  title: "inBonaire – Términos y Condiciones",
  effectiveDate: "1 de enero de 2025",
  jurisdiction: "El Caribe Neerlandés (Bonaire), bajo la legislación neerlandesa e internacional",
  sections: [
    { number: "1", title: "Introducción", content: `Bienvenido a inBonaire, una plataforma digital que conecta a usuarios, empresas y proveedores de servicios en Bonaire.

Al crear una cuenta o usar cualquiera de nuestras aplicaciones (inBonaire, inBonaire Teams o inBonaire Support), usted acepta estos Términos y Condiciones.

Estos términos constituyen un acuerdo legalmente vinculante entre usted e inBonaire B.V. ("la Empresa"). Si no está de acuerdo, no debe usar nuestros servicios.` },
    { number: "2", title: "Legislación Aplicable y Jurisdicción", content: `Estos Términos y Condiciones se rigen por:

• El Código Civil Neerlandés (Burgerlijk Wetboek)
• El Reglamento General de Protección de Datos (RGPD/GDPR)
• La legislación local aplicable al Caribe Neerlandés, incluidas las leyes comerciales y de protección al consumidor de Bonaire

Las disputas se resolverán exclusivamente ante los tribunales competentes de Bonaire, Caribe Neerlandés.` },
    { number: "3", title: "Elegibilidad y Registro de Cuenta", content: `• Los usuarios deben tener al menos 16 años para crear una cuenta.
• Las empresas deben estar registradas legalmente conforme a los requisitos de la Cámara de Comercio de Bonaire.
• Debe proporcionar información precisa, completa y veraz al registrarse.
• Usted es responsable de mantener la confidencialidad de sus credenciales.
• La Empresa se reserva el derecho de rechazar, suspender o cancelar cualquier cuenta que viole estos Términos.` },
    { number: "4", title: "Uso de la Plataforma", content: `Los usuarios se comprometen a usar inBonaire de forma legal, responsable y respetuosa. Está prohibido:

• Participar en actividades fraudulentas, ilegales o engañosas
• Acosar, abusar o difamar a otros
• Cargar código dañino o intentar acceder a sistemas restringidos
• Suplantar a otra persona o empresa
• Usar la plataforma para anunciar o vender bienes o servicios ilegales

Las infracciones pueden resultar en suspensión inmediata, acciones legales y reporte a las autoridades.` },
    { number: "5", title: "Cuentas Comerciales y Transacciones", content: `Las empresas que usen inBonaire Teams o inBonaire Support se comprometen a:

• Pagar las tarifas de suscripción y transacción aplicables
• Mantener información precisa de productos, precios y datos comerciales
• Cumplir con las leyes fiscales, de protección al consumidor y de datos locales
• Gestionar los pedidos y datos de clientes de forma responsable

Los pagos son procesados de forma segura por proveedores externos aprobados. inBonaire B.V. no almacena datos completos de tarjetas de crédito.` },
    { number: "6", title: "Pedidos y Pagos de Clientes", content: `• Todos los pedidos son transacciones directas entre el cliente y la empresa.
• inBonaire proporciona únicamente la plataforma digital y no es responsable de la entrega, calidad o disputas.
• Los reembolsos y cancelaciones son gestionados por cada empresa, salvo que la ley lo exija de otra manera.` },
    { number: "7", title: "Propiedad del Contenido", content: `• Usted conserva la propiedad de todo el contenido que sube (menús, fotos, descripciones, etc.).
• Al subir contenido, otorga a inBonaire B.V. una licencia no exclusiva y libre de regalías para mostrarlo, promoverlo y distribuirlo.
• Usted confirma que su contenido no infringe derechos de terceros.` },
    { number: "8", title: "Privacidad y Protección de Datos", content: `inBonaire está plenamente comprometido con la protección de su privacidad de conformidad con:

• RGPD (Reglamento UE 2016/679)
• Ley Neerlandesa de Protección de Datos (AVG)
• Directrices de protección de datos de las Islas BES

Solo recopilamos y procesamos los datos necesarios para prestar nuestros servicios. Consulte nuestra Política de Privacidad para más detalles.` },
    { number: "9", title: "Exención de Responsabilidad", content: `inBonaire presta sus servicios "tal como están" y "según disponibilidad". No garantizamos acceso ininterrumpido. En la medida permitida por la ley:

• inBonaire B.V. no es responsable de daños indirectos, incidentales o consecuentes
• Los usuarios y empresas son responsables de la exactitud de sus datos y transacciones
• La Empresa no es responsable de disputas entre empresas y clientes` },
    { number: "10", title: "Rescisión y Suspensión", content: `inBonaire se reserva el derecho de suspender o cancelar cualquier cuenta que:

• Viole estos Términos o las leyes aplicables
• Participe en actividades fraudulentas o dañinas
• Haga un uso indebido de la plataforma o dañe su reputación

Los usuarios pueden solicitar la eliminación de su cuenta en cualquier momento, conforme al RGPD.` },
    { number: "11", title: "Modificaciones", content: `inBonaire B.V. puede actualizar estos Términos periódicamente. Los usuarios serán notificados de los cambios a través de la aplicación o por correo electrónico. El uso continuado de la plataforma tras las actualizaciones implica la aceptación de los nuevos Términos.` },
    { number: "12", title: "Información de Contacto", content: `Para consultas legales o soporte, contáctenos:

inBonaire B.V.
Kralendijk, Bonaire – Caribe Neerlandés
Correo: support@inbonaire.com
Sitio web: www.inbonaire.com` },
  ]
};

const PRIVACY_ES: LegalDoc = {
  title: "inBonaire – Política de Privacidad",
  effectiveDate: "1 de enero de 2025",
  jurisdiction: "El Caribe Neerlandés (Bonaire), bajo la legislación neerlandesa e internacional",
  sections: [
    { number: "1", title: "Introducción", content: `Esta Política de Privacidad explica cómo inBonaire B.V. recopila, usa, almacena y protege sus datos personales cuando usa nuestra plataforma y servicios.

Nos comprometemos a proteger su privacidad y a cumplir con el RGPD y la Ley Neerlandesa de Protección de Datos (AVG).` },
    { number: "2", title: "Datos que Recopilamos", content: `Recopilamos los siguientes tipos de datos personales:

• Información de cuenta: nombre, correo electrónico, número de teléfono, ID de usuario, idioma preferido
• Información comercial: nombre, tipo, dirección y datos de registro de la empresa
• Datos de uso: interacciones, preferencias, historial de búsqueda
• Datos del dispositivo: tipo, sistema operativo, versión de la aplicación
• Datos de ubicación: solo cuando usted lo active explícitamente
• Datos de transacciones: historial de pedidos, referencias de pago (sin datos completos de tarjeta)` },
    { number: "3", title: "Cómo Usamos sus Datos", content: `Usamos sus datos personales para:

• Proporcionar y mejorar nuestros servicios
• Procesar transacciones y pedidos
• Comunicarnos con usted sobre su cuenta y pedidos
• Personalizar su experiencia
• Garantizar la seguridad y prevenir fraudes
• Cumplir con obligaciones legales
• Enviar comunicaciones de marketing (solo con su consentimiento)` },
    { number: "4", title: "Compartición de Datos", content: `Podemos compartir sus datos con:

• Socios comerciales en nuestra plataforma (solo datos necesarios para sus pedidos)
• Procesadores de pago para el procesamiento de transacciones
• Proveedores de servicios en la nube para almacenamiento y procesamiento
• Autoridades legales cuando lo exija la ley

Nunca vendemos sus datos personales a terceros.` },
    { number: "5", title: "Almacenamiento y Seguridad", content: `Sus datos se almacenan de forma segura con cifrado estándar del sector. Usamos Firebase y otros servicios en la nube que cumplen con los estándares de protección de datos de la UE.

Conservamos sus datos solo el tiempo necesario para prestar nuestros servicios o según lo exija la ley.` },
    { number: "6", title: "Sus Derechos", content: `Bajo el RGPD y la legislación neerlandesa aplicable, usted tiene derecho a:

• Acceder a sus datos personales
• Corregir datos inexactos
• Eliminar sus datos ("derecho al olvido")
• Restringir u objetar el procesamiento de datos
• Portabilidad de datos
• Retirar el consentimiento en cualquier momento

Para ejercer estos derechos, contáctenos en support@inbonaire.com.` },
    { number: "7", title: "Cookies y Seguimiento", content: `Usamos cookies y tecnologías similares para:

• Mantener su sesión y preferencias
• Analizar el uso y rendimiento de la plataforma
• Mejorar la experiencia del usuario

Puede gestionar las preferencias de cookies en la configuración de su navegador.` },
    { number: "8", title: "Privacidad de Menores", content: `Nuestros servicios no están dirigidos a menores de 16 años. No recopilamos datos personales de menores de 16 años de forma consciente. Si tomamos conocimiento de ello, eliminaremos dichos datos sin demora.` },
    { number: "9", title: "Cambios en esta Política", content: `Podemos actualizar esta Política de Privacidad periódicamente. Le notificaremos los cambios significativos a través de la aplicación o por correo electrónico. El uso continuado implica la aceptación de la política actualizada.` },
    { number: "10", title: "Información de Contacto", content: `Para consultas sobre privacidad o para ejercer sus derechos de datos, contáctenos:

inBonaire B.V.
Kralendijk, Bonaire – Caribe Neerlandés
Correo: support@inbonaire.com
Sitio web: www.inbonaire.com` },
  ]
};

const COOKIES_ES: LegalDoc = {
  title: "inBonaire – Aviso de Cookies",
  effectiveDate: "1 de enero de 2025",
  jurisdiction: "El Caribe Neerlandés (Bonaire), bajo la legislación neerlandesa e internacional",
  sections: [
    { number: "1", title: "¿Qué son las Cookies?", content: `Las cookies son pequeños archivos de texto que se colocan en su dispositivo cuando visita un sitio web o usa una aplicación. Ayudan a la plataforma a recordar quién es usted, sus preferencias y cómo interactúa con el servicio.

inBonaire usa cookies y tecnologías similares (como el almacenamiento local) para ofrecer una experiencia funcional, segura y personalizada.` },
    { number: "2", title: "Tipos de Cookies que Usamos", content: `Usamos las siguientes categorías de cookies:

• Esenciales / Estrictamente Necesarias: Necesarias para el funcionamiento de la plataforma. Incluyen cookies de sesión y tokens de seguridad. No puede rechazarlas sin perder funcionalidades esenciales.

• Cookies de Preferencias: Recuerdan su configuración, como idioma preferido, tema y filtros de ubicación.

• Cookies Analíticas: Nos ayudan a entender cómo se usa inBonaire. Los datos son agregados y no lo identifican personalmente.

• Cookies de Terceros:
  - Firebase / Google: Autenticación y sincronización de datos en tiempo real
  - Google Maps: Vistas de mapa y descubrimiento basado en ubicación
  - CXPay / Cybersource: Tokenización segura de pagos
  - Sentoo: Procesamiento de pagos bancarios locales` },
    { number: "3", title: "¿Cuánto Duran las Cookies?", content: `• Cookies de sesión: Eliminadas al cerrar el navegador o la aplicación
• Cookies de preferencias: Hasta 12 meses
• Cookies analíticas: Hasta 12 meses
• Tokens de autenticación: Hasta 30 días con "Mantener sesión iniciada", de lo contrario solo para la sesión` },
    { number: "4", title: "Sus Opciones", content: `Usted tiene las siguientes opciones para controlar las cookies:

• Configuración del navegador: Puede ver, bloquear o eliminar cookies desde su navegador.

• Consentimiento en la aplicación: Al usar inBonaire por primera vez, un banner le permite aceptar o rechazar cookies no esenciales.

• Exclusiones de terceros: Puede rechazar Google Analytics en https://tools.google.com/dlpage/gaoptout y gestionar las preferencias de anuncios de Google en https://adssettings.google.com.` },
    { number: "5", title: "Firebase y Servicios de Google", content: `inBonaire usa Firebase (una plataforma de Google) para:
• Autenticación de usuarios (incluido el inicio de sesión con Google)
• Sincronización de bases de datos en tiempo real
• Almacenamiento en la nube de imágenes y medios

Los servicios de Firebase se rigen por la Política de Privacidad de Google. Google puede procesar datos fuera del EEE; se aplican salvaguardias adecuadas (Cláusulas Contractuales Estándar).` },
    { number: "6", title: "Procesadores de Pago", content: `Cuando realiza un pago, nuestros procesadores (CXPay / Cybersource y Sentoo) usan cookies y tokens seguros para:
• Tokenizar sus datos de tarjeta (nunca almacenamos su número completo)
• Detectar y prevenir transacciones fraudulentas
• Mantener la continuidad de sesión durante el pago

Los datos de pago se gestionan conforme a los estándares PCI-DSS.` },
    { number: "7", title: "Base Legal", content: `Bajo el RGPD y la Ley de Telecomunicaciones Neerlandesa, nuestras bases legales para el uso de cookies son:

• Interés legítimo y ejecución del contrato: Para cookies esenciales
• Consentimiento: Para cookies de preferencias, analíticas y de terceros, obtenido a través del banner

Puede retirar su consentimiento en cualquier momento borrando las cookies de su navegador.` },
    { number: "8", title: "Actualizaciones de este Aviso", content: `Podemos actualizar este Aviso de Cookies cuando cambien nuestra tecnología u obligaciones legales. Le notificaremos los cambios materiales mediante un aviso en la aplicación o un banner de consentimiento actualizado.` },
    { number: "9", title: "Contáctenos", content: `Si tiene preguntas sobre nuestro uso de cookies o desea ejercer sus derechos de datos, contáctenos:

inBonaire B.V.
Kralendijk, Bonaire – Caribe Neerlandés
Correo: support@inbonaire.com
Sitio web: www.inbonaire.com` },
  ]
};

// ─── PAPIAMENTU (pap) ─────────────────────────────────────────────────────────

const TERMS_PAP: LegalDoc = {
  title: "inBonaire – Kondishonnan i Reglanan",
  effectiveDate: "1 di yanüari 2025",
  jurisdiction: "Karibe Hulandes (Boneiru), bou di lei hulandes i internashonal",
  sections: [
    { number: "1", title: "Introdukshon", content: `Bon bini na inBonaire, un plataforma digital ku ta konektá usoarionan, negoshinan i proveedornan di servisio na Boneiru.

Pa krea un kuenta of pa usa kualkier di nos aplikashonnan (inBonaire, inBonaire Teams of inBonaire Support), bo ta akordá ku e Kondishonnan i Reglanan aki.

E kondishonnan aki ta forma un akuerdo legalmente obligatorio entre bo i inBonaire B.V. ("e Kompania"). Si bo no akordá, bo no por usa nos servisionan.` },
    { number: "2", title: "Lei Aplikabel i Jurisdikshon", content: `E Kondishonnan aki ta gobernábel dor di:

• Lei Sivil Hulandes (Burgerlijk Wetboek)
• Regulashon internashonal di protekshon di dato, inkluso e AVG (GDPR)
• Legislashon lokal aplikabel na Karibe Hulandes

Kualkier disputa lo wordu trata dor di e kortnan kompetente di Boneiru, Karibe Hulandes.` },
    { number: "3", title: "Rekisitonan i Registrashon di Kuenta", content: `• Usoarionan mester tin minim 16 aña pa krea un kuenta.
• Negoshinan mester ta registrá legalmente konforme na rekisitonan di Kámara di Komersio di Boneiru.
• Bo mester duna informashon korrekt, kompletá i berdadero ora di registrashon.
• Bo ta responsabel pa mantené e konfidensialidad di bo kreditenshalnan di kuenta.
• E Kompania tin e derecho pa nenga, suspendé of terminá kuentanan ku ta biolá e Kondishonnan aki.` },
    { number: "4", title: "Uso di e Plataforma", content: `Usoarionan ta akordá pa usa inBonaire na un manera legal, responsabel i respetuoso. Bo no por:

• Hasi aktividatnan fraudulentonan, ilegalnan of engañoso
• Molestá, abusá of defamá otronan
• Kargá kódigo dañino of intentá aksesá sistemanan restringhí
• Suplantá otro persona of negoshi
• Usa e plataforma pa anunsiá of bende artíkulonan of servisionan ilegal

Biolashon por resultá den suspenshon imediato, akshon legal i rapòrt na autoridatnan.` },
    { number: "5", title: "Kuentanan Komershal i Transakshonnan", content: `Negoshinan ku ta usa inBonaire Teams of inBonaire Support ta akordá pa:

• Pagá e tarifanan di suskripshon i transakshon aplikabel
• Mantené informashon korrekt di produkto, prijs i negoshi
• Kumplí ku leynan lokal di impuesto, protekshon di konsumidor i dato
• Atendé ordennan i datonan di klientenan na un manera responsabel

Pagonan ta wordu prosesá di forma sigur dor di prosesamientonan di pago di tèrs parti. inBonaire B.V. no tin akseso na ni ta almacená datonan kompleto di tarha di krédit.` },
    { number: "6", title: "Ordennan i Pagonan di Klientenan", content: `• Tur ordennan ta transakshonnan direkto entre e kliënte i e negoshi.
• inBonaire ta brindá solamente e plataforma digital i no ta responsabel pa entrega, kalidad of disputanan.
• Reembolsonan i kanselashonnan ta wordu atendí dor di kada negoshi, ekseptuando si ley ta rekeriré diferente.` },
    { number: "7", title: "Propiedad di Kontenido", content: `• Bo ta mantené e propiedad di tur kontenido ku bo ta kargá (menú, foto, deskripshonnan di produkto, etc.).
• Pa kargá kontenido, bo ta otorgá inBonaire B.V. un lisèns no-eksklusivo i liber di royalty pa mostrá, promovè i distribuí bo kontenido.
• Bo ta konfirmá ku bo kontenido no ta biolá derechonan di tèrs parti.` },
    { number: "8", title: "Privasia i Protekshon di Dato", content: `inBonaire ta plenamente komprometí ku bo privasia konforme na:

• AVG (GDPR – Regulashon UE 2016/679)
• Lei Hulandes di Protekshon di Dato
• Guía di Protekshon di Dato pa Islanan BES

Nos solamente ta rekolektá i prosesá datonan nesesario pa brindá nos servisionan. Pa mas detalje, mira nos Política di Privasia.` },
    { number: "9", title: "Limitashon di Responsabilidad", content: `inBonaire ta brindá su servisionan "manera nan ta" i "konforme disponibilidad". Nos no ta garantisá akseso kontinuo. Pa e máksimo permití dor di lei:

• inBonaire B.V. no ta responsabel pa dañonan indirektoan of konsekuente
• Usoarionan i negoshinan ta responsabel pa e presishon di nan datonan i transakshonnan
• E Kompania no ta responsabel pa disputanan entre negoshinan i klientenan` },
    { number: "10", title: "Terminashon i Suspenshon", content: `inBonaire tin e derecho pa suspendé of terminá kualke kuenta ku:

• Ta biolá e Kondishonnan aki of leynan aplikabel
• Ta partisipá den aktividatnan fraudulentonan of dañino
• Ta mal-usá e plataforma of ta dañá su reputashon

Usoarionan por pidi eliminashon di nan kuenta na kualkier momento konforme na AVG/GDPR.` },
    { number: "11", title: "Kambionan", content: `inBonaire B.V. por aktualisá e Kondishonnan aki di tempu en tempu. Ora kambionan wordu hasi, usoarionan lo wordu notifiká via e aplikashon of pa koreo elektróniko. Kontinuashon di uso di e plataforma despues di e aktualisashonnan ta nifiká aceptashon di e Kondishonnan nobo.` },
    { number: "12", title: "Informashon di Kontakto", content: `Pa preguntanan legal of suporte, porfavor kontaktá nos na:

inBonaire B.V.
Kralendijk, Boneiru – Karibe Hulandes
E-mail: support@inbonaire.com
Sitio web: www.inbonaire.com` },
  ]
};

const PRIVACY_PAP: LegalDoc = {
  title: "inBonaire – Política di Privasia",
  effectiveDate: "1 di yanüari 2025",
  jurisdiction: "Karibe Hulandes (Boneiru), bou di lei hulandes i internashonal",
  sections: [
    { number: "1", title: "Introdukshon", content: `E Política di Privasia aki ta eksplicá kon inBonaire B.V. ta rekolektá, usá, almacená i protehá bo datonan personal ora bo ta usa nos plataforma.

Nos ta komprometí ku bo privasia i ku kumplimentu di AVG (GDPR) i lei hulandes di protekshon di dato.` },
    { number: "2", title: "Datonan ku Nos Ta Rekolektá", content: `Nos ta rekolektá e siguiente tiponan di dato personal:

• Informashon di kuenta: nòmber, koreo elektróniko, número di telefon, ID di usoario, idioma preferí
• Informashon di negoshi: nòmber, tipo, adres i datonan di registrashon di e negoshi
• Datonan di uso: interakshonnan, preferensianan, historial di bùsqueda
• Datonan di aparato: tipo di aparato, sistema operativo, vershon di aplikashon
• Datonan di lokashon: solamente ora bo ta aktivá esaki eksplísitamente
• Datonan di transakshon: historial di orden, referensianan di pago (sin datonan kompleto di tarha)` },
    { number: "3", title: "Kon Nos Ta Usá Bo Datonan", content: `Nos ta usá bo datonan personal pa:

• Brindá i mehorá nos servisionan
• Prosesá transakshonnan i ordennan
• Komuniká ku bo riba bo kuenta i ordennan
• Personalisá bo eksperiensia
• Garantisá seguridat di e plataforma i prebiní fraude
• Kumplí ku obligashonnan legal
• Mandá komunikashonnan di markéting (solamente ku bo konsentimientu)` },
    { number: "4", title: "Kompartimentu di Dato", content: `Nos por kompartí bo datonan ku:

• Socionan komershal riba nos plataforma (solamente datonan nesesario pa bo ordennan)
• Prosesamientonan di pago pa transakshonnan
• Proveedornan di servisio na nube pa almacenamentu i prosamientu
• Autoridatnan di lei ora lei ta rekeriré

Nos nunka ta bende bo datonan personal na tèrs parti.` },
    { number: "5", title: "Almacenamentu i Seguridat di Dato", content: `Bo datonan ta wordu almacená di forma sigur ku inkriptashon estándar di e industria. Nos ta usá Firebase i otro servisionan na nube ku ta kumplí ku estándardnan di protekshon di dato di e UE.

Nos ta guardá bo datonan personal solamente durante e tempu nesesario pa brindá nos servisionan.` },
    { number: "6", title: "Bo Derechonan", content: `Bou di AVG (GDPR) i lei hulandes aplikabel, bo tin e derecho pa:

• Aksesá bo datonan personal
• Korihí datonan inkorrekt
• Bòrá bo datonan ("derecho di olbido")
• Restringhí of oheteá prosamientu di dato
• Portabilidad di dato
• Retirá konsentimientu na kualkier momento

Pa ehersé e derechonan aki, kontaktá nos na support@inbonaire.com.` },
    { number: "7", title: "Cookies i Rastreo", content: `Nos ta usá cookies i teknolohíanan similar pa:

• Mantené bo seshon i preferensianan
• Analisá uso i rendimiento di e plataforma
• Mehorá e eksperiensia di usoario

Bo por maneha preferensianan di cookie via bo konfigurahon di navegador.` },
    { number: "8", title: "Privasia di Mucha", content: `Nos servisionan no ta destiná pa mucha abou di 16 aña. Nos no ta rekolektá datonan personal di mucha abou di 16 aña konsientemente. Si nos ta entèrá di esaki, nos lo bòrá e datonan sin tardansa.` },
    { number: "9", title: "Kambionan na e Política Aki", content: `Nos por aktualisá e Política di Privasia aki di tempu en tempu. Nos lo notifiká bo di kambionan signifikante via e aplikashon of pa koreo elektróniko. Kontinuashon di uso ta nifiká aceptashon di e política aktualisá.` },
    { number: "10", title: "Informashon di Kontakto", content: `Pa preguntanan di privasia of pa ehersé bo derechonan di dato, kontaktá nos:

inBonaire B.V.
Kralendijk, Boneiru – Karibe Hulandes
E-mail: support@inbonaire.com
Sitio web: www.inbonaire.com` },
  ]
};

const COOKIES_PAP: LegalDoc = {
  title: "inBonaire – Aviso di Cookie",
  effectiveDate: "1 di yanüari 2025",
  jurisdiction: "Karibe Hulandes (Boneiru), bou di lei hulandes i internashonal",
  sections: [
    { number: "1", title: "Kiko ta Cookie?", content: `Cookienan ta archivo chikito di teksto ku ta wordu pone riba bo aparato ora bo ta bishitá un sitio web of ta usá un aplikashon. Nan ta yudá e plataforma pa rekordá kién bo ta, bo preferensianan i kon bo ta interaktuá ku e servisio.

inBonaire ta usá cookienan i teknolohíanan similar (manera almacenamentu lokal) pa brindá un eksperiensia funshonal, sigur i personalisá.` },
    { number: "2", title: "Tiponan di Cookie ku Nos Ta Usá", content: `Nos ta usá e siguiente katagoríanan di cookie:

• Esenshal / Estrikamente Nesesario: Rekerí pa e operashon di e plataforma. Inkluí cookienan di seshon i tokennan di seguridat. Bo no por rehisá nan sin pèrdè funshonalidad esenshal.

• Cookienan di Preferensia: Ta rekordá bo konfigurahon, manera idioma preferí, tema i filtronan di lokashon.

• Cookienan Analítiko: Ta yudáns komprondé kon inBonaire ta wordu usá. E datonan ta agrega i no ta identifiká bo personalmente.

• Cookienan di Tèrs Parti:
  - Firebase / Google: Autentifikashon i sinkronisashon di dato
  - Google Maps: Vista di mapa i deskubrimentu basá riba lokashon
  - CXPay / Cybersource: Tokenisashon sigur di pago
  - Sentoo: Prosamientu di pago di banko lokal` },
    { number: "3", title: "Kuantu Tempu Cookienan ta Duran?", content: `• Cookienan di seshon: Ta wordu bòrá ora bo ta sèrá e navegador of e aplikashon
• Cookienan di preferensia: Hasta 12 luna
• Cookienan analítiko: Hasta 12 luna
• Tokennan di autentifikashon: Hasta 30 dia ku "Keda konektá", sino solamente pa e seshon` },
    { number: "4", title: "Bo Opshonnan", content: `Bo tin e siguiente opshonnan pa kontrolá cookienan:

• Konfigurahon di navegador: Tur navegadornan modernonan ta permitíbo pa mira, blokeá of bòrá cookienan.

• Konsentimientu den e aplikashon: Ora bo ta usá inBonaire pa promer biaha, un banner ta dábo e opshon pa aceptá of rehisá cookienan no-esenshal.

• Opt-out di tèrs parti: Bo por opt-out di Google Analytics na https://tools.google.com/dlpage/gaoptout.` },
    { number: "5", title: "Firebase i Servisionan di Google", content: `inBonaire ta usá Firebase (un plataforma di Google) pa:
• Autentifikashon di usoario (inklusivo Google Sign-In)
• Sinkronisashon di base di dato en tempu real
• Almacenamentu na nube di imagennan i media

Servisionan di Firebase ta gobernábel dor di Política di Privasia di Google. Google por prosesá dato afuera di e EEE; medidanan apropiá (Cláusulanan Kontraktuánan Estándar) ta na vigor.` },
    { number: "6", title: "Prosesamientonan di Pago", content: `Ora bo ta hasi un pago, nos prosesamientonan (CXPay / Cybersource i Sentoo) ta usá cookienan i tokennan sigur pa:
• Tokenisá bo datonan di tarha (nos nunka ta almacená bo número kompleto di tarha)
• Detektá i prebiní transakshonnan fraudulentonan
• Mantené kontinuidad di seshon durante e pago

Datonan di pago ta wordu atendí konforme na estándardnan PCI-DSS.` },
    { number: "7", title: "Base Legal", content: `Bou di AVG (GDPR) i Ley di Telekomunikashon Hulandes, nos ta basá riba e siguiente fundenan legal pa usá cookienan:

• Interes legítimo i eheküshon di kontrato: Pa cookienan esenshal
• Konsentimientu: Pa cookienan di preferensia, analítiko i di tèrs parti

Bo por retirá bo konsentimientu na kualkier momento pa bòrá cookienan for di bo navegador.` },
    { number: "8", title: "Aktualisashon di e Aviso Aki", content: `Nos por aktualisá e Aviso di Cookie aki ora nos teknolohía of obligashonnan legal ta kambia. Nos lo notifiká bo di kambionan material via un aviso den e aplikashon of un banner di konsentimientu aktualisá.` },
    { number: "9", title: "Kontaktá Nos", content: `Si bo tin preguntanan riba nos uso di cookienan of kier ehersé bo derechonan di dato, porfavor kontaktá nos:

inBonaire B.V.
Kralendijk, Boneiru – Karibe Hulandes
E-mail: support@inbonaire.com
Sitio web: www.inbonaire.com` },
  ]
};

// ─── CHINESE (zh) ─────────────────────────────────────────────────────────────

const TERMS_ZH: LegalDoc = {
  title: "inBonaire – 服务条款",
  effectiveDate: "2025年1月1日",
  jurisdiction: "荷属加勒比海（博内尔岛），适用荷兰法律及国际法律",
  sections: [
    { number: "1", title: "简介", content: `欢迎使用 inBonaire——一个连接博内尔岛用户、企业和服务提供商的数字平台。

通过创建账户或使用我们的任何应用（inBonaire、inBonaire Teams 或 inBonaire Support），您即表示同意本服务条款。

本条款构成您与 inBonaire B.V.（"公司"）之间具有法律约束力的协议。如不同意，请停止使用我们的服务。` },
    { number: "2", title: "适用法律与管辖权", content: `本服务条款受以下法律约束：

• 荷兰民法典（Burgerlijk Wetboek）
• 国际数据保护法规，包括《通用数据保护条例》（GDPR）
• 适用于荷属加勒比海地区的地方法律，包括博内尔岛的商业和消费者保护法

因本条款引发的任何争议，将专属提交博内尔岛（荷属加勒比海）有管辖权的法院解决。` },
    { number: "3", title: "注册资格与账户注册", content: `• 用户必须年满16岁方可创建账户。
• 企业必须按照博内尔岛商会的要求依法注册。
• 注册时必须提供准确、完整、真实的信息。
• 您有责任保管好账户凭据的保密性。
• 公司保留拒绝、暂停或终止违反本条款的账户的权利。` },
    { number: "4", title: "平台使用规范", content: `用户同意以合法、负责任和尊重他人的方式使用 inBonaire。禁止以下行为：

• 从事欺诈性、非法或误导性活动
• 骚扰、虐待或诽谤他人
• 上传有害代码或尝试访问受限系统
• 冒充他人或企业
• 利用平台宣传或销售非法商品或服务

违反本条款可能导致账户立即暂停、法律追究及向当地当局报告。` },
    { number: "5", title: "企业账户与交易", content: `使用 inBonaire Teams 或 inBonaire Support 的企业同意：

• 支付适用的订阅费和交易费
• 维护准确的产品、价格和企业信息
• 遵守当地税务、消费者保护及数据法律
• 负责任地处理客户订单和数据

支付通过经批准的第三方支付处理商安全处理。inBonaire B.V. 不存储或访问完整的信用卡信息。` },
    { number: "6", title: "客户订单与付款", content: `• 所有用户订单均为客户与企业之间的直接交易。
• inBonaire 仅提供数字平台，不对用户与企业之间的配送、质量或争议承担责任。
• 退款和取消由各企业自行处理，除非法律另有要求。` },
    { number: "7", title: "内容所有权", content: `• 您保留上传的所有内容（菜单、照片、产品描述等）的所有权。
• 上传内容即表示您授予 inBonaire B.V. 非独家、免版税的许可，用于在应用及相关媒体中展示、推广和分发您的内容。
• 您确认您的内容不侵犯任何第三方权利。` },
    { number: "8", title: "隐私与数据保护", content: `inBonaire 致力于按照以下规定保护您的隐私：

• GDPR（欧盟法规 2016/679）
• 荷兰数据保护法（AVG）
• 荷属加勒比海岛屿数据保护指南

我们仅收集和处理提供服务所必要的数据，未经同意不会出售或共享个人数据。详情请参阅我们的隐私政策。` },
    { number: "9", title: "责任免责声明", content: `inBonaire 以"现状"和"按现有条件"提供服务，不保证不间断访问。在法律允许的最大范围内：

• inBonaire B.V. 不对任何间接、偶发或后果性损害承担责任
• 用户和企业对其数据和交易的准确性负责
• 公司不对企业与客户之间的争议承担责任` },
    { number: "10", title: "终止与暂停", content: `inBonaire 保留暂停或终止以下账户的权利：

• 违反本条款或适用法律
• 从事欺诈或有害活动
• 滥用平台或损害其声誉

用户可随时申请删除账户，所有数据删除申请将按照 GDPR 及当地数据法规处理。` },
    { number: "11", title: "条款修改", content: `inBonaire B.V. 可能不时更新本条款。变更时，将通过应用程序或电子邮件通知用户。更新后继续使用平台即表示您接受新条款。` },
    { number: "12", title: "联系信息", content: `如有法律咨询或需要支持，请联系我们：

inBonaire B.V.
Kralendijk, 博内尔岛 – 荷属加勒比海
电子邮件：support@inbonaire.com
网站：www.inbonaire.com` },
  ]
};

const PRIVACY_ZH: LegalDoc = {
  title: "inBonaire – 隐私政策",
  effectiveDate: "2025年1月1日",
  jurisdiction: "荷属加勒比海（博内尔岛），适用荷兰法律及国际法律",
  sections: [
    { number: "1", title: "简介", content: `本隐私政策说明 inBonaire B.V.（"我们"）在您使用我们的平台和服务时如何收集、使用、存储和保护您的个人数据。

我们致力于保护您的隐私，并遵守适用的数据保护法律，包括《通用数据保护条例》（GDPR）和荷兰数据保护法（AVG）。` },
    { number: "2", title: "我们收集的数据", content: `我们收集以下类型的个人数据：

• 账户信息：姓名、电子邮件地址、电话号码、用户ID、首选语言
• 企业信息（企业账户）：企业名称、类型、地址、注册详情
• 使用数据：应用交互、偏好设置、平台内搜索记录
• 设备数据：设备类型、操作系统、应用版本
• 位置数据：仅在您明确开启时收集
• 交易数据：订单记录、支付参考（不存储完整支付卡信息）` },
    { number: "3", title: "我们如何使用您的数据", content: `我们使用您的个人数据用于：

• 提供和改进我们的服务
• 处理交易和订单
• 就您的账户和订单与您沟通
• 个性化您的使用体验
• 确保平台安全并防止欺诈
• 履行法律义务
• 发送营销通讯（仅在获得您同意后）` },
    { number: "4", title: "数据共享", content: `我们可能与以下方共享您的数据：

• 平台上的企业合作伙伴（仅与履行订单相关的必要数据）
• 支付处理商，用于处理交易
• 云服务提供商，用于数据存储和处理
• 法律要求时向执法或监管机构披露

我们绝不向第三方出售您的个人数据。` },
    { number: "5", title: "数据存储与安全", content: `您的数据使用行业标准加密安全存储。我们使用符合欧盟数据保护标准的 Firebase 及其他云服务。

我们仅在提供服务所需的期限内或法律规定的期限内保留您的个人数据。` },
    { number: "6", title: "您的权利", content: `根据 GDPR 及适用的荷兰法律，您享有以下权利：

• 访问您的个人数据
• 更正不准确的数据
• 删除您的数据（"被遗忘权"）
• 限制或反对数据处理
• 数据可携带性（以结构化格式接收您的数据）
• 随时撤回同意

如需行使上述权利，请发送邮件至 support@inbonaire.com。` },
    { number: "7", title: "Cookie 与跟踪", content: `我们使用 Cookie 及类似技术用于：

• 维持您的会话和偏好设置
• 分析平台使用情况和性能
• 改善用户体验

您可以通过浏览器设置管理 Cookie 偏好。` },
    { number: "8", title: "儿童隐私", content: `我们的服务不面向16岁以下未成年人。我们不会故意收集16岁以下儿童的个人数据。如发现此类情况，我们将立即删除相关数据。` },
    { number: "9", title: "本政策的变更", content: `我们可能不时更新本隐私政策。重大变更时，我们将通过应用程序或电子邮件通知您。更新后继续使用平台即表示您接受更新后的政策。` },
    { number: "10", title: "联系信息", content: `如有隐私相关问题或需行使数据权利，请联系我们：

inBonaire B.V.
Kralendijk, 博内尔岛 – 荷属加勒比海
电子邮件：support@inbonaire.com
网站：www.inbonaire.com` },
  ]
};

const COOKIES_ZH: LegalDoc = {
  title: "inBonaire – Cookie 声明",
  effectiveDate: "2025年1月1日",
  jurisdiction: "荷属加勒比海（博内尔岛），适用荷兰法律及国际法律",
  sections: [
    { number: "1", title: "什么是 Cookie？", content: `Cookie 是当您访问网站或使用网络应用时存放在您设备上的小型文本文件。它们帮助平台记住您的身份、偏好设置以及您与服务的交互方式。

inBonaire 使用 Cookie 及类似技术（如本地存储）提供功能完善、安全且个性化的用户体验。` },
    { number: "2", title: "我们使用的 Cookie 类型", content: `我们使用以下类别的 Cookie：

• 必要/严格必要 Cookie：平台运行所需，包括保持您登录状态的会话 Cookie 和保护账户的安全令牌。拒绝这些 Cookie 将无法使用核心功能。

• 偏好 Cookie：记住您的设置，如首选语言、主题（浅色/深色）、位置和饮食过滤器。

• 分析 Cookie：帮助我们了解 inBonaire 的使用情况，数据经过汇总，不会识别您的个人身份。

• 第三方 Cookie：
  - Firebase / Google：用户认证及实时数据同步
  - Google Maps：地图视图及基于位置的发现
  - CXPay / Cybersource：安全支付令牌化
  - Sentoo：本地银行支付处理` },
    { number: "3", title: "Cookie 保存多久？", content: `• 会话 Cookie：关闭浏览器或应用时删除
• 偏好 Cookie：最长12个月
• 分析 Cookie：最长12个月
• 认证令牌：选择"保持登录"时最长30天，否则仅限会话期间` },
    { number: "4", title: "您的选择", content: `您有以下选项来控制 Cookie：

• 浏览器设置：所有现代浏览器均允许您查看、屏蔽或删除 Cookie。请注意，屏蔽必要 Cookie 将导致无法登录。

• 应用内同意：首次使用 inBonaire 时，Cookie 通知横幅将为您提供接受或拒绝非必要 Cookie 的选项。

• 第三方退出：您可通过 https://tools.google.com/dlpage/gaoptout 退出 Google Analytics。` },
    { number: "5", title: "Firebase 与 Google 服务", content: `inBonaire 使用 Firebase（Google 平台）用于：
• 用户认证（包括 Google 登录）
• 设备间实时数据库同步
• 图片和媒体的云端存储

Firebase 服务受 Google 隐私政策和服务条款约束。Google 可能在欧洲经济区以外处理数据；已采取适当的保障措施（标准合同条款）。` },
    { number: "6", title: "支付处理商", content: `当您付款时，我们的支付处理商（CXPay / Cybersource 和 Sentoo）使用 Cookie 和安全令牌来：
• 对您的卡片信息进行令牌化（我们从不存储您的完整卡号）
• 检测并防止欺诈性交易
• 在结账流程中保持会话连续性

支付数据按照 PCI-DSS 标准处理。` },
    { number: "7", title: "法律依据", content: `根据 GDPR 和荷兰《电信法》（Telecommunicatiewet），我们使用 Cookie 的法律依据如下：

• 合法利益与合同履行：用于必要/严格必要 Cookie
• 同意：用于偏好、分析和第三方 Cookie——通过我们的 Cookie 同意横幅获取

您可随时通过清除浏览器中的 Cookie 或在下次访问时通过横幅拒绝来撤回同意。` },
    { number: "8", title: "本声明的更新", content: `随着我们技术或法律义务的变化，我们可能会更新本 Cookie 声明。我们将通过应用内通知或更新的同意横幅告知您重大变更。` },
    { number: "9", title: "联系我们", content: `如您对我们使用 Cookie 有疑问或希望行使数据权利，请联系：

inBonaire B.V.
Kralendijk, 博内尔岛 – 荷属加勒比海
电子邮件：support@inbonaire.com
网站：www.inbonaire.com` },
  ]
};

// ─── LOCALE LOOKUP ────────────────────────────────────────────────────────────

const TERMS_BY_LOCALE: Record<string, LegalDoc> = {
  en: TERMS_AND_CONDITIONS,
  nl: TERMS_NL,
  es: TERMS_ES,
  pap: TERMS_PAP,
  zh: TERMS_ZH,
};

const PRIVACY_BY_LOCALE: Record<string, LegalDoc> = {
  en: PRIVACY_POLICY,
  nl: PRIVACY_NL,
  es: PRIVACY_ES,
  pap: PRIVACY_PAP,
  zh: PRIVACY_ZH,
};

const COOKIES_BY_LOCALE: Record<string, LegalDoc> = {
  en: COOKIE_NOTICE,
  nl: COOKIES_NL,
  es: COOKIES_ES,
  pap: COOKIES_PAP,
  zh: COOKIES_ZH,
};

export function getTermsForLocale(locale: string): LegalDoc {
  return TERMS_BY_LOCALE[locale] ?? TERMS_AND_CONDITIONS;
}

export function getPrivacyForLocale(locale: string): LegalDoc {
  return PRIVACY_BY_LOCALE[locale] ?? PRIVACY_POLICY;
}

export function getCookiesForLocale(locale: string): LegalDoc {
  return COOKIES_BY_LOCALE[locale] ?? COOKIE_NOTICE;
}

export const getFullTermsText = (): string => {
  return `${TERMS_AND_CONDITIONS.title}

Effective Date: ${TERMS_AND_CONDITIONS.effectiveDate}
Jurisdiction: ${TERMS_AND_CONDITIONS.jurisdiction}

${TERMS_AND_CONDITIONS.sections.map(section =>
  `${section.number}. ${section.title}\n\n${section.content}`
).join('\n\n')}`;
};
