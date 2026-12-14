import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Download } from 'lucide-react';
import { bangleStudioService } from '../services/bangleStudioService';
import { TableSkeleton } from '../components/common/Skeleton';
import { useToast } from '../context/ToastContext';
import { CustomerAvatar } from '../components/common/CustomerAvatar';

function when(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function BangleStudioPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState(null);
  const [detail, setDetail] = useState(null);
  const [userId, setUserId] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await bangleStudioService.overview({ search, page, limit: 20 });
    if (res.success) setReport(res.data);
    setLoading(false);
  }, [search, page]);

  useEffect(() => {
    if (!userId) load();
  }, [userId, load]);

  useEffect(() => {
    if (!userId) return undefined;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const res = await bangleStudioService.customer(userId);
      if (!cancelled && res.success) setDetail(res.data);
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const download = async () => {
    try {
      const blob = await bangleStudioService.exportCsv({ search });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'bangle-studio.csv';
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      showToast(error.message, 'error');
    }
  };

  if (userId) {
    const person = detail?.summary;
    return (
      <div className="space-y-4">
        <button type="button" onClick={() => { setUserId(null); setDetail(null); }} className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-600">
          <ArrowLeft className="w-4 h-4" /> All customers
        </button>
        {loading || !person ? <TableSkeleton rows={4} cols={4} /> : (
          <div className="space-y-4">
            <div className="bg-white rounded-[22px] border border-sand-200 p-5">
              <div className="flex items-center gap-3">
                <CustomerAvatar name={person.name} size="lg" />
                <div>
                  <h1 className="text-xl font-bold text-charcoal-900">{person.name}</h1>
                  <p className="text-xs text-charcoal-500 mt-1">{person.phone} · {person.email}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
                <Stat label="Wrist sessions" value={person.sessions} />
                <Stat label="Looks saved" value={person.looksSaved} />
                <Stat label="Last stack" value={person.lastStackSize ? `${person.lastStackSize} bangles` : '—'} />
                <Stat label="Favourite category" value={person.favoriteCategory || '—'} />
              </div>
            </div>
            <div className="bg-white rounded-[22px] border border-sand-200 overflow-hidden">
              <div className="px-4 py-3 border-b border-sand-100 text-sm font-semibold text-charcoal-900">Saved wrist looks</div>
              {(detail.looks || []).length === 0 ? (
                <p className="px-4 py-8 text-center text-xs text-charcoal-500">No saved looks.</p>
              ) : (
                <ul className="divide-y divide-sand-100">
                  {detail.looks.map((look) => (
                    <li key={look.id} className="px-4 py-3">
                      <div className="text-sm font-semibold text-charcoal-900">{look.title}</div>
                      <div className="text-[11px] text-charcoal-500 mt-1">
                        {(look.bangles || []).map((item) => item.title).join(' · ') || look.stackIds.join(' · ')}
                      </div>
                      <div className="text-[11px] text-charcoal-400 mt-1">{look.skinToneId} · {when(look.createdAt)}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  const totals = report?.totals;
  const pages = report?.totalPages || 1;
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-[22px] border border-sand-200 p-5">
        <h1 className="text-2xl font-bold text-charcoal-900">Bangle studio</h1>
        <p className="text-sm text-charcoal-500 mt-1">
          Wrist sessions and saved stacks from the hand studio in the app. A session is counted when a customer holds a catalog stack on the wrist.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Customers" value={totals?.customers ?? '—'} />
        <Stat label="Wrist sessions" value={totals?.sessions ?? '—'} />
        <Stat label="Looks saved" value={totals?.looksSaved ?? '—'} />
        <Stat label="Average stack" value={totals ? totals.averageStack : '—'} />
      </div>

      <div className="bg-white rounded-[22px] border border-sand-200 p-5">
        <h2 className="text-sm font-semibold text-charcoal-900">Most stacked in the last 90 days</h2>
        {(report?.popular || []).length === 0 ? (
          <p className="text-xs text-charcoal-500 mt-3">No stacks yet.</p>
        ) : (
          <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {report.popular.map((item) => (
              <li key={item.id} className="rounded-xl border border-sand-200 px-3 py-2 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-charcoal-900">{item.title}</div>
                  <div className="text-[11px] text-charcoal-500">{item.category}</div>
                </div>
                <div className="text-sm font-bold text-charcoal-900">{item.timesStacked}</div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <input
          value={search}
          onChange={(event) => { setPage(1); setSearch(event.target.value); }}
          placeholder="Search name, phone, or email"
          className="rounded-xl border border-sand-300 px-3 py-2 text-sm"
        />
        <div className="flex items-center gap-2">
          <button type="button" onClick={download} className="inline-flex items-center gap-1.5 rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs font-semibold text-charcoal-700">
            <Download className="w-3.5 h-3.5" /> Download
          </button>
          <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs font-semibold disabled:opacity-40">Previous</button>
          <span className="text-xs text-charcoal-500">{page} / {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => setPage((value) => value + 1)} className="rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs font-semibold disabled:opacity-40">Next</button>
        </div>
      </div>

      <div className="bg-white rounded-[22px] border border-sand-200 overflow-hidden">
        {loading ? <TableSkeleton rows={8} cols={5} /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-sand-50 text-charcoal-500">
                <tr>
                  {['Customer', 'Sessions', 'Looks saved', 'Last stack', 'Last visit'].map((heading) => (
                    <th key={heading} className="px-3 py-3 font-semibold">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-100">
                {(report?.items || []).map((row) => (
                  <tr key={row.userId} className="cursor-pointer hover:bg-sand-50" onClick={() => setUserId(row.userId)}>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <CustomerAvatar name={row.name} size="sm" />
                        <div>
                          <div className="font-semibold text-charcoal-900">{row.name}</div>
                          <div className="text-[11px] text-charcoal-500">{row.phone}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">{row.sessions}</td>
                    <td className="px-3 py-3">{row.looksSaved}</td>
                    <td className="px-3 py-3">{row.lastStackSize || '—'}</td>
                    <td className="px-3 py-3">{when(row.lastVisitAt)}</td>
                  </tr>
                ))}
                {(report?.items || []).length === 0 && (
                  <tr><td colSpan={5} className="px-3 py-8 text-center text-charcoal-500">No studio customers yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-2xl bg-white border border-sand-200 px-3 py-3">
      <div className="text-[11px] text-charcoal-500">{label}</div>
      <div className="mt-1 text-lg font-bold text-charcoal-900">{value}</div>
    </div>
  );
}
