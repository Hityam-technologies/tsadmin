import { apiRequest } from './apiClient';
import { mediaService } from './mediaService';
import { formatINR } from '../lib/utils';

export const BANGLE_MOTIFS = [
  { id: 'temple', label: 'Temple Nakshi', summary: 'Sculpted temple coins & warm antique gold bevel' },
  { id: 'kundan', label: 'Kundan Polki', summary: 'Uncut mirror kundan stones set in royal gold' },
  { id: 'lac', label: 'Festive Lac', summary: 'Hand-rolled crimson lac studded with zari dots' },
  { id: 'meenakari', label: 'Meenakari Enamel', summary: 'Peacock enamel inlay framed in fine gold filigree' },
  { id: 'pearl', label: 'Moti Pearl', summary: 'Clusters of freshwater ivory pearls over gold band' },
  { id: 'glass', label: 'Silk Glass', summary: 'Translucent velvet-sheen glass with catchlights' },
  { id: 'silk', label: 'Resham Silk', summary: 'Wrapped pattu silk thread with diagonal zari bands' },
  { id: 'kemp', label: 'Temple Kemp', summary: 'Cabochon ruby & emerald kemp stones on dark gold' },
];

export const BANGLE_BAND_THICKNESSES = [
  { id: 'thin', label: 'Thin Stackable', thicknessPx: 7.5, description: 'Sleek choodi band (7.5px)' },
  { id: 'medium', label: 'Classic Medium', thicknessPx: 10.5, description: 'Everyday kangan width (10.5px)' },
  { id: 'kada', label: 'Bold Kada', thicknessPx: 14, description: 'Statement bridal kada (14px)' },
];

export const BANGLE_SKIN_TONES = [
  { id: 'porcelain', label: 'Porcelain', swatch: '#F4D5C2' },
  { id: 'wheatish', label: 'Wheatish', swatch: '#DFB18B' },
  { id: 'caramel', label: 'Caramel', swatch: '#B87B52' },
  { id: 'espresso', label: 'Espresso', swatch: '#6F442C' },
];

export const BANGLE_CATEGORY_ICONS = [
  { id: 'ellipse-outline', label: 'Classic Bangle / Kada' },
  { id: 'diamond-outline', label: 'Kundan / Stone' },
  { id: 'sparkles-outline', label: 'Bridal / Festive' },
  { id: 'color-palette-outline', label: 'Meenakari / Colour' },
  { id: 'sunny-outline', label: 'Glass / Sheen' },
  { id: 'flower-outline', label: 'Floral / Temple' },
  { id: 'star-outline', label: 'Signature Edit' },
];

export const BANGLE_DEFAULT_CATEGORIES = [
  { id: 'kada', label: 'Kada', icon: 'ellipse-outline', sortOrder: 1, isActive: true },
  { id: 'kundan', label: 'Kundan', icon: 'diamond-outline', sortOrder: 2, isActive: true },
  { id: 'bridal', label: 'Bridal', icon: 'sparkles-outline', sortOrder: 3, isActive: true },
  { id: 'meenakari', label: 'Meenakari', icon: 'color-palette-outline', sortOrder: 4, isActive: true },
  { id: 'glass', label: 'Glass', icon: 'sunny-outline', sortOrder: 5, isActive: true },
];

export const BANGLE_DEFAULT_PALETTES = {
  temple: {
    primary: '#C5A253',
    highlight: '#F6E6A8',
    shadow: '#6E501A',
    rim: '#8A6724',
    accent: '#9C1C31',
    secondaryAccent: '#1E6B47',
    gemBorder: '#EBD38A',
    pearlShadow: '#D7C49E',
    inner: '#4A3310',
  },
  kundan: {
    primary: '#D4B05D',
    highlight: '#FFF6DA',
    shadow: '#7E5E1E',
    rim: '#A37D2C',
    accent: '#FAF4E8',
    secondaryAccent: '#8D1E32',
    gemBorder: '#E6C875',
    pearlShadow: '#D9CFC0',
    inner: '#594013',
  },
  lac: {
    primary: '#8B1A2D',
    highlight: '#D6455D',
    shadow: '#4E0A16',
    rim: '#C5A253',
    accent: '#F5DA82',
    secondaryAccent: '#1F7A52',
    gemBorder: '#E3B954',
    pearlShadow: '#EFE4CE',
    inner: '#3D0812',
  },
  meenakari: {
    primary: '#1E6E58',
    highlight: '#47A88C',
    shadow: '#0D3B2E',
    rim: '#D1A94E',
    accent: '#A91D3A',
    secondaryAccent: '#1B5799',
    gemBorder: '#EBC86E',
    pearlShadow: '#EFE7D4',
    inner: '#5A4115',
  },
  pearl: {
    primary: '#CBA654',
    highlight: '#FFF7E0',
    shadow: '#7B5C1E',
    rim: '#E4C475',
    accent: '#FAF6EE',
    secondaryAccent: '#B7263D',
    gemBorder: '#D8B767',
    pearlShadow: '#D6CFC0',
    inner: '#563D12',
  },
  glass: {
    primary: '#1C7C5B',
    highlight: '#68CFA8',
    shadow: '#0A3E2C',
    rim: '#319D77',
    accent: '#F7E7A9',
    secondaryAccent: '#C79B3B',
    gemBorder: '#A3ECD0',
    pearlShadow: '#D8EFE5',
    inner: '#062B1E',
  },
  silk: {
    primary: '#B32440',
    highlight: '#E55A74',
    shadow: '#5D0E1F',
    rim: '#D4AC4B',
    accent: '#F7DD8B',
    secondaryAccent: '#1C6C4D',
    gemBorder: '#E5C064',
    pearlShadow: '#EEDCC6',
    inner: '#430916',
  },
  kemp: {
    primary: '#B8913E',
    highlight: '#F0D887',
    shadow: '#5D4313',
    rim: '#825F1C',
    accent: '#9E142D',
    secondaryAccent: '#126946',
    gemBorder: '#F2D98D',
    pearlShadow: '#DFCEB2',
    inner: '#3F2B0B',
  },
};

