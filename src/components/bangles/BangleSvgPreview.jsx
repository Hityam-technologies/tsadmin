import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  BANGLE_SKIN_TONES,
  getDefaultPalette,
  thicknessPxFromBand,
} from '../../services/bangleService';

function resolveBandStroke(bandThickness, thicknessPx) {
  const numeric = Number(thicknessPx) || thicknessPxFromBand(bandThickness);
  // Map mobile wrist pixels (7.5..14+) cleanly onto the 120x120 ring viewBox stroke width
  return Math.max(7, Math.min(24, numeric * 1.15));
}

function renderMotifEmbellishments({ motif, p, cx, cy, rx, ry, strokeW }) {
  const angles = [-2.55, -2.05, -1.57, -1.08, -0.6, 0.35, 0.9, 1.57, 2.24, 2.78];

  if (motif === 'glass') {
    return (
      <g>
        <path
          d={`M ${cx - rx * 0.72} ${cy - ry * 0.48} A ${rx * 0.85} ${ry * 0.85} 0 0 1 ${cx + rx * 0.55} ${cy - ry * 0.62}`}
          fill="none"
          stroke={p.highlight}
          strokeWidth={Math.max(1.8, strokeW * 0.24)}
          strokeLinecap="round"
          opacity={0.78}
        />
        <path
          d={`M ${cx - rx * 0.45} ${cy + ry * 0.78} A ${rx} ${ry} 0 0 0 ${cx + rx * 0.45} ${cy + ry * 0.78}`}
          fill="none"
          stroke={p.accent}
          strokeWidth={1.3}
          strokeLinecap="round"
          opacity={0.55}
        />
      </g>
    );
  }

  return angles.map((rad, idx) => {
    const x = cx + rx * Math.cos(rad);
    const y = cy + ry * Math.sin(rad);
    const deg = (rad * 180) / Math.PI + 90;

    if (motif === 'kundan' || motif === 'kemp') {
      const stoneFill =
        motif === 'kemp' ? (idx % 2 === 0 ? p.accent : p.secondaryAccent) : p.accent;
      const w = Math.max(4.5, strokeW * 0.56);
      const h = Math.max(3.6, strokeW * 0.44);
      return (
        <g key={idx} transform={`translate(${x}, ${y}) rotate(${deg})`}>
          <rect
            x={-w / 2}
            y={-h / 2}
            width={w}
            height={h}
            rx={motif === 'kundan' ? 1.5 : 2}
            fill={stoneFill}
            stroke={p.gemBorder}
            strokeWidth={1.1}
          />
          <circle cx={-w * 0.14} cy={-h * 0.14} r={0.9} fill="#FFFFFF" opacity={0.8} />
        </g>
      );
    }

    if (motif === 'pearl') {
      const r = Math.max(2.3, strokeW * 0.26);
      return (
        <g key={idx}>
          <circle cx={x} cy={y} r={r} fill={p.accent} stroke={p.pearlShadow} strokeWidth={0.7} />
          <circle cx={x - r * 0.3} cy={y - r * 0.3} r={r * 0.32} fill="#FFFFFF" opacity={0.9} />
        </g>
      );
    }

    if (motif === 'meenakari') {
      const isAlt = idx % 2 === 1;
      const petalColor = isAlt ? p.secondaryAccent : p.accent;
      return (
        <g key={idx} transform={`translate(${x}, ${y}) rotate(${deg})`}>
          <ellipse
            cx={0}
            cy={0}
            rx={Math.max(2.6, strokeW * 0.3)}
            ry={Math.max(1.8, strokeW * 0.2)}
            fill={petalColor}
            stroke={p.gemBorder}
            strokeWidth={0.8}
          />
          <circle cx={0} cy={0} r={0.9} fill={p.highlight} />
        </g>
      );
    }

    if (motif === 'silk') {
      return (
        <g key={idx} transform={`translate(${x}, ${y}) rotate(${deg + 24})`}>
          <line
            x1={0}
            y1={-strokeW * 0.42}
            x2={0}
            y2={strokeW * 0.42}
            stroke={idx % 2 === 0 ? p.accent : p.rim}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        </g>
      );
    }

    if (motif === 'lac') {
      return (
        <g key={idx}>
          <circle
            cx={x}
            cy={y}
            r={Math.max(1.7, strokeW * 0.2)}
            fill={idx % 3 === 0 ? p.secondaryAccent : p.accent}
            stroke={p.gemBorder}
            strokeWidth={0.7}
          />
        </g>
      );
    }

    // Default: 'temple'
    return (
      <g key={idx}>
        <circle
          cx={x}
          cy={y}
          r={Math.max(2.1, strokeW * 0.24)}
          fill={idx % 2 === 0 ? p.highlight : p.primary}
          stroke={p.shadow}
          strokeWidth={0.8}
        />
        {idx % 2 === 1 && (
          <circle cx={x} cy={y} r={Math.max(1, strokeW * 0.11)} fill={p.accent} />
        )}
      </g>
    );
  });
}

