import * as React from 'react';
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

export default function DemoLoginPage() {
  const { registerMutation, loginMutation, user } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [isCreatingDemoAccount, setIsCreatingDemoAccount] = React.useState(false);
  const [isCreatingRestaurant, setIsCreatingRestaurant] = React.useState(false);

  React.useEffect(() => {
    // If already logged in, redirect to profile
    if (user) {
      navigate('/profile');
    }
  }, [user, navigate]);

  // Create a demo account for testing
  const createDemoAccount = async () => {
    setIsCreatingDemoAccount(true);
    
    try {
      // Try to log in with demo account first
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
      // If login fails, try to create a new demo account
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

  // Create a demo restaurant business account
  const createDemoRestaurant = async () => {
    setIsCreatingRestaurant(true);
    
    try {
      // Try to log in with demo restaurant account first
      await loginMutation.mutateAsync({
        username: 'demo_restaurant',
        password: 'Demo123!'
      });
      
      toast({
        title: "Restaurant Demo Login Successful",
        description: "You've been logged in as a demo restaurant owner."
      });
      
      navigate('/business-dashboard');
    } catch (error) {
      // If login fails, try to create a new demo restaurant account
      try {
        await registerMutation.mutateAsync({
          username: 'demo_restaurant',
          email: 'restaurant@demo.com',
          password: 'Demo123!',
          fullName: 'Demo Restaurant Owner'
        });
        
        toast({
          title: "Demo Restaurant Created",
          description: "A new demo restaurant account has been created."
        });

        navigate('/business-dashboard');
      } catch (registerError) {
        toast({
          title: "Error",
          description: "Could not create or log in to demo restaurant account.",
          variant: "destructive"
        });
      }
    } finally {
      setIsCreatingRestaurant(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-8 bg-card p-8 rounded-lg shadow-md">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-primary">inBonaire Demo</h1>
          <p className="mt-2 text-muted-foreground">
            Click below to create or login to a demo account
          </p>
        </div>

        <div className="space-y-4">
          <Button 
            className="w-full"
            size="lg"
            onClick={createDemoAccount}
            disabled={isCreatingDemoAccount || isCreatingRestaurant}
          >
            {isCreatingDemoAccount ? "Creating demo account..." : "Login as Demo Customer"}
          </Button>

          <Button 
            className="w-full"
            size="lg"
            variant="outline"
            onClick={createDemoRestaurant}
            disabled={isCreatingDemoAccount || isCreatingRestaurant}
          >
            {isCreatingRestaurant ? "Creating restaurant account..." : "Login as Demo Restaurant"}
          </Button>
          
          <div className="text-center">
            <Button
              variant="link"
              onClick={() => navigate('/auth')}
            >
              Go to regular login page
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}