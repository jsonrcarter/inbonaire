import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useLocation } from "wouter";
import { AppHeader } from "@/components/app-header";
import { LegalFooterLinks } from "@/components/legal-footer-links";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { useJsonLd } from "@/hooks/use-json-ld";
import { MapPin, Star, ChevronRight, ExternalLink, ArrowRight } from "lucide-react";

export interface SeoPageConfig {
  title: string;
  metaDescription: string;
  h1: string;
  intro: string;
  canonicalUrl: string;
  businessType?: 'RESTAURANT' | 'SHOP' | 'SERVICE' | null;
  keywordFilter?: string;
  showEvents?: boolean;
  ctaHref: string;
  ctaLabel: string;
  keywords: string[];
  relatedLinks: Array<{ href: string; label: string }>;
  faqs: Array<{ q: string; a: string }>;
  schemaType?: string;
}

export default function BonaireSeoPage({ config }: { config: SeoPageConfig }) {
  const [, navigate] = useLocation();

  useDocumentMeta({
    title: config.title,
    description: config.metaDescription,
    ogUrl: config.canonicalUrl,
    canonicalUrl: config.canonicalUrl,
    ogType: 'website',
  });

  const { data: businesses = [] } = useQuery<any[]>({
    queryKey: ['/api/businesses', config.businessType ?? 'ALL'],
    queryFn: async () => {
      const url = config.businessType
        ? `/api/businesses?type=${config.businessType}`
        : `/api/businesses`;
      const res = await fetch(url);
      if (!res.ok) return [];
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
    enabled: !config.showEvents,
  });

  const { data: apiEvents = [] } = useQuery<any[]>({
    queryKey: ['/api/events'],
    queryFn: async () => {
      const res = await fetch('/api/events');
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!config.showEvents,
    staleTime: 5 * 60 * 1000,
  });

  const filteredBusinesses = useMemo(() => {
    if (!config.keywordFilter) return businesses;
    const kw = config.keywordFilter.toLowerCase();
    return businesses.filter((b: any) =>
      (b.name ?? '').toLowerCase().includes(kw) ||
      (b.description ?? '').toLowerCase().includes(kw) ||
      (b.categories ?? []).some((c: string) => c.toLowerCase().includes(kw)) ||
      (b.tags ?? []).some((t: string) => t.toLowerCase().includes(kw)),
    );
  }, [businesses, config.keywordFilter]);

  const upcomingEvents = useMemo(() => {
    const now = new Date();
    return (apiEvents as any[])
      .filter((e: any) => {
        const d = e.startDate ? new Date(e.startDate) : e.date ? new Date(e.date) : null;
        return d && d >= now;
      })
      .slice(0, 24);
  }, [apiEvents]);

  const jsonLd = useMemo(() => {
    if (config.showEvents) {
      if (upcomingEvents.length === 0) return null;
      return {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: config.h1,
        url: config.canonicalUrl,
        itemListElement: upcomingEvents.slice(0, 20).map((e: any, i: number) => ({
          '@type': 'ListItem',
          position: i + 1,
          item: {
            '@type': 'Event',
            '@id': `https://inbonaire.com/events?highlight=${e.id}`,
            name: e.title,
            startDate: e.startDate
              ? new Date(e.startDate).toISOString()
              : e.date ? new Date(e.date).toISOString() : undefined,
            url: `https://inbonaire.com/events?highlight=${e.id}`,
            location: {
              '@type': 'Place',
              name: e.location ?? 'Bonaire',
              address: {
                '@type': 'PostalAddress',
                addressLocality: 'Bonaire',
                addressCountry: 'BQ',
              },
            },
          },
        })),
      };
    }

    if (filteredBusinesses.length === 0) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: config.h1,
      url: config.canonicalUrl,
      itemListElement: (filteredBusinesses as any[]).slice(0, 20).map((b: any, i: number) => ({
        '@type': 'ListItem',
        position: i + 1,
        item: {
          '@type': config.schemaType ?? 'LocalBusiness',
          '@id': `https://inbonaire.com/business/${b.id}`,
          name: b.name,
          url: `https://inbonaire.com/business/${b.id}`,
          ...(b.address
            ? {
                address: {
                  '@type': 'PostalAddress',
                  streetAddress: b.address,
                  addressLocality: 'Bonaire',
                  addressCountry: 'BQ',
                },
              }
            : {}),
          ...(b.logoUrl || b.imageUrl ? { image: b.logoUrl || b.imageUrl } : {}),
          ...(typeof b.avgRating === 'number' &&
          b.avgRating > 0 &&
          (b.reviewCount || b.ratingCount) > 0
            ? {
                aggregateRating: {
                  '@type': 'AggregateRating',
                  ratingValue: Math.round(b.avgRating * 10) / 10,
                  reviewCount: b.reviewCount || b.ratingCount,
                  bestRating: 5,
                },
              }
            : {}),
        },
      })),
    };
  }, [filteredBusinesses, upcomingEvents, config.showEvents, config.h1, config.canonicalUrl, config.schemaType]);

  useJsonLd(jsonLd);

  const displayItems: any[] = config.showEvents ? upcomingEvents : filteredBusinesses;

  return (
    <div className="min-h-screen bg-background text-foreground pb-nav-safe">
      <AppHeader />

      <main className="max-w-4xl mx-auto px-4 py-8">
        <section className="mb-8 text-center">
          <h1 className="text-3xl font-bold mb-3 leading-tight">{config.h1}</h1>
          <p className="text-muted-foreground text-base mb-5 max-w-2xl mx-auto leading-relaxed">
            {config.intro}
          </p>
          <Button
            onClick={() => navigate(config.ctaHref)}
            className="rounded-full px-6 font-semibold"
          >
            {config.ctaLabel}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </section>

        <div className="flex flex-wrap gap-2 mb-8 justify-center">
          {config.keywords.map((kw) => (
            <Badge key={kw} variant="secondary" className="text-xs px-3 py-1">
              {kw}
            </Badge>
          ))}
        </div>

        {displayItems.length > 0 && (
          <section className="mb-10">
            <h2 className="text-xl font-bold mb-4">
              {config.showEvents ? 'Upcoming Events' : 'Local Businesses'}
              <span className="text-sm font-normal text-muted-foreground ml-2">
                ({displayItems.length} found)
              </span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {displayItems.slice(0, 20).map((item: any) => {
                if (config.showEvents) {
                  return (
                    <Card
                      key={item.id}
                      className="p-4 cursor-pointer hover:shadow-md transition-shadow"
                      onClick={() => navigate(`/events?highlight=${item.id}`)}
                    >
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-full h-32 object-cover rounded-md mb-3"
                          loading="lazy"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).parentElement!.querySelector('img')?.remove();
                          }}
                        />
                      )}
                      <h3 className="font-semibold text-sm mb-1">{item.title}</h3>
                      {item.location && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate">{item.location}</span>
                        </div>
                      )}
                      {item.description && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                          {item.description}
                        </p>
                      )}
                    </Card>
                  );
                }

                return (
                  <Card
                    key={item.id}
                    className="p-4 cursor-pointer hover:shadow-md transition-shadow flex items-start gap-3"
                    onClick={() => navigate(`/business/${item.id}`)}
                  >
                    {(item.logoUrl || item.imageUrl) ? (
                      <img
                        src={item.logoUrl || item.imageUrl}
                        alt={item.name}
                        className="w-14 h-14 rounded-lg object-cover flex-shrink-0"
                        loading="lazy"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-lg bg-muted flex-shrink-0 flex items-center justify-center">
                        <span className="text-lg font-bold text-muted-foreground">
                          {(item.name ?? '?')[0]}
                        </span>
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-sm mb-1 truncate">{item.name}</h3>
                      {item.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2 mb-1">
                          {item.description}
                        </p>
                      )}
                      <div className="flex items-center gap-2 flex-wrap">
                        {item.address && (
                          <span className="flex items-center gap-0.5 text-xs text-muted-foreground">
                            <MapPin className="h-3 w-3 flex-shrink-0" />
                            <span className="truncate max-w-[120px]">
                              {(item.address as string).split(',')[0]}
                            </span>
                          </span>
                        )}
                        {typeof item.avgRating === 'number' && item.avgRating > 0 && (
                          <span className="flex items-center gap-0.5 text-xs text-amber-500 font-medium">
                            <Star className="h-3 w-3 fill-amber-500" />
                            {item.avgRating.toFixed(1)}
                          </span>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-1" />
                  </Card>
                );
              })}
            </div>

            {displayItems.length > 20 && (
              <div className="mt-6 text-center">
                <Button variant="outline" onClick={() => navigate(config.ctaHref)}>
                  See all {displayItems.length} results
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            )}
          </section>
        )}

        {config.relatedLinks.length > 0 && (
          <section className="mb-10">
            <h2 className="text-lg font-semibold mb-3">Explore More in Bonaire</h2>
            <div className="flex flex-wrap gap-2">
              {config.relatedLinks.map((link) => (
                <Button
                  key={link.href}
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  onClick={() => navigate(link.href)}
                >
                  {link.label}
                  <ExternalLink className="ml-1.5 h-3 w-3" />
                </Button>
              ))}
            </div>
          </section>
        )}

        {config.faqs.length > 0 && (
          <section className="mb-10">
            <h2 className="text-xl font-bold mb-4">Frequently Asked Questions</h2>
            <div className="space-y-4">
              {config.faqs.map((faq, i) => (
                <div key={i} className="border rounded-lg p-4">
                  <h3 className="font-semibold text-sm mb-2">{faq.q}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{faq.a}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <LegalFooterLinks />
    </div>
  );
}
