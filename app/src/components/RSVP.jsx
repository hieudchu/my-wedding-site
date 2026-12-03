import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { formatDateParts } from '../lib/config';
import { formatVNPhone, toE164VN, GUEST_OPTIONS, guestLabel } from '../lib/phone';
import { mqMatches, PHONE_QUERY, FX_PHONE_QUERY, useMediaQuery, useViewport } from '../hooks/useViewport';
import { newToken, loadLocal, saveLocal, loadCookie, saveCookie } from '../lib/editToken';
import ScriptName from './ScriptName';
import { cameFromQr } from './intro/preload';
import { forceFullIntro } from './intro/plan';

const WISH_MAX = 500;

/**
 * Desktop (2026-11-30, chủ nhà duyệt docs/rsvp-fx): phần đầu vẽ theo tay cuộn, giống thiệp mời.
 * Hai vạch vàng quanh ❖ dài ra từ giữa, "Quý khách!" được viết dần từ trái sang, đoạn mời hiện
 * theo sau; hai nhánh hoa màu nước (public/assets/rsvp/sprig.webp, fal Nano Banana Pro, cùng bảng
 * màu khung ảnh Gia đình) mọc từ gốc lên hai bên thẻ. Cuộn lên thì thu lại. Mỗi chi tiết đi từ
 * A·vh lên B·vh, tiến độ đuổi theo vị trí cuộn 0,12 mỗi khung hình. Giảm chuyển động: đứng yên.
 */
function useRsvpScrub(sectionRef, on) {
  useEffect(() => {
    const sec = sectionRef.current;
    if (!on || !sec || mqMatches('(prefers-reduced-motion: reduce)')) return undefined;
    const clamp = (x) => Math.max(0, Math.min(1, x));
    const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x));
    const seg = (q, a, b) => ease((q - a) / (b - a));
    const items = [];
    const track = (el, A, B, paint) => { if (el) items.push({ el, A, B, paint, cur: 0 }); };
    const orn = sec.querySelector('.d-rsvp-orn');
    if (orn) {
      const [r1, mark, r2] = orn.children;
      track(orn, 0.95, 0.6, (q) => {
        const m = seg(q, 0, 0.35);
        mark.style.opacity = m;
        mark.style.transform = `scale(${0.4 + 0.6 * m}) rotate(${-45 * (1 - m)}deg)`;
        const r = seg(q, 0.2, 1);
        r1.style.transform = `scaleX(${r})`;
        r2.style.transform = `scaleX(${r})`;
      });
    }
    const head = sec.querySelector('.rsvp-inner > .rv');
    const h2 = head?.querySelector('h2');
    if (h2) {
      const eb = head.querySelector('.eyebrow');
      const plain = [...h2.querySelectorAll('.h-a')];
      const em = h2.querySelector('em');
      const lede = head.querySelector('.rsvp-lede');
      track(h2, 0.9, 0.45, (q) => {
        if (eb) eb.style.opacity = seg(q, 0, 0.3);
        const a = seg(q, 0.05, 0.45);
        plain.forEach((p) => { p.style.opacity = a; p.style.filter = a > 0.999 ? '' : `blur(${(4 * (1 - a)).toFixed(2)}px)`; });
        if (em) em.style.clipPath = `inset(-30% ${(105 - 115 * seg(q, 0.3, 0.85)).toFixed(1)}% -30% -10%)`;
        if (lede) { const l = seg(q, 0.55, 1); lede.style.opacity = l; lede.style.transform = `translateY(${(14 * (1 - l)).toFixed(1)}px)`; }
      });
    }
    const sprigs = [...sec.querySelectorAll('.d-rsvp-sprig')];
    track(sprigs[0], 1.05, 0.25, (q) => {
      // mọc từ gốc lên: mặt nạ một dải mềm đi từ dưới lên trên
      const g = seg(q, 0, 1) * 118 - 12;
      const m = `linear-gradient(to top, #000 ${g.toFixed(1)}%, transparent ${(g + 14).toFixed(1)}%)`;
      sprigs.forEach((s) => { s.style.webkitMaskImage = m; s.style.maskImage = m; s.style.opacity = seg(q, 0, 0.15); });
    });
    let raf = 0;
    const tick = () => {
      raf = 0;
      const vh = window.innerHeight;
      let moving = false;
      items.forEach((it) => {
        const r = it.el.getBoundingClientRect();
        if (!r.height && !r.width) return; // nhánh hoa bị ẩn ở màn hẹp
        const goal = clamp((it.A * vh - r.top) / ((it.A - it.B) * vh));
        const d = goal - it.cur;
        it.cur = Math.abs(d) < 0.0008 ? goal : it.cur + d * 0.12;
        if (it.cur !== goal) moving = true;
        it.paint(it.cur);
      });
      if (moving) raf = requestAnimationFrame(tick);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    sec.setAttribute('data-scrub', '');
    kick();
    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', kick);
    return () => {
      window.removeEventListener('scroll', kick);
      window.removeEventListener('resize', kick);
      cancelAnimationFrame(raf);
      sec.removeAttribute('data-scrub');
    };
  }, [sectionRef, on]);
}

