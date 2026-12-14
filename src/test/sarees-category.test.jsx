import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { ToastProvider } from '../context/ToastContext';
import { SareesPage } from '../pages/SareesPage';

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function renderSareesPage() {
  return render(
    <ToastProvider>
      <SareesPage />
    </ToastProvider>,
  );
}

describe('SareesPage Category Selection, Editing & Filtering', () => {
  let categoriesDb;
  let sareesDb;
  let failNextUpdate;

  beforeEach(() => {
    failNextUpdate = false;
    categoriesDb = [
      { id: 'sarees', label: 'Kanchipuram', isActive: true },
      { id: 'katan', label: 'Banarasi', isActive: true },
      { id: 'bridal', label: 'Bridal', isActive: true },
      { id: 'vintage', label: 'Vintage Edit', isActive: false },
    ];

    sareesDb = [
      {
        id: 'saree-1',
        title: 'Swarna Kanchipuram',
        category: 'sarees',
        productCode: 'TSSWKRSR',
        codeParts: 'TS • SW • KR • SR',
        collectionLine: 'HERITAGE • HANDLOOM',
        numericPrice: 28500,
        isFeatured: true,
        isActive: true,
        images: [],
      },
      {
        id: 'saree-2',
        title: 'Heirloom Mystery Weave',
        category: 'legacy-loom',
        productCode: 'TSLGWSR',
        codeParts: 'TS • LG • WV • SR',
        collectionLine: 'HERITAGE',
        numericPrice: 31000,
        isFeatured: false,
        isActive: true,
        images: [],
      },
    ];
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function installFetchMock() {
    return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const target = String(url);
      const method = (init.method || 'GET').toUpperCase();

      if (target.includes('/api/v1/admin/categories') && method === 'GET') {
        return jsonResponse({ success: true, data: categoriesDb });
      }

      if (target.includes('/api/v1/admin/sarees?') && method === 'GET') {
        const parsed = new URL(target, 'http://localhost');
        const category = parsed.searchParams.get('category');
        const filtered =
          category && category !== 'all'
            ? sareesDb.filter((item) => item.category === category)
            : sareesDb;
        return jsonResponse({
          success: true,
          data: {
            items: filtered.map((item) => ({ ...item })),
            total: filtered.length,
            totalPages: 1,
          },
        });
      }

      if (target.endsWith('/api/v1/admin/sarees') && method === 'POST') {
        const body = JSON.parse(init.body || '{}');
        const created = {
          ...body,
          id: `saree-${sareesDb.length + 1}`,
          images: [],
        };
        sareesDb = [created, ...sareesDb];
        return jsonResponse({ success: true, data: created }, 201);
      }

      const updateMatch = target.match(/\/api\/v1\/admin\/sarees\/([^/?]+)$/);
      if (updateMatch && method === 'PUT') {
        if (failNextUpdate) {
          return jsonResponse(
            { success: false, error: { message: 'Category update failed' } },
            500,
          );
        }
        const id = updateMatch[1];
        const patch = JSON.parse(init.body || '{}');
        const index = sareesDb.findIndex((item) => item.id === id);
        if (index === -1) {
          return jsonResponse({ success: false, error: { message: 'Not found' } }, 404);
        }
        sareesDb[index] = { ...sareesDb[index], ...patch };
        return jsonResponse({ success: true, data: { ...sareesDb[index] } });
      }

      return jsonResponse({ success: false, error: { message: 'Unhandled route' } }, 404);
    });
  }

  it('allows selecting category when creating a new saree and editing it afterwards', async () => {
    const fetchSpy = installFetchMock();
    renderSareesPage();

    expect(await screen.findByText('Swarna Kanchipuram')).toBeInTheDocument();

    // 1. Create a saree and select "Banarasi" (katan)
    fireEvent.click(screen.getByRole('button', { name: /Add New Saree/i }));
    const categorySelect = screen.getByLabelText(/Category \*/i);
    expect(categorySelect).toHaveValue('sarees');
    expect(
      within(categorySelect).getByRole('option', { name: /Vintage Edit \(Hidden\)/i }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Saree title \*/i), {
      target: { value: 'Kashi Banarasi Kadwa' },
    });
    screen.getAllByPlaceholderText('Scarlet silk with a gold border').forEach((input, idx) => {
      fireEvent.change(input, { target: { value: `Handloom detail ${idx + 1}` } });
    });
    fireEvent.change(categorySelect, { target: { value: 'katan' } });
    fireEvent.click(screen.getByRole('button', { name: /^Save Saree$/i }));

    await waitFor(() => {
      expect(screen.getByText('Kashi Banarasi Kadwa')).toBeInTheDocument();
    });

    const postCall = fetchSpy.mock.calls.find(
      ([u, opts]) => String(u).endsWith('/api/v1/admin/sarees') && opts?.method === 'POST',
    );
    expect(JSON.parse(postCall[1].body).category).toBe('katan');

    // 2. Re-open Edit modal for the newly created saree and switch category to "Bridal"
    const editButtons = screen.getAllByTitle('Edit Saree Details');
    fireEvent.click(editButtons[0]);

    const editCategorySelect = screen.getByLabelText(/Category \*/i);
    expect(editCategorySelect).toHaveValue('katan');
    fireEvent.change(editCategorySelect, { target: { value: 'bridal' } });
    fireEvent.click(screen.getByRole('button', { name: /Update Saree/i }));

    await waitFor(() => {
      expect(
        screen.getByLabelText('Category for Kashi Banarasi Kadwa').value,
      ).toBe('bridal');
    });
  });

  it('preserves legacy categories in edit modal and supports inline quick-edit + category filtering', async () => {
    installFetchMock();
    renderSareesPage();

    expect(await screen.findByText('Heirloom Mystery Weave')).toBeInTheDocument();

    // Preserves legacy slug 'legacy-loom' in inline selector and edit modal
    const legacyRowSelect = screen.getByLabelText('Category for Heirloom Mystery Weave');
    expect(legacyRowSelect).toHaveValue('legacy-loom');

    // Change inline table category directly
    fireEvent.change(legacyRowSelect, { target: { value: 'katan' } });
    await waitFor(() => {
      expect(screen.getByLabelText('Category for Heirloom Mystery Weave')).toHaveValue('katan');
    });

    // API failure keeps previous category unchanged
    failNextUpdate = true;
    const swarnaRowSelect = screen.getByLabelText('Category for Swarna Kanchipuram');
    fireEvent.change(swarnaRowSelect, { target: { value: 'bridal' } });
    await waitFor(() => {
      expect(screen.getByText('Category update failed')).toBeInTheDocument();
    });
    expect(screen.getByLabelText('Category for Swarna Kanchipuram')).toHaveValue('sarees');

    // Filter table by Banarasi ('katan')
    failNextUpdate = false;
    fireEvent.change(screen.getByLabelText('Filter by category'), {
      target: { value: 'katan' },
    });

    await waitFor(() => {
      expect(screen.queryByText('Swarna Kanchipuram')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Heirloom Mystery Weave')).toBeInTheDocument();
  });
});
