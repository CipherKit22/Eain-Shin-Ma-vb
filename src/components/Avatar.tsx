import React from 'react';
import { IMAGES } from '../data/initialData';
import type { AvatarKey } from '../types';

interface AvatarProps {
  avatarKey: AvatarKey;
  alt: string;
  className?: string;
}

export const Avatar: React.FC<AvatarProps> = ({ avatarKey, alt, className = 'w-10 h-10' }) => {
  const [imgFailed, setImgFailed] = React.useState(false);

  if (avatarKey === 'anon') {
    return (
      <div
        aria-label={alt}
        className={`${className} rounded-full bg-info-container text-on-info-container flex items-center justify-center shrink-0 border border-light-outline-variant`}
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          visibility_off
        </span>
      </div>
    );
  }

  if (avatarKey === 'maungmaung') {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${className} rounded-full bg-info-container text-on-info-container flex items-center justify-center shrink-0 border border-light-outline-variant overflow-hidden`}
      >
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <rect width="64" height="64" fill="#E8F0F8" />
          <circle cx="32" cy="25" r="12" fill="#D4A37A" />
          <path
            d="M20 22c0-7.5 5.4-13 12-13s12 5.5 12 13c-2-3-5.2-4.5-12-4.5S22 19 20 22z"
            fill="#2B2420"
          />
          <circle cx="27.5" cy="25.5" r="1.4" fill="#2B2420" />
          <circle cx="36.5" cy="25.5" r="1.4" fill="#2B2420" />
          <path
            d="M28 30.5c1.3 1.5 6.7 1.5 8 0"
            stroke="#51443C"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M13 60c2-11 9.5-17 19-17s17 6 19 17H13z" fill="#6486A8" />
        </svg>
      </div>
    );
  }

  const srcMap: Record<Exclude<AvatarKey, 'anon' | 'maungmaung'>, string> = {
    thiri: IMAGES.avatarThiri,
    maymay: IMAGES.avatarMaymay,
    hinn: IMAGES.avatarMaymay,
    koaung: IMAGES.avatarKoAung,
  };

  const initialsMap: Record<Exclude<AvatarKey, 'anon' | 'maungmaung'>, string> = {
    thiri: 'သီ',
    maymay: 'မေ',
    hinn: 'နှ',
    koaung: 'အ',
  };

  if (imgFailed) {
    return (
      <div
        aria-label={alt}
        className={`${className} rounded-full bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0 border border-light-outline-variant font-label text-label-md`}
      >
        {initialsMap[avatarKey]}
      </div>
    );
  }

  return (
    <img
      src={srcMap[avatarKey]}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${className} rounded-full object-cover border border-light-outline-variant shrink-0`}
    />
  );
};

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackIcon?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = '',
  fallbackIcon = 'image',
}) => {
  const [failed, setFailed] = React.useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${className} bg-gradient-to-br from-light-primary-container via-light-surface-container to-light-secondary-container flex flex-col items-center justify-center gap-gutter-sm p-gutter-lg text-light-on-surface-variant`}
      >
        <span className="material-symbols-outlined text-headline-lg text-light-primary" aria-hidden="true">
          {fallbackIcon}
        </span>
        <span className="text-label-md text-center">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
