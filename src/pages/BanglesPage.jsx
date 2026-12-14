import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Edit,
  Gem,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { bangleService } from '../services/bangleService';
import { useToast } from '../context/ToastContext';
import { EmptyState } from '../components/common/EmptyState';
import { TableSkeleton } from '../components/common/Skeleton';
import { Pagination } from '../components/common/Pagination';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { BangleFormModal } from '../components/bangles/BangleFormModal';
import { dash, formatINR } from '../lib/utils';

const ITEMS_PER_PAGE = 10;

export function BanglesPage() {
  const { showToast } = useToast();

  const [bangles, setBangles] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [apiUnavailableMsg, setApiUnavailableMsg] = useState('');

  const [search, setSearch] = useState('');
  const [listingTypeFilter, setListingTypeFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);

  // Selection & modals
  const [selectedIds, setSelectedIds] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBangle, setEditingBangle] = useState(null);
  const [editBangleLoading, setEditBangleLoading] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [isBulkSubmitting, setIsBulkSubmitting] = useState(false);
  const [togglingFeaturedIds, setTogglingFeaturedIds] = useState({});
  const [togglingActiveIds, setTogglingActiveIds] = useState({});

  const loadBangles = useCallback(async () => {
    setLoading(true);
    const res = await bangleService.getBangles({
      search: search.trim() || undefined,
      listingType: listingTypeFilter !== 'all' ? listingTypeFilter : undefined,
      stock: stockFilter !== 'all' ? stockFilter : undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
      sortBy,
      page,
      limit: ITEMS_PER_PAGE,
    });
    setLoading(false);

    if (!res.success) {
      setBangles([]);
      setTotal(0);
      setTotalPages(1);
      setApiUnavailableMsg(res.error?.message || 'Bangles admin endpoint is not reachable.');
      return;
    }

    setApiUnavailableMsg('');
    const items = Array.isArray(res.data?.items)
      ? res.data.items
      : Array.isArray(res.data)
      ? res.data
      : [];
    setBangles(items);
    setTotal(Number(res.data?.total ?? items.length));
    setTotalPages(Math.max(1, Number(res.data?.totalPages ?? 1)));
    setSelectedIds([]);
  }, [search, listingTypeFilter, stockFilter, statusFilter, sortBy, page]);

  useEffect(() => {
    loadBangles();
  }, [loadBangles]);

  const closeBangleModal = () => {
    setIsModalOpen(false);
    setEditingBangle(null);
    setEditBangleLoading(false);
  };

  const openCreate = () => {
    setEditingBangle(null);
    setEditBangleLoading(false);
    setIsModalOpen(true);
  };

  const openEdit = async (bangle) => {
    const id = bangle?.id || bangle?._id;
    if (!id) return;
    setEditingBangle(bangle);
    setEditBangleLoading(true);
    setIsModalOpen(true);
    const res = await bangleService.getBangleById(id);
    setEditBangleLoading(false);
    if (res.success && res.data) {
      setEditingBangle(res.data);
      return;
    }
    showToast(res.error?.message || 'Could not load full bangle details. Showing list data.', 'error');
    setEditingBangle(bangle);
  };

  const handleToggleFeatured = async (bangle) => {
    const id = bangle?.id || bangle?._id;
    if (!id || togglingFeaturedIds[id]) return;
    const nextFeatured = !bangle.isFeatured;
    setTogglingFeaturedIds((prev) => ({ ...prev, [id]: true }));
    try {
      const res = await bangleService.updateBangle(id, { isFeatured: nextFeatured });
      if (res.success) {
        const savedFeatured = res.data?.isFeatured ?? nextFeatured;
        setBangles((prev) =>
          prev.map((item) =>
            (item.id || item._id) === id ? { ...item, isFeatured: savedFeatured } : item,
          ),
        );
        showToast(savedFeatured ? 'Added to Top Picks' : 'Removed from Top Picks', 'success');
      } else {
        showToast(res.error?.message || 'Could not update Top Picks status', 'error');
      }
    } finally {
      setTogglingFeaturedIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const handleToggleActive = async (bangle) => {
    const id = bangle?.id || bangle?._id;
    if (!id || togglingActiveIds[id]) return;
    const nextActive = bangle.isActive === false;
    setTogglingActiveIds((prev) => ({ ...prev, [id]: true }));
    try {
      const res = await bangleService.updateBangle(id, { isActive: nextActive });
      if (res.success) {
        const savedActive = res.data?.isActive ?? nextActive;
        if (statusFilter === 'all') {
          setBangles((prev) =>
            prev.map((item) =>
              (item.id || item._id) === id ? { ...item, isActive: savedActive } : item,
            ),
          );
        } else {
          loadBangles();
        }
        showToast(savedActive ? 'Bangle published' : 'Bangle hidden from mobile app', 'success');
      } else {
        showToast(res.error?.message || 'Could not toggle visibility.', 'error');
      }
    } finally {
      setTogglingActiveIds((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
  };

  const handleDuplicate = async (bangle) => {
    const id = bangle.id || bangle._id;
    const res = await bangleService.duplicateBangle(id);
    if (!res.success) {
      showToast(res.error?.message || 'Could not duplicate bangle.', 'error');
      return;
    }
    showToast(`Cloned bangle listing: ${res.data?.title || bangle.title}`, 'success');
    loadBangles();
  };

  const handleBulkAction = async (action) => {
    if (selectedIds.length === 0) return;
    if (action === 'delete') {
      setConfirmState({ type: 'bulk-delete', ids: selectedIds });
      return;
    }
    setIsBulkSubmitting(true);
    const res = await bangleService.bulkAction(selectedIds, action);
    setIsBulkSubmitting(false);
    if (!res.success) {
      showToast(res.error?.message || 'Bulk action failed.', 'error');
      return;
    }
    showToast(`Successfully performed ${action} on ${selectedIds.length} bangles`, 'success');
    setSelectedIds([]);
    loadBangles();
  };

  const executeConfirm = async () => {
    if (!confirmState) return;
    setConfirmLoading(true);
    let res;
    if (confirmState.type === 'delete') {
      res = await bangleService.deleteBangle(confirmState.id);
    } else if (confirmState.type === 'bulk-delete') {
      res = await bangleService.bulkAction(confirmState.ids, 'delete');
    }
    setConfirmLoading(false);

    if (!res?.success) {
      showToast(res?.error?.message || 'Delete operation failed.', 'error');
      return;
    }

    showToast(
      confirmState.type === 'bulk-delete'
        ? `Removed ${confirmState.ids.length} bangles`
        : 'Bangle listing removed from catalog',
      'success',
    );
    setConfirmState(null);
    loadBangles();
  };

  const allOnPageSelected =
    bangles.length > 0 &&
    bangles.every((item) => selectedIds.includes(item.id || item._id));

  const toggleSelectAll = () => {
    if (allOnPageSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(bangles.map((item) => item.id || item._id));
    }
  };

  const toggleRow = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-[22px] border border-sand-200/90 shadow-[0_2px_14px_rgba(0,0,0,0.02)]">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-gold-700">
            Product Photos &amp; Wrist Try-On
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-charcoal-900 tracking-tight mt-0.5">
            Master Bangles Collection
          </h1>
          <p className="text-xs sm:text-sm text-charcoal-500 mt-1 font-medium">
            Sets are the normal listing; tick “also individual” when a single piece can be bought too. Shop photos and wrist try-on live on each listing.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-charcoal-900 hover:bg-black text-white font-bold text-xs shadow-sm transition-all cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 text-gold-400" /> Add Bangle
        </button>
      </div>

      {/* Error Banner */}
      {apiUnavailableMsg && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/85 px-4 py-3.5 flex items-start justify-between gap-3 text-xs text-amber-950">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-amber-700 mt-0.5 flex-shrink-0" />
            <div className="space-y-1">
              <p className="font-bold">
                Unable to load Bangles catalog
              </p>
              <p className="text-amber-900/90 leading-relaxed">
                {apiUnavailableMsg}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadBangles}
            className="px-3 py-1.5 rounded-lg bg-amber-900 text-white font-semibold text-xs hover:bg-black cursor-pointer flex-shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-[22px] border border-sand-200/90 shadow-[0_2px_14px_rgba(0,0,0,0.02)] space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {/* Search Box */}
          <div className="relative sm:col-span-2">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-charcoal-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by title, code, or material..."
              className="w-full pl-10 pr-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-sand-300 focus:border-gold-500 focus:ring-1 focus:ring-gold-500 text-charcoal-900 placeholder:text-charcoal-400 font-medium"
            />
          </div>

          {/* Listing type: individual vs set */}
          <div>
            <select
              aria-label="Filter by listing type"
              value={listingTypeFilter}
              onChange={(e) => {
                setListingTypeFilter(e.target.value);
                setPage(1);
              }}
              className="w-full py-2.5 px-3 text-xs sm:text-sm rounded-xl border border-sand-300 text-charcoal-800 bg-white focus:border-gold-500 font-medium"
            >
              <option value="all">All Listings</option>
              <option value="set">Sets (normal)</option>
              <option value="individual">Individual only</option>
            </select>
          </div>

          {/* Stock Filter */}
          <div>
            <select
              aria-label="Filter by stock"
              value={stockFilter}
              onChange={(e) => {
                setStockFilter(e.target.value);
                setPage(1);
              }}
              className="w-full py-2.5 px-3 text-xs sm:text-sm rounded-xl border border-sand-300 text-charcoal-800 bg-white focus:border-gold-500 font-medium"
            >
              <option value="all">All Stock</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>
          </div>

          {/* Active / Inactive Status Filter */}
          <div>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full py-2.5 px-3 text-xs sm:text-sm rounded-xl border border-sand-300 text-charcoal-800 bg-white focus:border-gold-500 font-medium"
            >
              <option value="all">Active &amp; Inactive</option>
              <option value="active">Active Published Only</option>
              <option value="inactive">Inactive / Drafts Only</option>
            </select>
          </div>

          {/* Sort By */}
          <div>
            <select
              aria-label="Sort bangles"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className="w-full py-2.5 px-3 text-xs sm:text-sm rounded-xl border border-sand-300 text-charcoal-800 bg-white focus:border-gold-500 font-medium"
            >
              <option value="newest">Sort: Featured / Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="title_asc">Title: A to Z</option>
            </select>
          </div>
        </div>

        {/* Bulk Action Bar */}
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-gold-50 rounded-xl border border-gold-200 animate-in fade-in">
            <div className="flex items-center gap-2 text-xs font-semibold text-gold-900">
              <Sparkles className="w-4 h-4 text-gold-700" />
              <span>{selectedIds.length} bangles selected for batch processing</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleBulkAction('activate')}
                disabled={isBulkSubmitting}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-gold-300 text-xs font-medium text-gold-900 hover:bg-gold-100 transition-colors cursor-pointer"
              >
                Activate
              </button>
              <button
                type="button"
                onClick={() => handleBulkAction('deactivate')}
                disabled={isBulkSubmitting}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-sand-300 text-xs font-medium text-charcoal-700 hover:bg-sand-100 transition-colors cursor-pointer"
              >
                Deactivate
              </button>
              <button
                type="button"
                onClick={() => handleBulkAction('feature')}
                disabled={isBulkSubmitting}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-medium text-amber-800 hover:bg-amber-50 transition-colors cursor-pointer"
              >
                Mark Featured
              </button>
              <button
                type="button"
                onClick={() => handleBulkAction('delete')}
                disabled={isBulkSubmitting}
                className="px-2.5 py-1.5 rounded-lg bg-maroon-600 text-xs font-medium text-white hover:bg-maroon-700 transition-colors cursor-pointer"
              >
                Delete Selected
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="p-1.5 text-charcoal-500 hover:text-charcoal-800 cursor-pointer"
                title="Clear selection"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Table */}
      <div className="bg-white rounded-[22px] border border-sand-200/90 shadow-[0_2px_14px_rgba(0,0,0,0.02)] overflow-hidden">
        {loading ? (
          <TableSkeleton rows={8} cols={8} />
        ) : bangles.length === 0 ? (
          <EmptyState
            icon={Gem}
            title={apiUnavailableMsg ? 'Could not load bangles' : 'No bangles found'}
            description={
              apiUnavailableMsg
                ? 'Check your backend connection or press Retry above to reload the Bangles catalog.'
                : 'Add a bangle with its product photos and a try-on photo that sits on the wrist.'
            }
            action={
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gold-600 text-white text-xs font-semibold shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Bangle
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-sand-50/80 border-b border-sand-200 text-charcoal-500 font-bold uppercase tracking-wider text-xs">
                <tr>
                  <th className="py-3.5 pl-6 pr-3 w-10">
                    <input
                      type="checkbox"
                      checked={allOnPageSelected}
                      onChange={toggleSelectAll}
                      aria-label="Select all bangles"
                      className="rounded border-sand-400 text-gold-600 focus:ring-gold-500"
                    />
                  </th>
                  <th className="py-3.5 px-3">Bangle</th>
                  <th className="py-3.5 px-3">Try-On</th>
                  <th className="py-3.5 px-3">Code</th>
                  <th className="py-3.5 px-3">Price</th>
                  <th className="py-3.5 px-3 text-center">Top Picks</th>
                  <th className="py-3.5 px-3 text-center">Active</th>
                  <th className="py-3.5 pl-3 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-200 text-charcoal-800">
                {bangles.map((item) => {
                  const id = item.id || item._id;
                  const isChecked = selectedIds.includes(id);
                  const coverUrl =
                    item.images?.[0]?.url || item.images?.[0] || item.image || item.coverImageUrl || '';
                  const photoCount = Array.isArray(item.images) ? item.images.length : coverUrl ? 1 : 0;
                  const hasOverlay = Boolean(
                    item.overlayImage || item.overlayUrl || item.handOverlayUrl || item.tryOnOverlayUrl,
                  );
                  const isPublished = item.isActive !== false;
                  const numericPrice = Number(item.numericPrice);
                  const numericMrp = Number(item.numericMrp);
                  const stockText =
                    typeof item.stockQuantity === 'number'
                      ? item.stockQuantity <= 0
                        ? 'Out of Stock'
                        : item.stockQuantity <= 2
                        ? `Low Stock (${item.stockQuantity})`
                        : `Stock ${item.stockQuantity}`
                      : '';

                  return (
                    <tr
                      key={id}
                      className={`hover:bg-sand-50/50 transition-colors ${
                        isChecked ? 'bg-gold-50/30' : ''
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="py-3.5 pl-6 pr-3">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleRow(id)}
                          aria-label={`Select ${item.title || 'bangle'}`}
                          className="rounded border-sand-400 text-gold-600 focus:ring-gold-500"
                        />
                      </td>

                      {/* Thumbnail & Title */}
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-3">
                          {coverUrl ? (
                            <img
                              src={coverUrl}
                              alt={item.title || item.name || '-'}
                              className="w-11 h-14 rounded-lg object-cover ring-1 ring-sand-300 flex-shrink-0"
                            />
                          ) : (
                            <span className="w-11 h-14 rounded-lg ring-1 ring-sand-300 flex items-center justify-center text-charcoal-400 flex-shrink-0">
                              -
                            </span>
                          )}
                          <div>
                            <span className="font-semibold text-charcoal-900 line-clamp-1">
                              {dash(item.title || item.name)}
                            </span>
                            <span className="text-[11px] text-charcoal-500 block">
                              {item.listingType === 'set' || item.isSet
                                ? `Set of ${item.pieceCount || 2}${
                                    item.alsoAvailableIndividually ? ' · also individual' : ''
                                  } · `
                                : ''}
                              {photoCount > 0 ? `${photoCount} photo${photoCount === 1 ? '' : 's'}` : 'No photos'}
                              {stockText ? ` • ${stockText}` : ''}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Try-on Photo Status */}
                      <td className="py-3.5 px-3">
                        {hasOverlay ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gold-800 bg-gold-50 border border-gold-200 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3" /> Try-on photo
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-charcoal-600 bg-sand-100 border border-sand-200 px-2 py-0.5 rounded-full">
                            Needs try-on photo
                          </span>
                        )}
                      </td>

                      {/* Code & Material */}
                      <td className="py-3.5 px-3">
                        <div className="font-semibold text-charcoal-900">{dash(item.productCode)}</div>
                        <span className="text-[10px] text-charcoal-400 block">{dash(item.material)}</span>
                      </td>

                      <td className="py-3.5 px-3">
                        <div className="font-semibold text-charcoal-900">
                          {numericPrice > 0
                            ? formatINR(numericPrice)
                            : item.price || 'Display only'}
                        </div>
                        {numericMrp > numericPrice && numericMrp > 0 && (
                          <span className="text-[10px] text-charcoal-400 line-through block">
                            MRP {formatINR(numericMrp)}
                          </span>
                        )}
                        {(item.listingType === 'set' || item.isSet) &&
                          Number(item.numericPerPiecePrice) > 0 && (
                          <span className="text-[10px] text-charcoal-500 block">
                            {item.alsoAvailableIndividually ? 'Also ' : ''}
                            {formatINR(Number(item.numericPerPiecePrice))} / piece
                          </span>
                        )}
                      </td>

                      {/* Top Picks Toggle */}
                      <td className="py-3.5 px-3 text-center">
                        <button
                          type="button"
                          disabled={Boolean(togglingFeaturedIds[id])}
                          aria-label={
                            item.isFeatured
                              ? `Remove ${item.title || 'bangle'} from Top Picks`
                              : `Add ${item.title || 'bangle'} to Top Picks`
                          }
                          aria-pressed={Boolean(item.isFeatured)}
                          title={
                            item.isFeatured
                              ? 'Featured in Top Picks (click to remove)'
                              : 'Not in Top Picks (click to feature)'
                          }
                          onClick={() => handleToggleFeatured(item)}
                          className={`w-9 h-5 rounded-full p-0.5 transition-colors inline-block cursor-pointer disabled:opacity-60 disabled:cursor-wait ${
                            item.isFeatured ? 'bg-gold-600' : 'bg-sand-300'
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                              item.isFeatured ? 'translate-x-4' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </td>

                      {/* Active Toggle */}
                      <td className="py-3.5 px-3 text-center">
                        <button
                          type="button"
                          disabled={Boolean(togglingActiveIds[id])}
                          aria-label={
                            isPublished
                              ? `Hide ${item.title || 'bangle'}`
                              : `Publish ${item.title || 'bangle'}`
                          }
                          aria-pressed={isPublished}
                          title={
                            isPublished
                              ? 'Published in customer catalog (click to hide)'
                              : 'Hidden from customer catalog (click to publish)'
                          }
                          onClick={() => handleToggleActive(item)}
                          className={`w-9 h-5 rounded-full p-0.5 transition-colors inline-block cursor-pointer disabled:opacity-60 disabled:cursor-wait ${
                            isPublished ? 'bg-gold-600' : 'bg-sand-300'
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                              isPublished ? 'translate-x-4' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 pl-3 pr-6 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="p-1.5 rounded-lg text-charcoal-500 hover:text-gold-700 hover:bg-gold-50 transition-colors"
                            title="Edit Bangle Details"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicate(item)}
                            className="p-1.5 rounded-lg text-charcoal-500 hover:text-charcoal-800 hover:bg-sand-100 transition-colors"
                            title="Duplicate / Clone"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                type: 'delete',
                                id,
                                title: item.title || item.name,
                              })
                            }
                            className="p-1.5 rounded-lg text-charcoal-400 hover:text-maroon-600 hover:bg-maroon-50 transition-colors"
                            title="Delete Bangle"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          limit={ITEMS_PER_PAGE}
          onPageChange={setPage}
        />
      </div>

      {/* Bangle Form Modal */}
      <BangleFormModal
        isOpen={isModalOpen}
        onClose={closeBangleModal}
        editingBangle={editingBangle}
        editLoading={editBangleLoading}
        onSaved={() => {
          closeBangleModal();
          loadBangles();
        }}
        showToast={showToast}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={executeConfirm}
        title={
          confirmState?.type === 'bulk-delete'
            ? `Delete ${confirmState?.ids?.length || 0} Bangles`
            : `Delete "${confirmState?.title || 'Bangle'}"`
        }
        description="This removes the bangle from Collections and Hand Try-On Studio."
        confirmText="Confirm Delete"
        isLoading={confirmLoading}
      />
    </div>
  );
}
