import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { useCountdown } from '../hooks/useCountdown';
import MediaImage from './MediaImage';
import { useViewport, mqMatches } from '../hooks/useViewport';

// Nét bút uốn lượn cho DESKTOP — chạy dọc hành lang giữa hai cột, tự vẽ khi cuộn.
// Điện thoại ẩn nó đi và dùng <TimelineWave> (SỬA 18).
const SILK_PATH =
  'M50 0 C57 70 60 130 50 200 C40 270 40 322 52 392 C62 452 60 502 46 546 ' +
  'C38 573 36 601 46 605 C55 609 54 577 45 579 C36 581 40 642 50 700 ' +
  'C60 760 62 812 50 872 C42 922 46 962 50 1000';

// Lịch trình thật nằm trong bảng `timeline_events`. Đây chỉ là bản dự phòng khi
// chưa lấy được dữ liệu — phải khớp với DB (17:30 · 18:00 · 19:00 · 19:30).
const FALLBACK_ITEMS = [
  { time: '17:30', label_vi: 'Chụp ảnh gia đình', label_en: 'Family photo session', image_path: '' },
  { time: '18:00', label_vi: 'Đón khách', label_en: 'Guest welcome', image_path: '' },
  { time: '19:00', label_vi: 'Bắt đầu buổi lễ', label_en: 'Ceremony begins', image_path: '' },
  { time: '19:30', label_vi: 'Khai tiệc', label_en: 'Reception', image_path: '' },
];

/* Nét SVG tạm, dùng khi chưa có minh hoạ thật cho mốc đó */
const TL_ICON_PATHS = [
  // Chụp ảnh
  ['M4 8.5h3.2l1.6-2.5h6.4l1.6 2.5H20a1 1 0 011 1V18a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5a1 1 0 011-1z', 'M12 16.6a3.4 3.4 0 100-6.8 3.4 3.4 0 000 6.8z', 'M17.6 11h.01'],
  // Đón khách — hai ly
  ['M3.5 4h6c0 3.2-1.3 5.2-3 5.2S3.5 7.2 3.5 4z', 'M6.5 9.2V18M4.4 18h4.2', 'M14.5 4h6c0 3.2-1.3 5.2-3 5.2s-3-2-3-5.2z', 'M17.5 9.2V18M15.4 18h4.2', 'M12 2.2v2M10.6 3.2h2.8'],
  // Bắt đầu lễ — nhẫn
  ['M9.2 20.5a5 5 0 100-10 5 5 0 000 10z', 'M14.8 20.5a5 5 0 100-10 5 5 0 000 10z', 'M9.2 10.5L7.4 8.2l1-1.8h1.6l1 1.8z'],
  // Khai tiệc — đĩa, dao, dĩa
  ['M12 18.4a6.4 6.4 0 100-12.8 6.4 6.4 0 000 12.8z', 'M12 15.6a3.6 3.6 0 100-7.2 3.6 3.6 0 000 7.2z', 'M2.6 4v3.4a1.2 1.2 0 002.4 0V4M3.8 4v16', 'M21.4 4c-1.3 1-1.7 4-1.7 7.2h1.7V20'],
];

// Minh hoạ thật (PNG đã tô #4A000B, nền trong) — ưu tiên hơn nét SVG tạm
const TL_ICON_IMAGES = {
  0: '/assets/icons/timeline-camera-flowers-v2.png',
  1: '/assets/icons/timeline-glasses.png',
  2: '/assets/icons/timeline-rings.png',
  3: '/assets/icons/timeline-dinner.png?v=2',
};

function TlIcon({ i }) {
  const k = i % TL_ICON_PATHS.length;
  const src = TL_ICON_IMAGES[k];
  if (src) return <img className={`tlw-icon tlw-icon-img tlw-icon-${k}`} src={src} alt="" aria-hidden="true" />;
  return (
    <svg className="tlw-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {TL_ICON_PATHS[k].map((d, n) => <path key={n} d={d} />)}
    </svg>
  );
}

/** Đường chỉ: mỗi mốc chiếm 100 đơn vị dọc; chỗ cong ra nằm giữa hàng, đối diện mốc. */
function wavePath(n) {
  const x = (i) => (i % 2 === 0 ? 88 : 12);
  let d = `M 64 0 C 64 25, ${x(0)} 20, ${x(0)} 50`; // đầu chỉ lệch phải để không cắt icon mốc 1
  for (let i = 1; i < n; i += 1) {
    const y0 = (i - 1) * 100 + 50;
    const y1 = i * 100 + 50;
    d += ` C ${x(i - 1)} ${y0 + 50}, ${x(i)} ${y1 - 50}, ${x(i)} ${y1}`;
  }
  const yl = (n - 1) * 100 + 50;
  d += ` C ${x(n - 1)} ${yl + 40}, 40 ${n * 100 - 10}, 50 ${n * 100}`; // đuôi dừng giữa, không cắt chữ mốc cuối
  return d;
}

