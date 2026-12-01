import { formatDateParts } from '../lib/config';
import MediaImage from './MediaImage';
import ScriptName from './ScriptName';
import { useEffect, useRef } from 'react';
import { useViewport, mqMatches, useMediaQuery, TAB_FX_QUERY } from '../hooks/useViewport';

/**
 * Tấm thiệp mời — trung tâm của cả trang.
 *
 * Hai mảng ảnh bo méo nằm sau thiệp, trôi ngược chiều cuộn tạo hiệu ứng parallax
 * (keyframes `par` / `parSm` chạy theo animation-timeline: view()).
 * Bốn góc thiệp là nét vàng, giữa là toàn bộ thông tin hôn lễ.
 *
 * Hai nút hành động cố ý cao 56px và chữ 17px — nhiều khách mời đã lớn tuổi.
 */
/*
 * DeskInfo — thẻ Lễ thành hôn cho DESKTOP (2026-11). Cùng chất liệu với thẻ điện thoại:
 * nền #F4EAE1 (không logo, không phụ đề EN), Playfair, "Hiếu & Minh" TAN Whistling đỏ.
 * Hai ảnh blob (giữ đúng khung 3:4 blob như cũ) đứng TRỌN hai bên thẻ, có bóng đổ,
 * không còn tràn ra ngoài mép màn. Hai nút cao 56px, chữ 18px.
 */
/* Góc "bậc thang" vẽ bằng SVG nội tuyến (để nét tự vẽ được khi hiện — xem DeskMotion) */
const STEP_CORNER = (
  <svg viewBox="0 0 96 96" fill="none" stroke="#A8803C" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path className="ln" pathLength="1" d="M12 96V32H32V12H96" strokeWidth="1.1" />
    <path className="ln ln2" pathLength="1" d="M18 96V38H38V18H96" strokeWidth="0.7" opacity="0.55" />
    <rect className="gem" x="18" y="18" width="8" height="8" fill="#A8803C" stroke="none" transform="rotate(45 22 22)" />
    <path className="tick" d="M44 12v6M50 12v4M12 44h6M12 50h4" strokeWidth="0.9" />
  </svg>
);

/*
 * Thiệp desktop chạy theo tay cuộn (2026-11-30, chủ nhà duyệt docs/card-scroll): bốn góc vàng,
 * tên "Hiếu & Minh" viết tay và hai dải ❖ vẽ theo vị trí của chính chúng trên màn — cuộn xuống
 * thì vẽ, dừng thì dừng, cuộn lên thì thu lại. Mỗi chi tiết có tiến độ q 0..1 khi nó đi từ A·vh
 * lên B·vh (góc trên 92 → 50 %, góc dưới 100 → 78 % nên xong đúng lúc thiệp nằm giữa màn).
 * Hai ảnh tròn trôi ngược chiều (thuộc tính translate/rotate riêng, vì .rv đang chạy keyframes
 * trên transform). Tiến độ đuổi theo đích 0,12 mỗi khung hình cho mềm. Trạng thái "chưa vẽ"
 * nằm trong desktop.css (html[data-dm] .d-info-card[data-scrub]); giảm chuyển động → đứng yên, đủ nét.
 */
