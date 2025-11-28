import { createContext, ReactNode, useContext, useState, useEffect } from "react";
import {
  useQuery,
  useMutation,
  UseMutationResult,
} from "@tanstack/react-query";
import { insertUserSchema, User as SelectUser, InsertUser } from "@shared/schema";
import { getQueryFn, apiRequest, queryClient } from "../lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type AuthContextType = {
  user: SelectUser | null;
  isLoading: boolean;
  error: Error | null;
  loginMutation: UseMutationResult<SelectUser, Error, LoginData>;
  logoutMutation: UseMutationResult<void, Error, void>;
  registerMutation: UseMutationResult<SelectUser, Error, InsertUser>;
};

type LoginData = {
  username: string;
  password: string;
  keepLoggedIn?: boolean;
};

export const AuthContext = createContext<AuthContextType | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const [autoLoginAttempted, setAutoLoginAttempted] = useState(false);

  const {
    data: user,
    error,
    isLoading,
  } = useQuery<SelectUser | undefined, Error>({
    queryKey: ["/api/user"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    staleTime: Infinity, // Never mark as stale - keep user logged in
    gcTime: Infinity, // Never garbage collect - persistent session
    retry: false, // Don't retry to prevent logout loops
    refetchOnWindowFocus: false, // Prevent auto-logout on window focus
    refetchOnMount: false, // Prevent refetch on mount
    refetchOnReconnect: false, // Prevent refetch on network reconnect
    refetchInterval: false, // Disable automatic polling
  });

  // Auto-login effect for demo restaurant business account
  useEffect(() => {
    if (!user && !isLoading && !autoLoginAttempted && !loginMutation.isPending) {
      setAutoLoginAttempted(true);
      // Auto-login with demo user (will need to check if restaurant owner exists)
      loginMutation.mutate({
        username: 'demo_user',
        password: 'Demo123!',
        keepLoggedIn: true
      }, {
        onError: () => {
          console.log('Auto-login failed - user can login manually');
        }
      });
    }
  }, [user, isLoading, autoLoginAttempted]);

  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginData) => {
      const res = await apiRequest("POST", "/api/login", credentials);
      return await res.json();
    },
    onSuccess: async (user: SelectUser) => {
      queryClient.setQueryData(["/api/user"], user);
      toast({
        title: "Welcome back!",
        description: user.role === 'BUSINESS' 
          ? "You have successfully logged in as demo restaurant owner."
          : "You have successfully logged in as demo consumer.",
      });

      // User preferences will be applied by their respective providers when they detect user changes
    },
    onError: (error: Error) => {
      console.log("Demo login attempt - will try again if needed");
      // Silently fail for auto-login attempts
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (credentials: InsertUser) => {
      const res = await apiRequest("POST", "/api/register", credentials);
      return await res.json();
    },
    onSuccess: async (user: SelectUser) => {
      queryClient.setQueryData(["/api/user"], user);
      toast({
        title: "Welcome to InBonaire!",
        description: "Your account has been created successfully.",
      });

      // User preferences will be applied by their respective providers when they detect user changes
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
      // Temporarily disabled for demo testing
      console.log("Logout is temporarily disabled for demo testing");
    },
    onSuccess: () => {
      toast({
        title: "Logout Disabled",
        description: "Logout is temporarily disabled for demo testing.",
        variant: "default",
      });
    },
    onError: (error: Error) => {
      console.log("Logout prevented for demo");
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