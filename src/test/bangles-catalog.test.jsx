import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ToastProvider } from '../context/ToastContext';
import { BanglesPage } from '../pages/BanglesPage';
import { BangleWristStagePreview } from '../components/bangles/BangleSvgPreview';
import {
  bangleService,
  bangleToFormState,
  buildBanglePayload,
  getDefaultPalette,
  thicknessPxFromBand,
} from '../services/bangleService';

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function renderBanglesPage() {
  return render(
    <ToastProvider>
      <BanglesPage />
    </ToastProvider>,
  );
}

describe('Bangles Schema, Service & Admin UI', () => {
  let banglesDb;
  let categoriesDb;

  beforeEach(() => {
    banglesDb = [
      {
        id: 'bangle-1',
        title: 'Lakshmi Nakshi Kada',
        category: 'kada',
        motif: 'temple',
        bandThickness: 'kada',
        thicknessPx: 14,
        numericPrice: 8500,
        price: '₹8,500',
        palette: getDefaultPalette('temple'),
        images: [{ url: 'https://ik.imagekit.io/ts/lakshmi-kada.jpg' }],
        overlayImage: 'https://ik.imagekit.io/ts/lakshmi-strip.png',
        isActive: true,
        isFeatured: true,
      },
      {
        id: 'bangle-2',
        title: 'Jaipur Kundan Pair',
        category: 'kundan',
        motif: 'kundan',
        bandThickness: 'medium',
        thicknessPx: 10.5,
        numericPrice: 4200,
        price: '₹4,200',
        palette: getDefaultPalette('kundan'),
        images: [],
        overlayImage: '',
        isActive: true,
        isFeatured: false,
      },
    ];

    categoriesDb = [
      { id: 'kada', slug: 'kada', label: 'Kada', icon: 'ellipse-outline', isActive: true, sortOrder: 1 },
      { id: 'kundan', slug: 'kundan', label: 'Kundan', icon: 'diamond-outline', isActive: true, sortOrder: 2 },
    ];
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('normalizes mobile presentBangle aliases and serializes backend payload', () => {
    expect(thicknessPxFromBand('thin')).toBe(7.5);
    expect(thicknessPxFromBand('medium')).toBe(10.5);
    expect(thicknessPxFromBand('kada')).toBe(14);

    const form = bangleToFormState({
      name: 'Antique Kemp Valayal',
      finish: 'kemp',
      bandThickness: 'kada',
      numericPrice: 5400,
      numericMrp: 6200,
      productCode: 'TSKMP01',
      material: 'Temple Gold Brass',
      description: 'Handcrafted temple ruby kemp kada',
      stockQuantity: 4,
      coverImageUrl: 'https://ik.imagekit.io/ts/kemp.jpg',
      handOverlayUrl: 'https://ik.imagekit.io/ts/kemp-strip.png',
    });

    expect(form.title).toBe('Antique Kemp Valayal');
    expect(form.motif).toBe('kemp');
    expect(form.thicknessPx).toBe(14);
    expect(form.productCode).toBe('TSKMP01');
    expect(form.stockQuantity).toBe('4');
    expect(form.images).toEqual([{ url: 'https://ik.imagekit.io/ts/kemp.jpg' }]);
    expect(form.overlayImage).toBe('https://ik.imagekit.io/ts/kemp-strip.png');

    const payload = buildBanglePayload(form);
    expect(payload.price).toBe('₹5,400');
    expect(payload.numericPrice).toBe(5400);
    expect(payload.numericMrp).toBe(6200);
    expect(payload.productCode).toBe('TSKMP01');
    expect(payload.material).toBe('Temple Gold Brass');
    expect(payload.stockQuantity).toBe(4);
    expect(payload.image).toBe('https://ik.imagekit.io/ts/kemp.jpg');
    expect(payload.tryOnOverlayUrl).toBe('https://ik.imagekit.io/ts/kemp-strip.png');
    expect(payload.palette).toHaveProperty('primary');
    expect(payload.palette).toHaveProperty('secondaryAccent');
    expect(payload.palette).toHaveProperty('gemBorder');
  });

  it('uploads bangle gallery photos to /media/upload/bangle endpoint', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({
        success: true,
        data: {
          images: [{ url: 'https://ik.imagekit.io/ts/bangles/one.jpg', key: 'imagekit:ik1' }],
        },
      }, 201),
    );
    const file = new File(['jpg-bytes'], 'one.jpg', { type: 'image/jpeg' });
    const res = await bangleService.uploadBanglePhotos([file]);
    expect(res.success).toBe(true);
    expect(res.data[0].url).toContain('/bangles/');
    expect(String(fetchSpy.mock.calls[0][0])).toContain('/api/v1/media/upload/bangle');
  });

  it('falls back to whitelisted try-on folder when uploading bangle PNG strip if bangles folder is disabled', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        jsonResponse({ success: false, error: { code: 'BAD_FOLDER', message: 'Invalid folder' } }, 400),
      )
      .mockResolvedValueOnce(
        jsonResponse({ success: true, data: { url: 'https://ik.imagekit.io/ts/try-on/strip.png' } }, 200),
      );

    const file = new File(['png-bytes'], 'strip.png', { type: 'image/png' });
    const res = await bangleService.uploadBangleOverlay(file);

    expect(res.success).toBe(true);
    expect(res.data.url).toBe('https://ik.imagekit.io/ts/try-on/strip.png');
    expect(String(fetchSpy.mock.calls[0][0])).toContain('folder=bangles');
    expect(String(fetchSpy.mock.calls[1][0])).toContain('folder=try-on');
  });

  it('renders graceful error and retry UI without crashing when backend bangles route fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({ success: false, error: { code: 'NOT_FOUND', message: 'Route not found' } }, 404),
    );

    renderBanglesPage();

    expect(await screen.findByText(/Unable to load Bangles catalog/i)).toBeInTheDocument();
    expect(screen.getByText(/Could not load bangles/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Bangle Categories/i })).not.toBeInTheDocument();
  });

  it('lists bangles and creates one from product and try-on photos', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const target = String(url);
      const method = (init.method || 'GET').toUpperCase();

      if (target.includes('/api/v1/admin/bangle-categories') && method === 'GET') {
        return jsonResponse({ success: true, data: categoriesDb });
      }
      if (target.includes('/api/v1/admin/bangle-categories') && method === 'POST') {
        const body = JSON.parse(init.body || '{}');
        const created = { ...body };
        categoriesDb = [...categoriesDb, created];
        return jsonResponse({ success: true, data: created }, 201);
      }

      if (target.includes('/api/v1/admin/bangles') && method === 'GET') {
        return jsonResponse({
          success: true,
          data: {
            items: banglesDb,
            total: banglesDb.length,
            page: 1,
            totalPages: 1,
          },
        });
      }
      if (target.endsWith('/api/v1/admin/bangles') && method === 'POST') {
        const body = JSON.parse(init.body || '{}');
        const created = { ...body, id: `bangle-${banglesDb.length + 1}` };
        banglesDb = [created, ...banglesDb];
        return jsonResponse({ success: true, data: created }, 201);
      }
      if (target.match(/\/api\/v1\/admin\/bangles\/[^/]+$/) && method === 'PUT') {
        const id = target.split('/').pop();
        const patch = JSON.parse(init.body || '{}');
        banglesDb = banglesDb.map((b) => (b.id === id ? { ...b, ...patch } : b));
        return jsonResponse({ success: true, data: banglesDb.find((b) => b.id === id) });
      }

      return jsonResponse({ success: false, error: { message: 'Unhandled mock route' } }, 404);
    });

    renderBanglesPage();

    expect(await screen.findByText('Lakshmi Nakshi Kada')).toBeInTheDocument();
    expect(screen.getByText('Jaipur Kundan Pair')).toBeInTheDocument();
    expect(screen.getByText('Try-on photo')).toBeInTheDocument();
    expect(screen.getByText('Needs try-on photo')).toBeInTheDocument();

    // Verify SareesPage-style Top Picks & Active toggles on bangle rows
    const featuredLakshmiBtn = screen.getByRole('button', {
      name: 'Remove Lakshmi Nakshi Kada from Top Picks',
    });
    const addJaipurTopPickBtn = screen.getByRole('button', {
      name: 'Add Jaipur Kundan Pair to Top Picks',
    });
    expect(featuredLakshmiBtn).toHaveAttribute('aria-pressed', 'true');
    expect(addJaipurTopPickBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(addJaipurTopPickBtn);
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Remove Jaipur Kundan Pair from Top Picks' })
      ).toHaveAttribute('aria-pressed', 'true');
    });

    fireEvent.click(featuredLakshmiBtn);
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Add Lakshmi Nakshi Kada to Top Picks' })
      ).toHaveAttribute('aria-pressed', 'false');
    });

    const jaipurActiveBtn = screen.getByRole('button', {
      name: /^(Hide|Publish) Jaipur Kundan Pair$/i,
    });
    const wasActive = jaipurActiveBtn.getAttribute('aria-pressed') === 'true';
    fireEvent.click(jaipurActiveBtn);
    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: wasActive ? 'Publish Jaipur Kundan Pair' : 'Hide Jaipur Kundan Pair',
        })
      ).toHaveAttribute('aria-pressed', String(!wasActive));
    });
    // Restore Jaipur Active state before creation/other assertions
    fireEvent.click(
      screen.getByRole('button', {
        name: wasActive ? 'Publish Jaipur Kundan Pair' : 'Hide Jaipur Kundan Pair',
      })
    );
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /^(Hide|Publish) Jaipur Kundan Pair$/i })
      ).toHaveAttribute('aria-pressed', String(wasActive));
    });

    // Verify Top Picks state stays unchanged if the update request fails
    const originalFetchImpl = globalThis.fetch.getMockImplementation();
    globalThis.fetch.mockImplementationOnce(async () =>
      jsonResponse({ success: false, error: { message: 'Update failed' } }, 500)
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Add Lakshmi Nakshi Kada to Top Picks' })
    );
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Add Lakshmi Nakshi Kada to Top Picks' })
      ).toHaveAttribute('aria-pressed', 'false');
    });
    if (originalFetchImpl) {
      globalThis.fetch.mockImplementation(originalFetchImpl);
    }

    fireEvent.click(screen.getByRole('button', { name: /Add Bangle/i }));

    fireEvent.change(screen.getByLabelText(/Bangle Title/i), {
      target: { value: 'Madurai Kemp Kada' },
    });
    fireEvent.change(screen.getByLabelText(/Price \(INR\)/i), {
      target: { value: '6900' },
    });
    fireEvent.change(screen.getByLabelText(/Product photo URL/i), {
      target: { value: 'https://ik.imagekit.io/ts/madurai.jpg' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Add$/ }));
    fireEvent.change(screen.getByLabelText(/Try-on image URL/i), {
      target: { value: 'https://ik.imagekit.io/ts/madurai-strip.png' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Create Bangle/i }));

    await waitFor(() => {
      expect(screen.getByText('Madurai Kemp Kada')).toBeInTheDocument();
    });
    expect(screen.queryByLabelText(/Bangle Category/i)).not.toBeInTheDocument();
  });

  it('shows the try-on photo on the wrist and asks for one when it is missing', () => {
    const { rerender } = render(
      <BangleWristStagePreview overlayImage="" skinTone="wheatish" />,
    );
    expect(screen.getByText('Needs try-on photo')).toBeInTheDocument();
    expect(screen.getByText(/wrist stays empty/i)).toBeInTheDocument();

    rerender(
      <BangleWristStagePreview
        overlayImage="https://ik.imagekit.io/ts/overlay.png"
        skinTone="espresso"
      />,
    );
    expect(screen.getByText('Try-on photo')).toBeInTheDocument();
    expect(screen.getByAltText('Wrist try-on photo')).toHaveAttribute(
      'src',
      'https://ik.imagekit.io/ts/overlay.png',
    );
  });
});
