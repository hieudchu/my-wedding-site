import { useEffect, useRef, useState } from 'react';
import IntroGate from './IntroGate';
import { cardRect, fit32 } from './geometry';
import { qrPlan, releaseIntroAssets } from './preload';
import { createMusic, SFX_URL } from './music';

const FADE_MS = 700; // = .qr-gate transition
// Đoạn kết ngắn (chủ thiệp chọn đoạn A, 12/2026): bắt đầu bằng đúng ảnh trong phong bì, vệt sáng hoà sang cảnh hai người
// ôm nhau nhìn biển (~2 s) — qr_end.py. Khổ ngang dùng bản máy tính (cắt 3:2 giữa khung như ảnh trong phong bì).
const END_V = '?v=20261203q';
// Phần ảnh JOIN nằm trong thẻ của clip phong bì: dọc 9:16 vào thẻ 686×1032 → giữ (9/16)/(686/1032) chiều cao; ngang 16:9
// vào thẻ 1032×686 → giữ (1032/686)/(16/9) chiều ngang. Hai số bằng nhau (≈ 0,846).
const END_KEEP = (1032 / 686) / (16 / 9);
const END_SRC = { portrait: `/assets/intro/portrait/qr-end.mp4${END_V}`, wide: `/assets/intro/desktop/qr-end-w.mp4${END_V}` };

/**
 * Phong bì cho khách quét QR (…/#rsvp, 12/2026, chủ thiệp chọn 1 + 3 + 4 của docs/qr-rsvp).
 *
 * Trang đã cuộn sẵn tới phần Xác nhận bên dưới (useHashLanding giữ chỗ suốt lúc phong bì còn). Phong bì đặt GIỮA màn
 * (cùng cỡ thẻ hero, IntroGate tự đặt clip theo khung đó), chạm là vạt mở ra ảnh cưới (clip lần đầu) rồi cả lớp phủ
 * tan thẳng vào phần Xác nhận — không chiếu video, không về hero. Tắt "Video mở đầu" trong admin thì cũng không có
 * phong bì này. html[data-qr-gate] có mặt suốt lúc lớp phủ còn.
 */
export default function QrGate({ enabled }) {
  const [p] = useState(qrPlan);
  const [phase, setPhase] = useState(() => (p ? 'gate' : 'none')); // gate → fade → none
  const [rect, setRect] = useState(null);
  const sfx = useRef(null);
  const endRef = useRef(null);
  const [endOn, setEndOn] = useState(false);
  const wide = !!p && p.kind !== 'portrait';
  const overlayRef = useRef(null);

  const MUSIC_AFTER_MS = 1500; // nhạc nền vào nhẹ (to dần) sau khi phong bì tan — khách đã thấy form
  const finish = () => {
    delete document.documentElement.dataset.qrGate;
    releaseIntroAssets();
    window.dispatchEvent(new Event('hm-qr-done'));
    setTimeout(() => window.dispatchEvent(new CustomEvent('hm-intro-end', { detail: { soft: true } })), MUSIC_AFTER_MS);
  };

  useEffect(() => {
    if (!p) return undefined;
    document.documentElement.dataset.qrGate = '';
    // Phong bì giữa màn, cùng cỡ thẻ hero (thẻ hero lúc này nằm khuất phía trên: chỉ lấy bề ngang / cao / lề trái)
    const measure = () => {
      const r = cardRect();
      if (!r) return;
      const y = Math.max(78, (window.innerHeight - r.h) / 2);
      const c = { ...r, y };
      setRect((old) => (old && Math.abs(old.x - c.x) < 0.5 && Math.abs(old.y - c.y) < 0.5 && Math.abs(old.w - c.w) < 0.5 && Math.abs(old.h - c.h) < 0.5 ? old : c));
    };
    measure();
    const t = setInterval(measure, 150);
    window.addEventListener('resize', measure);
    // Lớp phủ chặn cuộn trang bên dưới (con lăn chuột; chạm đã có touch-action: none)
    const el = overlayRef.current;
    const stopWheel = (e) => e.preventDefault();
    el?.addEventListener('wheel', stopWheel, { passive: false });
    return () => { clearInterval(t); window.removeEventListener('resize', measure); el?.removeEventListener('wheel', stopWheel); };
  }, []);

  // Admin tắt "Video mở đầu" → không phong bì
  useEffect(() => {
    if (p && enabled === false && phase === 'gate') { setPhase('none'); finish(); }
  }, [enabled]);

  if (!p || phase === 'none') return null;

  const onOpen = () => {
    try {
      if (!sfx.current) sfx.current = createMusic(null, SFX_URL);
      sfx.current.sfx();
    } catch { /* không có tiếng giấy cũng được */ }
  };
  const leaveNow = () => {
    setPhase('fade');
    setTimeout(() => { setPhase('none'); finish(); }, FADE_MS + 50);
  };
  // Vạt nằm yên: phát đoạn kết ngay trong khung thiệp (vạt còn tan dần phía trên), hết đoạn thì tan vào phần Xác nhận.
  // Đoạn kết chưa tải kịp / không phát được → tan luôn như trước.
  const onCut = () => {
    if (phase !== 'gate' || endOn) return;
    const v = endRef.current;
    if (!v || v.readyState < 2) { leaveNow(); return; }
    setEndOn(true);
    v.onended = leaveNow;
    v.play().catch(leaveNow);
    setTimeout(() => { if (!v.ended) leaveNow(); }, 4000); // dự phòng: video đứng hình
  };
  const onGateDone = () => { if (!endOn && phase === 'gate') leaveNow(); };

  return (
    <div ref={overlayRef} className={`qr-gate ${phase === 'fade' ? 'out' : ''}`}>
      {rect && enabled !== false && (() => {
        const r = wide ? fit32(rect) : rect;
        return (
          <>
            {/* Ảnh trong lòng phong bì = ảnh JOIN cắt vừa thẻ của clip (686×1032, ngang 1032×686) rồi GIÃN theo thẻ trên
                màn (IntroGate clipBox co giãn hai chiều riêng). Video đặt y như vậy: cắt đúng phần đó, giãn (fill) vào
                khung → khung đầu trùng khít ảnh trong phong bì ở mọi tỉ lệ thẻ. */}
            <div className={`qr-end ${endOn ? 'on' : ''}`} style={{ left: r.x, top: r.y, width: r.w, height: r.h }}>
              <video
                ref={endRef}
                style={wide
                  ? { width: r.w / END_KEEP, height: r.h, left: -(r.w / END_KEEP - r.w) / 2, top: 0 }
                  : { width: r.w, height: r.h / END_KEEP, left: 0, top: -(r.h / END_KEEP - r.h) / 2 }}
                src={wide ? END_SRC.wide : END_SRC.portrait}
                muted
                playsInline
                preload="auto"
                disablePictureInPicture
              />
            </div>
            <IntroGate rect={r} reveal={false} wide={wide} qr onOpen={onOpen} onCut={onCut} onDone={onGateDone} />
          </>
        );
      })()}
    </div>
  );
}
