/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface CabineLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'custom';
  customIconSize?: number;
  variant?: 'vertical' | 'horizontal' | 'icon-only';
  textColor?: string;
  iconColor?: string;
}

export default function CabineLogo({
  className = '',
  size = 'md',
  customIconSize,
  variant = 'vertical',
  textColor = 'text-slate-900 dark:text-white',
  iconColor = '#0082e6' // Bright Blue from the logo
}: CabineLogoProps) {
  
  // Dimensions based on size preset
  const dims = {
    sm: { icon: 32, text: 'text-lg', spacing: 'gap-1.5' },
    md: { icon: 48, text: 'text-2xl', spacing: 'gap-2' },
    lg: { icon: 72, text: 'text-4xl', spacing: 'gap-3' },
    xl: { icon: 110, text: 'text-5xl', spacing: 'gap-4' },
    custom: { icon: customIconSize || 48, text: '', spacing: 'gap-2' }
  }[size];

  const iconWidth = dims.icon;
  const iconHeight = dims.icon;

  // The high-fidelity smartphone + tools logo SVG
  const LogoIcon = (
    <svg
      width={iconWidth}
      height={iconHeight}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="select-none filter drop-shadow-[0_2px_4px_rgba(0,130,230,0.15)]"
    >
      {/* 1. Main Smartphone Body */}
      <rect
        x="35"
        y="15"
        width="50"
        height="90"
        rx="11"
        fill={iconColor}
        stroke={iconColor}
        strokeWidth="1"
      />

      {/* 2. Phone Top Bar Speaker */}
      <rect x="52" y="21" width="16" height="2.5" rx="1.25" fill="#ffffff" />

      {/* 3. Phone Bottom Home Button */}
      <circle cx="60" cy="97" r="3" fill="#ffffff" />

      {/* 4. White tools negative-space patterns inside the phone */}
      
      {/* LEFT WRENCH: Handle coming from the left border and pointing inwards-right */}
      {/* We slice out a path for the white wrench shaft inside */}
      <path
        d="M 34 66 L 53 50 C 54.5 49 56.5 49.5 57.5 51 C 58.5 52.5 58 54.5 56.5 55.5 L 37.5 71.5 Z"
        fill="#ffffff"
      />

      {/* TOP RIGHT SCREWDRIVER SHAFTS: Line pointing downwards-left */}
      <path
        d="M 85 40 L 68 53.5 C 67 54.5 65.5 54.5 64.5 53.5 L 63.5 52.5 C 62.5 51.5 62.5 50 63.5 49 L 80.5 35.5 Z"
        fill="#ffffff"
      />

      {/* BOTTOM RIGHT SCREWDRIVER SHAFTS: Line pointing upwards-left */}
      <path
        d="M 85 64 L 68 52 C 67 51 65.5 51 64.5 52 L 63.5 53 C 62.5 54 62.5 55.5 63.5 56.5 L 80.5 68.5 Z"
        fill="#ffffff"
      />

      {/* 5. Tool Heads / Handles overlapping the borders (colored in blue or with specific details) */}

      {/* Left Wrench Head: A blue circle outside the phone, with a white cutout mouth */}
      <circle cx="34" cy="68" r="8" fill={iconColor} />
      <path
        d="M 34 68 L 27 75 L 29 77 L 36 70 Z"
        fill="#ffffff"
        stroke={iconColor}
        strokeWidth="1"
      />
      {/* Cutout jaws of the left wrench */}
      <path
        d="M 31 71 L 25 77 L 27 79 L 33 73 Z"
        fill="#ffffff"
      />
      {/* Circle center cutout for wrench */}
      <circle cx="34" cy="68" r="2.5" fill="#ffffff" />
      {/* Masking notch to make it look like open jaws pointing down-left (225 deg) */}
      <polygon
        points="27,74 34,68 28,61 22,67"
        fill="#ffffff"
      />
      {/* Redraw the blue jaw tips */}
      <path
        d="M 28 61 C 29.5 60 31.5 60.5 33 62"
        stroke={iconColor}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M 22 67 C 21 68.5 21.5 70.5 23 72"
        stroke={iconColor}
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {/* Top Right Screwdriver Handle: Sticking out of top-right edge */}
      <path
        d="M 82 35 C 80 34 81 31 84 28 C 87 25 90 26 91 28 C 93 30 91 33 88 36 C 85 39 84 36 82 35 Z"
        fill={iconColor}
      />
      <circle cx="86" cy="31" r="2" fill="#ffffff" />

      {/* Bottom Right Screwdriver Handle: Sticking out of bottom-right edge */}
      <path
        d="M 82 69 C 80 70 81 73 84 76 C 87 79 90 78 91 76 C 93 74 91 71 88 68 C 85 65 84 68 82 69 Z"
        fill={iconColor}
      />
      <circle cx="86" cy="73" r="2" fill="#ffffff" />

      {/* Tiny clean circular glow in the center convergence */}
      <circle cx="61" cy="53" r="1.5" fill="#ffffff" />
    </svg>
  );

  // The custom styled "C" with wrench jaws on both ends + "ABINE"
  const TypographyLogo = (
    <div className={`flex items-center select-none font-sans ${textColor}`}>
      {/* Styled C Path */}
      <svg
        width={size === 'sm' ? 24 : size === 'md' ? 36 : size === 'lg' ? 54 : size === 'xl' ? 80 : 36}
        height={size === 'sm' ? 24 : size === 'md' ? 36 : size === 'lg' ? 54 : size === 'xl' ? 80 : 36}
        viewBox="0 0 50 50"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="mr-1 rtl:ml-1"
      >
        {/* The main C shape as a circle with a bite taken out on the right */}
        <path
          d="M 36 12 C 30 6 18 6 12 12 C 5 19 5 31 12 38 C 18 44 30 44 36 38"
          stroke="currentColor"
          strokeWidth="6.5"
          strokeLinecap="round"
        />

        {/* Top Wrench Head Detail on C */}
        <circle cx="36" cy="12" r="5" fill="#0082e6" />
        <circle cx="36" cy="12" r="2" fill="#ffffff" />
        <path d="M 36 12 L 41 7" stroke="#ffffff" strokeWidth="1.5" />

        {/* Bottom Wrench Head Detail on C */}
        <circle cx="36" cy="38" r="5" fill="#0082e6" />
        <circle cx="36" cy="38" r="2" fill="#ffffff" />
        <path d="M 36 38 L 41 43" stroke="#ffffff" strokeWidth="1.5" />
      </svg>

      {/* The rest of the text "ABINE" in bold */}
      <span className={`font-black tracking-tight ${dims.text} leading-none`}>
        ABINE
      </span>
    </div>
  );

  if (variant === 'icon-only') {
    return <div className={`inline-flex items-center justify-center ${className}`}>{LogoIcon}</div>;
  }

  if (variant === 'horizontal') {
    return (
      <div className={`inline-flex items-center ${dims.spacing} ${className}`}>
        {LogoIcon}
        {TypographyLogo}
      </div>
    );
  }

  // Default: vertical layout (Icon on top, Typography underneath)
  return (
    <div className={`flex flex-col items-center text-center ${dims.spacing} ${className}`}>
      {LogoIcon}
      {TypographyLogo}
    </div>
  );
}
