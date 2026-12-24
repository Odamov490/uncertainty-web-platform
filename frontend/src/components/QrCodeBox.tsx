import { useEffect, useState } from "react";
import QRCode from "qrcode";

interface Props {
  token: string | null | undefined;
  size?: number;
  label?: string;
}

export function QrCodeBox({ token, size = 88, label }: Props) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    if (!token) {
      setDataUrl("");
      return;
    }
    const url = `${window.location.origin}/verify/${encodeURIComponent(token)}`;
    QRCode.toDataURL(url, { width: size, margin: 1 })
      .then(setDataUrl)
      .catch(() => setDataUrl(""));
  }, [token, size]);

  if (!token || !dataUrl) return null;

  return (
    <div className="inline-flex flex-col items-center gap-1">
      <img
        src={dataUrl}
        alt="QR tekshirish"
        width={size}
        height={size}
        className="border border-slate-300 rounded p-0.5 bg-white"
      />
      <span className="text-[9px] font-mono text-slate-500">
        {label || "QR orqali tekshirish"}
      </span>
    </div>
  );
}
