import React, { useEffect, useState } from 'react';

export function MultiShopLogo({
  size = 'md',
  logoUrl,
  storeName = 'MultiShop',
}: {
  size?: 'sm' | 'md' | 'lg';
  logoUrl?: string;
  storeName?: string;
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [logoUrl]);

  const iconDim = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const imgHeight = size === 'sm' ? 'h-7' : size === 'lg' ? 'h-10' : 'h-8 sm:h-9';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  if (logoUrl && !imgError) {
    return (
      <span className="inline-flex items-center gap-2 select-none whitespace-nowrap shrink-0">
        <img
          src={logoUrl}
          alt={storeName || 'MultiShop'}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className={`${imgHeight} w-auto max-w-[160px] object-contain`}
        />
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        viewBox="0 0 40 36"
        className={`${iconDim} shrink-0`}
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M2 10H9M1 16H7M3 22H8"
          stroke="#F59E0B"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M9 5H13.2L16.5 22.5H32.5L36 10.5H14.5"
          stroke="#0F62FE"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M17.5 14.5H32M18.5 18.5H30.5"
          stroke="#0F62FE"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="18.5" cy="29.5" r="2.8" fill="#0F172A" />
        <circle cx="30" cy="29.5" r="2.8" fill="#0F172A" />
      </svg>
      <span className={`font-display font-extrabold tracking-tight ${textSize}`}>
        {storeName && storeName !== 'MultiShop' ? (
          <span className="text-slate-900">{storeName}</span>
        ) : (
          <>
            <span className="text-slate-900">Multi</span>
            <span className="text-[#0F62FE]">Shop</span>
          </>
        )}
      </span>
    </span>
  );
}
