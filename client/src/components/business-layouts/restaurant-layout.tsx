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
  UserCircle,
  Volume2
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
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Hero Section with Profile Photo Overlay */}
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
        {/* Profile Photo Thumbnail - Centered in header */}
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
          <div className="w-24 h-24 md:w-32 md:h-32 rounded-full border-4 border-white overflow-hidden bg-white shadow-lg">
            <img 
              src={business.imageUrl}
              alt={`${business.name} profile`}
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* Restaurant Information Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Card 1: Restaurant Description */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ChefHat className="h-5 w-5" />
              About Our Restaurant
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              {business.description || "Experience authentic Caribbean cuisine crafted with love and local ingredients. Our restaurant brings together traditional Bonaire flavors with modern culinary techniques to create unforgettable dining experiences."}
            </p>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                <span className="font-medium">4.8 rating</span>
                <span className="text-muted-foreground">• 127 reviews</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Clock className="h-4 w-4" />
                <span>Open today until 10:00 PM</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Location & Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              Location & Contact
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-start gap-2">
                <MapPin className="h-4 w-4 mt-1 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">{business.address || "Kaya Grandi 27, Kralendijk, Bonaire"}</p>
                  <Button variant="link" className="p-0 h-auto text-xs text-primary">
                    View on Map →
                  </Button>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{business.phone || "+599 717 5555"}</span>
              </div>
              <div className="pt-2">
                <h4 className="text-sm font-medium mb-2">Top Customer Reviews:</h4>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="flex">
                      {[1,2,3,4,5].map(i => (
                        <Star key={i} className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                      ))}
                    </div>
                    <span className="text-xs text-muted-foreground">"Amazing seafood!"</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex">
                      {[1,2,3,4,5].map(i => (
                        <Star key={i} className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                      ))}
                    </div>
                    <span className="text-xs text-muted-foreground">"Best local atmosphere"</span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Chef Profile */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCircle className="h-5 w-5" />
              Meet Our Head Chef
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4">
              <div className="w-16 h-20 bg-gradient-to-br from-orange-200 to-orange-400 rounded-lg flex-shrink-0 overflow-hidden">
                <img 
                  src="https://images.unsplash.com/photo-1583394293214-28a35fc56da4?w=200&h=250&fit=crop&auto=format&q=80"
                  alt="Head Chef"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold mb-1">Chef Maria Santos</h3>
                <p className="text-xs text-muted-foreground mb-2">
                  20+ years experience in Caribbean cuisine. Former chef at renowned restaurants in Curaçao and Aruba.
                </p>
                <div className="flex items-center gap-2 text-xs">
                  <Badge variant="secondary">Local Expert</Badge>
                  <Badge variant="secondary">Seafood Specialist</Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Latest Updates & Promotions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Volume2 className="h-5 w-5" />
              Latest Updates & Deals
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="secondary" className="bg-green-100 text-green-800">New Special</Badge>
                  <span className="text-xs text-green-700">Today only</span>
                </div>
                <p className="text-sm font-medium text-green-800">Fresh Catch Platter - 20% OFF</p>
                <p className="text-xs text-green-700">Includes lobster, red snapper & local sides</p>
              </div>
              
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="secondary" className="bg-blue-100 text-blue-800">Weekend Special</Badge>
                </div>
                <p className="text-sm font-medium text-blue-800">Live Music Nights</p>
                <p className="text-xs text-blue-700">Friday & Saturday 7-10 PM</p>
              </div>

              <div className="text-xs text-muted-foreground pt-2">
                <p>• Happy Hour: Mon-Thu 4-6 PM</p>
                <p>• Group reservations available</p>
                <p>• Catering services offered</p>
              </div>
            </div>
          </CardContent>
        </Card>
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
        
        {getTotalItems() > 0 && (
          <Button variant="outline" className="relative">
            <ShoppingCart className="h-4 w-4 mr-2" />
            View Cart
            <Badge className="ml-2 bg-primary text-primary-foreground">
              {getTotalItems()}
            </Badge>
          </Button>
        )}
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