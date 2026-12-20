import React from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '../context/ToastContext';
import { ContentStudioPage } from '../pages/ContentStudioPage';
import { ErrorBoundary } from '../components/common/ErrorBoundary';

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function renderContentStudio() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <ContentStudioPage />
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('Content Studio Tabs & Backend Payload Alignment', () => {
  let supportChannelsDb;
  let faqItemsDb;
  let legalDb;

  beforeEach(() => {
    supportChannelsDb = [
      {
        id: 'whatsapp',
        type: 'whatsapp',
        label: 'WhatsApp',
        value: '+916374174404',
        message: 'Namaste, I would like to order a saree.',
        sortOrder: 1,
      },
      {
        id: 'instagram',
        type: 'instagram',
        label: 'Instagram',
        value: 'tripuraasangrahah',
        message: '',
        sortOrder: 2,
      },
    ];

    faqItemsDb = [
      {
        id: '1',
        question: 'Are all sarees 100% pure silk?',
        answer: 'Yes, each drape carries Silk Mark accreditation.',
        sortOrder: 0,
      },
      {
        id: '2',
        question: 'What is the return policy?',
        answer: 'No returns after purchase.',
        sortOrder: 1,
      },
    ];

    legalDb = {
      terms: {
        title: 'Terms & Conditions',
        effectiveDate: 'November 2026',
        sections: [
          null,
          { id: 's1', title: '1. Collection', content: 'Handloom sarees.' },
        ],
      },
      policy: {
        title: 'Privacy & Data Protection',
        effectiveDate: 'November 2026',
        sections: [
          { id: 'p1', title: '1. Data Usage', content: 'Processed securely.' },
        ],
      },
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads, adds, edits, and reorders Support, FAQ, and Legal tabs without crashing on backend object envelopes', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const target = String(url);
      const method = (init.method || 'GET').toUpperCase();

      if (target.endsWith('/api/v1/admin/content/hero')) {
        return jsonResponse({ success: true, data: { mode: 'video', title: 'Tripuraa' } });
      }
      if (target.endsWith('/api/v1/admin/content/store')) {
        return jsonResponse({ success: true, data: { name: 'Tripuraa Loom House' } });
      }
      if (target.endsWith('/api/v1/admin/content/support')) {
        if (method === 'PUT') {
          const body = JSON.parse(init.body || '{}');
          supportChannelsDb = body.channels;
          return jsonResponse({ success: true, data: { channels: supportChannelsDb } });
        }
        return jsonResponse({ success: true, data: { channels: supportChannelsDb } });
      }
      if (target.endsWith('/api/v1/admin/content/faq')) {
        if (method === 'PUT') {
          const body = JSON.parse(init.body || '{}');
          faqItemsDb = body.items;
          return jsonResponse({ success: true, data: { items: faqItemsDb } });
        }
        return jsonResponse({ success: true, data: { items: faqItemsDb } });
      }
      const legalMatch = target.match(/\/api\/v1\/admin\/content\/legal\/(terms|policy)$/);
      if (legalMatch) {
        const key = legalMatch[1];
        if (method === 'PUT') {
          const body = JSON.parse(init.body || '{}');
          legalDb[key] = { ...legalDb[key], ...body };
        }
        return jsonResponse({ success: true, data: legalDb[key] });
      }

      return jsonResponse({ success: false, error: { message: 'Not found' } }, 404);
    });

    renderContentStudio();
    expect(await screen.findByText('Mobile Home Hero')).toBeInTheDocument();

    // 1. Switch to Support Concierge Channels tab (backend wraps in { channels })
    fireEvent.click(screen.getByRole('button', { name: /Support Concierge Channels/i }));
    expect(await screen.findByText('WhatsApp')).toBeInTheDocument();
    expect(screen.getByText('Instagram')).toBeInTheDocument();

    // Add a Helpline channel verifying supportSchema payload ({ type, label, value, message, sortOrder })
    fireEvent.click(screen.getByRole('button', { name: /Add Channel/i }));
    fireEvent.change(screen.getByLabelText(/Channel Type/i), { target: { value: 'phone' } });
    fireEvent.change(screen.getByLabelText(/Contact Value/i), { target: { value: '18008907264' } });
    fireEvent.change(screen.getByLabelText(/Prefilled Message/i), { target: { value: 'Toll free support' } });
    const submitBtns = screen.getAllByRole('button', { name: /Add Channel/i });
    fireEvent.click(submitBtns[submitBtns.length - 1]);

    await waitFor(() => {
      expect(screen.getByText('Helpline')).toBeInTheDocument();
    });
    const lastPutSupport = fetchSpy.mock.calls.findLast(
      ([u, opts]) => String(u).endsWith('/support') && opts?.method === 'PUT',
    );
    expect(JSON.parse(lastPutSupport[1].body).channels[2]).toMatchObject({
      type: 'phone',
      label: 'Helpline',
      value: '18008907264',
      message: 'Toll free support',
      sortOrder: 3,
    });

    // 2. Switch to FAQ Manager tab (backend wraps in { items })
    fireEvent.click(screen.getByRole('button', { name: /FAQ Manager/i }));
    expect(await screen.findByText(/1\. Are all sarees 100% pure silk\?/)).toBeInTheDocument();
    expect(screen.getByText(/2\. What is the return policy\?/)).toBeInTheDocument();

    // Create new FAQ via PUT /api/v1/admin/content/faq with { items }
    fireEvent.click(screen.getByRole('button', { name: /Add FAQ/i }));
    fireEvent.change(screen.getByLabelText(/Question/i), {
      target: { value: 'How do I book bespoke bridal?' },
    });
    fireEvent.change(screen.getByLabelText(/Answer/i), {
      target: { value: 'Book on WhatsApp video consultation.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create FAQ/i }));

    await waitFor(() => {
      expect(screen.getByText(/3\. How do I book bespoke bridal\?/)).toBeInTheDocument();
    });

    // 3. Switch to Legal Terms & Policy (includes null entry in sections to ensure defensive normalization)
    fireEvent.click(screen.getByRole('button', { name: /Legal Terms & Policy/i }));
    expect(await screen.findByDisplayValue('1. Collection')).toBeInTheDocument();

    // Switch between Privacy Policy and Live Preview cleanly
    fireEvent.click(screen.getByRole('button', { name: /Privacy Policy/i }));
    expect(await screen.findByDisplayValue('1. Data Usage')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Live Preview/i }));
    expect(screen.getByText(/Tripuraa Sangrahah — Privacy & Data Protection/)).toBeInTheDocument();
  });

  it('handles HTTP failures gracefully across Support, FAQ, Legal, and Store tabs without white-screen crash', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      jsonResponse({ success: false, error: { message: 'Backend down' } }, 500),
    );

    renderContentStudio();

    fireEvent.click(screen.getByRole('button', { name: /Support Concierge Channels/i }));
    expect(await screen.findByText(/No support channels configured yet/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /FAQ Manager/i }));
    expect(await screen.findByText(/No FAQs published yet/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Legal Terms & Policy/i }));
    expect(await screen.findByRole('button', { name: /Append Additional Clause/i })).toBeInTheDocument();
  });

  it('lets the admin hide, rename, and fully edit the FAQ, Terms, and Privacy pages', async () => {
    const puts = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      const target = String(url);
      const method = (init.method || 'GET').toUpperCase();
      if (target.endsWith('/api/v1/admin/content/hero')) {
        return jsonResponse({ success: true, data: { mode: 'video', title: 'Tripuraa' } });
      }
      if (target.endsWith('/api/v1/admin/content/faq')) {
        if (method === 'PUT') {
          puts.push({ page: 'faq', body: JSON.parse(init.body || '{}') });
          return jsonResponse({ success: true, data: { items: faqItemsDb, ...JSON.parse(init.body || '{}') } });
        }
        return jsonResponse({
          success: true,
          data: { items: faqItemsDb, isActive: true, menuLabel: 'FAQ', title: '', intro: '' },
        });
      }
      const legalMatch = target.match(/\/api\/v1\/admin\/content\/legal\/(terms|policy)$/);
      if (legalMatch) {
        const key = legalMatch[1];
        if (method === 'PUT') {
          const body = JSON.parse(init.body || '{}');
          puts.push({ page: key, body });
          legalDb[key] = { ...legalDb[key], ...body };
        }
        return jsonResponse({ success: true, data: legalDb[key] });
      }
      return jsonResponse({ success: false, error: { message: 'Not found' } }, 404);
    });

    renderContentStudio();
    expect(await screen.findByText('Mobile Home Hero')).toBeInTheDocument();

    // FAQ: hide from the app and rename it. Only the settings are sent, never the questions.
    fireEvent.click(screen.getByRole('button', { name: /FAQ Manager/i }));
    expect(await screen.findByText(/1\. Are all sarees 100% pure silk\?/)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/Show FAQ in app/i));
    fireEvent.change(screen.getByLabelText(/Menu label/i), { target: { value: 'Help Centre' } });
    fireEvent.click(screen.getByRole('button', { name: /Save page settings/i }));
    await waitFor(() => expect(puts.some((p) => p.page === 'faq')).toBe(true));
    const faqPut = puts.find((p) => p.page === 'faq').body;
    expect(faqPut).toMatchObject({ isActive: false, menuLabel: 'Help Centre' });
    expect(faqPut.items).toBeUndefined();

    // Legal: edit the text around the clauses, reorder a clause, hide the page, publish
    fireEvent.click(screen.getByRole('button', { name: /Legal Terms & Policy/i }));
    expect(await screen.findByDisplayValue('1. Collection')).toBeInTheDocument();
    expect(screen.queryByLabelText(/Effective date/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Contact phone/i)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Introduction/i), { target: { value: 'New intro.' } });
    fireEvent.change(screen.getByLabelText(/Closing note/i), { target: { value: 'New closing.' } });
    fireEvent.click(screen.getByLabelText(/Show this page in app/i));

    // Add a second clause then move it to the top
    fireEvent.click(screen.getByRole('button', { name: /Append Additional Clause/i }));
    fireEvent.click(screen.getByRole('button', { name: /Move clause 2 up/i }));
    fireEvent.click(screen.getByRole('button', { name: /Publish Revised Policy/i }));

    await waitFor(() => expect(puts.some((p) => p.page === 'terms')).toBe(true));
    const termsPut = puts.find((p) => p.page === 'terms').body;
    expect(termsPut).toMatchObject({
      isActive: false,
      intro: 'New intro.',
      closing: 'New closing.',
    });
    expect(termsPut.sections).toHaveLength(2);
    expect(termsPut.sections[1].title).toBe('1. Collection');
  });

  it('renders ErrorBoundary fallback UI instead of white screen if a child component throws', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    function BrokenChild() {
      throw new Error('Boom');
    }
    render(
      <ErrorBoundary>
        <BrokenChild />
      </ErrorBoundary>,
    );
    expect(screen.getByText(/Notice in Display/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Restore Workspace/i })).toBeInTheDocument();
    spy.mockRestore();
  });
});
