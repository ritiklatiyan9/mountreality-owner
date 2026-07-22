import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!localStorage.getItem('ownerToken')) {
      setLoading(false);
      return;
    }
    api.get('/auth/me')
      .then(({ user: u }) => {
        if (u?.role === 'owner') setUser(u);
        else localStorage.removeItem('ownerToken');
      })
      .catch(() => localStorage.removeItem('ownerToken'))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await api.post('/auth/login', { email, password });
    if (data.user?.role !== 'owner') {
      throw new Error('This panel is for the platform owner only.');
    }
    localStorage.setItem('ownerToken', data.accessToken);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try { await api.post('/auth/logout', {}); } catch { /* token cleared regardless */ }
    localStorage.removeItem('ownerToken');
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
