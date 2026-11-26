import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { useLocation } from "wouter";
import { User, getMe, setAuthTokenGetter } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (token: string, user: User, redirectTo?: string) => void;
  logout: () => void;
  refreshUser: () => Promise<User>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Wire up the auth token getter once at module level so all API calls include JWT
setAuthTokenGetter(() => localStorage.getItem("yookpay_token"));

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("yookpay_token"));
  const [isLoading, setIsLoading] = useState(true);
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem("yookpay_token");
      if (storedToken) {
        setToken(storedToken);
        try {
          const fetchedUser = await getMe();
          setUser(fetchedUser);
        } catch {
          localStorage.removeItem("yookpay_token");
          setToken(null);
          setUser(null);
        }
      }
      setIsLoading(false);
    };

    initAuth();
  }, []);

  useEffect(() => {
    const handleMaintenance = () => {
      localStorage.removeItem("yookpay_token");
      setToken(null);
      setUser(null);
      queryClient.clear();
      setLocation("/maintenance");
    };

    window.addEventListener("yookpay:maintenance", handleMaintenance);
    return () => window.removeEventListener("yookpay:maintenance", handleMaintenance);
  }, [queryClient, setLocation]);

  const login = (newToken: string, newUser: User, redirectTo?: string) => {
    localStorage.setItem("yookpay_token", newToken);
    setToken(newToken);
    setUser(newUser);
    setLocation(
      redirectTo ??
        ((newUser as User & { role?: string }).role === "ADMIN" ? "/admin" : "/dashboard"),
    );
  };

  const logout = () => {
    localStorage.removeItem("yookpay_token");
    setToken(null);
    setUser(null);
    queryClient.clear();
    setLocation("/login");
  };

  const refreshUser = async () => {
    const fetchedUser = await getMe();
    setUser(fetchedUser);
    return fetchedUser;
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