/**
 * Desktop: form mở ra theo chiều cao (grid 0fr → 1fr) và khép lại êm khi đổi thẻ — form cũ được
 * giữ thêm 0,75 s để kịp khép. `on` = false (điện thoại, hoặc vừa gửi xong để phong thư bay ngay)
 * → hiện/ẩn tức thì như trước. CSS: desktop.css "7b".
 */
function Fold({ open, on, children }) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  const last = useRef(children);
  if (open) last.current = children;
  useEffect(() => {
    if (open) {
      setMounted(true);
      let r2 = 0;
      const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setShown(true)); });
      return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
    }
    setShown(false);
    const t = setTimeout(() => setMounted(false), 750);
    return () => clearTimeout(t);
  }, [open]);
  if (!on) return open ? children : null;
  if (!open && !mounted) return null;
  return (
    <div className={`rsvp-fold${shown && open ? ' open' : ''}`} aria-hidden={open ? undefined : true} inert={open ? undefined : ''}>
      <div className="rsvp-fold-in">{open ? children : last.current}</div>
    </div>
  );
}

/** Viền nhũ tự vẽ quanh thẻ khi rê chuột (desktop). Kích thước khung đo bằng ResizeObserver. */
function Gild() {
  const ref = useRef(null);
  useEffect(() => {
    const svg = ref.current;
    const card = svg?.parentElement;
    if (!card || typeof ResizeObserver === 'undefined') return undefined;
    const rect = svg.firstChild;
    const fit = () => {
      rect.setAttribute('width', Math.max(0, card.offsetWidth - 12));
      rect.setAttribute('height', Math.max(0, card.offsetHeight - 12));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(card);
    return () => ro.disconnect();
  }, []);
  return (
    <svg ref={ref} className="d-gild" aria-hidden="true" focusable="false">
      <rect x="6" y="6" rx="15" pathLength="1" />
    </svg>
  );
}

/** Mực loang từ đúng chỗ bấm: ghi toạ độ (%) vào --x/--y của thẻ. Bàn phím → giữa thẻ. */
const inkAt = (e) => {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  const kb = !e.clientX && !e.clientY;
  el.style.setProperty('--x', kb ? '50%' : `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
  el.style.setProperty('--y', kb ? '50%' : `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
};

/**
 * Video lặp "sắp về chung một nhà" (4 giây, không tiếng, 2,1 MB). Tranh couple.jpg làm poster:
 * hiện ngay, và là thứ khách thấy khi video không chạy được (iPhone chế độ tiết kiệm pin,
 * người bật giảm chuyển động). preload="none" + chỉ tải/phát khi sắp cuộn tới, dừng khi
 * ra khỏi màn — khách không cuộn tới RSVP không tốn 2 MB.
 */
function CoupleLoop({ alt }) {
  const ref = useRef(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    v.muted = true; // React không ghi thuộc tính muted vào HTML; iOS cần nó để tự phát
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => {});
        else v.pause();
      },
      { rootMargin: '300px 0px' }
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return (
    <video
      ref={ref}
      className="rsvp-couple"
      src="/assets/rsvp/couple-loop.mp4"
      poster="/assets/rsvp/couple.jpg"
      width="1400"
      height="1044"
      muted
      loop
      playsInline
      preload="none"
      disablePictureInPicture
      aria-label={alt}
    />
  );
}


const NOTE_MAX = 300;

/**
 * Xác nhận tham dự. Dùng chung cho MỌI màn hình, kể cả desktop.
 *
 * Hai nút lớn loại trừ nhau; bấm lại nút đang chọn thì đóng phần đang mở mà vẫn
 * giữ nội dung đã gõ. Thứ tự DOM: nút Đồng ý → form → thẻ cảm ơn (yes) →
 * nút Gửi lời chúc → ô lời chúc → thẻ cảm ơn (no), để mỗi phần mở ra ngay dưới
 * nút của nó.
 *
 * "Đồng ý tham dự" ghi vào bảng `rsvps`; "Gửi lời chúc" ghi vào bảng `wishes`.
 * Cả hai form đều bắt buộc họ tên, và dùng CHUNG một ô tên: khách gõ tên ở form này
 * rồi đổi sang form kia thì không phải gõ lại.
 *
 * Ô nhập cao 56px và chữ 17px: dưới 16px là iOS Safari tự phóng to trang mỗi lần
 * khách bấm vào ô.
 *
 * Khách đổi ý (2026-11-18): máy giữ mã sửa (lib/editToken.js) — xác nhận ở localStorage
 * 'hm-rsvp', lời chúc ở cookie 'hm_wish'. Gửi lại → rpc guest_rsvp_save / wish_save SỬA dòng cũ.
 * Mở lại trang thì form điền sẵn, nút thành "Cập nhật". Số điện thoại là duy nhất: trùng với
 * xác nhận của người khác → báo ngay dưới ô (rpc rsvp_phone_taken) và chặn nút gửi.
 */
/** Lỗi do trigger chống spam trong database (raise 'rate_limited'). */
const isRateLimited = (err) => err?.code === 'P0001' && err?.message === 'rate_limited';
/** Số điện thoại đã có trong xác nhận của người khác (unique index rsvps_guest_phone_uq). */
const isPhoneTaken = (err) => err?.code === 'P0001' && err?.message === 'phone_taken';
const RSVP_KEY = 'hm-rsvp';
const WISH_KEY = 'hm_wish';

export default function RSVP({ config, siteText = {} }) {
  // Lần gửi trước trên máy này (đọc một lần)
  const [savedRsvp] = useState(() => loadLocal(RSVP_KEY));
  const [savedWish] = useState(() => loadCookie(WISH_KEY));
  const rsvpToken = useRef(savedRsvp?.t || null);
  const wishToken = useRef(savedWish?.t || null);
  const [rsvpDone, setRsvpDone] = useState(Boolean(savedRsvp));
  const [wishDone, setWishDone] = useState(Boolean(savedWish));
  const [phoneTaken, setPhoneTaken] = useState(false);

  const [mode, setMode] = useState(null);
  const [name, setName] = useState(savedRsvp?.name || savedWish?.name || '');
  const [guests, setGuests] = useState(savedRsvp?.guests || '');
  const [side, setSide] = useState(savedRsvp?.side || ''); // 'groom' | 'bride' — khách nhà trai / nhà gái
  const [phone, setPhone] = useState(savedRsvp?.phone || '');
  const [note, setNote] = useState(savedRsvp?.note || '');
  const [wish, setWish] = useState(savedWish?.wish || '');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  // Database chặn vì gửi quá nhiều lần (trigger guard_guest_submit, migration
  // 20261111000400) → không hiện lời cảm ơn, mà nhắc khách thử lại sau.
  const [limited, setLimited] = useState(false);

  const parts = formatDateParts(config.weddingDate);
  const [qr] = useState(cameFromQr);

  const picksRef = useRef(null);
  const sectionRef = useRef(null);
  const { isPhone } = useViewport();
  // Tablet / máy gập (bố cục điện thoại trên màn lớn): mực loang, form mềm, viền nhũ (styles/tablet.css)
  const tabFx = useMediaQuery(FX_PHONE_QUERY) && isPhone; // tablet / máy gập + điện thoại dọc
  const fx = !isPhone || tabFx;
  useRsvpScrub(sectionRef, !isPhone);
  // Tải sẵn poster của tranh trong thẻ cảm ơn để thẻ hiện đúng ngay khi gửi
  useEffect(() => { const img = new Image(); img.src = '/assets/rsvp/couple.jpg'; }, []);

  // Giữ chiều cao khung khi form đổi sang thẻ cảm ơn → phần dưới không bị xô lên/xuống.
  // Bấm lại một nút thì nhả ra.
  // Chỉ desktop: điện thoại kéo thẳng tới thẻ cảm ơn (effect dưới), giữ chiều cao form dài
  // ở đó chỉ để lại một khoảng trống lớn dưới thẻ.
  const holdHeight = () => {
    const el = picksRef.current;
    if (el && !mqMatches(PHONE_QUERY)) el.style.minHeight = `${el.offsetHeight}px`;
  };
  const releaseHeight = () => { const el = picksRef.current; if (el) el.style.minHeight = ''; };

  // Lời chúc có sẵn cho khách muốn gửi nhanh, không phải gõ.
  const presetWish = `Chúc ${config.groomShort} & ${config.brideShort} trăm năm hạnh phúc, mãi bên nhau yêu thương và đầm ấm!`;

  // Bấm lại nút đang chọn → đóng form / thẻ cảm ơn (nội dung đã điền vẫn giữ nếu mở lại)
  const pickYes = (e) => { if (e) inkAt(e); releaseHeight(); setSent(false); setLimited(false); setMode((m) => (m === 'yes' ? null : 'yes')); };
  const pickNo = (e) => { if (e) inkAt(e); releaseHeight(); setSent(false); setLimited(false); setMode((m) => (m === 'no' ? null : 'no')); };

  // Số điện thoại đủ số → hỏi database đã có ai xác nhận bằng số này chưa (trừ chính máy này)
  useEffect(() => {
    setPhoneTaken(false);
    const e164 = toE164VN(phone);
    if (!e164 || mode !== 'yes') return undefined;
    let live = true;
    const t = setTimeout(async () => {
      try {
        const { data, error } = await supabase.rpc('rsvp_phone_taken', { p_phone_e164: e164, p_token: rsvpToken.current });
        if (live && !error) setPhoneTaken(Boolean(data));
      } catch { /* mạng lỗi: để lúc gửi database chặn */ }
    }, 400);
    return () => { live = false; clearTimeout(t); };
  }, [phone, mode]);

  const submit = async () => {
    if (sending || !name.trim() || phoneTaken) return;
    setSending(true);
    // Cột khớp schema THẬT của bảng `rsvps` (xem migration
    // supabase/migrations/20261110000000_rsvp_form_v3_and_rls.sql):
    //   guest_count là SỐ NGUYÊN đã có sẵn → "Trên 10 người" lưu 10 + cờ guests_over_10
    //   ô "Ghi chú" dùng lại cột `message` đã có, không tạo cột `note` trùng nghĩa
    if (!rsvpToken.current) rsvpToken.current = newToken();
    const rec = { t: rsvpToken.current, name: name.trim().slice(0, 120), side, guests, phone: phone.trim(), note: note.trim().slice(0, NOTE_MAX) };
    try {
      const { error } = await supabase.rpc('guest_rsvp_save', {
        p_token: rec.t,
        p_name: rec.name,
        p_side: side || null,
        p_guest_count: guests ? (guests === '10+' ? 10 : parseInt(guests, 10)) : null,
        p_over_10: guests === '10+',
        p_phone: rec.phone || null,
        p_phone_e164: toE164VN(phone),
        p_message: rec.note || null,
      });
      if (error) throw error;
      saveLocal(RSVP_KEY, rec);
      setRsvpDone(true);
    } catch (err) {
      if (isRateLimited(err)) { setSending(false); setLimited(true); return; }
      if (isPhoneTaken(err)) { setSending(false); setPhoneTaken(true); return; }
      // Không chặn khách lại vì lỗi mạng — vẫn hiện lời cảm ơn, nhưng ghi log
      // để chủ nhà còn lần ra được khi đối soát danh sách.
      console.error('[rsvp] insert failed', err);
    }
    setSending(false);
    setLimited(false);
    holdHeight();
    setSent(true);
  };

  const sendWish = async (text, isPreset = false) => {
    const msg = (text || '').trim().slice(0, WISH_MAX);
    const who = name.trim().slice(0, 120);
    if (sending || !msg || !who) return;
    setSending(true);
    if (!wishToken.current) wishToken.current = newToken();
    try {
      const { error } = await supabase.rpc('wish_save', { p_token: wishToken.current, p_name: who, p_message: msg, p_preset: isPreset });
      if (error) throw error;
      saveCookie(WISH_KEY, { t: wishToken.current, name: who, wish: isPreset ? '' : msg });
      setWishDone(true);
    } catch (err) {
      if (isRateLimited(err)) { setSending(false); setLimited(true); return; }
      console.error('[wish] insert failed', err);
    }
    setSending(false);
    setLimited(false);
    holdHeight();
    setSent(true);
  };

  const headingText = siteText.rsvp_heading || 'Trân trọng cảm ơn Quý khách!';
  const headingParts = headingText.split(/(Quý khách!)/);

  // Điện thoại: form dài, khách bấm gửi ở đáy form → kéo nhẹ lên để thấy phong thư + thẻ cảm ơn
  // (chỉ khi đầu thẻ đã trôi khỏi màn). Desktop form ngắn, giữ nguyên chỗ (handoff desktop).
  useEffect(() => {
    if (!sent || !mqMatches(PHONE_QUERY)) return;
    const el = picksRef.current?.querySelector('.d-env, .rsvp-thanks');
    if (!el) return;
    const top = el.getBoundingClientRect().top;
    if (top < 80) {
      const smooth = !mqMatches('(prefers-reduced-motion: reduce)');
      window.scrollTo({ top: window.scrollY + top - 84, behavior: smooth ? 'smooth' : 'auto' });
    }
  }, [sent]);

  const showForm = mode === 'yes' && !sent;
  const showThanks = sent;

  // Phong thư gập lại rồi tan ngay tại chỗ thẻ cảm ơn sắp hiện (desktop.css / mobile.css)
  const envelope = (
    <div className="d-env" aria-hidden="true">
      <div className="d-env-box">
        <div className="d-env-back" />
        <div className="d-env-letter"><span>Hiếu &amp; Minh</span></div>
        <div className="d-env-front" />
        <div className="d-env-flap" />
      </div>
    </div>
  );

  const limitNote = limited && (
    <p role="alert" style={{ margin: '14px 0 0', textAlign: 'center', color: 'var(--red)', fontSize: 16, lineHeight: 1.5 }}>
      Quý khách đã gửi nhiều lần liên tiếp. Kính mong Quý khách vui lòng thử lại sau ít phút.
    </p>
  );

  // Nút sửa: khách QR thì đứng cạnh "Mở thiệp cưới", khách khác đứng một mình như cũ
  const editBtn = (
    <button type="button" className="rsvp-edit" onClick={() => { releaseHeight(); setSent(false); }}>
      {mode === 'no' ? 'Sửa lời chúc' : 'Sửa lại xác nhận'}
    </button>
  );

  // Thẻ cảm ơn: hiện ngay dưới nút mà khách đã chọn.
  const thanksCard = (
    <div className="rsvp-thanks">
      <div className="check">✓</div>
      <p className="title">
        {mode === 'no' ? 'Chân thành cảm ơn Quý khách!' : 'Đã nhận xác nhận của Quý khách!'}
      </p>
      <p className="body">
        {mode === 'no'
          ? <>Chúng em rất tiếc vì không được đón tiếp Quý khách và gia đình trong ngày vui này.{' '}<br className="d-br" />Xin chân thành cảm ơn những lời chúc tốt đẹp Quý khách đã gửi đến chúng em.</>
          : `Chúng em đã ghi nhận sự tham dự của Quý khách${guests ? ` (${guestLabel(guests).toLowerCase()})` : ''}. Hai gia đình xin trân trọng cảm ơn và rất mong được đón tiếp Quý khách.`}
      </p>
      <p className="see-you">
        {mode === 'no'
          ? 'Kính chúc Quý khách và gia đình mọi điều tốt lành!'
          : `Hẹn gặp Quý khách ngày ${parts.dd}.${parts.mm}.${parts.yyyy}`}
      </p>
      {/* Tranh "sắp về chung một nhà" (video lặp, poster couple.jpg) nằm trong thẻ cảm ơn */}
      <figure className="rsvp-thanks-art">
        <CoupleLoop alt={`Tranh minh hoạ ${config.groomShort} và ${config.brideShort} bên bờ biển`} />
      </figure>
      {/* Khách quét QR (12/2026): điền xong mời mở thiệp đầy đủ ở TAB MỚI, trang gốc như khách mới (phong bì + video
          mở đầu + nhạc); tab này giữ nguyên phần Xác nhận. Hai nút cùng một hàng, bằng nhau (chủ thiệp chọn kiểu A) */}
      {qr ? (
        <div className="rsvp-thanks-actions">
          {editBtn}
          <a className="rsvp-open-card" href="/" target="_blank" rel="noopener" onClick={forceFullIntro}>
            Xem trọn thiệp <span aria-hidden="true">▸</span>
          </a>
        </div>
      ) : editBtn}
    </div>
  );

  return (
    <section className="rsvp" id="rsvp" ref={sectionRef}>
      {!isPhone && (
        <div className="d-rsvp-orn" aria-hidden="true"><span className="rule" /><span className="mark">❖</span><span className="rule" /></div>
      )}
      <div className="rsvp-inner">
        {!isPhone && (
          <>
            <div className="d-rsvp-sprig l" aria-hidden="true" />
            <div className="d-rsvp-sprig r" aria-hidden="true" />
          </>
        )}
        <div className="rv" data-rv>
          {/* Khách quét QR (docs/qr-rsvp ý 1): tới phần Xác nhận là thấy ngay tên hai người + ngày cưới */}
          {qr && (
            <div className="rsvp-qr-head">
              <span className="s"><ScriptName short={config.groomShort} /> <em>&amp;</em> <ScriptName short={config.brideShort} /></span>
              <span className="d">{parts.dd} · {parts.mm} · {parts.yyyy}</span>
            </div>
          )}
          <span className="eyebrow">{siteText.rsvp_eyebrow || 'Xác nhận tham dự'}</span>
          <h2>
            {headingParts.length > 1
              ? headingParts.map((p, i) => (p === 'Quý khách!' ? <em key={i} style={{ whiteSpace: 'nowrap' }}>{p}</em> : p && <span key={i} className="h-a">{p}</span>))
              : <span className="h-a">{headingText}</span>}
          </h2>
          <p className="rsvp-lede">{siteText.rsvp_paragraph}</p>
        </div>

        {/* data-rv đặt ở KHUNG, không đặt trên từng nút: nút đổi className khi bấm
            → React ghi đè mất class .rv-in → nút biến mất. */}
        <div className="rsvp-picks" data-rv data-dv="20" ref={picksRef}>
          <button
            className={`pick-card pick-yes ${mode === 'yes' ? 'active' : ''}`}
            onClick={pickYes}
            aria-pressed={mode === 'yes'}
          >
            {fx && <Gild />}
            <img className="pick-heart" src="/assets/rsvp/heart.png" width="46" height="46" alt="" aria-hidden="true" />
            <span className="title">{siteText.rsvp_attend_yes || 'Đồng ý tham dự'}</span>
            <span className="sub">{rsvpDone ? 'Đã xác nhận · bấm để sửa' : (siteText.rsvp_attend_yes_sub || 'Chúng tôi sẽ đến')}</span>
          </button>

          <Fold open={showForm} on={fx && !sent}>
            <div className="rsvp-form">
              <div className="rsvp-fields">
                <label className="rsvp-field full">
                  <span>Họ và tên</span>
                  <input
                    type="text"
                    value={name}
                    placeholder="Nguyễn Văn A"
                    autoComplete="name"
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </label>

                <div className="rsvp-field full" role="radiogroup" aria-label="Khách mời của">
                  <span>Khách mời của</span>
                  <div className="rsvp-side">
                    {[['groom', 'Nhà trai'], ['bride', 'Nhà gái']].map(([v, label]) => (
                      <button
                        key={v}
                        type="button"
                        role="radio"
                        aria-checked={side === v}
                        className={`rsvp-side-btn ${side === v ? 'on' : ''}`}
                        onClick={() => setSide(v)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="rsvp-field">
                  <span>Số người tham dự</span>
                  <select
                    className={guests ? '' : 'is-empty'}
                    value={guests}
                    onChange={(e) => setGuests(e.target.value)}
                  >
                    <option value="" disabled>Chọn số người</option>
                    {GUEST_OPTIONS.map((v) => (
                      <option key={v} value={v}>{guestLabel(v)}</option>
                    ))}
                  </select>
                </label>

                <label className="rsvp-field">
                  <span>Số điện thoại liên hệ</span>
                  <input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={phone}
                    placeholder="0912 345 678"
                    maxLength={16}
                    onChange={(e) => setPhone(formatVNPhone(e.target.value))}
                    aria-invalid={phoneTaken || undefined}
                    aria-describedby={phoneTaken ? 'rsvp-phone-taken' : undefined}
                  />
                  {phoneTaken && (
                    <small id="rsvp-phone-taken" className="rsvp-phone-taken" role="alert">
                      Số điện thoại này đã được xác nhận tham dự.
                    </small>
                  )}
                </label>

                <label className="rsvp-field full">
                  <span>Ghi chú</span>
                  <textarea
                    className="rsvp-note"
                    value={note}
                    rows={3}
                    maxLength={NOTE_MAX}
                    placeholder="Gia đình có em bé"
                    onChange={(e) => setNote(e.target.value.slice(0, NOTE_MAX))}
                  />
                </label>
              </div>

              <button className="rsvp-submit" onClick={submit} disabled={sending || !name.trim() || phoneTaken}>
                {sending ? 'Đang gửi…' : rsvpDone ? 'Cập nhật xác nhận' : 'Xác nhận tham dự'}
              </button>
              {limitNote}

              <p className="rsvp-invite">Trân trọng kính mời</p>
              <p className="rsvp-quote">
                “Sự hiện diện của Quý khách và gia đình là niềm hạnh phúc lớn nhất trong ngày trọng đại của chúng em.”
              </p>
            </div>
          </Fold>

          {showThanks && mode === 'yes' && <>{envelope}{thanksCard}</>}

          <button
            className={`pick-card pick-no ${mode === 'no' ? 'active' : ''}`}
            onClick={pickNo}
            aria-pressed={mode === 'no'}
          >
            {fx && <Gild />}
            <img className="pick-letter" src="/assets/rsvp/envelope.png?v=2" width="62" height="62" alt="" aria-hidden="true" />
            <span className="title">{siteText.rsvp_attend_no || 'Gửi lời chúc'}</span>
            <span className="sub">{wishDone ? 'Đã gửi lời chúc · bấm để sửa' : (siteText.rsvp_attend_no_sub || 'Không thể tham dự')}</span>
          </button>

          <Fold open={mode === 'no' && !sent} on={fx && !sent}>
            <div className="rsvp-form rsvp-wish">
              <div className="rsvp-fields">
                <label className="rsvp-field full">
                  <span>Họ và tên</span>
                  <input
                    type="text"
                    value={name}
                    placeholder="Nguyễn Văn A"
                    autoComplete="name"
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </label>
                <label className="rsvp-field full">
                  <span>Lời chúc gửi cô dâu chú rể</span>
                  <textarea
                    value={wish}
                    rows={5}
                    maxLength={WISH_MAX}
                    placeholder="Gửi đến Hiếu &amp; Minh đôi lời chúc mừng…"
                    onChange={(e) => setWish(e.target.value.slice(0, WISH_MAX))}
                  />
                </label>
              </div>
              <p className="rsvp-count" aria-live="polite">{wish.length}/{WISH_MAX}</p>
              {wishDone && <p className="rsvp-wish-again">Gửi lại sẽ thay cho lời chúc trước của Quý khách.</p>}

              <button className="rsvp-submit" onClick={() => sendWish(wish)} disabled={sending || !name.trim() || !wish.trim()}>
                {sending ? 'Đang gửi…' : wishDone ? 'Cập nhật lời chúc' : 'Gửi'}
              </button>
              <button
                className="rsvp-submit rsvp-submit--ghost"
                onClick={() => sendWish(presetWish, true)}
                disabled={sending || !name.trim()}
              >
                Gửi form sẵn
              </button>
              {limitNote}
            </div>
          </Fold>

          {showThanks && mode === 'no' && <>{envelope}{thanksCard}</>}
        </div>
      </div>
    </section>
  );
}
