import { Link } from "wouter";
import { TERMS_AND_CONDITIONS } from "@/lib/terms-and-conditions";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-3xl mx-auto px-5 py-10 pb-24">

        <div className="mb-8">
          <Link href="/" style={{ color: "#C9943A", fontSize: 14, fontWeight: 600, textDecoration: "none" }}>
            ← Back to inBonaire
          </Link>
        </div>

        <div className="mb-8">
          <p className="text-xs font-bold tracking-widest uppercase opacity-50 mb-2">Legal</p>
          <h1 className="text-3xl font-extrabold mb-2">{TERMS_AND_CONDITIONS.title}</h1>
          <p className="text-sm text-muted-foreground">
            Effective Date: {TERMS_AND_CONDITIONS.effectiveDate}
            {" · "}
            Jurisdiction: {TERMS_AND_CONDITIONS.jurisdiction}
          </p>
        </div>

        <div className="space-y-8">
          {TERMS_AND_CONDITIONS.sections.map((section) => (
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
          <Link href="/privacy" style={{ color: "#C9943A", fontWeight: 600 }}>
            Privacy Policy →
          </Link>
        </div>
      </div>
    </div>
  );
}
