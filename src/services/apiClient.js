/**
 * Admin API client.
 *
 * The short-lived access token is sent as Authorization: Bearer and persisted in
 * localStorage alongside the admin profile so reloads, new tabs, and cold starts
 * keep the portal signed in. The long-lived session token stays in the HttpOnly
 * admin_refresh cookie and slides forward on every renewal without rotating.
 */

function apiOrigin() {
  if (typeof window !== 'undefined') return window.location.origin;
  return 'http://localhost:5000';
}

const SESSION_KEY = 'tsadmin.session';
const REFRESH_TIMEOUT_MS = 60 * 1000;
const REFRESH_LEEWAY_MS = 2 * 60 * 1000;
const KEEPER_INTERVAL_MS = 60 * 1000;

function parseSavedSession(raw) {
  try {
    const saved = JSON.parse(raw || 'null');
    if (!saved?.token || !saved?.user) return null;
    return saved;
  } catch {
    return null;
  }
}

function readSavedSession() {
  try {
    const fromLocal = parseSavedSession(localStorage.getItem(SESSION_KEY));
    if (fromLocal) {
      sessionStorage.removeItem(SESSION_KEY);
      return fromLocal;
    }
    // Migrate an existing tab session from sessionStorage so upgrades stay signed in.
    const fromSession = parseSavedSession(sessionStorage.getItem(SESSION_KEY));
    if (fromSession) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(fromSession));
      sessionStorage.removeItem(SESSION_KEY);
      return fromSession;
    }
  } catch {
    // Storage can be blocked. The cookie session still works.
  }
  return null;
}

function writeSavedSession() {
  try {
    if (inMemoryAccessToken && inMemoryCurrentUser) {
      localStorage.setItem(SESSION_KEY, JSON.stringify({
        token: inMemoryAccessToken,
        user: inMemoryCurrentUser,
      }));
      sessionStorage.removeItem(SESSION_KEY);
      return;
    }
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Storage can be blocked. The cookie session still works.
  }
}

function normalizeAdmin(user) {
  if (!user) return null;
  return { ...user, role: user.role || 'super_admin' };
}

const savedSession = readSavedSession();
let inMemoryAccessToken = savedSession?.token || null;
let inMemoryCurrentUser = savedSession?.user || null;
let sessionLostHandler = null;
let refreshFlight = null;
let restoreFlight = null;
let sessionClosed = false;
let keeperTimer = null;
let authChannel = null;
let sessionEpoch = 0;

export const tokenStore = {
  getToken: () => inMemoryAccessToken,
  setToken: (token) => {
    inMemoryAccessToken = token || null;
    writeSavedSession();
  },
  getUser: () => inMemoryCurrentUser,
  setUser: (user) => {
    inMemoryCurrentUser = user || null;
    writeSavedSession();
  },
  setSession: (token, user) => {
    inMemoryAccessToken = token || null;
    inMemoryCurrentUser = user || null;
    writeSavedSession();
  },
  clear: () => {
    inMemoryAccessToken = null;
    inMemoryCurrentUser = null;
    writeSavedSession();
  },
};

export function setSessionLostHandler(handler) {
  sessionLostHandler = handler;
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
  return expiresAt - Date.now() < REFRESH_LEEWAY_MS;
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
  const onBroadcast = (event) => {
    const type = event.data?.type;
    if (type === 'signed-out') {
      sessionClosed = true;
      sessionEpoch += 1;
      inMemoryAccessToken = null;
      inMemoryCurrentUser = null;
      onChange?.('signed-out', null);
      return;
    }
    if (type === 'signed-in') {
      sessionClosed = false;
      sessionEpoch += 1;
      const saved = readSavedSession();
      if (saved) {
        inMemoryAccessToken = saved.token;
        inMemoryCurrentUser = saved.user;
      }
      onChange?.('signed-in', saved?.user || null);
    }
  };
  const onStorage = (event) => {
    if (event.key !== SESSION_KEY && event.key !== null) return;
    const saved = parseSavedSession(event.newValue);
    if (!saved) {
      sessionClosed = true;
      sessionEpoch += 1;
      inMemoryAccessToken = null;
      inMemoryCurrentUser = null;
      onChange?.('signed-out', null);
      return;
    }
    sessionClosed = false;
    const prevUser = inMemoryCurrentUser;
    const sameUser = Boolean(
      prevUser &&
      prevUser.id === saved.user.id &&
      prevUser.email === saved.user.email &&
      prevUser.role === saved.user.role,
    );
    inMemoryAccessToken = saved.token;
    inMemoryCurrentUser = saved.user;
    if (!sameUser) onChange?.('signed-in', saved.user);
  };

  bus?.addEventListener('message', onBroadcast);
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    bus?.removeEventListener('message', onBroadcast);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

export function closeAdminSession() {
  sessionClosed = true;
  sessionEpoch += 1;
  tokenStore.clear();
  announce('signed-out');
}

export function openAdminSession(token, user) {
  sessionClosed = false;
  sessionEpoch += 1;
  if (token && user) {
    tokenStore.setSession(token, normalizeAdmin(user));
  }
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
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), REFRESH_TIMEOUT_MS) : null;
  try {
    return await fetch(buildUrl('/api/v1/admin/auth/refresh'), {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
      signal: controller?.signal,
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function renewAdminSession() {
  const epoch = sessionEpoch;
  let response;
  try {
    response = await postRefresh();
  } catch {
    // A sleeping server, slow wake-up, or dropped network call is not a sign-out.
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
  const nextUser = normalizeAdmin(json.data.user) || tokenStore.getUser();
  tokenStore.setSession(json.data.token, nextUser);
  return nextUser;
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

async function resolveFreshToken(sentToken) {
  // Another request or browser tab may have already refreshed the access token.
  const current = tokenStore.getToken();
  if (current && current !== sentToken) return true;
  await refreshAdminSession();
  const updated = tokenStore.getToken();
  if (updated && updated !== sentToken) return true;
  if (!updated) sessionLostHandler?.();
  return false;
}

function onAdminVisible() {
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
  if (sessionClosed || !tokenStore.getUser()) return;
  if (tokenNeedsRefresh()) refreshAdminSession();
}

export function startAdminSessionKeeper() {
  stopAdminSessionKeeper();
  onAdminVisible();
  keeperTimer = setInterval(onAdminVisible, KEEPER_INTERVAL_MS);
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
  if (
    restoreFlight &&
    !tokenStore.getToken() &&
    !endpoint.includes('/auth/login') &&
    !endpoint.includes('/auth/refresh')
  ) {
    await restoreFlight;
  }
  const sentToken = tokenStore.getToken();
  const headers = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    'X-Requested-With': 'XMLHttpRequest',
    ...(sentToken ? { Authorization: `Bearer ${sentToken}` } : {}),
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
    if (await resolveFreshToken(sentToken)) {
      return realRequest(endpoint, options, true);
    }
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
  if (!restoreFlight) {
    restoreFlight = refreshAdminSession().finally(() => {
      restoreFlight = null;
    });
  }
  return restoreFlight;
}

export async function authorizedFetch(url, options = {}) {
  const send = (token) => fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const sentToken = tokenStore.getToken();
  let response = await send(sentToken);
  if (response.status === 401 && !sessionClosed) {
    if (await resolveFreshToken(sentToken)) {
      response = await send(tokenStore.getToken());
    }
  }
  return response;
}
