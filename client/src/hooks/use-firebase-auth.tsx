import * as React from 'react';
import { 
  User as FirebaseUser,
  onAuthStateChanged,
  signOut,
  getIdToken 
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from '@/lib/firebase';

// Context type
type FirebaseAuthContextType = {
  currentUser: FirebaseUser | null;
  isLoading: boolean;
  getToken: () => Promise<string | null>;
  logout: () => Promise<void>;
};

// Default values
const defaultContext: FirebaseAuthContextType = {
  currentUser: null,
  isLoading: true,
  getToken: async () => null,
  logout: async () => {}
};

// Create context
const FirebaseAuthContext = React.createContext<FirebaseAuthContextType>(defaultContext);

/**
 * Firebase Authentication Provider Component
 */
export function FirebaseAuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = React.useState<FirebaseUser | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  // Listen for auth state changes when the component mounts
  React.useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setIsLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setIsLoading(false);
    }, (error) => {
      if (import.meta.env.DEV) console.error("Firebase auth error:", error);
      setIsLoading(false);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Get the current user's ID token - memoized with useCallback
  const getToken = React.useCallback(async (): Promise<string | null> => {
    try {
      if (!currentUser || !auth || !isFirebaseConfigured) return null;
      return await getIdToken(currentUser);
    } catch (error) {
      if (import.meta.env.DEV) console.error("Error getting ID token:", error);
      return null;
    }
  }, [currentUser]);

  // Log out the current user - memoized with useCallback
  const logout = React.useCallback(async (): Promise<void> => {
    try {
      if (!auth || !isFirebaseConfigured) return;
      await signOut(auth);
    } catch (error) {
      if (import.meta.env.DEV) console.error("Error signing out:", error);
      throw error;
    }
  }, []);

  // Create the context value object
  const value = React.useMemo(() => ({
    currentUser,
    isLoading,
    getToken,
    logout
  }), [currentUser, isLoading, getToken, logout]);

  // Provide the authentication context to children
  return (
    <FirebaseAuthContext.Provider value={value}>
      {children}
    </FirebaseAuthContext.Provider>
  );
}

/**
 * Hook to use Firebase authentication context
 */
export function useFirebaseAuth() {
  const context = React.useContext(FirebaseAuthContext);
  
  if (!context) {
    throw new Error('useFirebaseAuth must be used within a FirebaseAuthProvider');
  }
  
  return context;
}