/**
 * Admin API client.
 *
 * The short access token stays in memory and is sent as Authorization: Bearer.
 * The refresh token stays in the HttpOnly admin_refresh cookie. JavaScript never reads it.
 * The browser calls /api on this same site, so the cookie is sent only to /api.
 */

function apiOrigin() {
  if (typeof window !== 'undefined') return window.location.origin;
  return 'http://localhost:5000';
}

const LEGACY_SESSION_KEY = 'tsadmin.session';

function forgetLegacySession() {
  try {
    localStorage.removeItem(LEGACY_SESSION_KEY);
    sessionStorage.removeItem(LEGACY_SESSION_KEY);
  } catch {
    // Storage can be blocked. The cookie session still works.
  }
}

forgetLegacySession();

let inMemoryAccessToken = null;
let inMemoryCurrentUser = null;
let sessionLostHandler = null;
let refreshFlight = null;
let sessionClosed = false;
let keeperTimer = null;
let authChannel = null;
let sessionEpoch = 0;

export const tokenStore = {
  getToken: () => inMemoryAccessToken,
  setToken: (token) => {
    inMemoryAccessToken = token || null;
  },
  getUser: () => inMemoryCurrentUser,
  setUser: (user) => {
    inMemoryCurrentUser = user || null;
  },
  clear: () => {
    inMemoryAccessToken = null;
    inMemoryCurrentUser = null;
  },
};

export function setSessionLostHandler(handler) {
  sessionLostHandler = handler;
}

export function rememberAdmin(user) {
  if (!user) {
    tokenStore.setUser(null);
    return null;
  }
  const admin = { ...user, role: user.role || 'super_admin' };
  tokenStore.setUser(admin);
  return admin;
}

function accessTokenExpiresAt(token) {
  try {
    const payload = String(token || '').split('.')[1];
    if (!payload) return 0;
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(atob(normalized));
    return Number(json.exp) * 1000 || 0;
  } catch {
    return 0;
  }
}

function tokenNeedsRefresh() {
  const expiresAt = accessTokenExpiresAt(tokenStore.getToken());
  if (!expiresAt) return true;
  return expiresAt - Date.now() < 2 * 60 * 1000;
}

function channel() {
  if (authChannel || typeof BroadcastChannel === 'undefined') return authChannel;
  authChannel = new BroadcastChannel('tsadmin-auth');
  return authChannel;
}

function announce(type) {
  channel()?.postMessage({ type });
}

export function listenForSessionChanges(onChange) {
  const bus = channel();
  if (!bus) return () => {};
  const handler = (event) => onChange?.(event.data?.type);
  bus.addEventListener('message', handler);
  return () => bus.removeEventListener('message', handler);
}

export function closeAdminSession() {
  sessionClosed = true;
  sessionEpoch += 1;
  tokenStore.clear();
  forgetLegacySession();
  announce('signed-out');
}

export function openAdminSession() {
  sessionClosed = false;
  sessionEpoch += 1;
  announce('signed-in');
}

function buildUrl(endpoint, query) {
  const path = endpoint.startsWith('/api/v1')
    ? endpoint
    : `/api/v1${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const url = new URL(path, apiOrigin());
  Object.entries(query || {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '' || value === 'all') return;
    url.searchParams.set(key, String(value));
  });
  return url.toString();
}

async function postRefresh() {
  return fetch(buildUrl('/api/v1/admin/auth/refresh'), {
    method: 'POST',
    credentials: 'include',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
}

async function renewAdminSession() {
  const epoch = sessionEpoch;
  let response;
  try {
    response = await postRefresh();
    // The browser may still be saving the cookie from the refresh that just finished.
    if (response.status === 401 && !sessionClosed) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      if (sessionClosed || epoch !== sessionEpoch) return tokenStore.getUser();
      response = await postRefresh();
    }
  } catch {
    // A sleeping server or a dropped network call is not a sign-out.
    return tokenStore.getUser();
  }
  const json = await response.json().catch(() => ({}));
  if (sessionClosed || epoch !== sessionEpoch) return tokenStore.getUser();
  if (response.status === 401) {
    tokenStore.clear();
    sessionLostHandler?.();
    return null;
  }
  if (!response.ok || !json?.data?.token) {
    return tokenStore.getUser();
  }
  tokenStore.setToken(json.data.token);
  return rememberAdmin(json.data.user);
}

async function refreshAdminSession() {
  if (!refreshFlight) {
    const run = () => renewAdminSession();
    refreshFlight = (
      typeof navigator !== 'undefined' && navigator.locks?.request
        ? navigator.locks.request('tsadmin-refresh', run)
        : run()
    ).finally(() => {
      refreshFlight = null;
    });
  }
  return refreshFlight;
}

function onAdminVisible() {
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
  if (sessionClosed || !tokenStore.getUser()) return;
  if (tokenNeedsRefresh()) refreshAdminSession();
}

export function startAdminSessionKeeper() {
  stopAdminSessionKeeper();
  onAdminVisible();
  keeperTimer = setInterval(onAdminVisible, 60 * 1000);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onAdminVisible);
  }
}

export function stopAdminSessionKeeper() {
  if (keeperTimer) {
    clearInterval(keeperTimer);
    keeperTimer = null;
  }
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', onAdminVisible);
  }
}

async function realRequest(endpoint, options = {}, retried = false) {
  const headers = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    'X-Requested-With': 'XMLHttpRequest',
    ...(tokenStore.getToken() ? { Authorization: `Bearer ${tokenStore.getToken()}` } : {}),
    ...(options.headers || {}),
  };
  let response;
  try {
    response = await fetch(buildUrl(endpoint, options.query), {
      method: options.method || 'GET',
      headers,
      body: options.body,
      credentials: 'include',
    });
  } catch {
    return {
      success: false,
      error: { code: 'NETWORK', message: 'The backend API is unreachable.' },
    };
  }

  if (
    response.status === 401 &&
    !retried &&
    !sessionClosed &&
    !endpoint.includes('/auth/login') &&
    !endpoint.includes('/auth/logout') &&
    !endpoint.includes('/auth/refresh')
  ) {
    const tokenBeforeRefresh = tokenStore.getToken();
    await refreshAdminSession();
    if (tokenStore.getToken() && tokenStore.getToken() !== tokenBeforeRefresh) {
      return realRequest(endpoint, options, true);
    }
    if (!tokenStore.getToken()) sessionLostHandler?.();
  }

  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    return {
      success: false,
      error: json?.error || { code: 'HTTP_ERROR', message: `Request failed (${response.status}).` },
    };
  }
  return json;
}

export async function apiRequest(endpoint, options = {}) {
  return realRequest(endpoint, options);
}

export async function restoreAdminSession() {
  sessionClosed = false;
  return refreshAdminSession();
}

export async function authorizedFetch(url, options = {}) {
  const send = () => fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      ...(tokenStore.getToken() ? { Authorization: `Bearer ${tokenStore.getToken()}` } : {}),
      ...(options.headers || {}),
    },
  });
  let response = await send();
  if (response.status === 401 && !sessionClosed) {
    const before = tokenStore.getToken();
    await refreshAdminSession();
    if (tokenStore.getToken() && tokenStore.getToken() !== before) response = await send();
  }
  return response;
}
