import axios from "axios";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8787",
  timeout: 12000,
});
api.interceptors.request.use((c) => {
  if (sessionStorage.token)
    c.headers.Authorization = "Bearer " + sessionStorage.token;
  return c;
});
api.interceptors.response.use(
  (r) => r,
  (e) => {
    if (e.response?.status === 401 && sessionStorage.token) {
      sessionStorage.removeItem("token");
      location.reload();
    }
    return Promise.reject(
      new Error(
        e.response?.data?.error?.message ||
          "Connection unavailable. Please try again.",
      ),
    );
  },
);
