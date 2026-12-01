import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import MediaImage from './MediaImage';
import { useMediaSources } from '../hooks/useMedia';
import FamilyFrame from './FamilyFrame';
import { useViewport, mqMatches, useMediaQuery, TAB_FX_QUERY, TAB_LANDSCAPE_QUERY, PHONE_PORTRAIT_QUERY } from '../hooks/useViewport';

/**
 * Giới thiệu hai họ. Dùng chung cho cả nhà trai và nhà gái — prop `side` chọn bên,
 * còn bố cục thì lật ngược nhau: nhà trai chữ bên trái, nhà gái chữ bên phải
 * (xem .family.bride trong sections.css).
 *
 * Ảnh chân dung bo vòm ở đỉnh như khung ảnh thờ truyền thống, chữ ký H/M viết tay
 * đặt lệch ra ngoài đáy khung.
 *
 * Desktop (2026-11-30, chủ nhà duyệt từ docs/family-motion): ảnh luôn hiện sẵn; chữ hiện dần
 * khi cuộn tới (desktop.css, khối "GIA ĐÌNH · CHUYỂN ĐỘNG"); ảnh trôi chậm hơn khung khi cuộn;
 * hai chân dung là "ảnh sống" (FamilyLive).
 */

/*
 * Ảnh sống: vòng lặp làm từ clip Kling, nhưng mọi điểm ảnh là ảnh gốc được uốn rất nhẹ theo
 * chuyển động của hoa / ruy băng / sóng; mặt người giữ nguyên. Nguồn + script:
 * ~/Downloads/wedding-video/living/ (gentle.py). `v` = phiên bản ảnh trong kho lúc làm video,
 * `rect` = vùng của ảnh gốc (px, ảnh w0×h0) mà video phủ. Ảnh bị thay (v khác) hoặc khung admin
 * chỉnh ra ngoài vùng đó → không hiện video, giữ ảnh tĩnh.
 */
const LIVE = {
  groom: { src: '/assets/family/groom-live.mp4', v: 1794485464, w0: 2000, h0: 3000, rect: [0, 109, 2000, 2776] },
  bride: { src: '/assets/family/bride-live.mp4', v: 1794485583, w0: 2000, h0: 3000, rect: [100, 300, 1550, 2233] },
};

/* Đặt video trùng ảnh: khung 3:4, ảnh object-fit cover + khung admin (fit.d: tiêu điểm %, phóng z). */
// phone = true: tablet / máy gập (dọc và ngang, vòm 3:4) dùng khung cắt điện thoại (fit.m, như img.has-fit trong sections.css)
function liveLayout(sources, live, phone = false) {
  if (!sources || sources.v !== live.v) return null;
  const f = (phone && sources.fit?.m) || sources.fit?.d || { x: 50, y: 50, z: 1 };
  const Bw = 1; const Bh = 4 / 3;
  const s0 = Math.max(Bw / live.w0, Bh / live.h0);
  const ox = (Bw - live.w0 * s0) * f.x / 100;
  const oy = (Bh - live.h0 * s0) * f.y / 100;
  const [X0, Y0, X1, Y1] = live.rect;
  const L = ox + X0 * s0; const T = oy + Y0 * s0; const R = ox + X1 * s0; const B = oy + Y1 * s0;
  // phần ảnh đang hiện (trước khi phóng z quanh tiêu điểm)
  const px = Bw * f.x / 100; const py = Bh * f.y / 100;
  const vx0 = px - px / f.z; const vy0 = py - py / f.z;
  const e = 2e-3;
  if (L > vx0 + e || T > vy0 + e || R < vx0 + Bw / f.z - e || B < vy0 + Bh / f.z - e) return null;
  return {
    wrap: { transform: `scale(${f.z})`, transformOrigin: `${f.x}% ${f.y}%` },
    video: { left: `${(L / Bw) * 100}%`, top: `${(T / Bh) * 100}%`, width: `${((R - L) / Bw) * 100}%`, height: `${((B - T) / Bh) * 100}%` },
  };
}

