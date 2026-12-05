// رمز QR على العقد يفتح صفحة التحقق /verify/:number?s=<أول 12 حرفاً من البصمة>
import { useMemo } from 'react';
import qrcode from 'qrcode-generator';
import { usePrefs } from '@/providers/prefs';
import type { Contract } from './types';

export function VerifyQr({ contract }: { contract: Contract }) {
  const { t } = usePrefs();
  const url = `${window.location.origin}/verify/${contract.number}?s=${contract.sealHash.slice(0, 12)}`;
  const { path, size } = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(url);
    q.make();
    const n = q.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
    return { path: d, size: n + 8 }; // هامش أبيض 4 خانات يحتاجه الماسح
  }, [url]);

  return (
    <a href={url} target="_blank" rel="noreferrer" className="flex flex-col items-center gap-1.5 text-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="size-36 rounded-lg border border-black/15 bg-white" shapeRendering="crispEdges" role="img" aria-label={t('رمز التحقق من العقد', 'Contract verification code')}>
        <path d={path} fill="#0d2440" />
      </svg>
      <span className="text-xs font-semibold text-deep">{t('امسح الرمز للتحقق من العقد', 'Scan to verify this contract')}</span>
    </a>
  );
}
