import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';
import {
  listenForSessionChanges,
  restoreAdminSession,
  setSessionLostHandler,
  startAdminSessionKeeper,
  stopAdminSessionKeeper,
} from '../services/apiClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(() => authService.getCurrentUser());
  const [isLoading, setIsLoading] = useState(false);
  // A saved tab session opens the portal at once. The cookie refresh runs behind it.
  const [isRestoring, setIsRestoring] = useState(!authService.getCurrentUser());

  useEffect(() => {
    let live = true;
    setSessionLostHandler(() => {
      if (live) setCurrentUser(null);
    });
    restoreAdminSession()
      .then((user) => {
        if (!live) return;
        if (user) setCurrentUser(user);
        else if (!authService.getCurrentUser()) setCurrentUser(null);
      })
      .finally(() => {
        if (live) setIsRestoring(false);
      });

    const stopListening = listenForSessionChanges((type) => {
      if (!live) return;
      if (type === 'signed-out') {
        setCurrentUser(null);
        return;
      }
      if (type === 'signed-in') {
        restoreAdminSession().then((user) => {
          if (live) setCurrentUser(user || null);
        });
      }
    });

    return () => {
      live = false;
      setSessionLostHandler(null);
      stopAdminSessionKeeper();
      stopListening();
    };
  }, []);

  useEffect(() => {
    if (currentUser) startAdminSessionKeeper();
    else stopAdminSessionKeeper();
  }, [currentUser]);

  const login = async (email, password) => {
    setIsLoading(true);
    try {
      const result = await authService.login(email, password);
      if (result.success) {
        setCurrentUser(result.data?.user ? { ...result.data.user, role: result.data.user.role || 'super_admin' } : authService.getCurrentUser());
        return { success: true };
      }
      return { success: false, error: result.error?.message || 'Login failed' };
    } finally {
      setIsLoading(false);
    }
  };

  const forgotPassword = async (email) => {
    return authService.forgotPassword(email);
  };

  const logout = async () => {
    setCurrentUser(null);
    await authService.logout();
    setCurrentUser(null);
  };

  const isAdmin = !!currentUser;

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isLoading,
        isRestoring,
        login,
        forgotPassword,
        logout,
        isAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
