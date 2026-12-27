import { useState } from 'react';
import { ARTWORK_MAP } from '../lib/artwork';
import type { ArtworkKey } from '../types';

interface ArtworkFrameProps {
  artworkKey: ArtworkKey;
  title: string;
  subtitle?: string;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
}

export function ArtworkFrame({
  artworkKey,
  title,
  subtitle,
  className = '',
  imgClassName = '',
  priority = false,
}: ArtworkFrameProps) {
  const [failed, setFailed] = useState(false);
  const asset = ARTWORK_MAP[artworkKey] ?? ARTWORK_MAP.poster;
  const showFallback = failed || !asset.url;

  if (showFallback) {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br from-[#1A1815] via-[#121216] to-[#0B0B0D] flex flex-col justify-end p-6 border border-[#F4EFE6]/10 ${className}`}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(circle at 80% 20%, rgba(212,175,106,0.35), transparent 55%), linear-gradient(135deg, transparent 48%, rgba(244,239,230,0.06) 49%, transparent 50%)',
          }}
        />
        <div className="relative z-10">
          <p className="font-mono text-xs text-[#D4AF6A] tracking-[0.18em] mb-2">
            Jashnika Edition
          </p>
          <p className="font-display text-2xl md:text-3xl text-[#F4EFE6] leading-tight">
            {title}
          </p>
          {subtitle && (
            <p className="text-xs text-[#A39E93] mt-2 line-clamp-2">{subtitle}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#121216] ${className}`}>
      <img
        src={asset.url!}
        alt={`${title} — ${asset.label}`}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : 'auto'}
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover transition-transform duration-500 ease-out ${imgClassName}`}
      />
    </div>
  );
}