function useCardScrub(sectionRef) {
  useEffect(() => {
    const sec = sectionRef.current;
    const card = sec?.querySelector('.d-info-card');
    if (!card || mqMatches('(prefers-reduced-motion: reduce)')) return undefined;
    const clamp = (x) => Math.max(0, Math.min(1, x));
    const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
    const seg = (q, a, b) => ease((q - a) / (b - a));
    const items = [];
    const track = (el, A, B, paint) => items.push({ el, A, B, paint, cur: 0 });
    card.querySelectorAll('.corner').forEach((c) => {
      const top = c.classList.contains('tl') || c.classList.contains('tr');
      const [ln, ln2] = c.querySelectorAll('.ln');
      const deco = c.querySelectorAll('.gem, .tick');
      track(c, top ? 0.92 : 1.0, top ? 0.5 : 0.78, (q) => {
        ln.style.strokeDashoffset = 1 - seg(q, 0, 0.8);
        ln2.style.strokeDashoffset = 1 - seg(q, 0.15, 0.95);
        deco.forEach((d) => { d.style.opacity = seg(q, 0.75, 1); });
      });
    });
    const couple = card.querySelector('.d-info-couple');
    if (couple) {
      const parts = [...couple.children];
      const wins = [[0, 0.45], [0.42, 0.55], [0.52, 1]];
      track(couple, 0.86, 0.52, (q) => {
        parts.forEach((part, i) => {
          const w = wins[Math.min(i, 2)];
          part.style.clipPath = `inset(-40% ${(105 - 115 * seg(q, w[0], w[1])).toFixed(1)}% -30% -10%)`;
        });
      });
    }
    card.querySelectorAll('.d-orn').forEach((o) => {
      const [r1, mark, r2] = o.children;
      track(o, 0.88, 0.58, (q) => {
        const m = seg(q, 0, 0.35);
        mark.style.opacity = m;
        mark.style.transform = `scale(${0.4 + 0.6 * m}) rotate(${-45 * (1 - m)}deg)`;
        const r = seg(q, 0.2, 1);
        r1.style.transform = `scaleX(${r})`;
        r2.style.transform = `scaleX(${r})`;
      });
    });
    const photos = [...sec.querySelectorAll('.d-info-photo')];
    let drift = 0;
    let raf = 0;
    const tick = () => {
      raf = 0;
      const vh = window.innerHeight;
      let moving = false;
      items.forEach((it) => {
        const r = it.el.getBoundingClientRect();
        const goal = clamp((it.A * vh - r.top) / ((it.A - it.B) * vh));
        const d = goal - it.cur;
        it.cur = Math.abs(d) < 0.0008 ? goal : it.cur + d * 0.12;
        if (it.cur !== goal) moving = true;
        it.paint(it.cur);
      });
      const rc = card.getBoundingClientRect();
      const g = Math.max(-1, Math.min(1, (rc.top + rc.height / 2 - vh / 2) / (vh / 2 + rc.height / 2)));
      const d = g - drift;
      drift = Math.abs(d) < 0.0008 ? g : drift + d * 0.12;
      if (drift !== g) moving = true;
      const u = parseFloat(getComputedStyle(sec).getPropertyValue('--u')) || 1;
      if (photos[0]) { photos[0].style.translate = `0 ${(drift * 46 * u).toFixed(1)}px`; photos[0].style.rotate = `${(drift * -1.6).toFixed(2)}deg`; }
      if (photos[1]) { photos[1].style.translate = `0 ${(drift * -46 * u).toFixed(1)}px`; photos[1].style.rotate = `${(drift * 1.6).toFixed(2)}deg`; }
      if (moving) raf = requestAnimationFrame(tick);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    card.setAttribute('data-scrub', '');
    kick();
    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', kick);
    return () => {
      window.removeEventListener('scroll', kick);
      window.removeEventListener('resize', kick);
      cancelAnimationFrame(raf);
      card.removeAttribute('data-scrub');
    };
  }, [sectionRef]);
}

function DeskInfo({ config, siteText = {} }) {
  const parts = formatDateParts(config.weddingDate);
  const telHref = `tel:${(config.phone || '').replace(/\s/g, '')}`;
  const sectionRef = useRef(null);
  useCardScrub(sectionRef);

  return (
    <section className="d-info" id="details" ref={sectionRef}>
      <figure className="d-info-photo d-info-photo--l rv" data-rv>
        <MediaImage storagePath="background/left.jpg" label="Ảnh cưới" alt="" />
      </figure>

      <div className="d-info-card rv" data-rv>
        {/* Góc, tên, dải ❖ vẽ theo tay cuộn: useCardScrub */}
        <span className="corner tl">{STEP_CORNER}</span>
        <span className="corner tr">{STEP_CORNER}</span>
        <span className="corner bl">{STEP_CORNER}</span>
        <span className="corner br">{STEP_CORNER}</span>

        <p className="d-info-announce">{siteText.info_announce || 'Trân trọng báo tin'}</p>

        <h2 className="d-info-heading">{siteText.info_heading || 'Lễ thành hôn'}</h2>
        <p className="d-info-couple">
          <ScriptName short={config.groomShort} /> <em>&amp;</em> <ScriptName short={config.brideShort} />
        </p>

        <div className="d-orn" aria-hidden="true"><span className="rule" /><span className="mark">❖</span><span className="rule" /></div>

        <div className="d-info-date">
          <span className="num">{parts.dd}</span>
          <span className="mid">
            <span>{parts.monthVn}</span>
            <span>{parts.weekday}</span>
          </span>
          <span className="num">{parts.yyyy}</span>
        </div>
        <p className="d-info-time">
          {siteText.info_time_label || 'Hôn lễ bắt đầu lúc'} <strong>{config.weddingTime}</strong>
        </p>

        <div className="d-orn" aria-hidden="true"><span className="rule" /><span className="mark">❖</span><span className="rule" /></div>

        <p className="d-info-venue">{siteText.info_venue_prefix || 'Tại'} · {config.venueName}</p>
        <p className="d-info-address">{config.venueAddress}</p>

        <div className="d-info-actions">
          <a href={config.mapUrl} target="_blank" rel="noreferrer" className="d-btn d-btn--primary">
            <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M12 21s-7-8-7-13a7 7 0 0114 0c0 5-7 13-7 13z" strokeLinejoin="round" />
              <circle cx="12" cy="8" r="2.5" />
            </svg>
            {siteText.info_map_button || 'Xem bản đồ'}
          </a>
          <a href={telHref} className="d-btn d-btn--ghost">
            <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7 12.8 12.8 0 00.7 2.8 2 2 0 01-.4 2.1L8 10a16 16 0 006 6l1.4-1.4a2 2 0 012.1-.4 12.8 12.8 0 002.8.7 2 2 0 011.7 2z" strokeLinejoin="round" />
            </svg>
            {config.phone}
          </a>
        </div>
      </div>

      <figure className="d-info-photo d-info-photo--r rv" data-rv>
        <MediaImage storagePath="background/right.jpg" label="Ảnh cưới" alt="" />
      </figure>
    </section>
  );
}

/*
 * Tablet / máy gập (01/12, chủ thiệp: "phần thiệp này vừa khít 1 trang"): thẻ cao đúng một màn
 * (tablet.css: 100svh trừ nav, chia lại cho mức zoom của mục), còn khối chữ .info-body co lại vừa
 * khoảng giữa bốn góc bằng --info-fit (zoom). Đo bằng getBoundingClientRect cả hai phía nên không
 * phụ thuộc mức zoom; zoom chỉ đặt trên khối chữ nên bề ngang thẻ giữ nguyên. Thẻ còn chỗ thì phóng to (≤ FIT_MAX).
 */
const FIT_MAX = 1.8; // chủ thiệp 01/12: chữ to, khoảng cách rộng rãi → cho phóng tới 1,8× khi thẻ còn chỗ
// Những dòng phải nằm trên MỘT dòng (địa chỉ được xuống dòng); nút không được tràn chữ
const ONE_LINE = '.info-heading, .info-couple, .date-row .month, .date-row .weekday, .info-venue';

// Số dòng của phần chữ: hai mảnh cùng dòng nếu chồng nhau theo chiều dọc quá nửa mảnh thấp hơn
// (dấu ế / ệ vẽ riêng trong ScriptName lệch đáy vài px nhưng vẫn cùng dòng)
function lineCount(range, el) {
  range.selectNodeContents(el);
  const lines = [];
  for (const r of range.getClientRects()) {
    if (r.width < 1 || r.height < 1) continue;
    const same = lines.find((l) => Math.min(l.bottom, r.bottom) - Math.max(l.top, r.top) > Math.min(l.bottom - l.top, r.height) * 0.5);
    if (same) { same.top = Math.min(same.top, r.top); same.bottom = Math.max(same.bottom, r.bottom); } else lines.push({ top: r.top, bottom: r.bottom });
  }
  return lines.length;
}

function useCardFit(cardRef, on) {
  useEffect(() => {
    const card = cardRef.current;
    const body = card?.querySelector('.info-body');
    if (!on || !card || !body) return undefined;
    const range = document.createRange();
    let raf = 0;
    let runs = 0;
    let cap = FIT_MAX; // trần học được: mức phóng làm tràn ngang thì không vượt nữa (tới khi đổi cỡ màn)
    const overflows = () => {
      for (const el of body.querySelectorAll('.info-actions, .info-actions .btn')) if (el.scrollWidth > el.clientWidth + 1) return true;
      for (const el of body.querySelectorAll(ONE_LINE)) if (lineCount(range, el) > 1) return true;
      // hàng nút đang xếp ngang (màn ngang) mà rớt thành hai dòng → cũng là tràn
      const act = body.querySelector('.info-actions');
      if (act && getComputedStyle(act).flexDirection === 'row') {
        const tops = [...act.children].map((el) => el.getBoundingClientRect().top);
        if (tops.length > 1 && Math.max(...tops) - Math.min(...tops) > 4) return true;
      }
      return false;
    };
    const measure = () => {
      raf = 0;
      const cur = parseFloat(card.style.getPropertyValue('--info-fit')) || 1;
      if (overflows()) cap = Math.min(cap, cur * 0.95);
      const c = card.getBoundingClientRect();
      const b = body.getBoundingClientRect();
      // Góc trên / dưới: chữ hay nút nào lấn vào bề ngang của góc (trái hoặc phải) thì chừa trọn chiều
      // cao góc + 6px; không lấn (chữ hẹp nằm giữa) thì chỉ cần ~3/4 góc. Đo phần chữ thật (Range),
      // không đo khối: đoạn chữ là khối rộng hết cột dù chữ nằm giữa; nút thì đo cả khung nút.
      const corner = card.querySelector('.corner');
      const kr = corner ? corner.getBoundingClientRect() : null;
      const k = kr ? kr.height : 0;
      let wide = false;
      if (kr) {
        const lo = kr.right + 4; const hi = c.right - (kr.right - c.left) - 4;
        body.querySelectorAll('.info-col > :not(.orn-divider), .info-actions .btn').forEach((el) => {
          let r;
          if (el.classList.contains('btn')) r = el.getBoundingClientRect();
          else { range.selectNodeContents(el); r = range.getBoundingClientRect(); }
          if (r.width && (r.left < lo || r.right > hi)) wide = true;
        });
      }
      const avail = c.height - 2 * (wide ? k + 6 : k * 0.72);
      if (!(avail > 0) || !(b.height > 0)) return;
      const next = Math.min(cap, (cur * avail) / b.height);
      if (Math.abs(next - cur) > 0.004 && runs < 24) {
        runs += 1;
        card.style.setProperty('--info-fit', next.toFixed(4));
        raf = requestAnimationFrame(measure);
      }
    };
    const queue = () => { runs = 0; if (!raf) raf = requestAnimationFrame(measure); };
    // Trần học được có thể sai khi font thật chưa tải (font thay thế rộng hơn → nút rớt dòng): đặt lại khi
    // đổi cỡ màn, khi font tải xong và mỗi lần thẻ hiện vào màn
    const reset = () => { cap = FIT_MAX; queue(); };
    const ro = new ResizeObserver(queue);
    ro.observe(card);
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) reset(); });
    io.observe(card);
    window.addEventListener('resize', reset);
    document.fonts?.ready?.then(reset);
    queue();
    return () => {
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('resize', reset);
      cancelAnimationFrame(raf);
      card.style.removeProperty('--info-fit');
    };
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
}

