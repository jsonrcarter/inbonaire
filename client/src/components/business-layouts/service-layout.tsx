import React, { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Calendar, 
  Clock, 
  MapPin, 
  Phone, 
  Star,
  User,
  Heart,
  CheckCircle,
  DollarSign
} from "lucide-react";

interface ServiceItem {
  id: number;
  name: string;
  description: string;
  price: string;
  duration: string;
  category: string;
  staff?: string[];
  popular?: boolean;
}

interface ServiceLayoutProps {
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
  services?: ServiceItem[];
  onBookService?: (service: ServiceItem) => void;
  onViewCalendar?: () => void;
}

export function ServiceLayout({ 
  business, 
  services = [],
  onBookService,
  onViewCalendar 
}: ServiceLayoutProps) {
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  
  const categories = Array.from(new Set(services.map(service => service.category)));

  const handleBookNow = (service: ServiceItem) => {
    setSelectedService(service);
    onBookService?.(service);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Hero Section */}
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

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-3">
        <Button 
          onClick={onViewCalendar}
          className="flex items-center gap-2"
        >
          <Calendar className="h-4 w-4" />
          View Availability
        </Button>
        
        <Button variant="outline" className="flex items-center gap-2">
          <Heart className="h-4 w-4" />
          Save to Favorites
        </Button>
      </div>

      {/* Services Section */}
      {services.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5" />
              <CardTitle>Our Services</CardTitle>
            </div>
            <CardDescription>
              Professional services tailored to your needs
            </CardDescription>
          </CardHeader>
          <CardContent>
            {categories.length > 1 ? (
              <Tabs defaultValue={categories[0]} className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  {categories.slice(0, 3).map(category => (
                    <TabsTrigger 
                      key={category} 
                      value={category}
                      className="capitalize"
                    >
                      {category.replace('_', ' ')}
                    </TabsTrigger>
                  ))}
                </TabsList>
                
                {categories.map(category => (
                  <TabsContent key={category} value={category} className="mt-6">
                    <div className="grid gap-4">
                      {services
                        .filter(service => service.category === category)
                        .map(service => (
                          <ServiceCard 
                            key={service.id}
                            service={service}
                            onBook={() => handleBookNow(service)}
                          />
                        ))}
                    </div>
                  </TabsContent>
                ))}
              </Tabs>
            ) : (
              <div className="grid gap-4">
                {services.map(service => (
                  <ServiceCard 
                    key={service.id}
                    service={service}
                    onBook={() => handleBookNow(service)}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Business Info */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* About */}
        <Card>
          <CardHeader>
            <CardTitle>About Us</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              {business.description}
            </p>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm">Licensed & Certified</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm">Professional Staff</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm">Quality Guarantee</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Hours */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              <CardTitle>Business Hours</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Monday - Friday</span>
                <span>9:00 AM - 7:00 PM</span>
              </div>
              <div className="flex justify-between">
                <span>Saturday</span>
                <span>9:00 AM - 5:00 PM</span>
              </div>
              <div className="flex justify-between">
                <span>Sunday</span>
                <span>10:00 AM - 4:00 PM</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {services.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center">
            <CheckCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">Services Coming Soon</h3>
            <p className="text-muted-foreground">
              This business is still setting up their service offerings
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

interface ServiceCardProps {
  service: ServiceItem;
  onBook: () => void;
}

function ServiceCard({ service, onBook }: ServiceCardProps) {
  return (
    <div className="service-item border rounded-lg p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <h3 className="font-semibold text-lg">{service.name}</h3>
            {service.popular && (
              <Badge variant="secondary" className="text-xs">
                Popular
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground text-sm mb-3 line-clamp-2">
            {service.description}
          </p>
          
          <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
            <div className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              <span>{service.duration}</span>
            </div>
            <div className="flex items-center gap-1">
              <DollarSign className="h-4 w-4" />
              <span>${service.price}</span>
            </div>
          </div>

          {service.staff && service.staff.length > 0 && (
            <div className="flex items-center gap-2 mb-3">
              <User className="h-4 w-4" />
              <div className="flex gap-1">
                {service.staff.map(staffMember => (
                  <Badge key={staffMember} variant="outline" className="text-xs">
                    {staffMember}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
        
        <div className="text-right ml-4">
          <div className="text-2xl font-bold mb-2">${service.price}</div>
          <Button onClick={onBook}>
            Book Now
          </Button>
        </div>
      </div>
    </div>
  );
}