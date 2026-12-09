import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import { authApi, getStoredToken, setStoredToken } from '../lib/api';
import { disconnectSocket } from '../lib/socket';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  updateProfile: (payload: {
    name?: string;
    currentPassword?: string;
    newPassword?: string;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [isLoading, setIsLoading] = useState<boolean>(() => Boolean(getStoredToken()));

  const logout = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    disconnectSocket();
  }, []);

  const refreshProfile = useCallback(async () => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const { user: profile } = await authApi.getProfile();
      setUser(profile);
    } catch {
      logout();
    } finally {
      setIsLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
      toast.error('Your session expired. Please sign in again.');
    };
    window.addEventListener('cadence:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('cadence:unauthorized', handleUnauthorized);
  }, [logout]);

  const login = async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
    toast.success(`Welcome back, ${res.user.name.split(' ')[0]}!`);
  };

  const register = async (name: string, email: string, password: string) => {
    const res = await authApi.register({ name, email, password });
    setStoredToken(res.token);
    setToken(res.token);
    setUser(res.user);
    toast.success('Account created! Welcome to Cadence.');
  };

  const updateProfile = async (payload: {
    name?: string;
    currentPassword?: string;
    newPassword?: string;
  }) => {
    const res = await authApi.updateProfile(payload);
    setUser((prev) => (prev ? { ...prev, ...res.user } : res.user));
    toast.success('Profile updated successfully.');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        login,
        register,
        logout,
        refreshProfile,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

