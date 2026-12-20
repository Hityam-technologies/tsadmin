import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Headphones,
  ListPlus,
  Pencil,
  Phone,
  Plus,
  Save,
  Shield,
  Trash2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { DEFAULT_MENU_LABELS } from '../../services/contentService';
import { ConfirmDialog } from '../common/ConfirmDialog';

const DOC_CONFIG = {
  terms: {
    tabLabel: 'Terms & Conditions',
    dateLabel: 'Effective date',
    datePrefix: 'Effective',
    closingTitle: 'Our Promise',
    assistTitle: 'Have a question regarding our terms?',
    assistDefaultNote:
      'Our customer concierge desk is at your service for any questions regarding our terms or services.',
    emptyTitle: 'Terms Unavailable',
    emptyMessage: 'No clauses added yet. Click "Add Clause" to create your first section.',
    AssistIcon: Headphones,
  },
  policy: {
    tabLabel: 'Privacy Policy',
    dateLabel: 'Last updated',
    datePrefix: 'Last updated',
    closingTitle: 'Your Data Rights & Control',
    assistTitle: 'Have a privacy or deletion request?',
    assistDefaultNote:
      'To request export, modification, or immediate permanent deletion of your data or photos, reach out directly.',
    emptyTitle: 'Policy Unavailable',
    emptyMessage: 'No sections added yet. Click "Add Clause" to create your first section.',
    AssistIcon: Shield,
  },
};

/**
 * Mirrors tripuraasangrahah/src/components/legalDocView.jsx normalization
 * so the Live Preview renders the exact structure customers see in the app.
 */
function normalizePreviewSections(rawSections) {
  if (!Array.isArray(rawSections)) return [];

  return rawSections.map((section, idx) => {
    const sectionNum = idx + 1;
    const rawTitle = String(section?.title || '').trim();
    const titleBody = rawTitle.replace(/^\d+\.\s*/, '');
    const title = titleBody ? `${sectionNum}. ${titleBody}` : rawTitle;

    const rawBlocks = String(section?.content || '')
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter(Boolean);

    const mergedBlocks = [];
    rawBlocks.forEach((block) => {
      const reasonMatch = block.match(/^\d+\.\d+\s+Reason:\s*([\s\S]+)$/i);
      if (reasonMatch && mergedBlocks.length > 0) {
        const reasonText = reasonMatch[1].trim();
        const prev = mergedBlocks[mergedBlocks.length - 1].replace(/[.\s]+$/, '');
        mergedBlocks[mergedBlocks.length - 1] = `${prev} — ${reasonText.charAt(0).toLowerCase()}${reasonText.slice(1)}`;
      } else {
        mergedBlocks.push(block);
      }
    });

    let clauseCounter = 0;
    const renumberedBlocks = mergedBlocks.map((block) => {
      const lines = block.split('\n');
      const first = lines[0] || '';
      if (/^\d+\.\d+\s+/.test(first)) {
        clauseCounter += 1;
        lines[0] = first.replace(/^\d+\.\d+\s+/, `${sectionNum}.${clauseCounter} `);
        return lines.join('\n');
      }
      return block;
    });

    return {
      ...section,
      title: title || `${sectionNum}. Untitled Section`,
      content: renumberedBlocks.join('\n\n'),
    };
  });
}

function formatLegalDate(value) {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function nextSubClausePrefix(sectionIndex, content) {
  const sectionNum = sectionIndex + 1;
  const blocks = String(content || '')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);
  let count = 0;
  blocks.forEach((block) => {
    const first = block.split('\n')[0] || '';
    if (/^\d+\.\d+\s+/.test(first)) count += 1;
  });
  return `${sectionNum}.${count + 1} `;
}

function countSubClauses(content) {
  const blocks = String(content || '')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);
  return blocks.filter((block) => /^\d+\.\d+\s+/.test(block.split('\n')[0] || '')).length;
}