function FamilyLive({ side, storagePath, phone = false }) {
  const sources = useMediaSources(storagePath);
  const layout = liveLayout(sources, LIVE[side], phone);
  const ref = useRef(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v || typeof IntersectionObserver === 'undefined') return undefined;
    // Chỉ chạy khi ảnh trên màn và tab đang mở; tải khi gần tới (preload none trước đó)
    let near = false;
    const sync = () => {
      if (near && !document.hidden) {
        v.preload = 'auto';
        v.play().catch(() => {});
      } else v.pause();
    };
    const io = new IntersectionObserver(([e]) => { near = e.isIntersecting; sync(); }, { rootMargin: '200px 0px' });
    io.observe(v.parentElement);
    document.addEventListener('visibilitychange', sync);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', sync); };
  }, [layout !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!layout) return null;
  return (
    <div className={`family-live${on ? ' on' : ''}`} style={layout.wrap} aria-hidden="true">
      <video
        ref={ref}
        src={LIVE[side].src}
        style={layout.video}
        muted
        loop
        playsInline
        preload="none"
        disablePictureInPicture
        onPlaying={() => setOn(true)}
      />
    </div>
  );
}

/* Ảnh sống chỉ cho desktop, và không khi khách bật giảm chuyển động / tiết kiệm dữ liệu */
function liveAllowed() {
  if (mqMatches('(prefers-reduced-motion: reduce)')) return false;
  return !(typeof navigator !== 'undefined' && navigator.connection && navigator.connection.saveData);
}

