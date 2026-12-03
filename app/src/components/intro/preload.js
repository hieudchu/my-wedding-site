import { useEffect, useState } from 'react';
import { plan, pickKind, qrSeen } from './plan';
import { mqMatches } from '../../hooks/useViewport';

/**
 * Tải trước clip phong bì (01/12, chủ thiệp: "lúc chạy video bị khựng do load chậm", điện thoại 5G).
 * Đo trên mạng giả lập 15 Mbit/s: clip mới bắt đầu tải sau ~0,5–0,9 s (chờ React), chia băng thông với video cưới
 * full.mp4 (11,7 MB), nhạc, ảnh chân dung / carousel; nút chạm bật lúc 1,5 s dù clip chưa có khung nào → khựng 5 lần.
 * Giờ: gọi từ main.jsx trước khi dựng trang → tải TRỌN clip vào bộ nhớ (blob, ưu tiên cao). Phong bì chỉ cho chạm khi
 * clip đã nằm hết trong máy; tài nguyên nặng khác (video cưới, ảnh mục dưới) chờ clip xong mới tải (`useIntroIdle`).
 */

export const A = '/assets/intro/envelope/';
// Đổi khi thay tệp trong envelope/. 02/12 h: open-*-w — hết vệt khi mở (bản ngang): vạt tối không còn loang / thủng, vạt
// dưới hết lốm đốm, sọc dọc mép thẻ dưới gần hết, bóng thẻ chỉ ở chỗ thẻ đã lộ sáng (alpha_w.py EVER / band_and). g: open-card-w.{webm,mp4} — hết "vệt ố" trên thẻ hero lúc mở (tải lại, máy tính):
// điểm thẻ trong bóng thành trong suốt + bóng đen thay vì điểm Kling đặc (alpha_w.py). f: bản ngang (open-*-w.webm, -wa.mp4, idle-*-w.webp, seal-*-w.webp) — dấu sáp vẽ lại
// từ start.png (nét hơn) với mép mượt, dấu cũ bị xoá trước khi dán (hết vệt tối lởm chởm quanh dấu; seal_fix.py). e: open-video.mp4 (dọc, lần đầu) — hết mảng sáng mép răng cưa cạnh mũi vạt
// trên (bake_video2.py lấp bóng liền), idle-video.jpg lấy lại từ khung đầu của clip (bản cũ còn vệt xám trên dấu sáp).
// b: open-card-w.{webm,mp4} — thẻ trong suốt, thẻ đỏ thật của trang lộ ra (alpha_w.py HOLE). a: open-card.mp4 (tải lại
// khổ dọc) mang khung đôi của thẻ hero thay viền mảnh (bake_card_frame.py). 25/11: open-video*.{mp4,webm} — vạt dưới
// hết bạc trắng (flap_fix.py); b: dấu sáp dọc không còn thấu ảnh; c: vạt trên hết nháy xám; d: bản ngang — vạt tối
// không còn trong suốt (alpha_w)
export const GV = '?v=20261202h';
// Clip nền trong suốt: Safari / iPhone / iPad đọc HEVC có alpha; trình duyệt khác WebM VP9 có alpha
export const APPLE = typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent)
  || (/Safari/.test(navigator.userAgent) && !/Chrome|Chromium|CriOS|Edg|OPR|Android/.test(navigator.userAgent)));

// Khách quét QR (qr = true): phong bì giống hệt lần đầu nhưng trong lòng in sẵn cảnh hai người ôm nhau (khung 8,75 s,
// open-qr.*), để đoạn kết qr-end chạy tiếp liền mạch. Ảnh chờ và dấu sáp dùng chung với 'video' (vạt còn đóng).
const QV = '?v=20261203r';
export function gateFiles(reveal, wide, qr = false) {
  const name = reveal ? 'card' : 'video';
  const clipName = qr ? 'qr' : name;
  const cv = qr ? QV : GV;
  return {
    idle: wide ? `${A}idle-${name}-w.webp${GV}` : `${A}idle-${name}.jpg${GV}`,
    clip: wide ? `${A}open-${clipName}-${APPLE ? 'wa.mp4' : 'w.webm'}${cv}` : `${A}open-${clipName}.mp4${cv}`,
    // dấu sáp cắt riêng từ ảnh chờ (seal_cutout.py): lúc clip đang tải nó "ấm dần" theo tiến độ (IntroGate .ig-warm)
    seal: `${A}seal-${name}${wide ? '-w' : ''}.webp${GV}`,
  };
}

// mạng quá chậm: thôi chờ, phát thẳng từ mạng như trước. 15 s (không phải 8): phong bì + dấu sáp ấm dần đã hiện sẵn,
// cắt giữa chừng thì bỏ phí phần đã tải và clip phát từ mạng sẽ khựng
const CLIP_WAIT_MS = 15000;

/**
 * Khách mở …/#rsvp (mã QR in trên thiệp, 12/2026, chủ thiệp chọn 1 + 3 + 4 của docs/qr-rsvp): không chiếu video, nhưng
 * vẫn có phong bì + dấu sáp; chạm là vạt mở ra ảnh cưới rồi tan thẳng vào phần Xác nhận (QrGate). null = không phải QR.
 */
