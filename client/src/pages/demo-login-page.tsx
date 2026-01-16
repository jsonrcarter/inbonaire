import * as React from 'react';
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { User, Store, Clock, ChefHat } from "lucide-react";

export default function DemoLoginPage() {
  const { registerMutation, loginMutation, user } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [isCreatingDemoAccount, setIsCreatingDemoAccount] = React.useState(false);
  const [isCreatingRestaurant, setIsCreatingRestaurant] = React.useState(false);
  const [isCreatingEmployee, setIsCreatingEmployee] = React.useState(false);

  React.useEffect(() => {
    if (user) {
      navigate('/profile');
    }
  }, [user, navigate]);

  const createDemoAccount = async () => {
    setIsCreatingDemoAccount(true);
    
    try {
      await loginMutation.mutateAsync({
        username: 'demo_user',
        password: 'Demo123!'
      });
      
      toast({
        title: "Demo Login Successful",
        description: "You've been logged in as a demo user."
      });
      
      navigate('/dashboard');
    } catch (error) {
      try {
        await registerMutation.mutateAsync({
          username: 'demo_user',
          email: 'demo@example.com',
          password: 'Demo123!',
          fullName: 'Demo User'
        });
        
        toast({
          title: "Demo Account Created",
          description: "A new demo account has been created and you're now logged in."
        });
        
        navigate('/dashboard');
      } catch (registerError) {
        toast({
          title: "Error",
          description: "Could not create or log in to demo account.",
          variant: "destructive"
        });
      }
    } finally {
      setIsCreatingDemoAccount(false);
    }
  };

  const createDemoRestaurant = async () => {
    setIsCreatingRestaurant(true);
    
    try {
      const response = await fetch('/api/demo/business-login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      if (response.ok) {
        toast({
          title: "Demo Restaurant Ready!",
          description: "You've been logged in as a demo restaurant owner."
        });
        
        window.location.href = '/business-dashboard';
      } else {
        throw new Error('Failed to create demo restaurant account');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Could not create demo restaurant account.",
        variant: "destructive"
      });
    } finally {
      setIsCreatingRestaurant(false);
    }
  };

  const createDemoEmployee = async () => {
    setIsCreatingEmployee(true);
    
    try {
      const response = await fetch('/api/demo/employee-login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      if (response.ok) {
        const data = await response.json();
        
        toast({
          title: "Demo Employee Clocked In!",
          description: data.alreadyClockedIn 
            ? "You're already clocked in. Redirecting to the Teams portal..."
            : "You've been logged in and clocked in as a demo employee."
        });
        
        window.location.href = '/teams';
      } else {
        throw new Error('Failed to create demo employee');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Could not create demo employee account.",
        variant: "destructive"
      });
    } finally {
      setIsCreatingEmployee(false);
    }
  };

  const isLoading = isCreatingDemoAccount || isCreatingRestaurant || isCreatingEmployee;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-orange-50 to-blue-50 p-4">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-primary">inBonaire Demo</h1>
          <p className="mt-2 text-muted-foreground">
            Choose a demo account to test different features
          </p>
        </div>

        <Card className="border-2 hover:border-primary/50 transition-colors">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-blue-100">
                <User className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <CardTitle className="text-lg">Customer Account</CardTitle>
                <CardDescription>Browse businesses, place orders, explore</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Button 
              className="w-full"
              size="lg"
              onClick={createDemoAccount}
              disabled={isLoading}
            >
              {isCreatingDemoAccount ? "Logging in..." : "Login as Customer"}
            </Button>
          </CardContent>
        </Card>

        <Card className="border-2 hover:border-primary/50 transition-colors">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-green-100">
                <Store className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <CardTitle className="text-lg">Business Owner</CardTitle>
                <CardDescription>Manage your restaurant, view orders, analytics</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Button 
              className="w-full"
              size="lg"
              variant="outline"
              onClick={createDemoRestaurant}
              disabled={isLoading}
            >
              {isCreatingRestaurant ? "Setting up..." : "Login as Restaurant Owner"}
            </Button>
          </CardContent>
        </Card>

        <Card className="border-2 border-orange-200 hover:border-orange-400 transition-colors bg-orange-50/50">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-orange-100">
                <ChefHat className="h-6 w-6 text-orange-600" />
              </div>
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  Employee Portal
                  <span className="text-xs font-normal px-2 py-0.5 bg-orange-200 text-orange-700 rounded-full">NEW</span>
                </CardTitle>
                <CardDescription>Test the inBonaireTeams clock-in experience</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="text-sm text-muted-foreground bg-white/80 p-3 rounded-lg">
              <p className="font-medium text-foreground mb-1">This will:</p>
              <ul className="space-y-1 ml-4 list-disc">
                <li>Create a demo employee account</li>
                <li>Automatically clock you in</li>
                <li>Redirect to the Teams portal (/teams)</li>
              </ul>
            </div>
            <Button 
              className="w-full bg-orange-600 hover:bg-orange-700"
              size="lg"
              onClick={createDemoEmployee}
              disabled={isLoading}
            >
              <Clock className="mr-2 h-4 w-4" />
              {isCreatingEmployee ? "Clocking in..." : "Clock In as Demo Employee"}
            </Button>
          </CardContent>
        </Card>
        
        <div className="text-center pt-4">
          <Button
            variant="link"
            onClick={() => navigate('/auth')}
          >
            Go to regular login page
          </Button>
        </div>
      </div>
    </div>
  );
}
