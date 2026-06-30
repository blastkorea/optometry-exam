import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { User } from '../types';
import { supabase } from '../lib/supabase';

interface AuthContextType {
  user: User | null;
  login: (id: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  isAuthenticated: boolean;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ success: boolean; error?: string }>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = sessionStorage.getItem('optics_user');
    return saved ? JSON.parse(saved) : null;
  });

  const login = useCallback(async (id: string, password: string): Promise<{ success: boolean; error?: string }> => {
    const { data, error } = await supabase
      .from('users')
      .select('id, name, role, password, status')
      .eq('id', id)
      .maybeSingle();

    if (error || !data) {
      return { success: false, error: '등록되지 않은 학번이거나 비밀번호가 틀렸습니다.' };
    }

    if (data.password !== password) {
      return { success: false, error: '등록되지 않은 학번이거나 비밀번호가 틀렸습니다.' };
    }

    if (data.status === '졸업') {
      return { success: false, error: '졸업 처리된 계정입니다. 교수에게 문의하세요.' };
    }

    const authenticatedUser: User = {
      id: data.id,
      name: data.name,
      role: data.role as User['role'],
      password: data.password,
      status: data.status as User['status'],
    };
    setUser(authenticatedUser);
    sessionStorage.setItem('optics_user', JSON.stringify(authenticatedUser));
    return { success: true };
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    sessionStorage.removeItem('optics_user');
  }, []);

  const changePassword = useCallback(async (
    currentPassword: string,
    newPassword: string,
  ): Promise<{ success: boolean; error?: string }> => {
    if (!user) return { success: false, error: '로그인이 필요합니다.' };

    // Verify current password against DB
    const { data } = await supabase
      .from('users')
      .select('password')
      .eq('id', user.id)
      .maybeSingle();

    if (!data || data.password !== currentPassword) {
      return { success: false, error: '현재 비밀번호가 올바르지 않습니다.' };
    }

    const { error } = await supabase
      .from('users')
      .update({ password: newPassword })
      .eq('id', user.id);

    if (error) return { success: false, error: '비밀번호 변경에 실패했습니다.' };

    const updated = { ...user, password: newPassword };
    setUser(updated);
    sessionStorage.setItem('optics_user', JSON.stringify(updated));
    return { success: true };
  }, [user]);

  const refreshUser = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('users')
      .select('id, name, role, password, status')
      .eq('id', user.id)
      .maybeSingle();
    if (data) {
      const updated: User = {
        id: data.id,
        name: data.name,
        role: data.role as User['role'],
        password: data.password,
        status: data.status as User['status'],
      };
      setUser(updated);
      sessionStorage.setItem('optics_user', JSON.stringify(updated));
    }
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, login, logout, isAuthenticated: !!user, changePassword, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
