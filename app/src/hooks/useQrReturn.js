import { useEffect } from 'react';
import { plan, endQrReturn } from '../components/intro/plan';
import { mqMatches } from './useViewport';

// Chữ thẻ hero trồi lên sau khi lớp phủ intro rời đi: bản nhanh (html[data-hero-quick], globals.css) xong ở
// 0,46 + 1,1 s; bản thường (admin tắt intro) chậm hơn. Lướt ngay sau đó, thêm một nhịp ngắn.
const AFTER_TEXT_MS = 1700;
const AFTER_TEXT_SLOW_MS = 2600;
const GLIDE_MS = 1200; // chủ thiệp: "kéo bằng 60fps và thật nhanh"

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2); // vào êm, ra êm

/**
 * Khách quét QR lần thứ hai trở đi (plan().qrReturn, 12/2026): intro như tải lại trang gốc — phong bì, thẻ đỏ, hero,
 * chữ hero — rồi tự lướt thẳng xuống phần Xác nhận. Lướt bằng requestAnimationFrame (mỗi khung một lần scrollTo,
 * 60 fps), khách chạm / cuộn / bấm phím trong lúc lướt đều bị giữ lại. Tới nơi: #rsvp trở lại URL, báo 'hm-qr-arrived'.
 */
export function useQrReturn() {
  useEffect(() => {
    const p = plan();
    if (!p?.qrReturn) return undefined;
    const root = document.documentElement;
    let timer = 0;
    let raf = 0;
    let started = false;
    let alive = true;

    const block = (e) => { if (e.cancelable) e.preventDefault(); };
    const BLOCK = ['wheel', 'touchmove', 'keydown'];
    const unblock = () => BLOCK.forEach((ev) => window.removeEventListener(ev, block, { capture: true }));

    const targetY = () => {
      const el = document.getElementById('rsvp');
      if (!el) return null;
      const nav = document.querySelector('.nav')?.offsetHeight || 70;
      return Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - nav));
    };
    const arrive = () => {
      unblock();
      delete root.dataset.qrGlide;
      endQrReturn();
      window.dispatchEvent(new Event('hm-qr-arrived'));
    };

    const glide = () => {
      if (!alive) return;
      const y0 = window.scrollY;
      if (targetY() == null) { arrive(); return; }
      if (mqMatches('(prefers-reduced-motion: reduce)')) {
        window.scrollTo({ top: targetY(), behavior: 'instant' });
        arrive();
        return;
      }
      root.dataset.qrGlide = '';
      // nav không trốn (usePhoneScrollFx), gợi ý cuộn không tính là khách tự cuộn (ScrollHint)
      root.setAttribute('data-nav-pin', String(Date.now() + GLIDE_MS + 600));
      BLOCK.forEach((ev) => window.addEventListener(ev, block, { capture: true, passive: false }));
      const t0 = performance.now();
      let y1 = targetY();
      let frame = 0;
      const step = (now) => {
        if (!alive) return;
        const t = Math.min(1, (now - t0) / GLIDE_MS);
        if (++frame % 10 === 1) y1 = targetY() ?? y1; // đo lại vài khung một lần: ảnh phía trên tải xong làm trang dài ra
        window.scrollTo({ top: Math.round(y0 + (y1 - y0) * ease(t)), behavior: 'instant' });
        if (t < 1) { raf = requestAnimationFrame(step); return; }
        // giữ đúng chỗ thêm vài khung (ảnh vừa giải mã đẩy trang) rồi trả quyền cuộn cho khách
        let n = 0;
        const settle = () => {
          if (!alive) return;
          const y = targetY();
          if (y != null && Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: 'instant' });
          if (++n < 20) { raf = requestAnimationFrame(settle); return; }
          arrive();
        };
        raf = requestAnimationFrame(settle);
      };
      raf = requestAnimationFrame(step);
    };

    const go = () => {
      if (started) return;
      started = true;
      timer = setTimeout(glide, root.dataset.heroQuick !== undefined ? AFTER_TEXT_MS : AFTER_TEXT_SLOW_MS);
    };
    window.addEventListener('hm-intro-leave', go);
    return () => {
      alive = false;
      window.removeEventListener('hm-intro-leave', go);
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      unblock();
    };
  }, []);
}