export function thicknessPxFromBand(bandThickness) {
  const found = BANGLE_BAND_THICKNESSES.find((item) => item.id === bandThickness);
  return found ? found.thicknessPx : 10.5;
}

export function getDefaultPalette(motif = 'temple') {
  return { ...(BANGLE_DEFAULT_PALETTES[motif] || BANGLE_DEFAULT_PALETTES.temple) };
}

/**
 * Prompt for turning a real catalog photo into the transparent wrist strip
 * the app lays across the hand. The shopper never sees a drawn stand-in.
 *
 * Individual → single band (1600×480), same as before.
 * Set → whole matched stack as one try-on image (taller canvas).
 */
export function buildTryOnImagePrompt(title = '', options = {}) {
  const name = String(title || '').trim() || 'this bangle';
  const listingType = options.listingType === 'set' ? 'set' : 'individual';
  const pieceCount = Math.min(
    24,
    Math.max(2, Number(options.pieceCount) || 2),
  );

  if (listingType === 'set') {
    return [
      `Use the attached product photo of ${name} as the only reference for shape, metal colour, stones, and pattern.`,
      '',
      `Create one try-on image for a jewellery shopping app. This product is a SET of ${pieceCount} matching bangles sold together:`,
      `- Show the COMPLETE set of ${pieceCount} bangles from the side, stacked as one horizontal group the way the full set rests across a wrist.`,
      '- Keep every band from the set visible and aligned together as one piece of artwork (not separate files).',
      '- Transparent background, PNG. No hand, no arm, no mannequin, no floor, no shadow, no text, no watermark, and no extra unrelated jewellery.',
      '- Keep the real pieces from the photo. Do not invent a new pattern, a cartoon, or a different design.',
      '- Centre the full set so it spans most of the width, with clear transparent space above and below the stack.',
      '- Canvas size: 1600 × 900 pixels (taller so the whole set reads clearly for try-on).',
    ].join('\n');
  }

  return [
    `Use the attached product photo of ${name} as the only reference for shape, metal colour, stones, and pattern.`,
    '',
    'Create one try-on image for a jewellery shopping app:',
    '- Show this exact bangle from the side, as one horizontal band, the way it rests across a wrist.',
    '- Transparent background, PNG. No hand, no arm, no mannequin, no floor, no shadow, no text, no watermark, and no extra bangles.',
    '- Keep the real piece from the photo. Do not invent a new pattern, a cartoon, or a different design.',
    '- Centre the bangle so it spans most of the width, with clear transparent space above and below.',
    '- Canvas size: 1600 × 480 pixels.',
  ].join('\n');
}

function parseMoneyField(row, numericKey, displayKey) {
  const numeric = row?.[numericKey];
  if (numeric != null && Number.isFinite(Number(numeric)) && Number(numeric) >= 0) {
    return String(numeric);
  }
  const raw = row?.[displayKey];
  if (raw == null || raw === '') return '';
  const parsed = Number(String(raw).replace(/[^0-9.]/g, ''));
  return Number.isFinite(parsed) && parsed >= 0 ? String(parsed) : '';
}

/**
 * Resolve set vs individual for the admin editor (matches API + legacy rows).
 * Prefer explicit listingType / isSet; fall back to pieceCount >= 2 for older rows.
 */
export function resolveListingTypeFromRow(row) {
  if (!row || typeof row !== 'object') return 'set';
  if (row.listingType === 'set' || row.isSet === true) return 'set';
  const pieceCount = Number(row.pieceCount);
  if (Number.isFinite(pieceCount) && pieceCount >= 2) return 'set';
  if (row.listingType === 'individual') return 'individual';
  return 'individual';
}

