import { createContext, useState, useEffect, useContext, ReactNode, useCallback } from 'react';
import { 
  User as FirebaseUser,
  onAuthStateChanged,
  signOut,
  getIdToken 
} from 'firebase/auth';
import { auth } from '@/lib/firebase';

type FirebaseAuthContextType = {
  currentUser: FirebaseUser | null;
  isLoading: boolean;
  getToken: () => Promise<string | null>;
  logout: () => Promise<void>;
};

// Create context with default values
const FirebaseAuthContext = createContext<FirebaseAuthContextType | undefined>(undefined);

/**
 * Firebase Authentication Provider Component
 */
export function FirebaseAuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Listen for auth state changes when the component mounts
  useEffect(() => {
    console.log("Setting up Firebase auth listener");
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      console.log("Firebase auth state changed", user ? "User authenticated" : "No user");
      setCurrentUser(user);
      setIsLoading(false);
    }, (error) => {
      console.error("Firebase auth error:", error);
      setIsLoading(false);
    });

    // Clean up subscription on unmount
    return () => {
      console.log("Cleaning up Firebase auth listener");
      unsubscribe();
    };
  }, []);

  // Get the current user's ID token - memoized with useCallback
  const getToken = useCallback(async (): Promise<string | null> => {
    try {
      if (!currentUser) return null;
      return await getIdToken(currentUser);
    } catch (error) {
      console.error("Error getting ID token:", error);
      return null;
    }
  }, [currentUser]);

  // Log out the current user - memoized with useCallback
  const logout = useCallback(async (): Promise<void> => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Error signing out:", error);
      throw error;
    }
  }, []);

  // Create the context value object
  const value = {
    currentUser,
    isLoading,
    getToken,
    logout
  };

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
  const context = useContext(FirebaseAuthContext);
  
  if (context === undefined) {
    throw new Error('useFirebaseAuth must be used within a FirebaseAuthProvider');
  }
  
  return context;
}