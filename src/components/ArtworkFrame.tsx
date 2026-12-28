import { useState } from 'react';
import { ARTWORK_MAP } from '../lib/artwork';
import type { ArtworkKey } from '../types';

interface ArtworkFrameProps {
  artworkKey: ArtworkKey;
  srcOverride?: string | null;
  title: string;
  subtitle?: string;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  hideFallbackText?: boolean;
}

export function ArtworkFrame({
  artworkKey,
  srcOverride,
  title,
  subtitle,
  className = '',
  imgClassName = '',
  priority = false,
  hideFallbackText = false,
}: ArtworkFrameProps) {
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const asset = ARTWORK_MAP[artworkKey] ?? ARTWORK_MAP.poster;
  const preferredUrl = srcOverride && !failedUrls.includes(srcOverride) ? srcOverride : null;
  const activeUrl = preferredUrl ?? (asset.url && !failedUrls.includes(asset.url) ? asset.url : null);
  const showFallback = !activeUrl;

  if (showFallback) {
    return (
      <div
        role="img"
        aria-label={`${title} — ${asset.label}`}
        className={`relative overflow-hidden bg-gradient-to-br from-[#1F1A15] via-[#141210] to-[#0B0A09] flex flex-col justify-end p-6 border border-[#FAF5EE]/10 ${className}`}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(circle at 80% 20%, rgba(233,185,92,0.34), transparent 55%), linear-gradient(135deg, transparent 48%, rgba(250,245,238,0.05) 49%, transparent 50%)',
          }}
        />
        {!hideFallbackText && (
          <div className="relative z-10">
            <p className="font-mono text-xs text-[#E9B95C] tracking-[0.18em] mb-2">
              Jashnika Edition
            </p>
            <p className="font-display text-2xl md:text-3xl text-[#FAF5EE] leading-tight">
              {title}
            </p>
            {subtitle && (
              <p className="text-xs text-[#B8ADA0] mt-2 line-clamp-2">{subtitle}</p>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#141210] ${className}`}>
      <img
        src={activeUrl}
        alt={`${title} — ${preferredUrl ? 'Event photo' : asset.label}`}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : 'auto'}
        onError={() => setFailedUrls((prev) => (prev.includes(activeUrl) ? prev : [...prev, activeUrl]))}
        className={`w-full h-full object-cover transition-transform duration-500 ease-out ${imgClassName}`}
      />
    </div>
  );
}
