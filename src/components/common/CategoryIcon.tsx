'use client';

import React from 'react';
import Image from 'next/image';

interface CategoryIconProps {
  icon?: string | null;
  name?: string;
  color?: string | null;
  className?: string;
  size?: number;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  icon,
  name = 'Kategori',
  color,
  className = 'w-6 h-6 object-contain',
  size = 24,
}) => {
  const displayIcon = icon || '📦';

  const isImagePath =
    displayIcon.startsWith('/') ||
    displayIcon.startsWith('http') ||
    displayIcon.endsWith('.png') ||
    displayIcon.endsWith('.svg') ||
    displayIcon.includes('.png');

  if (isImagePath) {
    return (
      <Image
        src={displayIcon}
        alt={name}
        width={size}
        height={size}
        className={className}
        unoptimized
      />
    );
  }

  return (
    <span
      className="rounded-full flex items-center justify-center shrink-0 leading-none select-none shadow-2xs"
      style={{
        width: size,
        height: size,
        backgroundColor: color || '#EDE9FE',
        fontSize: Math.max(11, Math.round(size * 0.52)),
      }}
      aria-label={name}
    >
      {displayIcon}
    </span>
  );
};
