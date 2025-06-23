import React, { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Store, 
  Package, 
  Users, 
  TrendingUp, 
  Calendar,
  Settings,
  Bell,
  DollarSign,
  BarChart3,
  ShoppingCart,
  Wrench,
  UtensilsCrossed,
  Edit,
  Plus,
  Eye,
  MapPin
} from 'lucide-react';
import { AppHeader } from '@/components/app-header';

// Business Type Specific Components
import { RestaurantDashboard } from '@/components/business/restaurant-dashboard';
import { RetailDashboard } from '@/components/business/retail-dashboard';
import { ServiceDashboard } from '@/components/business/service-dashboard';

export default function BusinessDashboardPage() {
  const { user } = useAuth();
  const [businessData, setBusinessData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBusinessData = async () => {
      try {
        const response = await fetch('/api/business/dashboard');
        if (response.ok) {
          const data = await response.json();
          setBusinessData(data);
        }
      } catch (error) {
        console.error('Error fetching business data:', error);
      } finally {
        setLoading(false);
      }
    };

    if (user?.role === 'BUSINESS') {
      fetchBusinessData();
    }
  }, [user]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!user || user.role !== 'BUSINESS') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card className="w-96">
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
            <CardDescription>
              You need a business account to access this dashboard.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const businessType = businessData?.businessType || 'RESTAURANT';

  return (
    <div className="min-h-screen bg-background">
      <AppHeader 
        title="Business Dashboard" 
        showSearch={false}
        className="border-b"
      />
      
      <div className="container mx-auto p-4 space-y-6">
        {/* Business Overview Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="p-2 bg-primary/10 rounded-lg">
              {businessType === 'RESTAURANT' && <UtensilsCrossed className="h-6 w-6 text-primary" />}
              {businessType === 'SHOP' && <Store className="h-6 w-6 text-primary" />}
              {businessType === 'SERVICE' && <Wrench className="h-6 w-6 text-primary" />}
            </div>
            <div>
              <h1 className="text-2xl font-bold">{businessData?.name || 'My Business'}</h1>
              <p className="text-muted-foreground">
                {businessType.toLowerCase().charAt(0).toUpperCase() + businessType.toLowerCase().slice(1)} Dashboard
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Badge variant={businessData?.isOpen ? 'default' : 'secondary'}>
              {businessData?.isOpen ? 'Open' : 'Closed'}
            </Badge>
            <Button size="sm" variant="outline">
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </Button>
          </div>
        </div>

        {/* Business Type Specific Dashboard */}
        {businessType === 'RESTAURANT' && (
          <RestaurantDashboard businessData={businessData} />
        )}
        
        {businessType === 'SHOP' && (
          <RetailDashboard businessData={businessData} />
        )}
        
        {businessType === 'SERVICE' && (
          <ServiceDashboard businessData={businessData} />
        )}
      </div>
    </div>
  );
}