export default function Family({ side, config, siteText = {} }) {
  const isGroom = side === 'groom';
  const [members, setMembers] = useState([]);
  const { isPhone } = useViewport();
  // Tablet / máy gập (bố cục điện thoại, ảnh vòm đúng 3:4): cũng có ảnh sống + khung hoa (styles/tablet.css).
  // Dọc: vòm vốn đã 3:4. Ngang (01/12, iPhone Duo mở): vòm thu về 3:4, cao bằng khối chữ (đo bên dưới).
  const tabFx = useMediaQuery(TAB_FX_QUERY) && isPhone;
  const tabLand = useMediaQuery(TAB_LANDSCAPE_QUERY) && tabFx;
  // Điện thoại dọc (01/12, chủ thiệp chọn B3 trong docs/family-frame-phone): khung hoa thưa (trim), ảnh vòm 300px
  const phonePortrait = useMediaQuery(PHONE_PORTRAIT_QUERY) && isPhone && !tabFx;
  const sectionRef = useRef(null);

  // Tablet / máy gập ngang: bề rộng cột ảnh = 3/4 chiều cao (từ mép trên ảnh tới đáy khối chữ), ghi thành
  // % bề rộng .family-inner → --fam-pw. Đo bằng getBoundingClientRect cả hai phía nên không phụ thuộc
  // mức zoom của mục (sections.css --tabL-z). Ảnh hẹp lại → khối chữ rộng ra, thấp đi → đo lại (hội tụ).
  useEffect(() => {
    const sec = sectionRef.current;
    if (!tabLand || !sec) return undefined;
    const inner = sec.querySelector('.family-inner');
    const text = sec.querySelector('.family-text');
    const photo = sec.querySelector('.family-photo');
    if (!inner || !text || !photo) return undefined;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const t = text.getBoundingClientRect();
      const p = photo.getBoundingClientRect();
      const w = inner.getBoundingClientRect().width;
      const h = t.bottom - p.top;
      if (w > 0 && h > 0) {
        const pct = ((h * 0.75) / w) * 100;
        const prev = parseFloat(sec.style.getPropertyValue('--fam-pw')) || 0;
        if (Math.abs(pct - prev) > 0.05) sec.style.setProperty('--fam-pw', `${pct.toFixed(2)}%`);
      }
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(measure); };
    const ro = new ResizeObserver(queue);
    ro.observe(text);
    ro.observe(inner);
    queue();
    return () => { ro.disconnect(); cancelAnimationFrame(raf); sec.style.removeProperty('--fam-pw'); };
  }, [tabLand]);

  useEffect(() => {
    supabase
      .from('family_members')
      .select('*')
      .eq('side', side)
      .order('sort_order')
      .then(({ data }) => {
        if (data && data.length > 0) setMembers(data);
      })
      .catch(() => {});
  }, [side]);

  // Desktop: chiều sâu khi cuộn — ảnh trôi chậm hơn khung (--py), cột chữ trôi ngược rất nhẹ (--ty)
  useEffect(() => {
    const el = sectionRef.current;
    if (isPhone || !el || mqMatches('(prefers-reduced-motion: reduce)')) return undefined;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200) return;
      const p = Math.max(-1, Math.min(1, (r.top + r.height / 2 - innerHeight / 2) / (innerHeight / 2 + r.height / 2)));
      el.style.setProperty('--py', `${(p * 18).toFixed(2)}px`);
      el.style.setProperty('--ty', `${(p * -10).toFixed(2)}px`);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
      el.style.removeProperty('--py');
      el.style.removeProperty('--ty');
    };
  }, [isPhone]);

  const bio = isGroom ? siteText.groom_bio : siteText.bride_bio;
  const hometown = isGroom ? siteText.groom_hometown : siteText.bride_hometown;
  const photoLabel = isGroom ? 'Chân dung chú rể' : 'Chân dung cô dâu';
  const storagePath = isGroom ? 'portraits/groom.jpg' : 'portraits/bride.jpg';
  const name = (isGroom ? config.groomName : config.brideName) || '';

  const rows = [
    ...members.map((m) => ({ key: m.id ?? m.role_label, role: m.role_label, name: m.name_vi })),
    ...(hometown ? [{ key: 'hometown', role: 'Quê quán', name: hometown }] : []),
  ];

  return (
    <section ref={sectionRef} className={`family ${isGroom ? 'groom' : 'bride'}`} id={isGroom ? 'groom' : 'bride'}>
      <div className="family-inner" data-sp="">
        {/* data-dv: desktop cho chữ hiện dần khi cuộn tới (DeskMotion gắn data-in) */}
        <div className="family-text rv" data-rv data-dv="">
          <span className="eyebrow" data-sp="">
            {isGroom ? 'Nhà trai · Groom’s family' : 'Nhà gái · Bride’s family'}
          </span>
          <h2 className="family-name" data-sp="">
            <em>{isGroom ? 'Chú rể' : 'Cô dâu'}</em>
            {/* Từng chữ một ô có mép che: desktop cho tên trồi lên lần lượt. Điện thoại không đổi gì. */}
            {name.split(' ').map((w, i, all) => (
              <span key={i}>
                <span className="fw" style={{ '--i': i }}><span>{w}</span></span>
                {i < all.length - 1 ? ' ' : ''}
              </span>
            ))}
          </h2>
          {bio && <p className="family-bio" data-sp="">{bio}</p>}
          {rows.length > 0 && (
            <div className="family-list">
              {rows.map((r, i) => (
                <div key={r.key} className="family-row" data-sp="" style={{ '--r': i }}>
                  <span className="family-role">{r.role}</span>
                  <span className="family-person">{r.name}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="family-photo rv" data-rv>
          <div className="family-photo-frame" data-sp="">
            <MediaImage
              storagePath={storagePath}
              label={photoLabel}
              alt={photoLabel}
            />
            {(!isPhone || tabFx) && liveAllowed() && <FamilyLive side={side} storagePath={storagePath} phone={isPhone} />}
          </div>
          {/* Desktop: khung hoa màu nước mọc theo tay cuộn (FamilyFrame) */}
          {(!isPhone || tabFx || phonePortrait) && <FamilyFrame side={side} trim={phonePortrait} />}
          {/* <b> bên trong: chuyển động viết tay clip phần tử con (clip chính nó thì IntersectionObserver không thấy) */}
          <span className="family-sig" data-dv="" data-sp=""><b>{isGroom ? 'H' : 'M'}</b></span>
          {/* Desktop: chữ ký H/M nổi trên ảnh (desktop.css). Ẩn ở điện thoại. */}
          <span className="d-sig" aria-hidden="true" data-dv=""><b>{isGroom ? 'H' : 'M'}</b></span>
        </div>
      </div>
    </section>
  );
}
