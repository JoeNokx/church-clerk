import axios from "axios";

const publicHttp = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  withCredentials: false,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json"
  }
});

// Let axios set its own multipart boundary when sending FormData —
// the hard-coded JSON header would otherwise garble file uploads.
publicHttp.interceptors.request.use((config) => {
  if (config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  }
  return config;
});

export default publicHttp;
