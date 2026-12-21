import { create } from "zustand";
import type { AuthSession, AuthUser, UserProfile } from "../types/auth";

interface AuthState {
  accessToken: string | null;
  user: AuthUser | UserProfile | null;
  setSession: (session: AuthSession) => void;
  updateTokens: (session: AuthSession) => void;
  setUser: (user: UserProfile) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  setSession: (session) =>
    set({
      accessToken: session.accessToken,
      user: session.user,
    }),
  updateTokens: (session) =>
    set({
      accessToken: session.accessToken,
      user: session.user,
    }),
  setUser: (user) => set({ user }),
  clearSession: () => set({ accessToken: null, user: null }),
}));
