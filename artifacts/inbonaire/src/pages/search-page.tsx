import { useState, useEffect, useRef, useCallback } from "react";
import { CountdownTimer } from "@/components/countdown-timer";
import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BusinessCard } from "@/components/business-card";
import { Search, Loader2, Calendar, MapPin, Store, Briefcase, Utensils, Tag, ShoppingBag, Car, Compass, Users } from "lucide-react";
import { useLocation } from "wouter";
import { useLanguage } from "@/hooks/use-language";
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { getEventCategoryLabel } from "@shared/constants";
import { useAuth } from "@/hooks/use-auth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export default function SearchPage() {
  const [, navigate] = useLocation();
  const { t } = useLanguage();
  const { user: currentUser } = useAuth();

  useDocumentMeta({
    title: 'Search — Businesses, Food & Events in Bonaire',
    description: 'Search across all local businesses, restaurants, shops, services, and events in Bonaire. Find exactly what you need on the island.',
    ogUrl: 'https://inbonaire.com/search',
    canonicalUrl: 'https://inbonaire.com/search',
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const timerId = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 300);
    return () => clearTimeout(timerId);
  }, [searchQuery]);

  const { data: allBusinesses = [], isLoading: businessesLoading } = useQuery<any[]>({
    queryKey: ["/api/businesses"],
  });

  const { data: allEvents = [], isLoading: eventsLoading } = useQuery<any[]>({
    queryKey: ["/api/events"],
  });

  const { data: allMenuItems = [], isLoading: menuItemsLoading } = useQuery<any[]>({
    queryKey: ["/api/menu-items/search", debouncedQuery],
    queryFn: async () => {
      if (!debouncedQuery || debouncedQuery.length < 2) return [];
      const res = await fetch(`/api/menu-items/search?q=${encodeURIComponent(debouncedQuery)}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: debouncedQuery.length >= 2,
  });

  const { data: allProducts = [], isLoading: productsLoading } = useQuery<any[]>({
    queryKey: ["/api/products/search", debouncedQuery],
    queryFn: async () => {
      if (!debouncedQuery || debouncedQuery.length < 2) return [];
      const res = await fetch(`/api/products/search?q=${encodeURIComponent(debouncedQuery)}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: debouncedQuery.length >= 2,
  });

  const { data: allRentals = [], isLoading: rentalsLoading } = useQuery<any[]>({
    queryKey: ["/api/rental-listings"],
  });

  const { data: allTours = [], isLoading: toursLoading } = useQuery<any[]>({
    queryKey: ["/api/tour-listings"],
  });

  const { data: peopleResults = [], isLoading: peopleLoading } = useQuery<any[]>({
    queryKey: ["/api/users/search", debouncedQuery],
    queryFn: async () => {
      if (!debouncedQuery || debouncedQuery.length < 1) return [];
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(debouncedQuery)}`, {
        credentials: "include",
      });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!currentUser && debouncedQuery.length >= 1,
  });

  const matchesQuery = useCallback((text: string | undefined | null) => {
    if (!debouncedQuery || !text) return !debouncedQuery;
    return text.toLowerCase().includes(debouncedQuery.toLowerCase());
  }, [debouncedQuery]);

  const filterBusinesses = useCallback((businesses: any[], type?: string) => {
    const typed = type ? businesses.filter(b => b.businessType === type) : businesses;
    if (!debouncedQuery) return typed;
    return typed.filter(b =>
      matchesQuery(b.name) ||
      matchesQuery(b.description) ||
      (b.categories && b.categories.some((c: string) => matchesQuery(c)))
    );
  }, [debouncedQuery, matchesQuery]);

  const filterEvents = useCallback((events: any[]) => {
    if (!debouncedQuery) return events;
    return events.filter(e =>
      matchesQuery(e.title) ||
      matchesQuery(e.description) ||
      matchesQuery(e.location) ||
      matchesQuery(e.category) ||
      matchesQuery(e.organizer)
    );
  }, [debouncedQuery, matchesQuery]);

  const filterMenuItems = useCallback((items: any[]) => {
    if (!debouncedQuery) return items;
    return items.filter(item =>
      matchesQuery(item.name) ||
      matchesQuery(item.description) ||
      matchesQuery(item.category)
    );
  }, [debouncedQuery, matchesQuery]);

  const filterRentals = useCallback((rentals: any[]) => {
    if (!debouncedQuery) return rentals;
    return rentals.filter(r =>
      matchesQuery(r.name) ||
      matchesQuery(r.description) ||
      matchesQuery(r.category) ||
      matchesQuery(r.location)
    );
  }, [debouncedQuery, matchesQuery]);

  const filterTours = useCallback((tours: any[]) => {
    if (!debouncedQuery) return tours;
    return tours.filter(t =>
      matchesQuery(t.title) ||
      matchesQuery(t.description) ||
      matchesQuery(t.location)
    );
  }, [debouncedQuery, matchesQuery]);

  const filteredRestaurants = filterBusinesses(allBusinesses, "RESTAURANT");
  const filteredShops = filterBusinesses(allBusinesses, "SHOP");
  const filteredServices = filterBusinesses(allBusinesses, "SERVICE");
  const filteredEvents = filterEvents(allEvents);
  const filteredMenuItems = filterMenuItems(allMenuItems);
  const filteredProducts = allProducts;
  const filteredRentals = filterRentals(allRentals);
  const filteredTours = filterTours(allTours);
  const filteredPeople = peopleResults;

  const allResultsCount = filteredRestaurants.length + filteredShops.length + filteredServices.length + filteredEvents.length + filteredMenuItems.length + filteredProducts.length + filteredRentals.length + filteredTours.length + filteredPeople.length;
  const isLoading = businessesLoading || eventsLoading || menuItemsLoading || productsLoading || rentalsLoading || toursLoading || peopleLoading;

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    } catch {
      return dateStr;
    }
  };

  const renderEmptyState = (label: string) => (
    <div className="text-center py-12">
      <Search className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
      <h3 className="text-lg font-medium mb-2 text-foreground">{t('search.noResultsFound')}</h3>
      <p className="text-muted-foreground mb-6">{t('search.adjustSearchTerms') || "Try adjusting your search terms"}</p>
      <Button variant="outline" onClick={() => setSearchQuery("")}>
        {t('search.clearSearch') || "Clear search"}
      </Button>
    </div>
  );

  const renderLoading = () => (
    <div className="flex justify-center py-12">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );

  const renderBusinessGrid = (businesses: any[]) => (
    <div className="grid grid-cols-2 gap-4">
      {businesses.map((business: any) => (
        <BusinessCard key={business.id} business={business} />
      ))}
    </div>
  );

  const renderMenuItemCard = (item: any) => (
    <Card
      key={item.id}
      className="cursor-pointer transition-all duration-200 hover:shadow-lg border border-border bg-card text-card-foreground hover:bg-accent/50"
      onClick={() => navigate(`/food?restaurantId=${item.businessId}&menuItemId=${item.id}`)}
    >
      {item.imageUrl && (
        <div className="relative">
          <img
            src={item.imageUrl}
            alt={item.name}
            loading="lazy"
            decoding="async"
            className="w-full h-32 object-cover rounded-t-lg"
          />
        </div>
      )}
      <CardContent className="p-3">
        <h3 className="font-semibold text-sm line-clamp-1">{item.name}</h3>
        <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{item.description}</p>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-sm font-bold text-primary">
            {item.price ? `$${item.price}` : ""}
          </span>
          {item.category && (
            <Badge variant="outline" className="text-[10px] px-1 h-4">
              {item.category}
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );

  const renderMenuItemsGrid = (items: any[]) => (
    <div className="grid grid-cols-2 gap-4">
      {items.map(renderMenuItemCard)}
    </div>
  );

  const renderProductCard = (item: any) => (
    <Card
      key={`product-${item.id}`}
      className="cursor-pointer transition-all duration-200 hover:shadow-lg border border-border bg-card text-card-foreground hover:bg-accent/50"
      onClick={() => navigate(item.businessId ? `/business/${item.businessId}` : `/shopping`)}
    >
      {item.imageUrl && (
        <div className="relative">
          <img
            src={item.imageUrl}
            alt={item.name}
            loading="lazy"
            decoding="async"
            className="w-full h-32 object-cover rounded-t-lg"
          />
        </div>
      )}
      <CardContent className="p-3">
        <h3 className="font-semibold text-sm line-clamp-1">{item.name}</h3>
        <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{item.description}</p>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-sm font-bold text-primary">
            {item.price ? `$${item.price}` : ""}
          </span>
          {item.category && (
            <Badge variant="outline" className="text-[10px] px-1 h-4">
              {item.category}
            </Badge>
          )}
        </div>
        {item.businessName && (
          <p className="text-[10px] text-muted-foreground mt-1 line-clamp-1">{item.businessName}</p>
        )}
      </CardContent>
    </Card>
  );

  const renderProductsGrid = (items: any[]) => (
    <div className="grid grid-cols-2 gap-4">
      {items.map(renderProductCard)}
    </div>
  );

  const renderRentalCard = (item: any) => (
    <Card
      key={`rental-${item.id}`}
      className="cursor-pointer transition-all duration-200 hover:shadow-lg border border-border bg-card text-card-foreground hover:bg-accent/50"
      onClick={() => navigate(item.businessId ? `/business/${item.businessId}` : `/services`)}
    >
      {item.photos?.[0] && (
        <div className="relative">
          <img
            src={item.photos[0]}
            alt={item.name}
            loading="lazy"
            decoding="async"
            className="w-full h-32 object-cover rounded-t-lg"
          />
        </div>
      )}
      <CardContent className="p-3">
        <h3 className="font-semibold text-sm line-clamp-1">{item.name}</h3>
        <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{item.description}</p>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-sm font-bold text-primary">
            ${item.dailyRate}/day
          </span>
          {item.category && (
            <Badge variant="outline" className="text-[10px] px-1 h-4">
              {item.category}
            </Badge>
          )}
        </div>
        {item.location && (
          <div className="flex items-center gap-1 mt-1">
            <MapPin className="h-3 w-3 text-muted-foreground" />
            <span className="text-[10px] text-muted-foreground line-clamp-1">{item.location}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );

  const renderRentalsGrid = (items: any[]) => (
    <div className="grid grid-cols-2 gap-4">
      {items.map(renderRentalCard)}
    </div>
  );

  const renderTourCard = (item: any) => (
    <Card
      key={`tour-${item.id}`}
      className="cursor-pointer transition-all duration-200 hover:shadow-lg border border-border bg-card text-card-foreground hover:bg-accent/50"
      onClick={() => navigate(item.businessId ? `/business/${item.businessId}` : `/events?tab=tours`)}
    >
      {item.thumbnail && (
        <div className="relative">
          <img
            src={item.thumbnail}
            alt={item.title}
            loading="lazy"
            decoding="async"
            className="w-full h-32 object-cover rounded-t-lg"
          />
        </div>
      )}
      <CardContent className="p-3">
        <h3 className="font-semibold text-sm line-clamp-1">{item.title}</h3>
        <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{item.description}</p>
        {item.location && (
          <div className="flex items-center gap-1 mt-2">
            <MapPin className="h-3 w-3 text-muted-foreground" />
            <span className="text-[10px] text-muted-foreground line-clamp-1">{item.location}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );

  const renderToursGrid = (items: any[]) => (
    <div className="grid grid-cols-2 gap-4">
      {items.map(renderTourCard)}
    </div>
  );

  const renderEventCard = (event: any) => (
    <Card
      key={event.id}
      className="cursor-pointer transition-all duration-200 hover:shadow-lg border border-border bg-card text-card-foreground hover:bg-accent/50"
      onClick={() => navigate(`/events?highlight=${event.id}`)}
    >
      {event.imageUrl && (
        <div className="relative">
          <img
            src={event.imageUrl}
            alt={event.title}
            loading="lazy"
            decoding="async"
            className="w-full h-40 object-cover rounded-t-lg"
          />
          {event.category && (
            <div className="absolute top-2 right-2">
              <Badge className="bg-primary text-primary-foreground text-xs">
                {getEventCategoryLabel(event.category)}
              </Badge>
            </div>
          )}
        </div>
      )}
      <CardContent className="p-4">
        <h3 className="font-semibold text-base line-clamp-1 text-card-foreground">{event.title}</h3>
        {event.description && (
          <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{event.description}</p>
        )}
        <div className="flex flex-col gap-1.5 mt-3">
          {event.startDate && (
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Calendar className="h-3.5 w-3.5" />
              <span>{formatDate(event.startDate)}</span>
            </div>
          )}
          {(() => {
            const target = event.startDate || event.date;
            return target && new Date(target) > new Date()
              ? <CountdownTimer targetDate={target} />
              : null;
          })()}
          {event.location && (
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" />
              <span className="line-clamp-1">{event.location}</span>
            </div>
          )}
        </div>
        {!event.imageUrl && event.category && (
          <div className="mt-2">
            <Badge variant="secondary" className="text-xs bg-muted text-muted-foreground">
              {getEventCategoryLabel(event.category)}
            </Badge>
          </div>
        )}
      </CardContent>
    </Card>
  );

  const renderEventsGrid = (events: any[]) => (
    <div className="grid grid-cols-2 gap-4">
      {events.map(renderEventCard)}
    </div>
  );

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const renderPersonCard = (person: any) => (
    <div
      key={person.id}
      className="flex items-center gap-3 p-3 rounded-xl border border-border bg-card hover:bg-accent/50 cursor-pointer transition-all duration-200"
      onClick={() => navigate(`/profile/${person.id}`)}
    >
      <Avatar className="h-12 w-12 flex-shrink-0">
        <AvatarImage src={person.profilePicture || undefined} alt={person.displayName} />
        <AvatarFallback className="text-sm font-semibold bg-primary/10 text-primary">
          {getInitials(person.displayName || person.username || "?")}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm text-card-foreground truncate">
          {person.displayName || person.username}
        </p>
        <p className="text-xs text-muted-foreground truncate">@{person.username}</p>
      </div>
      <Badge variant="outline" className="text-[10px] px-1.5 h-5 flex-shrink-0 font-mono">
        #{person.id}
      </Badge>
    </div>
  );

  const renderPeopleList = (people: any[]) => (
    <div className="flex flex-col gap-2">
      {people.map(renderPersonCard)}
    </div>
  );

  const renderSectionHeader = (icon: any, label: string, count: number) => {
    const Icon = icon;
    return (
      <div className="flex items-center gap-2 mb-3 mt-6 first:mt-0">
        <Icon className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold text-foreground">{label}</h2>
        <Badge variant="secondary" className="text-xs">{count}</Badge>
      </div>
    );
  };

  const renderAllTab = () => {
    if (isLoading) return renderLoading();
    if (allResultsCount === 0) return renderEmptyState("results");

    return (
      <div>
        {filteredRestaurants.length > 0 && (
          <div>
            {renderSectionHeader(Utensils, t('search.restaurants') || "Restaurants", filteredRestaurants.length)}
            {renderBusinessGrid(filteredRestaurants)}
          </div>
        )}
        {filteredShops.length > 0 && (
          <div>
            {renderSectionHeader(Store, t('search.shops') || "Shops", filteredShops.length)}
            {renderBusinessGrid(filteredShops)}
          </div>
        )}
        {filteredServices.length > 0 && (
          <div>
            {renderSectionHeader(Briefcase, t('search.services') || "Services", filteredServices.length)}
            {renderBusinessGrid(filteredServices)}
          </div>
        )}
        {filteredMenuItems.length > 0 && (
          <div>
            {renderSectionHeader(Tag, t('search.menuItems') || "Menu Items", filteredMenuItems.length)}
            {renderMenuItemsGrid(filteredMenuItems)}
          </div>
        )}
        {filteredProducts.length > 0 && (
          <div>
            {renderSectionHeader(ShoppingBag, "Products", filteredProducts.length)}
            {renderProductsGrid(filteredProducts)}
          </div>
        )}
        {filteredRentals.length > 0 && (
          <div>
            {renderSectionHeader(Car, "Rentals", filteredRentals.length)}
            {renderRentalsGrid(filteredRentals)}
          </div>
        )}
        {filteredTours.length > 0 && (
          <div>
            {renderSectionHeader(Compass, "Tours & Attractions", filteredTours.length)}
            {renderToursGrid(filteredTours)}
          </div>
        )}
        {filteredEvents.length > 0 && (
          <div>
            {renderSectionHeader(Calendar, t('search.events'), filteredEvents.length)}
            {renderEventsGrid(filteredEvents)}
          </div>
        )}
        {filteredPeople.length > 0 && (
          <div>
            {renderSectionHeader(Users, "People", filteredPeople.length)}
            {renderPeopleList(filteredPeople)}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background pb-nav-safe">
      <AppHeader showSearch={false} showBackButton={true} title={t('common.search')} />

      <div className="container mx-auto px-4">
        <div className="my-4 relative max-w-xs mx-auto">
          <Input
            ref={inputRef}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('search.searchPlaceholder') || "Search everything..."}
            className="w-full rounded-full pl-10"
          />
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
        </div>

        <Tabs defaultValue="all" value={activeTab} onValueChange={setActiveTab}>
          <div className="overflow-x-auto -mx-4 px-4">
            <TabsList className="inline-flex w-auto min-w-full mb-6">
              <TabsTrigger value="all" className="flex-shrink-0">
                {t('common.all')} {allResultsCount > 0 && <span className="ml-1 text-xs">({allResultsCount})</span>}
              </TabsTrigger>
              <TabsTrigger value="restaurants" className="flex-shrink-0">
                <Utensils className="h-3.5 w-3.5 mr-1" />
                {t('search.restaurants') || "Restaurants"} {filteredRestaurants.length > 0 && <span className="ml-1 text-xs">({filteredRestaurants.length})</span>}
              </TabsTrigger>
              <TabsTrigger value="shops" className="flex-shrink-0">
                <Store className="h-3.5 w-3.5 mr-1" />
                {t('search.shops') || "Shops"} {filteredShops.length > 0 && <span className="ml-1 text-xs">({filteredShops.length})</span>}
              </TabsTrigger>
              <TabsTrigger value="services" className="flex-shrink-0">
                <Briefcase className="h-3.5 w-3.5 mr-1" />
                {t('search.services') || "Services"} {filteredServices.length > 0 && <span className="ml-1 text-xs">({filteredServices.length})</span>}
              </TabsTrigger>
              <TabsTrigger value="menu-items" className="flex-shrink-0">
                <Tag className="h-3.5 w-3.5 mr-1" />
                {t('search.menuItems') || "Menu Items"} {filteredMenuItems.length > 0 && <span className="ml-1 text-xs">({filteredMenuItems.length})</span>}
              </TabsTrigger>
              <TabsTrigger value="products" className="flex-shrink-0">
                <ShoppingBag className="h-3.5 w-3.5 mr-1" />
                {"Products"} {filteredProducts.length > 0 && <span className="ml-1 text-xs">({filteredProducts.length})</span>}
              </TabsTrigger>
              <TabsTrigger value="rentals" className="flex-shrink-0">
                <Car className="h-3.5 w-3.5 mr-1" />
                {"Rentals"} {filteredRentals.length > 0 && <span className="ml-1 text-xs">({filteredRentals.length})</span>}
              </TabsTrigger>
              <TabsTrigger value="tours" className="flex-shrink-0">
                <Compass className="h-3.5 w-3.5 mr-1" />
                {"Tours"} {filteredTours.length > 0 && <span className="ml-1 text-xs">({filteredTours.length})</span>}
              </TabsTrigger>
              <TabsTrigger value="events" className="flex-shrink-0">
                <Calendar className="h-3.5 w-3.5 mr-1" />
                {t('search.events')} {filteredEvents.length > 0 && <span className="ml-1 text-xs">({filteredEvents.length})</span>}
              </TabsTrigger>
              {currentUser && (
                <TabsTrigger value="people" className="flex-shrink-0">
                  <Users className="h-3.5 w-3.5 mr-1" />
                  {"People"} {filteredPeople.length > 0 && <span className="ml-1 text-xs">({filteredPeople.length})</span>}
                </TabsTrigger>
              )}
            </TabsList>
          </div>

          <TabsContent value="all">
            {renderAllTab()}
          </TabsContent>

          <TabsContent value="restaurants">
            {businessesLoading ? renderLoading() :
              filteredRestaurants.length > 0 ? renderBusinessGrid(filteredRestaurants) :
              renderEmptyState(t('search.restaurants') || "restaurants")}
          </TabsContent>

          <TabsContent value="shops">
            {businessesLoading ? renderLoading() :
              filteredShops.length > 0 ? renderBusinessGrid(filteredShops) :
              renderEmptyState(t('search.shops') || "shops")}
          </TabsContent>

          <TabsContent value="services">
            {businessesLoading ? renderLoading() :
              filteredServices.length > 0 ? renderBusinessGrid(filteredServices) :
              renderEmptyState(t('search.services') || "services")}
          </TabsContent>

          <TabsContent value="menu-items">
            {menuItemsLoading ? renderLoading() :
              filteredMenuItems.length > 0 ? renderMenuItemsGrid(filteredMenuItems) :
              renderEmptyState(t('search.menuItems') || "menu items")}
          </TabsContent>

          <TabsContent value="products">
            {productsLoading ? renderLoading() :
              filteredProducts.length > 0 ? renderProductsGrid(filteredProducts) :
              renderEmptyState("products")}
          </TabsContent>

          <TabsContent value="rentals">
            {rentalsLoading ? renderLoading() :
              filteredRentals.length > 0 ? renderRentalsGrid(filteredRentals) :
              renderEmptyState("rentals")}
          </TabsContent>

          <TabsContent value="tours">
            {toursLoading ? renderLoading() :
              filteredTours.length > 0 ? renderToursGrid(filteredTours) :
              renderEmptyState("tours")}
          </TabsContent>

          <TabsContent value="events">
            {eventsLoading ? renderLoading() :
              filteredEvents.length > 0 ? renderEventsGrid(filteredEvents) :
              renderEmptyState("events")}
          </TabsContent>

          <TabsContent value="people">
            {!currentUser ? (
              <div className="text-center py-12">
                <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">Sign in to search people</h3>
                <p className="text-muted-foreground">You need to be logged in to search for other users.</p>
              </div>
            ) : peopleLoading ? renderLoading() :
              !debouncedQuery ? (
                <div className="text-center py-12">
                  <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-medium mb-2">Search for people</h3>
                  <p className="text-muted-foreground">Type a name or account ID to find users.</p>
                </div>
              ) : filteredPeople.length > 0 ? renderPeopleList(filteredPeople) :
              renderEmptyState("people")}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
