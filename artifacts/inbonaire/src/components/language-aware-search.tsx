import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Search, Languages, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface SearchResult {
  id: number | string;
  name: string;
  translatedName?: string;
  matchedLanguage?: string;
  type: "business" | "product" | "menu_item" | "category";
  businessId?: number;
  businessName?: string;
  image?: string;
  price?: number;
}

interface LanguageAwareSearchProps {
  onSearch: (query: string) => Promise<SearchResult[]>;
  onSelect: (result: SearchResult) => void;
  placeholder?: string;
  languages?: string[];
  showLanguageIndicator?: boolean;
  className?: string;
}

const SUPPORTED_LANGUAGES = [
  { code: "en", name: "English", flag: "🇺🇸" },
  { code: "es", name: "Spanish", flag: "🇪🇸" },
  { code: "nl", name: "Dutch", flag: "🇳🇱" },
  { code: "pap", name: "Papiamento", flag: "🇧🇶" },
];

export function LanguageAwareSearch({
  onSearch,
  onSelect,
  placeholder = "Search in any language...",
  languages = ["en", "es", "nl", "pap"],
  showLanguageIndicator = true,
  className,
}: LanguageAwareSearchProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [detectedLanguage, setDetectedLanguage] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    if (!query.trim()) {
      setResults([]);
      setDetectedLanguage(null);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      setIsLoading(true);
      try {
        const searchResults = await onSearch(query);
        setResults(searchResults);
        
        const languagesFound = Array.from(new Set(searchResults.map(r => r.matchedLanguage).filter((l): l is string => Boolean(l))));
        if (languagesFound.length === 1) {
          setDetectedLanguage(languagesFound[0] as string);
        } else {
          setDetectedLanguage(null);
        }
      } catch (error) {
        console.error("Search failed:", error);
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [query, onSearch]);

  const handleSelect = (result: SearchResult) => {
    onSelect(result);
    setOpen(false);
    setQuery("");
    setResults([]);
  };

  const getLanguageInfo = (code: string) => {
    return SUPPORTED_LANGUAGES.find(l => l.code === code);
  };

  const groupedResults = results.reduce((acc, result) => {
    const type = result.type;
    if (!acc[type]) {
      acc[type] = [];
    }
    acc[type].push(result);
    return acc;
  }, {} as Record<string, SearchResult[]>);

  const typeLabels: Record<string, string> = {
    business: "Businesses",
    product: "Products",
    menu_item: "Menu Items",
    category: "Categories",
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <div className={cn("relative", className)}>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder={placeholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setOpen(true)}
            className="pl-9 pr-20"
          />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {isLoading && (
              <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
            )}
            {showLanguageIndicator && detectedLanguage && (
              <Badge variant="secondary" className="text-xs h-6">
                {getLanguageInfo(detectedLanguage)?.flag} {getLanguageInfo(detectedLanguage)?.code.toUpperCase()}
              </Badge>
            )}
            {query && (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={(e) => {
                  e.stopPropagation();
                  setQuery("");
                  setResults([]);
                }}
              >
                <X className="w-3 h-3" />
              </Button>
            )}
          </div>
        </div>
      </PopoverTrigger>
      <PopoverContent className="w-[400px] p-0" align="start">
        <Command>
          <CommandList>
            {!query.trim() ? (
              <div className="p-4 text-center">
                <Languages className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">
                  Search in any language
                </p>
                <div className="flex items-center justify-center gap-2 mt-2">
                  {SUPPORTED_LANGUAGES.filter(l => languages.includes(l.code)).map(lang => (
                    <Badge key={lang.code} variant="outline" className="text-xs">
                      {lang.flag} {lang.name}
                    </Badge>
                  ))}
                </div>
              </div>
            ) : isLoading ? (
              <div className="p-4 text-center">
                <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary" />
                <p className="text-sm text-muted-foreground mt-2">
                  Searching across languages...
                </p>
              </div>
            ) : results.length === 0 ? (
              <CommandEmpty>
                No results found for "{query}"
              </CommandEmpty>
            ) : (
              Object.entries(groupedResults).map(([type, items]) => (
                <CommandGroup key={type} heading={typeLabels[type] || type}>
                  {items.map((result) => (
                    <CommandItem
                      key={`${result.type}-${result.id}`}
                      onSelect={() => handleSelect(result)}
                      className="flex items-center gap-3 p-2"
                    >
                      {result.image ? (
                        <img
                          src={result.image}
                          alt=""
                          className="w-10 h-10 rounded object-cover"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded bg-muted flex items-center justify-center">
                          <Search className="w-4 h-4 text-muted-foreground" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium truncate">
                            {result.name}
                          </span>
                          {result.matchedLanguage && result.matchedLanguage !== "en" && (
                            <Badge variant="outline" className="text-xs shrink-0">
                              {getLanguageInfo(result.matchedLanguage)?.flag}
                            </Badge>
                          )}
                        </div>
                        {result.translatedName && result.translatedName !== result.name && (
                          <p className="text-xs text-muted-foreground truncate">
                            {result.translatedName}
                          </p>
                        )}
                        {result.businessName && (
                          <p className="text-xs text-muted-foreground">
                            at {result.businessName}
                          </p>
                        )}
                      </div>
                      {result.price !== undefined && (
                        <span className="text-sm font-medium text-green-600">
                          ${result.price.toFixed(2)}
                        </span>
                      )}
                    </CommandItem>
                  ))}
                </CommandGroup>
              ))
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export function simpleMultiLanguageSearch(
  items: Array<{
    id: number | string;
    names: Record<string, string>;
    type: string;
    [key: string]: unknown;
  }>,
  query: string
): SearchResult[] {
  const normalizedQuery = query.toLowerCase().trim();
  const results: SearchResult[] = [];

  for (const item of items) {
    for (const [lang, name] of Object.entries(item.names)) {
      if (name.toLowerCase().includes(normalizedQuery)) {
        results.push({
          id: item.id,
          name: name,
          translatedName: item.names.en !== name ? item.names.en : undefined,
          matchedLanguage: lang,
          type: item.type as SearchResult["type"],
          businessId: item.businessId as number | undefined,
          businessName: item.businessName as string | undefined,
          image: item.image as string | undefined,
          price: item.price as number | undefined,
        });
        break;
      }
    }
  }

  return results;
}
