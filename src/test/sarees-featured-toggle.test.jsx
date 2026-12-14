import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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

describe('SareesPage Top Picks (isFeatured) toggle', () => {
  let sareesDb;
  let failNextUpdate;

  beforeEach(() => {
    failNextUpdate = false;
    sareesDb = [
      {
        id: 'saree-1',
        title: 'Swarna Kanchipuram',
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
        title: 'Emerald Brocade',
        productCode: 'TSEMBCSR',
        codeParts: 'TS • EM • BC • SR',
        collectionLine: 'HERITAGE • HANDLOOM',
        numericPrice: 38000,
        isFeatured: false,
        isActive: true,
        images: [],
      },
    ];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const target = String(url);
      const method = (init.method || 'GET').toUpperCase();

      if (target.includes('/api/v1/admin/categories') && method === 'GET') {
        return jsonResponse({
          success: true,
          data: [{ id: 'sarees', label: 'Kanchipuram' }],
        });
      }

      if (target.includes('/api/v1/admin/sarees?') && method === 'GET') {
        return jsonResponse({
          success: true,
          data: {
            items: sareesDb.map((item) => ({ ...item })),
            total: sareesDb.length,
            totalPages: 1,
          },
        });
      }

      const updateMatch = target.match(/\/api\/v1\/admin\/sarees\/([^/?]+)$/);
      if (updateMatch && method === 'PUT') {
        if (failNextUpdate) {
          return jsonResponse(
            { success: false, error: { message: 'Update failed' } },
            500,
          );
        }
        const id = updateMatch[1];
        const patch = JSON.parse(init.body || '{}');
        const index = sareesDb.findIndex((item) => item.id === id);
        if (index === -1) {
          return jsonResponse(
            { success: false, error: { message: 'Not found' } },
            404,
          );
        }
        sareesDb[index] = { ...sareesDb[index], ...patch };
        return jsonResponse({ success: true, data: { ...sareesDb[index] } });
      }

      return jsonResponse({ success: false, error: { message: 'Unhandled route' } }, 404);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows featured state per saree and toggles isFeatured ON and OFF', async () => {
    renderSareesPage();

    expect(await screen.findByText('Swarna Kanchipuram')).toBeInTheDocument();
    expect(screen.getByText('Top Picks')).toBeInTheDocument();

    const removeFeaturedBtn = screen.getByRole('button', {
      name: /Remove Swarna Kanchipuram from Top Picks/i,
    });
    const addFeaturedBtn = screen.getByRole('button', {
      name: /Add Emerald Brocade to Top Picks/i,
    });

    expect(removeFeaturedBtn).toHaveAttribute('aria-pressed', 'true');
    expect(addFeaturedBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(addFeaturedBtn);

    await waitFor(() => {
      const updatedAddBtn = screen.getByRole('button', {
        name: /Remove Emerald Brocade from Top Picks/i,
      });
      expect(updatedAddBtn).toHaveAttribute('aria-pressed', 'true');
    });
    expect(await screen.findByText('Added to Top Picks')).toBeInTheDocument();
    expect(sareesDb.find((s) => s.id === 'saree-2')?.isFeatured).toBe(true);

    fireEvent.click(removeFeaturedBtn);

    await waitFor(() => {
      const updatedRemoveBtn = screen.getByRole('button', {
        name: /Add Swarna Kanchipuram to Top Picks/i,
      });
      expect(updatedRemoveBtn).toHaveAttribute('aria-pressed', 'false');
    });
    expect(await screen.findByText('Removed from Top Picks')).toBeInTheDocument();
    expect(sareesDb.find((s) => s.id === 'saree-1')?.isFeatured).toBe(false);
  });

  it('keeps state unchanged and shows an error toast if the toggle request fails', async () => {
    renderSareesPage();

    const addFeaturedBtn = await screen.findByRole('button', {
      name: /Add Emerald Brocade to Top Picks/i,
    });

    failNextUpdate = true;
    fireEvent.click(addFeaturedBtn);

    expect(await screen.findByText('Update failed')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Add Emerald Brocade to Top Picks/i }),
    ).toHaveAttribute('aria-pressed', 'false');
    expect(sareesDb.find((s) => s.id === 'saree-2')?.isFeatured).toBe(false);
  });
});
