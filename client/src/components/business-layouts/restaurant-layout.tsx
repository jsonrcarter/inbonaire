import React, { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  ChefHat, 
  Clock, 
  MapPin, 
  Phone, 
  Star,
  Plus,
  Minus,
  ShoppingCart,
  Calendar,
  Navigation,
  Globe
} from "lucide-react";

interface MenuItem {
  id: number;
  name: string;
  description: string;
  price: string;
  image: string;
  category: string;
  dietary?: string[];
  popular?: boolean;
}

interface RestaurantLayoutProps {
  business: {
    id: number;
    name: string;
    description: string;
    address: string;
    phone: string;
    imageUrl: string;
    rating?: number;
    priceRange: string;
  };
  menuItems?: MenuItem[];
  onReserveTable?: () => void;
  onOrderItem?: (item: MenuItem, quantity: number) => void;
}

export function RestaurantLayout({ 
  business, 
  menuItems = [], 
  onReserveTable,
  onOrderItem 
}: RestaurantLayoutProps) {
  const [cart, setCart] = useState<{[key: number]: number}>({});
  
  const updateCart = (itemId: number, change: number) => {
    setCart(prev => {
      const newQuantity = (prev[itemId] || 0) + change;
      if (newQuantity <= 0) {
        const { [itemId]: removed, ...rest } = prev;
        return rest;
      }
      return { ...prev, [itemId]: newQuantity };
    });
  };

  const getTotalItems = () => Object.values(cart).reduce((sum, qty) => sum + qty, 0);

  const categories = Array.from(new Set(menuItems.map(item => item.category)));

  return (
    <div className="max-w-6xl mx-auto space-y-6 relative">
      {/* Floating Place Order Button */}
      {getTotalItems() > 0 && (
        <Button 
          className="fixed bottom-20 left-4 z-50 w-16 h-16 rounded-full shadow-lg bg-primary hover:bg-primary/90 text-white"
          size="lg"
          onClick={() => {
            // Handle place order action
            console.log('Place order clicked with cart:', cart);
          }}
        >
          <div className="flex flex-col items-center">
            <ShoppingCart className="h-6 w-6" />
            <Badge className="absolute -top-2 -right-2 bg-red-500 text-white text-xs w-6 h-6 rounded-full flex items-center justify-center">
              {getTotalItems()}
            </Badge>
          </div>
        </Button>
      )}

      {/* Hero Section with Food Gallery */}
      <div className="relative h-64 md:h-80 rounded-xl overflow-hidden">
        <img 
          src={business.imageUrl}
          alt={business.name}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-black/40 flex items-end">
          <div className="p-6 text-white">
            <h1 className="text-3xl font-bold mb-2">{business.name}</h1>
            <p className="text-lg opacity-90 mb-4">{business.description}</p>
            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-1">
                <MapPin className="h-4 w-4" />
                <span>{business.address}</span>
              </div>
              <div className="flex items-center gap-1">
                <Phone className="h-4 w-4" />
                <span>{business.phone}</span>
              </div>
              {business.rating && (
                <div className="flex items-center gap-1">
                  <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                  <span>{business.rating}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3">
        <Button 
          onClick={onReserveTable}
          className="flex items-center gap-2"
        >
          <Calendar className="h-4 w-4" />
          Reserve Table
        </Button>
        

      </div>

      {/* Business Information Cards */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Location Card */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Location</p>
                <p className="text-sm font-medium">{business.address}</p>
              </div>
              <Button size="sm" variant="outline">
                <Navigation className="h-4 w-4 mr-1" />
                Directions
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Contact Card */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Contact</p>
                <p className="text-sm font-medium">{business.phone}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline">
                  <Phone className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="outline">
                  <Globe className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Hours and Rating Cards */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Hours Card */}
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-2">Hours Today</p>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span>Monday - Friday</span>
                <span className="font-medium">11:00 AM - 10:00 PM</span>
              </div>
              <div className="flex justify-between">
                <span>Saturday</span>
                <span className="font-medium">10:00 AM - 11:00 PM</span>
              </div>
              <div className="flex justify-between">
                <span>Sunday</span>
                <span className="font-medium">10:00 AM - 9:00 PM</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Rating Card */}
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-2">Rating</p>
            <div className="flex items-center gap-2">
              <div className="flex">
                {[1,2,3,4,5].map(star => (
                  <Star key={star} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                ))}
              </div>
              <span className="text-sm font-medium">{business.rating || '4.8'}</span>
              <span className="text-xs text-muted-foreground">(127 reviews)</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Price Range: {business.priceRange}</p>
          </CardContent>
        </Card>
      </div>

      {/* Menu Section */}
      {menuItems.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ChefHat className="h-5 w-5" />
              <CardTitle>Our Menu</CardTitle>
            </div>
            <CardDescription>
              Fresh, local ingredients prepared with passion
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue={categories[0] || "all"} className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                {categories.map(category => (
                  <TabsTrigger 
                    key={category} 
                    value={category}
                    className="capitalize"
                  >
                    {category}
                  </TabsTrigger>
                ))}
              </TabsList>
              
              {categories.map(category => (
                <TabsContent key={category} value={category} className="mt-6">
                  <div className="grid gap-4">
                    {menuItems
                      .filter(item => item.category === category)
                      .map(item => (
                        <div key={item.id} className="restaurant-item border rounded-lg p-4 hover:shadow-md transition-shadow">
                          <div className="flex gap-4">
                            <img 
                              src={item.image}
                              alt={item.name}
                              className="w-24 h-24 rounded-lg object-cover flex-shrink-0"
                              loading="lazy"
                              onError={(e) => {
                                const target = e.target as HTMLImageElement;
                                target.src = 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=400&h=400&fit=crop&auto=format&q=80';
                              }}
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-1">
                                    <h3 className="font-semibold text-lg">{item.name}</h3>
                                    {item.popular && (
                                      <Badge variant="secondary" className="text-xs">
                                        Popular
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-muted-foreground text-sm mb-2 line-clamp-2">
                                    {item.description}
                                  </p>
                                  {item.dietary && item.dietary.length > 0 && (
                                    <div className="flex gap-1 mb-2">
                                      {item.dietary.map(diet => (
                                        <Badge key={diet} variant="outline" className="text-xs">
                                          {diet}
                                        </Badge>
                                      ))}
                                    </div>
                                  )}
                                </div>
                                <div className="text-right flex-shrink-0 ml-4">
                                  <span className="text-xl font-bold">${item.price}</span>
                                  <div className="flex items-center gap-2 mt-2">
                                    {cart[item.id] ? (
                                      <div className="flex items-center gap-2">
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          onClick={() => updateCart(item.id, -1)}
                                        >
                                          <Minus className="h-3 w-3" />
                                        </Button>
                                        <span className="w-8 text-center text-sm font-medium">
                                          {cart[item.id]}
                                        </span>
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          onClick={() => updateCart(item.id, 1)}
                                        >
                                          <Plus className="h-3 w-3" />
                                        </Button>
                                      </div>
                                    ) : (
                                      <Button
                                        size="sm"
                                        onClick={() => updateCart(item.id, 1)}
                                      >
                                        Add
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </TabsContent>
              ))}
            </Tabs>
          </CardContent>
        </Card>
      )}

      {/* Photo Gallery */}
      <Card>
        <CardHeader>
          <CardTitle>Photo Gallery</CardTitle>
          <CardDescription>
            See what makes our restaurant special
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <img 
              src="https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=400&h=300&fit=crop&auto=format&q=80"
              alt="Restaurant interior"
              className="w-full h-32 md:h-40 object-cover rounded-lg hover:scale-105 transition-transform cursor-pointer"
            />
            <img 
              src="https://images.unsplash.com/photo-1478145046317-39f10e56b5e9?w=400&h=300&fit=crop&auto=format&q=80"
              alt="Signature dish"
              className="w-full h-32 md:h-40 object-cover rounded-lg hover:scale-105 transition-transform cursor-pointer"
            />
            <img 
              src="https://images.unsplash.com/photo-1484980972926-edee96e0960d?w=400&h=300&fit=crop&auto=format&q=80"
              alt="Fresh ingredients"
              className="w-full h-32 md:h-40 object-cover rounded-lg hover:scale-105 transition-transform cursor-pointer"
            />
            <img 
              src="https://images.unsplash.com/photo-1551632436-cbf8dd35adfa?w=400&h=300&fit=crop&auto=format&q=80"
              alt="Chef preparing food"
              className="w-full h-32 md:h-40 object-cover rounded-lg hover:scale-105 transition-transform cursor-pointer"
            />
            <img 
              src="https://images.unsplash.com/photo-1550966871-3ed3cdb5ed0c?w=400&h=300&fit=crop&auto=format&q=80"
              alt="Restaurant atmosphere"
              className="w-full h-32 md:h-40 object-cover rounded-lg hover:scale-105 transition-transform cursor-pointer"
            />
            <img 
              src="https://images.unsplash.com/photo-1559339352-11d035aa65de?w=400&h=300&fit=crop&auto=format&q=80"
              alt="Outdoor seating"
              className="w-full h-32 md:h-40 object-cover rounded-lg hover:scale-105 transition-transform cursor-pointer"
            />
          </div>
        </CardContent>
      </Card>

      {/* Customer Reviews */}
      <Card>
        <CardHeader>
          <CardTitle>Customer Reviews</CardTitle>
          <CardDescription>
            What our guests are saying
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="border-b pb-4 last:border-b-0">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-medium text-primary">MK</span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium">Maria K.</span>
                    <div className="flex">
                      {[1,2,3,4,5].map(star => (
                        <Star key={star} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground mb-1">2 days ago</p>
                  <p className="text-sm">Amazing seafood and great atmosphere! The lobster special was incredible and the service was outstanding. Highly recommend for a special dinner.</p>
                </div>
              </div>
            </div>
            
            <div className="border-b pb-4 last:border-b-0">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-medium text-primary">JD</span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium">John D.</span>
                    <div className="flex">
                      {[1,2,3,4].map(star => (
                        <Star key={star} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                      ))}
                      <Star className="h-4 w-4 text-gray-300" />
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground mb-1">1 week ago</p>
                  <p className="text-sm">Good food and nice location. The paella was delicious but took a bit longer than expected. Overall a pleasant experience.</p>
                </div>
              </div>
            </div>
            
            <div className="border-b pb-4 last:border-b-0">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-medium text-primary">SL</span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium">Sarah L.</span>
                    <div className="flex">
                      {[1,2,3,4,5].map(star => (
                        <Star key={star} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground mb-1">2 weeks ago</p>
                  <p className="text-sm">Perfect for a romantic dinner! The sunset view from the terrace is breathtaking and the fresh catch of the day was perfectly prepared. Will definitely return!</p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Business Hours */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            <CardTitle>Hours</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="flex justify-between">
              <span>Monday - Friday</span>
              <span>11:00 AM - 10:00 PM</span>
            </div>
            <div className="flex justify-between">
              <span>Saturday</span>
              <span>10:00 AM - 11:00 PM</span>
            </div>
            <div className="flex justify-between">
              <span>Sunday</span>
              <span>10:00 AM - 9:00 PM</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}