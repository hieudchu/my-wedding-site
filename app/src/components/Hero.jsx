import { useState, useEffect, useCallback, useRef, startTransition } from 'react';
import { formatDateParts } from '../lib/config';
import { useMediaList } from '../hooks/useMedia';
import { fitProps } from '../lib/fit';
import { useFrameSizes } from '../hooks/useFrameSizes';
import { useViewport, TABLET_MAX, mqMatches } from '../hooks/useViewport';
import { useLightbox } from './Lightbox';
import ScriptName from './ScriptName';
import Tagline from './Tagline';
import HeroFrame from './HeroFrame';
import { useIntroIdle } from './intro/preload';

const pad2 = (n) => String(n).padStart(2, '0');
// photos={false}: chỉ thẻ chữ, không ảnh / bộ đếm / mũi tên (trang /adult, 07/12, chủ thiệp: "không có phần xem ảnh")
const NO_PHOTOS = [];

/**
 * Hai cách trình bày, chọn theo `PHONE_QUERY`:
 *   PhoneHero — điện thoại và tablet: thiên trượt toàn khung, một thẻ một lần,
 *               vuốt bằng cuộn ngang gốc của trình duyệt (scroll-snap).
 *   StageHero — desktop: coverflow 3D như cũ, đã sửa các lỗi dùng chung.
 */
export default function Hero(props) {
  const { isPhone, vw, vh } = useViewport();
  return isPhone ? <PhoneHero {...props} /> : <StageHero {...props} vw={vw} vh={vh} />;
}

/*
 * PhoneHero — SỬA 1, 2, 3, 8, 12, 13.
 * Không còn JS xử lý vuốt: dùng `scroll-snap` + `scroll-snap-stop: always` của
 * trình duyệt, nên không thể nhảy hai ảnh một lần nữa. Khổ thẻ tính bằng CSS
 * (`svh`), không đọc `innerHeight`, nên thanh địa chỉ iOS co giãn không làm thẻ
 * đổi khổ. Chỉ gắn `<img>` cho thẻ đang xem và hai thẻ kề.
 */
