import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  apiRequest,
  openAdminSession,
  restoreAdminSession,
  setSessionLostHandler,
  tokenStore,
} from '../services/apiClient';
import {
  billingRequest,
  readBillingToken,
  setBillingReauthHandler,
  writeBillingToken,
} from '../services/billingApi';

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
    setSessionLostHandler(null);
    setBillingReauthHandler(null);
    openAdminSession('expired-access', {
      id: 'adm-1',
      name: 'Admin',
      email: 'admin@tripuraa.in',
      role: 'super_admin',
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setSessionLostHandler(null);
    setBillingReauthHandler(null);
    tokenStore.clear();
    writeBillingToken('');
  });

  it('renews an expired access token, retries the request, and persists in localStorage', async () => {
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
    expect(sessionStorage.getItem('tsadmin.session')).toBe(null);
    expect(JSON.parse(localStorage.getItem('tsadmin.session')).token).toBe('fresh-access');
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/admin/auth/refresh'))).toBe(true);
    expect(fetchMock.mock.calls.every(([url]) => String(url).startsWith(window.location.origin))).toBe(true);
    const refreshCall = fetchMock.mock.calls.find(([url]) => String(url).includes('/admin/auth/refresh'));
    expect(refreshCall[1].credentials).toBe('include');
  });

  it('keeps the saved sign-in when refresh cannot reach the server or fails transiently', async () => {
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

  it('keeps the saved sign-in when refresh throws a network or abort error', async () => {
    const lost = vi.fn();
    setSessionLostHandler(lost);
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new DOMException('Aborted', 'AbortError'));

    const user = await restoreAdminSession();
    expect(user?.email).toBe('admin@tripuraa.in');
    expect(tokenStore.getToken()).toBe('expired-access');
    expect(lost).not.toHaveBeenCalled();
  });

  it('keeps the saved sign-in when refresh returns 403', async () => {
    const lost = vi.fn();
    setSessionLostHandler(lost);
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/admin/auth/refresh')) {
        return jsonResponse(403, { success: false, error: { code: 'CSRF', message: 'Origin is not allowed.' } });
      }
      return jsonResponse(401, { success: false, error: { code: 'TOKEN_EXPIRED', message: 'Access token expired.' } });
    });

    await restoreAdminSession();
    expect(tokenStore.getToken()).toBe('expired-access');
    expect(tokenStore.getUser()?.email).toBe('admin@tripuraa.in');
    expect(lost).not.toHaveBeenCalled();
  });

  it('signs out only when the refresh token is rejected with 401', async () => {
    const lost = vi.fn();
    setSessionLostHandler(lost);
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/admin/auth/refresh')) {
        return jsonResponse(401, { success: false, error: { code: 'INVALID_REFRESH', message: 'Invalid refresh token.' } });
      }
      return jsonResponse(401, { success: false, error: { code: 'TOKEN_EXPIRED', message: 'Access token expired.' } });
    });

    await apiRequest('/admin/sarees');
    expect(tokenStore.getToken()).toBe(null);
    expect(tokenStore.getUser()).toBe(null);
    expect(localStorage.getItem('tsadmin.session')).toBe(null);
    expect(lost).toHaveBeenCalled();
  });

  it('deduplicates concurrent 401 refreshes into a single refresh call', async () => {
    let refreshCalls = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const target = String(url);
      if (target.includes('/admin/auth/refresh')) {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 25));
        return jsonResponse(200, {
          success: true,
          data: { token: 'shared-fresh', user: { id: 'adm-1', name: 'Admin', email: 'admin@tripuraa.in' } },
        });
      }
      if (init.headers?.Authorization === 'Bearer shared-fresh') {
        return jsonResponse(200, { success: true, data: { ok: true } });
      }
      return jsonResponse(401, { success: false, error: { code: 'TOKEN_EXPIRED', message: 'Access token expired.' } });
    });

    const [a, b] = await Promise.all([apiRequest('/admin/sarees'), apiRequest('/admin/dashboard/stats')]);
    expect(a.success).toBe(true);
    expect(b.success).toBe(true);
    expect(refreshCalls).toBe(1);
    expect(tokenStore.getToken()).toBe('shared-fresh');
  });

  it('ignores a stale 401 refresh result if a new login started in parallel', async () => {
    let resolveRefresh;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/admin/auth/refresh')) {
        return new Promise((resolve) => {
          resolveRefresh = () => resolve(jsonResponse(401, { success: false, error: { code: 'INVALID_REFRESH' } }));
        });
      }
      return jsonResponse(200, { success: true, data: {} });
    });

    const pendingRestore = restoreAdminSession();
    openAdminSession('brand-new-token', { id: 'adm-1', name: 'Admin', email: 'admin@tripuraa.in' });
    resolveRefresh();
    const result = await pendingRestore;

    expect(result?.email).toBe('admin@tripuraa.in');
    expect(tokenStore.getToken()).toBe('brand-new-token');
  });

  it('migrates an existing sessionStorage admin session to localStorage on load', async () => {
    localStorage.clear();
    sessionStorage.setItem('tsadmin.session', JSON.stringify({
      token: 'legacy-tab-token',
      user: { id: 'adm-1', name: 'Admin', email: 'admin@tripuraa.in', role: 'super_admin' },
    }));
    vi.resetModules();
    const freshClient = await import('../services/apiClient');
    expect(freshClient.tokenStore.getToken()).toBe('legacy-tab-token');
    expect(JSON.parse(localStorage.getItem('tsadmin.session')).token).toBe('legacy-tab-token');
    expect(sessionStorage.getItem('tsadmin.session')).toBe(null);
  });

  it('auto-reopens an expired admin billing register token once on 401', async () => {
    writeBillingToken('old-billing-token');
    const reauth = vi.fn(async () => {
      writeBillingToken('fresh-billing-token');
      return { success: true };
    });
    setBillingReauthHandler(reauth);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init = {}) => {
      if (init.headers?.Authorization === 'Bearer fresh-billing-token') {
        return jsonResponse(200, { success: true, data: { products: [{ id: 's1' }] } });
      }
      return jsonResponse(401, { success: false, error: { message: 'Billing session expired.' } });
    });

    const res = await billingRequest('/products');
    expect(res.success).toBe(true);
    expect(res.data.products).toHaveLength(1);
    expect(reauth).toHaveBeenCalledTimes(1);
    expect(readBillingToken()).toBe('fresh-billing-token');
  });
});
