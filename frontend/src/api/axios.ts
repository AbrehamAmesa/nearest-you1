import axios from 'axios';

let tokenProvider: (() => Promise<string | null>) | null = null;
export const setApiTokenProvider = (provider: () => Promise<string | null>) => {
  tokenProvider = provider;
};

const defaultVercelApiBase =
  typeof window !== 'undefined' && window.location.hostname.endsWith('vercel.app')
    ? 'https://nearest-you-backend.onrender.com'
    : '';

const JS_MAX_SAFE_INT_BIG = 9007199254740991n;

export function safeParseJsonWithLargeIds<T = unknown>(raw: string): T {
  const sanitized = raw.replace(
    /("(?:\\.|[^"\\])*")|(:[\s]*|\[[\s]*|,[\s]*)(-?\d{16,})(?=[\s,\]\}])/g,
    (full, strLit: string | undefined, prefix: string | undefined, numToken: string | undefined) => {
      if (strLit !== undefined) return strLit;
      if (!numToken) return full;
      try {
        const val = BigInt(numToken);
        if (val > JS_MAX_SAFE_INT_BIG || val < -JS_MAX_SAFE_INT_BIG) {
          return `${prefix}"${numToken}"`;
        }
      } catch {
        // leave untouched if BigInt parsing fails
      }
      return full;
    }
  );
  return JSON.parse(sanitized) as T;
}

const api = axios.create({
  baseURL: (import.meta.env.VITE_API_BASE_URL || defaultVercelApiBase).replace(/\/+$/, ''),
  headers: { 'Content-Type': 'application/json' },
  timeout: 90000,
  transformResponse: [
    (data) => {
      if (typeof data !== 'string') return data;
      const trimmed = data.trim();
      if (!trimmed) return data;
      try {
        return safeParseJsonWithLargeIds(trimmed);
      } catch {
        return data;
      }
    },
  ],
});

api.interceptors.request.use(async (config) => {
  if (tokenProvider && !config.headers.Authorization) {
    const token = await tokenProvider();
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isTimeoutOrNetwork =
      error?.code === 'ECONNABORTED' ||
      error?.code === 'ETIMEDOUT' ||
      error?.code === 'ERR_NETWORK' ||
      /timeout/i.test(String(error?.message || '')) ||
      (!error?.response && /network error/i.test(String(error?.message || '')));

    const responseData = error?.response?.data;
    const status = error?.response?.status;
    if (isTimeoutOrNetwork) {
      error.message = 'Connection error. Unable to reach the server right now. Please try again.';
    } else if (typeof responseData === 'string' && /<(?:!doctype|html|head|body)\b/i.test(responseData)) {
      error.message = status
        ? `Backend service unavailable (HTTP ${status}).`
        : 'Backend service unavailable.';
    } else if (responseData && typeof responseData === 'object') {
      const apiMsg = responseData.error || responseData.message;
      if (typeof apiMsg === 'string' && apiMsg.trim()) {
        error.message = apiMsg.trim();
      }
    }

    console.warn('API response error:', status || 'NETWORK', error.message);
    return Promise.reject(error);
  }
);

export default api;