/**
 * Trục lịch trình cho ĐIỆN THOẠI — một sợi chỉ uốn lượn, mỗi mốc là icon + tên +
 * giờ, so le trái/phải đối diện chỗ chỉ cong ra. CSS ẩn khối này ở desktop.
 *
 * SỬA 18 — thay nét bút lụa, vốn bị nén méo 3,9 lần khi khung thu còn 48px.
 */
function TimelineWave({ items }) {
  const n = items.length;
  if (!n) return null;
  return (
    <div className="tlw" style={{ '--n': n }} data-sp="">
      <svg className="tlw-line" data-dv="" viewBox={`0 0 100 ${n * 100}`} preserveAspectRatio="none" aria-hidden="true">
        <path d={wavePath(n)} fill="none" stroke="currentColor" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
      </svg>
      {items.map((it, i) => (
        <div key={it.id || i} className={`tlw-item ${i % 2 ? 'r' : 'l'}`} style={{ '--i': i }} data-rv>
          <TlIcon i={i} />
          <div className="tlw-label">{it.label_vi}</div>
          {it.label_en && <div className="tlw-en">{it.label_en}</div>}
          <div className="tlw-time">{it.time}</div>
        </div>
      ))}
    </div>
  );
}

/**
 * Lịch trình trong ngày + đồng hồ đếm ngược.
 *
 * Hai cách trình bày cùng tồn tại, CSS chọn một: `.tlw` cho điện thoại,
 * `.tl-track` cho desktop.
 */
/*
 * DeskTimeline — Lịch trình + đếm ngược cho DESKTOP (2026-11).
 * Trục lịch trình = TimelineWave của điện thoại (dọc, sợi chỉ uốn lượn, mốc so le
 * trái/phải); desktop.css phóng cỡ cho màn rộng. Tiêu đề có khoảng đệm trên riêng, không
 * dính thanh nav khi cuộn tới #timeline. Đếm ngược: ảnh trái, thẻ chồng mép phải ảnh.
 */
/*
 * Desktop: sợi chỉ chạy theo tay cuộn như điện thoại (2026-11-30, chủ nhà). "Ngòi bút" ở 70 %
 * chiều cao màn: phần sợi chỉ đã lên quá vạch đó thì hiện, cuộn lên thì rút lại. Tiến độ đuổi
 * theo đích 0,15 mỗi khung hình cho mềm. Trước đó desktop chỉ tự vẽ một lần (1,6 s, [data-dv]).
 */