export default function WeddingInfo({ config, siteText = {} }) {
  // Desktop: thẻ thiệp mời dựng riêng (DeskInfo). Điện thoại giữ nguyên markup dưới đây.
  const { isPhone } = useViewport();
  const cardRef = useRef(null);
  useCardFit(cardRef, useMediaQuery(TAB_FX_QUERY) && isPhone);
  if (!isPhone) return <DeskInfo config={config} siteText={siteText} />;
  const parts = formatDateParts(config.weddingDate);
  const telHref = `tel:${(config.phone || '').replace(/\s/g, '')}`;

  return (
    <section className="info" id="details">
      <div className="info-blob info-blob-1" data-rv data-sp="">
        <MediaImage storagePath="background/right.jpg" label="Ảnh cưới" alt="" />
      </div>
      <div className="info-blob info-blob-2" data-rv data-sp="">
        <MediaImage storagePath="background/left.jpg" label="Ảnh cưới" alt="" />
      </div>

      {/* data-dv: bốn góc tự vẽ nét, vạch ❖ mọc ra, tên viết tay (mobile.css + DeskMotion) */}
      <div className="info-card" data-rv data-dv="" ref={cardRef}>
        <span className="corner tl">{STEP_CORNER}</span>
        <span className="corner tr">{STEP_CORNER}</span>
        <span className="corner bl">{STEP_CORNER}</span>
        <span className="corner br">{STEP_CORNER}</span>

        {/* Khối chữ: tablet / máy gập co cả khối vừa một màn (useCardFit) */}
        <div className="info-body">

        <img className="info-medallion" src="/assets/medallion-ink.png" alt="" decoding="async" />

        {/* Hai nhóm chữ: điện thoại xếp chồng như cũ; tablet / máy gập ngang thành hai cột (tablet.css) */}
        <div className="info-col info-col-a">
        <p className="info-announce">{siteText.info_announce || 'Trân trọng báo tin'}</p>

        <h2 className="info-heading">{siteText.info_heading || 'Lễ thành hôn'}</h2>
        <p className="info-couple" data-dv="">
          <ScriptName short={config.groomShort} /> <em>&amp;</em> <ScriptName short={config.brideShort} />
        </p>

        <div className="orn-divider" data-dv="">
          <span className="rule" /><span className="mark">❖</span><span className="rule" />
        </div>

        </div>

        <div className="info-col info-col-b">
        <div className="date-row">
          <span className="num">{parts.dd}</span>
          <span className="mid">
            <span className="month">{parts.monthVn}</span>
            <span className="weekday">{parts.weekday}</span>
          </span>
          <span className="num">{parts.yyyy}</span>
        </div>
        <p className="info-time">
          {siteText.info_time_label || 'Hôn lễ bắt đầu lúc'} <strong>{config.weddingTime}</strong>
        </p>

        <div className="orn-divider" data-dv="">
          <span className="rule" /><span className="mark">❖</span><span className="rule" />
        </div>

        <p className="info-venue">
          {siteText.info_venue_prefix || 'Tại'} · {config.venueName}
        </p>
        <p className="info-address">{config.venueAddress}</p>
        </div>

        <div className="info-actions">
          <a href={config.mapUrl} target="_blank" rel="noreferrer" className="btn btn-primary">
            <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M12 21s-7-8-7-13a7 7 0 0114 0c0 5-7 13-7 13z" strokeLinejoin="round" />
              <circle cx="12" cy="8" r="2.5" />
            </svg>
            {siteText.info_map_button || 'Xem bản đồ'}
          </a>
          <a href={telHref} className="btn btn-ghost">
            <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M22 16.9v3a2 2 0 01-2.2 2 19.8 19.8 0 01-8.6-3.1 19.5 19.5 0 01-6-6A19.8 19.8 0 012.1 4.2 2 2 0 014.1 2h3a2 2 0 012 1.7 12.8 12.8 0 00.7 2.8 2 2 0 01-.4 2.1L8 10a16 16 0 006 6l1.4-1.4a2 2 0 012.1-.4 12.8 12.8 0 002.8.7 2 2 0 011.7 2z" strokeLinejoin="round" />
            </svg>
            {config.phone}
          </a>
        </div>
        </div>
      </div>
    </section>
  );
}
