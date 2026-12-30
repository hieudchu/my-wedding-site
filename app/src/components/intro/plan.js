import { mqMatches, PHONE_QUERY } from '../../hooks/useViewport';

/**
 * Quyết định một lần lúc tải trang: có chiếu intro không, khổ nào, file nào.
 * Kết quả nhớ ở cấp module: StrictMode gọi hàm khởi tạo state hai lần, lần hai sẽ thấy cờ "đã xem" vừa ghi.
 */

const SEEN_KEY = 'hm-intro-seen';
// Đổi số phiên bản của khổ nào khi thay file của khổ đó (mp4/jpg cache 1 ngày + 7 ngày SWR).
const VER = { portrait: '20261125v7', landscape: '20261121v6', desktop: '20261125v7' }; // v7: chớp trắng 3,8 s dịu hơn (full*.mp4)
const VER_JOIN = '20261121v6'; // poster-join.jpg (khung JOIN của video = lòng phong bì lần đầu)
const SECTIONS = ['groom', 'bride', 'details', 'timeline', 'rsvp'];
const ADULT_PATH = /^\/(adult|thiep-moi|kinh-moi)(\/|$)/;
/** Độ dài video và giây bắt đầu sau phong bì (1,2 s đầu là màn tối — phong bì thay nó). */
export const DUR_S = 12.9;
export const JOIN_S = 1.2;

function pickKind() {
  if (!mqMatches(PHONE_QUERY)) return 'desktop';
  return window.innerWidth > window.innerHeight ? 'landscape' : 'portrait';
}

function readSeen() {
  try { return window.localStorage.getItem(SEEN_KEY) === '1'; } catch { return false; }
}
const FORCE_KEY = 'hm-intro-force';
/** Lần tải "/" tới (kể cả ở tab mới — localStorage dùng chung giữa các tab) xem intro như khách mới, một lần. */
export function forceFullIntro() {
  try { window.localStorage.setItem(FORCE_KEY, '1'); } catch { /* chế độ riêng tư: thôi */ }
}
function takeForce() {
  try {
    const on = window.localStorage.getItem(FORCE_KEY) === '1';
    if (on) window.localStorage.removeItem(FORCE_KEY);
    return on;
  } catch { return false; }
}

// Khách quét QR …/#rsvp (12/2026, chủ thiệp: "bỏ hẳn phần video đi, làm giống reload đi cho nhanh"): KHÔNG video, kể
// cả lần đầu — đi như trang gốc lúc tải lại (phong bì mở ra thẻ đỏ, hero, chữ hero) rồi tự lướt thẳng xuống phần Xác
// nhận (useQrReturn). Intro đầy đủ chỉ khi khách bấm "Xem thiệp cưới" (tab mới "/", forceFullIntro).
const QR_RETURN_KEY = 'hm-qr-return'; // sessionStorage: đang giữa lượt QR (đã bỏ #rsvp khỏi URL) — tải lại vẫn vậy
/** Lượt QR đã tới phần Xác nhận: trả #rsvp về URL (tải lại → lại đi đường này). */
export function endQrReturn() {
  try { window.sessionStorage.removeItem(QR_RETURN_KEY); } catch { /* thôi */ }
  if (window.location.hash !== '#rsvp') history.replaceState(history.state, '', `${window.location.pathname}${window.location.search}#rsvp`);
}
function qrReturnPending() {
  try { return window.sessionStorage.getItem(QR_RETURN_KEY) === '1'; } catch { return false; }
}

export function writeSeen() {
  try { window.localStorage.setItem(SEEN_KEY, '1'); } catch { /* chế độ riêng tư: bỏ qua */ }
}

function slowNetwork() {
  const c = navigator.connection;
  if (!c) return false;
  return !!c.saveData || /(^|-)2g$/.test(c.effectiveType || '');
}

let planned;
export function plan() {
  if (planned === undefined) planned = makePlan();
  return planned;
}

