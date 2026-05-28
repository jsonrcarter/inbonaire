import { Link } from "wouter";
import { useLanguage } from "@/hooks/use-language";
import { getCookiesForLocale } from "@/lib/terms-and-conditions";
import { CookiePreferencesButton } from "@/components/cookie-consent-banner";
import { useDocumentMeta } from "@/hooks/use-document-meta";

export default function CookiesPage() {
  const { language, t } = useLanguage();
  const doc = getCookiesForLocale(language);

  useDocumentMeta({
    title: 'Cookie Policy',
    description: 'Learn how inBonaire uses cookies and tracking technologies. Manage your cookie preferences for analytics, marketing, and essential functionality.',
    ogUrl: 'https://inbonaire.com/cookies',
    canonicalUrl: 'https://inbonaire.com/cookies',
  });

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-5 py-10 pb-24">

        <div className="mb-8">
          <Link href="/" style={{ color: "#C9943A", fontSize: 14, fontWeight: 600, textDecoration: "none" }}>
            ← {t('common.back', 'Back')} to inBonaire
          </Link>
        </div>

        <div className="mb-8">
          <p className="text-xs font-bold tracking-widest uppercase opacity-50 mb-2">{t('legal.footerTitle', 'Legal')}</p>
          <h1 className="text-3xl font-extrabold mb-2">{doc.title}</h1>
          <p className="text-sm text-muted-foreground">
            {doc.effectiveDate}
            {" · "}
            {doc.jurisdiction}
          </p>
        </div>

        <div className="space-y-8">
          {doc.sections.map((section) => (
            <section key={section.number}>
              <h2 className="text-lg font-bold mb-3">
                <span className="text-[#C9943A] mr-2">{section.number}.</span>
                {section.title}
              </h2>
              <div className="text-sm leading-relaxed text-muted-foreground whitespace-pre-line">
                {section.content}
              </div>
            </section>
          ))}
        </div>

        <div className="mt-12 pt-8 border-t border-border flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between text-sm text-muted-foreground">
          <span>© {new Date().getFullYear()} inBonaire B.V. — Bonaire, Caribbean Netherlands</span>
          <div className="flex gap-4 flex-wrap">
            <Link href="/terms" style={{ color: "#C9943A", fontWeight: 600 }}>
              {t('legal.termsOfService', 'Terms & Conditions')}
            </Link>
            <Link href="/privacy" style={{ color: "#C9943A", fontWeight: 600 }}>
              {t('legal.privacyPolicy', 'Privacy Policy')}
            </Link>
            <CookiePreferencesButton style={{ color: "#C9943A", fontWeight: 600, background: "none", border: "none", cursor: "pointer", fontSize: "inherit", padding: 0 }}>
              {t('cookies.managePreferences', 'Manage Cookie Preferences')}
            </CookiePreferencesButton>
          </div>
        </div>
      </div>
    </div>
  );
}