/**
 * Normalizes a bangle record (from API or preset) into editor form state.
 * Handles both admin REST naming and mobile presentBangle() aliases.
 */
export function bangleToFormState(row) {
  const motif = row?.motif || row?.finish || 'temple';
  const bandThickness = row?.bandThickness || 'medium';
  const defaultPalette = getDefaultPalette(motif);
  const rawPalette = row?.palette && typeof row.palette === 'object' ? row.palette : {};

  const images = Array.isArray(row?.images)
    ? row.images
        .map((img) => {
          if (typeof img === 'string') return { url: img.trim() };
          if (img?.url) return { url: String(img.url).trim(), ...(img.key ? { key: img.key } : {}) };
          return null;
        })
        .filter(Boolean)
    : [];

  if (images.length === 0 && (row?.image || row?.coverImageUrl)) {
    const fallbackUrl = typeof row.image === 'string' ? row.image : row.image?.uri || row.coverImageUrl;
    if (fallbackUrl) images.push({ url: String(fallbackUrl).trim() });
  }

  const overlayRaw =
    row?.overlayImage || row?.overlayUrl || row?.handOverlayUrl || row?.tryOnOverlayUrl || '';
  const overlayImage =
    typeof overlayRaw === 'string' ? overlayRaw : overlayRaw?.uri || overlayRaw?.url || '';

  const isNew = !row || (!row.id && !row.slug);
  const listingType = isNew ? 'set' : resolveListingTypeFromRow(row);
  const pieceCountRaw = Number(row?.pieceCount);
  const pieceCount =
    listingType === 'set'
      ? String(
          Math.min(
            24,
            Math.max(2, Number.isFinite(pieceCountRaw) ? pieceCountRaw : isNew ? 4 : 2),
          ),
        )
      : '1';
  const alsoAvailableIndividually =
    listingType === 'set' && Boolean(row?.alsoAvailableIndividually);
  const perPieceParsed = parseMoneyField(row, 'numericPerPiecePrice', 'perPiecePrice');
  const perPiece =
    listingType === 'set' && alsoAvailableIndividually && perPieceParsed ? perPieceParsed : '';

  return {
    title: row?.title || row?.name || '',
    category: row?.category || 'kada',
    productCode: row?.productCode || row?.sku || '',
    material: row?.material || '',
    description: row?.description || '',
    listingType,
    pieceCount,
    alsoAvailableIndividually,
    numericPerPiecePrice: alsoAvailableIndividually ? perPiece : '',
    motif,
    bandThickness,
    thicknessPx: Number(row?.thicknessPx) || thicknessPxFromBand(bandThickness),
    numericPrice: row ? parseMoneyField(row, 'numericPrice', 'price') : '',
    numericMrp: row ? parseMoneyField(row, 'numericMrp', 'mrp') : '',
    stockQuantity:
      row?.stockQuantity != null && Number.isFinite(Number(row.stockQuantity))
        ? String(row.stockQuantity)
        : '1',
    palette: {
      ...defaultPalette,
      ...Object.fromEntries(
        Object.entries(rawPalette).filter(([, val]) => typeof val === 'string' && val.trim()),
      ),
    },
    images,
    overlayImage: String(overlayImage || '').trim(),
    overlayKey: String(row?.overlayKey || '').trim(),
    isActive: row?.isActive !== undefined ? Boolean(row.isActive) : true,
    isFeatured: Boolean(row?.isFeatured),
  };
}

/**
 * Serializes editor form state to the payload expected by the backend and mobile presentBangle().
 */
