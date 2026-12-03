import { useEffect, useState } from 'react';
import { cameFromQr } from './intro/preload';
import { forceFullIntro } from './intro/plan';
import { loadLocal, loadCookie } from '../lib/editToken';

/**
 * Nút nổi "✦ Xem thiệp cưới" cho khách quét QR (12/2026, chủ thiệp: khách là trải nghiệm "1-time").
 * Chỉ hiện khi khách đã gửi xong (xác nhận tham dự hoặc lời chúc — lần này, hoặc từ trước trên máy này), và chỉ sau khi
 * intro / lượt tự lướt đã xong. Bấm: mở TAB MỚI ở trang gốc "/" (không #rsvp), xem trọn thiệp như khách mới
 * (forceFullIntro); tab này giữ nguyên phần Xác nhận.
 * Thẻ cảm ơn đã có nút "Mở thiệp cưới ▸" cùng việc: nút đó đang nằm trên màn hình thì nút nổi ẩn đi, khỏi hai nút một lúc.
 */
export default function QrChip() {
  const [qr] = useState(cameFromQr);
  const [sent, setSent] = useState(() => Boolean(loadLocal('hm-rsvp') || loadCookie('hm_wish')));
  const [ready, setReady] = useState(false); // intro / lượt lướt đã xong
  const [cardBtn, setCardBtn] = useState(false); // nút "Mở thiệp cưới" trong thẻ cảm ơn đang hiện trên màn hình

  useEffect(() => {
    if (!qr) return undefined;
    const root = document.documentElement;
    const busy = () => root.dataset.intro !== undefined || root.dataset.qrGlide !== undefined;
    let t = 0;
    const check = () => { clearTimeout(t); t = setTimeout(() => { if (!busy()) setReady(true); else check(); }, 400); };
    check();
    const onSent = () => setSent(true);
    window.addEventListener('hm-rsvp-sent', onSent);
    window.addEventListener('hm-qr-arrived', check);
    return () => {
      clearTimeout(t);
      window.removeEventListener('hm-rsvp-sent', onSent);
      window.removeEventListener('hm-qr-arrived', check);
    };
  }, []);

  useEffect(() => {
    if (!qr || !ready || !sent) return undefined;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const r = document.querySelector('.rsvp-open-card')?.getBoundingClientRect();
      setCardBtn(Boolean(r && r.height && r.bottom > 0 && r.top < window.innerHeight));
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    const poll = setInterval(queue, 500); // thẻ cảm ơn hiện ra / đổi sang khung sửa mà không cuộn
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(poll);
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
    };
  }, [qr, ready, sent]);

  if (!qr) return null;
  const on = ready && sent && !cardBtn;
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
