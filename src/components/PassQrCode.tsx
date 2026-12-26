import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface PassQrCodeProps {
  value: string;
  size?: number;
}

export function PassQrCode({ value, size = 148 }: PassQrCodeProps) {
  const [svgMarkup, setSvgMarkup] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toString(value, {
      type: 'svg',
      margin: 1,
      width: size,
      color: {
        dark: '#0B0B0D',
        light: '#F4EFE6',
      },
    })
      .then((svg) => {
        if (active) setSvgMarkup(svg);
      })
      .catch(() => {
        if (active) setSvgMarkup('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!svgMarkup) {
    return (
      <div
        className="bg-[#F4EFE6] flex items-center justify-center text-[#0B0B0D] font-mono text-xs p-2 text-center"
        style={{ width: size, height: size }}
        aria-label={`Pass code ${value}`}
      >
        {value}
      </div>
    );
  }

  // Generated strictly from local qrcode library encoding booking reference
  return (
    <div
      className="bg-[#F4EFE6] p-2 inline-flex items-center justify-center shrink-0"
      style={{ width: size + 16, height: size + 16 }}
      role="img"
      aria-label={`Scannable entry QR code for booking ${value}`}
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
}
