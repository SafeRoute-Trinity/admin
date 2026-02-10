import { useState, useCallback, type ReactNode } from 'react';
import type { AdminUser, AuthState, LoginCredentials } from '../types';
import { MOCK_CREDENTIALS } from './authUtils';
import { AuthContext } from './authCore';

export { useAuth } from './authCore';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() => {
    const stored = sessionStorage.getItem('admin_user');
    if (stored) {
      return { user: JSON.parse(stored), isAuthenticated: true, isLoading: false };
    }
    return { user: null, isAuthenticated: false, isLoading: false };
  });

  const login = useCallback(async (credentials: LoginCredentials): Promise<boolean> => {
    setState(prev => ({ ...prev, isLoading: true }));

    // Mock auth — swap this for a real API call later
    if (
      credentials.username === MOCK_CREDENTIALS.username &&
      credentials.password === MOCK_CREDENTIALS.password
    ) {
      const user: AdminUser = { id: '1', username: credentials.username };
      sessionStorage.setItem('admin_user', JSON.stringify(user));
      setState({ user, isAuthenticated: true, isLoading: false });
      return true;
    }

    setState(prev => ({ ...prev, isLoading: false }));
    return false;
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem('admin_user');
    setState({ user: null, isAuthenticated: false, isLoading: false });
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
