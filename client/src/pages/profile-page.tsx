import * as React from 'react';
import { useAuth } from "@/hooks/use-auth";
import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { LogOut, Heart, Bell, Globe, Camera, User, MapPin, Users, Wallet } from "lucide-react";
import { useLocation } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { FriendList } from "@/components/friend-list";
import { AddFriendDialog } from "@/components/add-friend-dialog";
import { FriendRequests } from "@/components/friend-requests";
import InWallet from "@/components/inwallet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function ProfilePage() {
  const { user, logoutMutation, isLoading } = useAuth();
  const [, navigate] = useLocation();
  const [showAddFriendDialog, setShowAddFriendDialog] = React.useState(false);
  const [showInWallet, setShowInWallet] = React.useState(false);

  const handleLogout = () => {
    logoutMutation.mutate();
    navigate("/");
  };

  const getInitials = () => {
    if (user?.fullName) {
      return user.fullName.split(' ').map(n => n[0]).join('').toUpperCase();
    }
    return user?.username?.substring(0, 2).toUpperCase() || 'U';
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader 
          title="Profile" 
          showSearch={false} 
          showBackButton={true}
        />

        <div className="container px-4 pb-20">
          <div className="mt-6 text-center">
            <Skeleton className="h-24 w-24 rounded-full mx-auto mb-4" />
            <Skeleton className="h-6 w-32 mx-auto mb-2" />
            <Skeleton className="h-4 w-48 mx-auto" />
          </div>

          <div className="mt-8 space-y-4">
            <Card>
              <div className="p-4">
                <Skeleton className="h-6 w-40 mb-4" />
                <div className="space-y-4">
                  <Skeleton className="h-12 w-full rounded" />
                  <Skeleton className="h-12 w-full rounded" />
                  <Skeleton className="h-12 w-full rounded" />
                </div>
              </div>
            </Card>

            <div className="space-y-4 mt-4">
              <Skeleton className="h-12 w-full rounded" />
              <Skeleton className="h-12 w-full rounded" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Not logged in state
  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader 
          title="Profile" 
          showSearch={false} 
          showBackButton={true}
        />

        <div className="container px-4 pb-20 flex flex-col items-center justify-center">
          <div className="mt-10 text-center max-w-md mx-auto">
            <Avatar className="h-24 w-24 mx-auto mb-6 bg-muted">
              <User className="h-12 w-12 text-muted-foreground" />
            </Avatar>

            <h2 className="text-2xl font-bold mb-2 text-foreground">Sign in to inBonaire</h2>
            <p className="text-muted-foreground mb-8">
              Create an account or sign in to access your profile, favorites, and personalized settings.
            </p>

            <div className="space-y-4">
              <Button 
                className="w-full h-12" 
                onClick={() => navigate('/auth')}
              >
                Sign In or Create Account
              </Button>

              <Button 
                variant="outline" 
                className="w-full h-12" 
                onClick={() => navigate('/demo-login')}
              >
                Try Demo Account
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Logged in state
  return (
    <div className="min-h-screen bg-background">
      <AppHeader 
        title="Profile" 
        showSearch={false} 
        showBackButton={true}
      />

      <div className="container px-4 pb-20">
        <div className="mt-6 text-center">
          <div className="relative inline-block">
            <Avatar className="h-24 w-24 mx-auto mb-4 ring-2 ring-primary">
              {user?.profilePicture ? (
                <AvatarImage src={user.profilePicture} alt={user.fullName || user.username} />
              ) : (
                <AvatarFallback className="bg-primary text-primary-foreground text-2xl">
                  {getInitials()}
                </AvatarFallback>
              )}
            </Avatar>
            <Button 
              variant="outline" 
              size="sm"
              className="absolute bottom-4 right-0 bg-background"
              onClick={() => {
                const element = document.getElementById('photo-upload');
                if (element) element.click();
              }}
            >
              <Camera className="h-4 w-4" />
            </Button>
            <input 
              id="photo-upload" 
              type="file" 
              className="hidden" 
              accept="image/*"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;

                const formData = new FormData();
                formData.append('profilePicture', file);

                try {
                  const response = await fetch('/api/user/profile-picture', {
                    method: 'POST',
                    credentials: 'include',
                    body: formData
                  });

                  if (response.ok) {
                    window.location.reload();
                  }
                } catch (error) {
                  console.error('Error uploading profile picture:', error);
                }
              }}
            />
          </div>
          <h2 className="text-xl font-bold">{user?.fullName || user?.username}</h2>
          {user?.email && (
            <p className="text-sm text-muted-foreground">
              {user.email}
            </p>
          )}
        </div>

        <Tabs defaultValue="personal" className="mt-8">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="personal" data-testid="tab-personal">
              <User className="h-4 w-4 mr-2" />
              Personal
            </TabsTrigger>
            <TabsTrigger value="friends" data-testid="tab-friends">
              <Users className="h-4 w-4 mr-2" />
              Friends
            </TabsTrigger>
            <TabsTrigger value="requests" data-testid="tab-requests">
              <Heart className="h-4 w-4 mr-2" />
              Requests
            </TabsTrigger>
          </TabsList>

          <TabsContent value="personal" className="mt-4 space-y-4">
            <Card>
              <div className="p-4">
                <h3 className="text-lg font-semibold mb-4">Account Settings</h3>
                <div className="space-y-2">
                  <Button
                    variant="ghost"
                    className="w-full justify-between text-left h-12"
                    onClick={() => setShowInWallet(true)}
                    data-testid="button-inwallet"
                  >
                    <div className="flex items-center">
                      <Wallet className="h-5 w-5 mr-3 text-primary" />
                      <span>inWallet</span>
                    </div>
                    <span className="text-primary">→</span>
                  </Button>

                  <Button
                    variant="ghost"
                    className="w-full justify-between text-left h-12"
                    onClick={() => navigate("/location-settings")}
                    data-testid="button-location"
                  >
                    <div className="flex items-center">
                      <MapPin className="h-5 w-5 mr-3 text-primary" />
                      <span>Location</span>
                    </div>
                    <span className="text-primary">→</span>
                  </Button>

                  <Button
                    variant="ghost"
                    className="w-full justify-between text-left h-12"
                    onClick={() => navigate("/language-settings")}
                    data-testid="button-language"
                  >
                    <div className="flex items-center">
                      <Globe className="h-5 w-5 mr-3 text-primary" />
                      <span>Language</span>
                    </div>
                    <span className="text-primary">→</span>
                  </Button>

                  <Button
                    variant="ghost"
                    className="w-full justify-between text-left h-12"
                    onClick={() => navigate("/notification-settings")}
                    data-testid="button-notifications"
                  >
                    <div className="flex items-center">
                      <Bell className="h-5 w-5 mr-3 text-primary" />
                      <span>Notifications</span>
                    </div>
                    <span className="text-primary">→</span>
                  </Button>
                </div>
              </div>
            </Card>

            <div className="space-y-4">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button 
                    variant="destructive" 
                    disabled={logoutMutation.isPending}
                    className="w-full h-12"
                    data-testid="button-logout"
                  >
                    <LogOut className="h-5 w-5 mr-2" />
                    {logoutMutation.isPending ? "Loading..." : "Logout"}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Confirm Logout</AlertDialogTitle>
                    <AlertDialogDescription>
                      Are you sure you want to log out? You'll need to sign in again to access your account.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction 
                      onClick={handleLogout}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      Yes, Logout
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </TabsContent>

          <TabsContent value="friends" className="mt-4">
            <FriendList />
            <div className="mt-4">
              <Button 
                onClick={() => setShowAddFriendDialog(true)} 
                className="w-full"
                data-testid="button-add-friend"
              >
                <Users className="h-4 w-4 mr-2" />
                Add Friends
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="requests" className="mt-4">
            <FriendRequests />
          </TabsContent>
        </Tabs>
      </div>

      {/* inWallet Modal */}
      {showInWallet && (
        <div className="fixed inset-0 z-50 bg-background">
          <div className="h-full overflow-auto">
            <div className="flex items-center justify-between p-4 border-b">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowInWallet(false)}
                className="flex items-center"
              >
                ← Back to Profile
              </Button>
            </div>
            <div className="p-4">
              <InWallet />
            </div>
          </div>
        </div>
      )}

      {/* Add Friend Dialog */}
      {showAddFriendDialog && (
        <AddFriendDialog 
          open={showAddFriendDialog} 
          onOpenChange={setShowAddFriendDialog} 
        />
      )}
    </div>
  );
}