function makePlan() {
  if (typeof window === 'undefined') return null;
  // Trang bố mẹ (/adult, /thiep-moi…, /kinh-moi…; 08/12, chủ thiệp: "intro mở thiệp … bản không có full video ở bất cứ trường hợp
  // nào"): luôn như tải lại — phong bì mở ra thẻ đỏ trống, dấu HM, rồi vào trang. Không bao giờ video cưới, không QR,
  // không ghi cờ "đã xem" của trang chính (IntroVideo). Link có neo (#xac-nhan…): không intro.
  const adult = ADULT_PATH.test(window.location.pathname);
  if (window.location.pathname !== '/' && !adult) return null;
  // Link có neo (…/#details…): không intro, khách tới thẳng mục cần (useHashLanding). Riêng …/#rsvp (mã QR) xem dưới.
  const hash = decodeURIComponent(window.location.hash.slice(1));
  if (adult && hash) return null;
  // …/#rsvp (hoặc tải lại giữa lượt đó): intro như tải lại rồi tự lướt xuống
  const qrReturn = !adult && (hash === 'rsvp' || (hash === '' && qrReturnPending()));
  if (SECTIONS.includes(hash) && !qrReturn) return null;

  const kind = pickKind();
  // Giảm chuyển động / tiết kiệm dữ liệu: không phong bì, không video — ảnh thẻ đỏ rồi vào trang
  const still = mqMatches('(prefers-reduced-motion: reduce)') || slowNetwork();
  const gate = !still;
  if (qrReturn) {
    document.documentElement.dataset.qr = '';
    if (!gate) { endQrReturn(); return null; } // không phong bì: tới thẳng phần Xác nhận (useHashLanding)
    document.documentElement.dataset.qrBack = ''; // phong bì / dấu HM / chuyển cảnh nhanh hơn (globals.css, IntroGate fast)
    // Bỏ #rsvp khỏi URL suốt lượt này: trình duyệt không tự nhảy tới neo, trang đứng ở hero dưới phong bì
    try { window.sessionStorage.setItem(QR_RETURN_KEY, '1'); } catch { /* thôi */ }
    if (window.location.hash) history.replaceState(history.state, '', `${window.location.pathname}${window.location.search}`);
    // Tải lại: trình duyệt tự đưa trang về chỗ cũ (phần Xác nhận) SAU lệnh cuộn lên đầu này → khách không thấy hero
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  // Khổ ngang dùng video máy tính (16:9): một bộ clip phong bì cho cả hai khổ ngang
  const media = gate && kind === 'landscape' ? 'desktop' : kind;
  // Tải lại (chủ thiệp: chỉ một video): phong bì mở thẳng vào trang, không chiếu lại video
  // VITE_INTRO_ALWAYS=1 (chỉ bản build xem thử trên simulator, không bao giờ trên Vercel): tải lại vẫn như khách mới
  // Khách quét QR bấm "Mở thiệp cưới" trong thẻ cảm ơn (RSVP, 12/2026, mở tab mới): xem lại như khách mới — phong bì + video
  const forced = !qrReturn && !adult && takeForce();
  const seen = qrReturn || adult || (readSeen() && !forced && !(import.meta.env.DEV && /introtest=full/.test(window.location.search))
    && !import.meta.env.VITE_INTRO_ALWAYS);
  if (seen && !gate) return null;
  // Nhạc nền của trang (Nav) chờ intro xong. Đặt ngay lúc quyết định, trước mọi effect.
  document.documentElement.dataset.intro = 'on';
  const base = `/assets/intro/${media}/`;
  const V = `?v=${VER[media]}`;
  const c = navigator.connection;
  // mạng chậm (3G, hoặc Android đo được < 6 Mbit/s) → bản 720p (bản 1080p ~7 Mbit/s cho nét)
  const lite = kind !== 'desktop' && (/3g/.test(c?.effectiveType || '') || (c?.downlink > 0 && c.downlink < 6));
  return {
    kind,
    media,
    still,
    gate,
    pageReveal: gate && seen,
    qrReturn,
    adult,
    join: JOIN_S,
    dur: DUR_S,
    // Giây bắt đầu ghi thẳng vào URL (#t=): Safari iPhone bỏ qua lệnh tua bằng code khi video chưa tải
    main: `${base}${lite ? 'full-720.mp4' : 'full.mp4'}${V}#t=${JOIN_S}`,
    loop: `${base}loop.mp4${V}`,
    // Ảnh chờ = khung JOIN của đúng video sẽ phát: Safari iPhone không vẽ khung đã tua của video chưa chạy
    poster: `${base}poster-join.jpg?v=${VER_JOIN}`,
    card: `${base}poster-card.jpg${V}`,
  };
}
