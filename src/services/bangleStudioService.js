import { apiRequest, tokenStore } from './apiClient';

const empty = {
  items: [],
  total: 0,
  page: 1,
  limit: 20,
  totalPages: 1,
  totals: { customers: 0, sessions: 0, looksSaved: 0, averageStack: 0 },
  popular: [],
};

export const bangleStudioService = {
  overview(params) {
    return apiRequest('/admin/bangle-studio', { method: 'GET', query: params }, async () => empty);
  },
  customer(userId) {
    return apiRequest(`/admin/bangle-studio/users/${userId}`, { method: 'GET' }, async () => null);
  },
  async exportCsv(params) {
    const query = new URLSearchParams();
    Object.entries(params || {}).forEach(([key, value]) => {
      if (value) query.set(key, String(value));
    });
    const base = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
      || (typeof window !== 'undefined' ? window.location.origin : '');
    const response = await fetch(`${base}/api/v1/admin/bangle-studio/export?${query.toString()}`, {
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        ...(tokenStore.getToken() ? { Authorization: `Bearer ${tokenStore.getToken()}` } : {}),
      },
      credentials: 'include',
    });
    if (!response.ok) throw new Error('The studio file could not be downloaded.');
    return response.blob();
  },
};
