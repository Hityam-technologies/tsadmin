import React, { useState, useEffect } from 'react';
import {
  contentService,
  DEFAULT_MENU_LABELS,
  normalizeFaqs,
  normalizeFaqSettings,
  normalizeLegalPayload,
  normalizeSupportChannels,
  serializeFaqs,
  serializeSupportChannels,
} from '../services/contentService';
import { mediaService } from '../services/mediaService';
import { useToast } from '../context/ToastContext';
import { Badge } from '../components/common/Badge';
import { Modal } from '../components/common/Modal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { LegalContentEditor } from '../components/content/LegalContentEditor';
import {
  Film,
  Images,
  MapPin,
  MessageCircle,
  HelpCircle,
  FileText,
  Save,
  Plus,
  ArrowUp,
  ArrowDown,
  Trash2,
  Edit,
  Upload,
  Phone,
} from 'lucide-react';

const DEFAULT_HERO = {
  mode: 'video',
  title: '',
  subtitle: '',
  videoUrl: '',
  posterUrl: '',
  logoUrl: '',
  videoFileId: '',
  posterFileId: '',
  logoFileId: '',
  autoPlay: true,
  loop: true,
  isActive: true,
  carouselImages: [],
  carouselIntervalMs: 4500,
};

const DEFAULT_STORE_ADDRESS = {
  name: '',
  tagline: '',
  addressLine1: '',
  addressLine2: '',
  landmark: '',
  timings: '',
  latitude: 17.4326,
  longitude: 78.4071,
  mapsQuery: '',
};

const SUPPORT_TYPE_OPTIONS = [
  { id: 'whatsapp', label: 'WhatsApp', defaultLabel: 'WhatsApp' },
  { id: 'instagram', label: 'Instagram', defaultLabel: 'Instagram' },
  { id: 'phone', label: 'Phone / Helpline', defaultLabel: 'Helpline' },
  { id: 'email', label: 'Email', defaultLabel: 'Email Concierge' },
  { id: 'custom', label: 'Custom Link / Channel', defaultLabel: 'Support' },
];

/** Starting values for the settings panel of a legal page (before the saved page loads). */
function emptyLegalMeta(type) {
  return {
    title: type === 'terms' ? 'Terms & Conditions' : 'Privacy & Data Protection',
    effectiveDate: '',
    updatedAt: '',
    isActive: true,
    menuLabel: DEFAULT_MENU_LABELS[type] || '',
    intro: '',
    closing: '',
    contactPhone: '',
    contactNote: '',
  };
}

function channelAccentColor(type) {
  switch (String(type || '').toLowerCase()) {
    case 'whatsapp':
      return '#25D366';
    case 'instagram':
      return '#C13584';
    case 'phone':
      return '#BF5B21';
    default:
      return '#6B1728';
  }
}

