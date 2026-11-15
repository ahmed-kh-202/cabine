/**
 * CabineLogo — the official CABINE logo (public/cabine-logo.png).
 *
 *  variant="full"  → phone + tools + "CABINE" wordmark (cropped logo)
 *  variant="icon"  → phone outline with crossed wrench & screwdriver only
 *
 * The images are transparent cut-outs of the original PNG (public/cabine-logo.png);
 * they can sit on a white rounded tile with the logo's soft blue glow.
 */
import React from 'react';

interface CabineLogoProps {
  variant?: 'full' | 'icon';
  /** Rendered height in px (width follows the image ratio for "full"). */
  height?: number;
  className?: string;
  /** Wrap in a white rounded tile with a soft blue glow. */
  tile?: boolean;
  glow?: boolean;
  /** Responsive sizing via classes (e.g. "h-32 sm:h-44"); overrides `height`. */
  imgClassName?: string;
}

export default function CabineLogo({
  variant = 'full',
  height = 48,
  className = '',
  tile = true,
  glow = false,
  imgClassName,
}: CabineLogoProps) {
  const src = variant === 'full' ? '/cabine-logo-mark.png' : '/cabine-icon.png';
  const img = (
    <img
      src={src}
      alt="CABINE"
      height={imgClassName ? undefined : height}
      style={imgClassName ? undefined : { height, width: variant === 'icon' ? height : 'auto' }}
      className={`block w-auto select-none object-contain ${imgClassName ?? ''}`}
      draggable={false}
      decoding="async"
    />
  );
  if (!tile) return <span className={`inline-block ${className}`}>{img}</span>;
  return (
    <span className={`relative inline-flex ${className}`}>
      {glow && <span aria-hidden className="cabine-logo-glow" />}
      <span className="cabine-logo-tile relative inline-flex items-center justify-center">{img}</span>
    </span>
  );
}
