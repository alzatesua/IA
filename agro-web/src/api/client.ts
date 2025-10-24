// src/api/client.ts
import axios, { AxiosError, AxiosRequestConfig, InternalAxiosRequestConfig } from "axios";

/* ================= Helpers de tokens ================= */
type Tokens = { access: string; refresh: string };

const ACCESS_KEY = "token";
const REFRESH_KEY = "refresh";

export function getTokens(): Tokens | null {
  const access = localStorage.getItem(ACCESS_KEY) || "";
  const refresh = localStorage.getItem(REFRESH_KEY) || "";
  if (!access || !refresh) return null;
  return { access, refresh };
}

export function setTokens(tokens: Partial<Tokens>) {
  if (tokens.access) localStorage.setItem(ACCESS_KEY, tokens.access);
  if (tokens.refresh) localStorage.setItem(REFRESH_KEY, tokens.refresh);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

/* ================= Axios instance ================= */
const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8001/api",
  timeout: 15000,
  withCredentials: false, // JWT no necesita cookies
});

/* ====== Request: añade Authorization ====== */
client.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const access = localStorage.getItem(ACCESS_KEY);
  if (access) {
    config.headers.Authorization = `Bearer ${access}`;
  }
  // Asegura JSON por defecto
  if (!config.headers["Content-Type"]) {
    config.headers["Content-Type"] = "application/json";
  }
  return config;
});

/* ====== Auto-refresh cuando hay 401 ====== */
let isRefreshing = false;
let queue: Array<(token: string | null) => void> = [];

async function refreshAccessToken(): Promise<string | null> {
  const refresh = localStorage.getItem(REFRESH_KEY);
  if (!refresh) return null;

  try {
    const res = await axios.post(
      // OJO: usar la misma baseURL
      (import.meta.env.VITE_API_URL || "http://localhost:8001/api") + "/auth/refresh/",
      { refresh },
      { timeout: 10000 }
    );
    const newAccess = res.data?.access as string;
    if (newAccess) setTokens({ access: newAccess });
    return newAccess || null;
  } catch {
    return null;
  }
}

function processQueue(newToken: string | null) {
  queue.forEach((cb) => cb(newToken));
  queue = [];
}

client.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const original = error.config as AxiosRequestConfig & { _retry?: boolean };

    // Si no es 401 o ya reintentamos, rechaza
    if (error.response?.status !== 401 || original?._retry) {
      return Promise.reject(error);
    }

    // Marca para evitar loops
    original._retry = true;

    // Si ya hay un refresh en progreso, espera en la cola
    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        queue.push((newToken) => {
          if (!newToken) {
            reject(error);
            return;
          }
          if (original.headers) {
            (original.headers as any).Authorization = `Bearer ${newToken}`;
          }
          resolve(client(original));
        });
      });
    }

    // Inicia refresh
    isRefreshing = true;

    const newToken = await refreshAccessToken();
    isRefreshing = false;
    processQueue(newToken);

    if (!newToken) {
      clearTokens();
      // Opcional: redirigir a login
      // window.location.href = "/login";
      return Promise.reject(error);
    }

    // Reintenta petición original con el nuevo token
    if (original.headers) {
      (original.headers as any).Authorization = `Bearer ${newToken}`;
    }
    return client(original);
  }
);

export default client;