export function ContentStudioPage() {
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('hero'); // 'hero' | 'store' | 'support' | 'faq' | 'legal'
  const [tabLoading, setTabLoading] = useState(false);

  // 1. Hero showcase (video reel OR auto-sliding carousel)
  const [heroVideo, setHeroVideo] = useState(DEFAULT_HERO);
  const heroMode = heroVideo.mode === 'carousel' ? 'carousel' : 'video';
  const carouselImages = Array.isArray(heroVideo.carouselImages) ? heroVideo.carouselImages : [];
  const [uploadingHero, setUploadingHero] = useState('');

  // 2. Store Address
  const [storeAddress, setStoreAddress] = useState(DEFAULT_STORE_ADDRESS);

  // 3. Support Channels
  const [supportChannels, setSupportChannels] = useState([]);
  const [isChannelModalOpen, setIsChannelModalOpen] = useState(false);
  const [editingChannel, setEditingChannel] = useState(null);
  const [channelForm, setChannelForm] = useState({
    type: 'whatsapp',
    label: 'WhatsApp',
    value: '',
    message: '',
  });
  const [savingChannels, setSavingChannels] = useState(false);

  // 4. FAQ State
  const [faqs, setFaqs] = useState([]);
  const [isFaqModalOpen, setIsFaqModalOpen] = useState(false);
  const [editingFaq, setEditingFaq] = useState(null);
  const [faqForm, setFaqForm] = useState({ question: '', answer: '' });
  const [deleteFaqId, setDeleteFaqId] = useState(null);
  const [savingFaqs, setSavingFaqs] = useState(false);
  // Page-level settings for the FAQ screen (show/hide, menu label, heading, intro)
  const [faqSettings, setFaqSettings] = useState(normalizeFaqSettings(null));
  const [savingFaqSettings, setSavingFaqSettings] = useState(false);

  // 5. Legal Pages State
  const [legalType, setLegalType] = useState('terms'); // 'terms' | 'policy'
  const [legalMeta, setLegalMeta] = useState(emptyLegalMeta('terms'));
  const [legalSections, setLegalSections] = useState([]);
  const [legalSnapshot, setLegalSnapshot] = useState('');
  const [legalSaveError, setLegalSaveError] = useState('');
  const [previewMarkdown, setPreviewMarkdown] = useState(false);
  const [savingLegal, setSavingLegal] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      setTabLoading(true);
      try {
        if (activeTab === 'hero') {
          const res = await contentService.getHeroVideo();
          if (cancelled) return;
          if (res.success && res.data && typeof res.data === 'object') {
            setHeroVideo((current) => ({ ...current, ...res.data }));
          } else if (!res.success) {
            showToast(res.error?.message || 'Could not load hero showcase.', 'error');
          }
        } else if (activeTab === 'store') {
          const res = await contentService.getStoreAddress();
          if (cancelled) return;
          if (res.success && res.data && typeof res.data === 'object') {
            setStoreAddress({ ...DEFAULT_STORE_ADDRESS, ...res.data });
          } else if (!res.success) {
            showToast(res.error?.message || 'Could not load store address.', 'error');
          }
        } else if (activeTab === 'support') {
          const res = await contentService.getSupportChannels();
          if (cancelled) return;
          if (res.success) {
            setSupportChannels(normalizeSupportChannels(res.data));
          } else {
            showToast(res.error?.message || 'Could not load support channels.', 'error');
          }
        } else if (activeTab === 'faq') {
          const res = await contentService.getFaqs();
          if (cancelled) return;
          if (res.success) {
            setFaqs(normalizeFaqs(res.data));
            setFaqSettings(normalizeFaqSettings(res.data));
          } else {
            showToast(res.error?.message || 'Could not load FAQs.', 'error');
          }
        } else if (activeTab === 'legal') {
          setLegalSaveError('');
          const res = await contentService.getLegal(legalType);
          if (cancelled) return;
          if (res.success) {
            const { sections, ...meta } = normalizeLegalPayload(res.data, legalType);
            setLegalMeta(meta);
            setLegalSections(sections);
            setLegalSnapshot(JSON.stringify({ meta, sections }));
          } else {
            const fallbackMeta = emptyLegalMeta(legalType);
            setLegalMeta(fallbackMeta);
            setLegalSections([]);
            setLegalSnapshot(JSON.stringify({ meta: fallbackMeta, sections: [] }));
            setLegalSaveError(res.error?.message || 'Could not load legal policy.');
            showToast(res.error?.message || 'Could not load legal policy.', 'error');
          }
        }
      } finally {
        if (!cancelled) setTabLoading(false);
      }
    }

    loadData();
    return () => {
      cancelled = true;
    };
  }, [activeTab, legalType, showToast]);

  // Save Hero showcase
  const handleSaveHero = async (e) => {
    e.preventDefault();
    const res = await contentService.updateHeroVideo(heroVideo);
    if (res.success) {
      showToast(
        heroMode === 'carousel'
          ? 'Hero carousel published to the app home screen'
          : 'Hero video reel updated successfully',
        'success',
      );
    } else {
      showToast(res.error?.message || 'The home screen could not be saved', 'error');
    }
  };

  const setHeroMode = (mode) => {
    setHeroVideo((current) => ({ ...current, mode }));
  };

  const publishHero = async (nextHero, successMessage) => {
    setHeroVideo(nextHero);
    const publish = await contentService.updateHeroVideo(nextHero);
    if (publish.success) {
      showToast(successMessage, 'success');
    } else {
      showToast(publish.error?.message || 'Uploaded, but save failed. Press Save Hero Changes.', 'error');
    }
  };

  const uploadHeroFile = async (event, kind) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setUploadingHero(kind);
    try {
      const res = kind === 'video'
        ? await mediaService.uploadHeroVideo(file)
        : await mediaService.uploadImage(file, 'hero');
      if (!res.success) {
        showToast(res.error?.message || 'Upload failed', 'error');
        return;
      }
      const saved = res.data || {};
      let nextHero = { ...heroVideo };

      if (kind === 'video') {
        nextHero = {
          ...nextHero,
          mode: 'video',
          videoUrl: saved.url,
          videoFileId: saved.fileId || '',
          isActive: true,
        };

        try {
          const { captureVideoPoster } = await import('../lib/captureVideoPoster');
          const posterFile = await captureVideoPoster(file);
          const posterRes = await mediaService.uploadImage(posterFile, 'hero');
          if (posterRes.success && posterRes.data?.url) {
            nextHero = {
              ...nextHero,
              posterUrl: posterRes.data.url,
              posterFileId: posterRes.data.fileId || '',
            };
          }
        } catch {
          // Video still publishes; admin can upload a poster manually.
        }
      } else if (kind === 'poster') {
        nextHero = {
          ...nextHero,
          posterUrl: saved.url,
          posterFileId: saved.fileId || '',
        };
      } else if (kind === 'carousel') {
        const slide = {
          id: `slide-${Date.now()}`,
          url: saved.url,
          fileId: saved.fileId || '',
        };
        nextHero = {
          ...nextHero,
          mode: 'carousel',
          carouselImages: [...(Array.isArray(nextHero.carouselImages) ? nextHero.carouselImages : []), slide],
          isActive: true,
        };
      } else {
        nextHero = {
          ...nextHero,
          logoUrl: saved.url,
          logoFileId: saved.fileId || '',
        };
      }

      const successMessage = kind === 'video'
        ? nextHero.posterUrl
          ? 'Hero video + poster published to the app home screen.'
          : 'Hero video published. Upload a poster image for the best loading look.'
        : kind === 'carousel'
          ? 'Carousel image added and published.'
          : 'Hero media uploaded and saved.';
      await publishHero(nextHero, successMessage);
    } finally {
      setUploadingHero('');
    }
  };

  const reorderCarouselImage = (idx, dir) => {
    const next = [...carouselImages];
    const swap = dir === 'up' ? idx - 1 : idx + 1;
    if (swap < 0 || swap >= next.length) return;
    [next[idx], next[swap]] = [next[swap], next[idx]];
    setHeroVideo({ ...heroVideo, carouselImages: next });
  };

  const removeCarouselImage = (idx) => {
    setHeroVideo({
      ...heroVideo,
      carouselImages: carouselImages.filter((_, i) => i !== idx),
    });
  };

  // Save Store Address
  const handleSaveStore = async (e) => {
    e.preventDefault();
    const payload = {
      ...storeAddress,
      latitude: storeAddress.latitude === '' ? undefined : Number(storeAddress.latitude),
      longitude: storeAddress.longitude === '' ? undefined : Number(storeAddress.longitude),
    };
    const res = await contentService.updateStoreAddress(payload);
    if (res.success) {
      if (res.data && typeof res.data === 'object') {
        setStoreAddress({ ...DEFAULT_STORE_ADDRESS, ...res.data });
      }
      showToast('Store studio address updated', 'success');
    } else {
      showToast(res.error?.message || 'Store address could not be saved', 'error');
    }
  };

  // Support Channels CRUD & Reorder
  const persistSupportChannels = async (nextList, successMessage, closeModalOnSuccess = false) => {
    setSavingChannels(true);
    const serialized = serializeSupportChannels(nextList);
    const res = await contentService.updateSupportChannels(serialized);
    setSavingChannels(false);

    if (!res.success) {
      showToast(res.error?.message || 'Could not update support channels.', 'error');
      return false;
    }

    const updated = normalizeSupportChannels(res.data);
    setSupportChannels(updated.length > 0 || res.data ? updated : serialized);
    if (closeModalOnSuccess) setIsChannelModalOpen(false);
    if (successMessage) showToast(successMessage, 'success');
    return true;
  };

  const handleOpenChannelCreate = () => {
    setEditingChannel(null);
    setChannelForm({
      type: 'whatsapp',
      label: 'WhatsApp',
      value: '',
      message: '',
    });
    setIsChannelModalOpen(true);
  };

  const handleOpenChannelEdit = (channel) => {
    setEditingChannel(channel);
    setChannelForm({
      type: channel.type || 'whatsapp',
      label: channel.label || '',
      value: channel.value || '',
      message: channel.message || '',
    });
    setIsChannelModalOpen(true);
  };

  const handleSaveChannel = async (e) => {
    e.preventDefault();
    const list = Array.isArray(supportChannels) ? supportChannels : [];
    const nextChannel = {
      id: editingChannel?.id || `ch-${Date.now()}`,
      type: channelForm.type.trim() || 'custom',
      label: channelForm.label.trim() || channelForm.type.trim(),
      value: channelForm.value.trim(),
      message: channelForm.message.trim(),
    };

    const nextList = editingChannel
      ? list.map((c) => (c.id === editingChannel.id ? { ...c, ...nextChannel } : c))
      : [...list, nextChannel];

    await persistSupportChannels(
      nextList,
      editingChannel ? 'Support channel updated' : 'Support channel added',
      true,
    );
  };

  const handleReorderChannels = async (idx, dir) => {
    const list = Array.isArray(supportChannels) ? [...supportChannels] : [];
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const [moved] = list.splice(idx, 1);
    list.splice(targetIdx, 0, moved);
    await persistSupportChannels(list, 'Reordered support channels');
  };

  const handleRemoveChannel = async (channelId) => {
    const list = Array.isArray(supportChannels) ? supportChannels : [];
    const filtered = list.filter((c) => c.id !== channelId);
    await persistSupportChannels(filtered, 'Channel removed');
  };

  // FAQ CRUD & Reorder (backend expects PUT /admin/content/faq with { items })
  const persistFaqs = async (nextList, successMessage) => {
    setSavingFaqs(true);
    const serialized = serializeFaqs(nextList);
    const res = await contentService.saveFaqs(serialized);
    setSavingFaqs(false);

    if (!res.success) {
      showToast(res.error?.message || 'Could not save FAQs.', 'error');
      return false;
    }

    const updated = normalizeFaqs(res.data);
    setFaqs(updated.length > 0 || res.data ? updated : serialized);
    if (successMessage) showToast(successMessage, 'success');
    return true;
  };

  const handleOpenFaqCreate = () => {
    setEditingFaq(null);
    setFaqForm({ question: '', answer: '' });
    setIsFaqModalOpen(true);
  };

  const handleOpenFaqEdit = (faq) => {
    setEditingFaq(faq);
    setFaqForm({ question: faq.question || '', answer: faq.answer || '' });
    setIsFaqModalOpen(true);
  };

  const handleSaveFaq = async (e) => {
    e.preventDefault();
    const list = Array.isArray(faqs) ? faqs : [];
    const question = faqForm.question.trim();
    const answer = faqForm.answer.trim();
    if (!question || !answer) return;

    const nextList = editingFaq
      ? list.map((f) => (f.id === editingFaq.id ? { ...f, question, answer } : f))
      : [...list, { id: `faq-${Date.now()}`, question, answer }];

    const ok = await persistFaqs(
      nextList,
      editingFaq ? 'FAQ updated' : 'New FAQ created',
    );
    if (ok) setIsFaqModalOpen(false);
  };

  const handleReorderFaqs = async (idx, dir) => {
    const list = Array.isArray(faqs) ? [...faqs] : [];
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const [moved] = list.splice(idx, 1);
    list.splice(targetIdx, 0, moved);
    await persistFaqs(list, 'FAQ order updated');
  };

  const confirmDeleteFaq = async () => {
    if (!deleteFaqId) return;
    const list = Array.isArray(faqs) ? faqs : [];
    const nextList = list.filter((f) => f.id !== deleteFaqId);
    const ok = await persistFaqs(nextList, 'FAQ deleted');
    if (ok) setDeleteFaqId(null);
  };

  // Legal Sections Save
  const safeLegalSections = Array.isArray(legalSections) ? legalSections : [];
  const hasUnsavedLegalChanges = Boolean(
    legalSnapshot && JSON.stringify({ meta: legalMeta, sections: safeLegalSections }) !== legalSnapshot,
  );

  const handleSaveLegal = async () => {
    setLegalSaveError('');
    setSavingLegal(true);
    const res = await contentService.updateLegal(legalType, {
      ...legalMeta,
      sections: safeLegalSections,
    });
    setSavingLegal(false);

    if (res.success) {
      if (res.data) {
        const { sections, ...meta } = normalizeLegalPayload(res.data, legalType);
        setLegalMeta(meta);
        setLegalSections(sections);
        setLegalSnapshot(JSON.stringify({ meta, sections }));
      } else {
        setLegalSnapshot(JSON.stringify({ meta: legalMeta, sections: safeLegalSections }));
      }
      showToast(
        legalMeta.isActive === false
          ? `Saved. ${legalMeta.menuLabel || 'This page'} is hidden from the app.`
          : `Published revised ${legalType.toUpperCase()}`,
        'success',
      );
    } else {
      const detailMsg = Array.isArray(res.error?.details)
        ? res.error.details.map((d) => `${d.field || d.path || ''}: ${d.message}`).join('; ')
        : '';
      const message = detailMsg
        ? `${res.error?.message || 'Could not publish legal policy.'} (${detailMsg})`
        : res.error?.message || 'Could not publish legal policy.';
      setLegalSaveError(message);
      showToast(message, 'error');
    }
  };

  const handleLegalMetaChange = (field, value) => {
    setLegalSaveError('');
    setLegalMeta((current) => ({ ...current, [field]: value }));
  };

  const handleLegalSectionsChange = (nextSections) => {
    setLegalSaveError('');
    setLegalSections(nextSections);
  };

  // Save only the FAQ page settings; the question list is left exactly as it is.
  const handleSaveFaqSettings = async () => {
    setSavingFaqSettings(true);
    const res = await contentService.saveFaqSettings(faqSettings);
    setSavingFaqSettings(false);
    if (!res.success) {
      showToast(res.error?.message || 'Could not save FAQ page settings.', 'error');
      return;
    }
    setFaqSettings(normalizeFaqSettings(res.data));
    showToast(
      faqSettings.isActive ? 'FAQ page settings saved' : 'Saved. FAQ is hidden from the app.',
      'success',
    );
  };

  const tabs = [
    { id: 'hero', label: 'Home Hero', icon: Film },
    { id: 'store', label: 'Store Address', icon: MapPin },
    { id: 'support', label: 'Support Concierge Channels', icon: MessageCircle },
    { id: 'faq', label: 'FAQ Manager', icon: HelpCircle },
    { id: 'legal', label: 'Legal Terms & Policy', icon: FileText },
  ];

  const safeChannels = Array.isArray(supportChannels) ? supportChannels : [];
  const safeFaqs = Array.isArray(faqs) ? faqs : [];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-sand-300 shadow-sm">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-gold-700">
            Publishing & Communications
          </span>
          <h1 className="font-serif text-2xl font-bold text-charcoal-900 mt-0.5">
            Content Studio
          </h1>
          <p className="text-xs text-charcoal-500 mt-1">
            Dynamic content control: home hero (video or carousel), flagship studio coordinates, client support dialers, FAQs, and legal policies.
          </p>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 bg-white p-2 rounded-2xl border border-sand-300 shadow-sm">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-gold-600 text-white shadow-sm'
                  : 'text-charcoal-600 hover:bg-sand-100 hover:text-charcoal-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Home Hero (video | carousel) */}
      {activeTab === 'hero' && (
        <form onSubmit={handleSaveHero} className="bg-white p-6 rounded-2xl border border-sand-300 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-sand-200 pb-4">
            <div>
              <h3 className="font-serif font-bold text-base text-charcoal-900">
                Mobile Home Hero
              </h3>
              <p className="text-xs text-charcoal-500">
                Choose video reel mode or an auto-sliding image carousel for the home backdrop.
              </p>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gold-600 hover:bg-gold-700 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" /> Save Hero Changes
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setHeroMode('video')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                heroMode === 'video'
                  ? 'bg-charcoal-900 text-white'
                  : 'border border-sand-300 text-charcoal-700 hover:bg-sand-100'
              }`}
            >
              <Film className="w-3.5 h-3.5" /> Video mode
            </button>
            <button
              type="button"
              onClick={() => setHeroMode('carousel')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                heroMode === 'carousel'
                  ? 'bg-charcoal-900 text-white'
                  : 'border border-sand-300 text-charcoal-700 hover:bg-sand-100'
              }`}
            >
              <Images className="w-3.5 h-3.5" /> Carousel mode
            </button>
            <span className="text-[11px] text-charcoal-500 ml-1">
              Only the selected mode appears on the mobile home screen.
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-charcoal-800 mb-1">
                  Showcase Title
                </label>
                <input
                  type="text"
                  value={heroVideo.title || ''}
                  onChange={(e) => setHeroVideo({ ...heroVideo, title: e.target.value })}
                  placeholder="Kausalya Edit by Adhvaria Silks"
                  className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-charcoal-800 mb-1">
                  Subtitle / Event Attribution
                </label>
                <input
                  type="text"
                  value={heroVideo.subtitle || ''}
                  onChange={(e) => setHeroVideo({ ...heroVideo, subtitle: e.target.value })}
                  placeholder="Hyderabad Times Fashion Week — Vintage Kanchipuram"
                  className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
                />
              </div>

              {heroMode === 'video' ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-charcoal-800 mb-1">
                      Home video
                    </label>
                    <input
                      type="url"
                      value={heroVideo.videoUrl || ''}
                      onChange={(e) => setHeroVideo({ ...heroVideo, videoUrl: e.target.value })}
                      placeholder="R2 video URL"
                      className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500 font-mono text-[11px]"
                    />
                    <label className="mt-2 inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-gold-600 text-white text-xs font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingHero === 'video' ? 'Uploading video...' : 'Upload video from device'}
                      <input type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={(e) => uploadHeroFile(e, 'video')} />
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-charcoal-800 mb-1">
                      Poster image
                    </label>
                    <input
                      type="url"
                      value={heroVideo.posterUrl || ''}
                      onChange={(e) => setHeroVideo({ ...heroVideo, posterUrl: e.target.value })}
                      className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500 font-mono text-[11px]"
                    />
                    <label className="mt-2 inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-sand-300 text-xs font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingHero === 'poster' ? 'Uploading poster...' : 'Upload poster from device'}
                      <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => uploadHeroFile(e, 'poster')} />
                    </label>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-charcoal-800 mb-1">
                      Slide interval (seconds)
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={20}
                      step={0.5}
                      value={Math.round((Number(heroVideo.carouselIntervalMs) || 4500) / 100) / 10}
                      onChange={(e) => {
                        const seconds = Number(e.target.value);
                        const ms = Math.min(20000, Math.max(2000, Math.round(seconds * 1000) || 4500));
                        setHeroVideo({ ...heroVideo, carouselIntervalMs: ms });
                      }}
                      className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
                    />
                    <p className="mt-1 text-[11px] text-charcoal-500">
                      How long each image stays on screen before sliding to the next (2–20s).
                    </p>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-xs font-semibold text-charcoal-800">
                        Carousel images ({carouselImages.length})
                      </label>
                      <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-gold-600 text-white text-xs font-semibold cursor-pointer">
                        <Plus className="w-3.5 h-3.5" />
                        {uploadingHero === 'carousel' ? 'Uploading...' : 'Add image'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => uploadHeroFile(e, 'carousel')}
                        />
                      </label>
                    </div>

                    {carouselImages.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-sand-300 px-4 py-8 text-center text-xs text-charcoal-500">
                        Upload at least two images for a smooth auto-slide on the home screen.
                      </div>
                    ) : (
                      <ul className="space-y-2">
                        {carouselImages.map((slide, idx) => (
                          <li
                            key={slide.id || slide.url || idx}
                            className="flex items-center gap-3 rounded-xl border border-sand-200 bg-sand-50/60 p-2"
                          >
                            <img
                              src={slide.url}
                              alt={`Slide ${idx + 1}`}
                              className="h-14 w-20 rounded-lg object-cover bg-sand-200"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-[11px] font-semibold text-charcoal-800">Slide {idx + 1}</p>
                              <p className="text-[10px] text-charcoal-500 truncate font-mono">{slide.url}</p>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => reorderCarouselImage(idx, 'up')}
                                disabled={idx === 0}
                                className="p-1.5 rounded-lg border border-sand-300 text-charcoal-600 disabled:opacity-30"
                                title="Move up"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => reorderCarouselImage(idx, 'down')}
                                disabled={idx === carouselImages.length - 1}
                                className="p-1.5 rounded-lg border border-sand-300 text-charcoal-600 disabled:opacity-30"
                                title="Move down"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeCarouselImage(idx)}
                                className="p-1.5 rounded-lg border border-sand-300 text-red-600"
                                title="Remove"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-charcoal-800 mb-1">
                  Home logo
                </label>
                <input
                  type="url"
                  value={heroVideo.logoUrl || ''}
                  onChange={(e) => setHeroVideo({ ...heroVideo, logoUrl: e.target.value })}
                  className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500 font-mono text-[11px]"
                />
                {heroVideo.logoUrl ? (
                  <img src={heroVideo.logoUrl} alt="Home logo" className="mt-2 h-12 object-contain" />
                ) : null}
                <label className="mt-2 inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-sand-300 text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingHero === 'logo' ? 'Uploading logo...' : 'Upload logo from device'}
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => uploadHeroFile(e, 'logo')} />
                </label>
              </div>

              <div className="flex items-center gap-6 pt-2">
                {heroMode === 'video' ? (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(heroVideo.autoPlay)}
                      onChange={(e) => setHeroVideo({ ...heroVideo, autoPlay: e.target.checked })}
                      className="rounded border-sand-400 text-gold-600 focus:ring-gold-500"
                    />
                    <span className="text-xs font-medium text-charcoal-800">Autoplay on Load</span>
                  </label>
                ) : null}

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(heroVideo.isActive)}
                    onChange={(e) => setHeroVideo({ ...heroVideo, isActive: e.target.checked })}
                    className="rounded border-sand-400 text-gold-600 focus:ring-gold-500"
                  />
                  <span className="text-xs font-medium text-charcoal-800">Active on Mobile App</span>
                </label>
              </div>
            </div>

            {/* Live preview */}
            <div className="rounded-xl overflow-hidden border border-sand-300 bg-black flex flex-col justify-center items-center relative aspect-video">
              {heroMode === 'carousel' ? (
                carouselImages[0]?.url ? (
                  <img
                    src={carouselImages[0].url}
                    alt="Carousel preview"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-sand-400 text-xs">Add carousel images to preview</span>
                )
              ) : heroVideo.videoUrl ? (
                <video
                  src={heroVideo.videoUrl}
                  poster={heroVideo.posterUrl}
                  autoPlay={Boolean(heroVideo.autoPlay)}
                  muted
                  loop={Boolean(heroVideo.loop)}
                  controls
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-sand-400 text-xs">No video URL provided</span>
              )}
              {heroMode === 'carousel' && carouselImages.length > 0 ? (
                <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5">
                  {carouselImages.map((slide, idx) => (
                    <span
                      key={slide.id || slide.url || idx}
                      className={`h-1.5 rounded-full ${idx === 0 ? 'w-4 bg-white' : 'w-1.5 bg-white/40'}`}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </form>
      )}

      {/* Tab 2: Store Address */}
      {activeTab === 'store' && (
        <form onSubmit={handleSaveStore} className="bg-white p-6 rounded-2xl border border-sand-300 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-sand-200 pb-4">
            <div>
              <h3 className="font-serif font-bold text-base text-charcoal-900">
                Flagship Studio Information
              </h3>
              <p className="text-xs text-charcoal-500">
                Shown in the mobile &ldquo;Store Address&rdquo; bottom sheet and Google Maps navigation modal.
              </p>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gold-600 hover:bg-gold-700 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" /> Save Address
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-charcoal-800 mb-1">
                Studio Name
              </label>
              <input
                type="text"
                required
                value={storeAddress.name || ''}
                onChange={(e) => setStoreAddress({ ...storeAddress, name: e.target.value })}
                className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal-800 mb-1">
                Tagline / Subheading
              </label>
              <input
                type="text"
                value={storeAddress.tagline || ''}
                onChange={(e) => setStoreAddress({ ...storeAddress, tagline: e.target.value })}
                className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal-800 mb-1">
                Address Line 1
              </label>
              <input
                type="text"
                value={storeAddress.addressLine1 || ''}
                onChange={(e) => setStoreAddress({ ...storeAddress, addressLine1: e.target.value })}
                className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal-800 mb-1">
                Address Line 2 (City, State, PIN)
              </label>
              <input
                type="text"
                value={storeAddress.addressLine2 || ''}
                onChange={(e) => setStoreAddress({ ...storeAddress, addressLine2: e.target.value })}
                className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal-800 mb-1">
                Prominent Landmark
              </label>
              <input
                type="text"
                value={storeAddress.landmark || ''}
                onChange={(e) => setStoreAddress({ ...storeAddress, landmark: e.target.value })}
                className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal-800 mb-1">
                Operating Timings
              </label>
              <input
                type="text"
                value={storeAddress.timings || ''}
                onChange={(e) => setStoreAddress({ ...storeAddress, timings: e.target.value })}
                className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal-800 mb-1">
                Latitude Coordinates
              </label>
              <input
                type="number"
                step="any"
                value={
                  storeAddress.latitude === '' || !Number.isFinite(Number(storeAddress.latitude))
                    ? ''
                    : storeAddress.latitude
                }
                onChange={(e) =>
                  setStoreAddress({
                    ...storeAddress,
                    latitude: e.target.value === '' ? '' : parseFloat(e.target.value),
                  })
                }
                className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal-800 mb-1">
                Longitude Coordinates
              </label>
              <input
                type="number"
                step="any"
                value={
                  storeAddress.longitude === '' || !Number.isFinite(Number(storeAddress.longitude))
                    ? ''
                    : storeAddress.longitude
                }
                onChange={(e) =>
                  setStoreAddress({
                    ...storeAddress,
                    longitude: e.target.value === '' ? '' : parseFloat(e.target.value),
                  })
                }
                className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500 font-mono"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-charcoal-800 mb-1">
                Google Maps Intent Query
              </label>
              <input
                type="text"
                value={storeAddress.mapsQuery || ''}
                onChange={(e) => setStoreAddress({ ...storeAddress, mapsQuery: e.target.value })}
                className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
              />
            </div>
          </div>
        </form>
      )}

      {/* Tab 3: Support Channels */}
      {activeTab === 'support' && (
        <div className="bg-white p-6 rounded-2xl border border-sand-300 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-sand-200 pb-4">
            <div>
              <h3 className="font-serif font-bold text-base text-charcoal-900">
                Client Support Channels
              </h3>
              <p className="text-xs text-charcoal-500">
                Shown in the mobile Client Support bottom sheet (WhatsApp, Instagram, Helpline phone).
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenChannelCreate}
              disabled={savingChannels}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gold-600 hover:bg-gold-700 disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Channel
            </button>
          </div>

          {tabLoading ? (
            <div className="py-10 text-center text-xs text-charcoal-500">
              Loading support channels...
            </div>
          ) : safeChannels.length === 0 ? (
            <div className="rounded-xl border border-dashed border-sand-300 px-4 py-10 text-center text-xs text-charcoal-500">
              No support channels configured yet. Click &ldquo;Add Channel&rdquo; to publish WhatsApp, Instagram, or Helpline contacts.
            </div>
          ) : (
            <div className="space-y-3">
              {safeChannels.map((channel, idx) => {
                const ChannelIcon = channel.type === 'phone' ? Phone : MessageCircle;
                return (
                  <div
                    key={channel.id || idx}
                    className="p-4 rounded-xl border border-sand-300 bg-sand-50/50 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => handleReorderChannels(idx, -1)}
                          disabled={idx === 0 || savingChannels}
                          aria-label={`Move ${channel.label} up`}
                          className="p-1 text-charcoal-400 hover:text-charcoal-700 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReorderChannels(idx, 1)}
                          disabled={idx === safeChannels.length - 1 || savingChannels}
                          aria-label={`Move ${channel.label} down`}
                          className="p-1 text-charcoal-400 hover:text-charcoal-700 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold flex-shrink-0"
                        style={{ backgroundColor: channelAccentColor(channel.type) }}
                      >
                        <ChannelIcon className="w-5 h-5" />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-semibold text-xs text-charcoal-900">
                            {channel.label || channel.type}
                          </h4>
                          <Badge variant="gold" size="xs">
                            {channel.type}
                          </Badge>
                        </div>
                        <span className="text-[11px] text-charcoal-500 font-mono block truncate">
                          Value: {channel.value || '-'} &bull; Order: #{channel.sortOrder || idx + 1}
                        </span>
                        {channel.message ? (
                          <span className="text-[10px] text-gold-800 italic block truncate">
                            Note / prefill: &ldquo;{channel.message}&rdquo;
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenChannelEdit(channel)}
                        disabled={savingChannels}
                        aria-label={`Edit ${channel.label}`}
                        className="p-1.5 rounded-lg text-charcoal-500 hover:text-gold-700 hover:bg-gold-50 cursor-pointer"
                        title="Edit Channel"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveChannel(channel.id)}
                        disabled={savingChannels}
                        aria-label={`Remove ${channel.label}`}
                        className="p-1.5 rounded-lg text-charcoal-400 hover:text-maroon-600 hover:bg-maroon-50 cursor-pointer"
                        title="Remove Channel"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: FAQ Manager */}
      {activeTab === 'faq' && (
        <div className="bg-white p-6 rounded-2xl border border-sand-300 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-sand-200 pb-4">
            <div>
              <h3 className="font-serif font-bold text-base text-charcoal-900">
                Frequently Asked Questions (FAQ)
              </h3>
              <p className="text-xs text-charcoal-500">
                Reorderable questions and answers displayed in the mobile Account FAQ screen.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenFaqCreate}
              disabled={savingFaqs}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gold-600 hover:bg-gold-700 disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add FAQ
            </button>
          </div>

          {/* Page settings: show/hide in the app, menu label, heading and intro */}
          <div className="rounded-xl border border-sand-300 bg-sand-50/40 p-4 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h4 className="font-serif font-bold text-sm text-charcoal-900">Page settings</h4>
                <p className="text-xs text-charcoal-500">
                  Control how the FAQ page appears in the app&rsquo;s Account menu.
                </p>
              </div>
              <label className="flex items-center gap-2 cursor-pointer flex-shrink-0">
                <input
                  id="faqShowInApp"
                  type="checkbox"
                  checked={faqSettings.isActive}
                  onChange={(e) => setFaqSettings({ ...faqSettings, isActive: e.target.checked })}
                  className="rounded border-sand-400 text-gold-600 focus:ring-gold-500"
                />
                <span className="text-xs font-medium text-charcoal-800">Show FAQ in app</span>
              </label>
            </div>

            {!faqSettings.isActive ? (
              <p className="text-[11px] text-maroon-700 bg-maroon-50 border border-maroon-100 rounded-lg px-3 py-2">
                The FAQ is hidden from customers. Your questions are kept, so you can switch it back on any time.
              </p>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="faqMenuLabel" className="block text-xs font-semibold text-charcoal-800 mb-1">
                  Menu label
                </label>
                <input
                  id="faqMenuLabel"
                  type="text"
                  maxLength={60}
                  value={faqSettings.menuLabel}
                  onChange={(e) => setFaqSettings({ ...faqSettings, menuLabel: e.target.value })}
                  placeholder={DEFAULT_MENU_LABELS.faq}
                  className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs bg-white"
                />
              </div>
              <div>
                <label htmlFor="faqPageHeading" className="block text-xs font-semibold text-charcoal-800 mb-1">
                  Screen heading
                </label>
                <input
                  id="faqPageHeading"
                  type="text"
                  maxLength={120}
                  value={faqSettings.title}
                  onChange={(e) => setFaqSettings({ ...faqSettings, title: e.target.value })}
                  placeholder="Frequently Asked Questions"
                  className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs bg-white"
                />
              </div>
            </div>
            <div>
              <label htmlFor="faqPageIntro" className="block text-xs font-semibold text-charcoal-800 mb-1">
                Intro text under the heading
              </label>
              <textarea
                id="faqPageIntro"
                rows={2}
                maxLength={600}
                value={faqSettings.intro}
                onChange={(e) => setFaqSettings({ ...faqSettings, intro: e.target.value })}
                placeholder="Leave empty to use the standard intro."
                className="w-full rounded-xl border border-sand-300 p-2.5 text-xs bg-white"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSaveFaqSettings}
                disabled={savingFaqSettings}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gold-600 hover:bg-gold-700 disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {savingFaqSettings ? 'Saving...' : 'Save page settings'}
              </button>
            </div>
          </div>

          {tabLoading ? (
            <div className="py-10 text-center text-xs text-charcoal-500">
              Loading FAQs...
            </div>
          ) : safeFaqs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-sand-300 px-4 py-10 text-center text-xs text-charcoal-500">
              No FAQs published yet. Click &ldquo;Add FAQ&rdquo; to publish questions for the mobile app.
            </div>
          ) : (
            <div className="space-y-3">
              {safeFaqs.map((faq, idx) => (
                <div
                  key={faq.id || idx}
                  className="p-4 rounded-xl border border-sand-300 bg-sand-50/40 flex items-start justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex flex-col gap-1 pt-0.5 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => handleReorderFaqs(idx, -1)}
                        disabled={idx === 0 || savingFaqs}
                        aria-label={`Move FAQ ${idx + 1} up`}
                        className="p-1 text-charcoal-400 hover:text-charcoal-700 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReorderFaqs(idx, 1)}
                        disabled={idx === safeFaqs.length - 1 || savingFaqs}
                        aria-label={`Move FAQ ${idx + 1} down`}
                        className="p-1 text-charcoal-400 hover:text-charcoal-700 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="font-bold text-xs text-charcoal-900">
                          {idx + 1}. {faq.question}
                        </span>
                        {faq.category ? (
                          <Badge variant="gold" size="xs">
                            {faq.category}
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-charcoal-600 leading-relaxed">{faq.answer}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenFaqEdit(faq)}
                      disabled={savingFaqs}
                      aria-label={`Edit FAQ ${idx + 1}`}
                      className="p-1.5 rounded-lg text-charcoal-500 hover:text-gold-700 hover:bg-gold-50 cursor-pointer"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteFaqId(faq.id)}
                      disabled={savingFaqs}
                      aria-label={`Delete FAQ ${idx + 1}`}
                      className="p-1.5 rounded-lg text-charcoal-400 hover:text-maroon-600 hover:bg-maroon-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 5: Legal Terms & Policy Editor */}
      {activeTab === 'legal' && (
        <LegalContentEditor
          legalType={legalType}
          onSelectLegalType={(nextType) => {
            if (nextType === legalType) return;
            setLegalType(nextType);
            setLegalSaveError('');
          }}
          legalMeta={legalMeta}
          onMetaChange={handleLegalMetaChange}
          sections={safeLegalSections}
          onSectionsChange={handleLegalSectionsChange}
          previewMarkdown={previewMarkdown}
          onTogglePreview={setPreviewMarkdown}
          tabLoading={tabLoading}
          savingLegal={savingLegal}
          hasUnsavedChanges={hasUnsavedLegalChanges}
          saveError={legalSaveError}
          onPublish={handleSaveLegal}
        />
      )}

      {/* FAQ Create / Edit Modal */}
      <Modal
        isOpen={isFaqModalOpen}
        onClose={() => setIsFaqModalOpen(false)}
        title={editingFaq ? 'Edit FAQ Item' : 'Create FAQ Item'}
        subtitle="Clarify customer questions regarding silk certification, handloom care, and virtual draping."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveFaq} className="space-y-4 pt-2">
          <div>
            <label
              htmlFor="faqQuestion"
              className="block text-xs font-semibold text-charcoal-800 mb-1"
            >
              Question *
            </label>
            <input
              id="faqQuestion"
              type="text"
              value={faqForm.question}
              onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })}
              required
              placeholder="Are all sarees 100% pure silk and certified?"
              className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label
              htmlFor="faqAnswer"
              className="block text-xs font-semibold text-charcoal-800 mb-1"
            >
              Answer *
            </label>
            <textarea
              id="faqAnswer"
              rows={4}
              value={faqForm.answer}
              onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })}
              required
              placeholder="Detailed answer explaining Silk Mark accreditation..."
              className="w-full rounded-xl border border-sand-300 p-2.5 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-sand-200">
            <button
              type="button"
              onClick={() => setIsFaqModalOpen(false)}
              className="px-3.5 py-2 rounded-xl border border-sand-300 text-xs text-charcoal-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingFaqs}
              className="px-4 py-2 rounded-xl bg-gold-600 hover:bg-gold-700 disabled:opacity-60 text-white text-xs font-semibold"
            >
              {savingFaqs ? 'Saving...' : editingFaq ? 'Save FAQ' : 'Create FAQ'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete FAQ Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteFaqId}
        onClose={() => setDeleteFaqId(null)}
        onConfirm={confirmDeleteFaq}
        isLoading={savingFaqs}
        title="Delete FAQ"
        description="Are you sure you wish to delete this question? It will be removed immediately from the mobile FAQ screen."
        confirmText="Confirm Delete"
      />

      {/* Support Channel Create / Edit Modal */}
      <Modal
        isOpen={isChannelModalOpen}
        onClose={() => setIsChannelModalOpen(false)}
        title={editingChannel ? 'Edit Support Concierge Channel' : 'Add Support Concierge Channel'}
        subtitle="Shown in the mobile client support drawer"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveChannel} className="space-y-4 pt-2">
          <div>
            <label
              htmlFor="channelType"
              className="block text-xs font-semibold text-charcoal-800 mb-1"
            >
              Channel Type *
            </label>
            <select
              id="channelType"
              value={channelForm.type}
              onChange={(e) => {
                const nextType = e.target.value;
                const meta = SUPPORT_TYPE_OPTIONS.find((opt) => opt.id === nextType);
                setChannelForm((prev) => ({
                  ...prev,
                  type: nextType,
                  label: editingChannel ? prev.label : meta?.defaultLabel || prev.label,
                }));
              }}
              className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs bg-white"
            >
              {SUPPORT_TYPE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="channelLabel"
              className="block text-xs font-semibold text-charcoal-800 mb-1"
            >
              Display Label *
            </label>
            <input
              id="channelLabel"
              type="text"
              value={channelForm.label}
              onChange={(e) => setChannelForm({ ...channelForm, label: e.target.value })}
              required
              placeholder="e.g. WhatsApp"
              className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label
              htmlFor="channelValue"
              className="block text-xs font-semibold text-charcoal-800 mb-1"
            >
              Contact Value (Phone / Handle / Email) *
            </label>
            <input
              id="channelValue"
              type="text"
              value={channelForm.value}
              onChange={(e) => setChannelForm({ ...channelForm, value: e.target.value })}
              required
              placeholder="+916374174404"
              className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label
              htmlFor="channelMessage"
              className="block text-xs font-semibold text-charcoal-800 mb-1"
            >
              Prefilled Message / Display Note
            </label>
            <input
              id="channelMessage"
              type="text"
              value={channelForm.message}
              onChange={(e) => setChannelForm({ ...channelForm, message: e.target.value })}
              placeholder="Namaste, I would like to enquire about a saree."
              className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-sand-200">
            <button
              type="button"
              onClick={() => setIsChannelModalOpen(false)}
              className="px-3.5 py-2 rounded-xl border border-sand-300 text-xs text-charcoal-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingChannels}
              className="px-4 py-2 rounded-xl bg-gold-600 hover:bg-gold-700 disabled:opacity-60 text-white text-xs font-semibold"
            >
              {savingChannels ? 'Saving...' : editingChannel ? 'Save Channel' : 'Add Channel'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