function PhoneHero({ config, siteText = {}, visible, extra = null, photos: withPhotos = true }) {
  const parts = formatDateParts(config.weddingDate);
  const { files: allPhotos } = useMediaList('carousel');
  const photos = withPhotos ? allPhotos : NO_PHOTOS;
  const total = 1 + photos.length;
  const openLightbox = useLightbox();

  const trackRef = useRef(null);
  const slideRef = useRef(0);
  const [slide, setSlide] = useState(0);
  slideRef.current = slide;

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return undefined;
    let raf = 0;
    let width = el.clientWidth;

    // "Xấp ảnh" (2026-11-17): thẻ rời tâm nghiêng + lùi + nhạt, thẻ tới nổi lên, đi đúng theo
    // ngón tay. Ghi THẲNG transform/opacity lên thẻ ngay trong sự kiện scroll (không chờ rAF,
    // không qua biến CSS, không qua React) → khớp từng khung với vị trí cuộn của trình duyệt.
    // Đường cong smoothstep: thẻ giữa giữ phẳng lâu hơn, chỉ nghiêng hẳn khi đã ra mép.
    const deck = !mqMatches('(prefers-reduced-motion: reduce)');
    const paint = () => {
      const w = el.clientWidth;
      if (!deck || !w) return;
      const pos = el.scrollLeft / w;
      const i = Math.round(pos);
      const kids = el.children;
      for (let k = Math.max(0, i - 2); k <= Math.min(kids.length - 1, i + 2); k += 1) {
        const card = kids[k].firstElementChild;
        if (!card) continue;
        const d = Math.max(-1.5, Math.min(1.5, k - pos));
        const a = Math.min(1, Math.abs(d));
        const e = a * a * (3 - 2 * a);
        card.style.transform = `translateZ(0) rotate(${(d * 5).toFixed(2)}deg) scale(${(1 - 0.1 * e).toFixed(4)})`;
        card.style.opacity = (1 - 0.42 * e).toFixed(3);
      }
    };
    const sync = () => {
      raf = 0;
      if (!el.clientWidth) return;
      const i = Math.max(0, Math.min(total - 1, Math.round(el.scrollLeft / el.clientWidth)));
      // Ưu tiên thấp: dựng lại (bộ đếm, gắn ảnh kề) không được chen vào khung đang vuốt
      startTransition(() => setSlide((s) => (s === i ? s : i)));
    };
    const onScroll = () => {
      paint();
      if (!raf) raf = requestAnimationFrame(sync);
    };

    // Xoay máy: bề ngang đổi → đặt lại scrollLeft để vẫn đứng đúng thẻ đang xem
    const onResize = () => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      el.scrollLeft = slideRef.current * width;
      paint();
    };

    el.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    if (ro) ro.observe(el); else window.addEventListener('resize', onResize);
    return () => {
      el.removeEventListener('scroll', onScroll);
      if (ro) ro.disconnect(); else window.removeEventListener('resize', onResize);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [total]);

  const go = (i) => {
    const el = trackRef.current;
    if (!el) return;
    const t = Math.max(0, Math.min(total - 1, i));
    el.scrollTo({ left: t * el.clientWidth, behavior: 'smooth' });
  };

  return (
    <section className={`hero hero--phone${withPhotos ? '' : ' hero--solo'}`} id="hero" data-sp="" aria-roledescription={withPhotos ? 'carousel' : undefined} aria-label={withPhotos ? 'Ảnh cưới' : 'Thiệp cưới'}>
      <div ref={trackRef} className={`hm-track ${visible ? 'ready' : ''}`}>
        {/* Thẻ 0 — thiệp chữ */}
        <div className="hm-slide">
          <div className="hm-card hero-title-card hm-title">
            <div className="frame" />
            {/* Tablet / máy gập: khung đôi góc bậc như desktop (styles/tablet.css); điện thoại ẩn */}
            <HeroFrame light={false} />
            {extra}
            <div className="hero-title-body">
              <div className="hero-kicker">
                <span className="rule" />
                <span className="txt">{siteText.hero_kicker || 'Thiệp cưới'}</span>
                <span className="rule" />
              </div>
              <h1 className="hero-names hm-names">
                <ScriptName full={siteText.couple_groom_full} short={config.groomShort} />
                <em>&amp;</em>
                <ScriptName full={siteText.couple_bride_full} short={config.brideShort} />
              </h1>
              <p className="hero-tagline">
                <Tagline text={siteText.gate_tagline} />
              </p>
              <div className="hero-meta hm-meta">
                <span>{parts.dd} · {parts.mm} · {parts.yyyy}</span>
                <span>{config.weddingTime} — {siteText.hero_venue || config.venueName}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Thẻ ảnh — SỬA 12: chỉ gắn <img> cho thẻ đang xem và hai thẻ kề */}
        {photos.map((p, k) => {
          const i = k + 1;
          const near = Math.abs(i - slide) <= 2; // ±2: ảnh kịp giải mã trước khi trượt vào (xấp ảnh)
          return (
            <div className="hm-slide" key={p.name || i}>
              <button
                type="button"
                className="hm-card hm-photo"
                onClick={() => openLightbox(p.full || p.url, p.caption || p.name, p.original)}
                aria-label={`Phóng to ảnh ${i} trên ${photos.length}`}
              >
                {near && (
                  // Thẻ 0 là thiệp chữ: lúc mới vào, ảnh 1 là ảnh khách vuốt tới đầu tiên
                  <HeroPhoto p={p} high={i === slide || (slide === 0 && i === 1)} />
                )}
              </button>
            </div>
          );
        })}
      </div>

      {total > 1 && (
        <div className="hm-bar">
          <button className="hm-btn" onClick={() => go(slide - 1)} disabled={slide === 0} aria-label="Ảnh trước">‹</button>
          <div className="hm-count" aria-live="polite">
            <span><b>{pad2(slide + 1)}</b> / {pad2(total)}</span>
            <span className="hm-progress" aria-hidden="true">
              <i style={{ transform: `scaleX(${(slide + 1) / total})` }} />
            </span>
            <span className={`hm-hint ${slide === 0 ? '' : 'off'}`} aria-hidden="true">Vuốt để xem ảnh</span>
          </div>
          <button className="hm-btn" onClick={() => go(slide + 1)} disabled={slide === total - 1} aria-label="Ảnh sau">›</button>
        </div>
      )}
    </section>
  );
}

