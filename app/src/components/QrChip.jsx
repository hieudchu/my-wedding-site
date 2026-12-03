import { useEffect, useState } from 'react';
import { cameFromQr } from './intro/preload';

/**
 * Nút nổi cho khách quét QR (12/2026, docs/qr-rsvp ý 4): đang ở phần Xác nhận → "Xem thiệp cưới" đưa lên đầu thiệp;
 * đã lên phía trên → "Quay lại xác nhận" đưa về đúng chỗ đang điền (form không bị dựng lại nên phần đã điền vẫn còn).
 * Chỉ hiện sau khi phong bì QR đã tan.
 */
export default function QrChip() {
  const [qr] = useState(cameFromQr);
  const [shown, setShown] = useState(false);
  const [above, setAbove] = useState(false); // đang ở phía trên phần Xác nhận
  const [note, setNote] = useState(false);

  useEffect(() => {
    if (!qr) return undefined;
    const show = () => setShown(true);
    if (document.documentElement.dataset.qrGate === undefined) setTimeout(show, 400);
    window.addEventListener('hm-qr-done', show);
    let raf = 0;
    const check = () => {
      raf = 0;
      const el = document.getElementById('rsvp');
      if (!el) return;
      const r = el.getBoundingClientRect();
      setAbove(r.top > window.innerHeight * 0.55);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(check); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    check();
    return () => {
      window.removeEventListener('hm-qr-done', show);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  if (!qr) return null;

  const go = () => {
    const nav = document.querySelector('.nav')?.offsetHeight || 70;
    if (above) {
      const el = document.getElementById('rsvp');
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - nav, behavior: 'smooth' });
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setNote(true);
    setTimeout(() => setNote(false), 2200);
  };

  return (
    <>
      <button
        type="button"
        className={`qr-chip ${shown ? 'on' : ''}`}
        onClick={go}
        aria-label={above ? 'Quay lại phần xác nhận tham dự' : 'Xem thiệp cưới từ đầu'}
      >
        {above ? <><span aria-hidden="true">↓</span> Quay lại xác nhận</> : <><span aria-hidden="true">✦</span> Xem thiệp cưới</>}
      </button>
      <div className={`qr-note ${note ? 'on' : ''}`} role="status">Phần Quý khách đang điền vẫn được giữ nguyên</div>
    </>
  );
}
