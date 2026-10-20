const API_BASE = import.meta.env.VITE_API_URL;

export type PortalUser = {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'teacher' | 'student';
  grade?: string | null;
  subject?: string | null;
};

export type StaffRole = 'admin' | 'teacher';

export type StaffMember = {
  id: number;
  first_name: string;
  last_name: string;
  name: string;
  email: string;
  role: StaffRole;
  grade: string | null;
  subject: string | null;
  created_at?: string;
};

type TokenPair = {
  token: string;
  refreshToken: string;
  user?: PortalUser;
};

let refreshInFlight: Promise<boolean> | null = null;

function getToken() {
  return localStorage.getItem('edu_token');
}

function getRefreshToken() {
  return localStorage.getItem('edu_refresh_token');
}

export function getStoredUser(): PortalUser | null {
  const raw = localStorage.getItem('edu_user');
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PortalUser;
  } catch {
    return null;
  }
}

export function setSession(
  token: string,
  user: PortalUser,
  refreshToken?: string | null
) {
  localStorage.setItem('edu_token', token);
  localStorage.setItem('edu_user', JSON.stringify(user));
  if (refreshToken) {
    localStorage.setItem('edu_refresh_token', refreshToken);
  }
}

export function clearSession() {
  localStorage.removeItem('edu_token');
  localStorage.removeItem('edu_refresh_token');
  localStorage.removeItem('edu_user');
}

export function homePathForRole(role: PortalUser['role']) {
  if (role === 'admin') return '/admin';
  if (role === 'teacher') return '/teacher';
  return '/login';
}

async function parseResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { message?: string; error?: string };
  if (!res.ok) {
    const error = new Error(data.message || data.error || 'Request failed') as Error & {
      status?: number;
    };
    error.status = res.status;
    throw error;
  }
  return data;
}

function authHeaders(auth: boolean, withJson = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (withJson) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function assertApiBase() {
  if (!API_BASE) {
    throw new Error(
      'Portal API URL is not configured. Set VITE_API_URL in portal/.env (e.g. http://localhost:5000) and restart Vite.'
    );
  }
}

async function withNetworkError<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (err) {
    if (err instanceof TypeError && /fetch/i.test(err.message)) {
      throw new Error(
        `Cannot reach API at ${API_BASE || '(missing VITE_API_URL)'}. Is the backend running?`
      );
    }
    throw err;
  }
}

async function tryRefreshSession(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;

  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        assertApiBase();
        const res = await fetch(`${API_BASE}/api/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        const data = await parseResponse<TokenPair & { user: PortalUser }>(res);
        const user = data.user || getStoredUser();
        if (!user) {
          clearSession();
          return false;
        }
        setSession(data.token, user, data.refreshToken);
        return true;
      } catch {
        clearSession();
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
  }

  return refreshInFlight;
}

async function requestWithAuthRetry(
  path: string,
  init: RequestInit,
  auth: boolean
): Promise<Response> {
  assertApiBase();
  const res = await fetch(`${API_BASE}${path}`, init);

  if (!auth || res.status !== 401 || path.includes('/api/auth/')) {
    return res;
  }

  const refreshed = await tryRefreshSession();
  if (!refreshed) return res;

  const retryHeaders = new Headers(init.headers || {});
  const token = getToken();
  if (token) retryHeaders.set('Authorization', `Bearer ${token}`);

  return fetch(`${API_BASE}${path}`, { ...init, headers: retryHeaders });
}

export async function apiPost<T>(path: string, body: unknown, auth = false): Promise<T> {
  return withNetworkError(async () => {
    const res = await requestWithAuthRetry(
      path,
      {
        method: 'POST',
        headers: authHeaders(auth, true),
        body: JSON.stringify(body),
      },
      auth
    );
    return parseResponse<T>(res);
  });
}

export async function apiPut<T>(path: string, body: unknown, auth = true): Promise<T> {
  return withNetworkError(async () => {
    const res = await requestWithAuthRetry(
      path,
      {
        method: 'PUT',
        headers: authHeaders(auth, true),
        body: JSON.stringify(body),
      },
      auth
    );
    return parseResponse<T>(res);
  });
}

export async function apiDelete<T>(path: string, auth = true): Promise<T> {
  return withNetworkError(async () => {
    const res = await requestWithAuthRetry(
      path,
      {
        method: 'DELETE',
        headers: authHeaders(auth),
      },
      auth
    );
    return parseResponse<T>(res);
  });
}

export async function apiUpload<T>(
  path: string,
  formData: FormData,
  auth = true,
  method: 'POST' | 'PUT' = 'POST'
): Promise<T> {
  return withNetworkError(async () => {
    const headers: Record<string, string> = {};
    if (auth) {
      const token = getToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }

    const res = await requestWithAuthRetry(
      path,
      {
        method,
        headers,
        body: formData,
      },
      auth
    );
    return parseResponse<T>(res);
  });
}

export async function apiGet<T>(path: string, auth = true): Promise<T> {
  return withNetworkError(async () => {
    const res = await requestWithAuthRetry(
      path,
      {
        headers: authHeaders(auth),
      },
      auth
    );
    return parseResponse<T>(res);
  });
}

export async function apiLogout() {
  const refreshToken = getRefreshToken();
  try {
    await apiPost('/api/auth/logout', { refreshToken }, true);
  } catch {
    // Clear local session even if the API call fails.
  } finally {
    clearSession();
  }
}

export function fileUrl(pathOrUrl: string | null | undefined) {
  if (!pathOrUrl) return null;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${API_BASE}${pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`}`;
}

export { API_BASE };
