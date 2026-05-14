import { Link } from "wouter";
import { useLanguage } from "@/hooks/use-language";

export function LegalFooterLinks() {
  const { t } = useLanguage();

  return (
    <div className="flex justify-center items-center gap-3 py-1 select-none">
      <Link
        href="/terms"
        className="text-[10px] text-muted-foreground/50 hover:text-muted-foreground transition-colors pointer-events-auto"
      >
        {t('legal.termsOfService', 'Terms')}
      </Link>
      <span className="text-[10px] text-muted-foreground/30">·</span>
      <Link
        href="/privacy"
        className="text-[10px] text-muted-foreground/50 hover:text-muted-foreground transition-colors pointer-events-auto"
      >
        {t('legal.privacyPolicy', 'Privacy')}
      </Link>
      <span className="text-[10px] text-muted-foreground/30">·</span>
      <Link
        href="/cookies"
        className="text-[10px] text-muted-foreground/50 hover:text-muted-foreground transition-colors pointer-events-auto"
      >
        {t('legal.cookieNotice', 'Cookies')}
      </Link>
    </div>
  );
}
