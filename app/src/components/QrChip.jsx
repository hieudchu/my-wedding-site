import { useEffect, useState } from 'react';
import { cameFromQr } from './intro/preload';
import { forceFullIntro } from './intro/plan';
import { loadLocal, loadCookie } from '../lib/editToken';

/**
 * Nút nổi "✦ Xem thiệp cưới" cho khách quét QR (12/2026, chủ thiệp: khách là trải nghiệm "1-time").
 * Chỉ hiện khi khách đã gửi xong (xác nhận tham dự hoặc lời chúc — lần này, hoặc từ trước trên máy này), và chỉ sau khi
 * phong bì / lượt tự lướt đã xong. Bấm: mở TAB MỚI ở trang gốc "/" (không #rsvp), xem trọn thiệp như khách mới
 * (forceFullIntro); tab này giữ nguyên phần Xác nhận.
 */
export default function QrChip() {
  const [qr] = useState(cameFromQr);
  const [sent, setSent] = useState(() => Boolean(loadLocal('hm-rsvp') || loadCookie('hm_wish')));
  const [ready, setReady] = useState(false); // phong bì / intro / lượt lướt đã xong

  useEffect(() => {
    if (!qr) return undefined;
    const root = document.documentElement;
    const busy = () => root.dataset.qrGate !== undefined || root.dataset.intro !== undefined || root.dataset.qrGlide !== undefined;
    let t = 0;
    const check = () => { clearTimeout(t); t = setTimeout(() => { if (!busy()) setReady(true); else check(); }, 400); };
    check();
    const onSent = () => setSent(true);
    window.addEventListener('hm-rsvp-sent', onSent);
    window.addEventListener('hm-qr-done', check);
    window.addEventListener('hm-qr-arrived', check);
    return () => {
      clearTimeout(t);
      window.removeEventListener('hm-rsvp-sent', onSent);
      window.removeEventListener('hm-qr-done', check);
      window.removeEventListener('hm-qr-arrived', check);
    };
  }, []);

  if (!qr) return null;
  const on = ready && sent;
  return (
    <a
      className={`qr-chip ${on ? 'on' : ''}`}
      href="/"
      target="_blank"
      rel="noopener"
      onClick={forceFullIntro}
      aria-hidden={on ? undefined : 'true'}
      tabIndex={on ? undefined : -1}
      aria-label="Xem thiệp cưới đầy đủ (mở tab mới)"
    >
      <span aria-hidden="true">✦</span> Xem thiệp cưới
    </a>
  );
}
