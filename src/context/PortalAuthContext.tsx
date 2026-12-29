import { pageCache } from "../utils/pageCache";
import { toast } from "sonner@2.0.3";
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { portalRequest, portalToken, PortalError } from '../api/portal';
import type { Token, UserOut } from '../types/auth';

export interface PortalCandidate {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  skills: string;
}

interface PortalAuthContextType {
  candidate: PortalCandidate | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (fullName: string, email: string, password: string, phone?: string, location?: string, skills?: string) => Promise<void>;
  logout: () => void;
  updateProfile: (updatedData: Partial<Omit<PortalCandidate, 'id' | 'email'>>) => Promise<void>;
}

const PortalAuthContext = createContext<PortalAuthContextType | undefined>(undefined);

const toCandidate = (u: UserOut): PortalCandidate => ({
  id: u.id,
  fullName: u.full_name || u.email,
  email: u.email,
  phone: u.phone || '',
  location: u.location || '',
  skills: u.skills || '',
});

export const PortalAuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [candidate, setCandidate] = useState<PortalCandidate | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Keys written by the old direct-to-database portal, incl. stored passwords.
    ['fazemate_portal_candidate_session_id', 'fazemate_portal_candidate_user', 'fazemate_portal_candidates']
      .forEach((key) => localStorage.removeItem(key));

    if (!portalToken.get()) {
      setIsLoading(false);
      return;
    }
    portalRequest<UserOut>('GET', '/auth/me')
      .then((u) => setCandidate(toCandidate(u)))
      .catch((err) => {
        // Keep the token on a network or server error; drop it only if rejected.
        if (err instanceof PortalError && err.status === 401) portalToken.clear();
        console.error('Error restoring portal session:', err);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const startSession = (data: Token) => {
    portalToken.set(data.access_token);
    setCandidate(toCandidate(data.user));
  };

  const login = async (email: string, password: string) => {
    startSession(await portalRequest<Token>('POST', '/auth/login', { email, password }, null));
  };

  const signup = async (fullName: string, email: string, password: string, phone = '', location = '', skills = '') => {
    startSession(
      await portalRequest<Token>('POST', '/auth/signup', { email, password, full_name: fullName }, null)
    );
    // The account exists now. A failed profile save must not look like a failed signup.
    try {
      const saved = await portalRequest<UserOut>('PUT', '/auth/me', { phone, location, skills });
      setCandidate(toCandidate(saved));
    } catch (err) {
      console.error('Profile details were not saved:', err);
      toast.warning("Your account is ready, but your profile details were not saved. Add them from your profile.");
    }
    toast.info("We sent a verification link to your email.");
  };

  const logout = () => {
    setCandidate(null);
    portalToken.clear();
    pageCache.clear();
  };

  const updateProfile = async (updatedData: Partial<Omit<PortalCandidate, 'id' | 'email'>>) => {
    if (!candidate) return;
    const { fullName, ...rest } = updatedData;
    const saved = await portalRequest<UserOut>('PUT', '/auth/me', { ...rest, full_name: fullName });
    setCandidate(toCandidate(saved));
  };

  return (
    <PortalAuthContext.Provider value={{
      candidate,
      isAuthenticated: !!candidate,
      isLoading,
      login,
      signup,
      logout,
      updateProfile
    }}>
      {children}
    </PortalAuthContext.Provider>
  );
};

export const usePortalAuth = () => {
  const context = useContext(PortalAuthContext);
  if (!context) throw new Error('usePortalAuth must be used within a PortalAuthProvider');
  return context;
};
