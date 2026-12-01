import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiClient } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [theme, setThemeState] = useState(() => localStorage.getItem("fintrack_theme") || "light");

  const applyTheme = useCallback((nextTheme) => {
    const resolved = nextTheme === "dark" ? "dark" : "light";
    setThemeState(resolved);
    localStorage.setItem("fintrack_theme", resolved);
    if (resolved === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, []);

  useEffect(() => {
    applyTheme(theme);
  }, [applyTheme, theme]);

  const fetchMe = useCallback(async () => {
    const token = localStorage.getItem("fintrack_token");
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { data } = await apiClient.get("/auth/me");
      setUser(data);
      if (data?.theme) {
        applyTheme(data.theme);
      }
    } catch {
      localStorage.removeItem("fintrack_token");
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [applyTheme]);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  const login = async (credentials) => {
    const { data } = await apiClient.post("/auth/login", credentials);
    localStorage.setItem("fintrack_token", data.access_token);
    setUser(data.user);
    if (data.user?.theme) applyTheme(data.user.theme);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await apiClient.post("/auth/register", payload);
    localStorage.setItem("fintrack_token", data.access_token);
    setUser(data.user);
    if (data.user?.theme) applyTheme(data.user.theme);
    return data.user;
  };

  const logout = async () => {
    try {
      await apiClient.post("/auth/logout");
    } catch {
      // Ignore network errors on stateless logout
    } finally {
      localStorage.removeItem("fintrack_token");
      setUser(null);
    }
  };

  const toggleTheme = async () => {
    const next = theme === "dark" ? "light" : "dark";
    applyTheme(next);
    if (user) {
      try {
        const { data } = await apiClient.put("/settings/preferences", { theme: next });
        setUser(data);
      } catch {
        // Keep local preference even if sync fails
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        theme,
        applyTheme,
        toggleTheme,
        login,
        register,
        logout,
        refreshUser: fetchMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
