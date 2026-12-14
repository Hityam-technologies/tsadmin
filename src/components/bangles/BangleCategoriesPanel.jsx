import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Circle,
  Edit,
  Flower2,
  Gem,
  Palette,
  Plus,
  Sparkles,
  Star,
  Sun,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { Badge } from '../common/Badge';
import { Modal } from '../common/Modal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import {
  BANGLE_CATEGORY_ICONS,
  BANGLE_DEFAULT_CATEGORIES,
  bangleService,
} from '../../services/bangleService';
import { dash } from '../../lib/utils';

const ICON_COMPONENTS = {
  'ellipse-outline': Circle,
  'diamond-outline': Gem,
  'sparkles-outline': Sparkles,
  'color-palette-outline': Palette,
  'sunny-outline': Sun,
  'flower-outline': Flower2,
  'star-outline': Star,
};

function renderCategoryIcon(iconName, className = 'w-5 h-5') {
  const IconComp = ICON_COMPONENTS[iconName] || Circle;
  return <IconComp className={className} />;
}

function toCategorySlug(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function BangleCategoriesPanel({
  categories = [],
  apiMissing = false,
  apiError = '',
  onRefresh,
  showToast,
}) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [formData, setFormData] = useState({
    id: '',
    label: '',
    icon: 'ellipse-outline',
    isActive: true,
  });
  const [slugTouched, setSlugTouched] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [isSeeding, setIsSeeding] = useState(false);

  const displayedCategories =
    apiMissing && categories.length === 0 ? BANGLE_DEFAULT_CATEGORIES : categories;

  const openCreate = () => {
    setEditingCategory(null);
    setFormData({ id: '', label: '', icon: 'ellipse-outline', isActive: true });
    setSlugTouched(false);
    setIsModalOpen(true);
  };

  const openEdit = (category) => {
    setEditingCategory(category);
    setFormData({
      id: category.id || category.slug || '',
      label: category.label || '',
      icon: category.icon || 'ellipse-outline',
      isActive: category.isActive !== undefined ? Boolean(category.isActive) : true,
    });
    setSlugTouched(true);
    setIsModalOpen(true);
  };

  const handleLabelChange = (value) => {
    setFormData((prev) => ({
      ...prev,
      label: value,
      id: !editingCategory && !slugTouched ? toCategorySlug(value) : prev.id,
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const label = formData.label.trim();
    const id = toCategorySlug(formData.id || label);

    if (!label || !id) {
      showToast('Both category name and key ID are required.', 'error');
      return;
    }
    if (id === 'all') {
      showToast('"all" is reserved for the mobile All Bangles filter chip.', 'error');
      return;
    }

    setIsSubmitting(true);
    const payload = {
      id,
      slug: id,
      label,
      icon: formData.icon || 'ellipse-outline',
      isActive: Boolean(formData.isActive),
      sortOrder: editingCategory?.sortOrder ?? categories.length + 1,
    };

    const res = editingCategory
      ? await bangleService.updateBangleCategory(editingCategory.id || editingCategory.slug, payload)
      : await bangleService.createBangleCategory(payload);
    setIsSubmitting(false);

    if (!res.success) {
      showToast(res.error?.message || 'Could not save bangle category.', 'error');
      return;
    }

    showToast(
      editingCategory ? 'Bangle category updated' : 'Bangle category created',
      'success',
    );
    setIsModalOpen(false);
    onRefresh?.();
  };

  const handleReorder = async (index, direction) => {
    const swapIndex = index + direction;
    if (swapIndex < 0 || swapIndex >= categories.length) return;
    const next = [...categories];
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
    const orderedIds = next.map((c) => c.id || c.slug);
    const res = await bangleService.reorderBangleCategories(orderedIds);
    if (!res.success) {
      showToast(res.error?.message || 'Could not reorder bangle categories.', 'error');
      return;
    }
    onRefresh?.();
  };

  const handleToggleActive = async (category) => {
    const id = category.id || category.slug;
    const res = await bangleService.updateBangleCategory(id, {
      isActive: !category.isActive,
    });
    if (!res.success) {
      showToast(res.error?.message || 'Could not update category visibility.', 'error');
      return;
    }
    onRefresh?.();
  };

  const handleDelete = async () => {
    if (!deletingId) return;
    setIsSubmitting(true);
    const res = await bangleService.deleteBangleCategory(deletingId);
    setIsSubmitting(false);
    if (!res.success) {
      showToast(res.error?.message || 'Could not delete category.', 'error');
      return;
    }
    showToast('Bangle category deleted', 'success');
    setDeletingId(null);
    onRefresh?.();
  };

  const handleSeedDefaults = async () => {
    setIsSeeding(true);
    for (const preset of BANGLE_DEFAULT_CATEGORIES) {
      const res = await bangleService.createBangleCategory({
        ...preset,
        slug: preset.id,
      });
      if (!res.success) {
        showToast(res.error?.message || 'Could not seed default categories.', 'error');
        setIsSeeding(false);
        return;
      }
    }
    setIsSeeding(false);
    showToast('Seeded default mobile bangle categories', 'success');
    onRefresh?.();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-serif font-bold text-charcoal-900">
            Bangle Filter Categories & Icons
          </h2>
          <p className="text-xs text-charcoal-500 mt-0.5">
            Controls the chip filters inside Collections (Bangles) and the Hand Try-On Studio picker dock. Mobile prepends &ldquo;All Bangles&rdquo; automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          disabled={apiMissing}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-charcoal-900 hover:bg-black disabled:opacity-45 text-white font-bold text-xs shadow-sm transition-all cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 text-gold-400" /> Add Bangle Category
        </button>
      </div>

      {apiMissing && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50/80 px-4 py-3 flex items-start justify-between gap-3 text-xs text-amber-950">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-amber-700 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-bold">
                Unable to load bangle categories
              </p>
              <p className="mt-0.5 text-amber-900/90">
                {apiError || 'GET /api/v1/admin/bangle-categories returned an error.'} Showing default category previews until reconnected.
              </p>
            </div>
          </div>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="px-3 py-1 rounded-lg bg-amber-900 text-white font-semibold text-xs hover:bg-black cursor-pointer flex-shrink-0"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {displayedCategories.length === 0 && !apiMissing ? (
        <EmptyState
          icon={Gem}
          title="No bangle categories configured"
          description="Create your first category or initialize the 5 default styles (Kada, Kundan, Bridal, Meenakari, Glass) used by the mobile Try-On Studio."
          action={
            <button
              type="button"
              onClick={handleSeedDefaults}
              disabled={isSeeding}
              className="px-4 py-2 rounded-xl bg-gold-600 hover:bg-gold-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
            >
              {isSeeding ? 'Seeding...' : 'Seed Default App Categories'}
            </button>
          }
        />
      ) : (
        <div className="bg-white rounded-[22px] border border-sand-200/90 shadow-[0_2px_14px_rgba(0,0,0,0.02)] divide-y divide-sand-200 overflow-hidden">
          {displayedCategories.map((category, index) => {
            const catId = category.id || category.slug;
            return (
              <div
                key={catId}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-sand-50/40 transition-colors"
              >
                <div className="flex items-center gap-3.5">
                  {!apiMissing && (
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => handleReorder(index, -1)}
                        disabled={index === 0}
                        className="p-1 rounded hover:bg-sand-100 disabled:opacity-20 text-charcoal-500"
                        title="Move up"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReorder(index, 1)}
                        disabled={index === displayedCategories.length - 1}
                        className="p-1 rounded hover:bg-sand-100 disabled:opacity-20 text-charcoal-500"
                        title="Move down"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-gold-100 to-sand-100 border border-gold-300 flex items-center justify-center text-gold-800 flex-shrink-0">
                    {renderCategoryIcon(category.icon)}
                  </div>

                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-serif font-bold text-sm text-charcoal-900">
                        {dash(category.label)}
                      </h3>
                      <Badge variant={category.isActive === false ? 'default' : 'gold'} size="xs">
                        {apiMissing ? 'App Fallback' : category.isActive === false ? 'Hidden' : 'Active'}
                      </Badge>
                      <span className="text-[11px] font-mono text-charcoal-400">
                        id: {catId}
                      </span>
                    </div>
                    <p className="text-[11px] text-charcoal-500 mt-0.5">
                      Mobile icon: <span className="font-mono">{category.icon || 'ellipse-outline'}</span>
                      {category.itemCount != null ? ` • ${category.itemCount} Bangles` : ''}
                    </p>
                  </div>
                </div>

                {!apiMissing && (
                  <div className="flex items-center gap-3 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(category)}
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors inline-block cursor-pointer ${
                        category.isActive === false ? 'bg-sand-300' : 'bg-gold-600'
                      }`}
                      title="Toggle Visibility"
                    >
                      <div
                        className={`w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${
                          category.isActive === false ? 'translate-x-0' : 'translate-x-4'
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => openEdit(category)}
                      className="p-1.5 rounded-lg text-charcoal-500 hover:text-gold-700 hover:bg-gold-50"
                      title="Edit Category"
                    >
                      <Edit className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeletingId(catId)}
                      className="p-1.5 rounded-lg text-charcoal-400 hover:text-maroon-600 hover:bg-maroon-50"
                      title="Delete Category"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Bangle Category Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingCategory ? `Edit Category: ${editingCategory.label}` : 'Add Bangle Category'}
        subtitle="Syncs directly with GET /bangle-categories on the mobile app."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label
              htmlFor="bangleCatLabel"
              className="block text-xs font-semibold text-charcoal-800 mb-1"
            >
              Category Label *
            </label>
            <input
              id="bangleCatLabel"
              type="text"
              required
              value={formData.label}
              onChange={(e) => handleLabelChange(e.target.value)}
              placeholder="e.g. Temple Kemp"
              className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
            />
          </div>

          <div>
            <label
              htmlFor="bangleCatId"
              className="block text-xs font-semibold text-charcoal-800 mb-1"
            >
              Category Key / ID *
            </label>
            <input
              id="bangleCatId"
              type="text"
              required
              value={formData.id}
              onChange={(e) => {
                setSlugTouched(true);
                setFormData({ ...formData, id: e.target.value });
              }}
              placeholder="e.g. kemp"
              className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs font-mono focus:border-gold-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-charcoal-800 mb-1.5">
              Mobile Chip Icon (Ionicons)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {BANGLE_CATEGORY_ICONS.map((opt) => {
                const selected = formData.icon === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFormData({ ...formData, icon: opt.id })}
                    className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'border-gold-600 bg-gold-50 text-charcoal-900 font-semibold'
                        : 'border-sand-200 bg-white text-charcoal-700 hover:bg-sand-50'
                    }`}
                  >
                    <span className="text-gold-700">{renderCategoryIcon(opt.id, 'w-4 h-4')}</span>
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-charcoal-800 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={formData.isActive}
              onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
              className="rounded border-sand-400 text-gold-600 focus:ring-gold-500"
            />
            Visible in mobile filter chips & Hand Try-On Studio
          </label>

          <div className="flex justify-end gap-3 pt-4 border-t border-sand-200">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-sand-300 text-xs font-semibold text-charcoal-700 hover:bg-sand-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-gold-600 hover:bg-gold-700 text-white text-xs font-semibold shadow-sm"
            >
              {isSubmitting ? 'Saving...' : editingCategory ? 'Update Category' : 'Create Category'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deletingId)}
        onClose={() => setDeletingId(null)}
        onConfirm={handleDelete}
        title="Delete Bangle Category"
        description="Removes this category chip from mobile Bangle Collections and Try-On Studio. Existing bangles keep their records."
        confirmText="Confirm Delete"
        isLoading={isSubmitting}
      />
    </div>
  );
}
