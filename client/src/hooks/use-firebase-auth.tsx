import { createContext, useState, useEffect, useContext, ReactNode } from 'react';
import { 
  User as FirebaseUser,
  onAuthStateChanged
} from 'firebase/auth';
import { auth } from '@/lib/firebase';

type FirebaseAuthContextType = {
  currentUser: FirebaseUser | null;
  isLoading: boolean;
};

const FirebaseAuthContext = createContext<FirebaseAuthContextType>({
  currentUser: null,
  isLoading: true,
});

export function FirebaseAuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <FirebaseAuthContext.Provider value={{ currentUser, isLoading }}>
      {children}
    </FirebaseAuthContext.Provider>
  );
}

export function useFirebaseAuth() {
  return useContext(FirebaseAuthContext);
}