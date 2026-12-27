import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface PassQrCodeProps {
  value: string;
  size?: number;
}

export function PassQrCode({ value, size = 148 }: PassQrCodeProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      margin: 1,
      width: size * 2,
      color: {
        dark: '#0B0A09',
        light: '#FAF5EE',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        className="rounded-xl bg-[#FAF5EE] flex items-center justify-center text-[#0B0A09] font-mono text-xs p-2 text-center"
        style={{ width: size, height: size }}
        aria-label={`Pass code ${value}`}
      >
        {value}
      </div>
    );
  }

  return (
    <div
      className="rounded-xl bg-[#FAF5EE] p-2 inline-flex items-center justify-center shrink-0"
      style={{ width: size + 16, height: size + 16 }}
    >
      <img
        src={dataUrl}
        width={size}
        height={size}
        alt={`Scannable entry QR code for booking ${value}`}
        className="block w-full h-full"
      />
    </div>
  );
}