export function LegalContentEditor({
  legalType,
  onSelectLegalType,
  legalMeta,
  onMetaChange,
  sections,
  onSectionsChange,
  previewMarkdown,
  onTogglePreview,
  tabLoading,
  savingLegal,
  hasUnsavedChanges,
  saveError,
  onPublish,
}) {
  const config = DOC_CONFIG[legalType] || DOC_CONFIG.terms;
  const AssistIcon = config.AssistIcon;

  const [pendingDeleteIndex, setPendingDeleteIndex] = useState(null);
  const [focusSectionId, setFocusSectionId] = useState(null);
  const titleInputRefs = useRef({});
  const safeSections = useMemo(() => (Array.isArray(sections) ? sections : []), [sections]);
  const previewSections = useMemo(() => normalizePreviewSections(safeSections), [safeSections]);

  // Focus & scroll smoothly to newly added clause title input
  useEffect(() => {
    if (!focusSectionId) return;
    const node = titleInputRefs.current[focusSectionId];
    if (node) {
      node.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      node.focus?.();
      node.select?.();
    }
    setFocusSectionId(null);
  }, [focusSectionId, safeSections.length]);

  const handleAddSection = () => {
    const newId = `sec-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const nextNum = safeSections.length + 1;
    const newSection = {
      id: newId,
      title: `${nextNum}. New Legal Clause`,
      content: `${nextNum}.1 `,
    };
    onSectionsChange([...safeSections, newSection]);
    if (previewMarkdown) onTogglePreview(false);
    setFocusSectionId(newId);
  };

  const handleSectionChange = (idx, field, value) => {
    const updated = [...safeSections];
    updated[idx] = { ...updated[idx], [field]: value };
    onSectionsChange(updated);
  };

  const handleAddSubClause = (idx) => {
    const current = String(safeSections[idx]?.content || '');
    const prefix = nextSubClausePrefix(idx, current);
    const separator = current.trim() ? '\n\n' : '';
    handleSectionChange(idx, 'content', `${current.trimEnd()}${separator}${prefix}`);
  };

  const handleMoveSection = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= safeSections.length) return;
    const next = [...safeSections];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    onSectionsChange(next);
  };

  const confirmRemoveSection = () => {
    if (pendingDeleteIndex === null) return;
    onSectionsChange(safeSections.filter((_, i) => i !== pendingDeleteIndex));
    setPendingDeleteIndex(null);
  };

  const docTitle = legalMeta.title || legalMeta.menuLabel || config.tabLabel;
  const isVisible = legalMeta.isActive !== false;
  const displayDate = formatLegalDate(legalMeta.updatedAt || legalMeta.effectiveDate);

  return (
    <div className="bg-white rounded-2xl border border-[#ECE8E1] shadow-[0_2px_10px_rgba(0,0,0,0.03)] overflow-hidden">
      {/* Top Toolbar */}
      <div className="p-4 sm:p-6 border-b border-[#F3EFE7] flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#FFFDF7]">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-xl bg-[#F5F2EC] border border-[#ECE6DC]">
            <button
              type="button"
              onClick={() => onSelectLegalType('terms')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                legalType === 'terms'
                  ? 'bg-[#BF5B21] text-white shadow-xs'
                  : 'text-[#5C5449] hover:text-[#161413]'
              }`}
            >
              Terms &amp; Conditions
            </button>
            <button
              type="button"
              onClick={() => onSelectLegalType('policy')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                legalType === 'policy'
                  ? 'bg-[#BF5B21] text-white shadow-xs'
                  : 'text-[#5C5449] hover:text-[#161413]'
              }`}
            >
              Privacy Policy
            </button>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${
              isVisible
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-maroon-50 text-maroon-700 border border-maroon-200'
            }`}
          >
            {isVisible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
            {isVisible ? 'Visible in app' : 'Hidden from app'}
          </span>

          {hasUnsavedChanges ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
              Unsaved changes
            </span>
          ) : !tabLoading ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F5F2EC] text-[#7A7267]">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              Synced
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onTogglePreview(!previewMarkdown)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#ECE6DC] bg-white text-xs font-bold text-[#161413] hover:bg-[#F5F2EC] transition-colors cursor-pointer"
          >
            {previewMarkdown ? (
              <>
                <Pencil className="w-3.5 h-3.5 text-[#BF5B21]" />
                <span>Edit Clauses</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5 text-[#BF5B21]" />
                <span>Live Preview</span>
              </>
            )}
          </button>

          {!previewMarkdown ? (
            <button
              type="button"
              onClick={handleAddSection}
              disabled={tabLoading || savingLegal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#C5A253] bg-[#FFFBF5] hover:bg-[#FBF7EE] disabled:opacity-50 text-xs font-bold text-[#7D6428] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Clause</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={onPublish}
            disabled={savingLegal || tabLoading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#BF5B21] hover:bg-[#A34B19] disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{savingLegal ? 'Publishing...' : 'Publish Revised Policy'}</span>
          </button>
        </div>
      </div>

      {/* Inline Save Error Alert */}
      {saveError ? (
        <div className="mx-4 sm:mx-6 mt-4 rounded-xl border border-maroon-200 bg-maroon-50 px-4 py-3 flex items-start gap-2.5 text-xs text-maroon-800">
          <AlertCircle className="w-4 h-4 text-maroon-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-bold">Could not save changes</p>
            <p>{saveError}</p>
          </div>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="p-4 sm:p-6">
        {tabLoading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-[#7A7267]">
            <div className="w-7 h-7 rounded-full border-2 border-[#ECE6DC] border-t-[#BF5B21] animate-spin" />
            <span>Loading {config.tabLabel.toLowerCase()}...</span>
          </div>
        ) : previewMarkdown ? (
          /* Mobile App Exact Preview (mirrors LegalDocView in tripuraasangrahah) */
          <div className="space-y-4">
            <div className="text-center space-y-1">
              <h2 className="font-serif text-lg font-bold text-[#161413]">
                Tripuraa Sangrahah — {docTitle}
              </h2>
              <p className="text-[11px] text-[#7A7267]">
                App preview matching how customers read this screen
              </p>
            </div>

            <div className="mx-auto max-w-[440px] rounded-[28px] border-[6px] border-[#1E1B18] bg-[#fffff2] shadow-xl overflow-hidden">
              {/* Simulated Mobile Screen Header */}
              <div className="px-4 py-3.5 border-b border-[#EFEAE1] bg-[#fffff2] flex items-center justify-between">
                <span className="text-xs font-bold text-[#8A7F73]">←</span>
                <span className="text-sm font-bold text-[#161413]">
                  {legalMeta.menuLabel || config.tabLabel}
                </span>
                <span className="w-4" />
              </div>

              <div className="p-4 space-y-4 max-h-[68vh] overflow-y-auto">
                {!isVisible ? (
                  <div className="py-10 text-center space-y-2">
                    <FileText className="w-8 h-8 text-[#9E8E7D] mx-auto" />
                    <p className="text-sm font-bold text-[#161413]">{config.emptyTitle}</p>
                    <p className="text-xs text-[#7A7267]">
                      This page is not available right now. Please check back later.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Effective Date Badge + Intro Card */}
                    {displayDate || legalMeta.intro ? (
                      <div className="space-y-2.5">
                        {displayDate ? (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F5F2EC] text-[#7A7267] text-[11px] font-medium">
                            <Clock className="w-3 h-3 text-[#8A7F73]" />
                            <span>
                              {config.datePrefix} {displayDate}
                            </span>
                          </div>
                        ) : null}

                        {legalMeta.intro ? (
                          <div className="rounded-[14px] border border-[#ECE6DC] bg-white p-3.5 flex shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
                            <div className="w-[3.5px] rounded-full bg-[#C5A253] mr-3 flex-shrink-0" />
                            <p className="text-[12.5px] font-medium text-[#3A342E] leading-[18.5px]">
                              {legalMeta.intro}
                            </p>
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {/* Section Cards */}
                    {previewSections.length === 0 ? (
                      <div className="py-8 text-center rounded-[16px] border border-dashed border-[#ECE6DC] bg-white px-4">
                        <p className="text-xs font-bold text-[#161413]">{config.emptyTitle}</p>
                        <p className="text-[11px] text-[#7A7267] mt-1">{config.emptyMessage}</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {previewSections.map((sec, idx) => {
                          const blocks = String(sec.content || '')
                            .split(/\n{2,}/)
                            .map((b) => b.trim())
                            .filter(Boolean);

                          return (
                            <div
                              key={sec.id || idx}
                              className="rounded-[16px] border border-[#ECE8E1] bg-white p-4 shadow-[0_2px_4px_rgba(0,0,0,0.03)]"
                            >
                              <div className="pb-2 mb-2.5 border-b border-[#F3EFE7]">
                                <h4 className="text-[14px] font-bold text-[#161413] leading-5">
                                  {sec.title}
                                </h4>
                              </div>
                              <div className="space-y-2.5">
                                {blocks.map((block, bIdx) => {
                                  const lines = block
                                    .split('\n')
                                    .map((l) => l.trim())
                                    .filter(Boolean);
                                  const firstLine = lines[0] || '';
                                  const match = firstLine.match(/^(\d+\.\d+)\s+(.*)$/);
                                  if (match) {
                                    const [, num, rest] = match;
                                    const extraLines = lines.slice(1);
                                    return (
                                      <div key={`blk-${bIdx}`} className="space-y-1.5">
                                        <div className="flex items-start gap-2">
                                          <span className="text-[12px] font-bold text-[#BF5B21] leading-[19.5px] min-w-[28px] flex-shrink-0">
                                            {num}
                                          </span>
                                          <p className="text-[12.5px] font-medium text-[#2B2622] leading-[19.5px] flex-1">
                                            {rest}
                                          </p>
                                        </div>
                                        {extraLines.length > 0 ? (
                                          <div className="pl-9 space-y-1">
                                            {extraLines.map((line, lIdx) => (
                                              <p
                                                key={`ln-${lIdx}`}
                                                className="text-[12.5px] font-medium text-[#2B2622] leading-[19px]"
                                              >
                                                {line}
                                              </p>
                                            ))}
                                          </div>
                                        ) : null}
                                      </div>
                                    );
                                  }
                                  return (
                                    <p
                                      key={`blk-${bIdx}`}
                                      className="text-[12.5px] font-medium text-[#2B2622] leading-[19.5px] whitespace-pre-line"
                                    >
                                      {block}
                                    </p>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Closing Card */}
                    {legalMeta.closing ? (
                      <div className="rounded-[16px] border border-[#F5E6D3] bg-[#FFFBF5] p-4 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
                        <h5 className="text-[13.5px] font-bold text-[#BF5B21] mb-1">
                          {config.closingTitle}
                        </h5>
                        <p className="text-[12px] font-medium text-[#3A342E] leading-[18px]">
                          {legalMeta.closing}
                        </p>
                      </div>
                    ) : null}

                    {/* Concierge Card */}
                    <div className="rounded-[18px] border border-[#EFE7DC] bg-white p-4.5 text-center shadow-[0_2px_6px_rgba(0,0,0,0.04)] space-y-3">
                      <AssistIcon className="w-8 h-8 text-[#161413] mx-auto stroke-[1.75]" />
                      <div className="space-y-1">
                        <h5 className="text-[14px] font-bold text-[#161413]">
                          {config.assistTitle}
                        </h5>
                        <p className="text-[12px] text-[#70685E] leading-[17px] px-2">
                          {legalMeta.contactNote || config.assistDefaultNote}
                        </p>
                      </div>
                      <div className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#BF5B21] text-white text-[12px] font-bold shadow-[0_2px_4px_rgba(191,91,33,0.25)]">
                        <Phone className="w-3.5 h-3.5" />
                        <span>Contact Support</span>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Structured Edit Mode (Styled to Match App Cards) */
          <div className="space-y-6">
            {/* Page Settings Card (only working & needed fields) */}
            <div className="rounded-2xl border border-[#ECE6DC] bg-[#FFFBF5] p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F3EFE7] pb-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="font-bold text-sm text-[#161413]">Page settings</h4>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F5F2EC] text-[#7A7267] text-[11px] font-medium">
                      <Clock className="w-3 h-3 text-[#8A7F73]" />
                      {displayDate
                        ? `${config.datePrefix} ${displayDate} (auto-updated on publish)`
                        : `${config.datePrefix} date auto-set on publish`}
                    </span>
                  </div>
                  <p className="text-xs text-[#7A7267]">
                    Controls the menu title, intro, promise card, and help note shown in the app.
                  </p>
                </div>
                <label className="flex items-center gap-2 cursor-pointer flex-shrink-0 px-3 py-1.5 rounded-xl bg-white border border-[#ECE6DC]">
                  <input
                    id="legalShowInApp"
                    type="checkbox"
                    checked={isVisible}
                    onChange={(e) => onMetaChange('isActive', e.target.checked)}
                    className="rounded border-sand-400 text-[#BF5B21] focus:ring-[#BF5B21]"
                  />
                  <span className="text-xs font-semibold text-[#161413]">Show this page in app</span>
                </label>
              </div>

              {!isVisible ? (
                <p className="text-[11px] text-maroon-700 bg-maroon-50 border border-maroon-200 rounded-xl px-3 py-2">
                  This page is hidden from customers. Your clauses are preserved so you can switch it back on anytime.
                </p>
              ) : null}

              <div>
                <label htmlFor="legalMenuLabel" className="block text-xs font-bold text-[#161413] mb-1">
                  Menu label
                </label>
                <input
                  id="legalMenuLabel"
                  type="text"
                  maxLength={60}
                  value={legalMeta.menuLabel || ''}
                  onChange={(e) => onMetaChange('menuLabel', e.target.value)}
                  placeholder={DEFAULT_MENU_LABELS[legalType]}
                  className="w-full rounded-xl border border-[#ECE6DC] px-3 py-2 text-xs bg-white text-[#161413] focus:outline-none focus:border-[#C5A253]"
                />
              </div>

              <div>
                <label htmlFor="legalIntro" className="block text-xs font-bold text-[#161413] mb-1">
                  Introduction (shown above the clauses)
                </label>
                <div className="flex rounded-xl border border-[#ECE6DC] bg-white overflow-hidden focus-within:border-[#C5A253]">
                  <div className="w-1 bg-[#C5A253] flex-shrink-0" />
                  <textarea
                    id="legalIntro"
                    rows={2}
                    value={legalMeta.intro || ''}
                    onChange={(e) => onMetaChange('intro', e.target.value)}
                    placeholder="By downloading, opening, or using this app, you agree to these Terms..."
                    className="w-full p-2.5 text-xs bg-transparent text-[#5C5449] leading-relaxed focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="legalClosing" className="block text-xs font-bold text-[#161413] mb-1">
                    Closing note ({config.closingTitle})
                  </label>
                  <textarea
                    id="legalClosing"
                    rows={3}
                    value={legalMeta.closing || ''}
                    onChange={(e) => onMetaChange('closing', e.target.value)}
                    className="w-full rounded-xl border border-[#ECE6DC] p-2.5 text-xs bg-white text-[#5C5449] leading-relaxed focus:outline-none focus:border-[#C5A253]"
                  />
                </div>
                <div>
                  <label htmlFor="legalContactNote" className="block text-xs font-bold text-[#161413] mb-1">
                    Help text above the contact button
                  </label>
                  <textarea
                    id="legalContactNote"
                    rows={3}
                    value={legalMeta.contactNote || ''}
                    onChange={(e) => onMetaChange('contactNote', e.target.value)}
                    className="w-full rounded-xl border border-[#ECE6DC] p-2.5 text-xs bg-white text-[#5C5449] leading-relaxed focus:outline-none focus:border-[#C5A253]"
                  />
                </div>
              </div>
            </div>

            {/* Sections Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-bold text-sm text-[#161413]">
                  Clauses &amp; Sections ({safeSections.length})
                </h4>
                <p className="text-[11px] text-[#7A7267]">
                  Separate numbered sub-clauses with a blank line (e.g. 1.1 ..., 1.2 ...). The app automatically numbers sections in order.
                </p>
              </div>
            </div>

            {/* Section Cards */}
            {safeSections.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#ECE6DC] bg-[#FFFDF7] px-4 py-12 text-center space-y-2">
                <FileText className="w-8 h-8 text-[#C5A253] mx-auto" />
                <p className="text-xs font-bold text-[#161413]">No clauses added yet</p>
                <p className="text-[11px] text-[#7A7267]">
                  Use &ldquo;Add Clause&rdquo; or &ldquo;Append Additional Clause&rdquo; below to start writing.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {safeSections.map((section, idx) => {
                  const clauseCount = countSubClauses(section.content);
                  const secId = section.id || `idx-${idx}`;
                  return (
                    <div
                      key={secId}
                      className="rounded-2xl border border-[#ECE8E1] bg-white p-4 shadow-[0_2px_4px_rgba(0,0,0,0.03)] space-y-3 transition-colors hover:border-[#DFC688]"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-[#F3EFE7]">
                        <div className="flex items-center gap-2.5 flex-1 min-w-0">
                          <span className="w-7 h-7 rounded-lg bg-[#FFFBF5] border border-[#F5E6D3] text-[#BF5B21] text-xs font-bold flex items-center justify-center flex-shrink-0">
                            {idx + 1}
                          </span>
                          <input
                            ref={(el) => {
                              if (el) titleInputRefs.current[secId] = el;
                              else delete titleInputRefs.current[secId];
                            }}
                            type="text"
                            aria-label={`Clause ${idx + 1} title`}
                            value={section.title || ''}
                            onChange={(e) => handleSectionChange(idx, 'title', e.target.value)}
                            placeholder={`${idx + 1}. Section title`}
                            className="w-full font-bold text-sm rounded-lg border border-transparent hover:border-[#ECE6DC] focus:border-[#C5A253] focus:bg-[#FFFDF7] px-2.5 py-1.5 bg-transparent text-[#161413] focus:outline-none"
                          />
                        </div>

                        <div className="flex items-center gap-1 flex-shrink-0 self-end sm:self-center">
                          {clauseCount > 0 ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F5F2EC] text-[#7A7267] mr-1">
                              {clauseCount} {clauseCount === 1 ? 'item' : 'items'}
                            </span>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => handleAddSubClause(idx)}
                            title={`Add ${idx + 1}.${clauseCount + 1} sub-clause`}
                            aria-label={`Add sub-clause to section ${idx + 1}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-[#BF5B21] hover:bg-[#FDF2EB] cursor-pointer"
                          >
                            <ListPlus className="w-3.5 h-3.5" />
                            <span className="hidden md:inline">Sub-clause</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveSection(idx, -1)}
                            disabled={idx === 0}
                            aria-label={`Move clause ${idx + 1} up`}
                            title="Move Up"
                            className="p-1.5 rounded-lg text-[#8A7F73] hover:text-[#161413] hover:bg-[#F5F2EC] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveSection(idx, 1)}
                            disabled={idx === safeSections.length - 1}
                            aria-label={`Move clause ${idx + 1} down`}
                            title="Move Down"
                            className="p-1.5 rounded-lg text-[#8A7F73] hover:text-[#161413] hover:bg-[#F5F2EC] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteIndex(idx)}
                            className="p-1.5 rounded-lg text-[#8A7F73] hover:text-maroon-600 hover:bg-maroon-50 cursor-pointer"
                            title="Remove Clause"
                            aria-label={`Remove clause ${idx + 1}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <textarea
                        rows={4}
                        aria-label={`Clause ${idx + 1} content`}
                        value={section.content || ''}
                        onChange={(e) => handleSectionChange(idx, 'content', e.target.value)}
                        placeholder={`Example:\n${idx + 1}.1 First point...\n\n${idx + 1}.2 Second point...`}
                        className="w-full rounded-xl border border-[#EFEAE1] p-3 text-xs bg-[#FFFDF9] focus:bg-white text-[#524B43] leading-relaxed font-sans focus:outline-none focus:border-[#C5A253]"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={handleAddSection}
              disabled={tabLoading || savingLegal}
              className="w-full py-3 rounded-2xl border border-dashed border-[#DFC688] bg-[#FFFBF5]/60 hover:bg-[#FFFBF5] text-xs font-bold text-[#7D6428] flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" /> Append Additional Clause
            </button>
          </div>
        )}
      </div>

      {/* Safe Delete Confirmation */}
      <ConfirmDialog
        isOpen={pendingDeleteIndex !== null}
        onClose={() => setPendingDeleteIndex(null)}
        onConfirm={confirmRemoveSection}
        title="Remove Clause"
        description={
          pendingDeleteIndex !== null
            ? `Remove "${safeSections[pendingDeleteIndex]?.title || `Clause ${pendingDeleteIndex + 1}`}" from this document? Remember to publish afterwards to save the change.`
            : ''
        }
        confirmText="Remove Clause"
      />
    </div>
  );
}

export default LegalContentEditor;