function useThreadScrub(wrapRef) {
  useEffect(() => {
    const wrap = wrapRef.current;
    const tlw = wrap?.querySelector('.tlw');
    const line = tlw?.querySelector('.tlw-line');
    if (!line || mqMatches('(prefers-reduced-motion: reduce)')) return undefined;
    let cur = 0;
    let raf = 0;
    const tick = () => {
      raf = 0;
      const r = tlw.getBoundingClientRect();
      const goal = Math.max(0, Math.min(1, (window.innerHeight * 0.7 - r.top) / r.height));
      const d = goal - cur;
      cur = Math.abs(d) < 0.0005 ? goal : cur + d * 0.15;
      line.style.clipPath = `inset(0 -10% ${((1 - cur) * 100).toFixed(2)}% -10%)`;
      if (cur !== goal) raf = requestAnimationFrame(tick);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    line.setAttribute('data-scrub', '');
    kick();
    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', kick);
    return () => {
      window.removeEventListener('scroll', kick);
      window.removeEventListener('resize', kick);
      cancelAnimationFrame(raf);
      line.removeAttribute('data-scrub');
      line.style.clipPath = '';
    };
  }, [wrapRef]);
}

function DeskTimeline({ items, cd, siteText = {} }) {
  const heading = siteText.timeline_heading || 'Một ngày trọn vẹn';
  const headingParts = heading.split(/(trọn vẹn)/);
  const units = [[cd.d, 'Ngày'], [cd.h, 'Giờ'], [cd.m, 'Phút'], [cd.s, 'Giây']];
  const wrapRef = useRef(null);
  useThreadScrub(wrapRef);

  return (
    <section className="d-timeline" id="timeline">
      <div className="d-tl-head rv" data-rv>
        <span className="d-eyebrow">{siteText.timeline_eyebrow || 'Lịch trình'}</span>
        <h2 className="d-h2">
          {headingParts.length > 1
            ? headingParts.map((p, i) => (p === 'trọn vẹn' ? <em key={i}>{p}</em> : p))
            : heading}
        </h2>
      </div>

      {/* Trục dọc sợi chỉ (TimelineWave của điện thoại) kẹp giữa hai ảnh — CHỈ DESKTOP.
          Hai ảnh mới: background/timeline-left.jpg, background/timeline-right.jpg (chưa có thì
          MediaImage hiện ô chờ ảnh). Điện thoại không có hai ảnh này. */}
      <div className="d-tl-wrap" ref={wrapRef}>
        <figure className="d-tl-side d-tl-side--l rv" data-rv>
          <MediaImage storagePath="background/timeline-left.jpg" label="Ảnh lịch trình · trái" alt="Hiếu và Minh" />
        </figure>
        <TimelineWave items={items} />
        <figure className="d-tl-side d-tl-side--r rv" data-rv>
          <MediaImage storagePath="background/timeline-right.jpg" label="Ảnh lịch trình · phải" alt="Hiếu và Minh" />
        </figure>
      </div>

      <div className="d-cd">
        <figure className="d-cd-photo rv" data-rv>
          <MediaImage
            storagePath="background/moment-2.jpg"
            label="Hiếu và Minh"
            alt="Hiếu và Minh"
          />
        </figure>
        <div className="d-cd-card rv" data-rv>
          <div className="d-cd-label">{siteText.timeline_countdown_label || 'Cùng đếm ngược đến ngày vui'}</div>
          <div className="d-cd-grid">
            {units.map(([v, u]) => (
              <div key={u} className="d-cd-unit">
                {/* key = giá trị → mỗi lần số đổi, ô lật lại (bảng lật, desktop.css) */}
                <span className="n"><span key={v} className="d-flip">{v}</span></span>
                <span className="u">{u}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Timeline({ config, siteText = {} }) {
  const { isPhone } = useViewport();
  const cd = useCountdown(config.weddingDate, config.weddingTime);
  const [items, setItems] = useState(FALLBACK_ITEMS);

  useEffect(() => {
    supabase
      .from('timeline_events')
      .select('*')
      .order('sort_order')
      .then(({ data }) => {
        if (data && data.length > 0) setItems(data);
      })
      .catch(() => {});
  }, []);

  // Desktop: lịch trình ngang + đếm ngược (DeskTimeline). Điện thoại giữ nguyên markup dưới đây.
  if (!isPhone) return <DeskTimeline items={items} cd={cd} siteText={siteText} />;

  const heading = siteText.timeline_heading || 'Một ngày trọn vẹn';
  const headingParts = heading.split(/(trọn vẹn)/);

  return (
    <section className="timeline" id="timeline">
      <div className="tl-head rv" data-rv>
        <span className="eyebrow">{siteText.timeline_eyebrow || 'Lịch trình'}</span>
        <h2>
          {headingParts.length > 1
            ? headingParts.map((p, i) => (p === 'trọn vẹn' ? <em key={i}>{p}</em> : p))
            : heading}
        </h2>
      </div>

      {/* Điện thoại */}
      <TimelineWave items={items} />

      {/* Desktop */}
      <div className="tl-track">
        <div className="tl-silk" data-rv>
          <svg viewBox="0 0 100 1000" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="silk" x1="0" y1="0" x2="0.3" y2="1">
                <stop offset="0" stopColor="#8E1719" />
                <stop offset="0.55" stopColor="#8A2A20" />
                <stop offset="1" stopColor="#A8803C" />
              </linearGradient>
            </defs>
            <path
              d={SILK_PATH}
              fill="none"
              stroke="url(#silk)"
              strokeWidth="2.2"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              opacity="0.85"
            />
          </svg>
        </div>

        <div className="tl-rows">
          {items.map((it, i) => {
            const alt = i % 2 === 1;

            const text = (
              <div className="tl-text" key="text">
                <div className="tl-time">{it.time}</div>
                <div className="tl-label">{it.label_vi}</div>
                {it.label_en && <div className="tl-en">{it.label_en}</div>}
              </div>
            );

            const image = (
              <div className="tl-img" key="img">
                <MediaImage
                  storagePath={it.image_path}
                  label={`Ảnh ${it.time} · chờ ảnh thật`}
                  alt={it.label_vi}
                />
              </div>
            );

            // Desktop so le bằng thứ tự DOM. Điện thoại dùng `order` trong CSS
            // để chữ luôn đứng trước ảnh, không cần column-reverse.
            return (
              <div key={it.id || i} className={`tl-row ${alt ? 'alt' : ''}`} data-rv>
                {alt ? [image, text] : [text, image]}
              </div>
            );
          })}
        </div>
      </div>

      <div className="countdown rv" data-rv>
        <div className="countdown-photo" data-sp="">
          <MediaImage
            storagePath="background/moment-2.jpg"
            label="Hiếu và Minh"
            alt="Hiếu và Minh"
          />
        </div>
        <div className="countdown-card" data-sp="">
          <div className="lbl">
            {siteText.timeline_countdown_label || 'Cùng đếm ngược đến ngày vui'}
          </div>
          <div className="countdown-grid">
            <div className="cd-unit"><span className="n"><span key={cd.d} className="d-flip">{cd.d}</span></span><span className="u">Ngày</span></div>
            <span className="cd-sep">:</span>
            <div className="cd-unit"><span className="n"><span key={cd.h} className="d-flip">{cd.h}</span></span><span className="u">Giờ</span></div>
            <span className="cd-sep">:</span>
            <div className="cd-unit"><span className="n"><span key={cd.m} className="d-flip">{cd.m}</span></span><span className="u">Phút</span></div>
            <span className="cd-sep">:</span>
            <div className="cd-unit sec"><span className="n"><span key={cd.s} className="d-flip">{cd.s}</span></span><span className="u">Giây</span></div>
          </div>
        </div>
      </div>
    </section>
  );
}