let qrPlanned;
export function qrPlan() {
  if (qrPlanned !== undefined) return qrPlanned;
  qrPlanned = null;
  if (typeof window === 'undefined' || window.location.pathname !== '/') return null;
  if (decodeURIComponent(window.location.hash.slice(1)) !== 'rsvp') return null;
  document.documentElement.dataset.qr = ''; // khách QR, kể cả khi không có phong bì (giảm chuyển động, mạng 2G)
  if (qrSeen()) return null; // đã xem phong bì QR trên máy này: lần sau đi đường của plan() (qrReturn)
  if (mqMatches('(prefers-reduced-motion: reduce)')) return null;
  const c = navigator.connection;
  if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))) return null;
  qrPlanned = { qr: true, gate: true, pageReveal: false, kind: pickKind() };
  return qrPlanned;
}
/** Đã quét QR vào trang này (giữ suốt lượt xem: dòng tên + ngày trên phần Xác nhận, nút nổi, nút mở thiệp). */
export function cameFromQr() {
  return typeof window !== 'undefined' && document.documentElement.dataset.qr !== undefined;
}

let clipP = null; // Promise<string|null>: blob: URL của clip, null = phát từ mạng
// Tiến độ tải clip 0–1 (đọc luồng theo Content-Length; không có độ dài → ước theo thời gian, dừng ở 0,9)
let prog = 0;
const progSubs = new Set();
const setProg = (v) => {
  if (v <= prog) return;
  prog = Math.min(1, v);
  progSubs.forEach((f) => f(prog));
};
/** Nghe tiến độ tải clip (0–1); trả hàm huỷ. Gọi ngay một lần với giá trị hiện tại. */
export function onIntroProgress(f) {
  progSubs.add(f);
  f(prog);
  return () => progSubs.delete(f);
}
let idleDone = false;
const idleSubs = new Set();
function release() {
  if (idleDone) return;
  idleDone = true;
  idleSubs.forEach((f) => f());
  idleSubs.clear();
}

export function startIntroPreload() {
  if (clipP) return;
  const p = typeof window !== 'undefined' ? (plan() || qrPlan()) : null;
  if (!p || !p.gate || typeof fetch !== 'function' || typeof URL.createObjectURL !== 'function') {
    clipP = Promise.resolve(null);
    release();
    return;
  }
  const { idle, clip, seal } = gateFiles(p.pageReveal, p.kind !== 'portrait', !!p.qr);
  try {
    const im = new Image(); im.fetchPriority = 'high'; im.src = idle;
    const sl = new Image(); sl.fetchPriority = 'high'; sl.src = seal;
  } catch { /* IntroGate tự tải */ }
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const t0 = performance.now();
  let guess = 0;
  const tick = () => { // không đọc được độ dài: tiến độ ước theo thời gian (~63 % sau 2 s), không vượt 0,9
    if (guess < 0) return;
    setProg(0.9 * (1 - Math.exp(-(performance.now() - t0) / 2000)));
    guess = requestAnimationFrame(tick);
  };
  const read = async (r) => {
    if (!r.ok) return null;
    const total = +r.headers.get('content-length') || 0;
    if (!total || !r.body || !r.body.getReader) {
      guess = requestAnimationFrame(tick);
      const b = await r.blob();
      return b;
    }
    const rd = r.body.getReader();
    const parts = [];
    let got = 0;
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      parts.push(value);
      got += value.byteLength;
      setProg(got / total);
    }
    return new Blob(parts, { type: r.headers.get('content-type') || '' });
  };
  const load = fetch(clip, { priority: 'high', signal: ctl?.signal })
    .then(read)
    .then((b) => (b && b.size ? URL.createObjectURL(b) : null))
    .catch(() => null)
    .finally(() => { cancelAnimationFrame(guess); guess = -1; setProg(1); });
  const cap = new Promise((res) => setTimeout(() => { ctl?.abort(); res(null); }, CLIP_WAIT_MS));
  clipP = Promise.race([load, cap]);
  clipP.then(release, release);
}

/** blob: URL của clip phong bì, null = phát từ mạng; undefined khi còn đang tải. */
export function useIntroClip() {
  const [url, setUrl] = useState(undefined);
  useEffect(() => {
    startIntroPreload();
    let live = true;
    clipP.then((u) => { if (live) setUrl(u); });
    return () => { live = false; };
  }, []);
  return url;
}

/** true khi clip phong bì đã tải xong (hoặc không có phong bì): lúc đó mới tải video cưới, ảnh các mục dưới. */
export function useIntroIdle() {
  const [ok, setOk] = useState(idleDone);
  useEffect(() => {
    if (idleDone) { setOk(true); return undefined; }
    const f = () => setOk(true);
    idleSubs.add(f);
    return () => idleSubs.delete(f);
  }, []);
  return ok;
}

/** Lớp intro rời đi (hoặc bị tắt trong admin): thôi giữ các tài nguyên khác. */
export const releaseIntroAssets = release;
