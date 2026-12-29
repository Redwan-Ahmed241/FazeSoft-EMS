import { pageCache } from "../utils/pageCache";
import { toast } from "sonner@2.0.3";
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { authApi } from '../api/auth';

export type UserRole = 'hr' | 'candidate' | 'admin' | 'employee';

export interface User {
  email: string;
  name?: string;
  id?: string;
  role: UserRole;
  role_name?: string;
  role_desc?: string;
  phone?: string;
  location?: string;
  job_title?: string;
  bio?: string;
  avatar?: string;
  department?: string;
  employee_id?: string;
  joining_date?: string;
  employment_status?: string;
  dob?: string;
  blood_group?: string;
  permanent_address?: string;
  address?: string;
  tin?: string;
  bank_account_no?: string;
  nid_no?: string;
  fathers_name?: string;
  mothers_name?: string;
  emergency_contact?: string;
  date_of_exit?: string;
  last_salary?: string;
  permissions?: string[];
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login:  (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, name: string) => Promise<{ needsVerification: boolean }>;
  logout: () => void;
  updateProfile: (updatedData: Partial<User>) => Promise<void>;
  pendingVerification: boolean;
  pendingEmail: string;
  setPendingVerification: (val: boolean) => void;
  setPendingEmail: (email: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ─────────────────────────────────────────────────────────────
//  FastAPI backend auth — the single source of truth.
//  JWT tokens issued by the backend (/api/auth/*) are stored in
//  localStorage so apiClient can authenticate /api/* calls.
// ─────────────────────────────────────────────────────────────

const LS_USER = 'fazemate_user';

// Backend role names → the four roles the UI knows. Unknown roles get the
// least-privileged staff view; the server enforces the real permissions.
function toUiRole(role: string): UserRole {
  const r = (role || '').trim().toLowerCase();
  if (['admin', 'cto', 'head_of_operations'].includes(r)) return 'admin';
  if (['hr', 'hr_manager'].includes(r)) return 'hr';
  if (!r || r === 'candidate') return 'candidate';
  return 'employee';
}

function toUser(u: {
  id: string;
  email: string;
  full_name?: string | null;
  role: string;
  role_name?: string | null;
  role_desc?: string | null;
  phone?: string | null;
  location?: string | null;
  job_title?: string | null;
  bio?: string | null;
  avatar?: string | null;
  permissions?: string[];
}): User {
  return {
    id: u.id,
    email: u.email,
    name: u.full_name || '',
    role: toUiRole(u.role_name || u.role),
    role_name: u.role_name || u.role || '',
    role_desc: u.role_desc || '',
    phone: u.phone || '',
    location: u.location || '',
    job_title: u.job_title || '',
    bio: u.bio || '',
    avatar: u.avatar || '',
    department: '',
    employee_id: '',
    joining_date: '',
    employment_status: 'Active',
    permissions: u.permissions || [],
  };
}

async function backendLogin(email: string, password: string): Promise<User> {
  const data = await authApi.login({ email, password });
  // Store the JWT so apiClient/backend calls are authenticated
  localStorage.setItem('token', data.access_token);
  const u = toUser(data.user);
  localStorage.setItem(LS_USER, JSON.stringify(u));
  return u;
}

async function backendSignup(
  email: string,
  password: string,
  name: string
): Promise<User> {
  const data = await authApi.signup({ email, password, full_name: name });
  localStorage.setItem('token', data.access_token);
  const u = toUser(data.user);
  localStorage.setItem(LS_USER, JSON.stringify(u));
  return u;
}

// ── Provider ──────────────────────────────────────────────────
export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser]       = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingVerification, setPendingVerification] = useState(false);
  const [pendingEmail, setPendingEmail] = useState('');

  // Restore session from localStorage and refresh from backend
  useEffect(() => {
    const stored = localStorage.getItem(LS_USER);
    const token = localStorage.getItem('token');
    if (stored && token) {
      // Show the saved user straight away. The server still checks every request,
      // and apiClient sends an expired session to the login page.
      try {
        setUser(JSON.parse(stored));
        setIsLoading(false);
      } catch {
        localStorage.removeItem(LS_USER);
      }
      // Roles can change and tokens expire: confirm with the server.
      authApi.me()
        .then((me) => {
          // Signed out or switched account while this was in flight.
          if (localStorage.getItem('token') !== token) return;
          const fresh = toUser(me);
          localStorage.setItem(LS_USER, JSON.stringify(fresh));
          setUser(fresh);
        })
        .catch((err) => console.warn('Could not refresh session:', err))
        .finally(() => setIsLoading(false));
      return;
    }
    localStorage.removeItem(LS_USER);
    setIsLoading(false);
  }, []);

  const login = async (email: string, password: string) => {
    const u = await backendLogin(email, password);
    setUser(u);
  };

  const signup = async (email: string, password: string, name: string) => {
    const u = await backendSignup(email, password, name);
    toast.info("We sent a verification link to your email.");
    setUser(u);
    return { needsVerification: false };
  };

  const logout = () => {
    pageCache.clear();
    setUser(null);
    localStorage.removeItem(LS_USER);
    localStorage.removeItem('token');
  };

  const updateProfile = async (updatedData: Partial<User>) => {
    if (!user) return;
    const newCtxUser = { ...user, ...updatedData };
    setUser(newCtxUser);
    localStorage.setItem(LS_USER, JSON.stringify(newCtxUser));
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      isAuthenticated: !!user, 
      isLoading, 
      login, 
      signup, 
      logout, 
      updateProfile,
      pendingVerification,
      pendingEmail,
      setPendingVerification,
      setPendingEmail
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
