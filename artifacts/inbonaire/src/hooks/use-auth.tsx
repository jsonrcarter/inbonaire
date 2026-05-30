import { createContext, ReactNode, useContext, useState, useEffect } from "react";
import {
  useQuery,
  useMutation,
  UseMutationResult,
} from "@tanstack/react-query";
import { insertUserSchema, User as SelectUser, InsertUser } from "@shared/schema";
import { getQueryFn, apiRequest, queryClient } from "../lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { removeSubscriptionFromServer } from "@/lib/notifications";

type RegistrationResult = { requiresVerification: true; email: string; emailSendFailed?: boolean; devVerifyUrl?: string } | SelectUser;

type AuthContextType = {
  user: SelectUser | null;
  isLoading: boolean;
  error: Error | null;
  loginMutation: UseMutationResult<SelectUser, Error, LoginData>;
  logoutMutation: UseMutationResult<void, Error, void>;
  registerMutation: UseMutationResult<RegistrationResult, Error, InsertUser>;
};

type LoginData = {
  username: string;
  password: string;
  keepLoggedIn?: boolean;
};

export const AuthContext = createContext<AuthContextType | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const {
    data: user,
    error,
    isLoading,
  } = useQuery<SelectUser | undefined, Error>({
    queryKey: ["/api/user"],
    queryFn: async () => {
      try {
        const response = await fetch('/api/user', {
          credentials: 'include', // Always send cookies
          headers: {
            'Content-Type': 'application/json',
          },
        });
        
        if (response.status === 401) {
          // Return null instead of throwing error to prevent logout
          return null;
        }
        
        if (!response.ok) {
          throw new Error('Failed to fetch user');
        }
        
        return await response.json();
      } catch (error) {
        console.error('User fetch error:', error);
        return null; // Return null instead of throwing to prevent logout
      }
    },
    staleTime: Infinity, // Never mark as stale - keep user logged in
    gcTime: Infinity, // Never garbage collect - persistent session
    retry: false, // Don't retry to prevent logout loops
    refetchOnWindowFocus: false, // Prevent auto-logout on window focus
    refetchOnMount: false, // Prevent refetch on mount
    refetchOnReconnect: false, // Prevent refetch on network reconnect
    refetchInterval: false, // Disable automatic polling
  });

  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginData) => {
      const res = await apiRequest("POST", "/api/login", credentials);
      return await res.json();
    },
    onSuccess: async (user: SelectUser) => {
      queryClient.setQueryData(["/api/user"], user);
      if (user.passwordResetRequired) {
        toast({
          title: "Password reset required",
          description: "An administrator reset your password. Please set a new one before continuing.",
          variant: "default",
        });
        window.location.href = "/change-password";
        return;
      }
      toast({
        title: "Welcome back!",
        description: user.fullName ? `Signed in as ${user.fullName}.` : "You are now signed in.",
      });
    },
    onError: (error: Error) => {
      // EMAIL_NOT_VERIFIED and SOCIAL_ACCOUNT_NO_PASSWORD are handled inline
      // by the login UI (banners). Suppress the global toast for those cases.
      if (
        error.message.includes('EMAIL_NOT_VERIFIED') ||
        error.message.includes('SOCIAL_ACCOUNT_NO_PASSWORD')
      ) return;

      // apiRequest throws with raw response text as message — parse JSON if possible
      // so we show a clean message instead of a raw JSON string.
      let description = "Please check your credentials and try again.";
      try {
        const parsed = JSON.parse(error.message);
        if (parsed?.message) description = parsed.message;
      } catch {
        if (error.message && !error.message.startsWith('{')) description = error.message;
      }

      toast({
        title: "Login failed",
        description,
        variant: "destructive",
      });
    },
  });

  const registerMutation = useMutation<RegistrationResult, Error, InsertUser>({
    mutationFn: async (credentials: InsertUser) => {
      const res = await apiRequest("POST", "/api/register", credentials);
      return await res.json();
    },
    onSuccess: async (result: RegistrationResult) => {
      if ('requiresVerification' in result && result.requiresVerification) {
        toast({
          title: "Account created!",
          description: result.emailSendFailed
            ? "Email delivery failed. Check the server logs for your verification link."
            : "We sent a verification link to your email. Please check your inbox and click it before logging in.",
        });
        if (result.devVerifyUrl) {
          toast({
            title: "⚠ Dev mode — email not sent",
            description: result.devVerifyUrl,
            duration: 60000,
          });
        }
        // No session established — do not set the user in the query cache.
        return;
      }
      queryClient.setQueryData(["/api/user"], result);
      toast({
        title: "Welcome to InBonaire!",
        description: "Your account has been created successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Registration failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      // Remove push notification subscription before logging out so
      // this device stops receiving notifications for this user
      try {
        await removeSubscriptionFromServer();
      } catch (_) {}
      await apiRequest("POST", "/api/logout");
    },
    onSuccess: () => {
      queryClient.setQueryData(["/api/user"], null);
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      try {
        localStorage.removeItem('inbonaire_theme');
        localStorage.removeItem('inbonaire_language');
        localStorage.removeItem('inbonaire_location');
        localStorage.removeItem('inbonaire_cart');
        localStorage.removeItem('inbonaire_recently_viewed');
        localStorage.removeItem('inbonaire_open_tabs');
      } catch (e) {}
      toast({
        title: "Signed out",
        description: "You have been successfully signed out.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Sign out failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <AuthContext.Provider
      value={{
        user: user ?? null,
        isLoading,
        error,
        loginMutation,
        logoutMutation,
        registerMutation,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}