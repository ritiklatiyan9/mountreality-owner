import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [staff, setStaff] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);

  /**
   * Effective Owner Panel permissions (spec §02). Used only to tidy the UI —
   * every route is enforced server-side, so a stale or missing list can never
   * grant access it shouldn't.
   */
  const loadAccess = useCallback(async () => {
    try {
      const access = await api.get('/owner/me');
      setStaff(access.staff);
      setPermissions(access.permissions || []);
    } catch {
      setStaff(null);
      setPermissions([]);
    }
  }, []);

  useEffect(() => {
    if (!localStorage.getItem('ownerToken')) {
      setLoading(false);
      return;
    }
    api.get('/auth/me')
      .then(async ({ user: u }) => {
        if (u?.role === 'owner') {
          setUser(u);
          await loadAccess();
        } else {
          localStorage.removeItem('ownerToken');
        }
      })
      .catch(() => localStorage.removeItem('ownerToken'))
      .finally(() => setLoading(false));
  }, [loadAccess]);

  /** Shared tail for both password-only and MFA-completed sign-ins. */
  const establishSession = useCallback(async (data) => {
    if (data.user?.role !== 'owner') {
      throw new Error('This panel is for the platform owner only.');
    }
    localStorage.setItem('ownerToken', data.accessToken);
    setUser(data.user);
    await loadAccess();
    return data.user;
  }, [loadAccess]);

  /**
   * Password step. When the account has MFA on, the server returns a pending token
   * instead of credentials; the caller then collects the emailed code.
   * @returns {{ mfaRequired: true, … } | { mfaRequired: false, user }}
   */
  const login = useCallback(async (email, password) => {
    const data = await api.post('/auth/login', { email, password });
    if (data.mfa_required) {
      return {
        mfaRequired: true,
        pendingToken: data.pending_token,
        sentTo: data.sent_to,
        expiresInMinutes: data.expires_in_minutes,
      };
    }
    return { mfaRequired: false, user: await establishSession(data) };
  }, [establishSession]);

  /** Second step: exchange the pending token plus the emailed code for a session. */
  const verifyMfa = useCallback(async (pendingToken, otp) => {
    const data = await api.post('/auth/mfa/verify', { pending_token: pendingToken, otp });
    return establishSession(data);
  }, [establishSession]);

  const resendMfa = useCallback(
    (pendingToken) => api.post('/auth/mfa/resend', { pending_token: pendingToken }),
    []
  );

  const logout = useCallback(async () => {
    try { await api.post('/auth/logout', {}); } catch { /* token cleared regardless */ }
    localStorage.removeItem('ownerToken');
    setUser(null);
    setStaff(null);
    setPermissions([]);
  }, []);

  /** True when the signed-in staff member holds every listed permission. */
  const can = useCallback(
    (...keys) => keys.every((k) => permissions.includes(k)),
    [permissions]
  );

  return (
    <AuthContext.Provider value={{
      user, staff, permissions, can, loading,
      login, verifyMfa, resendMfa, logout, reloadAccess: loadAccess,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
