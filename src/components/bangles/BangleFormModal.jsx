import React, { useEffect, useState } from 'react';
import { Upload, Plus, Trash2, Sparkles, ArrowLeft, ArrowRight, Copy } from 'lucide-react';
import { Modal } from '../common/Modal';
import { BangleWristStagePreview } from './BangleSvgPreview';
import {
  bangleService,
  bangleToFormState,
  buildBanglePayload,
  buildTryOnImagePrompt,
} from '../../services/bangleService';
import { formatINR } from '../../lib/utils';

export function BangleFormModal({
  isOpen,
  onClose,
  editingBangle,
  editLoading = false,
  onSaved,
  showToast,
}) {
  const isEditMode = Boolean(editingBangle?.id);
  const [formData, setFormData] = useState(() => bangleToFormState(isEditMode ? editingBangle : null));
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [skinTone, setSkinTone] = useState('wheatish');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingOverlay, setUploadingOverlay] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editLoading) return;
    // Only hydrate from the server/list record — do not depend on the whole
    // editingBangle object or user edits get wiped on parent re-renders.
    setFormData(bangleToFormState(isEditMode ? editingBangle : null));
    setImageUrlInput('');
    setFormError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: hydrate on open/id/load only
  }, [
    isOpen,
    isEditMode,
    editingBangle?.id,
    editLoading,
    editingBangle?.listingType,
    editingBangle?.pieceCount,
    editingBangle?.alsoAvailableIndividually,
    editingBangle?.numericPerPiecePrice,
    editingBangle?.numericPrice,
    editingBangle?.updatedAt,
  ]);

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    setFormData((prev) => ({
      ...prev,
      images: [...prev.images, { url: trimmed }],
    }));
    setImageUrlInput('');
  };

  function storedKey(item) {
    const key = String(item?.key || '').trim();
    if (key) return key;
    const fileId = String(item?.fileId || '').trim();
    if (!fileId) return '';
    if (fileId.startsWith('imagekit:') || fileId.includes('/')) return fileId;
    return `imagekit:${fileId}`;
  }

  const handlePhotoUpload = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (files.length === 0) return;

    setUploadingPhoto(true);
    const res = await bangleService.uploadBanglePhotos(files);
    let uploaded = [];
    if (res.success && Array.isArray(res.data)) {
      uploaded = res.data
        .filter((item) => item?.url)
        .map((item) => ({
          url: item.url,
          ...(storedKey(item) ? { key: storedKey(item) } : {}),
        }));
    } else {
      for (const file of files) {
        const single = await bangleService.uploadBanglePhoto(file);
        if (single.success && single.data?.url) {
          uploaded.push({
            url: single.data.url,
            ...(storedKey(single.data) ? { key: storedKey(single.data) } : {}),
          });
        } else {
          showToast(single.error?.message || res.error?.message || `Failed to upload ${file.name}`, 'error');
          break;
        }
      }
    }
    setUploadingPhoto(false);

    if (uploaded.length > 0) {
      setFormData((prev) => ({
        ...prev,
        images: [...prev.images, ...uploaded],
      }));
      showToast(`Uploaded ${uploaded.length} bangle photo${uploaded.length > 1 ? 's' : ''}`, 'success');
    }
  };

  const handleOverlayUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploadingOverlay(true);
    const res = await bangleService.uploadBangleOverlay(file);
    setUploadingOverlay(false);

    if (!res.success || !res.data?.url) {
      showToast(res.error?.message || 'Overlay upload failed', 'error');
      return;
    }
    const overlayKey = storedKey(res.data);
    setFormData((prev) => ({ ...prev, overlayImage: res.data.url, overlayKey }));
    showToast('Try-on photo uploaded', 'success');
  };

  const isSetListing = formData.listingType === 'set';
  const alsoIndividual = Boolean(formData.alsoAvailableIndividually);
  const modalSubtitle = editLoading
    ? 'Loading saved listing details…'
    : isSetListing
      ? alsoIndividual
        ? 'Set is the normal sale; customers can also buy one piece at the per-bangle price.'
        : 'Sold as a matched set. Add shop photos and one whole-set try-on image.'
      : 'Single-piece listing only — not sold as a set. Add product photo and wrist try-on.';
  const tryOnPrompt = buildTryOnImagePrompt(formData.title, {
    listingType: formData.listingType,
    pieceCount: formData.pieceCount,
  });

  const handleCopyTryOnPrompt = async () => {
    try {
      await navigator.clipboard.writeText(tryOnPrompt);
      showToast(
        isSetListing
          ? 'Set try-on prompt copied. Attach the product photo, then upload the taller PNG here.'
          : 'Try-on image prompt copied. Attach the product photo when you generate it.',
        'success',
      );
    } catch {
      showToast('Could not copy the prompt. Select the text in the box and copy it.', 'error');
    }
  };

  const moveImage = (index, direction) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= formData.images.length) return;
    setFormData((prev) => {
      const next = [...prev.images];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return { ...prev, images: next };
    });
  };

  const removeImage = (index) => {
    setFormData((prev) => ({
      ...prev,
      images: prev.images.filter((_, idx) => idx !== index),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.title.trim()) {
      setFormError('Bangle title is required.');
      return;
    }

    if (!formData.images.length) {
      setFormError('Add at least one product photo. That picture is what shoppers see on the card.');
      return;
    }

    const numeric = Number(formData.numericPrice);
    if (formData.numericPrice !== '' && (!Number.isFinite(numeric) || numeric < 0)) {
      setFormError('Price must be zero or a positive number.');
      return;
    }

    if (formData.listingType === 'set') {
      const pieces = Number.parseInt(formData.pieceCount, 10);
      if (!Number.isFinite(pieces) || pieces < 2 || pieces > 24) {
        setFormError('A set needs between 2 and 24 bangles.');
        return;
      }
      if (formData.alsoAvailableIndividually) {
        const perPiece = Number(formData.numericPerPiecePrice);
        if (
          formData.numericPerPiecePrice === '' ||
          !Number.isFinite(perPiece) ||
          perPiece <= 0
        ) {
          setFormError(
            'Enter a per-bangle price when this set is also sold as individual pieces.',
          );
          return;
        }
      }
    }

    const payload = buildBanglePayload(formData);
    setIsSubmitting(true);
    const res = editingBangle?.id
      ? await bangleService.updateBangle(editingBangle.id, payload)
      : await bangleService.createBangle(payload);
    setIsSubmitting(false);

    if (!res.success) {
      setFormError(res.error?.message || 'Could not save bangle record.');
      return;
    }

    showToast(editingBangle ? 'Bangle updated in catalog' : 'Bangle added to catalog', 'success');
    onSaved?.(res.data);
    onClose();
  };

  const coverUrl = formData.images[0]?.url || '';
  const priceNumber = Number(formData.numericPrice);
  const displayPrice =
    formData.numericPrice !== '' && Number.isFinite(priceNumber) && priceNumber > 0
      ? formatINR(priceNumber)
      : '';
  const perPieceNumber = Number(formData.numericPerPiecePrice);
  const displayPerPiece =
    isSetListing &&
    formData.numericPerPiecePrice !== '' &&
    Number.isFinite(perPieceNumber) &&
    perPieceNumber > 0
      ? formatINR(perPieceNumber)
      : '';
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isEditMode
          ? `Edit Bangle: ${formData.title || editingBangle?.title || 'Bangle'}`
          : 'Add New Bangle'
      }
      subtitle={modalSubtitle}
      maxWidth="max-w-5xl"
    >
      {editLoading ? (
        <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
          <div
            className="h-8 w-8 animate-spin rounded-full border-2 border-gold-500 border-t-transparent"
            aria-hidden="true"
          />
          <p className="mt-4 text-sm font-medium text-charcoal-600">
            Loading set / individual options, pricing, photos, and try-on…
          </p>
        </div>
      ) : null}
      <form onSubmit={handleSubmit} className={`space-y-5 ${editLoading ? 'hidden' : ''}`}>
        {formError && (
          <div className="rounded-xl border border-maroon-300 bg-maroon-50 px-3.5 py-2.5 text-xs font-medium text-maroon-900">
            {formError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Live Visual Studio Preview */}
          <div className="lg:col-span-5 space-y-4">
            {/* Mobile Catalog Card Mock */}
            <div className="rounded-2xl border border-sand-200 bg-gradient-to-b from-white to-sand-50/70 p-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-charcoal-700">
                  Mobile Card Preview
                </span>
              </div>

              <div className="rounded-2xl bg-white border border-sand-200 p-3 flex flex-col items-center">
                <div className="w-full h-36 rounded-xl bg-sand-50 flex items-center justify-center overflow-hidden border border-sand-100">
                  {coverUrl ? (
                    <img src={coverUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="px-4 text-center text-[11px] text-charcoal-500">
                      The first product photo becomes the shop card.
                    </span>
                  )}
                </div>

                <div className="w-full mt-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-serif font-bold text-sm text-charcoal-900 truncate">
                      {formData.title.trim() || 'Untitled Bangle'}
                    </p>
                    <p className="text-xs font-semibold text-gold-700 mt-0.5">
                      {displayPrice || 'Display-only showcase'}
                    </p>
                    {isSetListing ? (
                      <p className="text-[11px] text-charcoal-600 mt-0.5">
                        Set of {Math.max(2, Number.parseInt(formData.pieceCount, 10) || 2)}
                        {alsoIndividual && displayPerPiece
                          ? ` · also ${displayPerPiece} / piece`
                          : ''}
                      </p>
                    ) : null}
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-saffron-600 px-2.5 py-1 text-[10px] font-bold text-white flex-shrink-0">
                    <Sparkles className="w-3 h-3" /> Try On
                  </span>
                </div>
              </div>

            </div>

            <BangleWristStagePreview
              overlayImage={formData.overlayImage}
              skinTone={skinTone}
              onSkinToneChange={setSkinTone}
              listingType={formData.listingType}
              pieceCount={formData.pieceCount}
            />
          </div>

          {/* Right Column: Core Details, Craft, Palette, Media */}
          <div className="lg:col-span-7 space-y-5">
            {/* Title, listing type & Price */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label
                  htmlFor="bangleTitle"
                  className="block text-xs font-semibold text-charcoal-800 mb-1"
                >
                  Bangle Title *
                </label>
                <input
                  id="bangleTitle"
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Lakshmi Nakshi Gold Kada"
                  className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
                />
              </div>

              <div className="sm:col-span-2">
                <span className="block text-xs font-semibold text-charcoal-800 mb-1.5">
                  How is this sold? *
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        listingType: 'set',
                        pieceCount:
                          Number.parseInt(prev.pieceCount, 10) >= 2 ? prev.pieceCount : '4',
                      }))
                    }
                    className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      isSetListing
                        ? 'border-gold-500 bg-gold-50 text-charcoal-900'
                        : 'border-sand-300 bg-white text-charcoal-700 hover:bg-sand-50'
                    }`}
                  >
                    <span className="block text-xs font-bold">Set (normal)</span>
                    <span className="block text-[11px] text-charcoal-500 mt-0.5">
                      Matched group sold together — try-on shows the whole set
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        listingType: 'individual',
                        pieceCount: '1',
                        alsoAvailableIndividually: false,
                        numericPerPiecePrice: '',
                      }))
                    }
                    className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      !isSetListing
                        ? 'border-gold-500 bg-gold-50 text-charcoal-900'
                        : 'border-sand-300 bg-white text-charcoal-700 hover:bg-sand-50'
                    }`}
                  >
                    <span className="block text-xs font-bold">Individual only</span>
                    <span className="block text-[11px] text-charcoal-500 mt-0.5">
                      Single piece only — not sold as a set
                    </span>
                  </button>
                </div>
              </div>

              {isSetListing ? (
                <>
                  <div>
                    <label
                      htmlFor="banglePieceCount"
                      className="block text-xs font-semibold text-charcoal-800 mb-1"
                    >
                      Bangles in this set *
                    </label>
                    <input
                      id="banglePieceCount"
                      type="number"
                      min="2"
                      max="24"
                      step="1"
                      value={formData.pieceCount}
                      onChange={(e) => setFormData({ ...formData, pieceCount: e.target.value })}
                      placeholder="e.g. 4"
                      className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
                    />
                  </div>

                  <div className="sm:col-span-2 rounded-xl border border-sand-200 bg-sand-50/80 px-3.5 py-3 space-y-2.5">
                    <label className="inline-flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={alsoIndividual}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            alsoAvailableIndividually: e.target.checked,
                            ...(e.target.checked ? {} : { numericPerPiecePrice: '' }),
                          })
                        }
                        className="mt-0.5 rounded border-sand-400 text-gold-600 focus:ring-gold-500"
                      />
                      <span>
                        <span className="block text-xs font-bold text-charcoal-900">
                          Also available as individual pieces
                        </span>
                        <span className="block text-[11px] text-charcoal-500 mt-0.5">
                          The set is how it is normally sold; customers can also buy one piece from
                          this set at the per-bangle price.
                        </span>
                      </span>
                    </label>

                    {alsoIndividual ? (
                      <div>
                        <label
                          htmlFor="banglePerPiece"
                          className="block text-xs font-semibold text-charcoal-800 mb-1"
                        >
                          Individual / per-bangle price (INR) *
                        </label>
                        <input
                          id="banglePerPiece"
                          type="number"
                          min="0"
                          step="1"
                          value={formData.numericPerPiecePrice}
                          onChange={(e) =>
                            setFormData({ ...formData, numericPerPiecePrice: e.target.value })
                          }
                          placeholder="Price for one piece from this set"
                          className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500 bg-white"
                        />
                      </div>
                    ) : null}
                  </div>
                </>
              ) : null}

              <div>
                <label
                  htmlFor="banglePrice"
                  className="block text-xs font-semibold text-charcoal-800 mb-1"
                >
                  {isSetListing ? 'Set price (INR)' : 'Price (INR)'}
                </label>
                <input
                  id="banglePrice"
                  type="number"
                  min="0"
                  step="1"
                  value={formData.numericPrice}
                  onChange={(e) => setFormData({ ...formData, numericPrice: e.target.value })}
                  placeholder={isSetListing ? 'Optional full-set price' : 'Optional (e.g. 6490)'}
                  className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
                />
              </div>

              <div>
                <label
                  htmlFor="bangleMrp"
                  className="block text-xs font-semibold text-charcoal-800 mb-1"
                >
                  MRP (INR, optional)
                </label>
                <input
                  id="bangleMrp"
                  type="number"
                  min="0"
                  step="1"
                  value={formData.numericMrp}
                  onChange={(e) => setFormData({ ...formData, numericMrp: e.target.value })}
                  placeholder="Leave empty if there is no printed MRP"
                  className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
                />
              </div>

              <div>
                <label
                  htmlFor="bangleStock"
                  className="block text-xs font-semibold text-charcoal-800 mb-1"
                >
                  Stock Quantity
                </label>
                <input
                  id="bangleStock"
                  type="number"
                  min="0"
                  step="1"
                  value={formData.stockQuantity}
                  onChange={(e) => setFormData({ ...formData, stockQuantity: e.target.value })}
                  placeholder="1"
                  className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
                />
              </div>

              <div>
                <label
                  htmlFor="bangleCode"
                  className="block text-xs font-semibold text-charcoal-800 mb-1"
                >
                  Product Code / SKU
                </label>
                <input
                  id="bangleCode"
                  type="text"
                  value={formData.productCode}
                  onChange={(e) => setFormData({ ...formData, productCode: e.target.value })}
                  placeholder="e.g. TSLKBGL"
                  className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
                />
              </div>

              <div>
                <label
                  htmlFor="bangleMaterial"
                  className="block text-xs font-semibold text-charcoal-800 mb-1"
                >
                  Material / Finish
                </label>
                <input
                  id="bangleMaterial"
                  type="text"
                  value={formData.material}
                  onChange={(e) => setFormData({ ...formData, material: e.target.value })}
                  placeholder="e.g. Brass with Gold Finish"
                  className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="bangleDescription"
                  className="block text-xs font-semibold text-charcoal-800 mb-1"
                >
                  Description
                </label>
                <textarea
                  id="bangleDescription"
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Optional craft & finish notes shown in bangle details..."
                  className="w-full rounded-xl border border-sand-300 px-3 py-2 text-xs focus:border-gold-500"
                />
              </div>
            </div>

            {/* Product photos */}
            <div className="rounded-xl border border-sand-200 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="block text-xs font-bold text-charcoal-900">
                    Product photos *
                  </span>
                  <span className="text-[11px] text-charcoal-500">
                    Real photographs of this bangle. The first one is the shop card.
                  </span>
                </div>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-charcoal-900 hover:bg-black text-white text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-gold-400" />
                  {uploadingPhoto ? 'Uploading...' : 'Upload Photos'}
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handlePhotoUpload}
                  />
                </label>
              </div>

              <div className="flex gap-2">
                <input
                  type="url"
                  aria-label="Product photo URL"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="Or paste a photo URL"
                  className="flex-1 rounded-xl border border-sand-300 px-3 py-1.5 text-xs focus:border-gold-500"
                />
                <button
                  type="button"
                  onClick={handleAddImageUrl}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-sand-300 bg-sand-50 hover:bg-sand-100 text-xs font-semibold text-charcoal-800 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>

              {formData.images.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {formData.images.map((img, idx) => (
                    <div
                      key={`${img.url}-${idx}`}
                      className="group relative rounded-xl border border-sand-200 bg-sand-50 overflow-hidden"
                    >
                      <img
                        src={img.url}
                        alt={`Bangle photo ${idx + 1}`}
                        className="w-full h-20 object-cover"
                      />
                      {idx === 0 && (
                        <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-charcoal-900/85 text-[9px] font-bold text-gold-300">
                          Cover
                        </span>
                      )}
                      <div className="flex items-center justify-between px-1.5 py-1 bg-white border-t border-sand-200">
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveImage(idx, -1)}
                            className="p-0.5 rounded text-charcoal-500 hover:bg-sand-100 disabled:opacity-30"
                            title="Move earlier"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === formData.images.length - 1}
                            onClick={() => moveImage(idx, 1)}
                            className="p-0.5 rounded text-charcoal-500 hover:bg-sand-100 disabled:opacity-30"
                            title="Move later"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeImage(idx)}
                          className="p-0.5 rounded text-maroon-600 hover:bg-maroon-50"
                          title="Remove photo"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-sand-200 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="block text-xs font-bold text-charcoal-900">
                    {isSetListing ? 'Set try-on photo' : 'Try-on photo'}
                  </span>
                  <span className="text-[11px] text-charcoal-500">
                    {isSetListing
                      ? 'One taller PNG of the whole set lying across the wrist. Product photos stay on the shop card.'
                      : 'A separate picture of this same bangle, shaped to lie across the wrist. The product photo stays on the card.'}
                  </span>
                </div>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gold-600 hover:bg-gold-700 text-white text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingOverlay ? 'Uploading...' : isSetListing ? 'Upload set try-on' : 'Upload try-on photo'}
                  <input
                    type="file"
                    accept="image/png,image/webp"
                    className="hidden"
                    onChange={handleOverlayUpload}
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <input
                  type="url"
                  aria-label="Try-on image URL"
                  value={formData.overlayImage}
                  onChange={(e) => setFormData({ ...formData, overlayImage: e.target.value, overlayKey: '' })}
                  placeholder="Paste the try-on image URL"
                  className="flex-1 rounded-xl border border-sand-300 px-3 py-1.5 text-xs focus:border-gold-500"
                />
                {formData.overlayImage && (
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, overlayImage: '', overlayKey: '' })}
                    className="px-2.5 py-1.5 rounded-xl border border-sand-300 text-xs text-maroon-700 hover:bg-maroon-50"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="rounded-xl bg-sand-50 border border-sand-200 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-charcoal-800">
                    {isSetListing
                      ? 'Prompt to generate the whole-set try-on photo'
                      : 'Prompt to generate the try-on photo'}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyTryOnPrompt}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-gold-800 hover:text-gold-950 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Copy prompt
                  </button>
                </div>
                <p className="text-[11px] leading-relaxed text-charcoal-600 whitespace-pre-line">
                  {tryOnPrompt}
                </p>
                <p className="text-[11px] text-charcoal-500">
                  {isSetListing
                    ? 'Attach the set product photo in the image tool, paste this prompt (taller 1600×900 canvas), then upload the PNG here.'
                    : 'Attach the product photo in the image tool, paste this prompt, then upload the PNG here.'}
                </p>
              </div>
            </div>

            {/* Publication & Featured Flags */}
            <div className="flex flex-wrap items-center gap-6 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-charcoal-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="rounded border-sand-400 text-gold-600 focus:ring-gold-500"
                />
                Published in Live Collections & Hand Try-On
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-charcoal-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isFeatured}
                  onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })}
                  className="rounded border-sand-400 text-gold-600 focus:ring-gold-500"
                />
                Featured Pick
              </label>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-sand-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-sand-300 text-xs font-semibold text-charcoal-700 hover:bg-sand-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-5 py-2 rounded-xl bg-gold-600 hover:bg-gold-700 disabled:opacity-60 text-white text-xs font-semibold shadow-sm"
          >
            {isSubmitting ? 'Saving...' : editingBangle ? 'Save Bangle Changes' : 'Create Bangle'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
