import React, { createContext, useContext, useEffect, ReactNode } from 'react';
import { useAppStore, useAppActions } from '../store';
// Removed backend dependency - using localStorage only

// Use the User type from the store
import { User } from '../store';

// Removed unused interfaces - using store types

interface UserContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  register: (name: string, email: string, password: string, phone?: string) => Promise<void>;
  updateProfile: (userData: Partial<User>) => Promise<void>;
  refreshUser: () => Promise<void>;
  isAuthenticated: boolean;
}

const UserContext = createContext<UserContextType | null>(null);

export const UserProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { user, isLoading, setUser, setLoading, setAuthenticated, logout: logoutAction } = useAppStore();
  const { setUser: setStoreUser, setAuthenticated: setStoreAuthenticated, logout: clearStore } = useAppActions();
  
  // Check for existing authentication on mount
  useEffect(() => {
    const token = localStorage.getItem('authToken');
    if (token) {
      setStoreAuthenticated(true);
    }
  }, [setStoreAuthenticated]);

  const login = async (email: string, password: string) => {
    try {
      setLoading(true);
      // This will be handled by the login mutation hook
      // The actual login logic is now in the components using useLogin hook
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      localStorage.removeItem('authToken');
      clearStore();
      setStoreAuthenticated(false);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const register = async (name: string, email: string, password: string, phone?: string) => {
    try {
      setLoading(true);
      // This will be handled by the register mutation hook
      // The actual registration logic is now in the components using useRegister hook
    } catch (error) {
      console.error('Registration error:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const updateProfile = async (userData: Partial<User>) => {
    try {
      if (user) {
        setStoreUser({ ...user, ...userData } as User);
      }
    } catch (error) {
      console.error('Update profile error:', error);
      throw error;
    }
  };

  const refreshUser = async () => {
    try {
      // This will be handled by the useUserQuery hook
      // The actual user fetching logic is now in the components using useUser hook
    } catch (error) {
      console.error('Refresh user error:', error);
      throw error;
    }
  };

  return (
    <UserContext.Provider value={{
      user,
      loading: isLoading,
      login,
      logout,
      register,
      updateProfile,
      refreshUser,
      isAuthenticated: !!user,
    }}>
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
};