import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "../lib/api";
import { AuthContext } from "./useAuth";

/*
 * El token de acceso vive solo en memoria (estado de React). El refresh token
 * se mantiene en una cookie HttpOnly emitida por la API, por lo que nunca se
 * expone a JavaScript ni se persiste en localStorage.
 */

// Evita peticiones duplicadas de arranque (React StrictMode monta el efecto
// dos veces en desarrollo).
let bootstrapPromise = null;
let refreshPromise = null;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [status, setStatus] = useState("loading");
  const tokenRef = useRef(null);
  const suppressSessionRef = useRef(false);

  const applySession = useCallback((session) => {
    if (suppressSessionRef.current) {
      return;
    }
    tokenRef.current = session.accessToken;
    setAccessToken(session.accessToken);
    setUser(session.user);
    setStatus("authenticated");
  }, []);

  const clearSession = useCallback(() => {
    tokenRef.current = null;
    setAccessToken(null);
    setUser(null);
    setStatus("anonymous");
  }, []);

  const refreshSession = useCallback(async () => {
    refreshPromise ??= apiRequest("/auth/refresh", { method: "POST" }).finally(() => {
      refreshPromise = null;
    });
    const session = await refreshPromise;
    applySession(session);
    return session;
  }, [applySession]);

  useEffect(() => {
    bootstrapPromise ??= apiRequest("/auth/refresh", { method: "POST" });
    let active = true;

    bootstrapPromise
      .then((session) => {
        if (active) {
          applySession(session);
        }
      })
      .catch(() => {
        if (active) {
          clearSession();
        }
      });

    return () => {
      active = false;
    };
  }, [applySession, clearSession]);

  const login = useCallback(
    async ({ email, password, captchaToken, captchaText }) => {
      const session = await apiRequest("/auth/login", {
        method: "POST",
        body: { email, password, captchaToken, captchaText },
      });
      suppressSessionRef.current = false;
      applySession(session);
      return session.user;
    },
    [applySession],
  );

  const register = useCallback(
    async ({ fullName, email, password, confirmPassword, captchaToken, captchaText }) => {
      const result = await apiRequest("/auth/register", {
        method: "POST",
        body: {
          fullName,
          email,
          password,
          confirmPassword,
          captchaToken,
          captchaText,
        },
      });
      return result.user;
    },
    [],
  );

  const logout = useCallback(async () => {
    suppressSessionRef.current = true;
    try {
      // Espera refrescos en curso para que no emitan una cookie nueva después
      // de revocar la sesión.
      await Promise.allSettled([bootstrapPromise, refreshPromise].filter(Boolean));
      await apiRequest("/auth/logout", { method: "POST" });
    } finally {
      clearSession();
    }
  }, [clearSession]);

  /**
   * Petición autenticada con reintento único: si el access token expiró,
   * renueva la sesión con la cookie HttpOnly y repite la operación.
   */
  const authFetch = useCallback(
    async (path, options = {}) => {
      try {
        return await apiRequest(path, { ...options, token: tokenRef.current });
      } catch (error) {
        if (error.status !== 401) {
          throw error;
        }
        const session = await refreshSession();
        return apiRequest(path, { ...options, token: session.accessToken });
      }
    },
    [refreshSession],
  );

  const value = useMemo(
    () => ({
      user,
      accessToken,
      status,
      isAuthenticated: status === "authenticated",
      login,
      register,
      logout,
      refreshSession,
      authFetch,
      hasRole: (role) => Boolean(user?.roles?.includes(role)),
    }),
    [user, accessToken, status, login, register, logout, refreshSession, authFetch],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