/**
 * Web SVG representation of a bangle using motif, thickness, and palette.
 * Used as a live editor preview and fallback thumbnail when no catalog image exists.
 */
export function BangleSvgPreview({
  motif = 'temple',
  bandThickness = 'medium',
  thicknessPx,
  palette,
  imageUrl = '',
  preferSvg = false,
  size = 112,
  className = '',
}) {
  const uid = useId().replace(/:/g, '');
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  const p = useMemo(
    () => ({ ...getDefaultPalette(motif), ...(palette || {}) }),
    [motif, palette],
  );

  if (!preferSvg && imageUrl && !imgFailed) {
    return (
      <img
        src={imageUrl}
        alt="Bangle preview"
        onError={() => setImgFailed(true)}
        style={{ width: size, height: size }}
        className={`object-cover rounded-xl ${className}`}
      />
    );
  }

  const strokeW = resolveBandStroke(bandThickness, thicknessPx);
  const cx = 60;
  const cy = 62;
  const rx = 38;
  const ry = 28;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={className}
      aria-label={`${motif} bangle preview`}
    >
      <defs>
        <linearGradient id={`body-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={p.shadow} />
          <stop offset="28%" stopColor={p.primary} />
          <stop offset="52%" stopColor={p.highlight} />
          <stop offset="78%" stopColor={p.primary} />
          <stop offset="100%" stopColor={p.shadow} />
        </linearGradient>
        <radialGradient id={`floor-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(22,20,19,0.22)" />
          <stop offset="100%" stopColor="rgba(22,20,19,0)" />
        </radialGradient>
      </defs>

      {/* Soft pedestal shadow */}
      <ellipse cx={cx} cy={98} rx={36} ry={8} fill={`url(#floor-${uid})`} />

      {/* Inner bore depth */}
      <ellipse
        cx={cx}
        cy={cy + 3}
        rx={rx - strokeW * 0.16}
        ry={ry - strokeW * 0.16}
        fill="none"
        stroke={p.inner}
        strokeWidth={strokeW * 0.85}
        opacity={0.75}
      />

      {/* Outer rim bevel */}
      <ellipse
        cx={cx}
        cy={cy}
        rx={rx}
        ry={ry}
        fill="none"
        stroke={p.rim}
        strokeWidth={strokeW + 2.4}
      />

      {/* Main sculptural body */}
      <ellipse
        cx={cx}
        cy={cy}
        rx={rx}
        ry={ry}
        fill="none"
        stroke={`url(#body-${uid})`}
        strokeWidth={strokeW}
      />

      {/* Specular catchlight */}
      <path
        d={`M ${cx - rx * 0.84} ${cy - ry * 0.35} A ${rx} ${ry} 0 0 1 ${cx + rx * 0.4} ${cy - ry * 0.9}`}
        fill="none"
        stroke={p.highlight}
        strokeWidth={Math.max(1.2, strokeW * 0.16)}
        strokeLinecap="round"
        opacity={0.7}
      />

      {/* Craft motif details */}
      {renderMotifEmbellishments({ motif, p, cx, cy, rx, ry, strokeW })}
    </svg>
  );
}

