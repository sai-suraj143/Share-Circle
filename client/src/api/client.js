const TOKEN_KEY = 'sharecircle_jwt';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, { method = 'GET', body, token } = {}) {
  const authToken = token ?? getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || `Request failed (${res.status})`);
    error.status = res.status;
    error.details = data.details;
    throw error;
  }

  return data;
}

export const api = {
  getHealth: () => request('/api/health'),
  getDemoAccounts: () => request('/api/auth/demo-accounts'),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
  register: (payload) => request('/api/auth/register', { method: 'POST', body: payload }),
  getMe: () => request('/api/auth/me'),

  getResources: ({ category, search, status, ownerId } = {}) => {
    const params = new URLSearchParams();
    if (category && category !== 'All') params.set('category', category);
    if (search && search.trim()) params.set('search', search.trim());
    if (status && status !== 'all') params.set('status', status);
    if (ownerId) params.set('ownerId', ownerId);
    const qs = params.toString();
    return request(`/api/resources${qs ? `?${qs}` : ''}`);
  },
  getResourceById: (id) => request(`/api/resources/${id}`),
  createResource: (payload) =>
    request('/api/resources', { method: 'POST', body: payload }),
  updateResource: (id, payload) =>
    request(`/api/resources/${id}`, { method: 'PATCH', body: payload }),
  deleteResource: (id) =>
    request(`/api/resources/${id}`, { method: 'DELETE' }),

  getMyActivity: () => request('/api/requests/mine'),
  createBorrowRequest: (payload) =>
    request('/api/requests', { method: 'POST', body: payload }),
  updateRequestStatus: (id, action) =>
    request(`/api/requests/${id}/status`, { method: 'PATCH', body: { action } }),

  getNotifications: () => request('/api/notifications'),
  markNotificationRead: (id) =>
    request(`/api/notifications/${id}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () =>
    request('/api/notifications/read-all', { method: 'PATCH' }),
};
