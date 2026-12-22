const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

const ACCESS_KEY = 's2a_access_token';
const REFRESH_KEY = 's2a_refresh_token';

export const tokenStorage = {
  getAccess: () => localStorage.getItem(ACCESS_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  setTokens: ({ access, refresh }) => {
    if (access) localStorage.setItem(ACCESS_KEY, access);
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear: () => {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

export class ApiError extends Error {
  constructor(message, { status, code, details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code || 'api_error';
    this.details = details || null;
  }
}

let refreshPromise = null;

async function attemptTokenRefresh() {
  const refresh = tokenStorage.getRefresh();
  if (!refresh) return null;

  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/auth/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh }),
    })
      .then(async (res) => {
        if (!res.ok) {
          tokenStorage.clear();
          return null;
        }
        const data = await res.json();
        tokenStorage.setTokens(data);
        return data.access;
      })
      .catch(() => {
        tokenStorage.clear();
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

function parseErrorPayload(payload, status) {
  if (payload?.error) {
    return new ApiError(payload.error.message || 'Request failed.', {
      status,
      code: payload.error.code,
      details: payload.error.details,
    });
  }
  if (payload?.detail) {
    return new ApiError(String(payload.detail), { status });
  }
  return new ApiError(`Request failed with status ${status}.`, { status });
}

export async function apiRequest(path, options = {}, retry = true) {
  const { body, headers = {}, auth = true, ...rest } = options;
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const requestHeaders = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...headers,
  };

  if (auth) {
    const token = tokenStorage.getAccess();
    if (token) requestHeaders.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: requestHeaders,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });

  if (response.status === 401 && auth && retry && tokenStorage.getRefresh()) {
    const newAccess = await attemptTokenRefresh();
    if (newAccess) {
      return apiRequest(path, options, false);
    }
  }

  const text = await response.text();
  const contentType = response.headers.get('content-type') || '';
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      if (response.ok && !contentType.includes('application/json')) {
        throw new ApiError(
          'Backend API is not connected to this deployment yet. Configure VITE_API_BASE_URL to point to your live Django API server.',
          { status: 503, code: 'api_unconfigured' }
        );
      }
      payload = null;
    }
  }

  if (!response.ok) {
    throw parseErrorPayload(payload, response.status);
  }
  return payload;
}

export const authApi = {
  register: (data) => apiRequest('/auth/register/', { method: 'POST', body: data, auth: false }),
  login: (data) => apiRequest('/auth/login/', { method: 'POST', body: data, auth: false }),
  logout: (refresh) => apiRequest('/auth/logout/', { method: 'POST', body: { refresh } }),
  me: () => apiRequest('/auth/me/'),
  updateMe: (data) => apiRequest('/auth/me/', { method: 'PATCH', body: data }),
  changePassword: (data) => apiRequest('/auth/change-password/', { method: 'POST', body: data }),
  dashboardSummary: () => apiRequest('/dashboard/summary/'),
  health: () => apiRequest('/health/', { auth: false }),
};

export const adminApi = {
  listUsers: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`/admin/users/${suffix}`);
  },
  updateUser: (id, data) => apiRequest(`/admin/users/${id}/`, { method: 'PATCH', body: data }),
  listAuditLogs: (action = '') => {
    const suffix = action ? `?action=${encodeURIComponent(action)}` : '';
    return apiRequest(`/admin/audit-logs/${suffix}`);
  },
  mentorStudents: () => apiRequest('/mentor/students/'),
  mentorApplications: () => apiRequest('/mentor/applications/'),
  listMentors: () => apiRequest('/admin/mentors/'),
};

export const programsApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`/programs/${suffix}`, { auth: Boolean(tokenStorage.getAccess()) });
  },
  detail: (slug) =>
    apiRequest(`/programs/${encodeURIComponent(slug)}/`, {
      auth: Boolean(tokenStorage.getAccess()),
    }),
  adminList: (status = '') => {
    const suffix = status ? `?status=${encodeURIComponent(status)}` : '';
    return apiRequest(`/admin/programs/${suffix}`);
  },
  adminCreate: (data) => apiRequest('/admin/programs/', { method: 'POST', body: data }),
  adminUpdate: (id, data) => apiRequest(`/admin/programs/${id}/`, { method: 'PATCH', body: data }),
};

export const applicationsApi = {
  create: (formData) => apiRequest('/applications/', { method: 'POST', body: formData }),
  mine: () => apiRequest('/applications/mine/'),
  withdraw: (id) => apiRequest(`/applications/mine/${id}/withdraw/`, { method: 'POST' }),
  track: (code) =>
    apiRequest(`/applications/track/${encodeURIComponent(code.trim().toUpperCase())}/`, {
      auth: false,
    }),
  adminList: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`/admin/applications/${suffix}`);
  },
  adminReview: (id, data) =>
    apiRequest(`/admin/applications/${id}/`, { method: 'PATCH', body: data }),
};