/**
 * Wrist check for the uploaded try-on photo. The drawn motif is not used here.
 */
export function BangleWristStagePreview({
  overlayImage = '',
  skinTone = 'wheatish',
  onSkinToneChange,
  listingType = 'individual',
  pieceCount = 1,
}) {
  const uid = useId().replace(/:/g, '');
  const [overlayError, setOverlayError] = useState(false);
  const isSet = listingType === 'set';
  const setPieces = Math.min(24, Math.max(2, Number(pieceCount) || 2));

  useEffect(() => {
    setOverlayError(false);
  }, [overlayImage]);

  const tone =
    BANGLE_SKIN_TONES.find((t) => t.id === skinTone) || BANGLE_SKIN_TONES[1];
  const useTryOnPhoto = Boolean(overlayImage) && !overlayError;

  return (
    <div className="rounded-xl border border-sand-200 bg-sand-50/70 p-3">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-charcoal-700">
          Hand Try-On Wrist Preview
        </span>
        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-sand-200 text-charcoal-600">
          {useTryOnPhoto
            ? isSet
              ? `Set try-on (${setPieces})`
              : 'Try-on photo'
            : 'Needs try-on photo'}
        </span>
      </div>

      {/* Wrist canvas stage — taller for whole-set overlays */}
      <div
        className={`relative rounded-xl overflow-hidden bg-gradient-to-b from-[#FAF7F2] to-[#EFE8DC] border border-sand-200 flex items-center justify-center ${
          isSet ? 'h-44' : 'h-32'
        }`}
      >
        {/* Stylized forearm + wrist silhouette */}
        <svg viewBox="0 0 220 120" className="w-full h-full">
          <defs>
            <linearGradient id={`skin-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={tone.swatch} stopOpacity="0.92" />
              <stop offset="50%" stopColor={tone.swatch} />
              <stop offset="100%" stopColor={tone.swatch} stopOpacity="0.88" />
            </linearGradient>
          </defs>

          {/* Subtle arm contour */}
          <path
            d="M 78 0 C 76 34 73 56 71 78 C 70 96 74 112 78 120 L 142 120 C 146 112 150 96 149 78 C 147 56 144 34 142 0 Z"
            fill={`url(#skin-${uid})`}
          />

        </svg>

        {useTryOnPhoto ? (
          <img
            src={overlayImage}
            alt="Wrist try-on photo"
            onError={() => setOverlayError(true)}
            className="absolute object-contain pointer-events-none"
            style={{
              width: isSet ? '168px' : '148px',
              maxHeight: isSet ? '110px' : '64px',
            }}
          />
        ) : (
          <span className="absolute px-6 text-center text-[11px] text-charcoal-500">
            {isSet
              ? 'Upload the whole-set try-on PNG to preview it on the wrist.'
              : 'The wrist stays empty until you add the try-on photo.'}
          </span>
        )}
      </div>

      {/* Skin tone switcher mirroring mobile BangleTryOnStudio */}
      <div className="flex items-center justify-between gap-2 mt-2.5">
        <span className="text-[11px] text-charcoal-500 font-medium">
          Skin tone ({tone.label})
        </span>
        <div className="flex items-center gap-1.5">
          {BANGLE_SKIN_TONES.map((item) => (
            <button
              key={item.id}
              type="button"
              title={item.label}
              onClick={() => {
                setOverlayError(false);
                onSkinToneChange?.(item.id);
              }}
              style={{ backgroundColor: item.swatch }}
              className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                skinTone === item.id
                  ? 'border-charcoal-900 scale-110 ring-2 ring-gold-400/50'
                  : 'border-white shadow-sm opacity-85 hover:opacity-100'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
