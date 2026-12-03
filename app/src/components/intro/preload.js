import { useEffect, useState } from 'react';
import { plan } from './plan';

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
// 03/12: open-video-w.webm / -wa.mp4 — lòng thẻ bù màu để khớp video chính lúc phong bì mờ đi (Chrome vẽ webm
// không qua chuyển gamma bt709 như video h264 → thẻ tối hơn ~9 mức; scratch fitlut, dựng lại rot_clip + alpha_w)
// 03/12 b: open-video.mp4 (dọc) — mặt chú rể ở các khung đầu là ảnh thật, không còn mặt Kling vẽ méo (bake_video2.py)
export const GV = '?v=20261203b';
// Clip nền trong suốt: Safari / iPhone / iPad đọc HEVC có alpha; trình duyệt khác WebM VP9 có alpha
export const APPLE = typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent)
  || (/Safari/.test(navigator.userAgent) && !/Chrome|Chromium|CriOS|Edg|OPR|Android/.test(navigator.userAgent)));

export function gateFiles(reveal, wide) {
  const name = reveal ? 'card' : 'video';
  return {
    idle: wide ? `${A}idle-${name}-w.webp${GV}` : `${A}idle-${name}.jpg${GV}`,
    clip: wide ? `${A}open-${name}-${APPLE ? 'wa.mp4' : 'w.webm'}${GV}` : `${A}open-${name}.mp4${GV}`,
    // dấu sáp cắt riêng từ ảnh chờ (seal_cutout.py): lúc clip đang tải nó "ấm dần" theo tiến độ (IntroGate .ig-warm)
    seal: `${A}seal-${name}${wide ? '-w' : ''}.webp${GV}`,
  };
}

// mạng quá chậm: thôi chờ, phát thẳng từ mạng như trước. 15 s (không phải 8): phong bì + dấu sáp ấm dần đã hiện sẵn,
// cắt giữa chừng thì bỏ phí phần đã tải và clip phát từ mạng sẽ khựng
const CLIP_WAIT_MS = 15000;

/** Mở bằng mã QR …/#rsvp (html[data-qr], plan.js; giữ suốt lượt xem: tên + ngày trên phần Xác nhận, nút mở thiệp). */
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
  const p = typeof window !== 'undefined' ? plan() : null;
  if (!p || !p.gate || typeof fetch !== 'function' || typeof URL.createObjectURL !== 'function') {
    clipP = Promise.resolve(null);
    release();
    return;
  }
  const { idle, clip, seal } = gateFiles(p.pageReveal, p.kind !== 'portrait');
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