export function buildBanglePayload(form) {
  const numericPriceNum = Number(form.numericPrice);
  const hasPrice = form.numericPrice !== '' && Number.isFinite(numericPriceNum) && numericPriceNum > 0;
  const numericMrpNum = form.numericMrp === '' || form.numericMrp == null ? 0 : Number(form.numericMrp);
  const hasMrp = Number.isFinite(numericMrpNum) && numericMrpNum > 0;
  const stockParsed = Number.parseInt(form.stockQuantity, 10);
  const stockQuantity = Number.isFinite(stockParsed) && stockParsed >= 0 ? stockParsed : 1;
  const normalizedImages = (form.images || [])
    .map((img) => {
      if (typeof img === 'string') return { url: img.trim() };
      return img?.url ? { url: String(img.url).trim(), ...(img.key ? { key: img.key } : {}) } : null;
    })
    .filter((img) => img && img.url);

  const coverUrl = normalizedImages[0]?.url || '';
  const overlayUrl = String(form.overlayImage || '').trim();
  const parsedThickness = Number(form.thicknessPx);
  const thicknessPx =
    Number.isFinite(parsedThickness) && parsedThickness >= 4 && parsedThickness <= 32
      ? parsedThickness
      : thicknessPxFromBand(form.bandThickness);

  const listingType = form.listingType === 'set' ? 'set' : 'individual';
  const pieceParsed = Number.parseInt(form.pieceCount, 10);
  const pieceCount =
    listingType === 'set'
      ? Math.min(24, Math.max(2, Number.isFinite(pieceParsed) ? pieceParsed : 2))
      : 1;
  const alsoAvailableIndividually =
    listingType === 'set' && Boolean(form.alsoAvailableIndividually);
  const perPieceNum = Number(form.numericPerPiecePrice);
  const hasPerPiece =
    alsoAvailableIndividually &&
    form.numericPerPiecePrice !== '' &&
    Number.isFinite(perPieceNum) &&
    perPieceNum > 0;

  return {
    title: String(form.title || '').trim(),
    category: String(form.category || 'kada').trim().toLowerCase(),
    productCode: String(form.productCode || '').trim(),
    material: String(form.material || '').trim(),
    description: String(form.description || '').trim(),
    listingType,
    pieceCount,
    alsoAvailableIndividually,
    numericPerPiecePrice: hasPerPiece ? perPieceNum : 0,
    perPiecePrice: hasPerPiece ? perPieceNum : 0,
    motif: String(form.motif || 'temple').trim().toLowerCase(),
    bandThickness: form.bandThickness || 'medium',
    thicknessPx,
    numericPrice: hasPrice ? numericPriceNum : 0,
    numericMrp: hasMrp ? numericMrpNum : 0,
    price: hasPrice ? formatINR(numericPriceNum) : '',
    stockQuantity,
    palette: { ...getDefaultPalette(form.motif), ...(form.palette || {}) },
    images: normalizedImages,
    image: coverUrl,
    coverImageUrl: coverUrl,
    overlayImage: overlayUrl,
    tryOnOverlayUrl: overlayUrl,
    ...(form.overlayKey !== undefined ? { overlayKey: String(form.overlayKey || '').trim() } : {}),
    isActive: Boolean(form.isActive),
    isFeatured: Boolean(form.isFeatured),
  };
}

export const bangleService = {
  async getBangles(params = {}) {
    return apiRequest('/admin/bangles', {
      method: 'GET',
      query: {
        search: params.search,
        category: params.category,
        motif: params.motif,
        listingType: params.listingType,
        stock: params.stock,
        status: params.status,
        sortBy: params.sortBy,
        page: params.page,
        limit: params.limit,
      },
    });
  },

  async getBangleById(id) {
    return apiRequest(`/admin/bangles/${encodeURIComponent(id)}`, { method: 'GET' });
  },

  async createBangle(data) {
    return apiRequest('/admin/bangles', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateBangle(id, data) {
    return apiRequest(`/admin/bangles/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async duplicateBangle(id) {
    return apiRequest(`/admin/bangles/${encodeURIComponent(id)}/duplicate`, {
      method: 'POST',
    });
  },

  async deleteBangle(id) {
    return apiRequest(`/admin/bangles/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async bulkAction(ids, action) {
    return apiRequest('/admin/bangles/bulk', {
      method: 'POST',
      body: JSON.stringify({ ids, action }),
    });
  },

  async getBangleCategories() {
    return apiRequest('/admin/bangle-categories', { method: 'GET' });
  },

  async createBangleCategory(data) {
    return apiRequest('/admin/bangle-categories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateBangleCategory(id, data) {
    return apiRequest(`/admin/bangle-categories/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async deleteBangleCategory(id) {
    return apiRequest(`/admin/bangle-categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async reorderBangleCategories(orderedIds) {
    return apiRequest('/admin/bangle-categories/reorder', {
      method: 'PUT',
      body: JSON.stringify({ order: orderedIds }),
    });
  },

  async uploadBanglePhotos(files) {
    const res = await mediaService.uploadBangleImages(files);
    if (res.success && Array.isArray(res.data?.images)) {
      return { success: true, data: res.data.images };
    }
    return res;
  },

  async uploadBanglePhoto(file) {
    const res = await mediaService.uploadImage(file, 'bangles');
    if (!res.success && res.error?.code === 'BAD_FOLDER') {
      return {
        ...res,
        error: {
          ...res.error,
          message:
            "Backend folder 'bangles' is not enabled yet. Paste an image URL or enable 'bangles' on the backend.",
        },
      };
    }
    return res;
  },

  async uploadBangleOverlay(file) {
    const primary = await mediaService.uploadImage(file, 'bangles');
    if (primary.success || primary.error?.code !== 'BAD_FOLDER') {
      return primary;
    }
    // Hand try-on overlays already have the whitelisted 'try-on' folder on the backend
    return mediaService.uploadImage(file, 'try-on');
  },
};
