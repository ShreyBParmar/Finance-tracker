import axios from "axios";

function resolveApiBaseUrl() {
  const raw = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");
  if (!raw) return "/api/v1";
  if (raw.startsWith("http") && !raw.endsWith("/api/v1")) {
    return `${raw}/api/v1`;
  }
  return raw;
}

const API_BASE_URL = resolveApiBaseUrl();

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("fintrack_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const currentPath = window.location.pathname;
      if (!["/login", "/register", "/forgot-password"].includes(currentPath)) {
        localStorage.removeItem("fintrack_token");
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(error, fallback = "Something went wrong") {
  const data = error?.response?.data;
  if (!data) return error?.message || fallback;
  if (Array.isArray(data.errors) && data.errors.length > 0) {
    return data.errors.map((e) => `${e.field ? `${e.field}: ` : ""}${e.message}`).join(", ");
  }
  if (typeof data.detail === "string") return data.detail;
  return fallback;
}