/*
 * StageHero — coverflow 3D cho desktop. Diện mạo giữ nguyên.
 * Chỉ sửa mã dùng chung thuộc danh sách mức 2 trong DESIGN-BRIEF.md:
 *   SỬA 1  Gỡ cặp touch handler trên <section> (B). Chỉ còn pointer events (A).
 *          Sau đó mới đổi sang bước tương đối `step()` cộng dồn từ `prev`.
 *          Cờ kéo nằm trong ref để pointerup + pointerleave cùng lượt không bước 2 lần.
 *   SỬA 4  Chấm có vùng chạm 44×44px, hình 8px giữ nguyên (xem .hero-dot trong CSS).
 *   SỬA 8  will-change chỉ bật khi đang kéo (CSS).
 *   2026-11 — chuyển ảnh mượt hơn, nhất là khi bấm nhanh liên tục (diện mạo không đổi):
 *     · Đường cong chuyển động đổi sang "ra nhanh, dừng êm" (desktop.css). Đường cũ
 *       khởi đầu chậm, nên mỗi lần bấm chen ngang lại khựng về vận tốc 0.
 *     · Làm tối thẻ bên bằng một lớp phủ đen (opacity) thay cho filter: brightness —
 *       filter buộc vẽ lại ảnh lớn ở từng khung hình.
 *     · Thẻ vòng từ mép này sang mép kia (khi số ảnh lặp vòng) nhảy thẳng, không bay
 *       ngang qua giữa sân khấu.
 *     · Nền mờ chỉ đổi khi ngừng bấm 350ms, và hoà dần — vẽ lại nền blur 38px toàn màn
 *       giữa lúc thẻ đang trượt là chỗ rớt khung nhiều nhất.
 *     · Chỉ coi là kéo khi chuột đã đi quá 6px; bấm thường không còn tắt/bật transition.
 *     · Giữ phím ← → thì bước tối đa ~7 ảnh/giây.
 *     · Gắn sẵn ảnh cách ảnh đang xem 3 thẻ (thẻ nhìn thấy xa nhất là 2), để ảnh đã tải
 *       và giải mã xong trước khi trượt vào.
 * Nhánh `phone` cũ đã xoá vì StageHero không còn chạy trên điện thoại.
 */
