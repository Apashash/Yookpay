import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { useLocation } from "wouter";
import { User, customFetch, getMe, resetCsrfToken } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { shouldRedirectToMaintenance } from "@/lib/maintenance-navigation";
import { toast } from "@/hooks/use-toast";

type LogoutOptions = {
  serverAlreadyRevoked?: boolean;
};

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (user: User, redirectTo?: string) => void;
  logout: (options?: LogoutOptions) => Promise<boolean>;
  refreshUser: () => Promise<User>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [location, setLocation] = useLocation();
  const queryClient = useQueryClient();

  useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem("yookpay_token");
      if (storedToken) {
        try {
          const migrated = await customFetch<{ user: User }>("/api/auth/session/migrate", {
            method: "POST",
            headers: { Authorization: `Bearer ${storedToken}` },
            body: "{}",
          });
          setUser(migrated.user);
          setToken("cookie-session");
        } catch {
          setUser(null);
          setToken(null);
        } finally {
          localStorage.removeItem("yookpay_token");
        }
      } else {
        try {
          const fetchedUser = await getMe({ cache: "no-store" });
          setUser(fetchedUser);
          setToken("cookie-session");
        } catch {
          setToken(null);
          setUser(null);
        }
      }
      setIsLoading(false);
    };

    initAuth();
  }, []);

  useEffect(() => {
    const handleMaintenance = (event: Event) => {
      localStorage.removeItem("yookpay_token");
      setToken(null);
      setUser(null);
      resetCsrfToken();
      const requestUrl = (event as CustomEvent<{ url?: string }>).detail?.url;
      if (shouldRedirectToMaintenance(location, requestUrl)) {
        queryClient.clear();
        setLocation("/maintenance");
      } else {
        queryClient.removeQueries({
          predicate: (query) =>
            query.queryKey.length !== 1 || query.queryKey[0] !== "maintenance-status",
        });
      }
    };

    window.addEventListener("yookpay:maintenance", handleMaintenance);
    return () => window.removeEventListener("yookpay:maintenance", handleMaintenance);
  }, [location, queryClient, setLocation]);

  const login = (newUser: User, redirectTo?: string) => {
    localStorage.removeItem("yookpay_token");
    setToken("cookie-session");
    setUser(newUser);
    setLocation(
      redirectTo ??
        ((newUser as User & { role?: string }).role === "ADMIN" ? "/admin" : "/dashboard"),
    );
  };

  const logout = async (options: LogoutOptions = {}): Promise<boolean> => {
    if (!options.serverAlreadyRevoked) {
      try {
        await customFetch("/api/auth/logout", { method: "POST", body: "{}" });
      } catch {
        toast({
          variant: "destructive",
          title: "Déconnexion non confirmée",
          description: "La session n’a pas pu être révoquée. Vous restez connecté ; réessayez.",
        });
        return false;
      }
    }

    localStorage.removeItem("yookpay_token");
    resetCsrfToken();
    setToken(null);
    setUser(null);
    queryClient.clear();
    setLocation("/login");
    return true;
  };

  const refreshUser = async () => {
    const fetchedUser = await getMe({ cache: "no-store" });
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
