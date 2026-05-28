import { Link } from "wouter";
import { useLanguage } from "@/hooks/use-language";
import { getTermsForLocale } from "@/lib/terms-and-conditions";
import { useDocumentMeta } from "@/hooks/use-document-meta";

export default function TermsPage() {
  useDocumentMeta({
    title: 'Terms & Conditions',
    description: 'Read the inBonaire Terms and Conditions. Understand your rights and obligations when using our local marketplace platform in Bonaire.',
    ogUrl: 'https://inbonaire.com/terms',
    canonicalUrl: 'https://inbonaire.com/terms',
  });
  const { language, t } = useLanguage();
  const doc = getTermsForLocale(language);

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
            <Link href="/privacy" style={{ color: "#C9943A", fontWeight: 600 }}>
              {t('legal.privacyPolicy', 'Privacy Policy')}
            </Link>
            <Link href="/cookies" style={{ color: "#C9943A", fontWeight: 600 }}>
              {t('legal.cookieNotice', 'Cookie Notice')} →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
