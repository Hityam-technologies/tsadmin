import { apiRequest } from './apiClient';

export function normalizeSupportChannels(payload) {
  const raw = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.channels)
      ? payload.channels
      : [];

  return raw
    .filter((item) => item && typeof item === 'object')
    .map((ch, idx) => {
      const type = String(ch.type || ch.platform || 'custom').trim();
      const label = String(ch.label || ch.platform || type || 'Channel').trim();
      const sortOrder = Number(ch.sortOrder ?? ch.order);
      return {
        id: String(ch.id || ch._id || `ch-${idx + 1}`),
        type,
        label,
        value: String(ch.value ?? '').trim(),
        message: String(ch.message ?? ch.defaultMessage ?? ''),
        sortOrder: Number.isFinite(sortOrder) ? sortOrder : idx + 1,
      };
    });
}

export function serializeSupportChannels(channels = []) {
  return (Array.isArray(channels) ? channels : [])
    .filter((item) => item && typeof item === 'object')
    .map((ch, idx) => ({
      id: String(ch.id || `ch-${idx + 1}`),
      type: String(ch.type || ch.platform || 'custom').trim() || 'custom',
      label: String(ch.label || ch.type || 'Channel').trim() || 'Channel',
      value: String(ch.value ?? '').trim(),
      message: String(ch.message ?? ch.defaultMessage ?? ''),
      sortOrder: idx + 1,
    }));
}

export function normalizeFaqs(payload) {
  const raw = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.items)
      ? payload.items
      : [];

  return raw
    .filter((item) => item && typeof item === 'object')
    .map((faq, idx) => {
      const sortOrder = Number(faq.sortOrder ?? faq.order);
      return {
        id: String(faq.id || faq._id || `faq-${idx + 1}`),
        question: String(faq.question ?? ''),
        answer: String(faq.answer ?? ''),
        category: String(faq.category ?? ''),
        sortOrder: Number.isFinite(sortOrder) ? sortOrder : idx,
      };
    });
}

export function serializeFaqs(items = []) {
  return (Array.isArray(items) ? items : [])
    .filter((item) => item && typeof item === 'object')
    .map((faq, idx) => ({
      id: String(faq.id || `faq-${idx + 1}`),
      question: String(faq.question ?? '').trim(),
      answer: String(faq.answer ?? '').trim(),
      sortOrder: idx,
    }));
}

/** Default text shown in the app's Account menu for each help page. */
export const DEFAULT_MENU_LABELS = {
  faq: 'FAQ',
  terms: 'Terms & Conditions',
  policy: 'Privacy Policy',
};

/** Page settings of the FAQ (on/off, menu label, heading, intro) — separate from the question list. */
export function normalizeFaqSettings(payload) {
  const obj = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};
  return {
    isActive: obj.isActive !== false,
    menuLabel: String(obj.menuLabel ?? '') || DEFAULT_MENU_LABELS.faq,
    title: String(obj.title ?? ''),
    intro: String(obj.intro ?? ''),
  };
}

export function normalizeLegalPayload(payload, type = 'terms') {
  const defaultTitle =
    type === 'terms' ? 'Terms & Conditions' : 'Privacy & Data Protection';
  const doc = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};
  const rawSections = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.sections)
      ? payload.sections
      : [];

  const sections = rawSections
    .filter((sec) => sec != null)
    .map((sec, idx) => {
      if (typeof sec === 'string') {
        return { id: `sec-${idx + 1}`, title: '', content: sec };
      }
      if (typeof sec !== 'object') return null;
      return {
        id: String(sec.id || `sec-${idx + 1}`),
        title: String(sec.title ?? ''),
        content: String(sec.content ?? ''),
      };
    })
    .filter(Boolean);

  return {
    title: doc.title ? String(doc.title) : defaultTitle,
    effectiveDate: doc.effectiveDate ? String(doc.effectiveDate) : '',
    updatedAt: doc.updatedAt ? String(doc.updatedAt) : '',
    // Page settings the admin can edit
    isActive: doc.isActive !== false,
    menuLabel: doc.menuLabel ? String(doc.menuLabel) : DEFAULT_MENU_LABELS[type] || '',
    intro: String(doc.intro ?? ''),
    closing: String(doc.closing ?? ''),
    contactPhone: String(doc.contactPhone ?? ''),
    contactNote: String(doc.contactNote ?? ''),
    sections,
  };
}

export const contentService = {
  // --- 1. HERO VIDEO / CAROUSEL ---
  async getHeroVideo() {
    return apiRequest('/admin/content/hero', { method: 'GET' });
  },

  async updateHeroVideo(data) {
    return apiRequest('/admin/content/hero', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // --- 2. STORE ADDRESS ---
  async getStoreAddress() {
    return apiRequest('/admin/content/store', { method: 'GET' });
  },

  async updateStoreAddress(data) {
    return apiRequest('/admin/content/store', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  // --- 3. SUPPORT CHANNELS ---
  async getSupportChannels() {
    return apiRequest('/admin/content/support', { method: 'GET' });
  },

  async updateSupportChannels(channels) {
    return apiRequest('/admin/content/support', {
      method: 'PUT',
      body: JSON.stringify({ channels: serializeSupportChannels(channels) }),
    });
  },

  // --- 4. FAQS ---
  async getFaqs() {
    return apiRequest('/admin/content/faq', { method: 'GET' });
  },

  async saveFaqs(items) {
    return apiRequest('/admin/content/faq', {
      method: 'PUT',
      body: JSON.stringify({ items: serializeFaqs(items) }),
    });
  },

  // Page settings only; the backend keeps the saved questions untouched.
  async saveFaqSettings(settings) {
    return apiRequest('/admin/content/faq', {
      method: 'PUT',
      body: JSON.stringify({
        isActive: settings.isActive !== false,
        menuLabel: String(settings.menuLabel ?? '').trim(),
        title: String(settings.title ?? '').trim(),
        intro: String(settings.intro ?? '').trim(),
      }),
    });
  },

  // --- 5. LEGAL POLICIES (Terms of Service & Privacy Policy) ---
  async getLegal(type) {
    return apiRequest(`/admin/content/legal/${type}`, { method: 'GET' });
  },

  async updateLegal(type, sectionsOrPayload) {
    const defaultTitle =
      type === 'terms' ? 'Terms & Conditions' : 'Privacy & Data Protection';
    const isArray = Array.isArray(sectionsOrPayload);
    const title = !isArray
      ? (sectionsOrPayload?.menuLabel || sectionsOrPayload?.title || defaultTitle)
      : defaultTitle;
    const rawSections = isArray ? sectionsOrPayload : sectionsOrPayload?.sections || [];
    const sections = rawSections
      .filter((sec) => sec && typeof sec === 'object')
      .map((sec) => ({
        ...(sec.id ? { id: String(sec.id) } : {}),
        title: String(sec.title ?? ''),
        content: String(sec.content ?? ''),
      }));

    // Optional page settings. Only send what the admin form provided.
    const extras = {};
    if (!isArray && sectionsOrPayload) {
      const p = sectionsOrPayload;
      if (typeof p.isActive === 'boolean') extras.isActive = p.isActive;
      ['menuLabel', 'effectiveDate', 'intro', 'closing', 'contactPhone', 'contactNote'].forEach((key) => {
        if (typeof p[key] === 'string') extras[key] = p[key].trim();
      });
    }

    return apiRequest(`/admin/content/legal/${type}`, {
      method: 'PUT',
      body: JSON.stringify({ title, sections, ...extras }),
    });
  },
};
