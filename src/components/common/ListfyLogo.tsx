import React from 'react';

interface ListfyLogoProps {
    size?: number;
    className?: string;
}

/**
 * Modern redesigned Listfy Marketplace brand mark:
 * Geometric shopping bag + precision listing bars + spark accent.
 */
export const ListfyLogo: React.FC<ListfyLogoProps> = ({ size = 44, className = '' }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-label="Listfy Logo"
    >
        <defs>
            <linearGradient id="listfyBg" x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="100%" stopColor="#FFF4EB" />
            </linearGradient>
            <linearGradient id="listfyAccent" x1="14" y1="14" x2="52" y2="54" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FF6B00" />
                <stop offset="55%" stopColor="#FF3D00" />
                <stop offset="100%" stopColor="#E11D48" />
            </linearGradient>
            <linearGradient id="listfyGold" x1="38" y1="10" x2="56" y2="28" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FBBF24" />
                <stop offset="100%" stopColor="#F97316" />
            </linearGradient>
        </defs>

        {/* Rounded square badge */}
        <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#listfyBg)" stroke="#FFD8BF" strokeWidth="2" />

        {/* Stylized 'L' shopping bag body */}
        <path
            d="M17 18C17 15.7909 18.7909 14 21 14H25C27.2091 14 29 15.7909 29 18V39H44C46.2091 39 48 40.7909 48 43V45C48 47.2091 46.2091 49 44 49H21C18.7909 49 17 47.2091 17 45V18Z"
            fill="url(#listfyAccent)"
        />

        {/* Dynamic listing lines inside upper-right */}
        <rect x="34" y="21" width="14" height="4.5" rx="2.25" fill="#FF6B00" opacity="0.9" />
        <rect x="34" y="29" width="10" height="4.5" rx="2.25" fill="#FF3D00" opacity="0.65" />

        {/* 4-point discovery spark */}
        <path
            d="M49 11L50.4 14.6L54 16L50.4 17.4L49 21L47.6 17.4L44 16L47.6 14.6L49 11Z"
            fill="url(#listfyGold)"
        />
    </svg>
);
