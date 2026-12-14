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

export function normalizeLegalPayload(payload, type = 'terms') {
  const defaultTitle =
    type === 'terms' ? 'Terms & Conditions' : 'Privacy & Data Protection';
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
    title:
      payload && typeof payload === 'object' && !Array.isArray(payload) && payload.title
        ? String(payload.title)
        : defaultTitle,
    effectiveDate:
      payload && typeof payload === 'object' && !Array.isArray(payload) && payload.effectiveDate
        ? String(payload.effectiveDate)
        : '',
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

  // --- 5. LEGAL POLICIES (Terms of Service & Privacy Policy) ---
  async getLegal(type) {
    return apiRequest(`/admin/content/legal/${type}`, { method: 'GET' });
  },

  async updateLegal(type, sectionsOrPayload) {
    const defaultTitle =
      type === 'terms' ? 'Terms & Conditions' : 'Privacy & Data Protection';
    const isArray = Array.isArray(sectionsOrPayload);
    const title = !isArray && sectionsOrPayload?.title ? sectionsOrPayload.title : defaultTitle;
    const rawSections = isArray ? sectionsOrPayload : sectionsOrPayload?.sections || [];
    const sections = rawSections
      .filter((sec) => sec && typeof sec === 'object')
      .map((sec) => ({
        ...(sec.id ? { id: String(sec.id) } : {}),
        title: String(sec.title ?? ''),
        content: String(sec.content ?? ''),
      }));

    return apiRequest(`/admin/content/legal/${type}`, {
      method: 'PUT',
      body: JSON.stringify({ title, sections }),
    });
  },
};