function StageHero({ config, siteText = {}, visible, vw, vh, extra = null, photos: withPhotos = true }) {
  const parts = formatDateParts(config.weddingDate);
  const { files: allPhotos } = useMediaList('carousel');
  const photos = withPhotos ? allPhotos : NO_PHOTOS;
  const openLightbox = useLightbox();

  const [slide, setSlide] = useState(0);
  const [orient, setOrient] = useState({});
  const [dragging, setDragging] = useState(false);
  const stageRef = useRef(null);
  const [mounted, setMounted] = useState(() => new Set());

  const dragStartX = useRef(0);
  const dragged = useRef(0);
  const dragActive = useRef(false);
  const lastKey = useRef(0);
  const prevOffsets = useRef({});

  const total = 1 + photos.length;
  const tablet = vw < TABLET_MAX;

  // Bản kê đã biết kích thước từ lúc upload — dùng ngay, khỏi đợi ảnh tải xong.
  useEffect(() => {
    const known = {};
    photos.forEach((p, k) => {
      if (p.w && p.h) known[k + 1] = p.w > p.h ? 'l' : 'p';
    });
    if (Object.keys(known).length) setOrient((prev) => ({ ...known, ...prev }));
  }, [photos]);

  const wrap = useCallback((i) => ((i % total) + total) % total, [total]);
  const go = useCallback((i) => setSlide(wrap(i)), [wrap]);
  const step = useCallback((delta) => setSlide((prev) => wrap(prev + delta)), [wrap]);

  useEffect(() => {
    if (!visible) return undefined;
    const onKey = (e) => {
      if (document.querySelector('.lb-overlay')) return; // lightbox đang mở thì nhường phím
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const now = performance.now();
      if (now - lastKey.current < 140) return; // giữ phím: không dồn bước nhanh hơn mắt theo kịp
      lastKey.current = now;
      step(e.key === 'ArrowRight' ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, step]);

  useEffect(() => {
    if (total <= 1) return;
    const reach = 3;
    setMounted((prev) => {
      const next = new Set(prev);
      let changed = false;
      for (let i = 1; i < total; i += 1) {
        let d = i - slide;
        if (d > total / 2) d -= total;
        if (d < -total / 2) d += total;
        if (Math.abs(d) <= reach && !next.has(i)) { next.add(i); changed = true; }
      }
      return changed ? next : prev;
    });
  }, [slide, total]);

  // Màn lớn (2K…, chủ thiệp 25/11): thẻ và ảnh to theo màn — trần cũ (thẻ 1180×760, ảnh ngang 1080, ảnh dọc 420) chỉ là
  // mức tối thiểu; tới ~1440×900 mọi thứ y như trước. Video mở đầu chạy đúng trong thẻ này nên cũng to theo.
  const stageH = Math.min(Math.max(vh * 0.62, 220), Math.max(vh - 150, 200), Math.max(760, vh * 0.62));

  const boxOf = (i) => {
    if (i === 0) {
      const w = Math.min(Math.max(1180, vw * 0.65), vw - Math.max(150, vw * 0.16));
      return { w, h: stageH };
    }
    if (orient[i] === 'l') {
      let w = Math.min(Math.max(1080, vw * 0.58), vw - Math.max(150, vw * 0.18));
      let h = w / 1.5;
      if (h > stageH) { h = stageH; w = stageH * 1.5; }
      return { w, h };
    }
    let w = tablet ? Math.min(460, vw * 0.42) : Math.min(Math.max(420, vw * 0.22), Math.max(250, vw * 0.32));
    let h = w * 1.34;
    if (h > stageH) { h = stageH; w = stageH / 1.34; }
    return { w, h };
  };

  const offset = (i) => {
    const half = total / 2;
    let d = i - slide;
    if (d > half) d -= total;
    if (d < -half) d += total;
    return d;
  };

  // Thẻ vòng từ mép này sang mép kia: nhảy thẳng (không transition) thay vì bay ngang qua giữa
  const jumps = {};
  for (let i = 0; i < total; i += 1) {
    const d = offset(i);
    const p = prevOffsets.current[i];
    jumps[i] = p !== undefined && Math.abs(d - p) > 2;
  }
  useEffect(() => {
    const m = {};
    for (let i = 0; i < total; i += 1) m[i] = offset(i);
    prevOffsets.current = m;
  });

  const dimOf = (i) => {
    const a = Math.abs(offset(i));
    return a === 0 ? 0 : a === 1 ? 0.4 : 0.58; // = brightness 0.6 / 0.42 cũ
  };

  const cardStyle = (i) => {
    const d = offset(i);
    const a = Math.abs(d);
    const far = a > 2;
    const box = boxOf(i);
    const cw = boxOf(slide).w;
    const stepX = cw / 2 + box.w * 0.31 + (a - 1) * box.w * 0.5;
    const x = d === 0 ? 0 : Math.sign(d) * stepX;

    return {
      width: `${Math.round(box.w)}px`,
      height: `${Math.round(box.h)}px`,
      transform: `translate(-50%,-50%) translateX(${Math.round(x)}px) translateX(var(--drag, 0px)) translateZ(${-a * 170}px) rotateY(${-d * 20}deg) scale(${1 - a * 0.04})`,
      opacity: far ? 0 : d === 0 ? 1 : a === 1 ? 0.72 : 0.34,
      zIndex: 20 - a,
      ...(jumps[i] ? { transition: 'none' } : null),
      pointerEvents: far ? 'none' : 'auto',
      cursor: d === 0 ? 'zoom-in' : 'pointer',
    };
  };

  const onImgLoad = (i) => (e) => {
    const o = e.target.naturalWidth > e.target.naturalHeight ? 'l' : 'p';
    setOrient((prev) => (prev[i] === o ? prev : { ...prev, [i]: o }));
  };

  const setDrag = (px) => stageRef.current?.style.setProperty('--drag', `${px}px`);

  const onDragStart = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragStartX.current = e.clientX;
    dragged.current = 0;
    dragActive.current = true;
  };

  const onDragMove = (e) => {
    if (!dragActive.current) return;
    dragged.current = e.clientX - dragStartX.current;
    if (!dragging && Math.abs(dragged.current) > 6) setDragging(true);
    setDrag(Math.round(Math.max(-140, Math.min(140, dragged.current * 0.45))));
  };

  const onDragEnd = () => {
    if (!dragActive.current) return;
    dragActive.current = false;
    setDragging(false);
    setDrag(0);
    const d = dragged.current;
    if (Math.abs(d) > 45) step(d < 0 ? 1 : -1);
  };

  // Kéo quá 8px thì coi là vuốt, không tính là bấm
  const wasDrag = () => Math.abs(dragged.current) > 8;

  const bgSrc = photos.length
    // Nền bị làm mờ 18–38px — bản nhỏ nhất là quá đủ, không ai phân biệt được
    ? (slide === 0 ? photos[photos.length - 1] : photos[slide - 1]).small
      || (slide === 0 ? photos[photos.length - 1] : photos[slide - 1]).url
    : null;

  // Nền đổi sau khi ngừng bấm 350ms, ảnh mới hoà lên trên ảnh cũ
  const [bg, setBg] = useState({ prev: null, cur: null });
  useEffect(() => {
    if (!bgSrc) return undefined;
    if (!bg.cur) { setBg({ prev: null, cur: bgSrc }); return undefined; }
    if (bgSrc === bg.cur) return undefined;
    const t = setTimeout(() => setBg((b) => ({ prev: b.cur, cur: bgSrc })), 350);
    return () => clearTimeout(t);
  }, [bgSrc, bg.cur]);

  return (
    <section className={`hero${withPhotos ? '' : ' hero--solo'}`} id="hero">
      {/* Nền mờ chỉ để trang trí: máy không đọc được bản nén thì ẩn đi, không hiện ô ảnh hỏng */}
      {bg.prev && <img key={bg.prev} className="hero-bg" src={bg.prev} alt="" aria-hidden="true" onError={hideBroken} />}
      {bg.cur && <img key={bg.cur} className={`hero-bg ${bg.prev ? 'is-in' : ''}`} src={bg.cur} alt="" aria-hidden="true" onError={hideBroken} />}
      <div className="hero-veil" />

      <div
        ref={stageRef}
        className={`hero-stage ${visible ? 'ready' : ''} ${dragging ? 'dragging' : ''}`}
        style={{ height: `${Math.round(stageH)}px` }}
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        onPointerCancel={onDragEnd}
        onPointerLeave={onDragEnd}
      >
        {/* Thẻ 0 — thiệp chữ */}
        <div
          className="hero-card"
          style={{ ...cardStyle(0), cursor: slide === 0 ? 'default' : 'pointer' }}
          onClick={() => { if (!wasDrag() && slide !== 0) go(0); }}
        >
          <div className="hero-card-inner hero-title-card">
            <div className="frame" />
            {/* Desktop: khung đôi góc bậc + sáng theo chuột (desktop.css "2b"); màn khác ẩn */}
            <HeroFrame />
            {extra}
            <div className="hero-title-body">
              <div className="hero-kicker">
                <span className="rule" />
                <span className="txt">{siteText.hero_kicker || 'Thiệp cưới'}</span>
                <span className="rule" />
              </div>
              {/* Tên viết TAN Whistling như thẻ thiệp điện thoại (ScriptName lo dấu "ế") */}
              <h1 className="hero-names hero-names--script">
                <ScriptName full={siteText.couple_groom_full} short={config.groomShort} />
                <em>&amp;</em>
                <ScriptName full={siteText.couple_bride_full} short={config.brideShort} />
              </h1>
              <p className="hero-tagline">
                <Tagline text={siteText.gate_tagline} />
              </p>
              <div className="hero-meta">
                <span>{parts.dd} · {parts.mm} · {parts.yyyy}</span>
                <span className="dash">—</span>
                <span>{config.weddingTime}</span>
                <span className="dash">—</span>
                <span>{config.venueName}</span>
              </div>
            </div>
            <span className="hero-dim" style={{ opacity: dimOf(0) }} aria-hidden="true" />
          </div>
        </div>

        {/* Các thẻ ảnh */}
        {photos.map((p, k) => {
          const i = k + 1;
          return (
            <div
              key={p.name || i}
              className="hero-card"
              style={cardStyle(i)}
              onClick={() => {
                if (wasDrag()) return;
                if (i === slide) openLightbox(p.full || p.url, p.caption || p.name, p.original);
                else go(i);
              }}
            >
              <div className="hero-card-inner">
                {mounted.has(i) && (
                  // Thẻ giữa và hai thẻ kề đang hiện rõ: tải trước. Thẻ xa (±2, ±3) chỉ là
                  // tải sẵn cho lúc trượt tới, nhường đường truyền.
                  <HeroPhoto p={p} high={Math.abs(offset(i)) <= 1} onLoad={onImgLoad(i)} />
                )}
                <div className="fade" />
                <span className="hero-dim" style={{ opacity: dimOf(i) }} aria-hidden="true" />
              </div>
            </div>
          );
        })}
      </div>

      {total > 1 && (
        <>
          <button className="hero-arrow hero-arrow--left" onClick={() => step(-1)} aria-label="Ảnh trước">‹</button>
          <button className="hero-arrow hero-arrow--right" onClick={() => step(1)} aria-label="Ảnh sau">›</button>

          <div className="hero-swipe-hint" aria-hidden="true">Vuốt để xem ảnh</div>

          {/* SỬA 4 — .hero-dot là vùng chạm 44×44 trong suốt; <i> là chấm 8px nhìn thấy */}
          <div className="hero-dots">
            {Array.from({ length: total }, (_, i) => (
              <button
                key={i}
                className={`hero-dot ${i === slide ? 'active' : ''}`}
                onClick={() => go(i)}
                aria-label={`Chuyển tới ảnh ${i + 1}`}
              >
                <i />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function hideBroken(e) {
  e.currentTarget.style.visibility = 'hidden';
}

/**
 * Ảnh trong thẻ hero (cả hai carousel). `sizes` đo từ khung thẻ thật — xem useFrameSizes;
 * chưa đo xong thì chưa gắn src. `high`: ảnh khách đang/sắp nhìn thấy, tải trước các ảnh khác.
 *
 * Bản nén (AVIF/WebP) không hiện được — iPhone iOS 13 trở xuống không đọc WebP, hoặc file
 * hỏng — thì lùi về ảnh gốc JPEG một lần, như MediaImage. Ảnh gốc cũng hỏng thì để trống.
 */
function HeroPhoto({ p, high, onLoad }) {
  const [useOriginal, setUseOriginal] = useState(false);
  const variants = Boolean(p.srcSet) && !useOriginal;
  const [ref, sizes] = useFrameSizes(p.aspect, variants);
  // 01/12: có phong bì mở đầu → chờ clip phong bì tải xong mới tải ảnh (intro/preload.js)
  const introIdle = useIntroIdle();
  const wait = (variants && !sizes) || !introIdle;
  return (
    <img
      ref={ref}
      sizes={wait || !variants ? undefined : sizes}
      srcSet={wait || !variants ? undefined : p.srcSet}
      src={wait ? undefined : (useOriginal ? p.original : p.url)}
      onError={() => { if (!useOriginal && p.original && p.original !== p.url) setUseOriginal(true); }}
      alt="Ảnh cưới Hiếu và Minh"
      {...fitProps(p.fit)}
      onLoad={onLoad}
      decoding="async"
      fetchpriority={high ? 'high' : 'low'}
    />
  );
}
