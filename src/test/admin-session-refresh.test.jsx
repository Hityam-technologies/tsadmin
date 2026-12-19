import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { apiRequest, openAdminSession, tokenStore } from '../services/apiClient';

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

describe('admin session refresh', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    openAdminSession();
    tokenStore.clear();
    tokenStore.setToken('expired-access');
    tokenStore.setUser({ id: 'adm-1', name: 'Admin', email: 'admin@tripuraa.in', role: 'admin' });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    tokenStore.clear();
  });

  it('renews an expired access token and retries the request', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const target = String(url);
      if (target.includes('/admin/auth/refresh')) {
        return jsonResponse(200, {
          success: true,
          data: { token: 'fresh-access', user: { id: 'adm-1', name: 'Admin', email: 'admin@tripuraa.in' } },
        });
      }
      if (target.includes('/admin/sarees') && tokenStore.getToken() === 'fresh-access') {
        return jsonResponse(200, { success: true, data: { items: [] } });
      }
      return jsonResponse(401, { success: false, error: { code: 'TOKEN_EXPIRED', message: 'Access token expired.' } });
    });

    const res = await apiRequest('/admin/sarees');
    expect(res.success).toBe(true);
    expect(tokenStore.getToken()).toBe('fresh-access');
    expect(localStorage.getItem('tsadmin.session')).toBe(null);
    expect(JSON.parse(sessionStorage.getItem('tsadmin.session')).token).toBe('fresh-access');
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/admin/auth/refresh'))).toBe(true);
    expect(fetchMock.mock.calls.every(([url]) => String(url).startsWith(window.location.origin))).toBe(true);
    const refreshCall = fetchMock.mock.calls.find(([url]) => String(url).includes('/admin/auth/refresh'));
    expect(refreshCall[1].credentials).toBe('include');
  });

  it('keeps the saved sign-in when refresh cannot reach the server', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/admin/auth/refresh')) {
        return jsonResponse(503, { success: false, error: { message: 'Unavailable' } });
      }
      return jsonResponse(401, { success: false, error: { code: 'TOKEN_EXPIRED', message: 'Access token expired.' } });
    });

    const res = await apiRequest('/admin/sarees');
    expect(res.success).toBe(false);
    expect(tokenStore.getToken()).toBe('expired-access');
    expect(tokenStore.getUser()?.email).toBe('admin@tripuraa.in');
  });

  it('signs out only when the refresh token is rejected', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/admin/auth/refresh')) {
        return jsonResponse(401, { success: false, error: { code: 'INVALID_REFRESH', message: 'Invalid refresh token.' } });
      }
      return jsonResponse(401, { success: false, error: { code: 'TOKEN_EXPIRED', message: 'Access token expired.' } });
    });

    await apiRequest('/admin/sarees');
    expect(tokenStore.getToken()).toBe(null);
    expect(tokenStore.getUser()).toBe(null);
  });

  it('retries refresh once when the first renew loses a cookie race', async () => {
    let refreshCalls = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/admin/auth/refresh')) {
        refreshCalls += 1;
        if (refreshCalls === 1) {
          return jsonResponse(401, { success: false, error: { code: 'INVALID_REFRESH', message: 'Invalid refresh token.' } });
        }
        return jsonResponse(200, {
          success: true,
          data: { token: 'fresh-access', user: { id: 'adm-1', name: 'Admin', email: 'admin@tripuraa.in' } },
        });
      }
      if (String(url).includes('/admin/sarees') && tokenStore.getToken() === 'fresh-access') {
        return jsonResponse(200, { success: true, data: { items: [] } });
      }
      return jsonResponse(401, { success: false, error: { code: 'TOKEN_EXPIRED', message: 'Access token expired.' } });
    });

    const res = await apiRequest('/admin/sarees');
    expect(res.success).toBe(true);
    expect(refreshCalls).toBe(2);
    expect(tokenStore.getToken()).toBe('fresh-access');
  });
});
